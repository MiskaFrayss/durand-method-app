/* Camera measurement of the mobility tests.
   The phone's camera finds 33 body points (MediaPipe Pose). Each test turns those points into an
   angle or a distance, keeps the best position the player HOLDS (not a one-frame spike), and maps
   it onto Sébastien's scale. Everything runs on the phone: no video leaves the device, only the
   numbers and one small photo of the best position. */

export type Side = "R" | "L" | "x";
export interface Pt { x: number; y: number; v: number }
export interface W3 { x: number; y: number; z: number }
export interface Frame { p: Pt[]; w: W3[] | null; width: number; height: number }

/* MediaPipe indices (anatomical left/right). */
export const J = {
  nose: 0, earL: 7, earR: 8, shL: 11, shR: 12, elL: 13, elR: 14, wrL: 15, wrR: 16, ixL: 19, ixR: 20,
  hipL: 23, hipR: 24, knL: 25, knR: 26, anL: 27, anR: 28, heL: 29, heR: 30, ftL: 31, ftR: 32,
} as const;
export const sideIdx = (s: "R" | "L") => s === "L"
  ? { ear: J.earL, sh: J.shL, el: J.elL, wr: J.wrL, ix: J.ixL, hip: J.hipL, kn: J.knL, an: J.anL, he: J.heL, ft: J.ftL }
  : { ear: J.earR, sh: J.shR, el: J.elR, wr: J.wrR, ix: J.ixR, hip: J.hipR, kn: J.knR, an: J.anR, he: J.heR, ft: J.ftR };
export const other = (s: "R" | "L") => (s === "R" ? "L" : "R");

const DEG = 180 / Math.PI;
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
/** Angle at b, in degrees (0–180). */
export const angAt = (a: Pt, b: Pt, c: Pt) => {
  const u = { x: a.x - b.x, y: a.y - b.y }, v = { x: c.x - b.x, y: c.y - b.y };
  const d = Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
  return d ? Math.acos(Math.max(-1, Math.min(1, (u.x * v.x + u.y * v.y) / d))) * DEG : 0;
};
/** Angle between two segments a1→a2 and b1→b2. */
const angBetween = (a1: Pt, a2: Pt, b1: Pt, b2: Pt) => angAt({ x: a2.x - a1.x, y: a2.y - a1.y, v: 1 }, { x: 0, y: 0, v: 1 }, { x: b2.x - b1.x, y: b2.y - b1.y, v: 1 });
/** Angle of a→b from straight up (0 = vertical). */
export const fromVertical = (a: Pt, b: Pt) => Math.abs(Math.atan2(b.x - a.x, -(b.y - a.y)) * DEG);
/** Tilt of a line a–b from horizontal, signed (+ = b lower in the image). */
export const tilt = (a: Pt, b: Pt) => { let t = Math.atan2(b.y - a.y, Math.abs(b.x - a.x)) * DEG; if (Math.abs(t) > 90) t = 180 - t; return t; };
const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / (xs.length || 1);
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; };

/* -------------------------------------------------------------------------- */
/* Measuring = per frame: a value (or null) and what's wrong with the position. */
export type Unit = "°" | "cm" | "sec" | "kg" | "reps" | "km/h";
export interface Reading { v: number | null; issues: string[]; extra?: Record<string, number | boolean> }
export interface Outcome {
  id: string; side: Side;
  value: number; unit: Unit; score: number | null; // score: index on the test's scale (null for cm tests)
  summary: string; issues: string[]; extra?: Record<string, number>;
}
export interface Ctx { heightCm: number; cal: Record<string, number>; kg?: number; line?: [Pt, Pt] | null }

export interface CamTest {
  id: string; name: string; view: "side" | "front" | "back" | "court" | "none";
  /** Where to put the phone. */
  place: string;
  /** What the player does. Spoken too. */
  doIt: string;
  sides: boolean;
  /** Said before the second side (same phone position). */
  switchSides?: string;
  /** Landmarks that must be visible, for the tested side. */
  need: (s: Side) => number[];
  calib?: { sec: number; say: string; take: (f: Frame, s: Side) => Record<string, number> | null };
  windowSec: number; holdSec: number; better: "high" | "low"; unit: "°" | "cm";
  read: (f: Frame, s: Side, c: Ctx) => Reading;
  /** Results this test fills (defaults to [id]). */
  fills?: string[];
  /** Turn the recorded readings into one or more results. Default: best held value + scale(). */
  finish?: (rec: Rec[], s: Side, c: Ctx) => Outcome[];
  scale?: (v: number) => number;
  /** Shown/said with the value. */
  label?: (v: number) => string;
}
export interface Rec { t: number; r: Reading }

/** Best value the player held for `hold` seconds without a fault. Spikes don't count. */
export function bestHeld(rec: Rec[], hold: number, better: "high" | "low", ok: (r: Reading) => boolean = () => true): number | null {
  let best: number | null = null;
  let j = 0;
  for (let i = 0; i < rec.length; i++) {
    const ti = rec[i].t;
    while (j < i && rec[j].t < ti - hold) j++;
    if (ti - rec[j].t < hold * 0.85) continue;
    let worst: number | null = null, valid = true;
    for (let k = j; k <= i; k++) {
      const r = rec[k].r;
      if (r.v == null || !ok(r)) { valid = false; break; }
      worst = worst == null ? r.v : better === "high" ? Math.min(worst, r.v) : Math.max(worst, r.v);
    }
    if (!valid || worst == null) continue;
    if (best == null || (better === "high" ? worst > best : worst < best)) best = worst;
  }
  return best;
}
/** Live: is the player holding still right now? Returns seconds held (0 if not). */
export function heldFor(rec: Rec[], tol: number): number {
  if (!rec.length) return 0;
  const last = rec[rec.length - 1]; if (last.r.v == null) return 0;
  let lo = last.r.v, hi = last.r.v, k = rec.length - 1;
  while (k > 0) {
    const r = rec[k - 1].r; if (r.v == null) break;
    const nlo = Math.min(lo, r.v), nhi = Math.max(hi, r.v); if (nhi - nlo > tol) break;
    lo = nlo; hi = nhi; k--;
  }
  return last.t - rec[k].t;
}
export function topIssues(rec: Rec[]): string[] {
  const n: Record<string, number> = {};
  for (const x of rec) for (const i of x.r.issues) n[i] = (n[i] || 0) + 1;
  return Object.entries(n).filter(([, c]) => c >= Math.max(5, rec.length * 0.15)).sort((a, b) => b[1] - a[1]).map(([i]) => i).slice(0, 2);
}

/* Scale by the player's height: typical body proportions (Drillis & Contini). */
const SHIN = 0.245, SHOULDERS = 0.225, NOSE = 0.93;
const r1 = (x: number) => Math.round(x * 10) / 10;
const r0 = (x: number) => Math.round(x);

/* -------------------------------------------------------------------------- */
export const CAM_TESTS: CamTest[] = [
  {
    id: "post", name: "Posterior chain", view: "side", sides: false, unit: "cm", better: "low", windowSec: 25, holdSec: 2,
    place: "Phone on the floor or a low chair, 2–3 m to your side. Your whole body in the frame, feet included.",
    doIt: "Feet together, legs straight. Bend forward slowly as far as you can and hold.",
    need: () => [J.nose, J.hipR, J.hipL, J.knR, J.knL, J.anR, J.anL],
    calib: { sec: 2, say: "Stand up straight and still.", take: (f) => {
      const s = best(f), p = f.p, floorY = Math.max(p[s.he].y, p[s.ft].y);
      return { floorY, hpx: floorY - p[J.nose].y, ankleY: p[s.an].y, kneeY: p[s.kn].y };
    } },
    read: (f, _s, c) => {
      const s = best(f), p = f.p, issues: string[] = [];
      if (angAt(p[s.hip], p[s.kn], p[s.an]) < 162) issues.push("Keep your knees straight");
      if (p[s.ix].v < 0.4) return { v: null, issues: ["Let your hands hang so I can see your fingers"] };
      const cmpx = (NOSE * c.heightCm) / c.cal.hpx;
      return { v: (c.cal.floorY - p[s.ix].y) * cmpx, issues };
    },
    finish: (rec, s, c) => {
      const v = bestHeld(rec, 2, "low", (r) => !r.issues.length) ?? bestHeld(rec, 2, "low");
      if (v == null) return [];
      const cmpx = (NOSE * c.heightCm) / c.cal.hpx;
      const ankleH = (c.cal.floorY - c.cal.ankleY) * cmpx, shinMid = (c.cal.floorY - (c.cal.kneeY + c.cal.ankleY) / 2) * cmpx;
      const score = v <= 2 ? 3 : v <= ankleH + 3 ? 2 : 1;
      const bent = bestHeld(rec, 2, "low", (r) => !r.issues.length) == null;
      return [{ id: "post", side: "x", value: r1(Math.max(0, v)), unit: "cm", score, issues: [...(bent ? ["Knees bent"] : []), ...(v > shinMid + 8 ? ["Only reached the knees"] : [])],
        summary: v <= 2 ? "Fingers to the floor" : `Fingertips ${r0(Math.max(0, v))} cm from the floor` }];
    },
  },
  {
    id: "squat", name: "Deep squat (heels and stick)", fills: ["squat_heel", "squat_stick"], view: "side", sides: false, unit: "°", better: "low", windowSec: 20, holdSec: 1,
    place: "Same spot: phone 2–3 m to your side, whole body in the frame.",
    doIt: "Stick overhead, arms straight, feet shoulder-width. Squat down slowly as deep as you can, 2 or 3 times.",
    need: () => [J.hipR, J.hipL, J.knR, J.knL, J.anR, J.anL, J.shR, J.shL],
    calib: { sec: 2, say: "Stand tall with the stick overhead.", take: (f) => {
      const s = best(f), p = f.p; return { heelY: p[s.he].y, shin: dist(p[s.kn], p[s.an]) };
    } },
    read: (f, _s, c) => {
      const s = best(f), p = f.p;
      const knee = angAt(p[s.hip], p[s.kn], p[s.an]);
      const heelUp = c.cal.heelY - p[s.he].y > 0.06 * c.cal.shin;
      const armDev = p[s.wr].v > 0.4 ? Math.max(0, 180 - angAt(p[s.hip], p[s.sh], p[s.wr])) : 0;
      return { v: knee, issues: [], extra: { heelUp, armDev } };
    },
    finish: (rec) => {
      const run = (pred: (r: Reading) => boolean) => { // first knee angle where the fault lasts 4+ frames
        for (let i = 0; i + 3 < rec.length; i++) if ([0, 1, 2, 3].every((k) => rec[i + k].r.v != null && pred(rec[i + k].r))) return rec[i].r.v!;
        return null;
      };
      const depths = rec.map((x) => x.r.v).filter((v): v is number => v != null);
      if (!depths.length) return [];
      const deepest = Math.min(...depths);
      const lift = run((r) => !!r.extra?.heelUp), dev = run((r) => (r.extra?.armDev as number) > 20);
      const maxDev = Math.max(0, ...rec.map((x) => (x.r.extra?.armDev as number) || 0));
      const full = deepest <= 80;
      const heelScore = lift == null ? (full ? 3 : 2) : lift > 110 ? 1 : 2;
      const stickScore = dev == null ? (full ? 3 : 2) : dev > 110 ? 1 : 2;
      const partial = full ? [] : ["Didn't reach full depth"];
      return [
        { id: "squat_heel", side: "x", value: r0(lift ?? deepest), unit: "°", score: heelScore, issues: partial,
          summary: lift == null ? `Heels stayed down (deepest knee angle ${r0(deepest)}°)` : `Heels lifted at a knee angle of ${r0(lift)}°`, extra: { deepest: r0(deepest) } },
        { id: "squat_stick", side: "x", value: r0(maxDev), unit: "°", score: stickScore, issues: partial,
          summary: dev == null ? `Stick stayed in line (max ${r0(maxDev)}° off)` : `Shoulders came forward at a knee angle of ${r0(dev)}°`, extra: { deepest: r0(deepest) } },
      ];
    },
  },
  {
    id: "lats", name: "Lat muscles", view: "side", sides: false, unit: "°", better: "high", windowSec: 20, holdSec: 2,
    place: "Phone 2 m to your side. Stand with your back and head against a wall.",
    doIt: "Raise both arms straight up toward the wall and hold. Keep your lower back on the wall.",
    need: () => [J.hipR, J.hipL, J.shR, J.shL],
    calib: { sec: 2, say: "Arms down by your sides, back on the wall.", take: (f) => { const s = best(f); return { trunk: lean(f.p[s.hip], f.p[s.sh]) }; } },
    read: (f, _s, c) => {
      const s = best(f), p = f.p, issues: string[] = [];
      if (p[s.wr].v < 0.4) return { v: null, issues: ["Raise your arms"] };
      if (angAt(p[s.sh], p[s.el], p[s.wr]) < 155) issues.push("Arms straight");
      if (Math.abs(lean(p[s.hip], p[s.sh]) - c.cal.trunk) > 7) issues.push("Keep your lower back on the wall");
      return { v: angAt(p[s.hip], p[s.sh], p[s.wr]), issues };
    },
    finish: (rec) => {
      const clean = bestHeld(rec, 2, "high", (r) => !r.issues.length), any = bestHeld(rec, 2, "high");
      if (any == null) return [];
      const score = clean != null && clean >= 170 ? 3 : any >= 170 ? 2 : 1;
      const v = score === 3 ? clean! : any;
      return [{ id: "lats", side: "x", value: r0(v), unit: "°", score, issues: score < 3 ? topIssues(rec) : [],
        summary: `Arms ${r0(v)}° from your sides${score === 3 ? ", thumbs to the wall" : score === 2 ? ", only with compensations" : ""}` }];
    },
  },
  {
    id: "dorsi", name: "Ankle dorsiflexion", view: "side", sides: true, unit: "cm", better: "high", windowSec: 30, holdSec: 1.5,
    place: "Phone 1.5–2 m to your side, low (on the floor against a shoe works). Face a wall, test foot in front.",
    doIt: "Lunge and touch the wall with your knee, heel down. Slide the foot back a little at a time until you can just touch. Hold the best one.",
    switchSides: "Now the other foot in front. Turn around so that leg faces the phone.",
    need: (s) => { const i = sideIdx(s as "R" | "L"); return [i.kn, i.an, i.he, i.ft]; },
    // Heel check against the player's own flat-foot position (the heel point naturally sits above the toe point,
    // and a low or tilted phone changes that), so only a real lift counts.
    calib: { sec: 1.5, say: "Get in your lunge, front heel flat on the floor, and hold still.", take: (f, s) => {
      const i = sideIdx(s as "R" | "L"), p = f.p, shin = dist(p[i.kn], p[i.an]);
      return shin > 0 ? { heel: (p[i.ft].y - p[i.he].y) / shin } : null;
    } },
    read: (f, s, c) => {
      const i = sideIdx(s as "R" | "L"), p = f.p, issues: string[] = [];
      const shin = dist(p[i.kn], p[i.an]), cmpx = (SHIN * c.heightCm) / shin;
      const heelUp = (p[i.ft].y - p[i.he].y) / shin - (c.cal.heel ?? 99);
      if (p[i.he].v > 0.5 && heelUp > 0.09) issues.push("Keep your heel down");
      const cm = Math.abs(p[i.kn].x - p[i.ft].x) * cmpx;
      return { v: cm, issues, extra: { deg: fromVertical(p[i.an], p[i.kn]) } };
    },
    finish: (rec, s) => {
      const v = bestHeld(rec, 1.5, "high", (r) => !r.issues.length) ?? bestHeld(rec, 1.5, "high");
      if (v == null) return [];
      const deg = median(rec.filter((x) => x.r.v != null && Math.abs(x.r.v - v) < 0.6).map((x) => x.r.extra!.deg as number));
      return [{ id: "dorsi", side: s, value: Math.round(v * 2) / 2, unit: "cm", score: null, issues: [], extra: { shinAngle: r0(deg) },
        summary: `${(Math.round(v * 2) / 2).toFixed(1)} cm from the wall (shin ${r0(deg)}°)` }];
    },
  },
  {
    id: "shoulders", name: "Shoulders", view: "back", sides: true, unit: "cm", better: "low", windowSec: 20, holdSec: 2,
    place: "Phone 2 m behind you at chest height. Back to the camera, upper body in the frame.",
    doIt: "Right hand over the right shoulder, left hand behind your back. Bring your fingers together and hold.",
    switchSides: "Now the other way: left hand over the left shoulder.",
    need: () => [J.shL, J.shR, J.wrL, J.wrR],
    read: (f, s) => {
      const up = sideIdx(s as "R" | "L"), lo = sideIdx(other(s as "R" | "L")), p = f.p;
      if (p[up.wr].y > p[up.sh].y) return { v: null, issues: [`${s === "R" ? "Right" : "Left"} hand over the shoulder`] };
      const a = p[up.ix].v > 0.3 ? p[up.ix] : p[up.wr], b = p[lo.ix].v > 0.3 ? p[lo.ix] : p[lo.wr];
      const sw = dist(p[J.shL], p[J.shR]);
      return { v: dist(a, b) / sw * (a.y > b.y ? -1 : 1), issues: [] };
    },
    finish: (rec, s, c) => {
      const v = bestHeld(rec, 2, "low"); if (v == null) return [];
      const cm = v * SHOULDERS * c.heightCm;
      const score = cm > 3 ? 1 : cm >= -1.5 ? 2 : 3;
      return [{ id: "shoulders", side: s, value: r1(cm), unit: "cm", score, issues: [],
        summary: cm > 3 ? `Fingers ${r0(cm)} cm apart` : cm >= -1.5 ? "Fingers touch" : `Fingers overlap by ${r0(-cm)} cm` }];
    },
  },
  {
    id: "hams", name: "Hamstrings", view: "side", sides: true, unit: "°", better: "high", windowSec: 20, holdSec: 1.5,
    place: "Phone on the floor 2–3 m to your side, on the side of the leg you lift. Whole body in the frame.",
    doIt: "Lie on your back. Lift the right leg, knee straight, as high as it goes, and hold. Other leg flat on the floor.",
    switchSides: "Now turn around and lift the left leg, with that side facing the phone.",
    need: (s) => { const t = sideIdx(s as "R" | "L"), o = sideIdx(other(s as "R" | "L")); return [t.hip, t.kn, t.an, o.hip, o.an]; },
    read: (f, s) => {
      const t = sideIdx(s as "R" | "L"), o = sideIdx(other(s as "R" | "L")), p = f.p, issues: string[] = [];
      if (angAt(p[t.hip], p[t.kn], p[t.an]) < 155) issues.push("Keep the knee straight");
      if (Math.abs(tilt(p[o.hip], p[o.an])) > 18) issues.push("Keep the other leg on the floor");
      return { v: angBetween(p[t.hip], p[t.an], p[o.hip], p[o.an]), issues };
    },
    scale: (v) => (v <= 45 ? 1 : v <= 80 ? 2 : 3),
  },
  {
    id: "hipint", name: "Internal hip rotation", view: "side", sides: true, unit: "°", better: "high", windowSec: 20, holdSec: 1.5,
    place: "Phone on the floor 2 m to your side, on the side you test. Whole body in the frame.",
    doIt: "Lie on your back, right hip and knee at 90°, shin flat like a table. Keep the knee still and swing the foot out, away from the other leg. Hold.",
    switchSides: "Now turn around and test the left leg, with that side facing the phone.",
    need: (s) => { const t = sideIdx(s as "R" | "L"); return [t.hip, t.kn, t.an]; },
    calib: { sec: 2, say: "Hip and knee at 90°, shin flat, foot pointing straight. Hold still.", take: (f, s) => {
      const t = sideIdx(s as "R" | "L"), p = f.p; return { ratio: dist(p[t.kn], p[t.an]) / dist(p[t.hip], p[t.kn]) };
    } },
    read: (f, s, c) => hipRot(f, s, c),
    scale: (v) => (v < 25 ? 1 : v <= 45 ? 2 : 3),
  },
  {
    id: "hipext", name: "External hip rotation", view: "side", sides: true, unit: "°", better: "high", windowSec: 20, holdSec: 1.5,
    place: "Same spot as before.",
    doIt: "Same start: hip and knee at 90°. Keep the knee still and swing the foot in, across toward the other leg. Hold.",
    switchSides: "Now turn around and test the left leg, with that side facing the phone.",
    need: (s) => { const t = sideIdx(s as "R" | "L"); return [t.hip, t.kn, t.an]; },
    calib: { sec: 2, say: "Hip and knee at 90°, shin flat, foot pointing straight. Hold still.", take: (f, s) => {
      const t = sideIdx(s as "R" | "L"), p = f.p; return { ratio: dist(p[t.kn], p[t.an]) / dist(p[t.hip], p[t.kn]) };
    } },
    read: (f, s, c) => hipRot(f, s, c),
    scale: (v) => (v < 25 ? 1 : v <= 45 ? 2 : 3),
  },
  {
    id: "lowback", name: "Lower back", view: "side", sides: false, unit: "°", better: "high", windowSec: 25, holdSec: 2,
    place: "Phone on the floor 2–3 m to your side. Whole body in the frame.",
    doIt: "Lie face down. Push up onto your elbows, hips on the floor. If you can, push up onto your hands, hips still down. Hold.",
    need: () => [J.shR, J.shL, J.hipR, J.hipL, J.knR, J.knL],
    calib: { sec: 2, say: "Lie flat, face down, still.", take: (f) => { const s = best(f), p = f.p; return { hipY: p[s.hip].y, len: dist(p[s.sh], p[s.an]) }; } },
    read: (f, _s, c) => {
      const s = best(f), p = f.p, issues: string[] = [];
      if (c.cal.hipY - p[s.hip].y > 0.06 * c.cal.len) issues.push("Keep your hips on the floor");
      const hands = p[s.wr].v > 0.4 && angAt(p[s.sh], p[s.el], p[s.wr]) > 145;
      return { v: Math.max(0, 180 - angAt(p[s.sh], p[s.hip], p[s.kn])), issues, extra: { hands } };
    },
    finish: (rec) => {
      const hipsDown = (r: Reading) => !r.issues.length;
      const handsHeld = bestHeld(rec, 3, "high", (r) => hipsDown(r) && !!r.extra?.hands);
      const handsBrief = bestHeld(rec, 1, "high", (r) => !!r.extra?.hands);
      const elbows = bestHeld(rec, 2, "high", hipsDown);
      const v = handsHeld ?? handsBrief ?? elbows; if (v == null) return [];
      const score = handsHeld != null ? 3 : handsBrief != null ? 2 : 1;
      return [{ id: "lowback", side: "x", value: r0(v), unit: "°", score, issues: score < 3 ? topIssues(rec) : [],
        summary: `Trunk lifted ${r0(v)}° ${score === 3 ? "on your hands, hips down" : score === 2 ? "on your hands, with difficulty" : "on your elbows"}` }];
    },
  },
  {
    id: "adduct", name: "Adductors", view: "front", sides: false, unit: "°", better: "high", windowSec: 35, holdSec: 3,
    place: "Phone 2 m in front of you, raised on a chair and tilted down so both legs are fully in the frame.",
    doIt: "Sit with your bottom against the wall, legs straight. Open them as wide as you can and hold 30 seconds.",
    need: () => [J.hipL, J.hipR, J.knL, J.knR, J.anL, J.anR],
    read: (f) => {
      const p = f.p, issues: string[] = [];
      if (angAt(p[J.hipL], p[J.knL], p[J.anL]) < 150 || angAt(p[J.hipR], p[J.knR], p[J.anR]) < 150) issues.push("Keep both legs straight");
      return { v: angBetween(p[J.hipL], p[J.anL], p[J.hipR], p[J.anR]), issues };
    },
    scale: (v) => (v <= 90 ? 1 : v <= 110 ? 2 : 3),
  },
  {
    id: "rot", name: "Upper body rotation", view: "front", sides: true, unit: "°", better: "high", windowSec: 25, holdSec: 2,
    place: "Phone 2 m in front of you at chest height. Sit facing it, upper body in the frame.",
    doIt: "Feet and knees together, stick across the front of your shoulders. Turn to your right as far as you can and hold.",
    switchSides: "Now turn to your left and hold.",
    need: () => [J.shL, J.shR, J.hipL, J.hipR],
    calib: { sec: 2, say: "Face the phone, shoulders square. Hold still.", take: (f) => ({ sw: dist(f.p[J.shL], f.p[J.shR]), hw: dist(f.p[J.hipL], f.p[J.hipR]) }) },
    read: (f, _s, c) => {
      const p = f.p, issues: string[] = [];
      if (dist(p[J.hipL], p[J.hipR]) < 0.85 * c.cal.hw) issues.push("Keep your hips and knees facing the phone");
      const r = Math.max(0, Math.min(1, dist(p[J.shL], p[J.shR]) / c.cal.sw));
      return { v: Math.acos(r) * DEG, issues };
    },
    scale: (v) => (v < 45 ? 1 : v < 70 ? 2 : 3),
  },
];

/* Hip rotation lying on the back, camera at the side: the shin swings sideways and looks shorter
   to the camera. Shorter by cos(angle), measured against the shin/thigh ratio at the start. */
function hipRot(f: Frame, s: Side, c: Ctx): Reading {
  const t = sideIdx(s as "R" | "L"), p = f.p, issues: string[] = [];
  if (fromVertical(p[t.hip], p[t.kn]) > 25) issues.push("Knee straight above the hip");
  const r = dist(p[t.kn], p[t.an]) / dist(p[t.hip], p[t.kn]);
  return { v: Math.acos(Math.max(0, Math.min(1, r / c.cal.ratio))) * DEG, issues };
}
/** The body side facing the camera (better seen). */
export function best(f: Frame) {
  const L = [J.shL, J.hipL, J.knL, J.anL].reduce((s, i) => s + f.p[i].v, 0), R = [J.shR, J.hipR, J.knR, J.anR].reduce((s, i) => s + f.p[i].v, 0);
  return sideIdx(L > R ? "L" : "R");
}
/** Trunk lean from vertical, signed so a backward lean is consistent whichever way the player faces. */
function lean(hip: Pt, sh: Pt) { return Math.atan2(sh.x - hip.x, hip.y - sh.y) * DEG; }


/** Default finish: best held value, mapped on the scale. */
export function finishTest(t: CamTest, rec: Rec[], s: Side, c: Ctx): Outcome[] {
  if (t.finish) return t.finish(rec, s, c);
  const clean = bestHeld(rec, t.holdSec, t.better, (r) => !r.issues.length);
  const v = clean ?? bestHeld(rec, t.holdSec, t.better);
  if (v == null) return [];
  return [{ id: t.id, side: s, value: r0(v), unit: t.unit, score: t.scale ? t.scale(v) : null,
    issues: clean == null ? topIssues(rec) : [], summary: t.label ? t.label(v) : `${r0(v)}${t.unit}` }];
}

/* -------------------------------------------------------------------------- */
/* Standing posture, front and side. Information for Sébastien, not a scored test. */
export interface Posture { shoulderTilt?: number; hipTilt?: number; headTilt?: number; headForward?: number; imgFront?: string; imgSide?: string; at?: string }
export function postureFront(fs: Frame[]): Pick<Posture, "shoulderTilt" | "hipTilt" | "headTilt"> {
  // Positive = the player's right side is lower.
  const sTilt = (a: number, b: number) => median(fs.map((f) => Math.atan2(f.p[a].y - f.p[b].y, Math.abs(f.p[a].x - f.p[b].x)) * DEG));
  return { shoulderTilt: r1(sTilt(J.shR, J.shL)), hipTilt: r1(sTilt(J.hipR, J.hipL)), headTilt: r1(sTilt(J.earR, J.earL)) };
}
export function postureSide(fs: Frame[]): Pick<Posture, "headForward"> {
  return { headForward: r0(median(fs.map((f) => { const s = best(f); return fromVertical(f.p[s.sh], f.p[s.ear]); }))) };
}
export function postureNotes(p: Posture): string[] {
  const out: string[] = [];
  const side = (v: number) => (v > 0 ? "right" : "left");
  if (p.shoulderTilt != null && Math.abs(p.shoulderTilt) >= 3) out.push(`${side(p.shoulderTilt)} shoulder lower by ${Math.abs(p.shoulderTilt)}°`);
  if (p.hipTilt != null && Math.abs(p.hipTilt) >= 3) out.push(`${side(p.hipTilt)} hip lower by ${Math.abs(p.hipTilt)}°`);
  if (p.headTilt != null && Math.abs(p.headTilt) >= 4) out.push(`head tilted to the ${side(p.headTilt)} by ${Math.abs(p.headTilt)}°`);
  if (p.headForward != null && p.headForward >= 15) out.push(`head forward of the shoulders (${p.headForward}°)`);
  return out;
}
export { avg };
