"use client";
/* Calendar of the player's sessions (Phil, Dec 31): month or week view, ✓ on days done, filter done / missed / to come,
   tap a day to open that session. */
import { useMemo, useState } from "react";
import { addDays, dow, plannedCode, sessionOn, today, type SessionLog } from "@/lib/program";
import type { AthleteData } from "@/lib/athlete";

type St = "done" | "part" | "miss" | "plan" | "rest";
const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const NAME: Record<string, string> = { S: "Strength", P: "Power", M: "Mobility", K: "Speed" };
const monday = (d: string) => { const k = WD.indexOf(dow(d)); return addDays(d, -(k < 0 ? 0 : k)); };

export default function ProgramCalendar({ v, logs, rehab, start, sel, anchor: at, onPick }: {
  v: AthleteData; logs: Record<string, SessionLog>; rehab: boolean; start: string; sel: string; anchor?: string; onPick: (d: string) => void;
}) {
  const t = today();
  const [mode, setMode] = useState<"month" | "week">("month");
  const [anchor, setAnchor] = useState(at ?? sel);
  const [filt, setFilt] = useState<"all" | "done" | "miss" | "plan">("all");

  const { first, cells, title } = useMemo(() => {
    if (mode === "week") {
      const m = monday(anchor), c = [...Array(7)].map((_, k) => addDays(m, k)), e = c[6];
      const fm = (x: string) => `${MON[+x.slice(5, 7) - 1].slice(0, 3)} ${+x.slice(8)}`;
      return { first: m, cells: c, title: `${fm(m)} – ${fm(e)}` };
    }
    const f = anchor.slice(0, 8) + "01", y = +f.slice(0, 4), mo = +f.slice(5, 7);
    const n = new Date(y, mo, 0).getDate(), m = monday(f), last = addDays(f, n - 1);
    const c: string[] = []; for (let d = m; d <= last || c.length % 7; d = addDays(d, 1)) c.push(d);
    return { first: f, cells: c, title: `${MON[mo - 1]} ${y}` };
  }, [mode, anchor]);
  // Today and later: the real session the program will give (it rotates in order, so the weekday alone can't tell).
  const real = useMemo(() => Object.fromEntries(cells.filter((d) => d >= t).map((d) => { const x = sessionOn(v, d, rehab); return [d, x && !x.rest ? { code: x.code, name: x.name } : null]; })), [cells, v, rehab, t]);
  const upcoming = (d: string) => real[d] ?? null;
  const status = (d: string): { st: St; code: string | null; name?: string } => {
    const l = logs[d];
    if (l?.done || l?.doneEx?.length) {
      const u = !l.code && !l.type ? sessionOn(v, d, rehab) : null;
      return { st: l.done ? "done" : "part", code: l.code || u?.code || null, name: l.type || u?.name };
    }
    if (d >= t) { const u = upcoming(d); return u ? { st: "plan", code: u.code, name: u.name } : { st: "rest", code: null }; }
    // Past day with nothing logged: missed if it was a training day (type unknown, the rotation moves on).
    if (rehab) { const u = sessionOn(v, d, rehab); return u && d >= start ? { st: "miss", code: u.code, name: u.name } : { st: "rest", code: null }; }
    return plannedCode(v, d, rehab) && d >= start ? { st: "miss", code: null, name: "Session" } : { st: "rest", code: null };
  };

  const inRange = (d: string) => mode === "week" || d.slice(0, 7) === first.slice(0, 7);
  const days = cells.filter(inRange).map((d) => ({ d, ...status(d) }));
  const done = days.filter((x) => x.st === "done").length, miss = days.filter((x) => x.st === "miss").length, part = days.filter((x) => x.st === "part").length;
  const due = done + miss + part;
  const match = (st: St) => filt === "all" ? st !== "rest" : filt === "done" ? st === "done" || st === "part" : st === filt;
  const list = days.filter((x) => match(x.st)).sort((a, b) => (filt === "plan" ? (a.d < b.d ? -1 : 1) : b.d < a.d ? -1 : 1));

  const move = (k: number) => {
    if (mode === "week") return setAnchor(addDays(anchor, 7 * k));
    const y = +anchor.slice(0, 4), mo = +anchor.slice(5, 7) - 1 + k, dt = new Date(y, mo, 1);
    setAnchor(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-01`);
  };
  const mark = (st: St) => st === "done" ? "✓" : st === "part" ? "½" : st === "miss" ? "✕" : "";
  const label = (x: { d: string; st: St; code: string | null; name?: string }) => x.name || (x.code ? NAME[x.code] || "Session" : x.st === "rest" ? "Rest" : "Session");

  return (
    <div className="pcard calcard">
      <div className="calhead">
        <button type="button" className="calnav" aria-label="Previous" onClick={() => move(-1)}>‹</button>
        <b>{title}</b>
        <button type="button" className="calnav" aria-label="Next" onClick={() => move(1)}>›</button>
      </div>
      <div className="calbar">
        <div className="calseg" role="tablist">
          {(["week", "month"] as const).map((m) => <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)}>{m === "week" ? "Week" : "Month"}</button>)}
        </div>
        <button type="button" className="plink" onClick={() => { setAnchor(t); onPick(t); }}>Today</button>
      </div>
      {due > 0 && (
        <div className="calstats">
          <div className="calring" style={{ ["--p" as string]: `${Math.round((done / due) * 100)}%` }}><span>{Math.round((done / due) * 100)}%</span></div>
          <p><b>{done} done</b>{part ? ` · ${part} partly` : ""}{miss ? ` · ${miss} missed` : ""}<br /><span className="phelp">{mode === "week" ? "this week" : "this month"}, so far</span></p>
        </div>
      )}
      <div className={`calgrid ${mode}`}>
        {WD.map((w) => <span key={w} className="calwd">{w.slice(0, mode === "week" ? 3 : 1)}</span>)}
        {cells.map((d) => {
          const x = status(d), off = !inRange(d), dim = !off && filt !== "all" && !match(x.st);
          return (
            <button key={d} type="button" disabled={off} aria-current={d === sel} aria-label={`${d}: ${x.st === "rest" ? "no session" : label({ d, ...x }) + (x.st === "done" ? ", done" : x.st === "miss" ? ", missed" : "")}`}
              className={`calday s-${x.st} ${off ? "off" : ""} ${dim ? "dim" : ""} ${d === t ? "today" : ""}`} onClick={() => onPick(d)}>
              <span className="calnum">{off ? "" : +d.slice(8)}</span>
              {!off && x.code && <i className={`t${x.code}`}>{mode === "week" ? label({ d, ...x }).split(" ")[0] : ""}</i>}
              {!off && mark(x.st) && <em>{mark(x.st)}</em>}
            </button>);
        })}
      </div>
      <div className="calleg"><span><em className="s-done">✓</em> done</span><span><em className="s-part">½</em> partly</span><span><em className="s-miss">✕</em> missed</span><span><i className="dot tS" /> strength</span><span><i className="dot tP" /> power</span><span><i className="dot tM" /> mobility</span></div>
      <div className="pchips" style={{ marginTop: 12 }}>
        {([["all", "All"], ["done", "Done"], ["miss", "Missed"], ["plan", "To come"]] as const).map(([k, n]) => (
          <button key={k} type="button" className="pchip" aria-pressed={filt === k} onClick={() => setFilt(k)}>{n}</button>))}
      </div>
      <div className="callist">
        {list.length ? list.map((x) => { const l = logs[x.d]; return (
          <button key={x.d} type="button" className={`calrow s-${x.st}`} aria-current={x.d === sel} onClick={() => onPick(x.d)}>
            <span className="caldate"><b>{+x.d.slice(8)}</b>{dow(x.d)}</span>
            <span className="calwhat"><b>{label(x)}</b><small>{x.st === "done" ? `Done${l?.auto ? " (counted for you)" : ""}${l?.rpe != null ? ` · effort ${Math.round(l.rpe / 10)}/10` : ""}${l?.doneEx?.length ? ` · ${l.doneEx.length} exercises ticked` : ""}` : x.st === "part" ? `${l?.doneEx?.length} exercises ticked, not finished` : x.st === "miss" ? "Missed" : x.d === t ? "Today" : "Coming up"}</small></span>
            <em>{mark(x.st) || "›"}</em>
          </button>); }) : <p className="phelp">Nothing here {mode === "week" ? "this week" : "this month"}.</p>}
      </div>
    </div>
  );
}
