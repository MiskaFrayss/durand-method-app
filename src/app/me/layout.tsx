"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { forgottenSessions, loadCatalog, planChanges } from "@/lib/program";
import { computeStats } from "@/lib/streak";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { Mark } from "@/components/Logo";
import { PlayerCtx, type PlayerData } from "@/components/playerContext";
import { getAthlete, getMyAthlete, updateAthlete } from "@/lib/data";
import { fullName, type Athlete, type AthleteData } from "@/lib/athlete";

const TABS = [
  { path: "/me", label: "Today", icon: "◉" },
  { path: "/me/program", label: "Program", icon: "▤" },
  { path: "/me/check", label: "Check", icon: "♡" },
  { path: "/me/community", label: "Community", icon: "★" },
  { path: "/me/info", label: "My info", icon: "☰" },
];

export default function PlayerLayout({ children }: { children: ReactNode }) {
  const { ready, profile, session } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const [a, setA] = useState<Athlete | null | undefined>(undefined);
  const [asId, setAsId] = useState<string | null>(null);
  const [saving, setSaving] = useState<PlayerData["saving"]>("");
  const latest = useRef<Athlete | null>(null);
  const [change, setChange] = useState<{ title: string; lines: string[] } | null>(null);
  const pathRef = useRef(path);
  useEffect(() => { pathRef.current = path; }, [path]);
  const staff = profile?.role === "admin" || profile?.role === "coach";

  useEffect(() => {
    if (!ready) return;
    if (!profile) { router.replace("/login"); return; }
    const as = new URLSearchParams(window.location.search).get("as");
    setAsId(as);
    const load = as && staff ? getAthlete(as) : staff ? Promise.resolve(null) : getMyAthlete(session?.user.id ?? "demo");
    load.then((x) => { latest.current = x; setA(x); }).catch(() => setA(null));
  }, [ready, profile, session, staff, router]);

  const preview = !!(staff && asId);
  /* Staff may try things out on TEST players only, never on a real player's file. */
  const readOnly = preview && !a?.is_test;

  const save = useCallback(async (fn: (d: AthleteData) => void, opts?: { quiet?: boolean }) => {
    const cur = latest.current;
    if (!cur || readOnly) return;
    const d = JSON.parse(JSON.stringify(cur.data || {}));
    fn(d);
    d.updatedAt = new Date().toISOString();
    const next = { ...cur, data: d };
    latest.current = next; setA(next);
    // Anything the player tells us that changes their next session gets explained right away.
    // Not while entering tests or the set-up: values change one by one there.
    if (!opts?.quiet && !/^\/me\/(tests|start)/.test(pathRef.current || "")) { try { const c = planChanges(cur, next); if (c) setChange(c); } catch { /* never block a save */ } }
    setSaving("saving");
    try {
      // The personal program is edited outside the player's screen: keep the newest one, never write back an old copy from an open page.
      const cp = d.customProgram ? (await getAthlete(cur.id))?.data?.customProgram : undefined;
      if (cp) { d.customProgram = cp; if (latest.current === next) setA({ ...next }); }
      await updateAthlete(cur.id, { data: d }); setSaving("saved"); setTimeout(() => setSaving((s) => (s === "saved" ? "" : s)), 1500);
    } catch { setSaving("error"); }
  }, [readOnly]);

  // Keep the player's streak and month count in their file, so the Community tab can show them.
  useEffect(() => {
    if (!a || readOnly) return;
    try {
      const st = computeStats(a), o = a.data?.stats || {};
      if (o.streak !== st.streak || o.best !== st.best || o.month !== st.month || o.lastActive !== st.lastActive || o.monthKey !== st.monthKey)
        save((d) => { d.stats = { streak: st.streak, best: st.best, month: st.month, monthKey: st.monthKey, lastActive: st.lastActive }; }, { quiet: true });
    } catch { /* stats never block the app */ }
  }, [a, readOnly, save]);

  // Close workouts the player mostly did but forgot to mark done (see forgottenSessions).
  const closedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!a || readOnly || closedFor.current === a.id) return;
    closedFor.current = a.id;
    loadCatalog().then(() => {
      const cur = latest.current; if (!cur) return;
      const todo = forgottenSessions(cur); if (!todo.length) return;
      save((d) => { const S = { ...(d.sessions || {}) };
        for (const x of todo) S[x.date] = { ...S[x.date], done: true, auto: true, doneAt: new Date().toISOString(), type: x.type, code: x.code, seq: x.seq };
        d.sessions = S; }, { quiet: true });
    }).catch(() => {});
  }, [a, readOnly, save]);

  const setMembership = useCallback((x: Pick<Athlete, "plan" | "status" | "membership">) => {
    const cur = latest.current; if (!cur) return;
    const next = { ...cur, ...x }; latest.current = next; setA(next);
  }, []);

  const href = (p: string) => (asId && staff ? `${p}${p.includes("?") ? "&" : "?"}as=${asId}` : p);

  if (!ready || a === undefined) return <div className="papp"><div className="pcenter">Loading…</div></div>;

  if (!a) {
    return (
      <div className="papp"><div className="pwrap" style={{ paddingTop: 60 }}>
        <div className="pcard">
          <h2>{staff ? "Coach account" : "We couldn't find your player file"}</h2>
          <p className="pmuted" style={{ marginTop: 8 }}>
            {staff ? "Your login is a coach login. To see the app as a player, open a player in the dashboard and tap \"Open player view\"."
              : "Sign out and sign in with the email you used when you joined. Still stuck? Email us and we'll sort it out."}
          </p>
          {staff && <p style={{ marginTop: 14 }}><Link className="btn btn-ball" href="/coach/players">Go to players</Link></p>}
        </div>
      </div></div>
    );
  }

  const inSetup = path === "/me/start";
  return (
    <PlayerCtx.Provider value={{ a, save, saving, preview, readOnly, href, setMembership }}>
      <div className="papp">
        {preview && (
          <div className="previewbar">
            Player view: <b>{fullName(a)}</b>{readOnly ? " · read-only (real player)" : " · test player, changes are saved"}
            <Link href={`/coach/players/${a.id}`}>Back to dashboard</Link>
          </div>
        )}
        <header className="phead2">
          <Link href={href("/me")} className="pbrand"><Mark size={28} /><span>Durand<em>Method</em></span></Link>
          <span className={`psave ${saving}`}>{saving === "saving" ? "Saving…" : saving === "saved" ? "Saved ✓" : saving === "error" ? "Not saved, check your connection" : ""}</span>
        </header>
        <main className="pwrap">{children}</main>
        {!inSetup && (
          <nav className="ptabs">
            {TABS.map((t) => (
              <Link key={t.path} href={href(t.path)} aria-current={path === t.path || (t.path === "/me/info" && path?.startsWith("/me/tests")) ? "page" : undefined}>
                <span aria-hidden="true">{t.icon}</span>{t.label}
              </Link>
            ))}
          </nav>
        )}
        {change && (
          <div className="dmwrap" role="dialog" aria-modal="true" onClick={() => setChange(null)}>
            <div className="dmbox" onClick={(e) => e.stopPropagation()}>
              <h3 style={{ marginBottom: 8 }}>{change.title}</h3>
              <ul style={{ margin: "0 0 14px 18px", display: "grid", gap: 6 }}>{change.lines.map((l) => <li key={l}>{l}</li>)}</ul>
              <div className="pnav">
                {path !== "/me/program" && <Link className="btn btn-ghostd" href={href("/me/program")} onClick={() => setChange(null)}>See my session</Link>}
                <button type="button" className="btn btn-ball" onClick={() => setChange(null)}>Got it</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PlayerCtx.Provider>
  );
}
