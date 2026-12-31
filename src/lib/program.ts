/* Typed wrapper around the V1 program engine (engine.js) + catalog loading. */
import { useEffect, useState } from "react";
import type { Athlete, AthleteData } from "./athlete";
import { injuriesOf } from "./injuries";
// plain JS module (ported from V1)
import * as E from "./engine.js";

export interface Ex {
  id: string; n: string; q1: string; q2?: string; area: string; eq: string; c1?: string; c2?: string; err?: string; tgt?: string; tempo?: string;
  easy?: string; hard?: string; load?: string; m: "v" | "p"; sides?: string; reps?: number; t?: number; rest?: number;
}
export interface Item { id: string; sets: number; dose: string; perSide: boolean; rest?: number; extra: string[]; ownCues?: boolean; load?: string; title?: string; yt?: string }
export interface Session {
  date: string; seq: number; type: string; code: string; name: string; notes: string[]; warm: Item[]; main: Item[]; cool: Item[]; min: number; lv: number;
  rest?: boolean; intervals?: { name: string; rx: string; cue: string; where: string }; extraBlock?: { name: string; rx: string; cue: string };
}
export interface SessionLog { done?: boolean; doneAt?: string; type?: string; code?: string; seq?: number; rpe?: number; doneEx?: string[]; ratedAt?: string; auto?: boolean }

let cat: Ex[] | null = null, loading: Promise<Ex[]> | null = null;
export function loadCatalog(): Promise<Ex[]> {
  if (cat) return Promise.resolve(cat);
  loading ??= fetch("/catalog.json").then((r) => r.json()).then((c: Ex[]) => { cat = c; E.setCatalog(c); return c; });
  return loading;
}
export const getCat = (): Ex[] => cat || [];
export function useCatalog() {
  const [ok, setOk] = useState(!!cat);
  useEffect(() => { if (!ok) loadCatalog().then(() => setOk(true)).catch(() => {}); }, [ok]);
  return ok;
}

const PLAN_V1: Record<string, string> = { baseline: "baseline", rally: "rally", match_play: "match", tour: "tour" };
/** The athlete file as the engine expects it. */
export function engineView(a: Athlete): AthleteData {
  const d = JSON.parse(JSON.stringify(a.data || {}));
  d.profile = d.profile || {}; d.onboarding = d.onboarding || {}; d.contact = d.contact || {};
  d.baseline = { results: {}, skipped: {}, ...(d.baseline || {}) };
  d.sessions = d.sessions || {}; d.checkins = d.checkins || {};
  // New app keeps minutes in week[day].fitness; the engine reads week[day].min for the session length.
  for (const k of Object.keys(d.onboarding.week || {})) { const w = d.onboarding.week[k]; if (w && w.min == null && +w.fitness) w.min = +w.fitness; }
  const live = a.status === "active" || a.status === "paused";
  d.plan = { picked: live && a.status === "active" ? PLAN_V1[a.plan] : "baseline" };
  // Injuries (src/lib/injuries.ts): "hurts" → open pain (zone off; mild + recent = train carefully), "recovering" → light work only,
  // every injury ever logged → skip the exercises known to stress that zone.
  const inj = injuriesOf(d);
  d.pains = inj.filter((x) => x.stage === "hurts").map((x) => ({ id: x.id, area: x.area, status: "open", start: x.start, lv: x.lv ?? 50, maxLv: x.lv ?? 50, flags: x.flags || [], rising: Object.values(x.answers || {}).includes("worse") }));
  d.injHurt = []; // pains above already keep these zones off
  d.injRecov = [...new Set(inj.filter((x) => x.stage === "recovering").map((x) => x.area))];
  d.injury = { parts: [...new Set(inj.map((x) => x.area))].map((part) => ({ part })) };
  d.onboarding.injuryNow = null;
  // Single exercises that hurt ("This hurts" → just this exercise): out for 2 weeks.
  const br = Object.entries((d.exBreaks || {}) as Record<string, string>).filter(([, until]) => until >= E.today()).map(([id]) => id);
  if (br.length) d.coach = { ...(d.coach || {}), ban: [...new Set([...(d.coach?.ban || []), ...br])] };
  // Exercises to keep out of the main workouts while the personal program runs (e.g. overhead work during shoulder rehab).
  const cp = d.customProgram as CustomProgram | undefined;
  if (cp && (cp.avoid?.length || cp.avoidMatch) && (!cp.avoidUntil || E.today() <= cp.avoidUntil)) {
    const re = cp.avoidMatch ? new RegExp(cp.avoidMatch, "i") : null;
    const out = [...(cp.avoid || []), ...(re ? (cat || []).filter((e) => re.test(e.n)).map((e) => e.id) : [])];
    d.coach = { ...(d.coach || {}), ban: [...new Set([...(d.coach?.ban || []), ...out])] };
  }
  // Build-up for players new to regular fitness (set-up "Before joining"), counted from the program's first day.
  const lvl = rampLevel(d.onboarding.before);
  if (lvl != null && lvl < 3) d.ramp = { level: lvl, start: programStart(a, false) };
  E.soreFromChecks(d);
  return d;
}
/** 0 = none or almost none, 1 = about once a week (or more but under 3 months), 2 = 2–3 a week, 3 = 4+ a week for 3+ months (full plan). */
export function rampLevel(b?: { freq?: string; since?: string } | null): number | null {
  if (!b?.freq) return null;
  const short = b.since === "Less than 3 months";
  return b.freq === "None or almost none" ? 0 : b.freq === "1 a week" ? 1 : b.freq === "2–3 a week" ? (short ? 1 : 2) : short ? 2 : 3;
}
export const rampStage = (v: AthleteData, d: string): { week: number; total: number; n: number; lv: number; vol: number } | null => E.rampStage(v, d);

export const hasProgram = (a: Athlete) => a.plan !== "baseline" && a.status === "active";
/** Released once Sébastien approves the results, or automatically 40 h after they were sent (V1 rule). */
export function programReady(a: Athlete) {
  const b = a.data?.baseline || {};
  if (b.status === "approved") return true;
  return b.status === "submitted" && !!b.submittedAt && (Date.now() - new Date(b.submittedAt).getTime()) / 36e5 >= 40;
}

/** Today-only equipment change (player's "Equipment today" button): full gym, or what they have / don't have that day. */
export interface DayGear { gym?: boolean; have?: string[]; missing?: string[] }
export function withGear(v: AthleteData, g?: DayGear): AthleteData {
  if (!g) return v;
  const x = { ...v, profile: { ...v.profile }, onboarding: { ...v.onboarding } };
  if (g.gym) { x.profile.setup = "Full gym access"; return x; }
  x.profile.setup = undefined; x.profile.equipment = [];
  x.onboarding.equipment = g.have || [];
  x.onboarding.noGear = g.missing || [];
  return x;
}
/* Custom program written for one player (e.g. Phil's shoulder rehab, Dec 28): phases by week, a daily routine,
   strength days and tennis days. An item can carry its own title and a YouTube video id (yt) when the catalog has no matching picture. When data.customProgram exists it replaces the engine for that player. */
interface CItem { id?: string; name?: string; sets: number; dose: string; perSide?: boolean; rest?: number; cue?: string[]; load?: string; title?: string; yt?: string }
interface CBlock { name: string; min: number; items: CItem[] }
interface CPhase { name: string; weeks: [number, number]; goal: string; mob: CBlock; str: CBlock; tennis?: { name: string; min: number; text: string[] } }
export interface CustomProgram { title: string; start: string; strDays: string[]; tennisDays?: string[]; note?: string; rules?: string[]; phases: CPhase[]; avoid?: string[]; avoidMatch?: string; avoidUntil?: string }
const slug = (n: string) => "C-" + n.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const toItem = (c: CItem): Item => {
  let id = c.id || "";
  if (!id) { id = slug(c.name || "exercise"); if (!customEx.has(id)) customEx.set(id, { id, n: c.name || "Exercise", q1: "", area: "", eq: "" } as unknown as Ex); }
  return { id, sets: c.sets, dose: c.dose, perSide: !!c.perSide, rest: c.rest, extra: c.cue || [], ownCues: true, load: c.load, title: c.title, yt: c.yt };
};
export function customPhase(cp: CustomProgram, date: string) {
  const days = Math.floor((new Date(date + "T12:00:00").getTime() - new Date(cp.start + "T12:00:00").getTime()) / 864e5);
  if (days < 0) return null;
  const week = Math.floor(days / 7) + 1;
  const ph = cp.phases.find((p) => week >= p.weeks[0] && week <= p.weeks[1]) || cp.phases[cp.phases.length - 1];
  return { week, ph, last: cp.phases[cp.phases.length - 1].weeks[1] };
}
function customSession(cp: CustomProgram, date: string): Session | null {
  const x = customPhase(cp, date); if (!x) return null;
  const d = E.dow(date), str = cp.strDays.includes(d), ten = (cp.tennisDays || []).includes(d) && x.ph.tennis && x.ph.tennis.min > 0;
  const warm = x.ph.mob.items.map(toItem), main = str ? x.ph.str.items.map(toItem) : [];
  const notes = [`${x.ph.name} · week ${Math.min(x.week, x.last)} of ${x.last}${x.week > x.last ? " (keep going 2× a week)" : ""}. ${x.ph.goal}`];
  if (x.ph.tennis && (!ten)) notes.push(`${x.ph.tennis.name}. ${x.ph.tennis.text[0]}`);
  return {
    date, seq: 0, type: str ? "S" : "M", code: str ? "S" : "M", lv: 0,
    name: str ? x.ph.str.name : ten ? `Mobility + ${x.ph.tennis!.name.toLowerCase()}` : x.ph.mob.name,
    notes, warm, main, cool: [], min: x.ph.mob.min + (str ? x.ph.str.min : 0),
    extraBlock: ten ? { name: x.ph.tennis!.name, rx: x.ph.tennis!.text[0], cue: x.ph.tennis!.text.slice(1).join(" ") } : undefined,
  };
}

/** The player's own extra program (shown as a second tab next to the main program). */
export const customSessionFor = (v: AthleteData, date: string): Session | null => v.customProgram ? customSession(v.customProgram as CustomProgram, date) : null;
export const sessionFor = (v: AthleteData, date: string): Session | null => {
  const g = (v.dayGear || {})[date] as DayGear | undefined;
  const s: Session | null = E.sessionFor(withGear(v, g), date);
  if (s && g && !s.rest) s.notes = [g.gym ? "Adjusted for today: full gym." : `Adjusted for today's equipment${g.have?.length ? "" : ": bodyweight only"}.`, ...s.notes];
  return s;
};
const customEx = new Map<string, Ex>();
export const exById = (id: string): Ex => customEx.get(id) || E.exById(id);
export const today = (): string => E.today();
export const addDays = (d: string, n: number): string => E.addDays(d, n);
export const dow = (d: string): string => E.dow(d);
export const TYPES: Record<string, { name: string }> = E.TYPES;
export const mediaUrl = (e: Ex) => `/ex/${e.id}.${e.m === "v" ? "mp4" : "jpg"}`;

/** Replacement for an exercise the player doesn't like: same quality and area, not already used. */
export function swapFor(e: Ex, v: AthleteData, exclude: Set<string>): Ex | null {
  const all = cat || [];
  const ban = new Set([...(v.dislikedEx || []), ...((v.coach || {}).ban || [])]);
  return all.find((x) => x.id !== e.id && !ban.has(x.id) && !exclude.has(x.id) && x.q1 === e.q1 && x.area === e.area && x.eq === e.eq)
    || all.find((x) => x.id !== e.id && !ban.has(x.id) && !exclude.has(x.id) && x.q1 === e.q1 && x.area === e.area) || null;
}

/** Past workouts where the player ticked at least half the exercises but forgot "Mark session done": count them as done,
    so the program moves on instead of repeating the same session (Phil, Dec 31). Returns the dates to close. */
export function forgottenSessions(a: Athlete): { date: string; type: string; code: string; seq: number }[] {
  if (!hasProgram(a) || !programReady(a)) return [];
  const S = (a.data?.sessions || {}) as Record<string, SessionLog>, t = today();
  const open = Object.keys(S).filter((d) => d < t && !S[d].done && (S[d].doneEx || []).length > 0).sort();
  if (!open.length) return [];
  const v = engineView(a), out: { date: string; type: string; code: string; seq: number }[] = [];
  for (const d of open) {
    // The engine only plans today onward: rebuild that day's session as it was, by treating it as the next one done.
    const doneBefore = Object.keys(v.sessions).filter((k) => k < d && v.sessions[k].done).length;
    const w = { ...v, sessions: { ...v.sessions, [d]: { ...v.sessions[d], done: true, seq: doneBefore } } };
    const s = sessionFor(w, d); if (!s || s.rest) continue;
    const total = s.warm.length + s.main.length + s.cool.length;
    if ((S[d].doneEx || []).length >= Math.max(1, Math.ceil(total / 2))) out.push({ date: d, type: s.name, code: s.code, seq: s.seq });
  }
  return out;
}

/** Session of any day, past included (calendar). The engine plans from today on, so a past day not marked done
    is rebuilt as if it had been the next one done. */
export function sessionOn(v: AthleteData, d: string, rehab: boolean): Session | null {
  if (rehab) return customSessionFor(v, d);
  const S = (v.sessions || {}) as Record<string, SessionLog>;
  if (d >= today() || S[d]?.done) return sessionFor(v, d);
  const doneBefore = Object.keys(S).filter((k) => k < d && S[k].done).length;
  return sessionFor({ ...v, sessions: { ...S, [d]: { ...S[d], done: true, seq: doneBefore } } }, d);
}
/** Planned session type on a weekday for the calendar ("S" strength, "P" power/speed, "M" mobility), or null. */
export function plannedCode(v: AthleteData, d: string, rehab: boolean): string | null {
  if (rehab) { const s = customSessionFor(v, d); return s ? s.code : null; }
  return (E.weekPlan(v, d) as Record<string, string>)[E.dow(d)] || null;
}
/** First day the program counts from (for "missed" days in the calendar). */
export function programStart(a: Athlete, rehab: boolean): string {
  if (rehab) return String((a.data?.customProgram as { start?: string } | undefined)?.start || today());
  const b = a.data?.baseline || {}, S = Object.keys(a.data?.sessions || {}).sort();
  const c = [b.approvedAt, b.submittedAt && new Date(new Date(b.submittedAt).getTime() + 40 * 36e5).toISOString(), S[0]].filter(Boolean).map((x) => String(x).slice(0, 10)).sort();
  return c[0] || today();
}

/** What a save changed in the player's next session, in plain words (Phil, Dec 31: any feedback that changes the workout is
    explained in a pop-up). Compares the next not-done session in the coming week, before and after. */
export function planChanges(before: Athlete, after: Athlete): { title: string; lines: string[] } | null {
  if (!cat || !hasProgram(after) || !programReady(after)) return null;
  const v0 = engineView(before), v1 = engineView(after), t = today();
  const L1 = (after.data?.sessions || {}) as Record<string, SessionLog>;
  for (let k = 0; k < 8; k++) {
    const d = addDays(t, k); if (L1[d]?.done) continue;
    const s0 = sessionFor(v0, d), s1 = sessionFor(v1, d);
    const on0 = !!s0 && !s0.rest, on1 = !!s1 && !s1.rest;
    if (!on0 && !on1) continue;
    const when = k === 0 ? "today" : k === 1 ? "tomorrow" : `on ${dow(d)}`;
    const lines: string[] = [];
    if (on0 !== on1 || s0!.name !== s1!.name) lines.push(`Your session ${when} changes from ${on0 ? s0!.name.toLowerCase() : "rest"} to ${on1 ? s1!.name.toLowerCase() : "rest"}.`);
    else {
      const ids = (s: Session) => [...s.warm, ...s.main, ...s.cool].map((x) => x.id);
      const a0 = ids(s0!), a1 = ids(s1!), out = a0.filter((x) => !a1.includes(x)), inn = a1.filter((x) => !a0.includes(x));
      const n = Math.max(out.length, inn.length);
      if (n) lines.push(`${n} exercise${n > 1 ? "s" : ""} changed in your session ${when}.`);
      if (s1!.lv < s0!.lv) lines.push(`Your session ${when} is a bit lighter than planned.`);
      else if (s1!.lv > s0!.lv) lines.push(`Your session ${when} is a bit harder: you're absorbing the work well.`);
      if (Math.abs(s1!.min - s0!.min) >= 10) lines.push(`It now takes about ${s1!.min} min instead of ${s0!.min}.`);
    }
    if (s1) for (const n of s1.notes) if (!(s0?.notes || []).includes(n) && !/^Built for/.test(n)) lines.push(n);
    if (!lines.length) return null;
    return { title: k === 0 ? "Today's session changed" : `Your next session changed`, lines };
  }
  return null;
}
