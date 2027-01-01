"use client";
/* Today page: days in a row (Phil, Dec 31, "like Duolingo"), the last 7 days, and a nudge. */
import { usePlayer } from "@/components/playerContext";
import { addDays, dow, hasProgram, programReady, today } from "@/lib/program";
import { computeStats } from "@/lib/streak";

export default function StreakCard() {
  const { a } = usePlayer();
  if (!hasProgram(a) || !programReady(a)) return null;
  let st; try { st = computeStats(a); } catch { return null; }
  const t = today(), todo = st.week[6] === "todo";
  const msg = st.streak === 0 ? (todo ? "Start your streak today 💪" : "A rest day. Your streak starts with your next session.")
    : todo ? "Do today's session to keep it going!" : st.streak >= st.best && st.streak > 2 ? "Your best streak ever. Keep it up! 🏆" : "Nice! See you tomorrow.";
  return (
    <div className="tile wide streakcard">
      <div className="streakhead">
        <span className={`flame ${st.streak ? "on" : ""}`} aria-hidden="true">🔥</span>
        <div><b>{st.streak}</b> day{st.streak === 1 ? "" : "s"} in a row<br /><small>Best: {st.best} · {st.month} session{st.month === 1 ? "" : "s"} this month</small></div>
      </div>
      <div className="streakweek">
        {st.week.map((k, i) => { const d = addDays(t, i - 6); return (
          <span key={d} className={`sd ${k}`} title={k}><i>{k === "done" ? "✓" : k === "rest" ? "·" : ""}</i><small>{dow(d).slice(0, 1)}</small></span>); })}
      </div>
      <p className="phelp" style={{ margin: 0 }}>{msg}</p>
    </div>
  );
}
