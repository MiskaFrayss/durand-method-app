"use client";
import Avatar, { AVATARS } from "@/components/Avatar";
import PhotoEditor, { loadOriginal, type Crop } from "@/components/PhotoEditor";
import { uploadAvatar } from "@/lib/data";
import { useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { usePlayer, WEEK } from "@/components/playerContext";
import { PLAN_INFO, fmtDate } from "@/lib/plans";

export default function MyInfo() {
  const { a, href, preview, save, readOnly } = usePlayer();
  const fileRef = useRef<HTMLInputElement>(null);
  const [edit, setEdit] = useState<{ src: string; crop?: Crop; blob?: Blob; orig?: string } | null>(null);
  const [busy, setBusy] = useState(false), [moreAv, setMoreAv] = useState(false);
  type Photo = { kind: "photo"; src: string; orig?: string; crop?: Crop; at?: string };
  const photos: Photo[] = (a.data?.photos || []) as Photo[];
  const adjust = () => { const av = a.data?.avatar; if (av?.kind === "photo") setEdit({ src: av.orig || av.src, orig: av.orig || av.src, crop: av.orig ? av.crop : undefined }); };
  // New or re-framed photo: upload (original once, then the framed 512 px picture), use it, and keep it in "My photos" (last 12).
  async function savePhoto(out: Blob, crop: Crop) {
    const e = edit; setEdit(null); if (!e) return; setBusy(true);
    try {
      const orig = e.blob ? await uploadAvatar(e.blob) : e.orig, src = await uploadAvatar(out);
      const p: Photo = { kind: "photo", src, orig, crop, at: new Date().toISOString() };
      save((x) => { x.avatar = p; x.photos = [p, ...((x.photos || []) as Photo[]).filter((y) => y.orig !== orig)].slice(0, 12); }, { quiet: true });
    } catch (er) { alert(String((er as Error).message)); } finally { setBusy(false); if (e.blob) URL.revokeObjectURL(e.src); }
  }
  const { profile, signOut } = useAuth();
  const d = a.data || {}, ob = d.onboarding || {};
  const wk = ob.week || {};
  const fitDays = WEEK.filter((w) => (wk[w]?.fitness ?? 0) > 0);

  function download() {
    const blob = new Blob([JSON.stringify({ player: { name: `${a.first_name} ${a.last_name}`.trim(), email: a.email, plan: a.plan }, file: d }, null, 2)], { type: "application/json" });
    const u = URL.createObjectURL(blob);
    const l = document.createElement("a"); l.href = u; l.download = "durand-method-my-data.json"; l.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  }

  return (
    <>
      <h1 className="phello">My info</h1>
      <div className="pcard">
        <div className="prow"><span>Name</span><span>{[a.first_name || d.contact?.firstName, a.last_name || d.contact?.lastName].filter(Boolean).join(" ") || "–"}</span></div>
        <div className="prow"><span>Email</span><span>{a.email || "–"}</span></div>
        {profile?.role === "parent" && <div className="prow"><span>Signed in as</span><span>Parent ({profile.email})</span></div>}
        <div className="prow"><span>Age</span><span>{d.profile?.age ?? "–"}</span></div>
        <div className="prow"><span>Level</span><span>{d.profile?.level || "–"}</span></div>
      </div>
      {/* Tests live here now (no bottom tab, Phil Dec 31): results once sent, otherwise the way back into the tests. */}
      {d.baseline?.status === "submitted" || d.baseline?.status === "approved" ? (
        <div className="pcard">
          <h3>My test results</h3>
          <p className="phelp" style={{ margin: "4px 0 10px" }}>Scores by quality, compared with players your age{d.baseline?.coachNote ? ", and Sébastien's note" : ""}.</p>
          <Link className="btn btn-ghostd btn-sm" href={href("/me/tests")}>See my results</Link>
        </div>
      ) : (
        <div className="pcard">
          <h3>My tests</h3>
          <p className="phelp" style={{ margin: "4px 0 10px" }}>Your fitness tests: Sébastien builds your program from them.</p>
          <Link className="btn btn-ball btn-sm" href={href("/me/tests")}>Go to my tests</Link>
        </div>
      )}
      <div className="pcard">
        <h3>My program</h3>
        <div className="prow"><span>Program</span><span><b>{a.plan !== "baseline" && a.status !== "cancelled" ? PLAN_INFO[a.plan].name : "Baseline only"}</b></span></div>
        <div className="prow"><span>Status</span><span>{a.status === "paused" ? `Paused until ${fmtDate(a.membership?.pausedUntil)}` : a.membership?.cancelAt ? `Cancels ${fmtDate(a.membership.cancelAt)}` : a.status === "cancelled" ? "Cancelled" : a.plan === "baseline" ? "Tests only" : "Active"}</span></div>
        {a.plan !== "baseline" && a.status === "active" && <div className="prow"><span>Next billing</span><span>{fmtDate(a.membership?.renewsOn)}</span></div>}
        {a.membership?.pendingPlan && <div className="prow"><span>Change</span><span>{PLAN_INFO[a.membership.pendingPlan].name} from {fmtDate(a.membership.renewsOn)}</span></div>}
        <Link className={`btn ${a.plan === "baseline" || a.status === "cancelled" ? "btn-ball" : "btn-ghostd"} btn-sm`} style={{ marginTop: 12 }} href={href("/me/plan")}>
          {a.plan === "baseline" || a.status === "cancelled" ? "Get my program" : "Upgrade, downgrade, pause or cancel"}
        </Link>
      </div>
      <div className="pcard">
        <h3>Your set-up</h3>
        <div className="prow"><span>Courts</span><span>{Object.entries(ob.surfaces || {}).filter(([, v]) => +(v as number) > 0).map(([k, v]) => `${k} ${v}%`).join(" · ") || "–"}</span></div>
        <div className="prow"><span>Fitness days</span><span>{ob.weekMode === "recommended" ? "Sébastien's plan · " : ""}{fitDays.length ? fitDays.map((w) => `${w} ${wk[w].fitness}′`).join(" · ") : "–"}</span></div>
        <div className="prow"><span>Where</span><span>{ob.where || "–"}</span></div>
        <div className="prow"><span>Tournaments</span><span>{(ob.tournaments || []).length || "–"}</span></div>
        <Link className="btn btn-ghostd btn-sm" style={{ marginTop: 12 }} href={href("/me/start")}>{ob.done ? "Edit my set-up" : "Set up my profile"}</Link>
      </div>
      <div className="pcard">
        <h3>Your data</h3>
        <p className="phelp" style={{ marginBottom: 10 }}>Only you, Sébastien and Phil can see it. Download a copy anytime; to delete your account, email us.</p>
        <button className="btn btn-ghostd btn-sm" onClick={download}>Download my data</button>
      </div>
      <div className="pcard">
        <h3>My picture</h3>
        <div className="avpick">
          {/* Tap the picture to adjust it (photo) or to pick a new photo. */}
          <button type="button" className="avtap" disabled={readOnly || busy} aria-label={d.avatar?.kind === "photo" ? "Adjust my photo" : "Upload a photo"}
            onClick={() => (d.avatar?.kind === "photo" ? adjust() : fileRef.current?.click())}>
            <Avatar avatar={d.avatar} name={a.first_name || "?"} size={72} /><em aria-hidden="true">✎</em>
          </button>
          <div style={{ display: "grid", gap: 6 }}>
            <button type="button" className="btn btn-ghostd btn-sm" disabled={readOnly || busy} onClick={() => fileRef.current?.click()}>{busy ? "Saving…" : "📷 Upload a photo"}</button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { const b = await loadOriginal(f); setEdit({ src: URL.createObjectURL(b), blob: b }); } catch (er) { alert(String((er as Error).message)); } }} />
            {d.avatar?.kind === "photo" && <button type="button" className="plink" disabled={readOnly} onClick={adjust}>Adjust</button>}
            {d.avatar && <button type="button" className="plink" disabled={readOnly} onClick={() => save((x) => { delete x.avatar; }, { quiet: true })}>Remove</button>}
          </div>
        </div>
        {edit && <PhotoEditor src={edit.src} crop={edit.crop} onCancel={() => setEdit(null)} onSave={savePhoto} />}
        {photos.length > 0 && <>
          <p className="phelp" style={{ margin: "0 0 6px" }}>My photos</p>
          <div className="avgrid" style={{ marginBottom: 12 }}>
            {photos.map((p) => (
              <button key={p.src} type="button" aria-label="Use this photo" aria-pressed={d.avatar?.kind === "photo" && d.avatar.src === p.src} disabled={readOnly}
                onClick={() => save((x) => { x.avatar = { ...p }; }, { quiet: true })}><Avatar avatar={p} name="" size={34} /></button>))}
          </div>
        </>}
        <p className="phelp" style={{ margin: "0 0 6px" }}>Avatars</p>
        <div className="avgrid">
          {AVATARS.slice(0, moreAv ? AVATARS.length : 16).map((x) => (
            <button key={x.v} type="button" aria-label={`Avatar ${x.v}`} aria-pressed={d.avatar?.kind === "emoji" && d.avatar.v === x.v} disabled={readOnly}
              onClick={() => save((y) => { y.avatar = { kind: "emoji", v: x.v, bg: x.bg }; }, { quiet: true })}><Avatar avatar={{ kind: "emoji", ...x }} name="" size={34} /></button>))}
        </div>
        <button type="button" className="plink" style={{ marginTop: 8 }} onClick={() => setMoreAv(!moreAv)}>{moreAv ? "Fewer avatars" : `More avatars (${AVATARS.length})`}</button>
      </div>
      <div className="pcard">
        <h3>Community</h3>
        <label className="prow" style={{ cursor: "pointer" }}>
          <span>Show me in Community<br /><small className="pmuted">First name, last initial, age group, streak and test results</small></span>
          <input type="checkbox" checked={d.privacy?.community !== false} disabled={readOnly} onChange={(e) => { const on = e.target.checked; save((x) => { x.privacy = { ...(x.privacy || {}), community: on }; }, { quiet: true }); }} />
        </label>
      </div>
      {!preview && <p style={{ textAlign: "center", marginTop: 20 }}><button className="plink" onClick={signOut}>Sign out</button></p>}
    </>
  );
}
