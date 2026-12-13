"use client";
import { APP_ENV, SETUP_PROBLEM } from "@/lib/supabase";
import { useAuth } from "./AuthProvider";

/* Yellow strip on everything that isn't the live app, so test and live are never confused. */
export function EnvBar() {
  const { demo } = useAuth();
  if (SETUP_PROBLEM) return <div className="envbar" style={{ background: "#c8372d", color: "#fff" }}>SETUP PROBLEM · {SETUP_PROBLEM} Showing demo data until it&apos;s fixed.</div>;
  if (APP_ENV === "live" && !demo) return null;
  return (
    <div className="envbar">
      {demo ? "DEMO MODE · sample players, nothing is saved · connect Supabase to use real logins" : "TEST ENVIRONMENT · test data only"}
    </div>
  );
}
