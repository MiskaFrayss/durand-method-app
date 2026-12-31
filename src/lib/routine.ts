/* Daily "Mobility and core" routine (Phil, Dec 31), built on Sébastien's three sheets for Phil (Mobilité, Abs/lombaires/gainage, Stretching).
   - 35 and over: on every day without a workout.
   - Young competitive players (12–34, competitive level): every day; on workout days a short "Daily core" block is added to the session.
   - Only on Sébastien's recommended week (not for players who chose "I have less time").
   Exercises rotate day to day from pools that match each slot of his sheets, filtered by equipment, injuries and today's soreness. */
import { exById, getCat, rampStage, type Item, type Session } from "./program";
import { competitive } from "./schedule";
import { zoneOf } from "./injuries";
import type { AthleteData } from "./athlete";

// Mobility sheet: 10 slow, wide reps, breathe out going deeper. Hips/adductors · lower back · thoracic/shoulders · posterior chain · hip flexors · deep squat.
const MOB: string[][] = [
  ["EX-0159", "EX-0160", "EX-0161", "EX-0162", "EX-1765", "EX-1778", "EX-1780", "EX-1777"],
  ["EX-0194", "EX-0175", "EX-1842", "EX-1747"],
  ["EX-0177", "EX-0178", "EX-0179", "EX-0180", "EX-1871", "EX-1810", "EX-1867", "EX-0766"],
  ["EX-1865", "EX-1831", "EX-0170", "EX-1141"],
  ["EX-1740", "EX-1738", "EX-0188", "EX-1824", "EX-1880", "EX-1737"],
  ["EX-1811", "EX-1893", "EX-1897", "EX-0158", "EX-1746"],
];
// Abs sheet, circuit 1 (abs / lower back): pass · lower abs · crunch · back. 3 rounds, 30 s between exercises, 1 min after each round.
const C1: [string[], string][] = [
  [["EX-0670", "EX-0671", "EX-0771", "EX-0666", "EX-0667"], "5 each way"],
  [["EX-0739", "EX-0664", "EX-0663", "EX-0769", "EX-0737", "EX-1019"], "15"],
  [["EX-0726", "EX-0729", "EX-0651", "EX-0624", "EX-0661", "EX-0660"], "15"],
  [["EX-0614", "EX-0612", "EX-0613", "EX-0625", "EX-0626", "EX-0627"], "20 alternating"],
];
// Circuit 2 (obliques): 3 rounds, 15 s between exercises, 1 min after each round.
const C2: [string[], string][] = [
  [["EX-0730", "EX-0668", "EX-0646", "EX-0740"], "20"],
  [["EX-0751", "EX-1535", "EX-0642", "EX-0724", "EX-0748", "EX-0747"], "20"],
];
// Circuit 3 (planks): 3 rounds, 15 s between exercises, 1 min 30 after each round.
const C3: [string[], string][] = [
  [["EX-0628", "EX-0677", "EX-0678", "EX-0679", "EX-0605"], "10 each side"],
  [["EX-0630", "EX-0631", "EX-0632", "EX-0635", "EX-0690", "EX-0634", "EX-1524", "EX-0773"], "1 min"],
];
// Doses that differ from the slot's (the sheet's dose fits its own exercise).
const DOSE: Record<string, string> = { "EX-0747": "15 each side", "EX-0666": "10 each side", "EX-0667": "10 each side", "EX-0612": "15", "EX-0613": "15", "EX-0625": "15", "EX-0626": "15" };
const CIRCUITS = [{ list: C1, rest: 30, end: "1 min" }, { list: C2, rest: 15, end: "1 min" }, { list: C3, rest: 15, end: "1 min 30" }];
// Stretching sheet: hold 45 s breathing out calmly, 15 s to switch. Floor (hips, hamstrings, groin, glutes) · hip flexors · standing · upper body.
const STR: string[][] = [
  ["EX-1770", "EX-1828", "EX-1820", "EX-1827"],
  ["EX-1739", "EX-1831", "EX-1846", "EX-1849"],
  ["EX-1814", "EX-1832", "EX-1766", "EX-0189"],
  ["EX-1824", "EX-1836", "EX-1740", "EX-1880"],
  ["EX-1809", "EX-1823", "EX-1843", "EX-1851", "EX-1808"],
];

const dayNo = (d: string) => Math.floor(new Date(d + "T12:00:00Z").getTime() / 864e5);

/** Who gets the routine, and when. */
export function routineMode(v: AthleteData): "35plus" | "young" | null {
  if (v.onboarding?.weekMode === "custom") return null;
  const age = +v.profile?.age || 0;
  if (age >= 35) return "35plus";
  if (age >= 12 && competitive(String(v.profile?.level || ""))) return "young";
  return null;
}

/* Equipment, bans, injuries and heavy soreness today. */
function filter(v: AthleteData, d: string) {
  const gym = v.profile?.setup === "Full gym access", gear = (v.dayGear || {})[d] as { gym?: boolean; have?: string[] } | undefined;
  const has = new Set<string>(["None (bodyweight)", "Tennis court", "Stick or broom", "Towel", ...(gear?.have || v.onboarding?.equipment || [])]);
  if (has.has("Treadmill or bike")) { has.add("Bike"); has.add("Treadmill"); }
  const all = gym || gear?.gym;
  const ban = new Set<string>([...(v.coach?.ban || []), ...(v.dislikedEx || [])]);
  const off = new Set<string>((v.pains || []).map((p: { area: string }) => p.area));
  const ck = (v.checkins || {})[d];
  if (ck && (ck.sore ?? 0) >= 55) for (const z of ck.soreAreas || []) off.add(z);
  const recov = new Set<string>(v.injRecov || []);
  return (id: string) => {
    const e = exById(id) as ReturnType<typeof exById> & { also?: string; int?: string; imp?: string }; if (!e || !e.n || ban.has(id)) return false;
    if (!all && (!has.has(e.eq) || (e.also && e.also !== "None (bodyweight)" && !e.also.split(", ").every((x: string) => has.has(x))))) return false;
    const z = zoneOf(e.area);
    if (z && off.has(z)) return false;
    if (z && recov.has(z) && (e.int === "Hard" || e.imp === "High" || e.imp === "Medium")) return false;
    return true;
  };
}
const pick = (pool: string[], ok: (id: string) => boolean, seed: number, used: Set<string>) => {
  const c = pool.filter((id) => ok(id) && !used.has(id)); if (!c.length) return null;
  const id = c[seed % c.length]; used.add(id); return id;
};
const item = (id: string, sets: number, dose: string, rest?: number, extra: string[] = [], perSide = false): Item => ({ id, sets, dose, perSide, rest, extra });

function mobility(ok: (id: string) => boolean, seed: number, used: Set<string>, n = MOB.length): Item[] {
  return MOB.slice(0, n).map((p, k) => pick(p, ok, seed + k, used)).filter(Boolean)
    .map((id) => item(id!, 1, "10 slow, wide reps", undefined, ["Breathe out as you go deeper."]));
}
function circuit(c: (typeof CIRCUITS)[number], ok: (id: string) => boolean, seed: number, used: Set<string>, rounds = 3): Item[] {
  const out: Item[] = [];
  c.list.forEach(([p, dose], k) => { const id = pick(p, ok, seed + k, used); if (id) out.push(item(id, rounds, DOSE[id] || dose, c.rest)); });
  if (out.length) out[out.length - 1].extra = [`End of the round: rest ${c.end}, then go again (${rounds} rounds).`];
  return out;
}

/** Days without a workout: the full routine. Mobility, two of the three core circuits (rotating), and stretching every other day. */
export function routineFor(v: AthleteData, d: string): Session | null {
  if (!routineMode(v) || !getCat().length) return null;
  const ck = (v.checkins || {})[d];
  if (ck?.ill) return null;
  const ok = filter(v, d), n = dayNo(d), used = new Set<string>();
  const pair = [[0, 1], [1, 2], [0, 2]][n % 3];
  const warm = mobility(ok, n, used);
  const rs = rampStage(v, d), rounds = rs && rs.lv < 0 ? 2 : 3; // building up: 2 rounds
  const main = pair.flatMap((c) => circuit(CIRCUITS[c], ok, n, used, rounds));
  const cool = n % 2 === 0 ? STR.map((p, k) => pick(p, ok, n + k, used)).filter(Boolean).map((id) => item(id!, 1, "45 s hold", 15, ["Breathe out calmly. 15 s to switch."], true)) : [];
  if (!warm.length && !main.length) return null;
  const min = Math.round(warm.length * 1.2 + pair.length * 8 + cool.length * 1.5);
  return {
    date: d, seq: 0, type: "R", code: "R", lv: 0, name: cool.length ? "Mobility, core and stretching" : "Mobility and core", min,
    notes: ["No workout today: your daily mobility and core, light and steady."], warm, main, cool,
  };
}

/** Young competitive players on workout days: one core circuit added to the session (rotating). */
export function dailyCore(v: AthleteData, d: string, s: Session | null): Item[] {
  if (routineMode(v) !== "young" || !s || s.rest || s.code === "R" || !getCat().length) return [];
  const ok = filter(v, d), n = dayNo(d), used = new Set<string>([...s.warm, ...s.main, ...s.cool].map((x) => x.id));
  const rs = rampStage(v, d);
  return circuit(CIRCUITS[n % 3], ok, n, used, rs && rs.lv < 0 ? 2 : 3);
}
