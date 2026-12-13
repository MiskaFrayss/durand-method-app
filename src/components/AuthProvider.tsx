"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import type { Profile } from "@/lib/athlete";

interface AuthState {
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  demo: boolean;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState>({ ready: false, session: null, profile: null, demo: false, signOut: async () => {} });
export const useAuth = () => useContext(Ctx);

const DEMO_PROFILE: Profile = { id: "demo", email: "demo@durandmethod.com", full_name: "Phil (demo)", role: "admin" };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!supabase);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(supabase ? null : DEMO_PROFILE);
  /* Everything depends on who is signed in, so nothing renders until the browser takes over. */
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (!supabase) return;
    const sb = supabase;
    let alive = true;
    async function load(s: Session | null) {
      setSession(s);
      if (!s) { setProfile(null); setReady(true); return; }
      const { data } = await sb.from("profiles").select("id,email,full_name,role").eq("id", s.user.id).maybeSingle();
      if (!alive) return;
      setProfile((data as Profile) ?? { id: s.user.id, email: s.user.email ?? "", full_name: null, role: "player" });
      setReady(true);
    }
    sb.auth.getSession().then(({ data }) => load(data.session));
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => { load(s); });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);

  const signOut = async () => {
    if (supabase) await supabase.auth.signOut();
    window.location.href = "/login";
  };

  if (!mounted) return null;
  return <Ctx.Provider value={{ ready, session, profile, demo: !supabase, signOut }}>{children}</Ctx.Provider>;
}
