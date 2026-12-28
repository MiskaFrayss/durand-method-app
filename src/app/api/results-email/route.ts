import type { NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { resultsEmail } from "@/lib/reportEmail";

/* Emails a player their test results right after they submit them.
   Only the signed-in player (or their parent) can trigger it, and only for their own file: the request carries their
   login token and the database's access rules decide what they can read. Sent with Resend (RESEND_API_KEY).
   RESULTS_FROM sets the sender once durandmethod.com is verified in Resend, e.g. "Sébastien – Durand Method <coach@durandmethod.com>".
   With no key the route answers 501 and nothing is sent (the results stay in the app). */
export async function POST(req: NextRequest) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim(), anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)?.trim();
  if (!token || !url || !anon) return Response.json({ sent: false, why: "not signed in" }, { status: 401 });
  const key = process.env.RESEND_API_KEY;
  if (!key) return Response.json({ sent: false, why: "email not set up" }, { status: 501 });

  const db = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data: who } = await db.auth.getUser(token);
  if (!who?.user) return Response.json({ sent: false, why: "not signed in" }, { status: 401 });
  const { athleteId } = await req.json().catch(() => ({}));
  const q = db.from("athletes").select("id,email,parent_email,first_name,data").limit(1);
  const { data: rows } = athleteId ? await q.eq("id", athleteId) : await q.eq("user_id", who.user.id);
  const a = rows?.[0];
  if (!a) return Response.json({ sent: false, why: "no player file" }, { status: 404 });
  const st = a.data?.baseline?.status;
  if (st !== "submitted" && st !== "approved") return Response.json({ sent: false, why: "tests not submitted" }, { status: 400 });

  const to = [a.email, a.parent_email].filter((e: string | null) => e && /@/.test(e) && !/@durand\.test$/i.test(e));
  if (!to.length) return Response.json({ sent: false, why: "no email on file" }, { status: 400 });
  const appUrl = req.nextUrl.origin + "/me";
  const mail = resultsEmail(a.data || {}, a.first_name || a.data?.contact?.firstName || "", appUrl);
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.RESULTS_FROM || "Durand Method <onboarding@resend.dev>", to, subject: mail.subject, html: mail.html, text: mail.text }),
  });
  if (!r.ok) return Response.json({ sent: false, why: `email service: ${r.status} ${(await r.text()).slice(0, 200)}` }, { status: 502 });
  return Response.json({ sent: true, to });
}
