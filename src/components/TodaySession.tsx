"use client";
/* Today page: today's session (or the next one), and the effort rating 15–30 min after a session (gradient slider, no numbers). */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePlayer } from "@/components/playerContext";
import { routineFor } from "@/lib/routine";
import { addDays, dow, engineView, hasProgram, programReady, sessionFor, customSessionFor, today, useCatalog, type SessionLog } from "@/lib/program";

export function TodaySession() {
  const { a, href, save, readOnly } = usePlayer();
  const ready = useCatalog();
  const t = today();
  const [now, setNow] = useState(() => Date.now());
  const [rpe, setRpe] = useState<number | null>(null);
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(i); }, []);
  const custom = !!a.data?.customProgram;
  const mainOn = hasProgram(a) && programReady(a);
  const on = custom || mainOn;
  const v = useMemo(() => (ready && on ? engineView(a) : null), [a, ready, on]);
  if (!on) return null;
  if (!v) return <div className="tile"><p className="eyebrow">Today</p><p className="pmuted">Loading your session…</p></div>;

  const S = (a.data?.sessions || {}) as Record<string, SessionLog>;
  const toRate = Object.keys(S).filter((k) => S[k].done && S[k].rpe == null && S[k].doneAt && now - new Date(S[k].doneAt!).getTime() < 24 * 36e5).sort().pop();
  const s = mainOn ? sessionFor(v, t) : null;
  const r = custom ? customSessionFor(v, t) : null, R = (a.data?.rehabLogs || {}) as Record<string, SessionLog>;
  let nextDay: string | null = null;
  if (!s && mainOn) for (let k = 1; k <= 7; k++) { const d = addDays(t, k); if (sessionFor(v, d)) { nextDay = d; break; } }
  const rt = !s && mainOn ? routineFor(v, t) : null, RL = (a.data?.routines || {}) as Record<string, SessionLog>;
  const mins = toRate ? (now - new Date(S[toRate].doneAt!).getTime()) / 6e4 : 0;

  return (
    <>
      {toRate && (mins < 10 ? (
        <div className="tile wide"><p className="eyebrow">Session done ✓</p><h3>Rate it in {Math.max(1, Math.min(15, Math.ceil(15 - mins)))} minutes</h3>
          <p>Once you&apos;ve cooled down, 15 to 30 minutes after. Right after a hard session, everything feels harder than it was.</p></div>
      ) : (
        <div className="tile hot wide"><p className="eyebrow">{S[toRate].type || "Your session"}</p><h3>How hard was it, overall?</h3>
          <input type="range" min={0} max={100} value={rpe ?? 50} className={`gslide ${rpe == null ? "unset" : ""}`} aria-label="Very easy to maximal effort" onChange={(e) => setRpe(+e.target.value)} />
          <div className="gends"><span>Very easy</span><span>Maximal effort</span></div>
          <button className="btn btn-ball btn-sm" style={{ marginTop: 8 }} disabled={rpe == null || readOnly}
            onClick={() => save((x) => { x.sessions = { ...x.sessions, [toRate]: { ...x.sessions[toRate], rpe, ratedAt: new Date().toISOString() } }; })}>Save</button>
        </div>
      ))}
      {r && (
        <div className="tile hot wide">
          <p className="eyebrow">{a.data.customProgram.title} · {dow(t)}</p>
          <h3>{r.name} · about {r.min} min</h3>
          <p>{R[t]?.done ? "Done ✓ Great work." : `${r.warm.length + r.main.length} exercises. ${r.notes[0]}`}</p>
          <Link className="btn btn-ball btn-sm" href={href("/me/program?tab=rehab")}>{R[t]?.done ? "See my week" : "Open"}</Link>
        </div>
      )}
      {mainOn && <div className="tile hot wide">
        <p className="eyebrow">Today · {dow(t)}</p>
        {s ? <>
          <h3>{s.rest ? s.name : `${s.name} · about ${s.min} min`}</h3>
          {S[t]?.done ? <p className="donebig"><i aria-hidden="true">✓</i><span><b>Done! Great work.</b><br />See you next session 💪</span></p>
            : <p>{s.rest ? s.notes[0] : `${s.warm.length + s.main.length + s.cool.length} exercises${s.notes[0] ? ". " + s.notes[0] : ""}`}</p>}
          <Link className="btn btn-ball btn-sm" href={href("/me/program")}>{S[t]?.done ? "See my week" : "Open today's session"}</Link>
        </> : rt ? <>
          <h3>{rt.name} · about {rt.min} min</h3>
          {RL[t]?.done ? <p className="donebig"><i aria-hidden="true">✓</i><span><b>Done! Great work.</b>{nextDay ? <><br />Next workout: {dow(nextDay)}.</> : null}</span></p>
            : <p>{`No workout today: ${rt.warm.length + rt.main.length + rt.cool.length} light exercises.${nextDay ? ` Next workout: ${dow(nextDay)}.` : ""}`}</p>}
          <Link className="btn btn-ball btn-sm" href={href("/me/program")}>{RL[t]?.done ? "See my week" : "Open"}</Link>
        </> : <>
          <h3>No fitness today</h3>
          <p>{nextDay ? `Next session: ${dow(nextDay)} ${nextDay.slice(5)}.` : "Rest day."} Tennis only, or rest.</p>
          <Link className="btn btn-ghostd btn-sm" href={href("/me/program")}>See my week</Link>
        </>}
      </div>}
    </>
  );
}
