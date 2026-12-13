"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { Brand } from "@/components/Logo";
import { getMyAthlete } from "@/lib/data";
import { fullName, planLabel, type Athlete } from "@/lib/athlete";

/* Player home. The full player app (onboarding, tests, program, check-ins) moves here in the next build. */
export default function Me() {
  const { ready, profile, session, signOut } = useAuth();
  const router = useRouter();
  const [a, setA] = useState<Athlete | null | undefined>(undefined);

  useEffect(() => {
    if (!ready) return;
    if (!profile) { router.replace("/login"); return; }
    getMyAthlete(session?.user.id ?? "demo").then(setA).catch(() => setA(null));
  }, [ready, profile, session, router]);

  return (
    <div className="authwrap" style={{ alignItems: "start", paddingTop: 60 }}>
      <div className="authcard" style={{ maxWidth: 520 }}>
        <Brand />
        <div className="panel">
          {a === undefined ? <p className="sub">Loading your file…</p> : (
            <>
              <h1>Hi {a?.first_name || profile?.full_name?.split(" ")[0] || "there"}</h1>
              {profile?.role === "parent" && a && <p className="sub">You&apos;re signed in as {fullName(a)}&apos;s parent.</p>}
              <p className="sub">{a ? `Your plan: ${planLabel(a.plan)}.` : "We couldn't find your player file yet."}</p>
              <p style={{ color: "var(--muted-dark)", fontSize: 14 }}>
                Your app is moving to its new home. Your tests, program and morning check will appear here very soon.
              </p>
              {(profile?.role === "admin" || profile?.role === "coach") && (
                <p style={{ marginTop: 14 }}><a className="btn btn-ball" href="/coach">Open the coach dashboard</a></p>
              )}
            </>
          )}
        </div>
        <p style={{ textAlign: "center", marginTop: 16 }}>
          <button onClick={signOut} style={{ background: "none", border: 0, color: "var(--muted-dark)", textDecoration: "underline" }}>Sign out</button>
        </p>
      </div>
    </div>
  );
}
