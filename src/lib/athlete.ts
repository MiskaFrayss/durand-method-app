import { testById } from "./tests";
/* Types and helpers shared by the coach dashboard and the player app. */
import { readinessInfo } from "./readiness";

export type Role = "admin" | "coach" | "player" | "parent";
export type Plan = "baseline" | "rally" | "match_play" | "tour";

export interface Profile { id: string; email: string; full_name: string | null; role: Role; must_change_pw?: boolean }

/* The athlete file keeps the V1 shape, so every field is optional. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AthleteData = Record<string, any>;

export interface Athlete {
  id: string;
  user_id: string | null;
  parent_id: string | null;
  email: string | null;
  parent_email: string | null;
  first_name: string;
  last_name: string;
  plan: Plan;
  status: "active" | "paused" | "cancelled" | "waitlist";
  /** Set only by the server (membership_action): renewsOn, pendingPlan, pausedUntil, cancelAt, startedAt, history. */
  membership?: Membership;
  is_test: boolean;
  data: AthleteData;
  created_at: string;
  updated_at: string;
}

export interface Membership {
  startedAt?: string; renewsOn?: string; pendingPlan?: Plan; pausedUntil?: string; cancelAt?: string;
  history?: { at: string; action: string; from?: string; to?: string; note?: string; by?: string }[];
}

export interface Lead {
  id: string; name: string | null; email: string | null; phone: string | null; recommended: string | null;
  status: "new" | "contacted" | "converted" | "lost"; contacted_at: string | null; follow_ups: number;
  is_test: boolean; created_at: string;
}

export interface Note { id: string; athlete_id: string; author_name: string | null; body: string; created_at: string }

export const PLANS: { id: Plan; label: string }[] = [
  { id: "baseline", label: "Baseline only" },
  { id: "rally", label: "Rally" },
  { id: "match_play", label: "Match Play" },
  { id: "tour", label: "Tour" },
];
export const planLabel = (p: string | null | undefined) => PLANS.find((x) => x.id === p)?.label ?? (p || "–");

export const fullName = (a: Athlete) =>
  [a.first_name || a.data?.contact?.firstName, a.last_name || a.data?.contact?.lastName].filter(Boolean).join(" ") || a.email || "Unnamed player";
export const initials = (a: Athlete) =>
  fullName(a).split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

/* ---------- dates ---------- */
export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const today = () => ymd(new Date());
export const daysBetween = (a: string, b: string) =>
  Math.round((new Date(b.slice(0, 10) + "T12:00:00").getTime() - new Date(a.slice(0, 10) + "T12:00:00").getTime()) / 864e5);
export const hoursSince = (iso: string) => (Date.now() - new Date(iso.replace(" ", "T")).getTime()) / 36e5;
export function ago(iso: string | null | undefined) {
  if (!iso) return "–";
  const h = hoursSince(iso);
  if (isNaN(h)) return iso;
  if (h < 1) return "just now";
  if (h < 24) return `${Math.floor(h)} h ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

/* ---------- activity ---------- */
export function lastActivity(a: Athlete): string | null {
  const S = a.data?.sessions || {}, C = a.data?.checkins || {};
  const done = Object.keys(S).filter((k) => S[k]?.done);
  const all = [...done, ...Object.keys(C)].sort();
  return all.pop() || null;
}
export function sessionsLast7(a: Athlete) {
  const S = a.data?.sessions || {}, t = today();
  return Object.keys(S).filter((k) => S[k]?.done && daysBetween(k, t) <= 7 && daysBetween(k, t) >= 0).length;
}

/* ---------- needs attention (response-time promises from the operations playbook) ---------- */
export type Urgency = "red" | "orange";
export interface Alert {
  athleteId?: string; leadId?: string; who: string; what: string; detail?: string;
  urgency: Urgency; dueHours?: number; ageHours?: number; owner: "Sébastien" | "Phil"; tab?: string;
}

export function athleteAlerts(a: Athlete): Alert[] {
  if (a.status === "cancelled") return [];
  const out: Alert[] = [], who = fullName(a), d = a.data || {}, t = today();
  const C = d.checkins || {};
  // Injuries followed day by day: worse today, or still hurting after a week → Sébastien follows up.
  for (const x of (Array.isArray(d.injuries) ? d.injuries : []) as { area: string; stage: string; start: string; answers?: Record<string, string> }[]) {
    if (x.stage !== "hurts") continue;
    const n = daysBetween(x.start, t);
    if (x.answers?.[t] === "worse") out.push({ athleteId: a.id, who, what: `${x.area} getting worse`, detail: `Injury since ${x.start}`, urgency: "red", dueHours: 12, ageHours: 0, owner: "Sébastien", tab: "checkins" });
    else if (n >= 7) out.push({ athleteId: a.id, who, what: `${x.area} still hurting after ${n} days`, detail: "Check in personally", urgency: "orange", dueHours: 24, ageHours: 0, owner: "Sébastien", tab: "checkins" });
  }
  // Pain, sickness: 12 h
  for (const k of Object.keys(C).sort().reverse().slice(0, 3)) {
    const c = C[k] || {};
    if (daysBetween(k, t) > 2) continue;
    const age = daysBetween(k, t) * 24;
    if (c.pain) out.push({ athleteId: a.id, who, what: `Pain · ${(c.painAreas || []).join(", ") || "area not set"}`, detail: c.note, urgency: age >= 12 ? "red" : "orange", dueHours: 12, ageHours: age, owner: "Sébastien", tab: "checkins" });
    if (c.ill) out.push({ athleteId: a.id, who, what: "Sick today", detail: c.fever ? "With fever" : c.note, urgency: age >= 12 ? "red" : "orange", dueHours: 12, ageHours: age, owner: "Sébastien", tab: "checkins" });
    if (c.pain || c.ill) break;
  }
  // Baseline to approve: 48 h
  const b = d.baseline || {};
  if (b.status === "submitted") {
    const age = b.submittedAt ? hoursSince(b.submittedAt) : 0;
    const nd = Object.keys(b.skipped || {}).filter((k) => b.skipped[k] && !b.results?.[k]);
    const ndText = nd.length ? `⚠ ${nd.length} test${nd.length > 1 ? "s" : ""} not done: ${nd.map((k) => `${testById(k)?.name || k} (${String(b.skipReason?.[k] || "no reason").toLowerCase()})`).join(", ")}` : undefined;
    out.push({ athleteId: a.id, who, what: "Baseline results to approve", detail: ndText, urgency: age >= 36 ? "red" : "orange", dueHours: 48, ageHours: age, owner: "Sébastien", tab: "tests" });
  }
  // Videos without a note: 72 h
  for (const v of d.videos || []) {
    if (v && !v.note && !v.coachNote) {
      const age = v.at ? hoursSince(v.at) : 0;
      out.push({ athleteId: a.id, who, what: "Video to review", detail: v.title, urgency: age >= 60 ? "red" : "orange", dueHours: 72, ageHours: age, owner: "Sébastien", tab: "videos" });
    }
  }
  // Debriefs without reply: 72 h
  for (const x of d.debriefs || []) {
    if (x && !x.coachReply) {
      const age = x.at ? hoursSince(x.at) : 0;
      out.push({ athleteId: a.id, who, what: "Tournament debrief", detail: x.result, urgency: age >= 60 ? "red" : "orange", dueHours: 72, ageHours: age, owner: "Sébastien", tab: "profile" });
    }
  }
  // Call requests: 48 h to book
  const calls = d.callRequests || (d.callRequest ? [d.callRequest] : []);
  for (const c of calls) {
    if (c && !c.done && !c.booked) {
      const age = c.at ? hoursSince(c.at) : 0;
      out.push({ athleteId: a.id, who, what: "Call request", detail: c.topic || c.note, urgency: age >= 36 ? "red" : "orange", dueHours: 48, ageHours: age, owner: "Phil", tab: "profile" });
    }
  }
  // Onboarding not finished after 3 days
  if (!d.onboarding?.done) {
    const since = d.createdAt || a.created_at;
    const days = since ? daysBetween(since, t) : 0;
    if (days >= 3) out.push({ athleteId: a.id, who, what: "Hasn't finished setting up", detail: `Signed up ${days} days ago`, urgency: "orange", owner: "Phil", tab: "profile" });
  }
  // Tour: morning check signals, read against the player's own normal
  if (a.plan === "tour" && d.onboarding?.done && !out.some((x) => x.tab === "checkins")) {
    const r = readinessInfo(d);
    const recent = r.latestDay ? daysBetween(r.latestDay, t) <= 1 : false;
    if (recent && r.lowStreak >= 3) out.push({ athleteId: a.id, who, what: `Low readiness ${r.lowStreak} days running`, detail: "Consider a lighter week or a quick call", urgency: "orange", dueHours: 24, ageHours: 0, owner: "Sébastien", tab: "checkins" });
    else if (recent && r.delta != null && r.delta <= -15) out.push({ athleteId: a.id, who, what: "Readiness well below their normal", detail: `${r.latest} today vs ${r.baseline} usually`, urgency: "orange", dueHours: 24, ageHours: 0, owner: "Sébastien", tab: "checkins" });
    if (Object.keys(d.checkins || {}).length && r.missedDays >= 3 && r.missedDays < 7) out.push({ athleteId: a.id, who, what: `No morning check for ${r.missedDays} days`, detail: "A friendly nudge usually does it", urgency: "orange", owner: "Sébastien", tab: "checkins" });
  }
  // Inactive 7+ days (paying plans with a program)
  if (a.plan !== "baseline" && d.onboarding?.done) {
    const last = lastActivity(a);
    const n = last ? daysBetween(last, t) : null;
    if (n !== null && n >= 7) out.push({ athleteId: a.id, who, what: `No activity for ${n} days`, detail: n >= 14 ? "Day 14: personal message from Phil" : "Day 7: \"Everything OK?\" from Sébastien", urgency: n >= 14 ? "red" : "orange", owner: n >= 14 ? "Phil" : "Sébastien", tab: "program" });
  }
  return out;
}

export function leadAlerts(l: Lead): Alert[] {
  const age = hoursSince(l.created_at);
  if (l.status === "new" && age >= 24) return [{ leadId: l.id, who: l.name || l.email || "Lead", what: "Follow up: did the questionnaire, didn't buy", urgency: age >= 96 ? "red" : "orange", ageHours: age, owner: "Phil" }];
  return [];
}

