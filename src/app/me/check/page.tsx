"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { usePlayer, can, ZONES, MOODS, dowOf } from "@/components/playerContext";
import { today } from "@/lib/athlete";
import { addDays, planChanges, useCatalog } from "@/lib/program";
import { ANSWERS, addInjury, answerInjury, injuriesOf, type Answer } from "@/lib/injuries";

type Check = { sleepQ?: number; fatigue?: number; mood?: number; sore?: number; soreAreas?: string[]; pain?: boolean;
  painAreas?: string[]; painLv?: number; painFlags?: string[]; ill?: boolean; fever?: boolean; note?: string; at?: string };

/* Gradient slider with no numbers: Sébastien's rule, numbers and words influence the answer. */
function Slide({ value, onChange, lo, hi, label }: { value?: number; onChange: (v: number) => void; lo: string; hi: string; label: string }) {
  return (
    <div className="gslide">
      <input type="range" min={0} max={100} value={value ?? 50} aria-label={`${label}: ${lo} to ${hi}`}
        onChange={(e) => onChange(+e.target.value)} onClick={(e) => onChange(+(e.target as HTMLInputElement).value)} />
      <div className="gends"><span>{lo}</span><span>{hi}</span></div>
    </div>
  );
}

export default function MorningCheck() {
  const { a, save, readOnly, href } = usePlayer();
  const router = useRouter();
  // After saving, back to Today (Phil, Jan 1). If something changed, the pop-up shows first and "Got it" goes back.
  const home = () => router.push(href("/me"));
  const t = today();
  const C = (a.data?.checkins || {}) as Record<string, Check>;
  const saved = C[t];
  const [f, setF] = useState<Check>(saved || {});
  const [done, setDone] = useState(!!saved);
  const [pop, setPop] = useState<{ title: string; lines: string[] } | null>(null);
  // Open injuries get one tap a day: gone, better, same or worse.
  const inj = injuriesOf(a.data || {}), ask = inj.filter((x) => x.stage !== "fine" && x.start !== t);
  const [ans, setAns] = useState<Record<string, Answer>>(() => Object.fromEntries(ask.filter((x) => x.answers?.[t]).map((x) => [x.id, x.answers![t]])));
  const ready = useCatalog();
  const set = (p: Partial<Check>) => { setF({ ...f, ...p }); setDone(false); };
  const tog = (k: "soreAreas" | "painAreas" | "painFlags", v: string) => { const L = f[k] || []; set({ [k]: L.includes(v) ? L.filter((x) => x !== v) : [...L, v] }); };

  if (!can(a, "checkin")) {
    return (
      <>
        <h1 className="phello">Morning check</h1>
        <div className="pcard"><p>The daily check that adapts every session to how you feel is part of <b>Tour</b>.</p>
          <p className="phelp" style={{ marginTop: 8 }}>Sleep, energy, mood, soreness and pain in 30 seconds.</p></div>
      </>
    );
  }

  // Untouched sliders: sleep and energy = middle spot, soreness = none (Phil, Dec 31): only mood and the yes/no questions must be answered.
  const missing = f.mood == null || f.pain == null || f.ill == null || ask.some((x) => !ans[x.id]);
  async function submit() {
    const g = { ...f, sleepQ: f.sleepQ ?? 50, fatigue: f.fatigue ?? 50, sore: f.sore ?? 0 };
    setF(g);
    // Injuries: today's answers, then any new pain becomes an injury that we follow day by day.
    const injLines: string[] = [];
    let list = inj.map((x) => { if (!ans[x.id] || x.stage === "fine" || x.start === t) return x; const r = answerInjury(x, ans[x.id], t); injLines.push(...r.lines); return r.next; });
    if (g.pain) for (const area of g.painAreas || []) list = addInjury(list, area, "check", { lv: g.painLv, flags: g.painFlags }, t);
    const before = a, after = { ...a, data: { ...a.data, injuries: list, checkins: { ...C, [t]: { ...g } } } };
    await save((x) => { x.injuries = list; x.checkins = { ...x.checkins, [t]: { ...g, at: new Date().toISOString() } }; }, { quiet: true });
    setDone(true);
    // One pop-up: what changed in the session (any answer: sleep, energy, pain, sick…), plus what soreness means for the area.
    let ch: { title: string; lines: string[] } | null = null;
    try { ch = ready ? planChanges(before, after) : null; } catch { ch = null; }
    const so = !g.pain && !g.ill ? soreImpact(g) : null;
    const warn = g.ill ? "Rest today: recovery only. Sébastien has been told." : g.pain ? ((g.painFlags || []).length || (g.painLv ?? 0) >= 40 ? "Please see a doctor or physio soon. We keep load off that area, and Sébastien gets back to you within 12 hours." : "Noted. We keep load off that area. Sébastien gets back to you within 12 hours.") : null;
    if (ch || so || injLines.length || warn) setPop({ title: ch?.title || so?.title || "Thanks for the update", lines: [...(warn ? [warn] : []), ...injLines, ...(ch?.lines || []), ...(so?.lines || []).filter((l) => !(ch && /^No change/.test(l)))] });
    else home();
  }
  /* What today's soreness changes (Phil, Dec 31). Words only, no numbers: Sébastien wants sliders without numbers. */
  function soreImpact(g: Check): { title: string; lines: string[] } | null {
    const v = g.sore ?? 0; if (v < 15) return null;
    const areas = (g.soreAreas || []).map((z) => z.toLowerCase()), where = areas.length ? areas.join(", ").replace(/, ([^,]*)$/, " and $1") : "";
    if (v < 55) return { title: "Light soreness", lines: ["No change: today's session stays as planned.", "A good warm-up helps it ease."] };
    const very = v >= 80, lines: string[] = [];
    if (where) {
      lines.push(`Your ${where} ${areas.length > 1 || /s$/.test(where) ? "are" : "is"} left alone today.`);
      const S = (a.data?.sessions || {}) as Record<string, { done?: boolean }>;
      if ([1, 2].some((n) => S[addDays(t, -n)]?.done)) lines.push(`Next time, ${where} work is ${very ? "about 50%" : "30 to 40%"} lighter, then we build back up.`);
    } else lines.push("Tap where you're sore and save again, so we can leave that area alone.");
    return { title: very ? "Very sore: what changes" : "Quite sore: what changes", lines };
  }
  const yn = (k: "pain" | "ill" | "fever", v: boolean | undefined) => (
    <div className="pchips">
      <button type="button" className="pchip" aria-pressed={v === true} onClick={() => set({ [k]: true })}>Yes</button>
      <button type="button" className="pchip" aria-pressed={v === false} onClick={() => set({ [k]: false })}>No</button>
    </div>
  );
  const last = Object.keys(C).sort().reverse().filter((k) => k !== t).slice(0, 6);

  return (
    <>
      <h1 className="phello">Morning check</h1>
      <p className="pmuted" style={{ marginBottom: 14 }}>{dowOf(t)} {t} · slide to where you are, there&apos;s no right answer.</p>
      <div className="pcard pform">
        <div><span className="plabel">How did you sleep?</span><Slide label="Sleep" value={f.sleepQ == null ? undefined : 100 - f.sleepQ} onChange={(v) => set({ sleepQ: 100 - v })} lo="Very well" hi="Very badly" /></div>
        <div><span className="plabel">Energy</span><Slide label="Energy" value={f.fatigue} onChange={(v) => set({ fatigue: v })} lo="Full of energy" hi="Empty" /></div>
        <div><span className="plabel">Mood</span><div className="pchips moods">{MOODS.map(([e, l], i) => (
          <button key={l} type="button" className="pchip mood" aria-pressed={f.mood === i} aria-label={l} onClick={() => set({ mood: i })}>{e}</button>))}</div></div>
        <div><span className="plabel">Muscle soreness</span><Slide label="Soreness" value={f.sore ?? 0} onChange={(v) => set({ sore: v })} lo="None" hi="Very sore" /></div>
        {f.sore != null && f.sore >= 15 && (
          <div><span className="plabel">Where are you sore?</span><div className="pchips">{ZONES.map((z) => (
            <button key={z} type="button" className="pchip" aria-pressed={(f.soreAreas || []).includes(z)} onClick={() => tog("soreAreas", z)}>{z}</button>))}</div></div>
        )}
        {ask.map((x) => (
          <div key={x.id}><span className="plabel">{x.area}{x.stage === "recovering" ? " (recovering)" : ""}: how is it today?</span>
            <div className="pchips">{ANSWERS.map(([k, l]) => <button key={k} type="button" className="pchip" aria-pressed={ans[x.id] === k} onClick={() => { setAns({ ...ans, [x.id]: k }); setDone(false); }}>{l}</button>)}</div></div>
        ))}
        <div>
          <span className="plabel">{ask.length ? "Any new pain (not soreness)?" : "Any pain (not soreness)?"}</span>{yn("pain", f.pain)}
          <details className="pvs"><summary>Soreness or pain? How to tell</summary>
            <p><b>Soreness (normal):</b> a dull, spread-out ache in the muscles you worked, often both sides, peaks 24 to 48 h after, eases once warmed up.</p>
            <p><b>Pain (tell us):</b> sharp or in one precise spot, often a joint or tendon, gets worse with movement, swelling, night pain, or still there after 3 days.</p>
          </details>
        </div>
        {f.pain && (
          <>
            <div><span className="plabel">Where is the pain?</span><div className="pchips">{ZONES.map((z) => (
              <button key={z} type="button" className="pchip" aria-pressed={(f.painAreas || []).includes(z)} onClick={() => tog("painAreas", z)}>{z}</button>))}</div></div>
            <div><span className="plabel">How bad is it?</span><Slide label="Pain level" value={f.painLv} onChange={(v) => set({ painLv: v })} lo="Barely there" hi="Very bad" /></div>
            <div><span className="plabel">Any of these? <span className="phelp">Optional</span></span><div className="pchips">{["Getting worse", "Wakes me at night", "Swelling"].map((v) => (
              <button key={v} type="button" className="pchip" aria-pressed={(f.painFlags || []).includes(v)} onClick={() => tog("painFlags", v)}>{v}</button>))}</div></div>
          </>
        )}
        <div><span className="plabel">Sick today?</span>{yn("ill", f.ill)}</div>
        {f.ill && <div><span className="plabel">Fever? <span className="phelp">38 °C / 100.4 °F or more</span></span>{yn("fever", f.fever)}</div>}
        <label>Anything Sébastien should know? <span className="phelp">Optional</span>
          <input className="pin" value={f.note || ""} onChange={(e) => set({ note: e.target.value })} /></label>
        <button type="button" className="btn btn-ball" disabled={missing || readOnly} onClick={submit}>{saved ? "Update" : "Save"}</button>
        {missing && !done && <p className="phelp">Answer mood, pain{ask.length ? ", your injury" : ""} and sick to save.</p>}
        {done && (
          <div className={f.pain || f.ill ? "pwarn" : "pok"}>
            {f.ill ? "Rest today: recovery only. Sébastien has been told." : f.pain
              ? ((f.painFlags || []).length || (f.painLv ?? 0) >= 40 ? "Please see a doctor or physio soon. We keep load off that area, and Sébastien gets back to you within 12 hours." : "Noted. We keep load off that area. Sébastien gets back to you within 12 hours.")
              : (f.sore ?? 0) >= 70 ? "Very sore: we leave those areas alone today." : "All set. Today's session is ready."}
          </div>
        )}
      </div>
      {pop && (
        <div className="dmwrap" role="dialog" aria-modal="true" onClick={() => { setPop(null); home(); }}>
          <div className="dmbox" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: 8 }}>{pop.title}</h3>
            <ul style={{ margin: "0 0 14px 18px", display: "grid", gap: 6 }}>{pop.lines.map((l) => <li key={l}>{l}</li>)}</ul>
            <button type="button" className="btn btn-ball" style={{ width: "100%" }} onClick={() => { setPop(null); home(); }}>Got it</button>
          </div>
        </div>
      )}
      {last.length > 0 && (
        <div className="pcard">
          <h3>Last days</h3>
          {last.map((k) => { const c = C[k]; return (
            <div className="prow" key={k}><span>{dowOf(k)} {k.slice(5)}</span>
              <span>{c.mood != null ? MOODS[c.mood][0] : ""} {c.pain ? <i className="rtag r-pain">pain</i> : c.ill ? <i className="rtag r-pain">sick</i> : (c.sore ?? 0) >= 50 ? <i className="rtag r-weak">sore</i> : <i className="rtag r-strong">good</i>}</span></div>
          ); })}
        </div>
      )}
    </>
  );
}
