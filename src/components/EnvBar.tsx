"use client";
import { APP_ENV } from "@/lib/supabase";
import { useAuth } from "./AuthProvider";

/* Yellow strip on everything that isn't the live app, so test and live are never confused. */
export function EnvBar() {
  const { demo } = useAuth();
  if (APP_ENV === "live" && !demo) return null;
  return (
    <div className="envbar">
      {demo ? "DEMO MODE · sample players, nothing is saved · connect Supabase to use real logins" : "TEST ENVIRONMENT · test data only"}
    </div>
  );
}
