/* All reads and writes go through here. Without Supabase settings the app runs on demo data in memory. */
import { supabase } from "./supabase";
import type { Athlete, Lead, Note, Plan } from "./athlete";
import { ymd } from "./athlete";

export const DEMO = !supabase;

/* ---------- demo data (same scenarios as supabase/schema.sql) ---------- */
const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); };
const iso = (hours: number) => new Date(Date.now() - hours * 36e5).toISOString();
function mk(id: string, first: string, plan: Plan, data: Athlete["data"], extra: Partial<Athlete> = {}): Athlete {
  return { id, user_id: null, parent_id: null, email: `you+${id}@gmail.com`, parent_email: null, first_name: first, last_name: "Tester",
    plan, status: "active", is_test: true, data: { schema: 2, contact: { firstName: first, lastName: "Tester" }, ...data },
    created_at: iso(24 * 40), updated_at: iso(2), ...extra };
}
/* 3 weeks of morning checks: Marc slides down, Nina stays steady. */
function history(kind: "slide" | "steady") {
  const out: Record<string, object> = {};
  for (let g = 2; g <= 21; g++) {
    if (g % 7 === 3) continue;
    out[day(-g)] = kind === "steady"
      ? { sleepQ: 75 + (g % 3) * 5, fatigue: 25 + (g % 4) * 5, mood: g % 2, sore: 15 + (g % 3) * 10, pain: false, ill: false }
      : { sleepQ: Math.max(30, 85 - (21 - g) * 2), fatigue: Math.min(70, 20 + (21 - g) * 2), mood: g < 5 ? 2 : g < 12 ? 1 : 0, sore: Math.min(60, 15 + (21 - g) * 2), pain: false, ill: false };
  }
  return out;
}
let demoAthletes: Athlete[] = [
  mk("tour", "Marc", "tour", {
    profile: { age: 34, gender: "Male", level: "UTR 9 / 4.5", hand: "Right-handed" },
    onboarding: { done: true, completedAt: day(-40), surfaces: { Hard: 70, Clay: 30 }, tournaments: [{ name: "Reno Open", date: day(12), surface: "Hard", priority: "A" }] },
    baseline: { status: "approved", submittedAt: day(-35), coachNote: "Great power, work on ankle mobility.",
      results: { dorsi: { R: 9, L: 7 }, ankflex: { x: 1 }, balopen: { R: 75, L: 40 }, jump1: { x: 232 }, jump3: { x: 690 }, shuttle: { x: 8.4 }, plank: { x: 95 }, tread_speed: { x: 15 } } },
    sessions: { [day(-2)]: { done: true, type: "Strength", rpe: 70 }, [day(-4)]: { done: true, type: "Speed", rpe: 55 } },
    checkins: { ...history("slide"), [day(-1)]: { sleepQ: 60, fatigue: 55, mood: 2, sore: 40, pain: true, painAreas: ["Shoulders"], painLv: 55, note: "Sharp pain serving since yesterday" },
      [day(-2)]: { sleepQ: 75, fatigue: 30, mood: 1, sore: 20, pain: false } },
    videos: [{ at: day(-1), title: "Match play vs lefty", note: null }],
  }),
  mk("junior", "Léa", "match_play", {
    profile: { age: 13, gender: "Female", level: "Regional junior" },
    growth: { stage: "During the growth spurt", heightTracking: { active: true, nextMeasureDue: day(5) } },
    onboarding: { done: true, completedAt: day(-6), surfaces: { Clay: 80, Hard: 20 } },
    baseline: { status: "submitted", submittedAt: iso(30), results: { dorsi: { R: 12, L: 12 }, ankflex: { x: 2 }, balopen: { R: 90, L: 85 }, jump1: { x: 158 }, shuttle: { x: 10.1 }, star: { x: 19.5 } } },
  }, { parent_email: "you+parent@gmail.com" }),
  mk("rally", "Sofia", "rally", {
    profile: { age: 46, gender: "Female", level: "USTA 4.0" },
    onboarding: { done: true, completedAt: day(-30), surfaces: { Hard: 100 } },
    baseline: { status: "approved", submittedAt: day(-26), results: { balopen: { R: 35, L: 28 }, plank: { x: 70 } } },
    sessions: { [day(-9)]: { done: true, type: "Mobility", rpe: 40 } },
  }),
  mk("baseline", "Tom", "baseline", { profile: { age: 22, gender: "Male", level: "College" }, onboarding: { done: false }, createdAt: day(-4) }),
  mk("tour2", "Nina", "tour", {
    profile: { age: 27, gender: "Female", level: "WTA 600" },
    onboarding: { done: true, completedAt: day(-60), surfaces: { Hard: 60, Clay: 40 } },
    baseline: { status: "approved", submittedAt: day(-55), results: { jump1: { x: 205 }, shuttle: { x: 8.9 }, tread_speed: { x: 14 } } },
    sessions: { [day(-1)]: { done: true, type: "Power", rpe: 65 } },
    checkins: { ...history("steady"), [day(0)]: { sleepQ: 85, fatigue: 20, mood: 0, sore: 10, pain: false } },
  }),
];
let demoLeads: Lead[] = [
  { id: "l1", name: "Alex Lead", email: "you+lead1@gmail.com", phone: null, recommended: "match_play", status: "new", contacted_at: null, follow_ups: 0, is_test: true, created_at: iso(26) },
  { id: "l2", name: "Jordan Lead", email: "you+lead2@gmail.com", phone: null, recommended: "tour", status: "new", contacted_at: null, follow_ups: 0, is_test: true, created_at: iso(24 * 5) },
  { id: "l3", name: "Sam Lead", email: "you+lead3@gmail.com", phone: null, recommended: "rally", status: "contacted", contacted_at: iso(24 * 6), follow_ups: 1, is_test: true, created_at: iso(24 * 9) },
];
let demoNotes: Note[] = [];
let demoSettings: Record<string, unknown> = { prices: { baseline: 0, rally: 0, match_play: 0, tour: 0 }, tour_spots: 10 };

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
function need<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

/* ---------- athletes ---------- */
export async function listAthletes(): Promise<Athlete[]> {
  if (!supabase) return clone(demoAthletes);
  return need(await supabase.from("athletes").select("*").order("created_at", { ascending: false }));
}
export async function getAthlete(id: string): Promise<Athlete | null> {
  if (!supabase) return clone(demoAthletes.find((a) => a.id === id) ?? null);
  return need(await supabase.from("athletes").select("*").eq("id", id).maybeSingle());
}
export async function getMyAthlete(userId: string): Promise<Athlete | null> {
  if (!supabase) return clone(demoAthletes[0]);
  return need(await supabase.from("athletes").select("*").or(`user_id.eq.${userId},parent_id.eq.${userId}`).limit(1).maybeSingle());
}
export async function updateAthlete(id: string, patch: Partial<Athlete>): Promise<void> {
  if (!supabase) { demoAthletes = demoAthletes.map((a) => (a.id === id ? { ...a, ...clone(patch) } : a)); return; }
  need(await supabase.from("athletes").update(patch).eq("id", id).select("id"));
}

/* ---------- test logins (admin only, TEST players only; see supabase/test_logins.sql) ---------- */
export interface TestLogin { login: string; password: string }
export async function testLogin(athleteId: string, newPassword = false): Promise<TestLogin> {
  if (!supabase) return { login: "demo12", password: "ace123" };
  return need(await supabase.rpc("admin_test_login", { p_athlete: athleteId, p_new_password: newPassword })) as TestLogin;
}
export async function listTestLogins(): Promise<Record<string, TestLogin>> {
  if (!supabase) return {};
  const rows = need(await supabase.from("test_logins").select("athlete_id, login, password")) as { athlete_id: string; login: string; password: string }[];
  return Object.fromEntries(rows.map((r) => [r.athlete_id, { login: r.login, password: r.password }]));
}
export async function newTestPlayer(first: string, last: string, plan: string): Promise<TestLogin & { id: string }> {
  if (!supabase) throw new Error("Not available in demo mode");
  return need(await supabase.rpc("admin_new_test_player", { p_first: first, p_last: last, p_plan: plan })) as TestLogin & { id: string };
}

/* ---------- password help for real players (passwords are never shown) ---------- */
export async function sendPasswordReset(email: string) {
  if (!supabase) return;
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset` });
  if (error) throw error;
}
export async function setTempPassword(athleteId: string, password: string) {
  if (!supabase) return;
  need(await supabase.rpc("admin_temp_password", { p_athlete: athleteId, p_password: password }));
}

/** Admin only: deletes the player's file, notes, test login and login account (supabase remove_player). */
export async function removePlayer(athleteId: string) {
  if (!supabase) { const i = demoAthletes.findIndex((x) => x.id === athleteId); if (i >= 0) demoAthletes.splice(i, 1); return; }
  need(await supabase.rpc("remove_player", { p_athlete: athleteId }));
}

/* ---------- notes ---------- */
export async function listNotes(athleteId: string): Promise<Note[]> {
  if (!supabase) return clone(demoNotes.filter((n) => n.athlete_id === athleteId));
  return need(await supabase.from("notes").select("*").eq("athlete_id", athleteId).order("created_at", { ascending: false }));
}
export async function addNote(athleteId: string, body: string, authorName: string): Promise<void> {
  if (!supabase) { demoNotes = [{ id: String(Date.now()), athlete_id: athleteId, author_name: authorName, body, created_at: new Date().toISOString() }, ...demoNotes]; return; }
  const { data: u } = await supabase.auth.getUser();
  need(await supabase.from("notes").insert({ athlete_id: athleteId, body, author_name: authorName, author_id: u.user?.id }).select("id"));
}

/* ---------- leads ---------- */
export async function listLeads(): Promise<Lead[]> {
  if (!supabase) return clone(demoLeads);
  return need(await supabase.from("leads").select("*").order("created_at", { ascending: false }));
}
export async function updateLead(id: string, patch: Partial<Lead>): Promise<void> {
  if (!supabase) { demoLeads = demoLeads.map((l) => (l.id === id ? { ...l, ...patch } : l)); return; }
  need(await supabase.from("leads").update(patch).eq("id", id).select("id"));
}

/* ---------- memberships (see supabase/membership.sql) ---------- */
export type MembershipAction = "refresh" | "buy" | "upgrade" | "downgrade" | "undo_downgrade" | "pause" | "resume" | "cancel" | "undo_cancel";
export async function membershipAction(id: string, action: MembershipAction, plan?: string, months?: number): Promise<Pick<Athlete, "plan" | "status" | "membership">> {
  if (!supabase) {
    // Demo: simple local version of the same rules.
    const a = demoAthletes.find((x) => x.id === id); if (!a) throw new Error("No player file");
    const m = { ...(a.membership || {}) }; const now = new Date(), month = () => new Date(Date.now() + 30 * 864e5).toISOString();
    if (action === "buy" || action === "upgrade") { a.plan = plan as Athlete["plan"]; a.status = "active"; if (!m.renewsOn) { m.startedAt = now.toISOString(); m.renewsOn = month(); } delete m.pendingPlan; delete m.cancelAt; }
    if (action === "downgrade") m.pendingPlan = plan as Athlete["plan"];
    if (action === "undo_downgrade") delete m.pendingPlan;
    if (action === "pause") { a.status = "paused"; m.pausedUntil = new Date(Date.now() + (months || 1) * 30 * 864e5).toISOString(); }
    if (action === "resume") { a.status = "active"; delete m.pausedUntil; m.renewsOn = month(); }
    if (action === "cancel") m.cancelAt = m.renewsOn;
    if (action === "undo_cancel") delete m.cancelAt;
    if (action !== "refresh") m.history = [...(m.history || []), { at: now.toISOString(), action, from: a.plan, to: plan }];
    a.membership = m; return { plan: a.plan, status: a.status, membership: clone(m) };
  }
  const { data, error } = await supabase.rpc("membership_action", { p_athlete: id, p_action: action, p_plan: plan ?? null, p_months: months ?? null });
  if (error) throw new Error(error.message);
  return data as Pick<Athlete, "plan" | "status" | "membership">;
}

/* ---------- settings ---------- */
export async function getSettings(): Promise<Record<string, unknown>> {
  if (!supabase) return clone(demoSettings);
  const rows = need(await supabase.from("settings").select("key,value")) as { key: string; value: unknown }[];
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}
export async function setSetting(key: string, value: unknown): Promise<void> {
  if (!supabase) { demoSettings = { ...demoSettings, [key]: value }; return; }
  need(await supabase.from("settings").upsert({ key, value }).select("key"));
}

/* ---------- staff (admin) ---------- */
export interface StaffRow { email: string; role: "admin" | "coach" }
export async function listStaff(): Promise<StaffRow[]> {
  if (!supabase) return [{ email: "phil@durandmethod.com", role: "admin" }, { email: "sebastien@durandmethod.com", role: "coach" }];
  return need(await supabase.from("staff").select("*").order("role"));
}
export async function addStaff(email: string, role: "admin" | "coach"): Promise<void> {
  if (!supabase) return;
  need(await supabase.from("staff").upsert({ email: email.toLowerCase().trim(), role }).select("email"));
}
export async function removeStaff(email: string): Promise<void> {
  if (!supabase) return;
  need(await supabase.from("staff").delete().eq("email", email).select("email"));
}

/* ---------- Community (supabase community()): other players as "First L.", stats and test results ---------- */
export interface CommunityRow { id: string; name: string; me: boolean; avatar?: import("@/components/Avatar").AvatarData; age: string | null; gender: string | null; bio?: number | null; stats?: { streak?: number; best?: number; month?: number; monthKey?: string; lastActive?: string } | null; results?: Record<string, { x?: number; R?: number; L?: number }> | null; skipped?: Record<string, boolean> | null }
export async function loadCommunity(meId?: string): Promise<CommunityRow[]> {
  if (!supabase) return demoAthletes.filter((a) => a.data?.privacy?.community !== false).map((a) => ({
    id: a.id, name: `${a.first_name || "Player"} ${(a.last_name || "").slice(0, 1).toUpperCase()}`.trim(), me: a.id === meId,
    avatar: a.data?.avatar ?? null, age: a.data?.profile?.age ?? null, gender: a.data?.profile?.gender ?? null, stats: a.data?.stats ?? null,
    results: ["submitted", "approved"].includes(a.data?.baseline?.status) ? a.data?.baseline?.results : null, skipped: a.data?.baseline?.skipped ?? null,
  }));
  return need(await supabase.rpc("community")) as CommunityRow[];
}

/* ---------- Profile photos: Supabase storage "avatars" (public by unguessable URL, own folder only). Demo: kept in memory. ---------- */
export async function uploadAvatar(blob: Blob): Promise<string> {
  if (!supabase) return await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(blob); });
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Please sign in again.");
  const path = `${u.user.id}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false });
  if (error) throw new Error(error.message);
  return supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
}
