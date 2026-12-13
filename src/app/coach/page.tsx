"use client";
import Link from "next/link";
import { useCoach } from "@/components/coachContext";
import { lastActivity, daysBetween, today, type Alert } from "@/lib/athlete";

function dueText(a: Alert) {
  if (a.dueHours == null) { if (a.ageHours == null) return ""; const n = Math.floor(a.ageHours / 24); return n === 1 ? "1 day" : `${n} days`; }
  const left = a.dueHours - (a.ageHours ?? 0);
  if (left <= 0) return `${Math.ceil(-left)} h late`;
  return `due in ${Math.ceil(left)} h`;
}

export default function NeedsAttention() {
  const { alerts, athletes, leads, loading } = useCoach();
  const t = today();
  const active7 = athletes.filter((a) => { const l = lastActivity(a); return l && daysBetween(l, t) <= 7; }).length;
  const paying = athletes.filter((a) => a.status === "active" && a.plan !== "baseline").length;
  const reds = alerts.filter((a) => a.urgency === "red");
  const oranges = alerts.filter((a) => a.urgency === "orange");

  const href = (a: Alert) => (a.athleteId ? `/coach/players/${a.athleteId}${a.tab ? "?tab=" + a.tab : ""}` : "/coach/leads");

  const row = (a: Alert, i: number) => (
    <Link key={i} href={href(a)} className={`alert ${a.urgency}`}>
      <span className="bar" />
      <span className="body">
        <span className="who">{a.who}</span> <span className="what">· {a.what}</span>
        {a.detail && <span className="detail" style={{ display: "block" }}>{a.detail}</span>}
      </span>
      <span className="when"><b>{dueText(a)}</b>{a.owner}</span>
    </Link>
  );

  return (
    <div className="page">
      <div className="pagehead">
        <div>
          <h1>Needs attention</h1>
          <p>Red first, then orange. Each item opens the right place.</p>
        </div>
      </div>

      <div className="grid cols-4" style={{ marginBottom: 22 }}>
        <div className="stat"><div className="k">Late</div><div className="v" style={{ color: reds.length ? "var(--red)" : undefined }}>{reds.length}</div><div className="s">past the promise</div></div>
        <div className="stat"><div className="k">To do</div><div className="v">{oranges.length}</div><div className="s">still on time</div></div>
        <div className="stat"><div className="k">Paying players</div><div className="v">{paying}</div><div className="s">{athletes.length} players in total</div></div>
        <div className="stat"><div className="k">Active this week</div><div className="v">{active7}</div><div className="s">{leads.filter((l) => l.status === "new").length} new leads</div></div>
      </div>

      {loading ? <div className="card empty">Loading…</div>
        : alerts.length === 0 ? <div className="card empty"><h2 style={{ marginBottom: 6 }}>All clear ✓</h2>Nothing waiting on you right now.</div>
        : (
          <>
            {reds.length > 0 && <><h3 style={{ margin: "0 0 10px", color: "var(--red)" }}>Late</h3>{reds.map(row)}</>}
            {oranges.length > 0 && <><h3 style={{ margin: `${reds.length ? 22 : 0}px 0 10px`, color: "var(--orange)" }}>To do</h3>{oranges.map(row)}</>}
          </>
        )}

      <p className="muted" style={{ marginTop: 22, fontSize: 13 }}>
        Response times: pain or sickness 12 h · Baseline approval and call booking 48 h · videos and debriefs 72 h · leads followed up after 1 day.
      </p>
    </div>
  );
}
