/* Readiness from the morning check, read against each player's own normal.
   Wellness questionnaires are a triage tool: they point the coach at who needs attention today. */
import { daysBetween, today, ymd, type AthleteData } from "./athlete";

type Check = { sleepQ?: number; fatigue?: number; mood?: number; sore?: number; pain?: boolean; ill?: boolean };

/** 0–100, higher = readier. Null if the check is incomplete. */
export function readiness(c: Check | undefined): number | null {
  if (!c) return null;
  const parts: number[] = [];
  if (c.sleepQ != null) parts.push(+c.sleepQ);
  if (c.fatigue != null) parts.push(100 - +c.fatigue);
  if (c.mood != null) parts.push([100, 67, 33, 0][+c.mood] ?? 50);
  if (c.sore != null) parts.push(100 - +c.sore);
  if (parts.length < 3) return null;
  let s = parts.reduce((a, b) => a + b, 0) / parts.length;
  if (c.pain) s -= 15;
  if (c.ill) s -= 25;
  return Math.max(0, Math.min(100, Math.round(s)));
}

export interface ReadinessInfo {
  latest: number | null; latestDay: string | null;
  baseline: number | null;      // their usual (average of the previous 2–4 weeks)
  delta: number | null;         // latest minus usual
  series: { day: string; score: number | null }[]; // last 28 days, oldest first
  lowStreak: number;            // consecutive recent check-ins below 50
  checkins7: number;            // check-ins in the last 7 days
  missedDays: number;           // days since the last check-in
}

export function readinessInfo(d: AthleteData): ReadinessInfo {
  const C = (d?.checkins || {}) as Record<string, Check>;
  const t = today();
  const keys = Object.keys(C).filter((k) => k <= t).sort();
  const scored = keys.map((k) => ({ day: k, score: readiness(C[k]) })).filter((x) => x.score != null) as { day: string; score: number }[];
  const last = scored[scored.length - 1];
  const prev = scored.filter((x) => last && x.day < last.day && daysBetween(x.day, last.day) <= 28);
  const baseline = prev.length >= 4 ? Math.round(prev.reduce((a, b) => a + b.score, 0) / prev.length) : null;
  let lowStreak = 0;
  for (let i = scored.length - 1; i >= 0 && scored[i].score < 50; i--) lowStreak++;
  const series = Array.from({ length: 28 }, (_, i) => {
    const dt = new Date(); dt.setDate(dt.getDate() - (27 - i));
    const day = ymd(dt);
    return { day, score: C[day] ? readiness(C[day]) : null };
  });
  return {
    latest: last?.score ?? null, latestDay: last?.day ?? null, baseline,
    delta: last && baseline != null ? last.score - baseline : null,
    series, lowStreak,
    checkins7: keys.filter((k) => daysBetween(k, t) < 7).length,
    missedDays: keys.length ? daysBetween(keys[keys.length - 1], t) : Infinity,
  };
}

/** Current run of days in a row with a check-in, counting today or yesterday. */
export function checkinStreak(d: AthleteData): number {
  const C = d?.checkins || {};
  const dt = new Date();
  if (!C[ymd(dt)]) dt.setDate(dt.getDate() - 1);
  let n = 0;
  while (C[ymd(dt)]) { n++; dt.setDate(dt.getDate() - 1); }
  return n;
}
