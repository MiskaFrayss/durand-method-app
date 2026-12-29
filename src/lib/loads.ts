/* "What weight do I grab?" for every exercise that uses a load (dumbbells, kettlebell, medicine ball, band, barbell, machine).
   DRAFT starting points for Sébastien to confirm:
   - Machines that match a Baseline test (leg press, leg extension, leg curl, seated row, chest press) are worked out from the
     player's own 10-rep test weight (Epley), at the exercise's target effort (RPE 6 ≈ 80%, 7 ≈ 88%, 8 ≈ 95%).
   - Everything else starts from an adult base by area and sex, scaled by the player's strength score (upper/lower/core),
     age (juniors, 50+, 60+), the session's load level (effort ratings) and the target effort.
   Always shown with the self-check: last 2 reps hard but clean, never painful. */
import type { AthleteData } from "./athlete";
import { buildReport } from "./report";
import { unitsOf } from "./units";
import type { Ex, Item } from "./program";

const KG_DB = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30];
const LB_DB = [2, 3, 5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60];
const KG_BALL = [1, 2, 3, 4, 5, 6, 8, 10], LB_BALL = [4, 6, 8, 10, 12, 14, 16, 20];
const KG_KB = [4, 6, 8, 10, 12, 14, 16, 20, 24], LB_KB = [10, 15, 20, 25, 30, 35, 40, 45, 53];
const near = (v: number, list: number[]) => list.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
const lb = (kg: number) => kg * 2.2046;

/** Player factor from strength scores, age, sex. */
function ctx(d: AthleteData) {
  const rep = buildReport(d);
  const lvl = (id: string) => { const c = rep.cats.find((x) => x.id === id); return c ? (c.level === "strength" ? 1.2 : c.level === "ok" ? 1 : 0.8) : 0.9; };
  const age = +(d.profile?.age || 30), F = /^f/i.test(d.profile?.gender || "");
  const ageF = age < 12 ? 0.4 : age < 14 ? 0.55 : age < 16 ? 0.7 : age < 18 ? 0.85 : age >= 60 ? 0.75 : age >= 50 ? 0.85 : 1;
  return { upper: lvl("upper"), lower: lvl("lower"), core: lvl("core"), ageF, F, imperial: unitsOf(d) === "imperial", res: d.baseline?.results || {} };
}
const rpeOf = (e: Ex) => { const m = /RPE\s*(\d+)/i.exec(e.tgt || ""); return m ? +m[1] : null; };
const rpeF = (r: number | null) => (r == null ? 1 : r <= 5 ? 0.8 : r === 6 ? 0.9 : r === 7 ? 1 : r >= 8 ? 1.08 : 1);
const lvF = (lv: number) => 1 + Math.max(-2, Math.min(2, lv || 0)) * 0.08;
const repsOf = (x: Item) => { const m = /(\d+)\s*reps/.exec(x.dose); return m ? +m[1] : 10; };

function region(e: Ex): "upper" | "lower" | "core" {
  if (/Abs|obliques|Lower back/.test(e.area)) return "core";
  if (/Quad|Hamstring|Hip|Knee|Ankle|Calf|Groin|Glute/.test(e.area)) return "lower";
  if (e.area === "Full body") return /squat|lunge|deadlift|step|march|jump|leg/i.test(e.n) ? "lower" : "upper";
  return "upper";
}
/** Base dumbbell (each hand), kg, adult man at "OK" strength, RPE 7. */
function baseDb(e: Ex) {
  if (e.area === "Shoulder") return /prehab|mobility/i.test(`${e.q1} ${e.q2}`) || /rotation|external|internal|raise|Y|W/i.test(e.n) ? 3 : 6;
  if (/Elbow|Wrist/.test(e.area)) return 6;
  if (/Upper back|Chest/.test(e.area)) return 12;
  if (/Abs|obliques/.test(e.area)) return 7;
  if (region(e) === "lower") return 12;
  return 9;
}
const kind = (e: Ex) => {
  const n = e.n.toLowerCase();
  if (e.eq === "Gym machine") return "machine";
  if (e.eq === "Barbell" || /barbell/.test(n)) return "barbell";
  if (e.eq === "Medicine ball" || /med(icine)? ?ball/.test(n)) return "ball";
  if (e.eq === "Kettlebell" || /kettlebell/.test(n)) return "kb";
  if (e.eq === "Dumbbells" || /dumbbell|weights?\b/.test(n)) return "db";
  if (e.eq === "Resistance bands" || e.load === "Band tension" || /\bband\b|elastic/.test(n)) return "band";
  return null;
};

const MACHINE_TEST: [RegExp, string][] = [[/leg press/i, "legpress"], [/leg extension/i, "legext"], [/leg curl/i, "legcurl"], [/row/i, "rowing"], [/chest press|bench press/i, "bench"]];

export interface Load { text: string; cue: string }

export function loadFor(e: Ex, x: Item, d: AthleteData, lv = 0): Load | null {
  const k = kind(e); if (!k) return null;
  const c = ctx(d), rpe = rpeOf(e), reps = repsOf(x);
  const reg = region(e), str = c[reg];
  const f = str * c.ageF * rpeF(rpe) * lvF(lv) * (e.q1 === "Balance" ? 0.6 : e.q1 === "Power" || e.q1 === "Speed" ? 0.8 : 1) * (c.F ? 0.6 : 1);
  const cue = "Last 2 reps hard but clean, never painful. Too easy? Go up one size next time.";
  const show = (kgLo: number, kgHi: number, kgList: number[], lbList: number[], what: string) => {
    if (c.imperial) { const a = near(lb(kgLo), lbList), b = near(lb(kgHi), lbList); return `${a === b ? a : `${a}–${b}`} lb ${what}`; }
    const a = near(kgLo, kgList), b = near(kgHi, kgList); return `${a === b ? a : `${a}–${b}`} kg ${what}`;
  };
  if (k === "db") {
    const v = baseDb(e) * f;
    const each = /each|both|weights at sides|overhead|pair/i.test(e.n) || !x.perSide;
    return { text: show(v * 0.85, v * 1.1, KG_DB, LB_DB, each ? "dumbbells (each hand)" : "dumbbell"), cue };
  }
  if (k === "kb") { const v = 12 * f; return { text: show(v * 0.85, v * 1.1, KG_KB, LB_KB, "kettlebell"), cue }; }
  if (k === "ball") {
    const v = (/Abs|obliques/.test(e.area) ? 4 : e.q1 === "Balance" ? 2.5 : 4) * c.ageF * (c.F ? 0.7 : 1) * (str >= 1.2 ? 1.25 : 1);
    return { text: show(v, v, KG_BALL, LB_BALL, "medicine ball"), cue: e.q1 === "Power" ? "Throw it fast and hard: if you slow down, go lighter." : cue };
  }
  if (k === "band") {
    const fromTgt = /light|medium|heavy/i.exec(e.tgt || "")?.[0]?.toLowerCase();
    let lvl = fromTgt || (/Shoulder|Wrist|Elbow/.test(e.area) || /prehab|mobility/i.test(`${e.q1} ${e.q2}`) ? "light" : reg === "lower" ? "medium to heavy" : "medium");
    if (!fromTgt && str < 1 && lvl !== "light") lvl = lvl === "medium to heavy" ? "medium" : "light to medium";
    if (!fromTgt && str > 1 && lvl === "medium") lvl = "medium to heavy";
    return { text: `${lvl} band`, cue: "Light ≈ yellow or red, medium ≈ green, heavy ≈ blue or black (colors vary by brand). Keep tension the whole time." };
  }
  if (k === "barbell" && (e.q1 === "Balance" || /bosu|balance|disc|single-leg/i.test(e.n))) {
    return { text: "light body bar or a broomstick to start", cue: `Use the empty bar (${c.imperial ? "45 lb" : "20 kg"}) only once you're steady and every rep is clean.` };
  }
  if (k === "barbell") {
    return { text: c.imperial ? "empty bar (45 lb) to start" : "empty bar (20 kg) to start", cue: `Add ${c.imperial ? "5 lb" : "2.5 kg"} per side next time only if every rep is clean and you had 2–3 reps left.` };
  }
  // machine
  const hit = MACHINE_TEST.find(([r]) => r.test(e.n));
  const t10 = hit ? +(c.res[hit[1]]?.x ?? NaN) : NaN;
  if (hit && t10 > 0) {
    const single = /single/i.test(e.n) ? 0.45 : 1;
    const v = t10 * (1 + 10 / 30) / (1 + reps / 30) * (rpe ? ({ 5: 0.75, 6: 0.8, 7: 0.88, 8: 0.95 } as Record<number, number>)[Math.min(8, Math.max(5, rpe))] : 0.85) * lvF(lv) * single;
    const r = (n: number) => (c.imperial ? `${Math.round(lb(n) / 5) * 5} lb` : `${Math.round(n / 2.5) * 2.5} kg`);
    return { text: `${r(v)} on the machine (from your test: ${c.imperial ? `${Math.round(lb(t10))} lb` : `${t10} kg`} × 10)`, cue };
  }
  if (/ergometer|bike|stair|climber|treadmill/i.test(e.n) || e.q1 === "Cardio") return null;
  return { text: "a weight you could lift 3 more times than asked", cue: "Note it in your head: next time we start from there." };
}
