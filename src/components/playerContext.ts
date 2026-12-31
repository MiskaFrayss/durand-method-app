"use client";
import { createContext, useContext } from "react";
import type { Athlete, AthleteData } from "@/lib/athlete";

export interface PlayerData {
  a: Athlete;
  /** Change part of the athlete file and save it. */
  /** quiet: don't show the "your session changed" pop-up (the screen explains it itself). */
  save: (fn: (d: AthleteData) => void, opts?: { quiet?: boolean }) => Promise<void>;
  saving: "" | "saving" | "saved" | "error";
  /** Staff looking at a player's screens. */
  preview: boolean;
  readOnly: boolean;
  /** Link inside the player app (keeps the preview on). */
  href: (path: string) => string;
  /** Replace plan / status / membership after a membership change made on the server. */
  setMembership: (x: Pick<Athlete, "plan" | "status" | "membership">) => void;
}
export const PlayerCtx = createContext<PlayerData | null>(null);
export const usePlayer = () => useContext(PlayerCtx)!;

export const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const dowOf = (ymd: string) => DOW[new Date(ymd + "T12:00:00").getDay()];

export const SURFACES = ["Hard", "Clay", "Grass", "Indoor hard", "Carpet"] as const;
export const EQUIPMENT = ["Dumbbells", "Kettlebell", "Resistance bands", "Swiss ball", "Bench", "Plyo box or step", "Bosu or balance pad",
  "Suspension straps", "Mini hurdles", "Cones or agility ladder", "Foam roller", "Stick or broom", "Medicine ball", "Jump rope",
  "Pull-up bar", "Barbell", "Gym machine", "Bike", "Treadmill", "Tennis court"];
/** Older answers had one "Treadmill or bike" item (split Dec 31). */
export const normGear = (L: string[]) => [...new Set(L.flatMap((x) => (x === "Treadmill or bike" ? ["Bike", "Treadmill"] : [x])))];
export const ZONES = ["Neck", "Shoulders", "Upper back", "Chest", "Arms", "Elbows / wrists", "Abs / core", "Lower back",
  "Glutes / hips", "Adductors", "Quads", "Hamstrings", "Knees", "Calves", "Ankles / feet"];
export const MOODS: [string, string][] = [["😄", "Great"], ["🙂", "Good"], ["🙁", "Low"], ["😞", "Bad"]];

/* What each plan includes (V1 membership table). */
export function can(a: Athlete, f: "program" | "retest" | "tips" | "checkin" | "video") {
  const p = a.plan;
  if (f === "program") return p !== "baseline";
  if (f === "retest" || f === "tips") return p === "match_play" || p === "tour";
  if (f === "checkin") return p !== "baseline"; // morning check for every program plan (V1); daily volume adaptation stays Tour-only (engine)
  return p === "tour";
}
