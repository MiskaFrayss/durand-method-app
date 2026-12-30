"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePlayer } from "@/components/playerContext";
import { Stopwatch } from "@/components/Stopwatch";
import { guidedFor } from "@/lib/camtests";
import { GUIDE } from "@/lib/testGuide";
import { unitsOf, resultShown, unitLabel, toShown, fromShown, type Units } from "@/lib/units";
import { supabase } from "@/lib/supabase";
import { buildReport, INTRO, LEVEL_COLOR } from "@/lib/report";
import { TESTS, ALL_TESTS, rateTest, resultText, progress, RATING_LABEL, type TestDef, type Result, type Rating } from "@/lib/tests";

const RCLS: Record<Rating, string> = { pain: "r-pain", weak: "r-weak", ok: "r-ok", strong: "r-strong" };

export default function Tests() {
  const { a, save, readOnly, href } = usePlayer();
  const d = a.data || {}, b = d.baseline || {};
  const sent = b.status === "submitted" || b.status === "approved";
  /* Results come straight from the player's file, and every change saves only the test that changed.
     (Dec 28 bug: a screen saved its whole, older copy of the results and wiped tests entered on another screen.) */
  const results: Record<string, Result> = b.results || {};
  const skipped: Record<string, boolean> = b.skipped || {};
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
  // Once the player has seen their results (and Sébastien's note), the Today card goes away; results stay in My info.
  const st = b.status, seen = b.resultsSeenAt as string | undefined;
  useEffect(() => {
    if (readOnly || (st !== "submitted" && st !== "approved")) return;
    if (seen && (st !== "approved" || !b.approvedAt || seen >= b.approvedAt)) return;
    save((x) => { x.baseline = { ...x.baseline, resultsSeenAt: new Date().toISOString() }; });
  }, [st, seen, b.approvedAt, readOnly, save]);
  const setVal = (id: string, side: "x" | "R" | "L", v: string) => {
    if (readOnly) return;
    save((x) => {
      const bl = (x.baseline = { status: "in-progress", ...(x.baseline || {}) });
      if (bl.status === "not-started") bl.status = "in-progress";
      bl.results = { ...(bl.results || {}), [id]: { ...(bl.results?.[id] || {}), [side]: v === "" ? "" : +v } };
      if (bl.skipped?.[id]) { bl.skipped = { ...bl.skipped }; delete bl.skipped[id]; }
    });
  };
  const skipWith = (id: string, reason: string) => {
    if (readOnly) return;
    save((x) => {
      const bl = (x.baseline = { status: "in-progress", ...(x.baseline || {}) });
      bl.skipped = { ...(bl.skipped || {}), [id]: true };
      bl.skipReason = { ...(bl.skipReason || {}), [id]: reason };
    });
  };
  const toggleSkip = (id: string) => {
    if (readOnly) return;
    save((x) => {
      const bl = (x.baseline = { ...(x.baseline || {}) });
      const sk = { ...(bl.skipped || {}) };
      if (sk[id]) delete sk[id]; else sk[id] = true;
      bl.skipped = sk;
    });
  };

  const view = { ...d, baseline: { ...b, results, skipped } };
  const { done, total } = progress(view);
  const isDone = (t: TestDef) => { const r = results[t.id]; if (skipped[t.id]) return true; if (!r) return false;
    return t.sides ? r.R !== undefined && r.R !== "" && r.L !== undefined && r.L !== "" : r.x !== undefined && r.x !== ""; };

  async function send() {
    await save((x) => { x.baseline = { ...x.baseline, status: "submitted", submittedAt: new Date().toISOString() }; });
    setConfirm(false);
    window.scrollTo(0, 0);
    // Email the results to the address on file (and the parent's, for juniors). Never blocks the player.
    try {
      const tok = (await supabase?.auth.getSession())?.data.session?.access_token;
      if (!tok) return;
      const r = await fetch("/api/results-email", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` }, body: JSON.stringify({ athleteId: a.id }) });
      const j = await r.json().catch(() => ({}));
      if (j.sent) save((x) => { x.baseline = { ...x.baseline, resultsEmailedAt: new Date().toISOString(), resultsEmailedTo: j.to }; });
    } catch { /* the results are in the app either way */ }
  }

  /* ---------- after sending: results ---------- */
  if (sent) {
    const rep = buildReport(d);
    return (
      <>
        <h1 className="phello">Your Baseline</h1>
        <p className="pmuted" style={{ marginBottom: 16 }}>{b.status === "approved" ? "Reviewed by Sébastien." : "Sent. Sébastien reviews it within 48 hours."}</p>
        {b.status === "approved" && b.coachNote && <div className="pcard"><p className="eyebrow">From Sébastien</p><p className="quote">“{b.coachNote}”</p></div>}
        {b.status !== "approved" && <div className="pcard"><p>{INTRO}</p>
          {b.resultsEmailedAt && <p className="phelp" style={{ marginTop: 6 }}>We also emailed them to {(b.resultsEmailedTo || [a.email]).join(" and ")}.</p>}</div>}
        {rep.cats.length > 0 && (
          <div className="pcard">
            {rep.overall != null && <h3>Overall {rep.overall}/100 <small className="pmuted">· {rep.done} of {rep.total} tests</small></h3>}
            <p className="phelp" style={{ margin: "4px 0 10px" }}>Scores out of 100, compared with players your age and sex. Green 75+ = strength, yellow 50–74 = OK, red under 50 = to improve.</p>
            {rep.cats.map((c) => (
              <div className="catrow" key={c.id}>
                <span>{c.name}</span>
                <span className="catbar"><i style={{ width: `${c.score}%`, background: LEVEL_COLOR[c.level] }} /></span>
                <b style={{ color: LEVEL_COLOR[c.level] }}>{c.score}</b>
              </div>
            ))}
          </div>
        )}
        {rep.strengths.length > 0 && <div className="pcard"><p className="eyebrow" style={{ color: LEVEL_COLOR.strength }}>Your strengths</p>
          {rep.strengths.map((c) => <p key={c.id} style={{ marginTop: 6 }}><b>{c.name} {c.score}</b><br /><span className="phelp">Best: {c.best.join(", ")}. We keep it with about 1 session a week.</span></p>)}</div>}
        {rep.improve.length > 0 && <div className="pcard"><p className="eyebrow" style={{ color: LEVEL_COLOR.weak }}>Areas to improve</p>
          {rep.improve.map((c) => <p key={c.id} style={{ marginTop: 6 }}><b>{c.name} {c.score}</b><br /><span className="phelp">Lowest: {c.lowest.join(", ")}. {c.advice}</span></p>)}</div>}
        {(rep.maintain.length > 0 || rep.sides.length > 0) && <div className="pcard">
          {rep.maintain.length > 0 && <><p className="eyebrow" style={{ color: LEVEL_COLOR.ok }}>Maintaining your level</p>
            <p style={{ marginTop: 6 }}>{rep.maintain.map((c) => `${c.name} ${c.score}`).join(" · ")}. Keep your current training.</p></>}
          {rep.sides.length > 0 && <><p className="eyebrow" style={{ color: LEVEL_COLOR.weak, marginTop: 10 }}>Left / right balance</p>
            <p style={{ marginTop: 6 }}>{rep.sides.join(" · ")}. We add extra single-side work on the weaker side.</p></>}
        </div>}
        {rep.skipped.length > 0 && <p className="phelp" style={{ margin: "0 0 12px" }}>Not done: {rep.skipped.map((x) => `${x.name} (${x.reason.toLowerCase()})`).join(", ")}. Sébastien knows and plans around it.</p>}
        <h3 style={{ margin: "8px 0" }}>All your results</h3>
        {TESTS.map((g) => {
          const rows = g.tests.map((t0) => ({ ...t0, sec: g.sec })).filter((t) => d.baseline?.results?.[t.id] || b.skipped?.[t.id]);
          if (!rows.length) return null;
          return (
            <div className="pcard" key={g.sec}>
              <h3>{g.sec}</h3>
              {rows.map((t) => { if (!d.baseline?.results?.[t.id]) return (
                <div className="prow" key={t.id}><span>⚠ {t.name}</span><span>N/A <i className="rtag r-weak">{String(b.skipReason?.[t.id] || "Not done")}</i></span></div>
              ); const rt = rateTest(t, d); return (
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

  const nIn = (g: (typeof TESTS)[number]) => g.tests.filter((t0) => isDone({ ...t0, sec: g.sec })).length;
  /* Tests neither done nor skipped: listed in the submit pop-up so the player can say why. */
  const missing = ALL_TESTS.filter((t) => !isDone(t));
  const skippedList = ALL_TESTS.filter((t) => skipped[t.id]);
  const submitBox = confirm && (
    <div className="dmwrap" role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) setConfirm(false); }}>
      <div className="dmbox">
        <h2>Submit your results?</h2>
        {missing.length > 0 ? (
          <>
            <p style={{ marginTop: 8 }}><b>{missing.length} test{missing.length > 1 ? "s are" : " is"} missing.</b> Tell Sébastien why, so he plans around it:</p>
            {missing.map((t) => (
              <div key={t.id} className="missrow">
                <span>{t.name}</span>
                <div className="pchips">{["Injured or it hurts", "No equipment", "No court", "Other"].map((r) => <button key={r} type="button" className="pchip" disabled={readOnly} onClick={() => skipWith(t.id, r)}>{r}</button>)}</div>
              </div>
            ))}
            <p className="phelp" style={{ marginTop: 6 }}>Or close this and do them first.</p>
          </>
        ) : skippedList.length ? null : <p style={{ marginTop: 8 }}>All your tests are in. 🎉</p>}
        {skippedList.length > 0 && (
          <div style={{ marginTop: 8 }}>
            <p><b>{skippedList.length} test{skippedList.length > 1 ? "s" : ""} not done:</b></p>
            <ul className="howsteps" style={{ marginTop: 4 }}>{skippedList.map((t) => <li key={t.id}>{t.name}: {String(b.skipReason?.[t.id] || "skipped").toLowerCase()}</li>)}</ul>
            <p style={{ marginTop: 6 }}>Submit anyway? We&apos;ll let Sébastien know{skippedList.some((t) => /injur|hurt/i.test(String(b.skipReason?.[t.id] || ""))) ? " you couldn't do it because of an injury" : " why it's missing"}, and he&apos;ll plan around it.</p>
          </div>
        )}
        <div className="pcard" style={{ marginTop: 12 }}>
          <p className="eyebrow">What happens next</p>
          <p>Sébastien reviews your results and builds your program. You&apos;ll have it within 48 hours, often sooner, and we&apos;ll let you know as soon as it&apos;s ready.</p>
        </div>
        <div className="pnav" style={{ marginTop: 12 }}>
          <button className="btn btn-ghostd" onClick={() => setConfirm(false)}>Not yet</button>
          <button className="btn btn-ball" onClick={send} disabled={readOnly}>{missing.length || skippedList.length ? "Submit anyway" : "Submit my results"}</button>
        </div>
      </div>
    </div>
  );

  if (mode === "home") {
    return (
      <>
        <h1 className="phello">{left.length === TESTS.length ? "Let's test you" : left.length ? "Keep going" : "All done"}</h1>
        <p className="pmuted" style={{ marginBottom: 14 }}>{left.length ? "5 groups of tests, over a couple of days (or more if needed)." : "Send them to Sébastien and he builds your program."}</p>
        {left.length > 0 && <div className="pcard cardionote"><b>⚠ The 2 cardio tests are hard.</b> Do them on 2 different days so you can give 100% on each.</div>}
        <div className="pcard secstat">
          {TESTS.map((g) => {
            const dn = secDone(g.sec), today = new Date().toLocaleDateString("en-CA");
            const cardioToday = g.sec === "Cardio" && !dn && g.tests.some((t0) => b.doneOn?.[t0.id] === today);
            const can = !cardioToday && !readOnly; // done ones can be picked too, to redo
            return (
              <button key={g.sec} type="button" className={`secrow ${dn ? "done" : nIn(g) ? "partial" : ""}`} aria-pressed={chosen === g.sec} disabled={!can}
                onClick={() => setChosen(chosen === g.sec ? null : g.sec)}>
                <span>{dn ? "✓ " : ""}{g.sec}</span>
                <small>{chosen === g.sec ? (dn ? "Selected · see or redo" : "Selected") : dn ? "Done" : cardioToday ? "Next one tomorrow" : nIn(g) ? `${nIn(g)} of ${g.tests.length} done` : `About ${MIN[g.sec]} min`}</small>
              </button>
            );
          })}
        </div>
        {readOnly && <p className="pwarn">Read-only: you&apos;re viewing a real player&apos;s app.</p>}
        {chosen ? <>
            <Link className="btn btn-ball bigbtn" href={withQ("/me/tests/step", `sec=${encodeURIComponent(chosen)}`)}>{secDone(chosen) ? "See or redo this test" : "Start the test"}</Link>
            <p style={{ textAlign: "center", marginTop: 8 }}><Link className="plink" href={withQ("/me/tests/camera", `sec=${encodeURIComponent(chosen)}`)}>Or try auto-measure with your camera (beta)</Link></p>
          </>
          : left.length > 0 && <button className="btn btn-ball bigbtn" disabled>Tap a test above</button>}
        {(left.length === 0 || done >= 5) && (
          <div className={`pcard submitcard ${left.length === 0 ? "ready" : ""}`}>
            <p><b>{left.length === 0 ? "All your tests are in!" : `${done} of ${total} tests done.`}</b> {left.length === 0 ? "Send them to Sébastien and he builds your program." : "Can't do the rest? You can submit now and tell Sébastien why."}</p>
            <button className={`btn ${left.length === 0 ? "btn-ball" : "btn-ghostd"} bigbtn`} disabled={readOnly} onClick={() => setConfirm(true)}>Submit my test results</button>
          </div>
        )}
        <p style={{ textAlign: "center", marginTop: 16 }}>
          <button type="button" className="plink" onClick={() => { setMode("hand"); setHandSec(null); window.scrollTo(0, 0); }}>Enter or edit results by hand</button>
        </p>
        {submitBox}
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
        <p>{done === total ? "All done. Great work!" : `${total - done} still to do. You can submit now and tell Sébastien why the others are missing.`}</p>
        <button className="btn btn-ball" style={{ marginTop: 10 }} disabled={done < 5 || readOnly} onClick={() => setConfirm(true)}>Submit my test results</button>
        {done < 5 && <p className="phelp" style={{ marginTop: 6 }}>Do at least 5 tests to submit.</p>}
      </div>
      {submitBox}
    </>
  );
}
