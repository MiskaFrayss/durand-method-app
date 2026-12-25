"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePlayer } from "@/components/playerContext";
import { PoseCam, type PoseCamHandle } from "@/components/PoseCam";
import { testById, TESTS } from "@/lib/tests";
import { GUIDED, SECS, type Engine, type GuidedTest } from "@/lib/camtests";
import { speak as rawSpeak, talking, unlock } from "@/lib/voice";
import { unitsOf, unitText, unitLabel, toShown, fromShown, resultShown, type Units } from "@/lib/units";
import { J, type Ctx, type Frame, type Outcome, type Pt, type Side } from "@/lib/pose";

/* Guided Baseline tests: the phone shows and says what to do, watches with the camera (or runs the
   clock for the treadmill), measures, writes the result, then moves on to the next test. */

type Step = { g: GuidedTest; side: Side };
type Phase = "intro" | "count" | "find" | "calib" | "measure" | "result" | "done";

const sideTxt = (s: Step) => (s.side === "x" ? "" : s.g.sideLabel ? ` (${s.g.sideLabel(s.side)})` : s.side === "R" ? ": right" : ": left");
const stepName = (s: Step) => `${s.g.name}${sideTxt(s)}`;
/* Feet/inches or meters for everything the voice says (set from the player's choice on each render). */
let UNITS: Units = "imperial";
const setSpeechUnits = (u: Units) => { UNITS = u; };
const speak = (t: string) => rawSpeak(unitText(t, UNITS));

/* Tests a phone camera can't measure precisely (a few cm, feet and fingertips are hard to see).
   The camera still coaches and checks form; it says roughly what it sees; the player measures and types the number. */
const GUIDE: Record<string, { lo: (v: number) => number; hi: (v: number) => number; why: string; how: string; say: string }> = {
  dorsi: {
    // the camera measures from the middle of the knee (≈5 cm behind the kneecap) and toe points are rough → reads low
    lo: (v) => Math.max(0, v - 3), hi: (v) => v + 10,
    why: "I measure from the middle of your knee, not the front, and feet on the floor are hard to see, so I can't be exact.",
    how: "Keep your foot exactly where it is. Measure along the floor from the wall to the tip of your big toe.",
    say: "Measure along the floor, from the wall to the tip of your big toe, and type it in.",
  },
  shoulders: {
    lo: (v) => Math.max(0, v - 8), hi: (v) => v + 8,
    why: "Fingertips behind your back are hard to see on camera, so I can't be exact.",
    how: "Hold the position (or ask someone to help): measure the gap between your middle fingertips. Touching or overlapping = 0.",
    say: "Measure the gap between your middle fingertips. If they touch or overlap, type zero.",
  },
  post: {
    lo: (v) => Math.max(0, v - 8), hi: (v) => v + 8,
    why: "Fingertips near the floor are hard to see on camera, so I can't be exact.",
    how: "Stay bent over (or ask someone to help): measure from your middle fingertip straight down to the floor. Touching the floor = 0.",
    say: "Measure from your middle fingertip straight down to the floor. If you touch it, type zero.",
  },
};
const guideOf = (g: GuidedTest) => g.fills.map((id) => GUIDE[id]).find(Boolean) || GUIDE[g.id];

/* One-screen rules per section for the simple flow (Tests → Start a test → section). */
const SEC_RULES: Record<string, string[]> = {
  Mobility: ["Move slowly. Stop if it hurts.", "You need a wall, a stick or broom, and a tape measure."],
  Balance: ["In socks, with space around you.", "3 tries per side. We keep your best."],
  Power: ["Warm up first: run 5 min, jump rope 2 min, a few jumps.", "No gym? Skip the machine tests."],
  Speed: ["On a tennis court, warmed up.", "3 tries. We keep your best."],
  Cardio: ["One cardio test a day: they're hard. Court or treadmill, do the one you can.", "Warm up first: 5 min easy jog."],
};
const VIEW: Record<GuidedTest["view"], string> = { side: "side view", front: "front view", back: "from behind", court: "on court", none: "no camera" };

/** Everything a player needs to hear to set up a test, read out so they don't have to read from 3 meters away. */
const briefing = (s: Step, first = false) => [
  `${first ? "Let's go. " : "Next test: "}${stepName(s)}.`,
  s.g.noCamera ? s.g.place : `Phone: ${s.g.place}`,
  s.g.input === "kg" ? "Type the weight on the screen first." : "",
  s.g.tapLine ? "Then tap the finish line on the picture: one end, then the other." : "",
  s.g.measures ? `We measure: ${s.g.measures}` : "",
  `How to do it: ${s.g.doIt}`,
  "Tap Start the test when you're ready.",
].filter(Boolean).join(" ");
/* Is the body visible enough to measure? Side views only need the side facing the phone (the far arm and leg are
   hidden behind the body), and the tracker's confidence is often low on points it still places well. */
const PAIRS: [number, number][] = [[7, 8], [11, 12], [13, 14], [15, 16], [19, 20], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32]];
function bodyVisible(f: Frame | null, need: number[], view: GuidedTest["view"]) {
  if (!f) return false;
  const ok = (k: number) => f.p[k].v > 0.3 && f.p[k].x > -0.02 * f.width && f.p[k].x < 1.02 * f.width && f.p[k].y > -0.02 * f.height && f.p[k].y < 1.02 * f.height;
  const rest = new Set(need);
  if (view === "side") for (const [l, r] of PAIRS) if (rest.has(l) || rest.has(r)) {
    rest.delete(l); rest.delete(r);
    if (!ok(l) && !ok(r)) return false;
  }
  return [...rest].every(ok);
}
/* Tests where a phone camera's angle isn't reliable: it coaches, takes the photo, suggests a rating, and the player picks. */
const RATE = new Set(["hipint", "hipext"]);
/** What's missing from the picture, in words. */
function framingTip(f: Frame | null, need: number[], view: GuidedTest["view"]) {
  if (!f) return "I can't see you yet. Step in front of the phone.";
  const miss = (ids: number[]) => ids.some((k) => need.includes(k) && f.p[k].v <= 0.3) && !ids.some((k) => need.includes(k) && f.p[k].v > 0.3 && view === "side");
  if (miss([27, 28, 29, 30, 31, 32])) return "I can't see your feet. Step back, or tilt the phone down a little.";
  if (miss([0, 7, 8])) return "I can't see your head. Step back, or tilt the phone up a little.";
  if (miss([15, 16, 19, 20])) return "I can't see your hands. Keep them in the picture.";
  if (miss([25, 26])) return "I can't see your knees. Step back a little.";
  if (miss([23, 24, 11, 12])) return view === "side" ? "Turn so your side faces the phone, and step back a little." : "Face the phone and step back a little.";
  return "Move back a little so I can see all of you.";
}

export default function GuidedTests() {
  const { a, save, readOnly, href } = usePlayer();
  const d = a.data || {};
  const us = d.contact?.country === "United States" || !d.contact?.country;
  const [units, setUnitsState] = useState<Units>(unitsOf(d));
  useEffect(() => { setSpeechUnits(units); }, [units]);
  const ut = (x: string) => unitText(x, units);
  const setUnits = async (u: Units) => { setUnitsState(u); setSpeechUnits(u); if (!readOnly) await save((x) => { x.profile = { ...(x.profile || {}), units: u }; }); };
  const [heightCm, setHeightCm] = useState<number>(+d.profile?.heightCm || +d.growth?.heightCm || 0);
  const [hUnit, setHUnit] = useState<"cm" | "ft">(us ? "ft" : "cm");
  const [hIn, setHIn] = useState({ cm: "", ft: "", inch: "" });
  const [pick, setPick] = useState<Record<string, boolean>>({});
  const [secMode, setSecMode] = useState<string | null>(null);
  const gDone = (g: GuidedTest) => (g.fills.length ? g.fills.every((id) => d.baseline?.results?.[id] != null || d.baseline?.skipped?.[id])
    : !!d.baseline?.posture?.[g.id === "posture-front" ? "imgFront" : "imgSide"]);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const only = q.get("only"), sec = q.get("sec");
    let ids: string[];
    if (sec) {
      const inSec = GUIDED.filter((g) => g.sec === sec);
      const todo = inSec.filter((g) => !gDone(g));
      ids = (todo.length ? todo : inSec).map((g) => g.id);
      if (sec === "Cardio") ids = ids.slice(0, 1); // never both cardio tests on the same day
      setSecMode(sec); // eslint-disable-line react-hooks/set-state-in-effect
    } else ids = only ? only.split(",") : GUIDED.filter((g) => g.sec === "Mobility").map((g) => g.id);
    setPick(Object.fromEntries(ids.map((id) => [id, true])));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [started, setStarted] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("user");

  const steps = useMemo<Step[]>(() => GUIDED.filter((g) => pick[g.id])
    .flatMap((g) => (g.sides ? (["R", "L"] as Side[]) : (["x"] as Side[])).map((side) => ({ g, side }))), [pick]);

  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<Phase>("intro");
  const [live, setLive] = useState<{ msg: string; big?: string; unit?: string; prog?: number; left?: number; count?: number }>({ msg: "" });
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [photo, setPhoto] = useState<string | null>(null);
  const [nextIn, setNextIn] = useState(0);
  const [paused, setPaused] = useState(false);
  const [log, setLog] = useState<{ k: number; name: string; text: string; img?: string | null }[]>([]);
  const [manual, setManual] = useState(false);
  const [showList, setShowList] = useState(false);
  const [redoOnly, setRedoOnly] = useState(false);
  const addLog = (e: { k: number; name: string; text: string; img?: string | null }) => setLog((l) => [...l.filter((x) => x.k !== e.k), e].sort((p, q) => p.k - q.k));
  const [handLater, setHandLater] = useState<string[]>([]);
  const [camStatus, setCamStatus] = useState<"loading" | "ready" | "error" | "stalled">("loading");
  const [kg, setKg] = useState<Record<string, string>>({});
  const [kgUnit, setKgUnit] = useState<"kg" | "lb">(us ? "lb" : "kg");
  const [line, setLine] = useState<Pt[]>([]);
  const [action, setAction] = useState<Engine["action"] | null>(null);
  /* Set when the camera couldn't read the test: the result screen shows the photo of what it saw. */
  const [lost, setLost] = useState<string | null>(null);
  const [hand, setHand] = useState<Record<string, string>>({});

  const cam = useRef<PoseCamHandle>(null);
  const eng = useRef({ phase: "intro" as Phase, t0: 0, cal: [] as Frame[], calOut: {} as Record<string, number>, seen: 0, lastUi: 0, lastSay: 0,
    engine: null as Engine | null, snap: null as string | null, countFrom: -1, lastCount: -1, handSince: -1, lostSince: -1,
    issue: "", issueSince: -1, picAt: -1 });
  const step = steps[i];

  const go = useCallback((p: Phase) => { eng.current.phase = p; eng.current.t0 = performance.now() / 1000; setPhase(p); }, []);
  const kgOf = useCallback((id: string) => { const v = +(kg[id] || 0); return kgUnit === "lb" ? Math.round((v / 2.2046) * 2) / 2 : v; }, [kg, kgUnit]);

  const ctxFor = useCallback((s: Step): Ctx => ({ heightCm, cal: eng.current.calOut, kg: kgOf(s.g.id),
    line: line.length === 2 ? [line[0], line[1]] : null }), [heightCm, kgOf, line]);

  const startMeasure = useCallback((s: Step) => {
    const e = s.g.make(s.side, ctxFor(s));
    eng.current.engine = e; setAction(e.action ?? null); go("measure");
  }, [ctxFor, go]);

  /* ---------- per step ---------- */
  const startStep = useCallback((auto: boolean) => {
    const e = eng.current; e.cal = []; e.calOut = {}; e.seen = 0; e.snap = null; e.engine = null; e.lostSince = -1; e.issue = ""; e.issueSince = -1; e.picAt = -1;
    setOutcomes([]); setPhoto(null); setPaused(false); setNextIn(0); setAction(null); setLost(null);
    const s = steps[i]; if (!s) return;
    if (s.g.noCamera) { speak(`${stepName(s)}. ${s.g.doIt}`); startMeasure(s); return; }
    go("find");
    speak(auto && s.g.switchSides ? `${stepName(s)}. ${s.g.switchSides} I'll tell you when I can see you.` : "Go to your spot. I'll tell you when I can see you.");
  }, [steps, i, go, startMeasure]);

  const finish = useCallback(() => {
    const e = eng.current;
    const o = e.engine ? e.engine.finish() : [];
    e.engine = null; setAction(null);
    setOutcomes(o); setPhoto(e.snap ?? (steps[i]?.g.id.startsWith("posture") && o.length ? cam.current?.snapshot() ?? null : null)); setNextIn(0);
    const nx = steps[i + 1];
    const label = (x: Outcome) => { const td = testById(x.id); return x.score != null && td?.scale ? `: ${td.scale[x.score]}` : ""; };
    void nx;
    const gd = steps[i] ? guideOf(steps[i].g) : undefined;
    if (!o.length && steps[i] && !steps[i].g.noCamera) {
      setLost((x) => x || "I couldn't get a clean reading.");
      speak(e.snap ? "I couldn't measure that one, but I kept a picture of you doing it. Have a look, then redo it or enter your result by hand."
        : "I couldn't measure that one. Redo it, or enter your result by hand.");
    } else if (steps[i] && RATE.has(steps[i].g.id) && o[0]) {
      const td = testById(o[0].id);
      speak(`I estimate about ${o[0].value} degrees, but a phone camera can't measure this angle exactly. Look at the picture and pick the closest: ${td?.scale?.slice(1).join(", ")}.`);
      setHand({ [o[0].id]: String(o[0].score ?? "") });
    } else if (gd) {
      const v = o[0]?.value, form = o[0]?.issues?.length ? `Watch out: ${o[0].issues.join(". ")}. ` : "Good form. ";
      speak(v != null
        ? `${form}I see somewhere between ${UNITS === "imperial" ? `${Math.round(gd.lo(v) / 2.54)} and ${Math.round(gd.hi(v) / 2.54)} inches` : `${Math.round(gd.lo(v))} and ${Math.round(gd.hi(v))} centimeters`}, but I can't measure this one exactly. ${gd.say}`
        : `I can't measure this one exactly. ${gd.say}`);
    } else speak(o.length ? `Your result: ${o.map((x) => x.summary + label(x)).join(". ")}. Keep it, or redo the test.`
      : "I couldn't get a clean result. Tap Redo to try again, or enter it by hand.");
    go("result");
  }, [steps, i, go]);

  /* ---------- every camera frame (or clock tick) ---------- */
  const onFrame = useCallback((f: Frame | null, t: number) => {
    const e = eng.current, s = steps[i]; if (!s) return;
    const el = t - e.t0;
    const need = s.g.need(s.side);
    const visible = !!s.g.noCamera || bodyVisible(f, need, s.g.view);
    const ui = (x: typeof live) => { if (t - e.lastUi < 0.1) return; e.lastUi = t; setLive(x); };

    if (e.phase === "intro") {
      // Hands-free start: a hand held above the head for a second.
      const blocked = (s.g.input === "kg" && !(kgOf(s.g.id) > 0)) || (!!s.g.tapLine && line.length < 2);
      const up = !!f && !blocked && [J.wrL, J.wrR].some((w) => f.p[w].v > 0.6 && f.p[J.nose].v > 0.6 && f.p[w].y < f.p[J.nose].y - 0.03 * f.height);
      if (up) { if (e.handSince < 0) e.handSince = t; if (t - e.handSince > 1) { e.handSince = -1; startStep(false); } } else e.handSince = -1;
      return;
    }
    if (e.phase === "count") {
      // Let the voice finish the instructions, give 2 seconds to settle, then count down out loud.
      if (e.countFrom < 0) { if (el > 1 && !talking()) e.countFrom = t + 2; ui({ msg: "Get in position" }); return; }
      const left = Math.ceil(e.countFrom + 3 - t);
      if (t >= e.countFrom && left !== e.lastCount && left > 0) { e.lastCount = left; speak(String(left)); }
      ui({ msg: "Get in position", count: t >= e.countFrom ? Math.max(0, left) : undefined });
      if (t >= e.countFrom + 3) go("find");
    } else if (e.phase === "find") {
      if (visible && f) { e.seen += 1; ui({ msg: "I can see you…" }); if (e.seen > 20) {
        if (s.g.calib) { speak(`Good, I can see you. ${s.g.calib.say}`); go("calib"); } else { speak("Good, I can see you. Go!"); startMeasure(s); }
      } }
      else {
        e.seen = 0; const tip = framingTip(f, need, s.g.view);
        // Said once (not on repeat). Still not there 6 s later: "picture in 2 seconds", then the photo.
        if (e.picAt > 0) {
          if (t >= e.picAt) { e.picAt = -1; setLost(tip); finish(); return; }
          ui({ msg: `Stopping in ${Math.ceil(e.picAt - t)}…` }); return;
        }
        if (tip !== e.issue) { e.issue = tip; e.issueSince = t; speak(tip); }
        else if (t - e.issueSince > 6) { e.picAt = t + 2; speak("I still can't see you well, so I'll stop in 2 seconds. 2, 1."); }
        ui({ msg: tip });
      }
    } else if (e.phase === "calib" && s.g.calib) {
      if (f && visible) e.cal.push(f);
      ui({ msg: s.g.calib.say, left: Math.ceil(s.g.calib.sec - el) });
      if (el >= s.g.calib.sec) {
        const outs = e.cal.map((x) => s.g.calib!.take(x, s.side)).filter((x): x is Record<string, number> => !!x);
        if (outs.length < 5) { speak("I need you to hold still. Again."); e.cal = []; go("calib"); return; }
        const keys = Object.keys(outs[0]);
        e.calOut = Object.fromEntries(keys.map((k) => [k, outs.map((o) => o[k]).sort((p, q) => p - q)[Math.floor(outs.length / 2)]]));
        speak("Go."); startMeasure(s);
      }
    } else if (e.phase === "measure" && e.engine) {
      const r = e.engine.frame(f, visible, t);
      if (r.snap && !s.g.noCamera) e.snap = cam.current?.snapshot() ?? e.snap;
      /* A problem that doesn't go away (out of the frame, heel up…) is said once. If it's still there 3 seconds later,
         no nagging: "I'll take a picture in 2 seconds. 2, 1", then the photo, and the player sees what the camera saw. */
      const watch = !s.g.noCamera && s.g.view !== "court" && (s.g.sec === "Mobility" || !visible);
      const problem = !visible ? framingTip(f, need, s.g.view) : watch && r.say ? r.say : watch && e.issue && r.msg === e.issue ? e.issue : "";
      if (e.picAt > 0) {
        if (t >= e.picAt) {
          setLost(e.issue || "I couldn't get a clean reading."); e.picAt = -1;
          e.engine.stop?.(); finish(); return;
        }
        ui({ msg: `Stopping in ${Math.ceil(e.picAt - t)}…` }); return;
      }
      if (watch && problem) {
        if (problem !== e.issue) { e.issue = problem; e.issueSince = t; speak(problem); }
        else if (t - e.issueSince > 3) { e.picAt = t + 2; speak(e.snap ? "I'll keep the picture of your best position and stop in 2 seconds. 2, 1." : "I'll stop in 2 seconds. 2, 1."); }
      } else {
        if (e.issue && !problem) { e.issue = ""; e.issueSince = -1; }
        if (r.say && !r.done) speak(r.say);
      }
      ui({ msg: r.msg, big: r.big, unit: r.unit, prog: r.prog, left: r.left });
      if (r.done) finish();
    }
  }, [steps, i, go, finish, startMeasure, startStep, kgOf, line]);

  /* The treadmill has no camera: tick the clock instead. */
  const noCam = !!step?.g.noCamera;
  useEffect(() => {
    if (!noCam || phase !== "measure") return;
    const h = setInterval(() => onFrame(null, performance.now() / 1000), 200);
    return () => clearInterval(h);
  }, [noCam, phase, onFrame]);

  /* ---------- result → next ---------- */
  const [auto, setAuto] = useState(false);
  const next = useCallback(() => {
    setManual(false);
    if (redoOnly) { setRedoOnly(false); go("done"); return; }
    if (i + 1 >= steps.length) { go("done"); speak("All done. Great work!"); return; }
    const cur = steps[i], nx = steps[i + 1];
    setI(i + 1); setLine([]);
    if (cur.g.id === nx.g.id) { eng.current.phase = "intro"; setPhase("intro"); setTimeout(() => setAuto(true), 50); }
    else { go("intro"); if (nx.g.rear) setFacing("environment"); speak(briefing(nx)); }
  }, [steps, i, go, redoOnly]);
  /* Back to the previous test (or any test from the done screen) to do it again. */
  const goTo = useCallback((k: number, only = false) => {
    eng.current.engine = null; setAction(null); setManual(false); setPaused(true); setNextIn(0);
    setRedoOnly(only); setI(k); setLine([]); go("intro");
    const nx = steps[k]; if (nx) { setFacing(nx.g.rear ? "environment" : "user"); speak(briefing(nx)); }
  }, [steps, go]);
  useEffect(() => { if (auto) { setAuto(false); startStep(true); } }, [auto, startStep]);
  /* Jump to any test of the section from the menu, adding it to this run if it wasn't picked. */
  const [pendingJump, setPendingJump] = useState<string | null>(null);
  const jumpTo = (gid: string) => {
    const k = steps.findIndex((st) => st.g.id === gid);
    if (k >= 0) { goTo(k); return; }
    setPick((p) => ({ ...p, [gid]: true })); setPendingJump(gid);
  };
  useEffect(() => {
    if (!pendingJump) return;
    const k = steps.findIndex((st) => st.g.id === pendingJump);
    if (k >= 0) { setPendingJump(null); goTo(k); } // eslint-disable-line react-hooks/set-state-in-effect
  }, [steps, pendingJump, goTo]); // eslint-disable-line react-hooks/set-state-in-effect

  const keep = useCallback(async (painful = false) => {
    const s = steps[i];
    const at = new Date().toISOString();
    if (!readOnly) await save((x) => {
      x.baseline = { status: "in-progress", results: {}, skipped: {}, ...x.baseline };
      if (x.baseline.status === "not-started") x.baseline.status = "in-progress";
      x.baseline.results = x.baseline.results || {}; x.baseline.camera = x.baseline.camera || {};
      for (const o of outcomes) if (o.id.startsWith("posture-")) {
        x.baseline.posture = { ...(x.baseline.posture || {}), ...(o.extra || {}), [o.id === "posture-front" ? "imgFront" : "imgSide"]: photo, at };
      }
      const ids = painful ? s.g.fills : outcomes.map((o) => o.id).filter((id) => !id.startsWith("posture-"));
      for (const id of ids) {
        const o = outcomes.find((q) => q.id === id);
        const t = testById(id);
        if (painful) {
          // Scored tests have "Painful" on their scale; for measured ones, skip until the pain is gone.
          if (t?.type === "score") x.baseline.results[id] = { ...(x.baseline.results[id] || {}), [s.side]: 0 };
          else x.baseline.skipped = { ...(x.baseline.skipped || {}), [id]: true };
          x.baseline.camera[id] = { ...(x.baseline.camera[id] || {}), [s.side]: { painful: true, at } };
          continue;
        }
        x.baseline.results[id] = { ...(x.baseline.results[id] || {}), [s.side]: o!.score ?? o!.value };
        x.baseline.doneOn = { ...(x.baseline.doneOn || {}), [id]: new Date().toLocaleDateString("en-CA") };
        x.baseline.camera[id] = { ...(x.baseline.camera[id] || {}), [s.side]:
          { value: o!.value, unit: o!.unit, score: o!.score, summary: o!.summary, issues: o!.issues, extra: o!.extra || null, img: photo, at } };
        if (x.baseline.skipped?.[id]) delete x.baseline.skipped[id];
      }
    });
    addLog({ k: i, name: stepName(s), text: painful ? "Painful: logged, Sébastien will adapt" : outcomes.map((o) => o.summary).join(" · "), img: painful ? null : photo });
    next();
  }, [steps, i, outcomes, photo, readOnly, save, next]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Typing a result instead of the camera, for this one test. Values typed in the player's units, stored metric. */
  const saveHand = async () => {
    const s = steps[i]; const at = new Date().toISOString();
    const vals: Record<string, number> = {};
    for (const id of s.g.fills) {
      const t = testById(id); const raw = hand[id]; if (!t || raw == null || raw === "") continue;
      vals[id] = t.type === "score" ? +raw : fromShown(t, +raw, units);
    }
    if (!readOnly && Object.keys(vals).length) await save((x) => {
      x.baseline = { status: "in-progress", results: {}, skipped: {}, ...x.baseline };
      if (x.baseline.status === "not-started") x.baseline.status = "in-progress";
      x.baseline.results = x.baseline.results || {};
      for (const [id, v] of Object.entries(vals)) {
        x.baseline.results[id] = { ...(x.baseline.results[id] || {}), [s.side]: v };
        if ((guideOf(s.g) || RATE.has(s.g.id)) && photo && phase === "result") {
          // measured by the player; keep the camera's photo and form check for Sébastien
          x.baseline.camera = { ...(x.baseline.camera || {}) };
          x.baseline.camera[id] = { ...(x.baseline.camera[id] || {}), [s.side]: { value: v, unit: "cm", summary: RATE.has(s.g.id) ? `Picked by the player from the photo (camera estimate ${outcomes[0]?.value ?? "?"}°)` : "Measured by the player (camera checked the form)",
            faults: outcomes[0]?.issues || [], photo, at } };
        } else if (x.baseline.camera?.[id]?.[s.side]) delete x.baseline.camera[id][s.side];
        if (x.baseline.skipped?.[id]) delete x.baseline.skipped[id];
      }
      x.baseline.byHandAt = at;
      for (const id of Object.keys(vals)) x.baseline.doneOn = { ...(x.baseline.doneOn || {}), [id]: new Date().toLocaleDateString("en-CA") };
    });
    addLog({ k: i, name: stepName(s), text: Object.entries(vals).map(([id, v]) => { const t = testById(id)!; return t.type === "score" ? t.scale![v] : `${toShown(t, v, units)} ${unitLabel(t, units).split(" (")[0]}`; }).join(" · ") + " (by hand)" });
    setHand({}); stopAll(); next();
  };
  const stopAll = () => { eng.current.engine = null; setAction(null); };
  /* Skip a test (injured, no equipment, no court). Sébastien sees the reason and plans around it. */
  const [skipAsk, setSkipAsk] = useState(false);
  const skipTest = async (reason: string) => {
    const s = steps[i];
    if (!readOnly && s.g.fills.length) await save((x) => {
      x.baseline = { status: "in-progress", results: {}, skipped: {}, ...x.baseline };
      if (x.baseline.status === "not-started") x.baseline.status = "in-progress";
      x.baseline.skipped = { ...(x.baseline.skipped || {}) }; x.baseline.skipReason = { ...(x.baseline.skipReason || {}) };
      for (const id of s.g.fills) { x.baseline.skipped[id] = true; x.baseline.skipReason[id] = reason; }
    });
    addLog({ k: i, name: stepName(s), text: `Skipped: ${reason.toLowerCase()}` });
    setSkipAsk(false); setHand({}); stopAll(); next();
  };
  const skipBox = skipAsk ? (
    <div className="pcard" style={{ marginTop: 10 }}>
      <p><b>Skip this test?</b> Why?</p>
      <div className="pchips" style={{ marginTop: 8 }}>
        {["Injured or it hurts", "No equipment", "No court", "Other reason"].map((r) => <button key={r} type="button" className="pchip" onClick={() => skipTest(r)}>{r}</button>)}
      </div>
      <button className="plink" style={{ marginTop: 8 }} onClick={() => setSkipAsk(false)}>← Don&apos;t skip</button>
    </div>
  ) : null;

  const byHand = () => {
    const s = steps[i]; setHandLater((h) => [...new Set([...h, s.g.name])]);
    addLog({ k: i, name: stepName(s), text: "To enter by hand" });
    next();
  };

  /* No auto-advance: the player decides to keep the result or redo the test. */

  /* ---------- start screen ---------- */
  const anyCamera = steps.some((s) => !s.g.noCamera);
  if (!started) {
    const hOk = !anyCamera || (heightCm >= 100 && heightCm <= 230);
    const setH = (v: { cm: string; ft: string; inch: string }) => {
      setHIn(v);
      const cm = hUnit === "cm" ? +v.cm : (+v.ft * 12 + +v.inch) * 2.54;
      setHeightCm(cm >= 100 && cm <= 230 ? Math.round(cm) : 0);
    };
    const done = gDone;
    const startNow = async () => {
      const s0 = steps[0];
      unlock(); speak(briefing(s0, true));
      setStarted(true); setI(0); go("intro");
      if (s0.g.rear) setFacing("environment");
      if (!readOnly && heightCm && !+d.profile?.heightCm) await save((x) => { x.profile = { ...(x.profile || {}), heightCm }; });
    };
    const heightCard = anyCamera && !(+d.profile?.heightCm || +d.growth?.heightCm) && (
      <div className="pcard">
        <h3>Your height</h3>
        <p className="phelp">Used to turn the picture into centimeters.</p>
        <div className="pchips" style={{ margin: "8px 0" }}>
          <button type="button" className="pchip" aria-pressed={hUnit === "ft"} onClick={() => setHUnit("ft")}>ft / in</button>
          <button type="button" className="pchip" aria-pressed={hUnit === "cm"} onClick={() => setHUnit("cm")}>cm</button>
        </div>
        {hUnit === "cm"
          ? <input className="pin" inputMode="numeric" placeholder="cm" value={hIn.cm} onChange={(e) => setH({ ...hIn, cm: e.target.value })} />
          : <div style={{ display: "flex", gap: 8 }}>
              <input className="pin" inputMode="numeric" placeholder="ft" value={hIn.ft} onChange={(e) => setH({ ...hIn, ft: e.target.value })} />
              <input className="pin" inputMode="numeric" placeholder="in" value={hIn.inch} onChange={(e) => setH({ ...hIn, inch: e.target.value })} />
            </div>}
      </div>
    );
    /* Simple flow: one screen with the sound check and the rules, then go. */
    if (secMode) return (
      <>
        <p><Link className="plink" href={`${href("/me/tests")}${href("/me/tests").includes("?") ? "&" : "?"}pick=1`}>← Back</Link></p>
        <p className="eyebrow">{secMode} · auto-measure (beta)</p>
        <h1 className="phello">Before you start</h1>
        <p className="betanote">Auto-measure is still in testing: the camera doesn&apos;t measure every test accurately yet. Check each result, and if one looks wrong, enter it by hand. <Link className="plink" href={`${href("/me/tests/step")}${href("/me/tests/step").includes("?") ? "&" : "?"}sec=${encodeURIComponent(secMode)}`}>Do this test by hand instead</Link></p>
        <div className="pcard">
          <button type="button" className="btn btn-ghostd" onClick={() => { unlock(); speak("Hi! I'm your coach for the tests today. If you can hear me, you're all set."); }}>🔊 Test the sound</button>
          <p className="phelp" style={{ marginTop: 8 }}>Turn your volume up. The voice tells you what to do on every test.</p>
          <ul className="secrules">
            {(SEC_RULES[secMode] || []).map((r) => <li key={r}>{r}</li>)}
            <li>Prop your phone up so the camera sees you. Only the results and one photo per test are saved.</li>
          </ul>
          <div className="pchips" style={{ marginTop: 12 }}>
            <span className="phelp" style={{ alignSelf: "center", marginRight: 4 }}>Distances in</span>
            <button type="button" className="pchip" aria-pressed={units === "imperial"} onClick={() => setUnits("imperial")}>Feet &amp; inches</button>
            <button type="button" className="pchip" aria-pressed={units === "metric"} onClick={() => setUnits("metric")}>Meters</button>
          </div>
        </div>
        {(() => {
          const gs = GUIDED.filter((g) => g.sec === secMode);
          if (gs.length < 2) return null;
          const anyDone = gs.some(done), cardio = secMode === "Cardio";
          const res = (g: GuidedTest) => g.fills.map((id) => { const t = testById(id); const r = d.baseline?.results?.[id];
            return t && r ? resultShown(t, r, units) : d.baseline?.skipped?.[id] ? "skipped" : ""; }).filter(Boolean).join(" · ");
          return (
            <div className="pcard">
              <h3>{anyDone ? "Which tests? Tick the ones to do or redo" : "Tests in this section"}</h3>
              {cardio && <p className="phelp">Pick one: one cardio test a day.</p>}
              {gs.map((g) => (
                <label className="camtick" key={g.id}>
                  <input type={cardio ? "radio" : "checkbox"} name="pk" checked={!!pick[g.id]}
                    onChange={(e) => setPick(cardio ? { [g.id]: true } : { ...pick, [g.id]: e.target.checked })} />
                  <span>{g.name}{done(g) && <small className="phelp"> · ✓ {res(g) || "done"}</small>}</span>
                </label>
              ))}
            </div>
          );
        })()}
        {heightCard}
        {readOnly && <p className="pwarn">Read-only: you&apos;re viewing a real player&apos;s app. Results won&apos;t be saved.</p>}
        <button className="btn btn-ball bigbtn" disabled={!hOk || !steps.length} onClick={startNow}>I&apos;m ready{steps.length ? ` · ${new Set(steps.map((x) => x.g.id)).size} test${new Set(steps.map((x) => x.g.id)).size > 1 ? "s" : ""}` : ""}</button>
        {!steps.length && <p className="phelp" style={{ marginTop: 6, textAlign: "center" }}>Tick at least one test.</p>}
        {!hOk && <p className="phelp" style={{ marginTop: 6 }}>Enter your height to start.</p>}
        <p style={{ textAlign: "center", marginTop: 14 }}><Link className="plink" href={`${href("/me/tests")}${href("/me/tests").includes("?") ? "&" : "?"}hand=${encodeURIComponent(secMode)}`}>No camera? Enter all {secMode} results by hand</Link></p>
      </>
    );
    return (
      <>
        <p><Link className="plink" href={href("/me/tests")}>← Back to tests</Link></p>
        <h1 className="phello">Auto-measure (beta)</h1>
        <p className="betanote">Still in testing: the camera doesn&apos;t measure every test accurately yet. Check each result, and enter it by hand if it looks wrong.</p>
        <p className="pmuted">Prop your phone up and follow the voice. The camera measures each test for you: angles, times, distances and reps, and checks your form. The video stays on your phone: only the results and one photo per test are saved, so Sébastien can check them.</p>
        <div className="pcard">
          <h3>Sound check</h3>
          <p className="phelp">The phone talks you through every test. Tap to check you can hear it.</p>
          <button type="button" className="btn btn-ghostd" style={{ marginTop: 8 }} onClick={() => { unlock(); speak("Hi! I'm your coach for the tests today. If you can hear me, you're all set."); }}>🔊 Test the voice</button>
          <p className="phelp" style={{ marginTop: 8 }}>Nothing? Turn the volume up. It stays quiet during a phone or voice call.</p>
        </div>
        <div className="pcard">
          <h3>Before you start</h3>
          <ul className="camlist">
            <li>Fitted clothes, good light, nobody else in the frame. Sound on: the phone talks you through it.</li>
            <li>Something to lean the phone on (a chair, a bench, a shoe), or someone to hold it.</li>
            <li>Warm up before power, speed and cardio: run 5 min, skipping rope 2 min, a few jumps.</li>
            <li>If anything hurts, stop and tap &quot;It hurts&quot;.</li>
          </ul>
          <div className="pchips" style={{ marginTop: 12 }}>
            <span className="phelp" style={{ alignSelf: "center", marginRight: 4 }}>Distances in</span>
            <button type="button" className="pchip" aria-pressed={units === "imperial"} onClick={() => setUnits("imperial")}>Feet &amp; inches</button>
            <button type="button" className="pchip" aria-pressed={units === "metric"} onClick={() => setUnits("metric")}>Meters</button>
          </div>
        </div>
        {heightCard}
        {SECS.map((sec) => {
          const gs = GUIDED.filter((g) => g.sec === sec);
          const all = gs.every((g) => pick[g.id]);
          return (
            <div className="pcard" key={sec}>
              <div className="sechead"><h3>{sec}</h3>
                <button type="button" className="plink" onClick={() => setPick({ ...pick, ...Object.fromEntries(gs.map((g) => [g.id, !all])) })}>{all ? "None" : "All"}</button></div>
              {gs.map((g) => (
                <label className="camtick" key={g.id}><input type="checkbox" checked={!!pick[g.id]} onChange={(e) => setPick({ ...pick, [g.id]: e.target.checked })} />
                  <span>{g.name}{g.sides ? " (both sides)" : ""}{g.input === "kg" ? " · gym" : ""}{g.view === "court" ? " · court" : ""}{g.noCamera ? " · voice only" : ""}
                    {done(g) && <small className="phelp"> · done</small>}</span></label>
              ))}
              {sec === "Mobility" && <p className="phelp" style={{ marginTop: 6 }}>Ankle flexion and rotator cuffs stay by hand.</p>}
            </div>
          );
        })}
        {readOnly && <p className="pwarn">Read-only: you&apos;re viewing a real player&apos;s app. Results won&apos;t be saved.</p>}
        <button className="btn btn-ball" style={{ width: "100%" }} disabled={!hOk || !steps.length}
          onClick={startNow}>Start · {steps.length} step{steps.length === 1 ? "" : "s"}</button>
        {!hOk && <p className="phelp" style={{ marginTop: 6 }}>Enter your height to start.</p>}
      </>
    );
  }

  if (phase === "done" && secMode) {
    const guidedFills = new Set(GUIDED.flatMap((g) => g.fills));
    const byHandLeft = (TESTS.find((g) => g.sec === secMode)?.tests || [])
      .filter((t) => !guidedFills.has(t.id) || handLater.length > 0 && GUIDED.some((g) => handLater.includes(g.name) && g.fills.includes(t.id)))
      .filter((t) => d.baseline?.results?.[t.id] == null && !d.baseline?.skipped?.[t.id]);
    const testsHref = href("/me/tests"), sep = testsHref.includes("?") ? "&" : "?";
    return (
      <>
        <div className="donebig">✓</div>
        {(() => {
          // Only one cardio test a day. If today's was skipped (no court, no treadmill), offer the other one now.
          const cardio = GUIDED.filter((g) => g.sec === "Cardio");
          const didToday = log.some((l) => cardio.some((g) => l.name.startsWith(g.name)) && !l.text.startsWith("Skipped"));
          const other = secMode === "Cardio" ? cardio.find((g) => !gDone(g) && !log.some((l) => l.name.startsWith(g.name))) : undefined;
          const title = secMode !== "Cardio" ? `${secMode} done!` : didToday ? "Cardio: done for today" : "Cardio";
          if (!other) return <h1 className="phello" style={{ textAlign: "center" }}>{title}</h1>;
          return didToday
            ? <><h1 className="phello" style={{ textAlign: "center" }}>{title}</h1><p className="pmuted" style={{ textAlign: "center", marginBottom: 12 }}>Do the {other.name.toLowerCase()} another day: two cardio tests in one day is too hard.</p></>
            : <><h1 className="phello" style={{ textAlign: "center" }}>{title}</h1><div className="pcard" style={{ textAlign: "center" }}><p>You skipped that one. Want to do the {other.name.toLowerCase()} instead?</p>
                <button className="btn btn-ball" style={{ marginTop: 10 }} onClick={() => { setPick({ [other.id]: true }); setLog([]); setStarted(false); setI(0); go("intro"); }}>Do the {other.name.toLowerCase()}</button></div></>;
        })()}
        <p className="pmuted" style={{ textAlign: "center", marginBottom: 14 }}>Your results are saved. Not happy with one? Tap Redo.</p>
        {log.length > 0 && (
          <div className="pcard">
            {log.map((l) => (
              <div className="camres" key={l.k}>{l.img ? <img src={l.img} alt="" /> : <span />}
                <div style={{ flex: 1 }}><b>{l.name}</b><p className="phelp">{ut(l.text)}</p></div>
                <button type="button" className="btn btn-ghostd btn-sm" onClick={() => goTo(l.k, true)}>Redo</button></div>
            ))}
          </div>
        )}
        {byHandLeft.length > 0 && (
          <div className="pcard"><p><b>{byHandLeft.length === 1 ? "One more" : `${byHandLeft.length} more`} to enter by hand:</b> {byHandLeft.map((t) => t.name).join(", ")}.</p>
            <Link className="btn btn-ghostd" style={{ marginTop: 10 }} href={`${testsHref}${sep}hand=${encodeURIComponent(secMode)}`}>Enter {byHandLeft.length === 1 ? "it" : "them"} now</Link></div>
        )}
        <Link className="btn btn-ball bigbtn" href={`${testsHref}${sep}pick=1`}>Next test</Link>
        <p style={{ textAlign: "center", marginTop: 14 }}><Link className="plink" href={testsHref}>Take a break, finish later</Link></p>
      </>
    );
  }

  if (phase === "done") {
    return (
      <>
        <h1 className="phello">Done 🎉</h1>
        <p className="pmuted">Your results are saved in your Tests. Sébastien sees every result and photo.</p>
        <div className="pcard">
          {log.map((l, k) => (
            <div className="camres" key={k}>{l.img ? <img src={l.img} alt="" /> : <span />}<div><b>{l.name}</b><p className="phelp">{l.text}</p></div></div>
          ))}
        </div>
        {handLater.length > 0 && <div className="pcard"><p><b>Still to do by hand:</b> {handLater.join(", ")}.</p></div>}
        <Link className="btn btn-ball" href={href("/me/tests")}>Back to my tests</Link>
      </>
    );
  }

  const s = step!;
  const g = s.g;
  /* The test menu: every test of the section, what's done (with the result) and what's left. Tap one to do it or retake it. */
  const menuTests = GUIDED.filter((x) => (secMode ? x.sec === secMode : steps.some((st) => st.g.id === x.id)));
  const resOf = (x: GuidedTest) => x.fills.map((id) => { const t = testById(id); const r = d.baseline?.results?.[id];
    return t && r ? resultShown(t, r, units) : d.baseline?.skipped?.[id] ? "skipped" : ""; }).filter(Boolean).join(" · ");
  const testMenu = (
    <div className="pcard steplist">
      <div className="sechead"><p className="eyebrow">{secMode ? `${secMode} tests` : "All tests"} · {menuTests.filter(gDone).length} of {menuTests.length} done</p>
        <button type="button" className="plink" onClick={() => setShowList(false)}>Close</button></div>
      {menuTests.map((x) => {
        const isNow = x.id === g.id, done = gDone(x);
        return (
          <button key={x.id} type="button" className={isNow ? "on" : ""} onClick={() => { setShowList(false); jumpTo(x.id); }}>
            <span>{done ? "✓ " : "○ "}{x.name}</span>
            <small>{isNow ? "Now" : done ? `${resOf(x) || "done"} · Retake` : "To do · Start"}</small>
          </button>
        );
      })}
    </div>
  );
  const needKg = g.input === "kg" && !(+(kg[g.id] || 0) > 0);
  const needLine = !!g.tapLine && line.length < 2;
  const showCam = !g.noCamera && !manual && phase !== "result"; // on during the instructions and the test; the result shows the photo
  const bigShown = live.unit === "cm" && units === "imperial" && live.big != null && !isNaN(+live.big) ? String(Math.round(+live.big / 2.54)) : live.big;
  const unitShown = live.unit === "cm" && units === "imperial" ? "in" : live.unit;
  return (
    <>
      {!g.noCamera && <p className="betanote small">Auto-measure (beta): results may not be accurate. Check them, or enter yours by hand.</p>}
      <div className="camtop">
        {(phase === "intro" || phase === "result") && !redoOnly && !manual
          ? i > 0 ? <button type="button" className="plink" onClick={() => goTo(i - 1)}>← Previous</button>
            : <button type="button" className="plink" onClick={() => { stopAll(); setStarted(false); }}>← Back</button>
          : redoOnly && phase === "intro" && !manual ? <button type="button" className="plink" onClick={() => { setRedoOnly(false); go("done"); }}>← Back</button>
          : <span className="phelp">{i + 1} / {steps.length}</span>}
        <button type="button" className="steppick" onClick={() => setShowList(!showList)} aria-expanded={showList}>☰ {stepName(s)} <span aria-hidden="true">▾</span></button>
        {!g.noCamera ? <button type="button" className="plink" onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}>Flip camera</button> : <span />}
      </div>

      {showList && testMenu}

      {manual && (
        <div className="pcard">
          <h2>{stepName(s)}</h2>
          <p className="pmuted" style={{ marginBottom: 10 }}>Type your result.</p>
          {g.fills.length === 0 && <p className="phelp">Nothing to type for this one. Skip it.</p>}
          {g.fills.map((id) => { const t = testById(id); if (!t) return null; return (
            <div key={id} style={{ marginBottom: 12 }}>
              {g.fills.length > 1 && <p className="eyebrow">{t.name}</p>}
              {t.type === "score"
                ? <div className="pchips">{t.scale!.map((lab, v) => <button key={v} type="button" className="pchip" aria-pressed={hand[id] === String(v)} onClick={() => setHand({ ...hand, [id]: String(v) })}>{lab}</button>)}</div>
                : <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <input className="pin" type="number" inputMode="decimal" min={0} style={{ maxWidth: 160 }} value={hand[id] ?? ""} onChange={(e) => setHand({ ...hand, [id]: e.target.value })} />
                    <span className="phelp">{unitLabel(t, units)}</span></div>}
            </div>
          ); })}
          <button className="btn btn-ball bigbtn" disabled={readOnly || (g.fills.length > 0 && g.fills.every((id) => hand[id] == null || hand[id] === ""))} onClick={saveHand}>Save and continue</button>
          <div className="pnav"><button className="plink" onClick={() => setManual(false)}>← Use the camera instead</button>
            <button className="plink" onClick={() => setSkipAsk(true)}>Skip this test</button></div>
          {skipBox}
        </div>
      )}

      {phase === "intro" && !manual && (
        <div className="pcard">
          {g.video ? <video className="camdemo" src={g.video} autoPlay loop muted playsInline poster={g.img} />
            : g.img ? <img className="camdemo" src={g.img} alt={`${g.name}: how to do it`} /> : null}
          <h2 style={{ marginTop: 10 }}>{stepName(s)}</h2>
          {g.measures && !secMode && <p className="pmuted">{g.measures}</p>}
          <p className="eyebrow" style={{ marginTop: 14 }}>How to do it</p>
          <p style={{ fontSize: 17 }}>{ut(g.doIt)}</p>
          {guideOf(g) && <p className="pwarn" style={{ marginTop: 8 }}>Have a tape measure ready. I&apos;ll coach you and check your form, then you measure the distance: it&apos;s too small for a phone camera to measure exactly.</p>}
          <p className="eyebrow" style={{ marginTop: 14 }}>Phone · {VIEW[g.view]}</p>
          <p>{ut(g.place)}</p>
          {g.note && !secMode && <p className="phelp" style={{ marginTop: 8 }}>{g.note}</p>}
          {g.input === "kg" && (
            <div style={{ marginTop: 12 }}>
              <span className="plabel">Weight you&apos;re using</span>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input className="pin" inputMode="decimal" placeholder={kgUnit} value={kg[g.id] || ""} onChange={(e) => setKg({ ...kg, [g.id]: e.target.value })} style={{ maxWidth: 140 }} />
                <div className="pchips">{(["lb", "kg"] as const).map((u) => <button key={u} type="button" className="pchip" aria-pressed={kgUnit === u} onClick={() => setKgUnit(u)}>{u}</button>)}</div>
              </div>
            </div>
          )}
          {g.tapLine && <p className="pwarn" style={{ marginTop: 12 }}>{line.length < 2 ? `Tap the finish line on the picture below: ${line.length ? "now the other end" : "one end, then the other"}. ` : "Finish line set. "}
            {line.length > 0 && <button type="button" className="plink" onClick={() => setLine([])}>Redo the line</button>}</p>}
          <button className="btn btn-ball camstart" disabled={needKg || needLine} onClick={() => { unlock(); startStep(false); }}>
            I&apos;m ready: start the test</button>
          {needKg && <p className="phelp" style={{ marginTop: 6 }}>Enter the weight first.</p>}
          <div className="pnav"><button className="plink" onClick={() => speak(briefing(s))}>🔊 Hear it again</button>
            <button className="plink" onClick={() => { stopAll(); setManual(true); }}>Enter it by hand</button></div>
          <p style={{ textAlign: "center", marginTop: 6 }}><button className="plink" onClick={() => setSkipAsk(true)}>Skip this test</button></p>
          {skipBox}
        </div>
      )}

      {showCam && (
        <div style={{ position: "relative" }}>
          <PoseCam ref={cam} facing={facing} onFrame={onFrame} focus={g.need(s.side)} onStatus={(x) => setCamStatus(x)}
            lines={line.length === 2 ? [{ a: line[0], b: line[1] }] : line.length === 1 ? [{ a: line[0], b: line[0] }] : []}
            onTap={phase === "intro" && g.tapLine ? (x, y) => setLine((l) => (l.length >= 2 ? [{ x, y, v: 1 }] : [...l, { x, y, v: 1 }])) : undefined} />
          {phase !== "intro" && (
            <div className="camhud">
              {phase === "count" && <div className="cambig">{live.count}</div>}
              {phase === "measure" && live.big != null && <div className="cambig">{bigShown}<small>{unitShown === "°" ? "°" : ` ${unitShown ?? ""}`}</small></div>}
              <div className="cammsg">{camStatus === "loading" ? "Starting the camera…" : camStatus === "stalled" ? "The camera paused. Restarting…" : ut(live.msg)}</div>
              {(phase === "measure" || phase === "calib") && live.left != null && live.left > 0 && <div className="camleft">{live.left}s</div>}
              {phase === "measure" && live.prog != null && <div className="camhold"><i style={{ width: `${Math.min(1, live.prog) * 100}%` }} /></div>}
            </div>
          )}
        </div>
      )}

      {(phase === "find" || phase === "calib" || phase === "measure") && !manual && !g.noCamera && (
        <div className="pcard camguide">
          {g.img && <img src={g.img} alt={`${g.name}: how to do it`} />}
          <div>
            <p className="eyebrow">{stepName(s)}</p>
            <p>{ut(g.doIt)}</p>
          </div>
        </div>
      )}
      {(phase === "find" || phase === "calib" || phase === "measure" || phase === "result") && !manual && (
        <button type="button" className="btn btn-ghostd anytest" onClick={() => setShowList(true)}>☰ Go to any test</button>
      )}

      {g.noCamera && phase === "measure" && (
        <div className="pcard camvoice">
          <div className="cambig" style={{ marginTop: 0 }}>{live.big}<small> {live.unit}</small></div>
          <p style={{ fontSize: 18, fontWeight: 700 }}>{live.msg}</p>
          {live.left != null && <p className="phelp">{live.left}s</p>}
          {live.prog != null && <div className="camhold" style={{ margin: "10px 0" }}><i style={{ width: `${Math.min(1, live.prog) * 100}%` }} /></div>}
        </div>
      )}

      {phase === "measure" && action && (
        <button className="btn btn-ball camaction" onClick={() => action.run()}>{action.label}</button>
      )}

      {camStatus === "stalled" && !manual && (
        <div className="pnav" style={{ justifyContent: "center" }}>
          <button className="btn btn-ghostd" onClick={() => cam.current?.restart()}>Restart the camera</button>
          <button className="btn btn-ghostd" onClick={() => { stopAll(); setManual(true); }}>Enter it by hand</button>
        </div>
      )}

      {phase === "result" && !manual && guideOf(g) && (() => {
        const gd = guideOf(g)!, o0 = outcomes[0], v = o0?.value, t = testById(g.fills[0])!;
        const fmt = (cm: number) => units === "imperial" ? `${Math.round(cm / 2.54)} in` : `${Math.round(cm)} cm`;
        const id = g.fills[0];
        return (
          <div className="pcard">
            {photo && <img src={photo} alt="" className="camphoto" />}
            <h2>{stepName(s)}: now measure it</h2>
            {o0 && (o0.issues.length ? <p className="pwarn">{o0.issues.join(". ")}</p> : <p className="pok">Good form: that position counts.</p>)}
            {v != null && <p style={{ marginTop: 8 }}>I see somewhere between <b>{fmt(gd.lo(v))}</b> and <b>{fmt(gd.hi(v))}</b>.</p>}
            <p className="phelp">{gd.why}</p>
            <p className="eyebrow" style={{ marginTop: 12 }}>How to measure</p>
            <p style={{ fontSize: 17 }}>{gd.how}</p>
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10 }}>
              <input className="pin" type="number" inputMode="decimal" min={0} style={{ maxWidth: 160 }} autoFocus
                value={hand[id] ?? ""} onChange={(e) => setHand({ ...hand, [id]: e.target.value })} aria-label={`${t.name} measurement`} />
              <span className="phelp">{unitLabel(t, units)}</span>
            </div>
            <button className="btn btn-ball bigbtn" disabled={readOnly || hand[id] == null || hand[id] === ""} onClick={saveHand}>Save my measurement</button>
            <div className="pnav">
              <button className="plink" onClick={() => startStep(false)}>↺ Redo the test</button>
              <button className="plink" onClick={() => keep(true)}>It hurts</button>
              <button className="plink" onClick={() => setSkipAsk(true)}>Skip</button>
            </div>
            {skipBox}
          </div>
        );
      })()}

      {phase === "result" && !manual && RATE.has(g.id) && outcomes[0] && (() => {
        const o0 = outcomes[0], td = testById(o0.id)!;
        return (
          <div className="pcard">
            {photo && <img src={photo} alt="" className="camphoto" />}
            <h2>{stepName(s)}: pick your result</h2>
            <p style={{ marginTop: 6 }}>I estimate about <b>{o0.value}°</b>, but a phone camera can&apos;t measure this angle exactly from the side. Compare your photo with the reference and pick the closest.</p>
            {g.img && <img src={g.img} alt="Reference" className="camdemo" style={{ marginTop: 8, maxHeight: 160 }} />}
            {o0.issues.length > 0 && <p className="pwarn" style={{ marginTop: 6 }}>{o0.issues.join(". ")}</p>}
            <div className="pchips" style={{ marginTop: 10 }}>
              {td.scale!.map((lab, v) => v === 0 ? null : <button key={v} type="button" className="pchip" aria-pressed={hand[o0.id] === String(v)} onClick={() => setHand({ ...hand, [o0.id]: String(v) })}>{lab}</button>)}
            </div>
            <button className="btn btn-ball bigbtn" disabled={readOnly || !hand[o0.id]} onClick={saveHand}>Save my result</button>
            <div className="pnav">
              <button className="plink" onClick={() => startStep(false)}>↺ Redo the test</button>
              <button className="plink" onClick={() => keep(true)}>It hurts</button>
              <button className="plink" onClick={() => setSkipAsk(true)}>Skip</button>
            </div>
            {skipBox}
          </div>
        );
      })()}

      {phase === "result" && !manual && !guideOf(g) && !(RATE.has(g.id) && outcomes[0]) && (
        <div className="pcard">
          {photo && <img className="camphoto" src={photo} alt="Your best position" />}
          {outcomes.length ? outcomes.map((o, k) => {
            const td = testById(o.id);
            return (
              <div key={k} style={{ marginTop: 8 }}>
                {td && <p className="eyebrow">{td.name}</p>}
                <p style={{ fontSize: 20, fontWeight: 700 }}>{ut(o.summary)}</p>
                {o.score != null && td?.scale && <p className="pok" style={{ marginTop: 6 }}>{td.scale[o.score]}</p>}
                {o.issues.length > 0 && <p className="pwarn" style={{ marginTop: 6 }}>{o.issues.join(". ")}</p>}
              </div>
            );
          }) : (
            <>
              <h2>I couldn&apos;t measure that one</h2>
              {photo && <p className="phelp" style={{ marginTop: 4 }}>Here&apos;s the picture of you doing it, so you can see what I saw.</p>}
              {lost && <p className="pwarn" style={{ marginTop: 6 }}>{lost}</p>}
              <p style={{ marginTop: 6 }}>Feel free to redo it, or enter your result by hand.</p>
            </>
          )}
          {outcomes.length > 0 && <p className="phelp" style={{ marginTop: 12 }}>Does that look right? If you slipped or the camera missed you, redo it.</p>}
          <div className="resbtns">
            {outcomes.length > 0 && <button className="btn btn-ball" onClick={() => keep(false)}>✓ Keep this result</button>}
            <button className={`btn ${outcomes.length ? "btn-ghostd" : "btn-ball"}`} onClick={() => startStep(false)}>↺ Redo the test</button>
            {!outcomes.length && <button className="btn btn-ghostd" onClick={() => setManual(true)}>✎ Enter it by hand</button>}
          </div>
          <div className="pnav">
            {outcomes.length > 0 && <button className="plink" onClick={() => setManual(true)}>Enter it by hand</button>}
            <button className="plink" onClick={() => keep(true)}>It hurts</button>
            <button className="plink" onClick={() => setSkipAsk(true)}>Skip</button>
          </div>
          {skipBox}
        </div>
      )}
      {(phase === "count" || phase === "find" || phase === "calib" || phase === "measure") && !manual && (
        <div className="pnav">
          <button className="plink" onClick={() => { eng.current.engine = null; setAction(null); go("intro"); }}>Stop</button>
          <button className="plink" onClick={() => { stopAll(); go("intro"); setManual(true); }}>Enter it by hand</button>
          <button className="plink" disabled={phase !== "measure"} onClick={() => { eng.current.engine?.stop?.(); if (g.noCamera) finish(); }}>Finish now</button>
        </div>
      )}
    </>
  );
}
