"use client";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { Brand } from "@/components/Logo";
import { listAthletes, listLeads, getSettings } from "@/lib/data";
import { athleteAlerts, leadAlerts, type Athlete, type Lead } from "@/lib/athlete";
import { CoachCtx } from "@/components/coachContext";

const NAV = [
  { href: "/coach", label: "Needs attention", icon: "⚑" },
  { href: "/coach/players", label: "Players", icon: "◎" },
  { href: "/coach/business", label: "Business", icon: "▤" },
  { href: "/coach/leads", label: "Leads", icon: "✉" },
  { href: "/coach/settings", label: "Settings", icon: "⚙" },
];

export default function CoachLayout({ children }: { children: ReactNode }) {
  const { ready, profile, signOut } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showTest, setShowTest] = useState(true);
  const [open, setOpen] = useState(false);
  const staff = profile?.role === "admin" || profile?.role === "coach";

  const reload = useCallback(async () => {
    try {
      const [a, l, s] = await Promise.all([listAthletes(), listLeads(), getSettings()]);
      setAthletes(a); setLeads(l); setSettings(s); setError("");
    } catch (e) { setError((e as Error).message); }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!profile) { router.replace("/login"); return; }
    if (!staff) { router.replace("/me"); return; }
    reload();
  }, [ready, profile, staff, router, reload]);

  useEffect(() => { setOpen(false); }, [path]);

  const visA = useMemo(() => athletes.filter((a) => showTest || !a.is_test), [athletes, showTest]);
  const visL = useMemo(() => leads.filter((l) => showTest || !l.is_test), [leads, showTest]);
  const alerts = useMemo(() => {
    const all = [...visA.flatMap(athleteAlerts), ...visL.flatMap(leadAlerts)];
    return all.sort((x, y) => (x.urgency === y.urgency ? (y.ageHours ?? 0) - (x.ageHours ?? 0) : x.urgency === "red" ? -1 : 1));
  }, [visA, visL]);
  const reds = alerts.filter((a) => a.urgency === "red").length;
  const newLeads = visL.filter((l) => l.status === "new").length;

  if (!ready || !profile || !staff) return <div className="center">Loading…</div>;

  const isActive = (href: string) => (href === "/coach" ? path === "/coach" : path.startsWith(href));

  return (
    <CoachCtx.Provider value={{ athletes: visA, leads: visL, settings, alerts, loading, error, showTest, setShowTest, reload }}>
      <div className="shell">
        {open && <div className="scrim" onClick={() => setOpen(false)} />}
        <aside className={`side ${open ? "open" : ""}`}>
          <Link href="/coach" style={{ textDecoration: "none", color: "inherit" }}><Brand sub="Coach" /></Link>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="navlink" aria-current={isActive(n.href) ? "page" : undefined}>
              <span aria-hidden="true" style={{ width: 18, textAlign: "center" }}>{n.icon}</span>
              {n.label}
              {n.href === "/coach" && alerts.length > 0 && <span className={`count ${reds ? "" : "orange"}`}>{alerts.length}</span>}
              {n.href === "/coach/leads" && newLeads > 0 && <span className="count orange">{newLeads}</span>}
            </Link>
          ))}
          <div className="spacer" />
          <div className="me">
            <span><b>{profile.full_name || profile.email}</b>{profile.role === "admin" ? "Admin" : "Coach"}</span>
            <a href="/me" style={{ color: "var(--muted-dark)", fontSize: 13 }}>See the player app</a>
            <button onClick={signOut}>Sign out</button>
          </div>
        </aside>
        <div className="main">
          <div className="topbar">
            <button onClick={() => setOpen(true)} aria-label="Open menu">☰</button>
            <b>Coach</b>
            {alerts.length > 0 && <span className="pill red" style={{ marginLeft: "auto" }}>{alerts.length} to do</span>}
          </div>
          {error && <div className="page" style={{ paddingBottom: 0 }}><div className="errbox">Couldn&apos;t load data: {error}</div></div>}
          {children}
        </div>
      </div>
    </CoachCtx.Provider>
  );
}
