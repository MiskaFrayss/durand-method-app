/* "What Sébastien recommends" for the week (Phil, Dec 31): the default in the set-up. Players with less time switch to their own days.
   Draft numbers from Sébastien's memos (main quality up to 3×/week, upper body at least 2×, 40+ more time between sessions,
   kids 10–12 varied and lighter). To confirm with Sébastien. */
export const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export type Week = Record<string, { fitness: number; tennis: string }>;

/** Competitive level from the free-text answer (UTR 8+, NTRP/USTA 4.5+, ranking, college, pro). */
export function competitive(level: string) {
  const l = level.toLowerCase(), utr = l.match(/utr\s*(\d+(\.\d+)?)/), ntrp = l.match(/(ntrp|usta)\s*(\d(\.\d)?)/);
  return (utr && +utr[1] >= 8) || (ntrp && +ntrp[2] >= 4.5) || /rank|atp|wta|itf|college|ncaa|pro\b|national/.test(l);
}

export function recommended(age: number, level: string): { sessions: number; min: number; days: string[] } {
  const a = age || 30;
  const [sessions, min] = a < 12 ? [3, 45] : a < 18 ? [4, 60] : a < 40 ? (competitive(level) ? [5, 60] : [4, 60]) : a < 50 ? [4, 60] : a < 60 ? [4, 45] : [3, 45];
  // Spread out, Sunday off; 40+ get a day between sessions where possible.
  const days = sessions === 3 ? ["Mon", "Wed", "Fri"] : sessions === 4 ? (a >= 40 ? ["Mon", "Wed", "Fri", "Sat"] : ["Mon", "Tue", "Thu", "Sat"]) : ["Mon", "Tue", "Wed", "Fri", "Sat"];
  return { sessions, min, days };
}

/** The week the engine reads: minutes on fitness days, tennis days kept. */
export function buildWeek(fit: Record<string, number>, tennisDays: string[], prev?: Week): Week {
  return Object.fromEntries(WEEK.map((w) => {
    const was = prev?.[w]?.tennis;
    return [w, { fitness: fit[w] || 0, tennis: tennisDays.includes(w) ? (was && was !== "None" ? was : "Normal") : "None" }];
  }));
}
export const recommendedWeek = (age: number, level: string, tennisDays: string[], prev?: Week) => {
  const r = recommended(age, level);
  return buildWeek(Object.fromEntries(r.days.map((d) => [d, r.min])), tennisDays, prev);
};
