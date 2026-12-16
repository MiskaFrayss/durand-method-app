"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePlayer } from "@/components/playerContext";
import { Stopwatch } from "@/components/Stopwatch";
import { guidedFor } from "@/lib/camtests";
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
                  <span>{resultText(t, d.baseline.results[t.id])} {rt && <i className={`rtag ${RCLS[rt.rating]}`}>{RATING_LABEL[rt.rating]}</i>}</span>
                </div>
              ); })}
            </div>
          );
        })}
      </>
    );
  }

  /* ---------- entering results ---------- */
  const scoreRow = (t: TestDef, side: "x" | "R" | "L") => (
    <div className="pchips">
      {t.scale!.map((label, i) => (
        <button key={i} type="button" className="pchip" aria-pressed={results[t.id]?.[side] === i} disabled={readOnly}
          onClick={() => setVal(t.id, side, String(i))}>{label}</button>
      ))}
    </div>
  );
  const timed = (t: TestDef) => (t.unit || "").startsWith("sec");
  const numIn = (t: TestDef, side: "x" | "R" | "L") => (
    <>
      <input className="pin" type="number" inputMode="decimal" min={0} max={t.max} disabled={readOnly}
        value={results[t.id]?.[side] ?? ""} onChange={(e) => setVal(t.id, side, e.target.value)} placeholder={t.unit} />
      {timed(t) && <Stopwatch max={t.max} decimals={t.lowBest ? 1 : 0} disabled={readOnly}
        onUse={(v) => { const cur = results[t.id]?.[side]; const keep = t.lowBest ? (cur === undefined || cur === "" || v < +cur) : (cur === undefined || cur === "" || v > +cur);
          if (keep) setVal(t.id, side, String(v)); }} />}
    </>
  );

  return (
    <>
      <h1 className="phello">Baseline tests</h1>
      <p className="pmuted">Over 1 or 2 days, warmed up, with someone to help you measure. Results save as you type.</p>
      <div className="pbar"><i style={{ width: `${(done / total) * 100}%` }} /></div>
      {(
        <Link className="pcard camcta" href={href("/me/tests/camera")}>
          <span className="camcta-ic" aria-hidden="true">📷</span>
          <span><b>Do your tests with the camera</b><br /><span className="phelp">Prop up your phone and follow the voice: it measures angles, times, jumps and reps, checks your form and fills in the results for you.</span></span>
        </Link>
      )}
      <p className="phelp" style={{ marginBottom: 14 }}>{done} of {total} done. Can&apos;t do one (no gym, no court)? Tap &quot;I can&apos;t do this one&quot;.</p>

      {TESTS.map((g) => {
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
                    <span className="tval">{skipped[t.id] ? "skipped" : results[t.id] ? (b.camera?.[t.id] ? "📷 " : "") + resultText(t, results[t.id]) : ""}</span>
                  </button>
                  {isOpen && (
                    <div className="ptestbody">
                      <ol>{t.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
                      {guidedFor(t.id) && !readOnly && (
                        <Link className="btn btn-ghostd camone" href={`${href("/me/tests/camera")}${href("/me/tests/camera").includes("?") ? "&" : "?"}only=${guidedFor(t.id)!.id}`}>
                          {guidedFor(t.id)!.noCamera ? "▶ Run it with the voice guide" : "📷 Measure it with the camera"}</Link>
                      )}
                      {timed(t) && <p className="phelp">Use the timer: after each try tap &quot;Use&quot;. We keep your best time automatically.</p>}
                      {!skipped[t.id] && (t.sides ? (
                        <div className="sides">
                          <div><span className="plabel">Right</span>{t.type === "score" ? scoreRow(t, "R") : numIn(t, "R")}</div>
                          <div><span className="plabel">Left</span>{t.type === "score" ? scoreRow(t, "L") : numIn(t, "L")}</div>
                        </div>
                      ) : t.type === "score" ? scoreRow(t, "x") : <div style={{ maxWidth: 200 }}>{numIn(t, "x")}</div>)}
                      <button type="button" className="plink" onClick={() => toggleSkip(t.id)} disabled={readOnly}>
                        {skipped[t.id] ? "Undo: I'll do this one" : "I can't do this one"}
                      </button>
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
