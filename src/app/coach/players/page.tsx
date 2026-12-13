"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useCoach } from "@/components/coachContext";
import { readinessInfo } from "@/lib/readiness";
import { PLANS, planLabel, fullName, initials, lastActivity, ago, sessionsLast7, athleteAlerts, type Plan } from "@/lib/athlete";

const BASELINE_LABEL: Record<string, [string, string]> = {
  "not-started": ["Not started", ""], submitted: ["To approve", "orange"], approved: ["Approved", "green"],
};

export default function Players() {
  const { athletes, loading, showTest, setShowTest } = useCoach();
  const router = useRouter();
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
      </div>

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
                        <small>{[age ? `${age} y` : "", a.data?.profile?.level].filter(Boolean).join(" · ") || a.email}</small></span>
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
