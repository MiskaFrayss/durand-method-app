/* Baseline tests, ratings and draft norms, carried over from V1 unchanged.
   One library for the player app (entering results) and the coach view (reading them). */
import type { AthleteData } from "./athlete";

export interface TestDef {
  id: string; name: string; sec: string;
  unit?: string; type?: "score"; sides?: boolean; max?: number;
  lowBest?: boolean; gym?: boolean; court?: boolean;
  steps: string[]; scale?: string[];
}
export interface TestSection { sec: string; note: string; tests: Omit<TestDef, "sec">[] }

export const TESTS: TestSection[] = [
  { sec: "Mobility", note: "1 try", tests: [
    { id: "dorsi", name: "Ankle dorsiflexion", unit: "cm from wall", sides: true, steps: ["Knee to the wall in a lunge.", "Measure the distance between the wall and the toes without lifting the heel."] },
    { id: "ankflex", name: "Ankle flexion", type: "score", steps: ["Sit back on your ankles."], scale: ["Painful", "Hard", "Medium", "Easy"] },
    { id: "hipint", name: "Internal hip rotation", type: "score", sides: true, steps: ["Lying on your back, 90° at hip and knee. Don't move the knee.", "Can you reach a 45° angle?"], scale: ["Painful", "0° to 25°", "25° to 45°", "Over 45°"] },
    { id: "hipext", name: "External hip rotation", type: "score", sides: true, steps: ["Lying on your back, 90° at hip and knee. Don't move the knee.", "Can you reach a 45° angle?"], scale: ["Painful", "0° to 25°", "25° to 45°", "Over 45°"] },
    { id: "hams", name: "Hamstrings", type: "score", sides: true, steps: ["From the floor, lift the leg keeping it straight the whole time.", "How high can it go?"], scale: ["Painful", "45° or less", "45° to 80°", "More than 80°"] },
    { id: "lowback", name: "Lower back", type: "score", steps: ["Lying face down, push up onto your elbows without lifting the hips.", "If you can, push up onto your hands without lifting the hips."], scale: ["Painful", "Elbows: difficult", "Hands: difficult", "Hands: easy"] },
    { id: "adduct", name: "Adductors", type: "score", steps: ["Bottom against the wall, legs straight, open as wide as you can. Hold 30 sec.", "Can you get past 110° between the legs?"], scale: ["Painful", "45° to 90°", "90° to 110°", "Over 110°"] },
    { id: "rot", name: "Upper body rotation", type: "score", sides: true, steps: ["Seated, feet and knees together, stick held across the front of the shoulders.", "Turn as far as you can and hold 20 sec."], scale: ["Painful", "25° to 45°", "45° to 70°", "70° to 90°"] },
    { id: "shoulders", name: "Shoulders", type: "score", sides: true, steps: ["One hand over the shoulder, the other behind the back.", "Can you touch your fingers? Right = right shoulder up."], scale: ["Painful", "Can't touch", "Fingers touch", "Fingers grab"] },
    { id: "cuff", name: "Rotator cuffs", type: "score", sides: true, steps: ["Lying on your side, rotate the forearm toward the floor without lifting the shoulder.", "Can your fingers touch the floor?"], scale: ["Painful", "0° to 45°", "45° and under", "Touch the floor"] },
    { id: "lats", name: "Lat muscles", type: "score", steps: ["Back and head against the wall, raise your hands, hold 15 sec.", "Can your thumbs touch the wall, arms straight, lower back on the wall?"], scale: ["Painful", "Can't touch, compensating", "Touch with compensations", "Touch, no compensations"] },
    { id: "post", name: "Posterior chain", type: "score", steps: ["Feet together, legs straight, bend forward and hold 15 sec.", "How far down can you go?"], scale: ["Painful / knees", "Half shin", "Ankles / feet", "Floor"] },
    { id: "squat_heel", name: "Squat: heels", type: "score", steps: ["Stick overhead, feet shoulder-width, go down slowly into a deep squat.", "Can you go down without lifting the heels?"], scale: ["Painful", "Fall back after half squat", "Fall back near full squat", "Don't fall back"] },
    { id: "squat_stick", name: "Squat: stick alignment", type: "score", steps: ["Same deep squat.", "Can you keep the stick in line with your back?"], scale: ["Painful", "Shoulders forward quickly", "Shoulders forward near the bottom", "Perfect all the way"] },
  ] },
  { sec: "Balance", note: "3 tries, in socks. Keep the best.", tests: [
    { id: "balopen", name: "1 leg, eyes open", unit: "sec (max 120)", max: 120, sides: true, steps: ["Stand on one leg as long as you can, hands around your pockets.", "Stop at 2 minutes. Keep the best of 3 tries."] },
    { id: "balclosed", name: "1 leg, eyes closed", unit: "sec (max 120)", max: 120, sides: true, steps: ["Same, eyes closed.", "Stop at 2 minutes. Keep the best of 3 tries."] },
  ] },
  { sec: "Power", note: "Warm up first: run 5 min, skipping rope 2 min, a few jumps.", tests: [
    { id: "jump1", name: "Standing long jump", unit: "cm", steps: ["Hold the half squat for 2 sec.", "Jump as far as you can, arms allowed. Measure start line to heels. Best of 3."] },
    { id: "jump3", name: "Triple jump", unit: "cm", steps: ["Both feet on the line: right, left, land on both feet.", "Measure start line to heels. Best of 3."] },
    { id: "legext", name: "Leg extension", unit: "kg × 10 reps", gym: true, steps: ["Warm-up: 20 reps, rest 30 sec, a load for 15, rest 1 min.", "Note the weight you can lift 10 times with good technique."] },
    { id: "legcurl", name: "Leg curl", unit: "kg × 10 reps", gym: true, steps: ["Seated or lying machine.", "Note the weight you can lift 10 times with good technique."] },
    { id: "legpress", name: "Horizontal leg press", unit: "kg × 10 reps", gym: true, steps: ["Down to a half squat (90°).", "Note the weight you can press 10 times."] },
    { id: "chair", name: "Wall sit (chair)", unit: "sec (max 240)", max: 240, steps: ["90° angle, back and head on the wall. Nothing moves.", "Stop when you can't hold it, or at 4 minutes."] },
    { id: "plank", name: "Plank", unit: "sec (max 240)", max: 240, steps: ["Shoulders, trunk, knees and ankles in line.", "Stop when you can't hold it, or at 4 minutes."] },
    { id: "rowing", name: "Seated row", unit: "kg × 10 reps", gym: true, steps: ["Note the weight you can pull 10 times with good technique."] },
    { id: "bench", name: "Bench press (or seated press)", unit: "kg × 10 reps", gym: true, steps: ["Barbell bench or seated chest press machine.", "Note the weight you can push 10 times."] },
  ] },
  { sec: "Speed", note: "On court. 3 tries, keep the best.", tests: [
    { id: "shuttle", name: "Shuttle", unit: "sec", lowBest: true, court: true, steps: ["Start when you decide, from the alley.", "5 sprints alley to service line, facing the net. The 5th is a straight sprint."] },
    { id: "star", name: "Star", unit: "sec", lowBest: true, court: true, steps: ["Start in the middle of the court.", "Corner 1 and back, 2 and back, 3 and back running backwards, 4 and back, 5 and sprint to the middle."] },
  ] },
  { sec: "Cardio", note: "Pick the one you can do. Both is best.", tests: [
    { id: "interval", name: "Court interval", unit: "reps held", court: true, steps: ["Baseline to baseline: 4 lengths in 20 sec, then 20 sec rest.", "Count the reps you complete at this pace."] },
    { id: "tread_speed", name: "Treadmill: last stage", unit: "km/h", gym: true, steps: ["2% incline. Start at 8 km/h, add 1 km/h every minute, 30 sec rest between stages.", "Enter the last speed you completed."] },
  ] },
];
export const ALL_TESTS: TestDef[] = TESTS.flatMap((s) => s.tests.map((t) => ({ ...t, sec: s.sec })));
export const testById = (id: string) => ALL_TESTS.find((t) => t.id === id);

/* DRAFT cut-offs for adults: [work on it below, strength at or above], men / women. Sébastien sets the real ones. */
const NORMS: Record<string, { M: [number, number]; F: [number, number] }> = {
  dorsi: { M: [8, 12], F: [8, 12] }, balopen: { M: [30, 90], F: [30, 90] }, balclosed: { M: [10, 30], F: [10, 30] },
  jump1: { M: [200, 240], F: [160, 195] }, jump3: { M: [600, 700], F: [480, 570] }, legext: { M: [40, 60], F: [25, 40] },
  legcurl: { M: [30, 45], F: [20, 32] }, legpress: { M: [100, 160], F: [70, 110] }, chair: { M: [60, 120], F: [60, 120] },
  plank: { M: [60, 120], F: [60, 120] }, rowing: { M: [45, 65], F: [30, 45] }, bench: { M: [45, 70], F: [25, 40] },
  shuttle: { M: [9.0, 8.0], F: [10.0, 9.0] }, star: { M: [17, 15], F: [19, 17] }, interval: { M: [10, 20], F: [10, 20] },
  tread_speed: { M: [13, 16], F: [11, 14] },
};
const SCALED = new Set(["jump1", "jump3", "legext", "legcurl", "legpress", "rowing", "bench", "shuttle", "star", "interval", "tread_speed"]);

const sexOf = (d: AthleteData) => d?.growth?.sexForGrowth || (d?.profile?.gender === "Female" ? "F" : "M");
const ageOf = (d: AthleteData) => +d?.profile?.age || 25;
const bioAge = (d: AthleteData) => (d?.growth?.biologicalAge ? +d.growth.biologicalAge : ageOf(d));
/* Juniors scaled by biological age (0.55 at 10 → 1.0 at 18); 40+ ×0.9, 50+ ×0.8, 60+ ×0.7. */
function factor(d: AthleteData) {
  const g = bioAge(d);
  if (g < 18) return Math.max(0.55, Math.min(1, 0.55 + (g - 10) * 0.056));
  const age = ageOf(d);
  if (age >= 60) return 0.7; if (age >= 50) return 0.8; if (age >= 40) return 0.9; return 1;
}

export type Rating = "pain" | "weak" | "ok" | "strong";
export const RATING_LABEL: Record<Rating, string> = { pain: "Painful", weak: "Work on it", ok: "OK", strong: "Strength" };
const RANK: Record<Rating, number> = { pain: 0, weak: 1, ok: 2, strong: 3 };

/** The player's cut-offs for a measured test [work on it below, strength at or above], adjusted for age and sex. */
export function cutoffs(t: TestDef, d: AthleteData): [number, number] | null {
  const norm = NORMS[t.id]; if (!norm) return null;
  let [lo, hi] = norm[sexOf(d) === "F" ? "F" : "M"];
  let f = SCALED.has(t.id) ? factor(d) : 1;
  if (t.lowBest || t.id === "tread_speed") f = Math.sqrt(f);
  if (t.lowBest) { lo /= f; hi /= f; } else { lo *= f; hi *= f; }
  return [lo, hi];
}

export function rateOne(t: TestDef, v: unknown, d: AthleteData): Rating | null {
  if (v === "" || v == null || isNaN(+(v as number))) return null;
  const n = +(v as number);
  if (t.type === "score") return n === 0 ? "pain" : n === 1 ? "weak" : n === 2 ? "ok" : "strong";
  const norm = NORMS[t.id]; if (!norm) return null;
  let [lo, hi] = norm[sexOf(d) === "F" ? "F" : "M"];
  let f = SCALED.has(t.id) ? factor(d) : 1;
  if (t.lowBest || t.id === "tread_speed") f = Math.sqrt(f);
  if (t.lowBest) { lo /= f; hi /= f; return n > lo ? "weak" : n <= hi ? "strong" : "ok"; }
  lo *= f; hi *= f; return n < lo ? "weak" : n >= hi ? "strong" : "ok";
}

export type Result = { x?: number | string; R?: number | string; L?: number | string };
export function rateTest(t: TestDef, d: AthleteData): { rating: Rating; asym: string | null } | null {
  const r: Result | undefined = d?.baseline?.results?.[t.id];
  if (!r) return null;
  const sides = t.sides ? (["R", "L"] as const) : (["x"] as const);
  const per: Partial<Record<string, Rating>> = {};
  for (const s of sides) { const q = rateOne(t, r[s], d); if (q) per[s] = q; }
  const ks = Object.keys(per); if (!ks.length) return null;
  const worst = ks.reduce((w, k) => (RANK[per[k]!] < RANK[per[w]!] ? k : w), ks[0]);
  let asym: string | null = null;
  if (t.sides && r.R !== undefined && r.L !== undefined && r.R !== "" && r.L !== "") {
    const R = +r.R, L = +r.L;
    if (t.type === "score") { if (Math.abs(R - L) >= 1) asym = (R < L ? "Right" : "Left") + " side weaker"; }
    else { const m = Math.max(R, L); if (m > 0 && Math.abs(R - L) / m >= 0.15) asym = (R < L ? "Right" : "Left") + " side " + Math.round((Math.abs(R - L) / m) * 100) + "% lower"; }
  }
  return { rating: per[worst]!, asym };
}

export function resultText(t: TestDef, r: Result | undefined) {
  if (!r) return "–";
  const fmt = (v: unknown) => (v === "" || v == null ? "–" : t.type === "score" ? (t.scale?.[+(v as number)] ?? String(v)) : String(v));
  const u = t.type === "score" ? "" : ` ${t.unit?.split(" (")[0] ?? ""}`;
  return t.sides ? `R ${fmt(r.R)} · L ${fmt(r.L)}${u}` : `${fmt(r.x)}${u}`;
}

export function progress(d: AthleteData) {
  const R = d?.baseline?.results || {}, S = d?.baseline?.skipped || {};
  const done = ALL_TESTS.filter((t) => { const r = R[t.id]; if (S[t.id]) return true; if (!r) return false;
    return t.sides ? r.R !== undefined && r.R !== "" && r.L !== undefined && r.L !== "" : r.x !== undefined && r.x !== ""; }).length;
  return { done, total: ALL_TESTS.length };
}

/* V1's results note: 1 strength, top 3 priorities, focus of the first 4 weeks. Drafted for Sébastien to edit. */
export function draftNote(d: AthleteData) {
  const rated = ALL_TESTS.map((t) => ({ t, r: rateTest(t, d) })).filter((x) => x.r);
  if (!rated.length) return "";
  const strong = rated.find((x) => x.r!.rating === "strong");
  const weak = rated.filter((x) => x.r!.rating === "weak" || x.r!.rating === "pain");
  const top = [...new Set(weak.map((x) => x.t.name))].slice(0, 3);
  const secs = [...new Set(weak.map((x) => x.t.sec))].slice(0, 2);
  const f = d?.contact?.firstName || "";
  return `${f ? `Great job on your tests, ${f}! ` : "Great job on your tests! "}${strong ? `Your strength: ${strong.t.name.toLowerCase()}. ` : ""}${top.length ? `Top priorities: ${top.join(", ").toLowerCase()}. ` : "No big weak spots: we'll build on what you have. "}${secs.length ? `Your first 4 weeks focus on ${secs.join(" and ").toLowerCase()}, and we keep everything else ticking over.` : ""} Let's go! Sébastien`;
}
