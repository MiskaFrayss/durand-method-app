"use client";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { listTestLogins, newTestPlayer, type TestLogin } from "@/lib/data";
import { useRouter } from "next/navigation";
import { useCoach } from "@/components/coachContext";
import { readinessInfo } from "@/lib/readiness";
import { PLANS, planLabel, fullName, initials, lastActivity, ago, sessionsLast7, athleteAlerts, type Plan } from "@/lib/athlete";

const BASELINE_LABEL: Record<string, [string, string]> = {
  "not-started": ["Not started", ""], submitted: ["To approve", "orange"], approved: ["Approved", "green"],
};

export default function Players() {
  const { athletes, loading, showTest, setShowTest, reload } = useCoach();
  const { profile } = useAuth();
  const isAdmin = profile?.role === "admin";
  const router = useRouter();
  const [logins, setLogins] = useState<Record<string, TestLogin>>({});
  useEffect(() => { if (isAdmin) listTestLogins().then(setLogins).catch(() => {}); }, [isAdmin, athletes]);
  const [adding, setAdding] = useState(false);
  const [nf, setNf] = useState({ first: "", last: "", plan: "match_play" });
  const [addErr, setAddErr] = useState("");
  async function add() {
    if (!nf.first.trim()) { setAddErr("Enter a first name."); return; }
    setAddErr("…");
    try { const r = await newTestPlayer(nf.first, nf.last, nf.plan); setShowTest(true); await reload(); router.push(`/coach/players/${r.id}`); }
    catch (e) { setAddErr((e as Error).message); }
  }
  const [q, setQ] = useState("");
  const [plan, setPlan] = useState<Plan | "all">("all");
  const [status, setStatus] = useState("active");

  const list = useMemo(() => athletes.filter((a) => {
    if (plan !== "all" && a.plan !== plan) return false;
    if (status !== "all" && a.status !== status) return false;
    if (q) { const s = (fullName(a) + " " + (a.email || "")).toLowerCase(); if (!s.includes(q.toLowerCase())) return false; }
    return true;
  }), [athletes, q, plan, status]);

  return (
    <div className="page">
      <div className="pagehead">
        <div><h1>Players</h1><p>{list.length} of {athletes.length} shown</p></div>
        <label className="muted" style={{ fontSize: 13, display: "flex", gap: 6, alignItems: "center" }}>
          <input type="checkbox" checked={showTest} onChange={(e) => setShowTest(e.target.checked)} /> Show test players
        </label>
        {isAdmin && <button className="btn btn-ball btn-sm" onClick={() => { setAdding(!adding); setAddErr(""); }}>+ New test player</button>}
      </div>

      {isAdmin && adding && (
        <div className="card" style={{ marginBottom: 14, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <input className="input" style={{ maxWidth: 180 }} placeholder="First name" value={nf.first} onChange={(e) => setNf({ ...nf, first: e.target.value })} />
          <input className="input" style={{ maxWidth: 180 }} placeholder="Last name" value={nf.last} onChange={(e) => setNf({ ...nf, last: e.target.value })} />
          <select className="select" value={nf.plan} onChange={(e) => setNf({ ...nf, plan: e.target.value })} aria-label="Plan">
            {PLANS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          <button className="btn btn-ball btn-sm" onClick={add}>Create with a login</button>
          {addErr && <span className="muted" style={{ fontSize: 13 }}>{addErr}</span>}
          <p className="muted" style={{ fontSize: 13, width: "100%" }}>Creates an empty test player (the app walks them through set-up) with a login and password you&apos;ll see on their page.</p>
        </div>
      )}

      <div className="toolbar">
        <input className="input" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips">
          {[{ id: "all", label: "All plans" }, ...PLANS].map((p) => (
            <button key={p.id} className="chip" aria-pressed={plan === p.id} onClick={() => setPlan(p.id as Plan | "all")}>{p.label}</button>
          ))}
        </div>
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="active">Active</option><option value="paused">Paused</option><option value="waitlist">Waitlist</option>
          <option value="cancelled">Cancelled</option><option value="all">All statuses</option>
        </select>
      </div>

      {loading ? <div className="card empty">Loading…</div> : list.length === 0 ? <div className="card empty">No players match.</div> : (
        <table className="list">
          <thead><tr><th>Player</th><th>Plan</th><th className="hide-sm">Baseline</th><th className="hide-sm">Sessions (7 d)</th><th className="hide-sm">Readiness</th><th className="hide-sm">Last active</th><th>Alerts</th></tr></thead>
          <tbody>
            {list.map((a) => {
              const al = athleteAlerts(a), red = al.some((x) => x.urgency === "red");
              const bs = BASELINE_LABEL[a.data?.baseline?.status || "not-started"] || ["–", ""];
              const age = a.data?.profile?.age;
              return (
                <tr key={a.id} onClick={() => router.push(`/coach/players/${a.id}`)}>
                  <td>
                    <div className="person">
                      <span className="avatar">{initials(a)}</span>
                      <span><b>{fullName(a)}</b>{a.is_test && <span className="pill test" style={{ marginLeft: 6 }}>TEST</span>}
                        <small>{[age ? `${age} y` : "", a.data?.profile?.level].filter(Boolean).join(" · ") || a.email}</small>
                        {logins[a.id] && <small>Login <b>{logins[a.id].login}</b> · {logins[a.id].password}</small>}</span>
                    </div>
                  </td>
                  <td><span className={`pill ${a.plan}`}>{planLabel(a.plan)}</span></td>
                  <td className="hide-sm"><span className={`pill ${bs[1]}`}>{bs[0]}</span></td>
                  <td className="hide-sm">{a.plan === "baseline" ? <span className="muted">–</span> : sessionsLast7(a)}</td>
                  <td className="hide-sm">{(() => { const r = readinessInfo(a.data || {}); if (r.latest == null) return <span className="muted">–</span>;
                    const dn = r.delta != null && r.delta <= -15, up = r.delta != null && r.delta >= 10;
                    return <span title={r.baseline != null ? `Usual ${r.baseline}` : "Not enough check-ins yet for a usual level"}><b style={{ color: r.latest < 50 || dn ? "var(--red)" : undefined }}>{r.latest}</b>{dn ? " ↓" : up ? " ↑" : ""} <small className="muted">{r.latestDay?.slice(5)}</small></span>; })()}</td>
                  <td className="hide-sm muted">{ago(lastActivity(a))}</td>
                  <td>{al.length ? <span className={`pill ${red ? "red" : "orange"}`}>{al.length}</span> : <span className="muted">–</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
