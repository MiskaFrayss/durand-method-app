/* Feet/inches or meters, per player. Results are always STORED in metric (cm, kg, km/h);
   this only changes what the player sees, types and hears. */
import type { AthleteData } from "./athlete";
import type { TestDef } from "./tests";

export type Units = "imperial" | "metric";

/** The player's choice, or a default from their country (US → feet/inches). */
export function unitsOf(d: AthleteData | undefined): Units {
  const u = d?.profile?.units;
  if (u === "imperial" || u === "metric") return u;
  const c = d?.contact?.country;
  return !c || c === "United States" ? "imperial" : "metric";
}

type Fam = "cm" | "kg" | "kmh" | null;
const fam = (t: TestDef): Fam => {
  const u = t.unit || "";
  if (/^cm/.test(u)) return "cm";
  if (/^kg/.test(u)) return "kg";
  if (/km\/h/.test(u)) return "kmh";
  return null;
};
const R = (v: number, step: number) => +(Math.round(v / step) * step).toFixed(2);

/** The unit label to show for a test, e.g. "in from wall" / "lb × 10 reps". */
export function unitLabel(t: TestDef, u: Units) {
  if (u === "metric" || !t.unit) return t.unit || "";
  return t.unit.replace(/^cm/, "in").replace(/^kg/, "lb").replace("km/h", "mph");
}
/** Stored metric value → what the player sees. */
export function toShown(t: TestDef, v: number, u: Units) {
  if (u === "metric") return v;
  const f = fam(t);
  return f === "cm" ? R(v / 2.54, 0.5) : f === "kg" ? R(v * 2.2046, 1) : f === "kmh" ? R(v / 1.609, 0.1) : v;
}
/** What the player typed → stored metric value. */
export function fromShown(t: TestDef, v: number, u: Units) {
  if (u === "metric") return v;
  const f = fam(t);
  return f === "cm" ? R(v * 2.54, 0.5) : f === "kg" ? R(v / 2.2046, 0.5) : f === "kmh" ? R(v * 1.609, 0.1) : v;
}

const ftIn = (cm: number) => {
  const inch = Math.round(cm / 2.54);
  if (inch < 36) return `${inch} inches`;
  const ft = Math.floor(inch / 12), r = inch % 12;
  return r ? `${ft} feet ${r} inches` : `${ft} feet`;
};
const num = "(\\d+(?:\\.\\d+)?)";

/** Rewrites metric amounts inside a sentence (instructions, spoken results) for imperial players. */
export function unitText(s: string, u: Units) {
  if (u === "metric" || !s) return s;
  return s
    // ranges in meters: "2–3 m", "4-5 m"
    .replace(new RegExp(`${num}\\s*[–-]\\s*${num}\\s*m\\b`, "g"), (_, a, b) => `${Math.round(+a * 3.281)}–${Math.round(+b * 3.281)} feet`)
    .replace(new RegExp(`${num}\\s*(?:m|meters?)\\b(?!\\w)`, "g"), (_, a) => `${Math.round(+a * 3.281)} feet`)
    .replace(new RegExp(`${num}\\s*[–-]\\s*${num}\\s*cm\\b`, "g"), (_, a, b) => `${Math.round(+a / 2.54)}–${Math.round(+b / 2.54)} inches`)
    .replace(new RegExp(`${num}\\s*(?:cm|centimeters?)\\b`, "g"), (_, a) => ftIn(+a))
    .replace(new RegExp(`${num}\\s*km\\/h`, "g"), (_, a) => `${Math.round(+a / 1.609 * 10) / 10} mph`)
    .replace(new RegExp(`${num}\\s*kg\\b`, "g"), (_, a) => `${Math.round(+a * 2.2046)} lb`);
}

/** Like resultText() in tests.ts, in the player's units (each side converted). */
export function resultShown(t: TestDef, r: Record<string, unknown> | undefined, u: Units) {
  if (!r) return "–";
  const fmt = (v: unknown) => (v === "" || v == null ? "–" : t.type === "score" ? (t.scale?.[+(v as number)] ?? String(v)) : String(toShown(t, +(v as number), u)));
  const lab = t.type === "score" ? "" : ` ${unitLabel(t, u).split(" (")[0]}`;
  return t.sides ? `R ${fmt(r.R)} · L ${fmt(r.L)}${lab}` : `${fmt(r.x)}${lab}`;
}
