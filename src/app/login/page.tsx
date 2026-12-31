"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { Brand } from "@/components/Logo";

type Mode = "signin" | "signup" | "link" | "forgot";

export default function Login() {
  const { ready, profile, demo } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => { if (ready && profile) router.replace("/"); }, [ready, profile, router]);
  // Shareable sign-up link: /login?signup=1 opens straight on "Create your account".
  useEffect(() => { if (new URLSearchParams(window.location.search).get("signup")) setMode("signup"); }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) { router.replace("/coach"); return; }
    setBusy(true); setMsg(null);
    const origin = window.location.origin;
    try {
      if (mode === "signin") {
        // A login without "@" (test players, e.g. "sofia52") signs in as <login>@durand.test.
        const id = email.trim().toLowerCase();
        const { error } = await supabase.auth.signInWithPassword({ email: id.includes("@") ? id : `${id}@durand.test`, password });
        if (error) throw error;
        router.replace("/");
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: origin, data: { full_name: name } } });
        if (error) throw error;
        if (data.session) router.replace("/");
        else setMsg({ ok: true, text: "Check your email to confirm your account, then come back and sign in." });
      } else if (mode === "link") {
        const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: origin, shouldCreateUser: false } });
        if (error) throw error;
        setMsg({ ok: true, text: "We sent you a sign-in link. Open it on this device." });
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: origin + "/reset" });
        if (error) throw error;
        setMsg({ ok: true, text: "If that email has an account, a reset link is on its way." });
      }
    } catch (err) {
      setMsg({ ok: false, text: friendly((err as Error).message) });
    }
    setBusy(false);
  }

  const titles: Record<Mode, [string, string, string]> = {
    signin: ["Sign in", "Welcome back.", "Sign in"],
    signup: ["Create your account", "Your email and a password. You'll go straight into the app.", "Create account"],
    link: ["Email me a link", "No password needed: we email you a one-tap sign-in link.", "Send link"],
    forgot: ["Reset password", "We'll email you a link to choose a new one.", "Send reset link"],
  };
  const [title, sub, cta] = titles[mode];

  return (
    <div className="authwrap">
      <div className="authcard">
        <Brand />
        <div className="panel">
          <h1>{title}</h1>
          <p className="sub">{demo ? "Demo mode: no account needed. Click below to open the coach dashboard with sample players." : sub}</p>
          <form onSubmit={submit}>
            {!demo && mode === "signup" && (
              <div className="field"><label className="label" htmlFor="n">Your name</label>
                <input id="n" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required /></div>
            )}
            {!demo && (
              <div className="field"><label className="label" htmlFor="e">{mode === "signin" ? "Email or login" : "Email"}</label>
                <input id="e" className="input" type={mode === "signin" ? "text" : "email"} inputMode="email" autoCapitalize="off" autoCorrect="off" spellCheck={false}
                  value={email} onChange={(e) => setEmail(e.target.value)} autoComplete={mode === "signin" ? "username" : "email"} required /></div>
            )}
            {!demo && (mode === "signin" || mode === "signup") && (
              <div className="field"><label className="label" htmlFor="p">Password</label>
                <input id="p" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={mode === "signup" ? 8 : undefined} required /></div>
            )}
            <div className="field" style={{ marginTop: 18 }}>
              <button className="btn btn-ball" disabled={busy}>{demo ? "Open the demo" : busy ? "One moment…" : cta}</button>
            </div>
          </form>
          {msg && <p className={`msg ${msg.ok ? "ok" : "err"}`}>{msg.text}</p>}
          {!demo && (
            <div className="links">
              {mode === "signin" ? (
                <>
                  <button type="button" onClick={() => setMode("link")}>Email me a link</button>
                  <button type="button" onClick={() => setMode("forgot")}>Forgot password?</button>
                  <button type="button" onClick={() => setMsg({ ok: true, text: "Your login is the email you used when you created your account. Can't remember which one? Email us and we'll find it for you." })}>Forgot login?</button>
                </>
              ) : (
                <button type="button" onClick={() => setMode("signin")}>Back to sign in</button>
              )}
            </div>
          )}
        </div>
        {!demo && mode !== "signup" && (
          <p style={{ textAlign: "center", marginTop: 18, fontSize: 14, color: "var(--muted-dark)" }}>
            New here? <button type="button" onClick={() => setMode("signup")} style={{ background: "none", border: 0, color: "var(--ball)", textDecoration: "underline", padding: 0 }}>Create your account</button>
          </p>
        )}
      </div>
    </div>
  );
}

function friendly(m: string) {
  if (/invalid login/i.test(m)) return "That login and password don't match. Try again or reset your password.";
  if (/not confirmed/i.test(m)) return "Please confirm your email first: check your inbox for our link.";
  if (/already registered/i.test(m)) return "That email already has an account. Sign in instead.";
  if (/rate limit/i.test(m)) return "Too many emails sent in a short time. Wait a few minutes and try again.";
  if (/signups not allowed|user not found/i.test(m)) return "We couldn't find an account with that email.";
  return m;
}
