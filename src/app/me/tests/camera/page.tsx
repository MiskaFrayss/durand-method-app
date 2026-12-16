"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePlayer } from "@/components/playerContext";
import { PoseCam, type PoseCamHandle } from "@/components/PoseCam";
import { testById } from "@/lib/tests";
import {
  CAM_TESTS, finishTest, heldFor, postureFront, postureSide, postureNotes,
  type CamTest, type Ctx, type Frame, type Outcome, type Posture, type Rec, type Side, J,
} from "@/lib/pose";

/* Hands-free mobility tests: the phone shows what to do, says it out loud, watches, measures the
   best position the player holds, writes the result, then moves on to the next test. */

type Step = { kind: "posture"; view: "front" | "side" } | { kind: "test"; t: CamTest; side: Side };
type Phase = "intro" | "count" | "find" | "calib" | "measure" | "result" | "done";

const POSTURE_PLACE: Record<"front" | "side", string> = {
  front: "Phone 2–3 m in front of you at waist height. Whole body in the frame, head to feet.",
  side: "Same spot. Turn so your side faces the phone.",
};
const stepKey = (s: Step) => (s.kind === "posture" ? `posture-${s.view}` : `${s.t.id}-${s.side}`);
const stepName = (s: Step) => (s.kind === "posture" ? `Standing posture (${s.view === "front" ? "front" : "side"})`
  : `${s.t.name}${s.side === "x" ? "" : s.side === "R" ? ": right" : ": left"}`);
const stepView = (s: Step) => (s.kind === "posture" ? s.view : s.t.view);
const needOf = (s: Step) => (s.kind === "posture"
  ? (s.view === "front" ? [J.shL, J.shR, J.hipL, J.hipR, J.earL, J.earR, J.anL, J.anR] : [J.shL, J.shR, J.hipL, J.hipR])
  : s.t.need(s.side));

function speak(text: string) {
  try {
    const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = 1.02;
    window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
  } catch { /* no voice on this device */ }
}

export default function CameraTests() {
  const { a, save, readOnly, href } = usePlayer();
  const d = a.data || {};
  const [heightCm, setHeightCm] = useState<number>(+d.profile?.heightCm || +d.growth?.heightCm || 0);
  const [hUnit, setHUnit] = useState<"cm" | "ft">(d.contact?.country === "United States" ? "ft" : "cm");
  const [hIn, setHIn] = useState({ cm: "", ft: "", inch: "" });
  const [pick, setPick] = useState<Record<string, boolean>>(() => Object.fromEntries([["posture", true], ...CAM_TESTS.map((t) => [t.id, true])]));
  const [started, setStarted] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("user");

  const steps = useMemo<Step[]>(() => {
    const out: Step[] = [];
    if (pick.posture) out.push({ kind: "posture", view: "front" }, { kind: "posture", view: "side" });
    for (const t of CAM_TESTS) if (pick[t.id]) (t.sides ? (["R", "L"] as Side[]) : (["x"] as Side[])).forEach((side) => out.push({ kind: "test", t, side }));
    return out;
  }, [pick]);

  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<Phase>("intro");
  const [ui, setUi] = useState({ msg: "", live: null as number | null, held: 0, left: 0, count: 0 });
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [photo, setPhoto] = useState<string | null>(null);
  const [nextIn, setNextIn] = useState(0);
  const [paused, setPaused] = useState(false);
  const [log, setLog] = useState<{ name: string; text: string; img?: string | null }[]>([]);
  const [handLater, setHandLater] = useState<string[]>([]);
  const [camStatus, setCamStatus] = useState<"loading" | "ready" | "error">("loading");

  const cam = useRef<PoseCamHandle>(null);
  const eng = useRef({ phase: "intro" as Phase, t0: 0, rec: [] as Rec[], cal: [] as Frame[], calOut: {} as Record<string, number>,
    seen: 0, lastUi: 0, lastSay: 0, best: null as number | null, lastSnap: 0, snap: null as string | null, frames: [] as Frame[] });
  const step = steps[i];

  const go = useCallback((p: Phase) => { eng.current.phase = p; eng.current.t0 = performance.now() / 1000; setPhase(p); }, []);

  /* ---------- per step ---------- */
  const startStep = useCallback((auto: boolean) => {
    const e = eng.current; e.rec = []; e.cal = []; e.calOut = {}; e.seen = 0; e.best = null; e.snap = null; e.frames = [];
    setOutcomes([]); setPhoto(null); setPaused(false);
    go("count");
    const s = steps[i]; if (!s) return;
    speak(`${stepName(s)}. ${auto && s.kind === "test" && s.t.switchSides ? s.t.switchSides : ""} ${s.kind === "posture" ? "Stand tall, arms relaxed." : s.t.doIt} Get in position.`);
  }, [steps, i, go]);

  const finish = useCallback(() => {
    const e = eng.current, s = steps[i];
    if (s.kind === "posture") {
      const p = s.view === "front" ? postureFront(e.frames) : postureSide(e.frames);
      setNextIn(7); setOutcomes([{ id: "posture", side: "x", value: 0, unit: "°", score: null, issues: [], summary: postureNotes(p as Posture).join(", ") || "Nothing to flag" }]);
      const img = cam.current?.snapshot(); setPhoto(img ?? null);
      (e as unknown as { posture: Posture }).posture = p as Posture;
    } else {
      const ctx: Ctx = { heightCm, cal: e.calOut };
      const o = finishTest(s.t, e.rec, s.side, ctx);
      setOutcomes(o); setPhoto(e.snap ?? cam.current?.snapshot() ?? null); setNextIn(o.length ? 7 : 0);
      speak(o.length ? o.map((x) => x.summary).join(". ") : "I couldn't get a clean measurement. Try again, or enter it by hand.");
    }
    go("result");
  }, [steps, i, heightCm, go]);

  /* ---------- every camera frame ---------- */
  const onFrame = useCallback((f: Frame | null, t: number) => {
    const e = eng.current, s = steps[i]; if (!s) return;
    const el = t - e.t0;
    const need = needOf(s);
    const visible = !!f && need.every((k) => f.p[k].v > 0.5);
    const ui2 = (msg: string, extra: Partial<typeof ui> = {}) => {
      if (t - e.lastUi < 0.12) return; e.lastUi = t;
      setUi((u) => ({ ...u, msg, ...extra }));
    };
    const say = (m: string) => { if (t - e.lastSay > 5) { e.lastSay = t; speak(m); } };

    if (e.phase === "count") {
      const left = Math.ceil(8 - el);
      ui2("Get in position", { count: Math.max(0, left) });
      if (el >= 8) go("find");
    } else if (e.phase === "find") {
      if (visible) { e.seen += 1; if (e.seen > 8) {
        if (s.kind === "test" && s.t.calib) { speak(s.t.calib.say); go("calib"); }
        else { speak(s.kind === "posture" ? "Stand still." : "Go. Find your best position and hold it."); go("measure"); }
      } }
      else { e.seen = 0; ui2(f ? "I can't see all of you. Move the phone back or turn it." : "I can't see you yet. Step into the frame.");
        say(f ? "I can't see your whole body. Move back a little." : "Step into the frame."); }
    } else if (e.phase === "calib" && s.kind === "test" && s.t.calib) {
      if (f && visible) e.cal.push(f);
      ui2(s.t.calib.say, { left: Math.ceil(s.t.calib.sec - el) });
      if (el >= s.t.calib.sec) {
        const outs = e.cal.map((x) => s.t.calib!.take(x, s.side)).filter((x): x is Record<string, number> => !!x);
        if (outs.length < 5) { speak("I need you to hold still. Again."); e.cal = []; go("calib"); return; }
        const keys = Object.keys(outs[0]); e.calOut = Object.fromEntries(keys.map((k) => [k, outs.map((o) => o[k]).sort((a, b) => a - b)[Math.floor(outs.length / 2)]]));
        speak("Go. Find your best position and hold it."); go("measure");
      }
    } else if (e.phase === "measure") {
      if (s.kind === "posture") {
        if (f && visible) e.frames.push(f);
        ui2("Stand still…", { left: Math.ceil(4 - el) });
        if (el >= 4) finish();
        return;
      }
      const T = s.t, ctx: Ctx = { heightCm, cal: e.calOut };
      const r = f && visible ? T.read(f, s.side, ctx) : { v: null, issues: [f ? "Stay in the frame" : "I lost you"] };
      e.rec.push({ t, r });
      const held = heldFor(e.rec, T.unit === "cm" ? 1.2 : 4);
      // Photo of the best position: when the player is holding a new best.
      if (r.v != null && !r.issues.length && held >= T.holdSec * 0.8 && t - e.lastSnap > 0.4) {
        const better = e.best == null || (T.better === "high" ? r.v > e.best : r.v < e.best);
        if (better) { e.best = r.v; e.lastSnap = t; e.snap = cam.current?.snapshot() ?? e.snap; }
      }
      if (r.issues.length) say(r.issues[0]);
      ui2(r.issues[0] || (held >= T.holdSec ? "Holding… push a little further if you can" : "Find your best position and hold"),
        { live: r.v, held, left: Math.ceil(T.windowSec - el) });
      if (el >= T.windowSec) finish();
    }
  }, [steps, i, heightCm, go, finish]);

  const [auto, setAuto] = useState(false);
  const next = useCallback(() => {
    if (i + 1 >= steps.length) { go("done"); speak("All done. Great work!"); return; }
    const cur = steps[i], nx = steps[i + 1];
    setI(i + 1);
    // Same phone position (other side, same test) → keep going hands-free.
    const same = cur.kind === "test" && nx.kind === "test" && cur.t.id === nx.t.id;
    const samePosture = cur.kind === "posture" && nx.kind === "posture";
    if (same || samePosture) { eng.current.phase = "intro"; setPhase("intro"); setTimeout(() => setAuto(true), 50); }
    else { go("intro"); speak(`Next: ${stepName(nx)}. ${nx.kind === "test" ? nx.t.place : POSTURE_PLACE[nx.view]} Tap Ready when the phone is set.`); }
  }, [steps, i, go]);

  /* ---------- result → next ---------- */
  const keep = useCallback(async (painful = false) => {
    const s = steps[i]; const e = eng.current;
    const at = new Date().toISOString();
    if (!readOnly) await save((x) => {
      x.baseline = { status: "in-progress", results: {}, skipped: {}, ...x.baseline };
      if (x.baseline.status === "not-started") x.baseline.status = "in-progress";
      x.baseline.results = x.baseline.results || {}; x.baseline.camera = x.baseline.camera || {};
      if (s.kind === "posture") {
        const p = (e as unknown as { posture: Posture }).posture || {};
        x.baseline.posture = { ...(x.baseline.posture || {}), ...p, [s.view === "front" ? "imgFront" : "imgSide"]: photo, at };
        return;
      }
      const ids = s.t.id === "squat" ? ["squat_heel", "squat_stick"] : [s.t.id];
      for (const id of ids) {
        const o = outcomes.find((q) => q.id === id);
        const key = s.side;
        const val = painful ? 0 : o ? (o.score ?? o.value) : undefined;
        if (val === undefined) continue;
        x.baseline.results[id] = { ...(x.baseline.results[id] || {}), [key]: val };
        x.baseline.camera[id] = { ...(x.baseline.camera[id] || {}), [key]: painful ? { painful: true, at }
          : { value: o!.value, unit: o!.unit, score: o!.score, summary: o!.summary, issues: o!.issues, extra: o!.extra || null, img: photo, at } };
        if (x.baseline.skipped?.[id]) delete x.baseline.skipped[id];
      }
    });
    setLog((l) => [...l, { name: stepName(s), text: painful ? "Painful: logged, Sébastien will adapt" : outcomes.map((o) => o.summary).join(" · "), img: painful ? null : photo }]);
    next();
  }, [steps, i, outcomes, photo, readOnly, save, next]);

  useEffect(() => { if (auto) { setAuto(false); startStep(true); } }, [auto, startStep]);

  const byHand = () => {
    const s = steps[i]; if (s.kind === "test") setHandLater((h) => [...new Set([...h, s.t.name])]);
    setLog((l) => [...l, { name: stepName(s), text: "To enter by hand" }]);
    next();
  };

  /* Auto-advance after a good result, unless paused. */
  const keepRef = useRef(keep);
  useEffect(() => { keepRef.current = keep; }, [keep]);
  useEffect(() => {
    if (phase !== "result" || paused || !outcomes.length) return;
    const h = setInterval(() => setNextIn((n) => {
      if (n <= 1) { clearInterval(h); setTimeout(() => keepRef.current(false), 0); return 0; }
      return n - 1;
    }), 1000);
    return () => clearInterval(h);
  }, [phase, paused, outcomes.length]);

  /* ---------- screens ---------- */
  if (!started) {
    const hOk = heightCm >= 100 && heightCm <= 230;
    const setH = (v: { cm: string; ft: string; inch: string }) => {
      setHIn(v);
      const cm = hUnit === "cm" ? +v.cm : (+v.ft * 12 + +v.inch) * 2.54;
      setHeightCm(cm >= 100 && cm <= 230 ? Math.round(cm) : 0);
    };
    return (
      <>
        <p><Link className="plink" href={href("/me/tests")}>← Back to tests</Link></p>
        <h1 className="phello">Mobility with your camera</h1>
        <p className="pmuted">Prop your phone up, follow the voice, and the app measures each test for you: angles, posture and distances. Nothing is recorded or sent except the results and one photo of your best position per test, which Sébastien uses to check the measurement.</p>
        <div className="pcard">
          <h3>Before you start</h3>
          <ul className="camlist">
            <li>About 25 minutes. Warm up a little first.</li>
            <li>Fitted clothes (shorts, T-shirt), good light, plain background. No one else in the frame.</li>
            <li>Something to lean the phone on (a chair, a shoe), a wall, a stick or broom, a mat.</li>
            <li>Sound on: the phone talks you through each test.</li>
            <li>If anything hurts, stop and tap &quot;It hurts&quot;.</li>
          </ul>
        </div>
        {!(+d.profile?.heightCm || +d.growth?.heightCm) && (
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
        )}
        <div className="pcard">
          <h3>Tests</h3>
          <p className="phelp" style={{ marginBottom: 8 }}>All of them, or untick the ones you&apos;ve done. Ankle flexion and rotator cuffs stay by hand on the Tests page.</p>
          <label className="camtick"><input type="checkbox" checked={!!pick.posture} onChange={(e) => setPick({ ...pick, posture: e.target.checked })} /> Standing posture</label>
          {CAM_TESTS.map((t) => (
            <label className="camtick" key={t.id}><input type="checkbox" checked={!!pick[t.id]} onChange={(e) => setPick({ ...pick, [t.id]: e.target.checked })} />
              {t.name}{t.sides ? " (both sides)" : ""}{d.baseline?.camera?.[t.id === "squat" ? "squat_heel" : t.id] ? <small className="phelp"> · measured</small> : null}</label>
          ))}
        </div>
        {readOnly && <p className="pwarn">Read-only: you&apos;re viewing a real player&apos;s app. Results won&apos;t be saved.</p>}
        <button className="btn btn-ball" style={{ width: "100%" }} disabled={!hOk || !steps.length}
          onClick={async () => {
            if (!readOnly && heightCm && !+d.profile?.heightCm) await save((x) => { x.profile = { ...(x.profile || {}), heightCm }; });
            setStarted(true); setI(0); go("intro");
            const s0 = steps[0];
            speak(`Let's go. ${stepName(s0)}. ${s0.kind === "test" ? s0.t.place : POSTURE_PLACE[s0.view]} Tap Ready when the phone is set.`);
          }}>Start</button>
        {!hOk && <p className="phelp" style={{ marginTop: 6 }}>Enter your height to start.</p>}
      </>
    );
  }

  if (phase === "done") {
    return (
      <>
        <h1 className="phello">Mobility done 🎉</h1>
        <p className="pmuted">Your results are saved in your Tests. Sébastien sees every measurement and photo.</p>
        <div className="pcard">
          {log.map((l, k) => (
            <div className="camres" key={k}>{l.img && <img src={l.img} alt="" />}<div><b>{l.name}</b><p className="phelp">{l.text}</p></div></div>
          ))}
        </div>
        <div className="pcard"><p><b>Still to do by hand:</b> {[...handLater, "Ankle flexion", "Rotator cuffs"].join(", ")}.</p></div>
        <Link className="btn btn-ball" href={href("/me/tests")}>Back to my tests</Link>
      </>
    );
  }

  const s = step!;
  const isTest = s.kind === "test";
  const T = isTest ? s.t : null;
  const showCam = phase !== "intro";
  return (
    <>
      <div className="camtop">
        <span className="phelp">{i + 1} / {steps.length}</span>
        <b>{stepName(s)}</b>
        <button type="button" className="plink" onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}>Flip camera</button>
      </div>

      {phase === "intro" && (
        <div className="pcard">
          <p className="eyebrow">Set up the phone · {stepView(s) === "side" ? "side view" : stepView(s) === "front" ? "front view" : "from behind"}</p>
          <p style={{ fontSize: 17, fontWeight: 600, marginTop: 4 }}>{isTest ? T!.place : POSTURE_PLACE[s.view]}</p>
          <p className="eyebrow" style={{ marginTop: 14 }}>Then</p>
          <p>{isTest ? T!.doIt : "Stand tall, arms relaxed by your sides, looking straight ahead."}</p>
          {isTest && testById(T!.id === "squat" ? "squat_heel" : T!.id)?.scale && (
            <p className="phelp" style={{ marginTop: 8 }}>Scale: {testById(T!.id === "squat" ? "squat_heel" : T!.id)!.scale!.slice(1).join(" · ")}</p>
          )}
          <button className="btn btn-ball" style={{ width: "100%", marginTop: 14 }} onClick={() => startStep(false)}>Ready: start in 8 seconds</button>
          <div className="pnav"><button className="plink" onClick={byHand}>I&apos;ll do this one by hand</button></div>
        </div>
      )}

      <div style={{ display: showCam ? "block" : "none", position: "relative" }}>
        <PoseCam ref={cam} facing={facing} onFrame={onFrame} focus={needOf(s)} onStatus={(x) => setCamStatus(x)} />
        {phase !== "result" && (
          <div className="camhud">
            {phase === "count" && <div className="cambig">{ui.count}</div>}
            {phase === "measure" && ui.live != null && T && <div className="cambig">{Math.round(ui.live)}<small>{T.unit}</small></div>}
            <div className="cammsg">{camStatus === "loading" ? "Starting the camera…" : ui.msg}</div>
            {(phase === "measure" || phase === "calib") && ui.left > 0 && <div className="camleft">{ui.left}s</div>}
            {phase === "measure" && T && <div className="camhold"><i style={{ width: `${Math.min(1, ui.held / T.holdSec) * 100}%` }} /></div>}
          </div>
        )}
      </div>

      {phase === "result" && (
        <div className="pcard">
          {photo && <img className="camphoto" src={photo} alt="Your best position" />}
          {outcomes.length ? outcomes.map((o, k) => {
            const td = testById(o.id);
            return (
              <div key={k} style={{ marginTop: 8 }}>
                {s.kind === "test" && <p className="eyebrow">{td?.name}</p>}
                <p style={{ fontSize: 20, fontWeight: 700 }}>{o.summary}</p>
                {o.score != null && td?.scale && <p className="pok" style={{ marginTop: 6 }}>{td.scale[o.score]}</p>}
                {o.issues.length > 0 && <p className="pwarn" style={{ marginTop: 6 }}>{o.issues.join(". ")}</p>}
              </div>
            );
          }) : <p className="pwarn">I couldn&apos;t get a clean measurement. Check that your whole body is in the frame and hold your best position for 2 seconds.</p>}
          <div style={{ display: "grid", gap: 8, marginTop: 14 }}>
            {outcomes.length > 0 && <button className="btn btn-ball" onClick={() => keep(false)}>{nextIn > 0 && !paused ? `Keep it · next in ${nextIn}` : "Keep it and go on"}</button>}
            <div className="pnav" style={{ marginTop: 0 }}>
              <button className="btn btn-ghostd" onClick={() => startStep(false)}>Redo</button>
              {isTest && <button className="btn btn-ghostd" onClick={() => keep(true)}>It hurts</button>}
              <button className="btn btn-ghostd" onClick={byHand}>By hand</button>
            </div>
            {nextIn > 0 && !paused && <button className="plink" onClick={() => { setPaused(true); setNextIn(0); }}>Pause</button>}
          </div>
        </div>
      )}
      {(phase === "count" || phase === "find" || phase === "calib" || phase === "measure") && (
        <div className="pnav"><button className="plink" onClick={() => go("intro")}>Stop</button><button className="plink" onClick={finish} disabled={phase !== "measure"}>Done holding</button></div>
      )}
    </>
  );
}
