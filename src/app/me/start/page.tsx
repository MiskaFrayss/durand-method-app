"use client";
import { injuriesOf, syncSetup } from "@/lib/injuries";
import { buildWeek, competitive, recommended, recommendedWeek, type Week } from "@/lib/schedule";
import { rampLevel } from "@/lib/program";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { usePlayer, WEEK, SURFACES, EQUIPMENT, ZONES, normGear } from "@/components/playerContext";
import type { AthleteData } from "@/lib/athlete";

type Tour = { name: string; date: string; surface: string; priority: string };
const STEPS = ["About you", "Your tennis", "Your week", "Where you train", "Your body today"];
const LENGTHS = [0, 20, 30, 45, 60, 75, 90];

export default function Setup() {
  const { a, save, href, readOnly } = usePlayer();
  const router = useRouter();
  const d: AthleteData = a.data || {};
  const ob = d.onboarding || {};
  const [step, setStep] = useState<number>(ob.done ? 0 : Math.min(+ob.step || 0, 4));
  const [err, setErr] = useState("");

  const [about, setAbout] = useState({
    firstName: a.first_name || d.contact?.firstName || "", lastName: a.last_name || d.contact?.lastName || "",
    age: d.profile?.age ?? "", gender: d.profile?.gender || "", hand: d.profile?.hand || "", level: d.profile?.level || "",
  });
  const [surf, setSurf] = useState<Record<string, number>>(ob.surfaces || { Hard: 100 });
  const [tours, setTours] = useState<Tour[]>(ob.tournaments || []);
  const [week, setWeek] = useState<Record<string, { fitness: number; tennis: string }>>(
    ob.week || Object.fromEntries(WEEK.map((w) => [w, { fitness: ["Mon", "Wed", "Fri"].includes(w) ? 45 : 0, tennis: "Normal" }])));
  // Always starts on Sébastien's recommendation; only players who chose "I have less time" before see their own days (Phil, Dec 31).
  const [mode, setMode] = useState<"recommended" | "custom">(ob.weekMode === "custom" ? "custom" : "recommended");
  const [tennisDays, setTennisDays] = useState<string[]>(WEEK.filter((w) => ob.week ? ob.week[w]?.tennis && ob.week[w].tennis !== "None" : false));
  const rec = recommended(+about.age, about.level);
  const weekOut = (): Week => mode === "recommended" ? recommendedWeek(+about.age, about.level, tennisDays, ob.week) : buildWeek(Object.fromEntries(WEEK.map((w) => [w, week[w]?.fitness || 0])), tennisDays, ob.week);
  // How much fitness before joining (Phil, Dec 31): new players build up instead of starting at the full plan.
  const [before, setBefore] = useState<{ freq: string; since: string; kinds: string[] }>(ob.before || { freq: "", since: "", kinds: [] });
  const lvl = rampLevel(before);
  const startN = lvl === 0 || lvl === 1 ? 2 : lvl === 2 ? 3 : 99;
  const rampText = lvl == null || lvl === 3 ? "" : startN < rec.sessions
    ? ` You start with ${startN} a week and build up over ${lvl === 0 ? 8 : lvl === 1 ? 6 : 2} weeks, so your body gets used to it.`
    : " Lighter loads for the first weeks, so your body gets used to it.";
  const [equip, setEquip] = useState<string[]>(normGear(ob.equipment || []));
  const [where, setWhere] = useState<string>(ob.where || "");
  const [inj, setInj] = useState<{ status: string; parts: string[]; note: string }>(ob.injuryNow || { status: "", parts: [], note: "" });

  const total = Object.values(surf).reduce((s, v) => s + (+v || 0), 0);

  function check(): string {
    if (step === 0) { if (!about.firstName.trim()) return "Add your first name."; if (!about.age || +about.age < 6 || +about.age > 90) return "Add your age."; if (!about.gender) return "Pick one."; }
    if (step === 1 && total !== 100) return `Your courts add up to ${total}%. Make them add up to 100%.`;
    if (step === 2 && !before.freq) return "Tell us how much fitness you did before joining.";
    if (step === 2 && before.freq !== "None or almost none" && !before.since) return "Tell us for how long.";
    if (step === 2 && mode === "custom" && !Object.values(week).some((x) => x.fitness > 0)) return "Pick at least one day for fitness.";
    if (step === 3 && !where) return "Pick where you'll train.";
    if (step === 4 && !inj.status) return "Tell us how your body feels.";
    return "";
  }

  async function next() {
    const e = check(); setErr(e); if (e) return;
    if (step < STEPS.length - 1) {
      /* Save as they go, so nothing is lost if they stop halfway. */
      save((x) => {
        x.contact = { ...x.contact, firstName: about.firstName.trim(), lastName: about.lastName.trim() };
        x.profile = { ...x.profile, age: +about.age || x.profile?.age, gender: about.gender, hand: about.hand, level: about.level };
        if (step >= 4) x.injuries = syncSetup(injuriesOf(x), inj, Array.isArray(x.injuries) ? x.onboarding?.injuryNow : null);
        x.onboarding = { ...x.onboarding, surfaces: surf, tournaments: tours.filter((t) => t.date), ...(step >= 2 ? { week: weekOut(), weekMode: mode, before } : {}), equipment: equip, where, injuryNow: inj, step: step + 1 };
      });
      setStep(step + 1); window.scrollTo(0, 0); return;
    }
    await save((x) => {
      x.contact = { ...x.contact, firstName: about.firstName.trim(), lastName: about.lastName.trim() };
      x.profile = { ...x.profile, age: +about.age, gender: about.gender, hand: about.hand, level: about.level };
      x.injuries = syncSetup(injuriesOf(x), inj, Array.isArray(x.injuries) ? x.onboarding?.injuryNow : null);
      x.onboarding = { ...x.onboarding, done: true, completedAt: x.onboarding?.completedAt || new Date().toISOString().slice(0, 10),
        surfaces: surf, tournaments: tours.filter((t) => t.date), week: weekOut(), weekMode: mode, before, equipment: equip, where, injuryNow: inj };
    });
    router.push(href("/me"));
  }

  const chip = (on: boolean, label: string, click: () => void) => (
    <button key={label} type="button" className="pchip" aria-pressed={on} onClick={click}>{label}</button>
  );

  return (
    <>
      <div className="steps">{STEPS.map((s, i) => <span key={s} className={i <= step ? "on" : ""} />)}</div>
      <p className="eyebrow">Step {step + 1} of {STEPS.length}</p>
      <h1 className="phello" style={{ marginBottom: 16 }}>{STEPS[step]}</h1>
      {readOnly && <p className="pwarn">Read-only: this is a real player&apos;s file.</p>}

      {step === 0 && (
        <div className="pcard pform">
          <div className="two">
            <label>First name<input className="pin" value={about.firstName} onChange={(e) => setAbout({ ...about, firstName: e.target.value })} /></label>
            <label>Last name<input className="pin" value={about.lastName} onChange={(e) => setAbout({ ...about, lastName: e.target.value })} /></label>
          </div>
          <label>Age<input className="pin" type="number" inputMode="numeric" value={about.age} onChange={(e) => setAbout({ ...about, age: e.target.value })} style={{ maxWidth: 120 }} /></label>
          <div><span className="plabel">You are</span><div className="pchips">{["Male", "Female"].map((g) => chip(about.gender === g, g, () => setAbout({ ...about, gender: g })))}</div></div>
          <div><span className="plabel">You play</span><div className="pchips">{["Right-handed", "Left-handed"].map((g) => chip(about.hand === g, g, () => setAbout({ ...about, hand: g })))}</div></div>
          <label>Your level <span className="phelp">UTR, NTRP, ranking, or in your own words</span><input className="pin" value={about.level} onChange={(e) => setAbout({ ...about, level: e.target.value })} placeholder="e.g. UTR 8, or USTA 4.0" /></label>
        </div>
      )}

      {step === 1 && (
        <>
          <div className="pcard pform">
            <span className="plabel">The courts you play on <span className="phelp">Roughly what share of your tennis. Total {total}%.</span></span>
            {SURFACES.map((s) => (
              <div className="slrow" key={s}>
                <span>{s}</span>
                <input type="range" min={0} max={100} step={10} value={surf[s] || 0} onChange={(e) => setSurf({ ...surf, [s]: +e.target.value })} aria-label={`${s} share`} />
                <b>{surf[s] || 0}%</b>
              </div>
            ))}
            {total !== 100 && <p className="phelp" style={{ color: "var(--warn)" }}>Adjust so the total is 100%.</p>}
          </div>
          <div className="pcard pform">
            <span className="plabel">Upcoming tournaments <span className="phelp">Your sessions adapt to the courts 3 weeks before.</span></span>
            {tours.map((t, i) => (
              <div className="tourrow" key={i}>
                <input className="pin" placeholder="Name" value={t.name} onChange={(e) => setTours(tours.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                <input className="pin" type="date" value={t.date} onChange={(e) => setTours(tours.map((x, j) => (j === i ? { ...x, date: e.target.value } : x)))} />
                <select className="pin" value={t.surface} onChange={(e) => setTours(tours.map((x, j) => (j === i ? { ...x, surface: e.target.value } : x)))}>
                  {SURFACES.map((s) => <option key={s}>{s}</option>)}
                </select>
                <select className="pin" value={t.priority} onChange={(e) => setTours(tours.map((x, j) => (j === i ? { ...x, priority: e.target.value } : x)))} aria-label="Priority">
                  <option value="A">Big one</option><option value="B">Important</option><option value="C">For practice</option>
                </select>
                <button type="button" className="pdel" onClick={() => setTours(tours.filter((_, j) => j !== i))} aria-label="Remove">✕</button>
              </div>
            ))}
            <button type="button" className="btn btn-ghostd btn-sm" onClick={() => setTours([...tours, { name: "", date: "", surface: "Hard", priority: "B" }])}>+ Add a tournament</button>
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <div className="pcard pform" style={{ marginBottom: 12 }}>
            <span className="plabel">Before joining, how much fitness did you do?</span>
            <div className="pchips">{["None or almost none", "1 a week", "2–3 a week", "4 or more a week"].map((x) => chip(before.freq === x, x, () => setBefore({ ...before, freq: x, ...(x === "None or almost none" ? { since: "", kinds: [] } : {}) })))}</div>
            {before.freq && before.freq !== "None or almost none" && <>
              <span className="plabel" style={{ marginTop: 10 }}>For how long?</span>
              <div className="pchips">{["Less than 3 months", "3–12 months", "More than a year"].map((x) => chip(before.since === x, x, () => setBefore({ ...before, since: x })))}</div>
              <span className="plabel" style={{ marginTop: 10 }}>What kind? <span className="phelp">Tick all that apply</span></span>
              <div className="pchips">{["Strength", "Speed", "Cardio", "Mobility"].map((x) => chip(before.kinds.includes(x), x, () => setBefore({ ...before, kinds: before.kinds.includes(x) ? before.kinds.filter((y) => y !== x) : [...before.kinds, x] })))}</div>
            </>}
          </div>
          <div className="pcard pform">
            <span className="plabel">How much time for fitness?</span>
            <button type="button" className="weekopt" aria-pressed={mode === "recommended"} onClick={() => setMode("recommended")}>
              <b>What Sébastien recommends <em>Best</em></b>
              <span>For you: {rec.sessions} sessions a week, about {rec.min} min ({rec.days.join(", ")}){+about.age >= 35 ? ", plus mobility and core on the other days" : +about.age >= 12 && competitive(about.level) ? ", plus mobility and core every day" : ""}.{rampText}</span>
            </button>
            <button type="button" className="weekopt" aria-pressed={mode === "custom"} onClick={() => { if (mode !== "custom" && !Object.values(week).some((x) => x.fitness > 0)) setWeek(recommendedWeek(+about.age, about.level, tennisDays)); setMode("custom"); }}>
              <b>I have less time</b>
              <span>Pick your days and minutes.</span>
            </button>
            {mode === "custom" && WEEK.map((w) => (
              <div className="dayrow2" key={w}>
                <b>{w}</b>
                <select className="pin" value={week[w]?.fitness ?? 0} onChange={(e) => setWeek({ ...week, [w]: { ...week[w], fitness: +e.target.value } })} aria-label={`${w} fitness`}>
                  {LENGTHS.map((m) => <option key={m} value={m}>{m ? `${m} min` : "No fitness"}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div className="pcard pform" style={{ marginTop: 12 }}>
            <span className="plabel">Which days do you play tennis?</span>
            <div className="pchips">{WEEK.map((w) => chip(tennisDays.includes(w), w, () => setTennisDays(tennisDays.includes(w) ? tennisDays.filter((x) => x !== w) : [...tennisDays, w])))}</div>
            <p className="phelp">Fitness goes after tennis on those days. Change anytime in My info.</p>
          </div>
        </>
      )}

      {step === 3 && (
        <div className="pcard pform">
          <span className="plabel">Where you&apos;ll mostly train</span>
          <div className="pchips">{["Gym", "Home", "Tennis club", "Mix"].map((w) => chip(where === w, w, () => setWhere(w)))}</div>
          <span className="plabel" style={{ marginTop: 10 }}>What you have there <span className="phelp">We only pick exercises you can do.</span></span>
          <div className="pchips">{EQUIPMENT.map((e) => chip(equip.includes(e), e, () => setEquip(equip.includes(e) ? equip.filter((x) => x !== e) : [...equip, e])))}</div>
        </div>
      )}

      {step === 4 && (
        <div className="pcard pform">
          <span className="plabel">Right now, your body is…</span>
          <div className="pchips">{["All good", "An old injury, fine now", "Something hurts", "Recovering from an injury"].map((s) => chip(inj.status === s, s, () => setInj({ ...inj, status: s })))}</div>
          {inj.status && inj.status !== "All good" && (
            <>
              <span className="plabel" style={{ marginTop: 10 }}>Where?</span>
              <div className="pchips">{ZONES.map((z) => chip(inj.parts.includes(z), z, () => setInj({ ...inj, parts: inj.parts.includes(z) ? inj.parts.filter((x) => x !== z) : [...inj.parts, z] })))}</div>
              <label style={{ marginTop: 10 }}>Anything Sébastien should know? <span className="phelp">Optional</span>
                <textarea className="pin" rows={3} value={inj.note} onChange={(e) => setInj({ ...inj, note: e.target.value })} /></label>
              {inj.status === "Something hurts" && <p className="pwarn">We keep load off that area. If it&apos;s sharp or getting worse, see a doctor or physio. This app isn&apos;t medical advice.</p>}
            </>
          )}
        </div>
      )}

      {err && <p className="perr">{err}</p>}
      <div className="pnav">
        {step > 0 ? <button type="button" className="btn btn-ghostd" onClick={() => { setErr(""); setStep(step - 1); }}>Back</button> : <span />}
        <button type="button" className="btn btn-ball" onClick={next} disabled={readOnly}>{step < STEPS.length - 1 ? "Next" : "Finish"}</button>
      </div>
    </>
  );
}
