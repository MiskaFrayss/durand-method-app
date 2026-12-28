/* Player test report: a 0–100 score per quality, compared with players of the same age and sex,
   then strengths / areas to improve / maintain, with what the program will do about each.
   Same idea as the V1 fitness-test ranking (green 75+, yellow 50–74, red under 50).
   Uses the DRAFT cut-offs in tests.ts until Sébastien sends his norms. */
import type { AthleteData } from "./athlete";
import { ALL_TESTS, cutoffs, rateTest, type TestDef } from "./tests";
import { resultShown, unitsOf } from "./units";

export const CATS: { id: string; name: string; tests: string[]; advice: string }[] = [
  { id: "mobility", name: "Mobility", tests: ["dorsi", "ankflex", "hipint", "hipext", "hams", "lowback", "adduct", "rot", "shoulders", "cuff", "lats", "post", "squat_heel", "squat_stick"],
    advice: "Short daily mobility on the tight areas (10 min), before and after tennis." },
  { id: "balance", name: "Balance", tests: ["balopen", "balclosed"], advice: "Single-leg balance work in your warm-ups, eyes open then closed." },
  { id: "power", name: "Explosive power", tests: ["jump1", "jump3"], advice: "Jumps 2× a week: broad jumps, bounds, box jumps. Low volume, full rest." },
  { id: "lower", name: "Lower body strength", tests: ["legext", "legcurl", "legpress", "chair"], advice: "Leg strength 2× a week, building the load step by step." },
  { id: "core", name: "Core", tests: ["plank"], advice: "Core work 3× a week, short and well done." },
  { id: "upper", name: "Upper body strength", tests: ["rowing", "bench"], advice: "Upper body strength 2× a week, back and shoulders first." },
  { id: "speed", name: "Speed", tests: ["shuttle", "star"], advice: "Court speed 2× a week: short sprints, split steps and changes of direction, full rest." },
  { id: "cardio", name: "Cardio", tests: ["interval", "tread_speed"], advice: "Conditioning 2–3× a week: 20 sec on / 20 sec off court intervals plus one longer steady run." },
];

const has = (v: unknown) => v !== "" && v != null && !isNaN(+(v as number));

/** One value → 0–100. Score tests: 0/1/2/3 → 10/35/62/88. Measured tests: from the age/sex cut-offs. */
function valueScore(t: TestDef, v: unknown, d: AthleteData): number | null {
  if (!has(v)) return null;
  if (t.type === "score") { const n = +(v as number); return [10, 35, 62, 88][n] ?? null; }
  // Measured: the "work on it" cut-off = 50, the "strength" cut-off = 75, in a straight line between and beyond.
  const c = cutoffs(t, d); if (!c) return null;
  const [lo, hi] = c, n = +(v as number);
  const s = 50 + 25 * (n - lo) / (hi - lo); // works for lower-is-better too (hi < lo)
  return Math.round(Math.max(5, Math.min(100, s)));
}
function testScore(t: TestDef, d: AthleteData): number | null {
  const r = d?.baseline?.results?.[t.id]; if (!r) return null;
  const vals = (t.sides ? [r.R, r.L] : [r.x]).map((v) => valueScore(t, v, d)).filter((x): x is number => x != null);
  return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
}

export type Level = "strength" | "ok" | "weak";
export const levelOf = (s: number): Level => (s >= 75 ? "strength" : s >= 50 ? "ok" : "weak");
export const LEVEL_LABEL: Record<Level, string> = { strength: "Strength", ok: "OK", weak: "To improve" };
export const LEVEL_COLOR: Record<Level, string> = { strength: "#2e9d5b", ok: "#d9a400", weak: "#d64545" };

export interface CatScore { id: string; name: string; score: number; level: Level; best: string[]; lowest: string[]; advice: string; skipped: string[] }
export interface Report {
  overall: number | null; done: number; total: number;
  cats: CatScore[]; strengths: CatScore[]; improve: CatScore[]; maintain: CatScore[];
  sides: string[]; skipped: { name: string; reason: string }[]; missing: string[];
}

export function buildReport(d: AthleteData): Report {
  const u = unitsOf(d);
  const res = d?.baseline?.results || {}, sk = d?.baseline?.skipped || {}, why = d?.baseline?.skipReason || {};
  const cats: CatScore[] = [];
  for (const c of CATS) {
    const ts = c.tests.map((id) => ALL_TESTS.find((t) => t.id === id)!).filter(Boolean);
    const scored = ts.map((t) => ({ t, s: testScore(t, d) })).filter((x) => x.s != null) as { t: TestDef; s: number }[];
    if (!scored.length) continue;
    const score = Math.round(scored.reduce((a, b) => a + b.s, 0) / scored.length);
    const sorted = [...scored].sort((a, b) => b.s - a.s);
    const show = (x: { t: TestDef }) => `${x.t.name} (${resultShown(x.t, res[x.t.id], u)})`;
    cats.push({
      id: c.id, name: c.name, score, level: levelOf(score), advice: c.advice,
      best: sorted.slice(0, 2).map(show), lowest: sorted.slice(-2).reverse().map(show),
      skipped: ts.filter((t) => sk[t.id]).map((t) => t.name),
    });
  }
  const sides = ALL_TESTS.map((t) => ({ t, r: rateTest(t, d) })).filter((x) => x.r?.asym)
    .map((x) => `${x.t.name}: ${x.r!.asym!.toLowerCase()}`);
  const skipped = ALL_TESTS.filter((t) => sk[t.id]).map((t) => ({ name: t.name, reason: String(why[t.id] || "skipped") }));
  const missing = ALL_TESTS.filter((t) => !sk[t.id] && !res[t.id]).map((t) => t.name);
  const done = ALL_TESTS.length - missing.length - skipped.length;
  return {
    overall: cats.length ? Math.round(cats.reduce((a, b) => a + b.score, 0) / cats.length) : null,
    done, total: ALL_TESTS.length, cats, sides, skipped, missing,
    strengths: cats.filter((c) => c.level === "strength").sort((a, b) => b.score - a.score),
    improve: cats.filter((c) => c.level === "weak").sort((a, b) => a.score - b.score),
    maintain: cats.filter((c) => c.level === "ok").sort((a, b) => b.score - a.score),
  };
}

export const INTRO = "Thanks for completing your fitness tests! Sébastien is reviewing them and will send your personal program within 48 hours (often sooner). In the meantime, here are your results, compared with players your age and level.";
