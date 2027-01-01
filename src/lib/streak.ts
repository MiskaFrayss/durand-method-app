/* Days in a row (Phil, Dec 31, "like Duolingo"). A day keeps the streak when the player did their workout or their daily routine.
   Days with nothing planned (rest days) keep it too and count, so resting never breaks a streak. A planned day left undone breaks it
   (today only counts once it's done; until then the streak runs through yesterday). */
import { addDays, engineView, plannedCode, programStart, today } from "./program";
import { routineMode } from "./routine";
import type { Athlete } from "./athlete";

export interface Stats { streak: number; best: number; month: number; monthKey: string; lastActive: string | null; week: ("done" | "rest" | "miss" | "todo")[] }

export function computeStats(a: Athlete, t = today()): Stats {
  const d = a.data || {}, S = d.sessions || {}, R = d.routines || {};
  const active = (x: string) => !!(S[x]?.done || R[x]?.done);
  const v = engineView(a), rm = routineMode(v), start = programStart(a, false);
  const planned = (x: string) => !!plannedCode(v, x, false) || !!rm;
  const kind = (x: string): "done" | "rest" | "miss" | "todo" => active(x) ? "done" : x === t ? "todo" : x < start || !planned(x) ? "rest" : "miss";
  let streak = 0, run = 0, hadActive = false;
  for (let k = 0, x = t; k < 400; k++, x = addDays(x, -1)) {
    const s = kind(x);
    if (s === "todo") continue;
    if (s === "miss" || x < start) break;
    run++; if (s === "done") { hadActive = true; streak = run; }
  }
  if (!hadActive) streak = 0;
  const mk = t.slice(0, 7), month = Object.keys(S).filter((x) => x.startsWith(mk) && S[x].done).length;
  const last = [...Object.keys(S).filter((x) => S[x].done), ...Object.keys(R).filter((x) => R[x].done)].sort().pop() || null;
  const week = [...Array(7)].map((_, i) => kind(addDays(t, i - 6)));
  return { streak, best: Math.max(streak, +(d.stats?.best || 0)), month, monthKey: mk, lastActive: last, week };
}
/** Streak shown to others: 0 if the player hasn't been active since the day before yesterday. */
export const liveStreak = (s?: { streak?: number; lastActive?: string } | null, t = today()) => (s?.streak && s.lastActive && s.lastActive >= addDays(t, -2) ? s.streak : 0);
