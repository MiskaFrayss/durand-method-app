"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";

/* Sends everyone to the right place: staff → coach dashboard, players and parents → their app. */
export default function Home() {
  const { ready, profile } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!ready) return;
    if (!profile) router.replace("/login");
    else if (profile.role === "admin" || profile.role === "coach") router.replace("/coach");
    else router.replace("/me");
  }, [ready, profile, router]);
  return <div className="center">Loading…</div>;
}
