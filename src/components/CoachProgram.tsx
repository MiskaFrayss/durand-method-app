"use client";
/* Coach view of a player's program: 7 days at a time, each day's exercises, Replace / Remove / Always include.
   Saved in the player file (coach.repl, coach.ban, coach.pin): the engine applies them every time. */
import { useMemo, useState } from "react";
import type { Athlete } from "@/lib/athlete";
import { loadFor } from "@/lib/loads";
import { addDays, dow, engineView, exById, getCat, hasProgram, programReady, sessionFor, today, useCatalog, type Ex, type Item, type SessionLog } from "@/lib/program";

type Save = (fn: (d: Athlete["data"]) => void, l?: string) => void;

export function CoachProgram({ a, saveData }: { a: Athlete; saveData: Save }) {
  const ready = useCatalog();
  const t = today();
  const [wk, setWk] = useState(0);
  const [sel, setSel] = useState<string>(t);
  const [repFor, setRepFor] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [pinQ, setPinQ] = useState("");
  const mon = addDays(t, -((new Date(t + "T12:00:00").getDay() + 6) % 7) + wk * 7);
  const days = [...Array(7)].map((_, k) => addDays(mon, k));
  const v = useMemo(() => (ready ? engineView(a) : null), [a, ready]);
  const S = (a.data?.sessions || {}) as Record<string, SessionLog & { sore24?: { level?: string }; sore48?: { level?: string } }>;
  const c = a.data?.coach || {};
  const cat = ready ? getCat() : [];

  if (!hasProgram(a)) return <div className="card empty">{a.plan === "baseline" ? "Baseline only: no program on this plan." : `Membership ${a.status}: no program right now.`}</div>;
  if (!ready || !v) return <div className="card">Loading the exercise library…</div>;
  const st = a.data?.baseline?.status;
  const done = Object.keys(S).filter((k) => S[k].done);

  const setCoach = (fn: (cc: Record<string, unknown> & { repl?: Record<string, string>; ban?: string[]; pin?: string[] }) => void, label: string) =>
    saveData((d) => { const cc = { ...(d.coach || {}) }; fn(cc); d.coach = cc; }, label);
  const replace = (from: string, to: string) => { setCoach((cc) => { cc.repl = { ...(cc.repl || {}), [from]: to }; }, "Exercise replaced"); setRepFor(null); setQ(""); };
  const remove = (id: string) => setCoach((cc) => { cc.ban = [...new Set([...(cc.ban || []), id])]; }, "Exercise removed for this player");
  const unRepl = (id: string) => setCoach((cc) => { const r = { ...(cc.repl || {}) }; delete r[id]; cc.repl = r; }, "Replacement removed");
  const unList = (k: "ban" | "pin", id: string) => setCoach((cc) => { cc[k] = (cc[k] || []).filter((x) => x !== id); }, "Updated");
  const pin = (id: string) => { setCoach((cc) => { cc.pin = [...new Set([...(cc.pin || []), id])]; }, "Always included for this player"); setPinQ(""); };

  const sugg = (e: Ex) => {
    const blk = (e as Ex & { blk?: string }).blk;
    const same = cat.filter((x) => x.id !== e.id && (x as Ex & { blk?: string }).blk === blk && x.q1 === e.q1 && x.area === e.area).slice(0, 6);
    return same.length >= 6 ? same : same.concat(cat.filter((x) => x.id !== e.id && x.q1 === e.q1 && !same.includes(x)).slice(0, 6 - same.length));
  };
  const search = (s: string) => s.length >= 3 ? cat.filter((x) => x.n.toLowerCase().includes(s.toLowerCase())).slice(0, 8) : [];

  const s = sel >= t ? sessionFor(v, sel) : null, P = S[sel];
  const row = (x: Item) => {
    const e = exById(x.id), orig = Object.keys(c.repl || {}).find((k) => c.repl[k] === x.id), ld = loadFor(e, x, v, s?.lv || 0);
    return (
      <div key={x.id}>
        <div className="row" style={{ alignItems: "center" }}>
          <span>{e.n}{orig && <span className="pill" style={{ marginLeft: 6 }}>replaces {exById(orig).n}</span>}<br /><small className="muted">{x.sets} × {x.dose}{x.perSide ? " each side" : ""} · {e.q1} · {e.area}{ld ? ` · ${ld.text}` : ""}</small></span>
          <span style={{ whiteSpace: "nowrap" }}>
            <button className="btn btn-ghost btn-sm" onClick={() => { setRepFor(repFor === x.id ? null : x.id); setQ(""); }}>Replace</button>{" "}
            <button className="btn btn-ghost btn-sm" onClick={() => remove(x.id)}>Remove</button>
          </span>
        </div>
        {repFor === x.id && (
          <div className="card" style={{ margin: "6px 0 10px", padding: 10 }}>
            <p className="muted" style={{ fontSize: 13 }}>Replace <b>{e.n}</b> with (for this player, every time it comes up):</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "6px 0" }}>{sugg(e).map((y) => <button key={y.id} className="btn btn-ghost btn-sm" onClick={() => replace(x.id, y.id)}>{y.n}</button>)}</div>
            <input className="input" placeholder="Or search the library (3+ letters)" value={q} onChange={(ev) => setQ(ev.target.value)} />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>{search(q).map((y) => <button key={y.id} className="btn btn-ghost btn-sm" onClick={() => replace(x.id, y.id)}>{y.n}</button>)}</div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="card">
        <h2>Program and schedule</h2>
        <p className="muted" style={{ margin: "4px 0 10px" }}>
          {st === "approved" ? "Live" : st === "submitted" ? "Results waiting for your approval: the player sees the program once you approve (or 40 h after sending)." : "Tests not sent yet: preview only."} · {done.length} session{done.length === 1 ? "" : "s"} done
        </p>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 10 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => setWk(wk - 1)}>← Previous week</button>
          <span className="muted">{days[0]} to {days[6]}</span>
          <button className="btn btn-ghost btn-sm" onClick={() => setWk(wk + 1)}>Next week →</button>
          {wk !== 0 && <button className="btn btn-ghost btn-sm" onClick={() => setWk(0)}>This week</button>}
        </div>
        <div className="cpweek2">
          {days.map((d) => {
            const L = S[d], x = d >= t ? sessionFor(v, d) : null;
            const main = L?.done ? `✓ ${L.type || "Session"}` : d < t ? "—" : x ? (x.rest ? x.name : x.name.split(" ")[0]) : "Rest";
            const sub = L?.done ? (L.rpe != null ? `effort ${L.rpe}` : "not rated") : x && !x.rest ? `${x.warm.length + x.main.length + x.cool.length} ex · ${x.min} min` : "";
            return <button key={d} type="button" className={`cpday2 ${L?.done ? "ok" : ""}`} aria-pressed={sel === d} onClick={() => { setSel(d); setRepFor(null); }}><b>{dow(d)} {d.slice(8)}</b><span>{main}</span><small>{sub}</small></button>;
          })}
        </div>
      </div>
      <div className="card" style={{ marginTop: 14 }}>
        {s && !s.rest ? <>
          <h3>{dow(sel)} {sel} · {s.name} · about {s.min} min</h3>
          {s.notes.length > 0 && <p className="muted" style={{ fontSize: 13, margin: "6px 0" }}>{s.notes.join(" ")}</p>}
          {([["Warm-up", s.warm], ["Main work", s.main], ["Cool-down", s.cool]] as [string, Item[]][]).map(([h, L]) => L.length ? <div key={h}><h4 style={{ margin: "12px 0 4px" }}>{h}</h4><div className="rows">{L.map(row)}</div></div> : null)}
          {s.intervals && <><h4 style={{ margin: "12px 0 4px" }}>Conditioning</h4><p style={{ fontSize: 14 }}>{s.intervals.name}: {s.intervals.rx}</p></>}
        </> : P?.done ? (
          <p><b>{sel}</b>: {P.type || "Session"} done{P.rpe != null ? `, effort ${P.rpe}/100` : ", not rated"}{P.sore24?.level ? `, soreness next day: ${P.sore24.level}` : ""}{P.sore48?.level ? `, at 48 h: ${P.sore48.level}` : ""}.</p>
        ) : <p className="muted">{sel}: {s?.rest ? s.notes[0] || s.name : sel < t ? "no session logged." : "no session that day."}</p>}
      </div>
      <div className="card" style={{ marginTop: 14 }}>
        <h3>Changes for this player</h3>
        {Object.keys(c.repl || {}).length > 0 && <p style={{ fontSize: 14, marginTop: 6 }}><b>Replaced:</b> {Object.entries(c.repl as Record<string, string>).map(([f, to]) => <button key={f} className="btn btn-ghost btn-sm" style={{ margin: 2 }} onClick={() => unRepl(f)}>{exById(f).n} → {exById(to).n} ✕</button>)}</p>}
        {(c.ban || []).length > 0 && <p style={{ fontSize: 14, marginTop: 6 }}><b>Removed:</b> {(c.ban as string[]).map((x) => <button key={x} className="btn btn-ghost btn-sm" style={{ margin: 2 }} onClick={() => unList("ban", x)}>{exById(x).n} ✕</button>)}</p>}
        {(a.data?.dislikedEx || []).length > 0 && <p style={{ fontSize: 14, marginTop: 6 }}><b>Player doesn&apos;t like:</b> {(a.data.dislikedEx as string[]).map((x) => exById(x).n).join(", ")}</p>}
        {(c.pin || []).length > 0 && <p style={{ fontSize: 14, marginTop: 6 }}><b>Always include:</b> {(c.pin as string[]).map((x) => <button key={x} className="btn btn-ghost btn-sm" style={{ margin: 2 }} onClick={() => unList("pin", x)}>{exById(x).n} ✕</button>)}</p>}
        <label className="label" htmlFor="pinq" style={{ marginTop: 10 }}>Always include an exercise</label>
        <input id="pinq" className="input" placeholder="Type 3+ letters" value={pinQ} onChange={(e) => setPinQ(e.target.value)} />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>{search(pinQ).map((y) => <button key={y.id} className="btn btn-ghost btn-sm" onClick={() => pin(y.id)}>{y.n}</button>)}</div>
        <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>Replace swaps an exercise every time it would come up. Remove takes it out and the app picks the next best one. Always include gives it top priority whenever it fits the session.</p>
      </div>
      <SessionsDone S={S} />
    </>
  );
}

function SessionsDone({ S }: { S: Record<string, SessionLog & { sore48?: { level?: string } }> }) {
  const days = Object.keys(S).filter((k) => S[k]?.done).sort().reverse();
  if (!days.length) return null;
  return (
    <div className="card" style={{ marginTop: 14 }}>
      <h3>Sessions done</h3>
      <div className="rows">{days.slice(0, 20).map((k) => (
        <div className="row" key={k}><span>{k} · {S[k].type || "Session"}</span>
          <span className="muted">{S[k].rpe != null ? <>effort <span className="meter"><i style={{ width: `${S[k].rpe}%` }} /></span></> : "not rated"}{S[k].sore48?.level ? ` · soreness at 48 h: ${S[k].sore48.level}` : ""}</span></div>
      ))}</div>
    </div>
  );
}
