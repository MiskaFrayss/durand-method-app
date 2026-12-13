import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/* Forgiving about how the Project URL was pasted: spaces, quotes, missing https://, extra /rest/v1 at the end. */
function cleanUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  let u = raw.trim().replace(/^["']|["']$/g, "").trim();
  if (!u) return null;
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  u = u.replace(/\/(rest|auth)\/v1\/?.*$/i, "").replace(/\/+$/, "");
  try { const p = new URL(u); return p.protocol.startsWith("http") && p.hostname.includes(".") ? p.origin : null; } catch { return null; }
}

const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const rawKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const url = cleanUrl(rawUrl);
const key = rawKey?.trim().replace(/^["']|["']$/g, "").trim() || null;

/** Why Supabase isn't connected, shown in the yellow bar so a bad setting is obvious. */
export const SETUP_PROBLEM: string | null =
  !rawUrl && !rawKey ? null
  : !url ? "The Supabase Project URL saved in Vercel doesn't look like a web address (it should look like https://xxxx.supabase.co)."
  : !key ? "The Supabase anon / publishable key is missing in Vercel."
  : key.startsWith("sb_secret_") ? "That's the SECRET key: use the publishable / anon key instead, and rotate the secret key in Supabase."
  : null;

/** null until valid Supabase settings are added in Vercel: the app then runs in demo mode. */
export const supabase: SupabaseClient | null =
  url && key && !SETUP_PROBLEM ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;

/** "test" everywhere except the live site. */
export const APP_ENV: "live" | "test" =
  process.env.NEXT_PUBLIC_APP_ENV === "live" || process.env.NEXT_PUBLIC_VERCEL_ENV === "production" ? "live" : "test";
