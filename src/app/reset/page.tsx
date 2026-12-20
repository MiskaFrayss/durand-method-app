"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { Brand } from "@/components/Logo";

export default function Reset() {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    const { data: u, error } = await supabase.auth.updateUser({ password: pw });
    if (!error && u.user) await supabase.from("profiles").update({ must_change_pw: false }).eq("id", u.user.id);
    setBusy(false);
    if (error) setMsg({ ok: false, text: error.message });
    else { setMsg({ ok: true, text: "Password updated. Taking you in…" }); setTimeout(() => router.replace("/"), 1200); }
  }

  return (
    <div className="authwrap">
      <div className="authcard">
        <Brand />
        <div className="panel">
          <h1>New password</h1>
          <p className="sub">At least 8 characters.</p>
          <form onSubmit={submit}>
            <div className="field"><label className="label" htmlFor="p">New password</label>
              <input id="p" className="input" type="password" minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" required /></div>
            <div className="field" style={{ marginTop: 18 }}><button className="btn btn-ball" disabled={busy}>Save password</button></div>
          </form>
          {msg && <p className={`msg ${msg.ok ? "ok" : "err"}`}>{msg.text}</p>}
        </div>
      </div>
    </div>
  );
}
