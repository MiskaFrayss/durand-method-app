"use client";
import Link from "next/link";
import { useCoach } from "@/components/coachContext";
import { PLANS, lastActivity, daysBetween, today } from "@/lib/athlete";

export default function Business() {
  const { athletes, leads, settings } = useCoach();
  const prices = (settings.prices || {}) as Record<string, number>;
  const spots = Number(settings.tour_spots ?? 0);
  const active = athletes.filter((a) => a.status === "active");
  const byPlan = PLANS.map((p) => ({ ...p, n: active.filter((a) => a.plan === p.id).length, price: Number(prices[p.id] || 0) }));
  const monthly = byPlan.filter((p) => p.id !== "baseline");
  const mrr = monthly.reduce((s, p) => s + p.n * p.price, 0);
  const pricesSet = monthly.some((p) => p.price > 0);
  const t = today();
  const active7 = active.filter((a) => { const l = lastActivity(a); return l && daysBetween(l, t) <= 7; }).length;
  const converted = leads.filter((l) => l.status === "converted").length;
  const conv = leads.length + athletes.length ? Math.round(((athletes.length) / (leads.length + athletes.length)) * 100) : 0;
  const tour = byPlan.find((p) => p.id === "tour")!.n;
  const waitlist = athletes.filter((a) => a.status === "waitlist").length;
  const paused = athletes.filter((a) => a.status === "paused").length;

  return (
    <div className="page">
      <div className="pagehead"><div><h1>Business</h1><p>Players, revenue and capacity.</p></div></div>
      <div className="grid cols-4">
        <div className="stat"><div className="k">Monthly revenue</div><div className="v">{pricesSet ? `$${mrr.toLocaleString()}` : "–"}</div>
          <div className="s">{pricesSet ? "from active monthly plans" : <Link href="/coach/settings">Set your prices</Link>}</div></div>
        <div className="stat"><div className="k">Active players</div><div className="v">{active.length}</div><div className="s">{paused} paused</div></div>
        <div className="stat"><div className="k">Trained this week</div><div className="v">{active.length ? Math.round((active7 / active.length) * 100) : 0}%</div><div className="s">{active7} of {active.length}</div></div>
        <div className="stat"><div className="k">Lead → player</div><div className="v">{conv}%</div><div className="s">{leads.length} open leads · {converted} converted</div></div>
      </div>

      <div className="grid cols-2" style={{ marginTop: 14 }}>
        <div className="card" style={{ marginTop: 0 }}>
          <h2>Players by plan</h2>
          <div className="rows">
            {byPlan.map((p) => (
              <div className="row" key={p.id}>
                <span><span className={`pill ${p.id}`}>{p.label}</span></span>
                <span><b>{p.n}</b>{p.price > 0 && <span className="muted"> · ${p.price}{p.id === "baseline" ? " one-off" : "/mo"}</span>}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card" style={{ marginTop: 0 }}>
          <h2>Tour capacity</h2>
          <p style={{ fontFamily: "var(--display)", fontSize: 40, fontWeight: 800, lineHeight: 1 }}>{tour} / {spots || "–"}</p>
          <p className="muted" style={{ marginTop: 6 }}>{spots ? (tour >= spots ? "Full: new Tour players go on the waitlist." : `${spots - tour} spots open.`) : "Set Tour spots in Settings."} {waitlist ? `${waitlist} on the waitlist.` : ""}</p>
          <div style={{ height: 10, background: "#eceae3", borderRadius: 5, marginTop: 14, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${spots ? Math.min(100, (tour / spots) * 100) : 0}%`, background: "var(--court)" }} />
          </div>
        </div>
      </div>
      <p className="muted" style={{ fontSize: 13, marginTop: 16 }}>Revenue becomes exact once Stripe is connected; for now it&apos;s players × your prices.</p>
    </div>
  );
}
