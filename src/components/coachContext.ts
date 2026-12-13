"use client";
import { createContext, useContext } from "react";
import type { Alert, Athlete, Lead } from "@/lib/athlete";

export interface CoachData {
  athletes: Athlete[]; leads: Lead[]; settings: Record<string, unknown>;
  alerts: Alert[]; loading: boolean; error: string; showTest: boolean;
  setShowTest: (v: boolean) => void; reload: () => Promise<void>;
}
export const CoachCtx = createContext<CoachData | null>(null);
export const useCoach = () => useContext(CoachCtx)!;
