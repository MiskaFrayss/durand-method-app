"use client";
import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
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
      const { data } = await sb.from("profiles").select("id,email,full_name,role,must_change_pw").eq("id", s.user.id).maybeSingle();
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
  const mustChange = !!session && !!profile?.must_change_pw;
  return <Ctx.Provider value={{ ready, session, profile, demo: !supabase, signOut }}>
    {mustChange ? <NewPasswordGate onDone={() => setProfile((p) => (p ? { ...p, must_change_pw: false } : p))} /> : children}
  </Ctx.Provider>;
}

/* Signed in with a temporary password the admin set: choose your own before going on. */
function NewPasswordGate({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState(""), [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    if (pw !== pw2) { setMsg("The two passwords don't match."); return; }
    setBusy(true); setMsg("");
    const { data: u, error } = await supabase.auth.updateUser({ password: pw });
    if (error) { setBusy(false); setMsg(error.message); return; }
    if (u.user) await supabase.from("profiles").update({ must_change_pw: false }).eq("id", u.user.id);
    setBusy(false); onDone();
  }
  return (
    <div className="authwrap">
      <div className="authcard">
        <div className="panel">
          <h1>Choose your password</h1>
          <p className="sub">You signed in with a temporary password. Pick your own to continue (at least 8 characters). Only you will know it.</p>
          <form onSubmit={submit}>
            <div className="field"><label className="label" htmlFor="np1">New password</label>
              <input id="np1" className="input" type="password" minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" required /></div>
            <div className="field"><label className="label" htmlFor="np2">Type it again</label>
              <input id="np2" className="input" type="password" minLength={8} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" required /></div>
            <div className="field" style={{ marginTop: 18 }}><button className="btn btn-ball" disabled={busy}>{busy ? "Saving…" : "Save and continue"}</button></div>
          </form>
          {msg && <p className="msg err">{msg}</p>}
        </div>
      </div>
    </div>
  );
}
