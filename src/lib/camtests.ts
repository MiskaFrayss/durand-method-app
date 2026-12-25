/* Every Baseline test the app can run for the player: what to set up, what to do, and an "engine"
   that watches the camera frames (or runs a timer) and produces the result.
   Mobility tests (hold your best position) live in pose.ts; this file adds the rest. */
import {
  CAM_TESTS, J, angAt, best, bestHeld, dist, finishTest, heldFor, other, postureFront, postureNotes, postureSide, sideIdx, tilt,
  type CamTest, type Ctx, type Frame, type Outcome, type Pt, type Rec, type Side, type Unit, type Posture,
} from "./pose";

export interface Live { msg: string; big?: string; unit?: string; prog?: number; left?: number; say?: string; done?: boolean; snap?: boolean }
export interface Engine {
  frame: (f: Frame | null, visible: boolean, t: number) => Live;
  finish: () => Outcome[];
  stop?: () => void;
  /** A big button shown while running (e.g. "I stopped"). */
  action?: { label: string; run: () => void };
}
export interface GuidedTest {
  id: string; name: string; sec: string;
  view: CamTest["view"];
  place: string; doIt: string;
  sides: boolean; switchSides?: string;
  /** Which side label means what, e.g. "standing on the right leg". */
  sideLabel?: (s: Side) => string;
  need: (s: Side) => number[];
  calib?: CamTest["calib"];
  rear?: boolean;            // use the back camera (phone far away on a stand)
  noCamera?: boolean;        // timer only
  input?: "kg";
  tapLine?: boolean;         // player taps the finish line on screen
  fills: string[];
  make: (s: Side, c: Ctx) => Engine;
  note?: string;             // extra line on the set-up card
  img?: string;              // demo picture (public/tests)
  video?: string;            // demo video, when Sébastien has filmed it (public/tests/<id>.mp4)
  measures?: string;         // what the app measures, in one line
}

const r0 = Math.round, r1 = (x: number) => Math.round(x * 10) / 10;
const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: Math.min(a.v, b.v) });
const out = (id: string, side: Side, value: number, unit: Unit, summary: string, issues: string[] = [], extra?: Record<string, number>): Outcome =>
  ({ id, side, value, unit, score: null, summary, issues, extra });
const fmtSec = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min ${r0(s % 60)} s` : `${r0(s)} s`);

/* ---------- mobility: best held position (wraps pose.ts) ---------- */
function holdEngine(T: CamTest, side: Side, c: Ctx): Engine {
  const rec: Rec[] = []; let t0 = -1, best: number | null = null, lastSnap = 0, stopped = false, lastSay = 0;
  let last: { t: number; r: ReturnType<CamTest["read"]> } | null = null;
  // Best position held so far, and when it last improved: the test ends early once the player has
  // held a good position and isn't improving any more (no need to wait out the whole window).
  let heldBest: number | null = null, lastImp = -1;
  // The photo is taken only while the player is actually doing the test: a clean reading clearly past where they
  // started (not standing around), and each time they reach a new best.
  let v0: number | null = null, shotBest: number | null = null, everDoing = false;
  const moved = T.unit === "cm" ? 2 : 12;
  const tol = T.unit === "cm" ? 2 : 6, step = T.unit === "cm" ? 1 : 2;
  return {
    frame(f, vis, t) {
      if (t0 < 0) t0 = t;
      let r = f && vis ? T.read(f, side, c) : null;
      // A short drop-out (a blink of the tracker) keeps the last reading instead of breaking the hold.
      if (!r && last && t - last.t < 0.6) r = last.r;
      if (!r) r = { v: null, issues: [f ? "Stay in the frame" : "I lost you"] };
      else if (f && vis) last = { t, r };
      rec.push({ t, r });
      const held = heldFor(rec, tol);
      let snap = false;
      if (r.v != null && !r.issues.length && f && vis) {
        if (v0 == null) v0 = r.v;
        // Adductors start in the test position (sitting, legs open), so any clean reading counts there.
        const doing = T.id === "adduct" || (T.better === "high" ? r.v >= v0 + moved : r.v <= v0 - moved);
        if (doing) everDoing = true;
        const better = shotBest == null || (T.better === "high" ? r.v > shotBest + step : r.v < shotBest - step);
        if (doing && better && t - lastSnap > 0.4) { shotBest = r.v; lastSnap = t; snap = true; }
        if (held >= T.holdSec * 0.8 && t - lastSnap > 0.4 && (best == null || (T.better === "high" ? r.v > best : r.v < best)) && doing) { best = r.v; lastSnap = t; snap = true; }
      }
      if (r.v != null && !r.issues.length && held >= T.holdSec) {
        if (heldBest == null || (T.better === "high" ? r.v > heldBest + step : r.v < heldBest - step)) { heldBest = r.v; lastImp = t; }
      }
      let say: string | undefined;
      if (r.issues.length && t - lastSay > 5) { lastSay = t; say = r.issues[0]; }
      const settled = heldBest != null && t - lastImp > 4;
      return { msg: r.issues[0] || (held >= T.holdSec ? "Got it. Push a little further if you can" : "Find your best position and hold still"),
        big: r.v == null ? undefined : String(r0(r.v)), unit: T.unit, prog: Math.min(1, held / T.holdSec), left: Math.ceil(T.windowSec - (t - t0)),
        done: stopped || settled || t - t0 >= T.windowSec, snap, say };
    },
    // Never actually did the movement (still standing, leg never lifted…): no result rather than a fake one.
    finish: () => (shotBest == null && everDoing === false ? [] : finishTest(T, rec, side, c)),
    stop: () => { stopped = true; },
  };
}

/* ---------- standing posture ---------- */
function postureEngine(view: "front" | "side"): Engine {
  const fs: Frame[] = []; let t0 = -1;
  return {
    frame(f, vis, t) { if (t0 < 0) t0 = t; if (f && vis) fs.push(f); return { msg: "Stand still…", left: Math.ceil(4 - (t - t0)), done: t - t0 >= 4, snap: t - t0 > 2 && t - t0 < 2.1 }; },
    finish() {
      if (fs.length < 10) return [];
      const p: Posture = view === "front" ? postureFront(fs) : postureSide(fs);
      return [{ ...out(`posture-${view}`, "x", 0, "°", postureNotes(p).join(", ") || "Nothing to flag"), extra: p as Record<string, number> }];
    },
  };
}

/* ---------- balance: time on one leg, best of 3 ---------- */
function balanceEngine(id: string, side: Side): Engine {
  const st = sideIdx(side as "R" | "L"), up = sideIdx(other(side as "R" | "L"));
  let phase: "wait" | "on" | "rest" = "wait", start = 0, onFrames = 0, failSince = -1, failWhy = "", restUntil = 0, anchorX = 0, stopped = false;
  const tries: number[] = []; const why: string[] = [];
  const MAX = 120;
  return {
    frame(f, vis, t) {
      const done = (say: string): Live => ({ msg: say, say, done: true });
      if (stopped) return done("Stopped.");
      if (phase === "rest") {
        if (t >= restUntil) { phase = "wait"; return { msg: "Lift your foot when ready", say: `Try ${tries.length + 1}. Lift your foot when ready.` }; }
        return { msg: "Rest", left: Math.ceil(restUntil - t) };
      }
      if (!f || !vis) {
        if (phase === "on" && failSince < 0) { failSince = t; failWhy = "Out of the frame"; }
        return { msg: "I can't see your whole body" };
      }
      const p = f.p, leg = dist(p[st.hip], p[st.an]) || 1;
      const lifted = p[st.an].y - p[up.an].y > 0.06 * leg;
      if (phase === "wait") {
        onFrames = lifted ? onFrames + 1 : 0;
        if (onFrames >= 3) { phase = "on"; start = t; anchorX = p[st.an].x; failSince = -1; return { msg: "Go!", say: "Timing.", big: "0", unit: "s" }; }
        return { msg: `Stand on your ${side === "R" ? "right" : "left"} leg, hands on your hips` };
      }
      // on
      const el = t - start;
      let fault = "";
      if (p[st.an].y - p[up.an].y < 0.02 * leg) fault = "Foot down";
      else if (Math.abs(p[st.an].x - anchorX) > 0.12 * leg) fault = "Standing foot moved";
      else if ([[J.wrL, J.hipL], [J.wrR, J.hipR]].some(([w, h]) => p[w].v > 0.5 && dist(p[w], p[h]) > 0.45 * leg)) fault = "Hands left your hips";
      if (fault) { if (failSince < 0) { failSince = t; failWhy = fault; } } else failSince = -1;
      const ended = el >= MAX || (failSince >= 0 && t - failSince > (failWhy === "Hands left your hips" ? 0.5 : 0.25));
      if (ended) {
        const dur = Math.min(MAX, (failSince >= 0 ? failSince : t) - start);
        tries.push(dur); why.push(el >= MAX ? "" : failWhy);
        if (el >= MAX || tries.length >= 3) return { msg: "Done", say: el >= MAX ? "Two minutes! Perfect." : `${r0(dur)} seconds. Done.`, done: true };
        phase = "rest"; restUntil = t + 15;
        return { msg: `${r0(dur)} s`, say: `${r0(dur)} seconds. ${failWhy}. Rest 15 seconds.` };
      }
      return { msg: `Try ${tries.length + 1} of 3`, big: String(Math.floor(el)), unit: "s", prog: el / MAX, snap: el > 3 && el < 3.1 };
    },
    finish() {
      if (!tries.length) return [];
      const b = Math.max(...tries), k = tries.indexOf(b);
      return [out(id, side, r0(b), "sec", `${fmtSec(b)} (best of ${tries.length}: ${tries.map((x) => r0(x)).join(", ")} s)`, why[k] ? [`Ended by: ${why[k].toLowerCase()}`] : [])];
    },
    stop: () => { stopped = true; },
  };
}

/* ---------- wall sit and plank: hold the position as long as possible ---------- */
function holdTimeEngine(id: "chair" | "plank"): Engine {
  const MAX = 240;
  let phase: "wait" | "on" = "wait", inSince = -1, start = 0, faultSince = -1, fault = "", lastWarn = 0, stopped = false, result: number | null = null, endWhy = "";
  const angles: number[] = [];
  const check = (f: Frame): { inPos: boolean; fault: string; ang: number } => {
    const s = best(f), p = f.p;
    if (id === "chair") {
      const knee = angAt(p[s.hip], p[s.kn], p[s.an]), thigh = Math.abs(tilt(p[s.hip], p[s.kn]));
      const inPos = knee >= 70 && knee <= 112 && thigh < 22;
      return { inPos, fault: inPos ? "" : knee > 112 ? "Slide down to 90°" : "Thighs level with the floor", ang: knee };
    }
    const body = angAt(p[s.sh], p[s.hip], p[s.an]), knee = angAt(p[s.hip], p[s.kn], p[s.an]), level = Math.abs(tilt(p[s.sh], p[s.an]));
    // Hips below the shoulder–ankle line = sagging; above = piking.
    const line = p[s.sh].y + (p[s.an].y - p[s.sh].y) * ((p[s.hip].x - p[s.sh].x) / ((p[s.an].x - p[s.sh].x) || 1));
    const inPos = body >= 160 && knee >= 150 && level < 35;
    return { inPos, fault: inPos ? "" : knee < 150 ? "Knees off the floor, legs straight" : p[s.hip].y > line ? "Hips up a little" : "Hips down a little", ang: body };
  };
  return {
    frame(f, vis, t) {
      if (stopped && phase === "on") { result = t - start; endWhy = "stopped"; return { msg: "Stopped", done: true }; }
      if (stopped) return { msg: "Stopped", done: true };
      if (!f || !vis) {
        if (phase === "on") { if (faultSince < 0) { faultSince = t; fault = "Out of the frame"; } if (t - faultSince > 3) { result = faultSince - start; endWhy = fault; return { msg: "Done", done: true, say: `${r0(result)} seconds.` }; } }
        return { msg: "I can't see your whole body" };
      }
      const c = check(f);
      if (phase === "wait") {
        if (c.inPos) { if (inSince < 0) inSince = t; if (t - inSince > 0.6) { phase = "on"; start = inSince; return { msg: "Timing", say: "Timing. Hold it.", big: "0", unit: "s" }; } }
        else inSince = -1;
        return { msg: c.fault ? `Get in position: ${c.fault.toLowerCase()}` : "Get in position" };
      }
      const el = t - start;
      angles.push(c.ang);
      let say: string | undefined;
      if (!c.inPos) {
        if (faultSince < 0) { faultSince = t; fault = c.fault; }
        if (t - lastWarn > 2.5) { lastWarn = t; say = c.fault; }
        if (t - faultSince > 3) { result = faultSince - start; endWhy = fault; return { msg: "Done", done: true, say: `${r0(result)} seconds. Well done.` }; }
      } else faultSince = -1;
      if (el >= MAX) { result = MAX; return { msg: "Four minutes!", done: true, say: "Four minutes! Amazing." }; }
      return { msg: c.inPos ? "Hold…" : c.fault, big: String(Math.floor(el)), unit: "s", prog: el / MAX, say, snap: el > 5 && el < 5.1 };
    },
    finish() {
      if (result == null || result < 3) return [];
      const issues: string[] = [];
      if (endWhy && endWhy !== "stopped") issues.push(`Ended by: ${endWhy.toLowerCase()}`);
      if (id === "chair" && angles.length && angles.reduce((a, b) => a + b, 0) / angles.length > 102) issues.push("Knees above 90° most of the time (easier than the test)");
      return [out(id, "x", r0(result), "sec", fmtSec(result), issues)];
    },
    stop: () => { stopped = true; },
  };
}

/* ---------- long jump / triple jump: takeoff toes to landing heels, best of 3 ---------- */
function jumpEngine(id: "jump1" | "jump3", c: Ctx): Engine {
  type St = "settle" | "armed" | "air" | "landed" | "back";
  let st: St = "settle", stillSince = -1, lastHip: Pt | null = null, squatSince = -1, squatOk = false, stopped = false;
  let floorY = 0, hpx = 0, startHip: Pt | null = null, toes: number[] = [], landHeels: number[] = [], landT = -1, airborneOnce = false;
  const jumps: { cm: number; squat: boolean }[] = [];
  return {
    frame(f, vis, t) {
      if (stopped) return { msg: "Stopped", done: true };
      if (!f || !vis) { if (st === "air") return { msg: "…" }; return { msg: "I can't see your whole body, feet included" }; }
      const p = f.p, hip = mid(p[J.hipL], p[J.hipR]);
      const vel = lastHip ? dist(hip, lastHip) : 0; lastHip = hip;
      const feetY = Math.max(p[J.anL].y, p[J.anR].y);
      if (st === "settle" || st === "back") {
        // Standing still at the line: learn the floor, the scale and the takeoff toes.
        const still = vel < 0.006 * (hpx || 400);
        // After a jump: only re-arm once the player is back near the line.
        if (st === "back" && startHip && Math.abs(hip.x - startHip.x) > 0.25 * hpx) { stillSince = -1; return { msg: "Walk back to the line and stand still" }; }
        if (still) { if (stillSince < 0) stillSince = t; } else stillSince = -1;
        if (stillSince >= 0 && t - stillSince > 1) {
          floorY = Math.max(p[J.heL].y, p[J.heR].y, p[J.ftL].y, p[J.ftR].y);
          hpx = floorY - p[J.nose].y; startHip = hip; toes = [p[J.ftL].x, p[J.ftR].x]; squatSince = -1; squatOk = false; airborneOnce = false;
          st = "armed";
          return { msg: "Half squat, hold 2 seconds, then jump!", say: jumps.length ? `Jump ${jumps.length + 1}. Half squat, hold, then jump.` : "Ready. Half squat, hold two seconds, then jump as far as you can." };
        }
        return { msg: st === "back" ? "Walk back to the line and stand still" : "Stand still at the line" };
      }
      const anklesUp = Math.min(floorY - p[J.anL].y, floorY - p[J.anR].y) > 0.06 * hpx;
      if (st === "armed") {
        const knee = Math.min(angAt(p[J.hipL], p[J.knL], p[J.anL]), angAt(p[J.hipR], p[J.knR], p[J.anR]));
        if (knee < 140) { if (squatSince < 0) squatSince = t; if (t - squatSince >= 1.8) squatOk = true; } else if (!anklesUp) squatSince = -1;
        if (anklesUp) { st = "air"; airborneOnce = true; return { msg: "…" }; }
        return { msg: squatOk ? "Jump!" : squatSince >= 0 ? "Hold…" : "Half squat, hold 2 seconds" };
      }
      if (st === "air") {
        if (!anklesUp && feetY > floorY - 0.04 * hpx) { st = "landed"; landT = t; landHeels = [p[J.heL].x, p[J.heR].x]; }
        return { msg: "…" };
      }
      // landed: wait to see it was the final landing (feet stay down), then measure
      if (anklesUp) { st = "air"; return { msg: "…" }; }
      if (t - landT < 0.6) return { msg: "…" };
      const dir = Math.sign(hip.x - startHip!.x) || 1;
      const toe = dir > 0 ? Math.max(...toes) : Math.min(...toes);
      const heel = dir > 0 ? Math.min(...landHeels) : Math.max(...landHeels);
      const cm = Math.max(0, (heel - toe) * dir) * ((0.93 * c.heightCm) / hpx);
      if (!airborneOnce || cm < 30) { st = "back"; stillSince = -1; return { msg: "That didn't look like a jump. Back to the line", say: "I didn't catch that one. Back to the line." }; }
      jumps.push({ cm, squat: squatOk });
      const done = jumps.length >= 3;
      st = "back"; stillSince = -1;
      return { msg: `${r0(cm)} cm`, big: String(r0(cm)), unit: "cm", snap: true, done,
        say: `${r0(cm)} centimeters.${squatOk ? "" : " Hold the half squat two seconds next time."}${done ? " Done." : " Walk back to the line."}` };
    },
    finish() {
      if (!jumps.length) return [];
      const b = jumps.reduce((a, x) => (x.cm > a.cm ? x : a));
      return [out(id, "x", r0(b.cm), "cm", `${r0(b.cm)} cm (best of ${jumps.length}: ${jumps.map((j) => r0(j.cm)).join(", ")})`, b.squat ? [] : ["No 2-second half squat before the jump"])];
    },
    stop: () => { stopped = true; },
  };
}

/* ---------- gym machines: count clean reps at the weight the player entered ---------- */
interface RepCfg { joint: "knee" | "elbow"; home: "ext" | "flex"; ext: number; flex: number; trunk?: boolean }
const REPS: Record<string, RepCfg> = {
  legext: { joint: "knee", home: "flex", ext: 155, flex: 105 },
  legcurl: { joint: "knee", home: "ext", ext: 145, flex: 85 },
  legpress: { joint: "knee", home: "ext", ext: 145, flex: 100 },
  rowing: { joint: "elbow", home: "ext", ext: 145, flex: 85, trunk: true },
  bench: { joint: "elbow", home: "ext", ext: 150, flex: 100 },
};
/** Weight you could lift 10 times, from n reps at kg (Epley). */
export const tenRepKg = (kg: number, n: number) => Math.round(((kg * (1 + n / 30)) / (1 + 10 / 30)) * 2) / 2;
function repsEngine(id: string, c: Ctx): Engine {
  const cfg = REPS[id], kg = c.kg || 0;
  let reps = 0, partial = 0, swings = 0, state: "home" | "out" | "far" = "home", trunk0: number | null = null, trunkMax = 0, lastRep = -1, t0 = -1, stopped = false, lastSay = 0;
  const angOf = (f: Frame) => { const s = best(f), p = f.p; return cfg.joint === "knee" ? angAt(p[s.hip], p[s.kn], p[s.an]) : angAt(p[s.sh], p[s.el], p[s.wr]); };
  const atHome = (a: number) => (cfg.home === "ext" ? a >= cfg.ext : a <= cfg.flex);
  const atFar = (a: number) => (cfg.home === "ext" ? a <= cfg.flex : a >= cfg.ext);
  const left = (a: number) => (cfg.home === "ext" ? a < cfg.ext - 25 : a > cfg.flex + 25);
  return {
    frame(f, vis, t) {
      if (t0 < 0) t0 = t;
      const finished = (why: string): Live => ({ msg: why, done: true, say: `${reps} clean reps. Done.` });
      if (stopped) return finished("Stopped");
      if (reps > 0 && t - lastRep > 8) return finished("Done");
      if (t - t0 > 150) return finished("Time's up");
      if (!f || !vis) return { msg: "I can't see the arm or leg that moves", big: String(reps), unit: "reps" };
      const a = angOf(f), s = best(f);
      if (cfg.trunk) { const tr = Math.abs(tilt(f.p[s.hip], f.p[s.sh])); if (trunk0 == null && state === "home") trunk0 = tr; if (trunk0 != null) trunkMax = Math.max(trunkMax, Math.abs(tr - trunk0)); }
      let say: string | undefined;
      if (state === "home" && left(a)) { state = "out"; trunkMax = 0; }
      if (state === "out" && atFar(a)) state = "far";
      if ((state === "out" || state === "far") && atHome(a)) {
        if (state === "far") {
          reps++; lastRep = t; say = String(reps);
          if (cfg.trunk && trunkMax > 15) { swings++; if (t - lastSay > 6) { lastSay = t; say = `${reps}. Keep your back still.`; } }
        } else { partial++; if (t - lastSay > 4) { lastSay = t; say = "Full range please"; } }
        state = "home";
      }
      return { msg: reps >= 10 ? "10! Keep going if you can, or stop" : state === "out" ? "All the way…" : "Go", big: String(reps), unit: "reps", prog: Math.min(1, reps / 10), say, snap: reps === 3 && state === "far" };
    },
    finish() {
      if (!reps) return [];
      const est = reps === 10 ? kg : tenRepKg(kg, reps);
      const issues: string[] = [];
      if (partial) issues.push(`${partial} half rep${partial > 1 ? "s" : ""} not counted`);
      if (swings) issues.push(`Back swung on ${swings} rep${swings > 1 ? "s" : ""}`);
      if (reps !== 10) issues.push(`Estimated from ${reps} reps at ${kg} kg`);
      return [{ ...out(id, "x", est, "kg", reps === 10 ? `10 clean reps at ${kg} kg` : `${reps} clean reps at ${kg} kg → about ${est} kg for 10`, issues), extra: { reps, kg } }];
    },
    stop: () => { stopped = true; },
  };
}

/* ---------- sprints on court: start on the first move, stop at the finish, best of 3 ---------- */
function crossT(a: Pt, b: Pt, l: [Pt, Pt]): number | null {
  // Fraction along a→b where it crosses the line l (infinite line), or null.
  const sd = (p: Pt) => (l[1].x - l[0].x) * (p.y - l[0].y) - (l[1].y - l[0].y) * (p.x - l[0].x);
  const da = sd(a), db = sd(b);
  if (da === 0 || Math.sign(da) === Math.sign(db)) return null;
  return da / (da - db);
}
function sprintEngine(id: "shuttle" | "star", c: Ctx): Engine {
  type St = "settle" | "armed" | "run" | "rest";
  let st: St = "settle", stillSince = -1, rest: Pt | null = null, hpx = 0, lastP: Pt | null = null, lastT = 0, start = 0, lastEvent = -1, away = false, returns = 0, restUntil = 0, stopped = false, slowSince = -1;
  const runs: { sec: number; returns: number }[] = [];
  let hist: { t: number; p: Pt }[] = [];
  return {
    frame(f, vis, t) {
      if (stopped) return { msg: "Stopped", done: true };
      if (st === "rest") { if (t < restUntil) return { msg: "Rest, then walk back to the start", left: Math.ceil(restUntil - t) }; st = "settle"; stillSince = -1; return { msg: "Back to the start", say: `Run ${runs.length + 1}. Back to the start and stand still.` }; }
      const p = f && f.p[J.hipL].v > 0.4 && f.p[J.hipR].v > 0.4 ? mid(f.p[J.hipL], f.p[J.hipR]) : null;
      if (st === "settle") {
        if (!p || !f || !vis) { lastP = p; return { msg: "Stand at the start, whole body in the frame" }; }
        const v = lastP ? dist(p, lastP) : 99; lastP = p; lastT = t;
        const h = Math.max(f.p[J.anL].y, f.p[J.anR].y) - f.p[J.nose].y;
        if (v < 0.01 * h) { if (stillSince < 0) stillSince = t; } else stillSince = -1;
        if (stillSince >= 0 && t - stillSince > 1) { rest = p; hpx = h; st = "armed"; returns = 0; away = false; lastEvent = -1;
          return { msg: "Go when you're ready", say: runs.length ? "Go when you're ready." : "Ready. Go when you're ready. The clock starts when you move." }; }
        return { msg: "Stand still at the start" };
      }
      if (st === "armed") {
        if (p) hist.push({ t, p }); while (hist.length && hist[0].t < t - 1.5) hist.shift();
        if (p && dist(p, rest!) > 0.12 * hpx) {
          // Back-date the start to the last moment the hips were still at the start.
          let k = hist.length - 1; while (k > 0 && dist(hist[k].p, rest!) > 0.03 * hpx) k--;
          start = hist[k] && dist(hist[k].p, rest!) <= 0.03 * hpx ? hist[k].t : t - 1 / 30; st = "run"; slowSince = -1; hist = [];
          lastP = p; lastT = t; return { msg: "Run!", big: "0.0", unit: "s" };
        }
        if (p) { lastP = p; lastT = t; }
        return { msg: "Go when you're ready" };
      }
      // run
      const el = t - start;
      if (p && lastP) {
        if (id === "shuttle" && c.line) { const k = crossT(lastP, p, c.line); if (k != null) lastEvent = lastT + k * (t - lastT); }
        if (id === "star") {
          const d = dist(p, rest!);
          if (d > 0.7 * hpx) away = true;
          if (away && d < 0.35 * hpx) { away = false; returns++; lastEvent = lastT + (t - lastT) * 0.5; }
        }
        const sp = dist(p, lastP) / Math.max(1e-3, t - lastT);
        if (sp < 0.4 * hpx && el > 3) { if (slowSince < 0) slowSince = t; } else slowSince = -1;
      }
      if (p) { lastP = p; lastT = t; }
      const ended = (slowSince >= 0 && t - slowSince > 1.5) || el > 40;
      if (ended) {
        if (lastEvent < 0) { st = "rest"; restUntil = t + 20; return { msg: "Missed it", say: id === "shuttle" ? "I didn't see you cross the finish line. Let's do that one again." : "I didn't see you come back to the middle. Again." }; }
        const sec = lastEvent - start; runs.push({ sec, returns });
        const done = runs.length >= 3;
        st = "rest"; restUntil = t + 60;
        return { msg: `${r1(sec)} s`, big: r1(sec).toFixed(1), unit: "s", done, snap: true, say: `${r1(sec).toFixed(1)} seconds.${done ? " Done." : " Rest one minute."}` };
      }
      return { msg: "Run!", big: el.toFixed(1), unit: "s" };
    },
    finish() {
      if (!runs.length) return [];
      const b = runs.reduce((a, x) => (x.sec < a.sec ? x : a));
      const issues = id === "star" && b.returns !== 5 ? [`I counted ${b.returns} returns to the middle (should be 5)`] : [];
      return [out(id, "x", r1(b.sec), "sec", `${r1(b.sec).toFixed(1)} s (best of ${runs.length}: ${runs.map((r) => r1(r.sec).toFixed(1)).join(", ")})`, issues)];
    },
    stop: () => { stopped = true; },
  };
}

/* ---------- court interval: 4 lengths in 20 s, 20 s rest; the camera checks the return ---------- */
function intervalEngine(): Engine {
  let st: "settle" | "go" | "rest" = "settle", stillSince = -1, home: Pt | null = null, hpx = 0, repStart = 0, back = false, held = 0, misses = 0, rep = 0, lastBeep = -1, stopped = false, lastP: Pt | null = null;
  return {
    frame(f, vis, t) {
      if (stopped) return { msg: "Stopped", done: true, say: `${held} reps.` };
      const p = f && f.p[J.hipL].v > 0.4 ? mid(f.p[J.hipL], f.p[J.hipR]) : null;
      if (st === "settle") {
        if (!p || !f || !vis) return { msg: "Stand on the baseline, whole body in the frame" };
        const v = lastP ? dist(p, lastP) : 99; lastP = p;
        const h = Math.max(f.p[J.anL].y, f.p[J.anR].y) - f.p[J.nose].y;
        if (v < 0.01 * h) { if (stillSince < 0) stillSince = t; } else stillSince = -1;
        if (stillSince >= 0 && t - stillSince > 1) { home = p; hpx = h; st = "rest"; repStart = t + 5; return { msg: "Get ready", say: "Ready. First rep in 5 seconds. Four lengths, 5 seconds each." }; }
        return { msg: "Stand still on the baseline" };
      }
      if (st === "rest") {
        const left = repStart - t;
        if (left <= 3 && Math.ceil(left) !== lastBeep) { lastBeep = Math.ceil(left); if (lastBeep > 0) return { msg: "Get ready", left: lastBeep, say: String(lastBeep) }; }
        if (left <= 0) { st = "go"; rep++; back = false; lastBeep = -1; return { msg: `Rep ${rep}`, big: String(rep), say: "Go!" }; }
        return { msg: `Rest · ${held} reps held`, left: Math.ceil(left), big: String(held), unit: "reps" };
      }
      // go
      const el = t - repStart;
      if (p && home && el > 15 && dist(p, home) < 0.6 * hpx) back = true;
      const beat = Math.floor(el / 5);
      let say: string | undefined;
      if (beat !== lastBeep && beat >= 1 && beat <= 3) { lastBeep = beat; say = "Turn"; }
      if (el >= 20.7) {
        if (back) { held++; misses = 0; } else misses++;
        if (misses >= 2) return { msg: "Done", done: true, say: `Done. ${held} reps held.` };
        st = "rest"; repStart = t + 20 - 0.7; lastBeep = -1;
        return { msg: back ? "Good" : "Missed the pace", say: back ? `${held}. Rest.` : "Missed. Rest, and try to make the next one." };
      }
      return { msg: `Rep ${rep}: length ${Math.min(4, beat + 1)}`, big: String(Math.ceil(20 - el)), unit: "s", prog: el / 20, say };
    },
    finish: () => (held || rep ? [out("interval", "x", held, "reps", `${held} reps held at the pace`)] : []),
    stop: () => { stopped = true; },
  };
}

/* ---------- treadmill: the app runs the stages, the player taps "I stopped" ---------- */
function treadmillEngine(): Engine {
  let t0 = -1, stoppedAt = -1;
  const stageAt = (el: number) => Math.floor(el / 90);     // 60 s run + 30 s rest
  const kmh = (k: number) => 8 + k;
  const mph = (k: number) => (kmh(k) / 1.609).toFixed(1);
  let lastSaid = "";
  let completed = 0;
  return {
    frame(_f, _v, t) {
      if (t0 < 0) t0 = t + 5;
      if (stoppedAt >= 0) return { msg: "Done", done: true, say: completed ? `Last stage completed: ${completed} kilometers per hour.` : "No stage completed." };
      const el = t - t0;
      if (el < 0) return { msg: "Treadmill at 2% incline. Starting in…", left: Math.ceil(-el), big: "8", unit: "km/h" };
      const k = stageAt(el), inStage = el - k * 90, running = inStage < 60;
      const key = `${k}-${running}`;
      let say: string | undefined;
      if (key !== lastSaid) { lastSaid = key; say = running ? `Stage ${k + 1}: ${kmh(k)} kilometers per hour, ${mph(k)} miles per hour. Go.` : "Stop. 30 seconds rest."; }
      if (!running) completed = kmh(k);
      return { msg: running ? `Stage ${k + 1}: ${kmh(k)} km/h (${mph(k)} mph)` : `Rest · next: ${kmh(k + 1)} km/h (${mph(k + 1)} mph)`,
        big: String(running ? kmh(k) : kmh(k + 1)), unit: "km/h", left: Math.ceil(running ? 60 - inStage : 90 - inStage), prog: running ? inStage / 60 : 1, say };
    },
    finish: () => (completed ? [out("tread_speed", "x", completed, "km/h", `Last stage completed: ${completed} km/h (${(completed / 1.609).toFixed(1)} mph)`)] : []),
    action: { label: "I stopped", run: () => { stoppedAt = 1; } },
    stop: () => { stoppedAt = 1; },
  };
}

/* ========================================================================== */
const both = () => [J.shL, J.shR, J.hipL, J.hipR, J.knL, J.knR, J.anL, J.anR];
const hips = () => [J.hipL, J.hipR];
const fromMobility = (T: CamTest): GuidedTest => ({
  id: T.id, name: T.name, sec: "Mobility", view: T.view, place: T.place, doIt: T.doIt, sides: T.sides, switchSides: T.switchSides,
  need: T.need, calib: T.calib, fills: T.fills || [T.id], make: (s, c) => holdEngine(T, s, c),
});
const gym = (id: string, name: string, view: string, doIt: string): GuidedTest => ({
  id, name, sec: "Power", view: "side", sides: false, input: "kg", fills: [id],
  place: `Phone 2–3 m to the side of the machine, ${view} in the frame. Ask someone to hold it, or lean it on something.`,
  doIt, need: () => [], make: (_s, c) => repsEngine(id, c),
  note: "Type the weight first. The camera counts your clean reps and checks the range; it can't read the plates.",
});

export const GUIDED: GuidedTest[] = [
  { id: "posture-front", name: "Standing posture: front", sec: "Mobility", view: "front", sides: false, fills: [],
    place: "Phone 2–3 m in front of you at waist height. Whole body in the frame, head to feet.", doIt: "Stand tall, arms relaxed by your sides, looking straight ahead.",
    need: () => [J.shL, J.shR, J.hipL, J.hipR, J.earL, J.earR, J.anL, J.anR], make: () => postureEngine("front") },
  { id: "posture-side", name: "Standing posture: side", sec: "Mobility", view: "side", sides: false, fills: [],
    place: "Same spot. Turn so your side faces the phone.", doIt: "Stand tall, arms relaxed, looking straight ahead.",
    need: () => [J.shL, J.shR, J.hipL, J.hipR], make: () => postureEngine("side") },
  ...CAM_TESTS.map(fromMobility),

  { id: "balopen", name: "Balance, eyes open", sec: "Balance", view: "front", sides: true, fills: ["balopen"],
    place: "Phone 2–3 m in front of you at waist height, whole body in the frame. In socks.",
    doIt: "Hands on your hips. Lift your left foot and stand on your right leg as long as you can. 3 tries, we keep the best. The clock starts when your foot lifts.",
    switchSides: "Now stand on your left leg.", sideLabel: (s) => (s === "R" ? "on the right leg" : "on the left leg"),
    need: both, make: (s) => balanceEngine("balopen", s) },
  { id: "balclosed", name: "Balance, eyes closed", sec: "Balance", view: "front", sides: true, fills: ["balclosed"],
    place: "Same spot.", doIt: "Same, eyes closed. Close your eyes, then lift your foot. The voice tells you when each try ends.",
    switchSides: "Now stand on your left leg, eyes closed.", sideLabel: (s) => (s === "R" ? "on the right leg" : "on the left leg"),
    need: both, make: (s) => balanceEngine("balclosed", s) },

  { id: "jump1", name: "Standing long jump", sec: "Power", view: "side", sides: false, fills: ["jump1"], rear: true,
    place: "Phone 4–5 m to the side, on a stand or a bench, landscape. You need to see the line AND 3 m in front of it, whole body.",
    doIt: "Toes at the line. Half squat, hold 2 seconds, jump as far as you can (arms allowed) and stick the landing. 3 jumps.",
    need: both, make: (_s, c) => jumpEngine("jump1", c) },
  { id: "jump3", name: "Triple jump", sec: "Power", view: "side", sides: false, fills: ["jump3"], rear: true,
    place: "Phone 6–7 m to the side, landscape. It must see the line and about 7 m in front of it. No room? Measure by hand.",
    doIt: "Both feet on the line: right, left, land on both feet and stick it. 3 tries.",
    need: both, make: (_s, c) => jumpEngine("jump3", c) },
  gym("legext", "Leg extension", "your leg and hip", "Warm up (20 reps light, then 15). Then 10 reps at the weight you can lift 10 times, full range."),
  gym("legcurl", "Leg curl", "your leg and hip", "Warm up first. Then 10 reps, full range, at the weight you can lift 10 times."),
  gym("legpress", "Horizontal leg press", "your hip, knee and ankle", "Down to 90° at the knee, then push back up. 10 reps at the weight you can press 10 times."),
  { id: "chair", name: "Wall sit (chair)", sec: "Power", view: "side", sides: false, fills: ["chair"],
    place: "Phone 2 m to your side, whole body in the frame.", doIt: "Back and head on the wall, slide down to 90° at the knees. The clock starts when you're in position and stops when you come up.",
    need: () => [J.hipL, J.hipR, J.knL, J.knR, J.anL, J.anR], make: () => holdTimeEngine("chair") },
  { id: "plank", name: "Plank", sec: "Power", view: "side", sides: false, fills: ["plank"],
    place: "Phone on the floor 2 m to your side, whole body in the frame.", doIt: "On your forearms, shoulders, hips and ankles in line. The clock starts when you're straight and stops if your hips drop or rise for 3 seconds.",
    need: () => [J.shL, J.shR, J.hipL, J.hipR, J.anL, J.anR], make: () => holdTimeEngine("plank") },
  gym("rowing", "Seated row", "your arm, shoulder and hip", "Sit tall, pull to the stomach, arms straight at the start of each rep. 10 reps."),
  gym("bench", "Bench press (or seated press)", "your arm and shoulder", "Bar to the chest (or handles to the chest), arms straight at the top. 10 reps."),

  { id: "shuttle", name: "Shuttle", sec: "Speed", view: "court", sides: false, fills: ["shuttle"], rear: true, tapLine: true,
    place: "Phone on a bench or the fence, behind the court, landscape, rear camera. It must see the whole run: the alley and the service line.",
    doIt: "Start when you want from the alley: 5 sprints alley to service line, facing the net; the 5th is a straight sprint through the line. 3 runs.",
    need: hips, make: (_s, c) => sprintEngine("shuttle", c), note: "Tap the finish line on the picture: two taps, one at each end." },
  { id: "star", name: "Star", sec: "Speed", view: "court", sides: false, fills: ["star"], rear: true,
    place: "Phone high behind the baseline (fence or bench), landscape, rear camera, seeing the middle of the court and all 5 corners.",
    doIt: "Start in the middle. Corner 1 and back, 2 and back, 3 and back running backwards, 4 and back, 5 and sprint to the middle. The clock starts when you move. 3 runs.",
    need: hips, make: (_s, c) => sprintEngine("star", c) },

  { id: "interval", name: "Court interval", sec: "Cardio", view: "court", sides: false, fills: ["interval"], rear: true,
    place: "Phone behind your baseline, landscape, rear camera, seeing you on the baseline.",
    doIt: "Baseline to baseline, 4 lengths in 20 seconds (the voice says turn every 5 seconds), then 20 seconds rest. Keep going until you can't hold the pace.",
    need: both, make: () => intervalEngine() },
  { id: "tread_speed", name: "Treadmill", sec: "Cardio", view: "none", sides: false, fills: ["tread_speed"], noCamera: true,
    place: "No camera needed. Keep the phone where you can hear it.",
    doIt: "2% incline. The voice gives you each stage: start at 8 km/h (5.0 mph), +1 km/h every minute, 30 seconds rest between stages. Tap \"I stopped\" when you stop.",
    need: () => [], make: () => treadmillEngine() },
];
/* Demo pictures (Sébastien's test sheet) and what each test measures, for the set-up screen. */
const IMG: Record<string, string> = { squat: "squat", tread_speed: "treadmill" };
const MEASURES: Record<string, string> = {
  "posture-front": "How level your shoulders, hips and head are.", "posture-side": "Whether your head sits forward of your shoulders.",
  post: "How close your fingertips get to the floor, legs straight.", squat: "Whether your heels stay down and the stick stays in line with your back.",
  lats: "How far your straight arms go back toward the wall without arching your back.", dorsi: "How far your toes can be from the wall with the knee touching it.",
  shoulders: "The gap between your fingers behind your back.", hams: "How high your straight leg goes.",
  hipint: "How far your foot swings out while the knee stays still.", hipext: "How far your foot swings in while the knee stays still.",
  lowback: "How far you can push up with your hips on the floor.", adduct: "The angle between your legs.", rot: "How far your shoulders turn while your hips stay still.",
  balopen: "How long you stay on one leg. Best of 3.", balclosed: "How long you stay on one leg, eyes closed. Best of 3.",
  jump1: "The distance from the line to your heels. Best of 3.", jump3: "The distance from the line to your heels. Best of 3.",
  legext: "Your clean, full-range reps at the weight you enter.", legcurl: "Your clean, full-range reps at the weight you enter.",
  legpress: "Your clean, full-range reps at the weight you enter.", rowing: "Your clean, full-range reps at the weight you enter.",
  bench: "Your clean, full-range reps at the weight you enter.", chair: "How long you hold 90° against the wall.", plank: "How long you hold a straight plank.",
  shuttle: "Your time, from your first move to the finish line. Best of 3.", star: "Your time, from your first move back to the middle. Best of 3.",
  interval: "How many 20-second reps you complete at the pace.", tread_speed: "The last stage you complete.",
};
for (const g of GUIDED) { if (!g.id.startsWith("posture")) g.img = `/tests/${IMG[g.id] || g.id}.jpg`; g.measures = MEASURES[g.id]; }

export const guidedById = (id: string) => GUIDED.find((g) => g.id === id);
/** The guided test that fills a Baseline result. */
export const guidedFor = (testId: string) => GUIDED.find((g) => g.fills.includes(testId));
export const SECS = ["Mobility", "Balance", "Power", "Speed", "Cardio"];
