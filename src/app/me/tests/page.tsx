"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePlayer } from "@/components/playerContext";
import { Stopwatch } from "@/components/Stopwatch";
import { guidedFor } from "@/lib/camtests";
import { GUIDE } from "@/lib/testGuide";
import { unitsOf, resultShown, unitLabel, toShown, fromShown, type Units } from "@/lib/units";
import { TESTS, ALL_TESTS, rateTest, resultText, progress, RATING_LABEL, type TestDef, type Result, type Rating } from "@/lib/tests";

const RCLS: Record<Rating, string> = { pain: "r-pain", weak: "r-weak", ok: "r-ok", strong: "r-strong" };

export default function Tests() {
  const { a, save, readOnly, href } = usePlayer();
  const d = a.data || {}, b = d.baseline || {};
  const sent = b.status === "submitted" || b.status === "approved";
  const [results, setResults] = useState<Record<string, Result>>(b.results || {});
  const [skipped, setSkipped] = useState<Record<string, boolean>>(b.skipped || {});
  const [open, setOpen] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [units, setUnitsState] = useState<Units>(unitsOf(d));
  const setUnits = (u: Units) => { setUnitsState(u); setDraft({}); if (!readOnly) save((x) => { x.profile = { ...(x.profile || {}), units: u }; }); };
  const [draft, setDraft] = useState<Record<string, string>>({});
  /* Simple flow: home (5 sections + Start a test) → pick a section → guided page. "hand" = the full list to type results. */
  const [mode, setMode] = useState<"home" | "pick" | "hand">("home");
  const [handSec, setHandSec] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    // ?pick=1 (from "Next test" / "Back") lands on the same home screen with the tappable tests.
    if (q.get("hand")) { setMode("hand"); setHandSec(q.get("hand")); setOpen(null); }
  }, []);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* Save a moment after the last keystroke. */
  function persist(r: Record<string, Result>, s: Record<string, boolean>) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      save((x) => { x.baseline = { status: "in-progress", ...x.baseline, results: r, skipped: s }; if (x.baseline.status === "not-started") x.baseline.status = "in-progress"; });
    }, 700);
  }
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const setVal = (id: string, side: "x" | "R" | "L", v: string) => {
    const r = { ...results, [id]: { ...results[id], [side]: v === "" ? "" : +v } };
    setResults(r); persist(r, skipped);
  };
  const skipWith = (id: string, reason: string) => {
    const s = { ...skipped, [id]: true }; setSkipped(s); persist(results, s);
    save((x) => { x.baseline = { ...(x.baseline || {}), skipReason: { ...(x.baseline?.skipReason || {}), [id]: reason } }; });
  };
  const toggleSkip = (id: string) => {
    const s = { ...skipped, [id]: !skipped[id] }; if (!s[id]) delete s[id];
    setSkipped(s); persist(results, s);
  };

  const view = { ...d, baseline: { ...b, results, skipped } };
  const { done, total } = progress(view);
  const isDone = (t: TestDef) => { const r = results[t.id]; if (skipped[t.id]) return true; if (!r) return false;
    return t.sides ? r.R !== undefined && r.R !== "" && r.L !== undefined && r.L !== "" : r.x !== undefined && r.x !== ""; };

  async function send() {
    if (timer.current) clearTimeout(timer.current);
    await save((x) => { x.baseline = { ...x.baseline, results, skipped, status: "submitted", submittedAt: new Date().toISOString() }; });
    setConfirm(false);
    window.scrollTo(0, 0);
  }

  /* ---------- after sending: results ---------- */
  if (sent) {
    const rated = ALL_TESTS.map((t) => ({ t, rt: rateTest(t, d) })).filter((x) => x.rt);
    const strengths = rated.filter((x) => x.rt!.rating === "strong").map((x) => x.t.name);
    const work = rated.filter((x) => x.rt!.rating === "weak" || x.rt!.rating === "pain").map((x) => x.t.name);
    return (
      <>
        <h1 className="phello">Your Baseline</h1>
        <p className="pmuted" style={{ marginBottom: 16 }}>{b.status === "approved" ? "Reviewed by Sébastien." : "Sent. Sébastien reviews it within 48 hours."}</p>
        {b.status === "approved" && b.coachNote && <div className="pcard"><p className="eyebrow">From Sébastien</p><p className="quote">“{b.coachNote}”</p></div>}
        <div className="pcard">
          {strengths.length > 0 && <p><b>Your strengths:</b> {strengths.slice(0, 4).join(", ")}</p>}
          {work.length > 0 && <p style={{ marginTop: 6 }}><b>To work on:</b> {work.slice(0, 5).join(", ")}</p>}
          <p className="phelp" style={{ marginTop: 8 }}>Compared with players your age and sex. Ratings are a guide; your program uses all of it.</p>
        </div>
        {TESTS.map((g) => {
          const rows = g.tests.map((t0) => ({ ...t0, sec: g.sec })).filter((t) => d.baseline?.results?.[t.id]);
          if (!rows.length) return null;
          return (
            <div className="pcard" key={g.sec}>
              <h3>{g.sec}</h3>
              {rows.map((t) => { const rt = rateTest(t, d); return (
                <div className="prow" key={t.id}>
                  <span>{t.name}{rt?.asym && <small className="pflag"> {rt.asym}</small>}</span>
                  <span>{resultShown(t, d.baseline.results[t.id], units)} {rt && <i className={`rtag ${RCLS[rt.rating]}`}>{RATING_LABEL[rt.rating]}</i>}</span>
                </div>
              ); })}
            </div>
          );
        })}
      </>
    );
  }

  /* ---------- simple flow: home and pick ---------- */
  const secDone = (sec: string) => TESTS.find((g) => g.sec === sec)!.tests.every((t0) => isDone({ ...t0, sec }));
  const left = TESTS.filter((g) => !secDone(g.sec));
  const withQ = (path: string, q: string) => { const h = href(path); return `${h}${h.includes("?") ? "&" : "?"}${q}`; };
  const MIN: Record<string, number> = { Mobility: 15, Balance: 5, Power: 20, Speed: 10, Cardio: 12 };
  const IMG: Record<string, string> = { Mobility: "dorsi", Balance: "balopen", Power: "jump1", Speed: "shuttle", Cardio: "interval" };

  if (mode === "pick") {
    return (
      <>
        <p><button type="button" className="plink" onClick={() => setMode("home")}>← Back</button></p>
        <h1 className="phello">Which test?</h1>
        <p className="pmuted" style={{ marginBottom: 14 }}>Pick one. You can do the others later.</p>
        <div className="secpick">
          {left.map((g) => {
            const n = g.tests.filter((t0) => !isDone({ ...t0, sec: g.sec })).length;
            const todayStr = new Date().toLocaleDateString("en-CA");
            const cardioToday = g.sec === "Cardio" && g.tests.some((t0) => b.doneOn?.[t0.id] === todayStr);
            if (cardioToday) return (
              <div key={g.sec} className="secbtn" style={{ opacity: 0.6 }}>
                <img src={`/tests/${IMG[g.sec]}.jpg`} alt="" />
                <span><b>{g.sec}</b><small>You did one cardio test today. Do the other one tomorrow.</small></span><span />
              </div>
            );
            return (
              <Link key={g.sec} className="secbtn" href={withQ("/me/tests/step", `sec=${encodeURIComponent(g.sec)}`)}>
                <img src={`/tests/${IMG[g.sec]}.jpg`} alt="" />
                <span><b>{g.sec}</b><small>{g.sec === "Cardio" ? (n > 1 ? "1 test today, 1 another day" : "1 test") : `${n} test${n > 1 ? "s" : ""}`} · about {MIN[g.sec]} min</small></span>
                <span className="go" aria-hidden="true">›</span>
              </Link>
            );
          })}
        </div>
      </>
    );
  }

  if (mode === "home") {
    return (
      <>
        <h1 className="phello">{left.length === TESTS.length ? "Let's test you" : left.length ? "Keep going" : "All done"}</h1>
        <p className="pmuted" style={{ marginBottom: 14 }}>{left.length ? "Do 5 tests, over a couple of days (or more if needed). Keep the two cardio tests for different days so you can give 100%." : "Send them to Sébastien and he builds your program."}</p>
        <div className="pcard secstat">
          {TESTS.map((g) => {
            const dn = secDone(g.sec), today = new Date().toLocaleDateString("en-CA");
            const cardioToday = g.sec === "Cardio" && !dn && g.tests.some((t0) => b.doneOn?.[t0.id] === today);
            const can = !cardioToday && !readOnly; // done ones can be picked too, to redo
            return (
              <button key={g.sec} type="button" className={`secrow ${dn ? "done" : ""}`} aria-pressed={chosen === g.sec} disabled={!can}
                onClick={() => setChosen(chosen === g.sec ? null : g.sec)}>
                <span>{g.sec}</span><small>{chosen === g.sec ? (dn ? "Selected · redo" : "Selected") : dn ? "✓ Done" : cardioToday ? "Next one tomorrow" : `About ${MIN[g.sec]} min`}</small>
              </button>
            );
          })}
        </div>
        {readOnly && <p className="pwarn">Read-only: you&apos;re viewing a real player&apos;s app.</p>}
        {chosen
          ? <>
              <Link className="btn btn-ball bigbtn" href={withQ("/me/tests/step", `sec=${encodeURIComponent(chosen)}`)}>{secDone(chosen) ? "See or redo this test" : "Start the test"}</Link>
              <p style={{ textAlign: "center", marginTop: 8 }}><Link className="plink" href={withQ("/me/tests/camera", `sec=${encodeURIComponent(chosen)}`)}>Or try auto-measure with your camera (beta)</Link></p>
            </>
          : left.length > 0
            ? <button className="btn btn-ball bigbtn" disabled>Tap a test above</button>
          : confirm
            ? <div className="pcard"><p><b>Send your results to Sébastien?</b> You can&apos;t change them after sending (you can re-test later).</p>
                <div className="pnav" style={{ marginTop: 10 }}><button className="btn btn-ghostd" onClick={() => setConfirm(false)}>Not yet</button>
                  <button className="btn btn-ball" onClick={send} disabled={readOnly}>Send</button></div></div>
            : <button className="btn btn-ball bigbtn" disabled={readOnly} onClick={() => setConfirm(true)}>Send my results to Sébastien</button>}
        <p style={{ textAlign: "center", marginTop: 16 }}>
          <button type="button" className="plink" onClick={() => { setMode("hand"); setHandSec(null); window.scrollTo(0, 0); }}>Enter or edit results by hand</button>
          {left.length > 0 && done >= 5 && <> · <button type="button" className="plink" onClick={() => setConfirm(true)}>Send what I have</button></>}
        </p>
        {left.length > 0 && confirm && (
          <div className="pcard"><p><b>Send your results to Sébastien?</b> {total - done} still to do. You can&apos;t change them after sending.</p>
            <div className="pnav" style={{ marginTop: 10 }}><button className="btn btn-ghostd" onClick={() => setConfirm(false)}>Not yet</button>
              <button className="btn btn-ball" onClick={send} disabled={readOnly}>Send</button></div></div>
        )}
      </>
    );
  }

  /* ---------- entering results by hand ---------- */
  const scoreRow = (t: TestDef, side: "x" | "R" | "L") => (
    <div className="pchips">
      {t.scale!.map((label, i) => (
        <button key={i} type="button" className="pchip" aria-pressed={results[t.id]?.[side] === i} disabled={readOnly}
          onClick={() => setVal(t.id, side, String(i))}>{label}</button>
      ))}
    </div>
  );
  const timed = (t: TestDef) => (t.unit || "").startsWith("sec");
  const numIn = (t: TestDef, side: "x" | "R" | "L") => {
    const key = t.id + side, stored = results[t.id]?.[side];
    const shown = draft[key] ?? (stored === undefined || stored === "" ? "" : String(toShown(t, +stored, units)));
    return (
    <>
      <input className="pin" type="number" inputMode="decimal" min={0} max={t.max} disabled={readOnly}
        value={shown} onChange={(e) => { const v = e.target.value; setDraft({ ...draft, [key]: v }); setVal(t.id, side, v === "" ? "" : String(fromShown(t, +v, units))); }}
        placeholder={unitLabel(t, units)} />
      {timed(t) && <Stopwatch max={t.max} decimals={t.lowBest ? 1 : 0} disabled={readOnly}
        onUse={(v) => { const cur = results[t.id]?.[side]; const keep = t.lowBest ? (cur === undefined || cur === "" || v < +cur) : (cur === undefined || cur === "" || v > +cur);
          if (keep) { setDraft((dd) => { const n = { ...dd }; delete n[key]; return n; }); setVal(t.id, side, String(v)); } }} />}
    </>
  ); };

  return (
    <>
      <p><button type="button" className="plink" onClick={() => { setMode("home"); window.scrollTo(0, 0); }}>← Back</button></p>
      <h1 className="phello">{handSec ? `${handSec}: by hand` : "Results by hand"}</h1>
      <p className="pmuted">Type a result or fix one. It saves as you type.</p>
      <div className="pchips" style={{ margin: "10px 0" }}>
        <span className="phelp" style={{ alignSelf: "center", marginRight: 4 }}>Distances in</span>
        <button type="button" className="pchip" aria-pressed={units === "imperial"} onClick={() => setUnits("imperial")}>Feet &amp; inches</button>
        <button type="button" className="pchip" aria-pressed={units === "metric"} onClick={() => setUnits("metric")}>Meters</button>
      </div>
      <div className="pbar"><i style={{ width: `${(done / total) * 100}%` }} /></div>
      <p className="phelp" style={{ marginBottom: 14 }}>{done} of {total} done. Can&apos;t do one (no gym, no court)? Tap &quot;I can&apos;t do this one&quot;.</p>

      {TESTS.filter((g) => !handSec || g.sec === handSec).map((g) => {
        const tests = g.tests.map((t0) => ({ ...t0, sec: g.sec }));
        const gDone = tests.filter(isDone).length;
        return (
          <section className="pcard" key={g.sec}>
            <div className="sechead"><h3>{g.sec}</h3><span className="phelp">{gDone}/{tests.length}</span></div>
            <p className="phelp" style={{ marginBottom: 6 }}>{g.note}</p>
            {tests.map((t) => {
              const isOpen = open === t.id, ok = isDone(t);
              return (
                <div className={`ptest ${ok ? "done" : ""}`} key={t.id}>
                  <button type="button" className="ptesthead" onClick={() => setOpen(isOpen ? null : t.id)} aria-expanded={isOpen}>
                    <span className="tick">{ok ? "✓" : ""}</span>
                    <span className="tname">{t.name}{t.gym && <small> · gym</small>}{t.court && <small> · court</small>}</span>
                    <span className="tval">{skipped[t.id] ? `skipped${b.skipReason?.[t.id] ? ": " + String(b.skipReason[t.id]).toLowerCase() : ""}` : results[t.id] ? (b.camera?.[t.id] ? "📷 " : "") + resultShown(t, results[t.id], units) : ""}</span>
                  </button>
                  {isOpen && (
                    <div className="ptestbody">
                      <ol>{(GUIDE[t.id]?.steps || t.steps).map((s, i) => <li key={i}>{s}</li>)}</ol>
                      <Link className="plink" href={`${href("/me/tests/step")}${href("/me/tests/step").includes("?") ? "&" : "?"}sec=${encodeURIComponent(g.sec)}&t=${t.id}`}>Step-by-step with pictures →</Link>
                      {guidedFor(t.id) && !readOnly && (
                        <Link className="plink camone" href={`${href("/me/tests/camera")}${href("/me/tests/camera").includes("?") ? "&" : "?"}only=${guidedFor(t.id)!.id}`}>
                          {guidedFor(t.id)!.noCamera ? "▶ Voice guide" : "Try auto-measure (beta)"}</Link>
                      )}
                      {timed(t) && <p className="phelp">Use the timer: after each try tap &quot;Use&quot;. We keep your best time automatically.</p>}
                      {!skipped[t.id] && (t.sides ? (
                        <div className="sides">
                          <div><span className="plabel">Right</span>{t.type === "score" ? scoreRow(t, "R") : numIn(t, "R")}</div>
                          <div><span className="plabel">Left</span>{t.type === "score" ? scoreRow(t, "L") : numIn(t, "L")}</div>
                        </div>
                      ) : t.type === "score" ? scoreRow(t, "x") : <div style={{ maxWidth: 200 }}>{numIn(t, "x")}</div>)}
                      {skipped[t.id]
                        ? <button type="button" className="plink" onClick={() => toggleSkip(t.id)} disabled={readOnly}>Undo: I&apos;ll do this one</button>
                        : <div className="pchips" style={{ marginTop: 8 }}><span className="phelp" style={{ alignSelf: "center" }}>Skip it:</span>
                            {["Injured or it hurts", "No equipment", "No court"].map((r) => <button key={r} type="button" className="pchip" disabled={readOnly} onClick={() => skipWith(t.id, r)}>{r}</button>)}</div>}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        );
      })}

      <div className="pcard sendbox">
        {confirm ? (
          <>
            <p><b>Send your results to Sébastien?</b> You can&apos;t change them after sending (you can re-test later).</p>
            <div className="pnav" style={{ marginTop: 10 }}>
              <button className="btn btn-ghostd" onClick={() => setConfirm(false)}>Not yet</button>
              <button className="btn btn-ball" onClick={send} disabled={readOnly}>Send</button>
            </div>
          </>
        ) : (
          <>
            <p>{done === total ? "All done. Great work!" : `${total - done} still to do. You can send what you have, but the more tests, the better your program.`}</p>
            <button className="btn btn-ball" style={{ marginTop: 10 }} disabled={done < 5 || readOnly} onClick={() => setConfirm(true)}>Send my results to Sébastien</button>
            {done < 5 && <p className="phelp" style={{ marginTop: 6 }}>Do at least 5 tests to send.</p>}
          </>
        )}
      </div>
    </>
  );
}
