/* What each program includes (V1 memberships table) and display helpers for the player's membership. */
import type { Plan } from "./athlete";

export const PLAN_INFO: Record<Plan, { name: string; rank: number; tagline: string; includes: string[] }> = {
  baseline: { name: "Baseline only", rank: 0, tagline: "The full fitness test, your results and progress.",
    includes: ["Baseline tests and results", "Progress and growth tracking", "Call request", "My info, data download"] },
  rally: { name: "Rally", rank: 1, tagline: "Your personal program, built by Sébastien from your tests.",
    includes: ["Everything in Baseline", "Personal program and session log", "Effort and soreness checks (24 h / 48 h)", "Tournament mode"] },
  match_play: { name: "Match Play", rank: 2, tagline: "Rally, plus re-tests anytime and Sébastien's tips.",
    includes: ["Everything in Rally", "Re-test anytime", "Tips from Sébastien"] },
  tour: { name: "Tour", rank: 3, tagline: "The full follow-up: daily check-in and video analysis. Limited spots.",
    includes: ["Everything in Match Play", "Daily check-in that adapts your sessions", "Video analysis by Sébastien", "Sébastien's personal follow-up"] },
};
export const PROGRAMS: Plan[] = ["rally", "match_play", "tour"];

export const fmtDate = (iso?: string) => iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "–";

export function priceText(prices: Record<string, number> | undefined, p: Plan) {
  const v = prices?.[p];
  return v && v > 0 ? `$${v}/month` : "Test mode · no payment";
}

/** Pauses used in the last 12 months (max 2). */
export function pausesUsed(history: { at: string; action: string }[] = []) {
  const yearAgo = Date.now() - 365 * 864e5;
  return history.filter((h) => h.action === "pause" && new Date(h.at).getTime() > yearAgo).length;
}
