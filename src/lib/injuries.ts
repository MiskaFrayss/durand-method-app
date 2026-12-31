/* Injury tracking (Phil, Dec 31): one list per player, from the set-up, the morning check or "This hurts" on an exercise.
   Stages: hurts (zone off) → recovering (light, controlled work only) → fine (closed, kept as history).
   A one-tap question each day while an injury is open, so a zone is never protected forever without asking. */
import { daysBetween, today, type AthleteData } from "./athlete";

export type Stage = "hurts" | "recovering" | "fine";
export type Answer = "gone" | "better" | "same" | "worse";
export interface Injury {
  id: string; area: string; stage: Stage; start: string; source: "setup" | "check" | "exercise";
  lv?: number; flags?: string[]; recoverFrom?: string; closedAt?: string; answers?: Record<string, Answer>; alertedAt?: string;
}
export const ANSWERS: [Answer, string][] = [["gone", "Gone"], ["better", "Better"], ["same", "Same"], ["worse", "Worse"]];
const RECOVER_DAYS = 14;
const are = (z: string) => (/s$/.test(z) ? "are" : "is"), come = (z: string) => (/s$/.test(z) ? "come" : "comes"), stay = (z: string) => (/s$/.test(z) ? "stay" : "stays");

/* Catalog area → the body zones players pick from. */
const AREA_ZONE: Record<string, string> = {
  Shoulder: "Shoulders", "Upper back": "Upper back", Chest: "Chest", Elbow: "Elbows / wrists", Wrist: "Elbows / wrists", "Abs or obliques": "Abs / core",
  Neck: "Neck", Hip: "Glutes / hips", "Groin or adductors": "Adductors", Hamstring: "Hamstrings", Quad: "Quads", Knee: "Knees", Calf: "Calves",
  Ankle: "Ankles / feet", "Lower back": "Lower back",
};
export const zoneOf = (area?: string) => (area && AREA_ZONE[area]) || null;

/** The player's injuries. Older files only had the set-up answer and the morning-check pain: read those as injuries. */
export function injuriesOf(d: AthleteData): Injury[] {
  if (Array.isArray(d.injuries)) return d.injuries as Injury[];
  const out: Injury[] = [], inj = d.onboarding?.injuryNow || {}, t = String(d.onboarding?.completedAt || today()).slice(0, 10);
  const st: Stage | null = inj.status === "Something hurts" ? "hurts" : inj.status === "Recovering from an injury" ? "recovering" : inj.status === "An old injury, fine now" ? "fine" : null;
  if (st) for (const area of inj.parts || []) out.push({ id: `setup-${area}`, area, stage: st, start: t, source: "setup", ...(st === "recovering" ? { recoverFrom: t } : {}) });
  const ck = (d.checkins || {}) as Record<string, { pain?: boolean; painAreas?: string[]; painLv?: number; painFlags?: string[] }>;
  const last = Object.keys(ck).sort().reverse().slice(0, 3).find((k) => ck[k]?.pain != null);
  if (last && ck[last].pain) for (const area of ck[last].painAreas || []) if (!out.some((x) => x.area === area && x.stage !== "fine"))
    out.push({ id: `check-${area}`, area, stage: "hurts", start: last, source: "check", lv: ck[last].painLv, flags: ck[last].painFlags });
  return out;
}
export const openInjuries = (d: AthleteData) => injuriesOf(d).filter((x) => x.stage !== "fine");
/** Open injuries not answered today. */
export const toAsk = (d: AthleteData, t = today()) => openInjuries(d).filter((x) => !x.answers?.[t] && x.start !== t);

/** Apply today's answer. Returns the short lines to show the player (kept to one or two). */
export function answerInjury(x: Injury, a: Answer, t = today()): { next: Injury; lines: string[] } {
  const n: Injury = { ...x, answers: { ...(x.answers || {}), [t]: a } }, z = x.area.toLowerCase(), lines: string[] = [];
  const prev = Object.keys(x.answers || {}).filter((k) => k < t).sort().pop(), was = prev ? x.answers![prev] : undefined;
  const days = daysBetween(x.start, t);
  if (x.stage === "hurts") {
    if (a === "gone" || (a === "better" && was === "better")) { n.stage = "recovering"; n.recoverFrom = t; lines.push(`Great news! Your ${z} ${come(z)} back gently: light, controlled work for 2 weeks.`); }
    else if (a === "worse") lines.push(`Please see a doctor or physio about your ${z}. We keep that area off and Sébastien has been told.`);
    else if (a === "same" && days >= 2) lines.push(`Still the same after ${days} days: a doctor or physio can help. We keep that area off meanwhile.`);
    else if (a === "better") lines.push(`Good sign. Your ${z} ${stay(z)} off one more day to be safe.`);
  } else if (x.stage === "recovering") {
    if (a === "worse") { n.stage = "hurts"; delete n.recoverFrom; lines.push(`Sorry to hear. Your ${z} ${are(z)} off again until it settles.`); }
    else if (a !== "same" && x.recoverFrom && daysBetween(x.recoverFrom, t) >= RECOVER_DAYS) { n.stage = "fine"; n.closedAt = t; lines.push(`Bravo, your ${z} ${are(z)} back to normal training! 🎉`); }
  }
  return { next: n, lines };
}

/** Add or update an injury for an area (new pain in the morning check, "This hurts", set-up). */
export function addInjury(list: Injury[], area: string, source: Injury["source"], extra: Partial<Injury> = {}, t = today()): Injury[] {
  const open = list.find((x) => x.area === area && x.stage !== "fine");
  if (open) return list.map((x) => x === open ? { ...x, stage: "hurts", lv: extra.lv ?? x.lv, flags: extra.flags ?? x.flags, recoverFrom: undefined } : x);
  return [...list, { id: `${source}-${area}-${t}`, area, stage: "hurts", start: t, source, ...extra }];
}

/** Set-up answer → injury list: new zones added at that stage; zones the player removed from the set-up are closed. */
export function syncSetup(list: Injury[], inj: { status?: string; parts?: string[] }, prev?: { status?: string; parts?: string[] } | null, t = today()): Injury[] {
  // Only when the player changed the answer: injuries followed day by day may have moved on since the set-up was filled in.
  if (prev && prev.status === inj.status && [...(prev.parts || [])].sort().join() === [...(inj.parts || [])].sort().join()) return list;
  const st: Stage | null = inj.status === "Something hurts" ? "hurts" : inj.status === "Recovering from an injury" ? "recovering" : inj.status === "An old injury, fine now" ? "fine" : null;
  const parts = st ? inj.parts || [] : [];
  let out = list.map((x) => x.source === "setup" && x.stage !== "fine" && !parts.includes(x.area) ? { ...x, stage: "fine" as Stage, closedAt: t } : x);
  for (const area of parts) {
    const cur = out.find((x) => x.area === area && (x.stage !== "fine" || st === "fine"));
    if (cur) { if (cur.source === "setup" && cur.stage !== st) out = out.map((x) => x === cur ? { ...x, stage: st!, ...(st === "recovering" ? { recoverFrom: t } : {}), ...(st === "fine" ? { closedAt: t } : {}) } : x); }
    else out = [...out, { id: `setup-${area}-${t}`, area, stage: st!, start: t, source: "setup", ...(st === "recovering" ? { recoverFrom: t } : {}), ...(st === "fine" ? { closedAt: t } : {}) }];
  }
  return out;
}

/** Exercises the player said hurt on their own (not the whole area): left out for 2 weeks, then tried again. */
export const breakUntil = (t = today()) => { const d = new Date(t + "T12:00:00"); d.setDate(d.getDate() + 14); return d.toISOString().slice(0, 10); };
