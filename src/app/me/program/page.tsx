"use client";
/* My program: the 7 days ahead, today's session with a photo or video for every exercise, ticks, "session done",
   effort rating 15–30 min later, and "I don't like this one" (the engine then picks another that works the same thing). */
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { usePlayer, EQUIPMENT, normGear } from "@/components/playerContext";
import { loadFor } from "@/lib/loads";
import ProgramCalendar from "@/components/ProgramCalendar";
import InjuryAsk from "@/components/InjuryAsk";
import { dailyCore, routineFor, routineMode } from "@/lib/routine";
import { computeStats } from "@/lib/streak";
import { addInjury, breakUntil, injuriesOf, zoneOf } from "@/lib/injuries";
import { addDays, dow, engineView, sessionOn, programStart, plannedCode, exById, hasProgram, mediaUrl, programReady, sessionFor, customSessionFor, today, useCatalog, type DayGear, type Item, type SessionLog } from "@/lib/program";

export default function Program() {
  const { a, save, href, readOnly } = usePlayer();
  const ready = useCatalog();
  const t = today();
  const days = useMemo(() => [...Array(6)].map((_, k) => addDays(t, k)), [t]);
  const [sel, setSel] = useState(t);
  const [open, setOpen] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [gearOpen, setGearOpen] = useState(false);
  const [cal, setCal] = useState<string | null>(null);
  const [hurt, setHurt] = useState<string | null>(null);
  const [cele, setCele] = useState<{ streak: number; line: string } | null>(null);
  const [draft, setDraft] = useState<string[]>([]);
  const sp = useSearchParams();
  const [tab, setTab] = useState<"main" | "rehab">(sp.get("tab") === "rehab" ? "rehab" : "main");
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(i); }, []);

  const custom = a.data?.customProgram as { title: string; note?: string; rules?: string[] } | undefined;
  const mainOn = hasProgram(a) && programReady(a);
  const rehab = !!custom && (tab === "rehab" || !mainOn);
  const baseKey = rehab ? "rehabLogs" : "sessions";
  const v = useMemo(() => (ready ? engineView(a) : null), [a, ready]);
  const sessions = useMemo(() => (v ? Object.fromEntries(days.map((d) => [d, rehab ? customSessionFor(v, d) : sessionFor(v, d)])) : {}), [v, days, rehab]);
  const baseLogs = (a.data?.[baseKey] || {}) as Record<string, SessionLog>;
  if (!hasProgram(a) && !custom) return (
    <div className="pcard"><h2>Your program</h2><p style={{ margin: "8px 0 12px" }}>Rally, Match Play and Tour give you weekly sessions built by Sébastien from your tests, courts and calendar.</p>
      <Link className="btn btn-ball" href={href("/me/plan")}>Choose a program</Link></div>
  );
  if (!programReady(a) && !custom) {
    const st = a.data?.baseline?.status;
    return <div className="pcard"><h2>{st === "submitted" ? "Sébastien is building your program" : "Your program starts after your tests"}</h2>
      <p style={{ margin: "8px 0 12px" }}>{st === "submitted" ? "Your first week arrives within 48 hours of sending your tests, often sooner." : "Do your Baseline tests and send them: Sébastien builds your first week from them within 48 hours."}</p>
      {st !== "submitted" && <Link className="btn btn-ball" href={href("/me/tests")}>Go to my tests</Link>}</div>;
  }
  if (!ready || !v) return <p className="pmuted">Loading your program…</p>;

  const baseLog = baseLogs[sel] || {};
  const s0 = sel in sessions ? sessions[sel] : sel < t && !baseLog.done && !baseLog.doneEx?.length && !rehab ? null : sessionOn(v, sel, rehab);
  const missedDay = sel < t && !baseLog.done && !baseLog.doneEx?.length;
  // No workout that day: the daily mobility and core routine (35+, young competitive), logged apart so the program order doesn't move.
  const rt = !rehab && !s0 && !(missedDay && plannedCode(v, sel, rehab) && sel >= programStart(a, rehab)) ? routineFor(v, sel) : null;
  const s = s0 || rt;
  const core = !rehab && s0 ? dailyCore(v, sel, s0) : [];
  const logKey = rt ? "routines" : baseKey;
  const logs = rt ? ((a.data?.routines || {}) as Record<string, SessionLog>) : baseLogs;
  const log = logs[sel] || {};
  const doneEx = new Set(log.doneEx || []);
  const upd = (fn: (l: SessionLog) => void) => { if (!readOnly) save((x) => { const S = { ...(x[logKey] || {}) }; const l = { ...(S[sel] || {}) }; fn(l); S[sel] = l; x[logKey] = S; }, { quiet: true }); };
  // The player always presses "Mark session done" themselves (Phil, Dec 31: it feels good). If they forget, a session with most
  // exercises ticked is counted the next day (forgottenSessions).
  const tick = (id: string) => upd((l) => { const L = new Set(l.doneEx || []); if (L.has(id)) L.delete(id); else L.add(id); l.doneEx = [...L]; });
  const allTicked = !!s && !s.rest && [...s.warm, ...s.main, ...core, ...s.cool].every((x) => doneEx.has(x.id));
  // Marking done: confetti and the streak (Phil, Dec 31: make it fun).
  const celebrate = () => {
    if (log.done) return;
    const after = { ...a, data: { ...a.data, [logKey]: { ...logs, [sel]: { ...log, done: true } } } };
    let streak = 0; try { streak = computeStats(after).streak; } catch { /* ignore */ }
    const L = ["Bravo! 👏", "Great work today 💪", "That's how you get better 🎾", "Another one in the bag! 🙌", "Proud of you! 🔥"];
    setCele({ streak, line: L[Math.floor(Math.random() * L.length)] });
  };
  const finish = () => { if (sel === t) celebrate(); doFinish(); };
  const doFinish = () => upd((l) => { if (l.done) { l.done = false; delete l.doneAt; return; } l.done = true; l.doneAt = new Date().toISOString(); l.type = s!.name; l.code = s!.code; l.seq = s!.seq; });
  // "This hurts": just this exercise (out for 2 weeks) or the whole area (tracked as an injury, asked about each day).
  const hurtEx = (id: string) => { if (!readOnly) save((x) => { x.exBreaks = { ...(x.exBreaks || {}), [id]: breakUntil() }; }); setHurt(null); setOpen(null); };
  const hurtZone = (z: string) => { if (!readOnly) save((x) => { x.injuries = addInjury(injuriesOf(x), z, "exercise", { lv: 50 }); }); setHurt(null); setOpen(null); };
  const dislike = (id: string) => { if (!readOnly && confirm("Swap this exercise for another one that works the same thing? We won't give you this one again.")) save((x) => { x.dislikedEx = [...new Set([...(x.dislikedEx || []), id])]; }); setOpen(null); };
  // Equipment today: start from today's change if any, else the usual set-up (everything if full gym).
  const ob = a.data?.onboarding || {}, usualGym = a.data?.profile?.setup === "Full gym access";
  const usual: string[] = usualGym ? EQUIPMENT : normGear([...(ob.equipment || []), "Stick or broom", "Tennis court"]);
  const gear = (a.data?.dayGear || {})[sel] as DayGear | undefined;
  const usedToday = new Set(s ? [...s.warm, ...s.main, ...s.cool].map((x) => exById(x.id).eq) : []);
  const openGear = () => { setDraft(gear?.gym ? EQUIPMENT : gear?.have ? [...normGear(gear.have), ...(gear.missing?.includes("Tennis court") ? [] : ["Tennis court"])] : usual); setGearOpen(true); };
  const setGear = (g: DayGear | null, label?: string) => {
    if (readOnly) return;
    save((x) => { const G = { ...(x.dayGear || {}) }; if (g) G[sel] = g; else delete G[sel]; x.dayGear = G;
      const S2 = { ...(x.sessions || {}) }; if (S2[sel] && !S2[sel].done) { S2[sel] = { ...S2[sel], doneEx: [] }; x.sessions = S2; } });
    setGearOpen(false); setOpen(null); if (label) window.scrollTo(0, 0);
  };
  const applyDraft = () => setGear({ have: draft.filter((x) => x !== "Tennis court"), missing: EQUIPMENT.filter((x) => !draft.includes(x)) }, "x");
  const mins = log.doneAt ? (now - new Date(log.doneAt).getTime()) / 6e4 : 0;

  const row = (x: Item) => {
    const e = exById(x.id), k = x.id + sel, on = doneEx.has(x.id), ld = x.load ? { text: x.load, cue: "Last 2 reps should feel like work but never painful." } : loadFor(e, x, v, s?.lv || 0);
    return (
      <div key={k} className={`exrow2 ${on ? "done" : ""}`}>
        <div className="exline">
          <button type="button" className="tick2" aria-pressed={on} aria-label={`Mark ${x.title || e.n} done`} disabled={sel !== t} onClick={() => tick(x.id)}>{on ? "✓" : ""}</button>
          <button type="button" className="exmain2" onClick={() => setOpen(open === k ? null : k)}>
            <b>{x.title || e.n}</b><span>{x.sets} × {x.dose}{x.perSide ? " each side" : ""}{x.rest ? ` · rest ${x.rest} s` : ""}</span>
            {ld && <span className="grab">🏋 {ld.text}</span>}
          </button>
        </div>
        {open === k && (
          <div className="exdetail2">
            {e.m === "v" ? <video src={mediaUrl(e)} controls loop muted playsInline autoPlay preload="metadata" /> : e.m === "p" ? <img src={mediaUrl(e)} alt={x.title || e.n} loading="lazy" /> : null}
            {x.yt && <>
              <iframe src={`https://www.youtube-nocookie.com/embed/${x.yt}?rel=0&playsinline=1`} title={`Video: ${x.title || e.n}`} allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
              <a className="plink" href={`https://www.youtube.com/watch?v=${x.yt}`} target="_blank" rel="noreferrer">Open the video on YouTube</a>
            </>}
            <ul>{(x.ownCues ? [] : [e.c1, e.c2]).filter(Boolean).map((c) => <li key={c}>{c}</li>)}{x.extra.map((c) => <li key={c}>{x.ownCues ? c : <b>{c}</b>}</li>)}</ul>
            {ld && <p className="grabbox"><b>Grab: {ld.text}.</b> {ld.cue}</p>}
            {e.err && <p className="phelp">Avoid: {e.err}</p>}
            {/* TEST ONLY (Phil, Dec 28): remove the "Target: RPE…" line and the equipment · area · quality line below before the final app. */}
            {e.tgt && <p className="phelp">Target: {e.tgt}{e.tempo ? ` · tempo ${e.tempo}` : ""}</p>}
            {(e.easy || e.hard) && <p className="phelp">{e.easy ? `Easier: ${e.easy}` : ""}{e.easy && e.hard ? " · " : ""}{e.hard ? `Harder: ${e.hard}` : ""}</p>}
            <p className="phelp">{[e.eq, e.area, e.q1].filter(Boolean).join(" · ")}</p>
            {!readOnly && !rehab && <p className="exacts"><button type="button" className="plink" onClick={() => dislike(e.id)}>I don&apos;t like this one</button><button type="button" className="plink" onClick={() => setHurt(hurt === k ? null : k)}>This hurts</button></p>}
            {hurt === k && (
              <div className="hurtbox">
                <b>What hurts?</b>
                <div className="pchips">
                  <button type="button" className="pchip" onClick={() => hurtEx(e.id)}>Just this exercise</button>
                  {zoneOf(e.area) && <button type="button" className="pchip" onClick={() => hurtZone(zoneOf(e.area)!)}>My {zoneOf(e.area)!.toLowerCase()}</button>}
                </div>
                <p className="phelp">Sharp pain, swelling or a joint giving way: stop and see a doctor or physio.</p>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };
  const block = (title: string, list: Item[]) => list.length ? <><h4 className="exh2">{title}</h4>{list.map(row)}</> : null;

  return (
    <>
      <h1 className="phello">{rehab ? custom!.title : "My program"}</h1>
      {custom && mainOn && (
        <div className="progtabs" role="tablist">
          <button role="tab" aria-selected={!rehab} onClick={() => { setTab("main"); setOpen(null); }}>Workout</button>
          <button role="tab" aria-selected={rehab} onClick={() => { setTab("rehab"); setOpen(null); }}>{custom.title}</button>
        </div>
      )}
      {rehab && (
        <details className="pcard rules">
          <summary><b>How to use this program</b> (read once)</summary>
          {custom.note && <p style={{ marginTop: 8 }}>{custom.note}</p>}
          <ul>{(custom.rules || []).map((r) => <li key={r}>{r}</li>)}</ul>
        </details>
      )}
      {cal && (
        <div className="dmwrap" role="dialog" aria-modal="true" aria-label="Calendar" onClick={() => setCal(null)}>
          <div className="dmbox calpop" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="calclose" aria-label="Close" onClick={() => setCal(null)}>✕</button>
            <ProgramCalendar key={cal} v={v} logs={baseLogs} rehab={rehab} start={programStart(a, rehab)} sel={sel} anchor={cal} onPick={(d) => { setSel(d); setOpen(null); setCal(null); window.scrollTo(0, 0); }} />
          </div>
        </div>
      )}
      {cele && (
        <div className="celebrate" role="dialog" aria-modal="true" onClick={() => setCele(null)}>
          {[...Array(28)].map((_, i) => <span key={i} className="confetti" style={{ left: `${(i * 37) % 100}%`, animationDuration: `${1.6 + (i % 5) * 0.35}s`, animationDelay: `${(i % 7) * 0.08}s` }}>{["🎉", "🎾", "⭐", "💪", "🔥", "✨"][i % 6]}</span>)}
          <div className="celebox" onClick={(e) => e.stopPropagation()}>
            <div className="big">✅</div>
            <h2>Session done!</h2>
            <p style={{ margin: 0 }}>{cele.line}</p>
            {cele.streak > 0 && <p className="streakline">🔥 {cele.streak} day{cele.streak === 1 ? "" : "s"} in a row</p>}
            <button type="button" className="btn btn-ball" style={{ width: "100%", marginTop: 14 }} onClick={() => setCele(null)}>Let&apos;s go!</button>
          </div>
        </div>
      )}
      <div className="stripwrap">
      <button type="button" className="striparrow" aria-label="Past sessions: open the calendar" onClick={() => setCal(sel < t ? sel : t)}>‹</button>
      <div className="daystrip2">
        {days.map((d) => { const x = sessions[d]; return (
          <button key={d} type="button" aria-current={d === sel} onClick={() => { setSel(d); setOpen(null); }}>
            <span>{dow(d)}</span><b>{+d.slice(8)}</b><i className={x && !x.rest ? `t${x.code}` : ""}>{x ? (x.rest ? "Rest" : x.name.split(" ")[0]) : !rehab && routineMode(v) ? "Core" : "Off"}</i>{(baseLogs[d]?.done || (!x && a.data?.routines?.[d]?.done)) && <em className="donebadge" aria-label="done">✓</em>}
          </button>); })}
      </div>
      <button type="button" className="striparrow" aria-label="Later sessions: open the calendar" onClick={() => setCal(sel > days[5] ? sel : addDays(t, 6))}>›</button>
      </div>
      {!days.includes(sel) && <p style={{ margin: "0 0 8px" }}><button type="button" className="plink" onClick={() => { setSel(t); setOpen(null); }}>← Back to today&apos;s session</button></p>}
      {!days.includes(sel) && sel < t && (
        <p className="phelp" style={{ margin: "0 0 8px" }}>{dow(sel)} {+sel.slice(8)}/{+sel.slice(5, 7)}: {log.done ? `done ✓${log.auto ? " (counted for you: most exercises were ticked)" : ""}${log.rpe != null ? ` · effort ${Math.round(log.rpe / 10)}/10` : ""}` : log.doneEx?.length ? `${log.doneEx.length} exercises ticked, not finished` : "nothing logged this day"}</p>
      )}
      {sel === t && !rehab && <InjuryAsk />}
      {s ? (
        <div className="pcard">
          <h2 style={{ marginBottom: 4 }}>{s.name} {!s.rest && <small className="pmuted">· about {s.min} min</small>}</h2>
          {!s.rest && (() => { const ids = [...s.warm, ...s.main, ...core, ...s.cool].map((x) => x.id), n = ids.filter((x) => doneEx.has(x)).length; return ids.length ? (
            <><div className="sessprog" aria-hidden="true"><span style={{ width: `${log.done ? 100 : Math.round((n / ids.length) * 100)}%` }} /></div>
            <p className="sessprogtxt">{log.done ? "Session done ✓" : `${n} of ${ids.length} exercises done${n && n < ids.length ? ". Keep going! 💪" : ""}`}</p></>) : null; })()}
          {s.notes.map((n) => <p key={n} className="pnote">{n}</p>)}
          {block(rt ? "Mobility" : "Warm-up", s.warm)}
          {s.extraBlock && <><h4 className="exh2">{s.extraBlock.name}</h4><div className="rxbox2"><b>{s.extraBlock.rx}</b><p>{s.extraBlock.cue}</p></div></>}
          {block(rt ? "Core" : "Main work", s.main)}
          {s.intervals && <><h4 className="exh2">Conditioning</h4><div className="rxbox2"><b>{s.intervals.name}: {s.intervals.rx}</b><p>{s.intervals.cue}</p><p className="phelp">{s.intervals.where}</p></div></>}
          {block("Daily core", core)}
          {block(rt ? "Stretching" : "Cool-down", s.cool)}
          {!s.rest && sel >= t && !log.done && !rehab && (
            <div style={{ marginTop: 16 }}>
              <button className="btn btn-ghostd bigbtn" disabled={readOnly} onClick={() => (gearOpen ? setGearOpen(false) : openGear())}>🏋 {gear ? "Equipment changed · edit" : "Other equipment today?"}</button>
              {gear && !gearOpen && <p style={{ textAlign: "center", marginTop: 6 }}><button className="plink" disabled={readOnly} onClick={() => setGear(null)}>Back to my usual equipment</button></p>}
              {gearOpen && (
                <div className="pcard gearbox">
                  <p><b>What do you have {sel === t ? "today" : `on ${dow(sel)}`}?</b> Untick what&apos;s missing, tick what&apos;s extra. Only this session changes.</p>
                  <div className="planact" style={{ margin: "10px 0" }}>
                    <button className="btn btn-ball btn-sm" onClick={() => setGear({ gym: true }, "x")}>Full gym</button>
                    <button className="btn btn-ghostd btn-sm" onClick={() => setDraft([])}>Bodyweight only</button>
                    <button className="btn btn-ghostd btn-sm" onClick={() => setDraft(usual)}>My usual</button>
                  </div>
                  <div className="pchips">{EQUIPMENT.map((e) => (
                    <button key={e} type="button" className="pchip" aria-pressed={draft.includes(e)} onClick={() => setDraft(draft.includes(e) ? draft.filter((x) => x !== e) : [...draft, e])}>
                      {draft.includes(e) ? "✓ " : ""}{e}{usedToday.has(e) ? " •" : ""}
                    </button>))}</div>
                  <p className="phelp" style={{ marginTop: 6 }}>• = used in this session.</p>
                  <div className="pnav" style={{ marginTop: 10 }}>
                    <button className="btn btn-ghostd" onClick={() => setGearOpen(false)}>Cancel</button>
                    <button className="btn btn-ball" onClick={applyDraft}>Update my session</button>
                  </div>
                </div>
              )}
            </div>
          )}
          {!s.rest && (sel === t ? (
            <div style={{ marginTop: 10 }}>
              {allTicked && !log.done && <p className="phelp" style={{ textAlign: "center", marginBottom: 6 }}>Every exercise ticked. Bravo! 🎉</p>}
              <button className={`btn ${log.done ? "btn-ghostd" : "btn-ball"} bigbtn ${allTicked && !log.done ? "pulse" : ""}`} disabled={readOnly} onClick={finish}>{log.done ? "Session done ✓ (tap to undo)" : "Mark session done"}</button>
              {log.done && log.rpe == null && !rehab && !rt && <p className="phelp" style={{ marginTop: 8 }}>{mins < 10 ? `Rate how hard it was in about ${Math.max(1, Math.min(15, Math.ceil(15 - mins)))} min, once you've cooled down (on your Today page).` : "Rate how hard it was on your Today page."}</p>}
              {log.done && log.rpe != null && !rehab && !rt && <p className="phelp" style={{ marginTop: 8 }}>Rated ✓. Tomorrow&apos;s morning check tells us how your body absorbed it.</p>}
            </div>
          ) : sel > t ? <p className="phelp" style={{ marginTop: 12 }}>Preview: this session can still change with your morning checks, soreness and effort ratings.</p> : null)}
        </div>
      ) : missedDay && !!plannedCode(v, sel, rehab) && sel >= programStart(a, rehab) ? <div className="pcard"><h3>Missed session</h3><p className="phelp">Nothing was ticked on {dow(sel)}. No worries: your program simply picks up with the next session.</p></div>
      : <div className="pcard"><h3>No fitness on {dow(sel)}</h3><p className="phelp">Rest from fitness, or tennis only. Change your days in My info → Edit my set-up.</p></div>}
    </>
  );
}
