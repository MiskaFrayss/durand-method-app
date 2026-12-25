"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePlayer } from "@/components/playerContext";
import { Stopwatch } from "@/components/Stopwatch";
import { PhotoTimer } from "@/components/PhotoTimer";
import { TESTS, type TestDef, type Result } from "@/lib/tests";
import { GUIDE } from "@/lib/testGuide";
import { guidedFor } from "@/lib/camtests";
import { unitsOf, unitLabel, toShown, fromShown, resultShown, unitText, type Units } from "@/lib/units";

/* Doing the tests by hand, one test per screen: picture, what you need, simple steps, then your result.
   The default way to do the Baseline (Dec 25). Auto-measure with the camera stays available as a beta. */

const SKIPS = ["Injured or it hurts", "No equipment", "No court", "Other reason"];

export default function TestSteps() {
  const { a, save, readOnly, href } = usePlayer();
  const d = a.data || {}, b = d.baseline || {};
  const [sec, setSec] = useState<string | null>(null);
  const [i, setI] = useState(0);
  const [results, setResults] = useState<Record<string, Result>>(b.results || {});
  const [skipped, setSkipped] = useState<Record<string, boolean>>(b.skipped || {});
  const [photos, setPhotos] = useState<Record<string, string | null>>({});
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [units, setUnitsState] = useState<Units>(unitsOf(d));
  const [menu, setMenu] = useState(false);
  const [skipAsk, setSkipAsk] = useState(false);
  const [finished, setFinished] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const s = q.get("sec") || "Mobility", t = q.get("t");
    const tests = TESTS.find((g) => g.sec === s)?.tests || [];
    let k = t ? tests.findIndex((x) => x.id === t) : tests.findIndex((x) => !doneOf(x as TestDef));
    if (k < 0) k = 0;
    setSec(s); setI(k); // eslint-disable-line react-hooks/set-state-in-effect
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function doneOf(t: TestDef) {
    const r = results[t.id]; if (skipped[t.id]) return true; if (!r) return false;
    return t.sides ? r.R !== undefined && r.R !== "" && r.L !== undefined && r.L !== "" : r.x !== undefined && r.x !== "";
  }
  function persist(r: Record<string, Result>, s: Record<string, boolean>) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (readOnly) return;
      save((x) => {
        x.baseline = { status: "in-progress", ...x.baseline, results: r, skipped: s };
        if (x.baseline.status === "not-started") x.baseline.status = "in-progress";
      });
    }, 600);
  }
  const setVal = (id: string, side: "x" | "R" | "L", v: string) => {
    const r = { ...results, [id]: { ...results[id], [side]: v === "" ? "" : +v } };
    const s = { ...skipped }; delete s[id];
    setResults(r); setSkipped(s); persist(r, s);
    if (!readOnly) save((x) => { x.baseline = { ...(x.baseline || {}), doneOn: { ...(x.baseline?.doneOn || {}), [id]: new Date().toLocaleDateString("en-CA") } }; });
  };
  const keepPhoto = (id: string, side: "x" | "R" | "L", jpg: string | null) => {
    setPhotos((p) => ({ ...p, [id + side]: jpg }));
    if (readOnly) return;
    save((x) => {
      x.baseline = { ...(x.baseline || {}) }; x.baseline.camera = { ...(x.baseline.camera || {}) };
      const cur = { ...(x.baseline.camera[id] || {}) };
      if (jpg) cur[side] = { summary: "Timer photo taken by the player", img: jpg, at: new Date().toISOString() }; else delete cur[side];
      x.baseline.camera[id] = cur;
    });
  };
  const skip = (id: string, reason: string) => {
    const s = { ...skipped, [id]: true }; setSkipped(s); persist(results, s); setSkipAsk(false);
    if (!readOnly) save((x) => { x.baseline = { ...(x.baseline || {}), skipReason: { ...(x.baseline?.skipReason || {}), [id]: reason } }; });
    next();
  };
  const setUnits = (u: Units) => { setUnitsState(u); setDraft({}); if (!readOnly) save((x) => { x.profile = { ...(x.profile || {}), units: u }; }); };

  if (!sec) return <p className="pmuted">Loading…</p>;
  const group = TESTS.find((g) => g.sec === sec)!;
  const tests: TestDef[] = group.tests.map((t0) => ({ ...t0, sec }));
  const testsHref = href("/me/tests"), sep = testsHref.includes("?") ? "&" : "?";
  const next = () => { setSkipAsk(false); setMenu(false); window.scrollTo(0, 0); if (i + 1 < tests.length) setI(i + 1); else setFinished(true); };
  const back = () => { setSkipAsk(false); window.scrollTo(0, 0); if (i > 0) setI(i - 1); };
  const go = (k: number) => { setMenu(false); setSkipAsk(false); setFinished(false); setI(k); window.scrollTo(0, 0); };
  const nDone = tests.filter(doneOf).length;

  const menuCard = (
    <div className="pcard steplist">
      <div className="sechead"><p className="eyebrow">{sec} tests · {nDone} of {tests.length} done</p>
        <button type="button" className="plink" onClick={() => setMenu(false)}>Close</button></div>
      {tests.map((t, k) => (
        <button key={t.id} type="button" className={k === i && !finished ? "on" : ""} onClick={() => go(k)}>
          <span>{doneOf(t) ? "✓ " : "○ "}{t.name}</span>
          <small>{skipped[t.id] ? "Skipped · do it" : doneOf(t) ? `${resultShown(t, results[t.id], units)} · Retake` : "To do"}</small>
        </button>
      ))}
    </div>
  );

  if (finished) {
    const left = tests.filter((t) => !doneOf(t));
    return (
      <>
        <div className="donebig">✓</div>
        <h1 className="phello" style={{ textAlign: "center" }}>{left.length ? `${sec}: ${nDone} of ${tests.length} done` : `${sec} done!`}</h1>
        <p className="pmuted" style={{ textAlign: "center", marginBottom: 14 }}>{left.length ? "You can finish the others now or later." : "Your results are saved. Tap a test to retake it."}</p>
        {menuCard}
        {left.length > 0 && <button className="btn btn-ball bigbtn" onClick={() => go(tests.indexOf(left[0]))}>Do the next one: {left[0].name}</button>}
        <Link className={`btn ${left.length ? "btn-ghostd" : "btn-ball"} bigbtn`} href={`${testsHref}${sep}pick=1`}>Back to my tests</Link>
      </>
    );
  }

  const t = tests[i], g = GUIDE[t.id];
  const ut = (s: string) => unitText(s, units);
  const auto = guidedFor(t.id);
  const autoHref = auto ? `${href("/me/tests/camera")}${href("/me/tests/camera").includes("?") ? "&" : "?"}only=${auto.id}` : "";
  const timed = (t.unit || "").startsWith("sec");
  const sides: ("x" | "R" | "L")[] = t.sides ? ["R", "L"] : ["x"];
  const sideName = (s: string) => (s === "R" ? (t.id.startsWith("bal") ? "Standing on the right leg" : t.id === "shoulders" ? "Right hand over the shoulder" : "Right") : s === "L" ? (t.id.startsWith("bal") ? "Standing on the left leg" : t.id === "shoulders" ? "Left hand over the shoulder" : "Left") : "");

  const input = (side: "x" | "R" | "L") => {
    if (t.type === "score") return (
      <div className="optlist">
        {t.scale!.map((label, v) => (
          <button key={v} type="button" className="optbtn" aria-pressed={results[t.id]?.[side] === v} disabled={readOnly}
            onClick={() => setVal(t.id, side, String(v))}>
            <b>{label}</b>{g?.looks?.[v] && <small>{g.looks[v]}</small>}
          </button>
        ))}
      </div>
    );
    const key = t.id + side, stored = results[t.id]?.[side];
    const shown = draft[key] ?? (stored === undefined || stored === "" ? "" : String(toShown(t, +stored, units)));
    return (
      <>
        {timed && <Stopwatch max={t.max} decimals={t.lowBest ? 1 : 0} disabled={readOnly}
          onUse={(v) => { const cur = results[t.id]?.[side]; const better = t.lowBest ? (cur === undefined || cur === "" || v < +cur) : (cur === undefined || cur === "" || v > +cur);
            if (better) { setDraft((dd) => { const n = { ...dd }; delete n[key]; return n; }); setVal(t.id, side, String(v)); } }} />}
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}>
          <input className="pin" type="number" inputMode="decimal" min={0} max={t.max} disabled={readOnly} style={{ maxWidth: 160 }}
            value={shown} onChange={(e) => { const v = e.target.value; setDraft({ ...draft, [key]: v }); setVal(t.id, side, v === "" ? "" : String(fromShown(t, +v, units))); }}
            placeholder={timed ? "or type it" : ""} aria-label={`${t.name} ${sideName(side)}`} />
          <span className="phelp">{unitLabel(t, units)}</span>
        </div>
        {timed && <p className="phelp" style={{ marginTop: 4 }}>After each try tap &quot;Use&quot;: we keep your best.</p>}
      </>
    );
  };

  return (
    <>
      <div className="camtop">
        {i > 0 ? <button type="button" className="plink" onClick={back}>← Previous</button>
          : <Link className="plink" href={`${testsHref}${sep}pick=1`}>← Back</Link>}
        <button type="button" className="steppick" onClick={() => setMenu(!menu)} aria-expanded={menu}>☰ {sec} · {i + 1} of {tests.length} <span aria-hidden="true">▾</span></button>
        <span />
      </div>
      {menu && menuCard}

      <div className="pcard">
        {g?.img && <img className="camdemo" src={`/tests/${g.img}.jpg`} alt={`${t.name}: how to do it`} />}
        <h2 style={{ marginTop: 10 }}>{t.name}</h2>
        {g?.need?.length ? <p className="phelp" style={{ marginTop: 4 }}><b>You need:</b> {g.need.map(ut).join(" · ")}</p> : null}
        <ol className="howsteps">{(g?.steps || t.steps).map((s, k) => <li key={k}>{ut(s)}</li>)}</ol>
        {g?.tip && <p className="ptip">💡 {ut(g.tip)}</p>}
        {t.id === "tread_speed" && auto && <Link className="btn btn-ghostd" style={{ marginTop: 8 }} href={autoHref}>▶ Voice guide for the stages</Link>}
      </div>

      <div className="pcard">
        <div className="sechead"><h3>Your result</h3>
          {t.type !== "score" && (
            <div className="pchips">{(["imperial", "metric"] as const).map((u) => <button key={u} type="button" className="pchip" aria-pressed={units === u} onClick={() => setUnits(u)}>{u === "imperial" ? "ft / in" : "m / cm"}</button>)}</div>
          )}
        </div>
        {skipped[t.id] ? (
          <p className="pwarn">Skipped{b.skipReason?.[t.id] ? `: ${String(b.skipReason[t.id]).toLowerCase()}` : ""}. <button type="button" className="plink" onClick={() => { const s = { ...skipped }; delete s[t.id]; setSkipped(s); persist(results, s); }}>Do it after all</button></p>
        ) : sides.map((side) => (
          <div key={side} style={{ marginTop: side === "L" ? 16 : 6 }}>
            {side !== "x" && <p className="plabel">{sideName(side)}</p>}
            {g?.photo && <PhotoTimer where={g.photo.where} when={g.photo.when} photo={photos[t.id + side] ?? b.camera?.[t.id]?.[side]?.img ?? null} onPhoto={(jpg) => keepPhoto(t.id, side, jpg)} />}
            {input(side)}
          </div>
        ))}
      </div>

      <button className="btn btn-ball bigbtn" onClick={next}>{i + 1 < tests.length ? (results[t.id] && Object.values(results[t.id]).some((v) => v !== "" && v != null) || doneOf(t) ? "Next test" : "Skip for now · next test") : "Finish"}</button>
      <div className="pnav">
        <button className="plink" onClick={() => setSkipAsk(!skipAsk)}>I can&apos;t do this one</button>
        {auto && !auto.noCamera && <Link className="plink" href={autoHref}>Try auto-measure (beta)</Link>}
      </div>
      {skipAsk && (
        <div className="pcard" style={{ marginTop: 10 }}>
          <p><b>Why can&apos;t you do it?</b> Sébastien plans around it.</p>
          <div className="pchips" style={{ marginTop: 8 }}>{SKIPS.map((r) => <button key={r} type="button" className="pchip" disabled={readOnly} onClick={() => skip(t.id, r)}>{r}</button>)}</div>
        </div>
      )}
    </>
  );
}
