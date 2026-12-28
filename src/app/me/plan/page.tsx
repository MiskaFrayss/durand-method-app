"use client";
/* My program: what the player bought, and buy / upgrade / downgrade / pause / cancel.
   Every change goes through membership_action() on the server (the player can't write their plan directly).
   Until Stripe is on, this runs in test mode: no card, no charge. */
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePlayer } from "@/components/playerContext";
import { getSettings, membershipAction, type MembershipAction } from "@/lib/data";
import type { Plan } from "@/lib/athlete";
import { PLAN_INFO, PROGRAMS, fmtDate, priceText, pausesUsed } from "@/lib/plans";

type Ask = { title: string; body: string; ok: string; run: () => Promise<void> } | null;

export default function MyPlan() {
  const { a, href, readOnly, setMembership } = usePlayer();
  const [prices, setPrices] = useState<Record<string, number>>();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ask, setAsk] = useState<Ask>(null);
  const [cancelFlow, setCancelFlow] = useState(false);
  const [done, setDone] = useState("");
  const m = a.membership || {};
  const program = a.plan !== "baseline" && a.status !== "cancelled";
  const used = pausesUsed(m.history);

  useEffect(() => {
    getSettings().then((s) => setPrices(s.prices as Record<string, number>)).catch(() => {});
    // Apply anything due (end of a pause, a downgrade or cancellation on the billing date).
    if (!readOnly) membershipAction(a.id, "refresh").then(setMembership).catch(() => {});
  }, [a.id, readOnly, setMembership]);

  async function run(action: MembershipAction, plan?: Plan, months?: number, msg?: string) {
    setBusy(true); setErr("");
    try { setMembership(await membershipAction(a.id, action, plan, months)); setDone(msg || ""); setAsk(null); setCancelFlow(false); window.scrollTo(0, 0); }
    catch (e) { setErr(e instanceof Error ? e.message : "Something went wrong"); }
    finally { setBusy(false); }
  }
  const confirm = (title: string, body: string, ok: string, fn: () => Promise<void>) => { setErr(""); setAsk({ title, body, ok, run: fn }); };

  const card = (p: Plan) => {
    const info = PLAN_INFO[p], cur = program && a.plan === p, up = !program || info.rank > PLAN_INFO[a.plan].rank;
    const pending = m.pendingPlan === p;
    return (
      <div key={p} className={`pcard plancard ${cur ? "current" : ""}`}>
        <div className="planhead"><h3>{info.name}</h3><span className="pmuted">{priceText(prices, p)}</span></div>
        <p className="phelp" style={{ margin: "4px 0 8px" }}>{info.tagline}</p>
        <ul className="planlist">{info.includes.map((x) => <li key={x}>{x}</li>)}</ul>
        {cur ? <p className="planbadge">✓ Your program</p>
          : pending ? <p className="planbadge">Switching on {fmtDate(m.renewsOn)}</p>
          : !program ? (
            <button className="btn btn-ball" disabled={busy || readOnly} onClick={() => confirm(`Start ${info.name}?`,
              `Test mode: no card and no payment. Your program starts now and renews monthly${p === "tour" ? ". Tour has limited spots" : ""}.`, `Start ${info.name}`,
              () => run("buy", p, undefined, `Welcome to ${info.name}! Sébastien builds your program from your tests.`))}>Choose {info.name}</button>
          ) : up ? (
            <button className="btn btn-ball" disabled={busy || readOnly} onClick={() => confirm(`Upgrade to ${info.name}?`,
              `Starts right away. Once payments are on, you only pay the difference for the rest of this month (prorated). Test mode: no payment.`, "Upgrade now",
              () => run("upgrade", p, undefined, `You're on ${info.name} now.`))}>Upgrade now</button>
          ) : (
            <button className="btn btn-ghostd" disabled={busy || readOnly} onClick={() => confirm(`Switch to ${info.name}?`,
              `You keep ${PLAN_INFO[a.plan].name} until ${fmtDate(m.renewsOn)}, then ${info.name} starts at your next billing date.`, `Switch on ${fmtDate(m.renewsOn)}`,
              () => run("downgrade", p, undefined, `Done: ${info.name} starts on ${fmtDate(m.renewsOn)}.`))}>Switch to {info.name}</button>
          )}
      </div>
    );
  };

  return (
    <>
      <p style={{ marginBottom: 6 }}><Link className="plink" href={href("/me/info")}>← My info</Link></p>
      <h1 className="phello">My program</h1>
      <p className="pmuted" style={{ marginBottom: 14 }}>Test mode: payments aren&apos;t on yet, so nothing is charged.</p>
      {done && <div className="pcard okbox">{done}</div>}
      {err && <div className="pcard errbox">{err}</div>}

      <div className="pcard">
        <p className="eyebrow">Current</p>
        <h2 style={{ margin: "2px 0 6px" }}>{program ? PLAN_INFO[a.plan].name : a.status === "cancelled" ? "No program (cancelled)" : "Baseline only"}</h2>
        {a.status === "paused" && <p><b>Paused until {fmtDate(m.pausedUntil)}.</b> Billing restarts then. Your profile and results are kept.</p>}
        {program && a.status === "active" && !m.cancelAt && <p className="phelp">Renews monthly · next billing date {fmtDate(m.renewsOn)}.</p>}
        {m.cancelAt && <p><b>Cancels on {fmtDate(m.cancelAt)}.</b> You keep full access until then. Your profile and test results stay saved.</p>}
        {m.pendingPlan && <p><b>Switching to {PLAN_INFO[m.pendingPlan].name} on {fmtDate(m.renewsOn)}.</b></p>}
        {!program && <p className="phelp">Your tests and results are always yours. Pick a program below to get your personal training plan.</p>}
        <div className="planact">
          {a.status === "paused" && <button className="btn btn-ball btn-sm" disabled={busy || readOnly} onClick={() => run("resume", undefined, undefined, "Welcome back! Your program is on again.")}>Resume now</button>}
          {m.cancelAt && <button className="btn btn-ball btn-sm" disabled={busy || readOnly} onClick={() => run("undo_cancel", undefined, undefined, "Great, you're staying! Nothing changes.")}>Keep my program</button>}
          {m.pendingPlan && <button className="btn btn-ghostd btn-sm" disabled={busy || readOnly} onClick={() => run("undo_downgrade", undefined, undefined, `You stay on ${PLAN_INFO[a.plan].name}.`)}>Stay on {PLAN_INFO[a.plan].name}</button>}
        </div>
      </div>

      <h3 style={{ margin: "18px 0 8px" }}>{program ? "Change program" : "Choose your program"}</h3>
      {PROGRAMS.map(card)}

      {program && a.status === "active" && !m.cancelAt && (
        <div className="pcard">
          <h3>Take a break</h3>
          <p className="phelp" style={{ margin: "4px 0 10px" }}>Pause for 1 or 2 months (injury, exams, travel…). No billing while paused; it restarts after. You can pause twice a year: {Math.max(0, 2 - used)} of 2 left.</p>
          <div className="planact">
            {[1, 2].map((n) => <button key={n} className="btn btn-ghostd btn-sm" disabled={busy || readOnly || used >= 2} onClick={() => confirm(`Pause for ${n} month${n > 1 ? "s" : ""}?`,
              `Your program stops today and comes back automatically on ${fmtDate(new Date(Date.now() + n * 30.4 * 864e5).toISOString())}. You can resume earlier anytime.`, "Pause",
              () => run("pause", undefined, n, `Paused for ${n} month${n > 1 ? "s" : ""}. Rest well, we'll be here.`))}>Pause {n} month{n > 1 ? "s" : ""}</button>)}
          </div>
          <p style={{ marginTop: 14 }}><button className="plink" disabled={readOnly} onClick={() => { setErr(""); setCancelFlow(true); }}>Cancel my program</button></p>
        </div>
      )}
      {a.status === "paused" && <p style={{ textAlign: "center" }}><button className="plink" disabled={readOnly} onClick={() => confirm("Cancel your program?",
        "Your program ends now instead of coming back after the pause. Your profile and test results stay saved.", "Cancel program",
        () => run("cancel", undefined, undefined, "Your program is cancelled. Your results stay saved if you come back."))}>Cancel my program</button></p>}

      {cancelFlow && (
        <div className="dmwrap" role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) setCancelFlow(false); }}>
          <div className="dmbox">
            <h2>Before you go…</h2>
            <p style={{ marginTop: 8 }}>Need a break? <b>Pause instead</b> and keep your program, history and progress exactly where they are. Nothing is billed while paused.</p>
            <div className="planact" style={{ margin: "12px 0" }}>
              {[1, 2].map((n) => <button key={n} className="btn btn-ball btn-sm" disabled={busy || used >= 2} onClick={() => run("pause", undefined, n, `Paused for ${n} month${n > 1 ? "s" : ""}. Rest well, we'll be here.`)}>Pause {n} month{n > 1 ? "s" : ""}</button>)}
            </div>
            {used >= 2 && <p className="phelp">You&apos;ve used both pauses this year.</p>}
            <p className="phelp" style={{ marginTop: 8 }}>If you cancel, you keep full access until {fmtDate(m.renewsOn)}. Your profile and test results stay saved if you come back.</p>
            {err && <p style={{ color: "#ff8a8a", marginTop: 8 }}>{err}</p>}
            <div className="pnav" style={{ marginTop: 12 }}>
              <button className="btn btn-ghostd" onClick={() => setCancelFlow(false)}>Keep my program</button>
              <button className="btn btn-ghostd" disabled={busy} onClick={() => run("cancel", undefined, undefined, `Cancelled. You keep full access until ${fmtDate(m.renewsOn)}.`)}>Cancel anyway</button>
            </div>
          </div>
        </div>
      )}

      {ask && (
        <div className="dmwrap" role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) setAsk(null); }}>
          <div className="dmbox">
            <h2>{ask.title}</h2>
            <p style={{ marginTop: 8 }}>{ask.body}</p>
            {err && <p style={{ color: "#ff8a8a", marginTop: 8 }}>{err}</p>}
            <div className="pnav" style={{ marginTop: 14 }}>
              <button className="btn btn-ghostd" onClick={() => setAsk(null)}>Not now</button>
              <button className="btn btn-ball" disabled={busy} onClick={ask.run}>{busy ? "…" : ask.ok}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
