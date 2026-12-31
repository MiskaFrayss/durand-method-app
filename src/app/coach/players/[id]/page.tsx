"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { useCoach } from "@/components/coachContext";
import { getAthlete, updateAthlete, listNotes, addNote, testLogin, sendPasswordReset, setTempPassword, removePlayer, type TestLogin } from "@/lib/data";
import {
  PLANS, planLabel, fullName, initials, athleteAlerts, lastActivity, ago, daysBetween, today,
  type Athlete, type Note, type Plan,
} from "@/lib/athlete";
import { readinessInfo } from "@/lib/readiness";
import { injuriesOf, type Injury } from "@/lib/injuries";
import { Trend } from "@/components/Trend";
import { CoachProgram } from "@/components/CoachProgram";
import { TESTS, ALL_TESTS, rateTest, resultText, progress, draftNote, RATING_LABEL, testById, type Rating } from "@/lib/tests";
import { postureNotes } from "@/lib/pose";

const TABS = [["profile", "Profile"], ["tests", "Tests"], ["program", "Program"], ["checkins", "Check-ins"], ["videos", "Videos"], ["notes", "Private notes"]] as const;
type Tab = (typeof TABS)[number][0];

export default function PlayerPage() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const { reload } = useCoach();
  const [a, setA] = useState<Athlete | null | undefined>(undefined);
  const [notes, setNotes] = useState<Note[]>([]);
  const [tab, setTab] = useState<Tab>("profile");
  const [saving, setSaving] = useState("");

  const load = useCallback(async () => {
    const [x, n] = await Promise.all([getAthlete(id), listNotes(id)]);
    setA(x); setNotes(n);
  }, [id]);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab") as Tab | null;
    if (t && TABS.some(([k]) => k === t)) setTab(t);
    load().catch(() => setA(null));
  }, [load]);

  async function save(patch: Partial<Athlete>, label = "Saved") {
    if (!a) return;
    setSaving("Saving…");
    try { await updateAthlete(a.id, patch); await load(); await reload(); setSaving(label); }
    catch (e) { setSaving("Couldn't save: " + (e as Error).message); }
    setTimeout(() => setSaving(""), 2500);
  }
  /* Change one part of the athlete file without touching the rest. */
  const saveData = (fn: (d: Athlete["data"]) => void, label?: string) => {
    if (!a) return;
    const d = JSON.parse(JSON.stringify(a.data || {}));
    fn(d);
    return save({ data: d }, label);
  };

  if (a === undefined) return <div className="page"><div className="card empty">Loading…</div></div>;
  if (a === null) return <div className="page"><Link className="back" href="/coach/players">← Players</Link><div className="card empty">Player not found.</div></div>;

  const d = a.data || {}, alerts = athleteAlerts(a);
  const alertTabs = new Set(alerts.map((x) => x.tab));
  const isAdmin = profile?.role === "admin";

  return (
    <div className="page">
      <Link className="back" href="/coach/players">← Players</Link>
      <div className="phead">
        <span className="avatar lg">{initials(a)}</span>
        <div>
          <h1>{fullName(a)}</h1>
          <div className="meta">
            <span className={`pill ${a.plan}`}>{planLabel(a.plan)}</span>
            {a.status !== "active" && <span className="pill orange">{a.status}</span>}
            {a.is_test && <span className="pill test">TEST</span>}
            <span className="muted" style={{ fontSize: 13 }}>
              {[d.profile?.age ? `${d.profile.age} y` : "", d.profile?.gender, d.profile?.level, `last active ${ago(lastActivity(a))}`].filter(Boolean).join(" · ")}
            </span>
          </div>
        </div>
        <div className="actions">
          {saving && <span className="muted" style={{ fontSize: 13, alignSelf: "center" }}>{saving}</span>}
          <Link className="btn btn-ghost btn-sm" href={`/me?as=${a.id}`}>Open player view</Link>
          {a.email && <a className="btn btn-ghost btn-sm" href={`mailto:${a.email}`}>Email</a>}
          {isAdmin && <RemoveButton a={a} />}
        </div>
      </div>

      {isAdmin && <LoginCard a={a} />}

      {alerts.length > 0 && (
        <div className="card" style={{ marginBottom: 18, borderColor: alerts.some((x) => x.urgency === "red") ? "#f0c9c5" : undefined }}>
          {alerts.map((x, i) => (
            <div key={i} style={{ display: "flex", gap: 10, alignItems: "baseline", padding: "3px 0" }}>
              <span className={`pill ${x.urgency}`}>{x.urgency === "red" ? "Late" : "To do"}</span>
              <span><b>{x.what}</b>{x.detail ? <span className="muted"> · {x.detail}</span> : null}</span>
              {x.tab && <button className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }} onClick={() => setTab(x.tab as Tab)}>Open</button>}
            </div>
          ))}
        </div>
      )}

      <div className="tabs" role="tablist">
        {TABS.map(([k, l]) => (
          <button key={k} role="tab" className="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            {l}{alertTabs.has(k) && <span className="dot" />}
          </button>
        ))}
      </div>

      {tab === "profile" && <ProfileTab a={a} isAdmin={isAdmin} save={save} />}
      {tab === "tests" && <TestsTab a={a} saveData={saveData} />}
      {tab === "program" && <CoachProgram a={a} saveData={saveData} />}
      {tab === "checkins" && <CheckinsTab a={a} />}
      {tab === "videos" && <VideosTab a={a} saveData={saveData} />}
      {tab === "notes" && <NotesTab notes={notes} onAdd={async (b) => { await addNote(a.id, b, profile?.full_name || profile?.email || "Coach"); setNotes(await listNotes(a.id)); }} />}
    </div>
  );
}

/* ---------- Profile ---------- */
function ProfileTab({ a, isAdmin, save }: { a: Athlete; isAdmin: boolean; save: (p: Partial<Athlete>, l?: string) => void }) {
  const d = a.data || {}, ob = d.onboarding || {}, surf = ob.surfaces || {}, tours = (ob.tournaments || []) as { name?: string; date?: string; surface?: string; priority?: string }[];
  const upcoming = tours.filter((t) => t.date && t.date >= today()).sort((x, y) => (x.date! < y.date! ? -1 : 1));
  return (
    <div className="grid cols-2">
      <div className="card">
        <h2>Player</h2>
        <dl className="kv">
          <dt>Email</dt><dd>{a.email || "–"}</dd>
          {a.parent_email && <><dt>Parent</dt><dd>{a.parent_email}</dd></>}
          <dt>Age</dt><dd>{d.profile?.age ?? "–"}</dd>
          <dt>Gender</dt><dd>{d.profile?.gender ?? "–"}</dd>
          <dt>Level</dt><dd>{d.profile?.level ?? "–"}</dd>
          <dt>Plays</dt><dd>{d.profile?.hand ?? "–"}</dd>
          {d.growth?.stage && <><dt>Growth</dt><dd>{d.growth.stage}{d.growth.heightTracking?.nextMeasureDue ? ` · next height check ${d.growth.heightTracking.nextMeasureDue}` : ""}</dd></>}
          <dt>Before joining</dt><dd>{ob.before?.freq ? `${ob.before.freq}${ob.before.since ? ` · ${ob.before.since.toLowerCase()}` : ""}${ob.before.kinds?.length ? ` · ${ob.before.kinds.join(", ").toLowerCase()}` : ""}` : "–"}</dd>
          <dt>Set-up</dt><dd>{ob.done ? `Done ${ob.completedAt ? "on " + ob.completedAt : ""}` : <span className="pill orange">Not finished</span>}</dd>
          <dt>Joined</dt><dd>{(d.createdAt || a.created_at || "").slice(0, 10)}</dd>
        </dl>
      </div>
      <div className="card">
        <h2>Tennis</h2>
        <dl className="kv">
          <dt>Courts</dt><dd>{Object.keys(surf).length ? Object.entries(surf).map(([k, v]) => `${k} ${v}%`).join(" · ") : "–"}</dd>
          <dt>Next tournaments</dt>
          <dd>{upcoming.length ? upcoming.slice(0, 4).map((t, i) => <div key={i}>{t.date} · {t.name || "Tournament"} · {t.surface}{t.priority ? ` · ${t.priority}` : ""} <span className="muted">(in {daysBetween(today(), t.date!)} d)</span></div>) : "None entered"}</dd>
        </dl>
      </div>
      <div className="card">
        <h2>Membership</h2>
        <div className="grid cols-2">
          <div>
            <label className="label" htmlFor="pl">Plan</label>
            <select id="pl" className="select" value={a.plan} disabled={!isAdmin} onChange={(e) => save({ plan: e.target.value as Plan }, "Plan changed")}>
              {PLANS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="st">Status</label>
            <select id="st" className="select" value={a.status} disabled={!isAdmin} onChange={(e) => save({ status: e.target.value as Athlete["status"] }, "Status changed")}>
              <option value="active">Active</option><option value="paused">Paused</option><option value="waitlist">Waitlist</option><option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
        {(() => { const m = a.membership || {}; const f = (x?: string) => x ? new Date(x).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "–";
          const bits = [m.renewsOn && a.status === "active" ? `renews ${f(m.renewsOn)}` : "", m.pausedUntil ? `paused until ${f(m.pausedUntil)}` : "", m.pendingPlan ? `switching to ${planLabel(m.pendingPlan)} on ${f(m.renewsOn)}` : "", m.cancelAt ? `⚠ cancels ${f(m.cancelAt)}` : ""].filter(Boolean);
          const last = m.history?.[m.history.length - 1];
          return bits.length || last ? <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>Membership: {bits.join(" · ") || "–"}{last ? ` · last change ${f(last.at)}: ${last.action}${last.to ? " → " + planLabel(last.to) : ""} (${last.by || "player"})` : ""}</p> : null; })()}
        {!isAdmin && <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>Only Phil (admin) changes plans. Payments will move this automatically once Stripe is on.</p>}
      </div>
    </div>
  );
}

/* ---------- Tests ---------- */
const RCLS: Record<Rating, string> = { pain: "red", weak: "orange", ok: "", strong: "green" };
function TestsTab({ a, saveData }: { a: Athlete; saveData: (fn: (d: Athlete["data"]) => void, l?: string) => void }) {
  const d = a.data || {}, b = d.baseline || {}, R = b.results || {};
  const [note, setNote] = useState<string>(b.coachNote || (b.status === "submitted" ? draftNote(d) : ""));
  const { done, total } = progress(d);
  const notDone = ALL_TESTS.filter((t) => b.skipped?.[t.id] && R[t.id] == null);
  const why = (id: string) => String(b.skipReason?.[id] || "No reason given");

  return (
    <>
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <h2 style={{ margin: 0 }}>Baseline</h2>
          <span className={`pill ${b.status === "approved" ? "green" : b.status === "submitted" ? "orange" : ""}`}>
            {b.status === "approved" ? `Approved${b.approvedAt ? " " + String(b.approvedAt).slice(0, 10) : ""}` : b.status === "submitted" ? `Sent ${ago(b.submittedAt)} · to approve` : "Not sent yet"}
          </span>
        </div>
        <p className="muted" style={{ margin: "6px 0 14px" }}>{done - notDone.length} of {total} tests done{notDone.length ? ` · ${notDone.length} not done` : ""}. Ratings use the draft cut-offs, adjusted for age and sex.</p>
        {notDone.length > 0 && (
          <div className="skipwarn">
            <b>⚠ {notDone.length} test{notDone.length > 1 ? "s" : ""} not done</b>
            {notDone.map((t) => <div key={t.id}>{t.name} ({t.sec}): <b>{why(t.id)}</b></div>)}
            <small>Plan around it, and ask the player to do it when they can.</small>
          </div>
        )}
        {(b.status === "submitted" || b.status === "approved") && (
          <>
            <label className="label" htmlFor="cn">Your note to the player (they see it)</label>
            <textarea id="cn" className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="One or two lines: what stands out, what you'll work on first." />
            {b.status === "submitted" && <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>Drafted from the results: edit freely.</p>}
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              {b.status === "submitted" ? (
                <button className="btn btn-ball" onClick={() => saveData((x) => { x.baseline = { ...x.baseline, status: "approved", approvedAt: new Date().toISOString(), coachNote: note }; }, "Results approved")}>Approve results</button>
              ) : (
                <button className="btn btn-ghost" onClick={() => saveData((x) => { x.baseline = { ...x.baseline, coachNote: note }; }, "Note saved")}>Save note</button>
              )}
            </div>
          </>
        )}
      </div>
      <CameraCard d={d} />
      <div className="grid cols-2" style={{ marginTop: 14 }}>
        {TESTS.map((g) => {
          const rows = g.tests.map((t0) => ({ ...t0, sec: g.sec })).filter((t) => R[t.id] != null || b.skipped?.[t.id]);
          return (
            <div className="card" key={g.sec}>
              <h3 style={{ marginBottom: 8 }}>{g.sec}</h3>
              {rows.length ? <div className="rows">{rows.map((t) => {
                if (R[t.id] == null) return (
                  <div className="row" key={t.id}>
                    <span>⚠ {t.name}</span>
                    <span style={{ textAlign: "right" }}>N/A <span className="pill orange" style={{ marginLeft: 6 }}>{why(t.id)}</span></span>
                  </div>
                );
                const rt = rateTest(t, d);
                return (
                  <div className="row" key={t.id}>
                    <span>{t.name}{b.camera?.[t.id] && <span title="Measured by camera"> 📷</span>}{rt?.asym && <span className="flag"> · {rt.asym}</span>}</span>
                    <span style={{ textAlign: "right" }}>{resultText(t, R[t.id])} {rt && <span className={`pill ${RCLS[rt.rating]}`} style={{ marginLeft: 6 }}>{RATING_LABEL[rt.rating]}</span>}</span>
                  </div>
                );
              })}</div> : <p className="muted">No results yet.</p>}
            </div>
          );
        })}
      </div>
    </>
  );
}

/* ---------- Camera measurements ---------- */
/* What the phone measured: the number, the position faults it saw, and the photo of the best hold,
   so Sébastien can check each measurement at a glance. */
function CameraCard({ d }: { d: Athlete["data"] }) {
  const cam = d?.baseline?.camera || {}, post = d?.baseline?.posture;
  const ids = Object.keys(cam);
  if (!ids.length && !post) return null;
  const sideName: Record<string, string> = { R: "Right", L: "Left", x: "" };
  return (
    <div className="card" style={{ marginTop: 14 }}>
      <h2>Camera measurements</h2>
      <p className="muted" style={{ margin: "4px 0 12px" }}>Measured on the player&apos;s phone (2D body tracking, about ±5° or ±2 cm). The score was filled in automatically: check the photo and change the result if it looks wrong.</p>
      {post && (
        <div className="camrow">
          <div className="camimgs">{post.imgFront && <img src={post.imgFront} alt="Posture, front" />}{post.imgSide && <img src={post.imgSide} alt="Posture, side" />}</div>
          <div><b>Standing posture</b>
            <p className="muted">Shoulders {post.shoulderTilt ?? "–"}° · hips {post.hipTilt ?? "–"}° · head tilt {post.headTilt ?? "–"}° · head forward {post.headForward ?? "–"}°</p>
            <p>{postureNotes(post).join(", ") || "Nothing to flag."}</p></div>
        </div>
      )}
      {ids.map((id) => Object.entries(cam[id] as Record<string, { value?: number; unit?: string; summary?: string; issues?: string[]; img?: string; painful?: boolean; at?: string }>).map(([side, m]) => (
        <div className="camrow" key={id + side}>
          <div className="camimgs">{m.img && <img src={m.img} alt="" />}</div>
          <div><b>{testById(id)?.name}{sideName[side] ? `: ${sideName[side]}` : ""}</b>
            <p>{m.painful ? "Painful: stopped" : m.summary}</p>
            {!!m.issues?.length && <p className="flag">{m.issues.join(". ")}</p>}
            <p className="muted" style={{ fontSize: 12 }}>{m.at ? String(m.at).slice(0, 10) : ""}</p></div>
        </div>
      )))}
    </div>
  );
}

/* ---------- Program ---------- */
/* ---------- Check-ins ---------- */
const MOODS = ["😄", "🙂", "🙁", "😞"];
/* Injuries followed day by day (src/lib/injuries.ts). */
function InjuriesCard({ a }: { a: Athlete }) {
  const all = injuriesOf(a.data || {}), open = all.filter((x) => x.stage !== "fine"), past = all.filter((x) => x.stage === "fine");
  if (!all.length) return null;
  const t = today(), last = (x: Injury) => { const k = Object.keys(x.answers || {}).sort().pop(); return k ? `${x.answers![k]} (${k.slice(5)})` : "no answer yet"; };
  return (
    <div className="card" style={{ marginBottom: 14 }}>
      <h2 style={{ margin: "0 0 8px" }}>Injuries</h2>
      {open.length ? open.map((x) => (
        <div key={x.id} className="prow" style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "6px 0", borderBottom: "1px solid var(--rule)" }}>
          <span><b>{x.area}</b> · <span className={`pill ${x.stage === "hurts" ? "red" : "orange"}`}>{x.stage === "hurts" ? "Hurts: zone off" : "Recovering: light work"}</span></span>
          <span className="muted">{daysBetween(x.start, t)} days · from {x.source === "setup" ? "set-up" : x.source === "check" ? "morning check" : "an exercise"} · last: {last(x)}</span>
        </div>)) : <p className="muted">No open injury.</p>}
      {past.length > 0 && <p className="muted" style={{ marginTop: 8 }}>History: {past.map((x) => `${x.area} (${x.start.slice(0, 7)}${x.closedAt ? ` → fine ${x.closedAt.slice(5)}` : ""})`).join(" · ")}</p>}
    </div>
  );
}

function CheckinsTab({ a }: { a: Athlete }) {
  const C = a.data?.checkins || {};
  const keys = Object.keys(C).sort().reverse();
  const m = (v: number | undefined | null, invert = false) => v == null ? <span className="muted">–</span> : <span className="meter"><i style={{ width: `${invert ? 100 - v : v}%` }} /></span>;
  if (!keys.length) return <><InjuriesCard a={a} /><div className="card empty">{a.plan === "tour" ? "No morning checks yet." : "Morning checks are a Tour feature."}</div></>;
  const r = readinessInfo(a.data || {});
  return (
    <>
    <InjuriesCard a={a} />
    <div className="card" style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", gap: 24, flexWrap: "wrap", alignItems: "baseline", marginBottom: 8 }}>
        <h2 style={{ margin: 0 }}>Readiness</h2>
        <span><b style={{ fontFamily: "var(--display)", fontSize: 28 }}>{r.latest ?? "–"}</b> <span className="muted">latest{r.latestDay ? ` (${r.latestDay.slice(5)})` : ""}</span></span>
        <span><b style={{ fontFamily: "var(--display)", fontSize: 28 }}>{r.baseline ?? "–"}</b> <span className="muted">usual</span></span>
        <span><b style={{ fontFamily: "var(--display)", fontSize: 28 }}>{r.checkins7}/7</b> <span className="muted">check-ins this week</span></span>
      </div>
      <Trend series={r.series} baseline={r.baseline} />
      <p className="muted" style={{ fontSize: 12, marginTop: 6 }}>Last 4 weeks. 0–100 from sleep, energy, mood and soreness (pain and sickness lower it). Dashed line: their usual. Shaded: below 50. Their own trend matters more than any single number.</p>
    </div>
    <table className="list">
      <thead><tr><th>Day</th><th>Sleep</th><th>Energy</th><th>Mood</th><th>Soreness</th><th>Pain / sick</th><th className="hide-sm">Note</th></tr></thead>
      <tbody>
        {keys.slice(0, 30).map((k) => {
          const c = C[k] || {};
          return (
            <tr key={k} style={{ cursor: "default" }}>
              <td>{k}</td>
              <td>{m(c.sleepQ)}</td>
              <td>{m(c.fatigue, true)}</td>
              <td>{c.mood != null ? MOODS[c.mood] : "–"}</td>
              <td>{m(c.sore)}{(c.soreAreas || []).length ? <small className="muted"> {c.soreAreas.join(", ")}</small> : null}</td>
              <td>{c.pain ? <span className="pill red">Pain · {(c.painAreas || []).join(", ")}</span> : c.ill ? <span className="pill red">Sick</span> : <span className="muted">–</span>}</td>
              <td className="hide-sm muted">{c.note || ""}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
    </>
  );
}

/* ---------- Videos ---------- */
function VideosTab({ a, saveData }: { a: Athlete; saveData: (fn: (d: Athlete["data"]) => void, l?: string) => void }) {
  const V = (a.data?.videos || []) as { at?: string; title?: string; url?: string; note?: string | null }[];
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  if (a.plan !== "tour" && !V.length) return <div className="card empty">Video analysis is a Tour feature.</div>;
  if (!V.length) return <div className="card empty">No videos sent yet.</div>;
  return (
    <>
      {V.map((v, i) => (
        <div className="card" key={i}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <h3>{v.title || "Video"}</h3>
            <span className="muted" style={{ fontSize: 13 }}>Sent {v.at || "–"}{!v.note && <span className="pill orange" style={{ marginLeft: 8 }}>To review</span>}</span>
          </div>
          {v.url ? <video src={v.url} controls style={{ width: "100%", maxWidth: 640, borderRadius: 10, marginTop: 10 }} /> : <p className="muted" style={{ marginTop: 6 }}>Video hosting arrives in a later build.</p>}
          {v.note ? <div className="note" style={{ marginTop: 10 }}>{v.note}</div> : (
            <>
              <textarea className="textarea" style={{ marginTop: 10 }} placeholder="What you see and what changes in the program" value={drafts[i] || ""} onChange={(e) => setDrafts({ ...drafts, [i]: e.target.value })} />
              <button className="btn btn-ball btn-sm" style={{ marginTop: 8 }} disabled={!drafts[i]}
                onClick={() => saveData((d) => { d.videos[i] = { ...d.videos[i], note: drafts[i], noteAt: new Date().toISOString() }; }, "Note sent")}>Send note to player</button>
            </>
          )}
        </div>
      ))}
    </>
  );
}

/* ---------- Private notes ---------- */
function NotesTab({ notes, onAdd }: { notes: Note[]; onAdd: (b: string) => Promise<void> }) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="card">
      <h2>Private notes</h2>
      <p className="muted" style={{ marginBottom: 10 }}>Only you and Sébastien see these.</p>
      <textarea className="textarea" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Calls, observations, things to remember…" />
      <button className="btn btn-sm" style={{ marginTop: 8 }} disabled={!body.trim() || busy}
        onClick={async () => { setBusy(true); await onAdd(body.trim()); setBody(""); setBusy(false); }}>Add note</button>
      <div style={{ marginTop: 18 }}>
        {notes.length ? notes.map((n) => <div className="note" key={n.id}><small>{n.author_name} · {new Date(n.created_at).toLocaleString()}</small>{n.body}</div>)
          : <p className="muted">No notes yet.</p>}
      </div>
    </div>
  );
}

/* Sign-in details. Test players: login + password (admin only). Real players: their email; passwords stay private. */
function LoginCard({ a }: { a: Athlete }) {
  const [l, setL] = useState<TestLogin | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [temp, setTemp] = useState(""), [note, setNote] = useState("");
  const suggestTemp = () => ["Court", "Rally", "Serve", "Volley", "Match"][Math.floor(Math.random() * 5)] + "-" + (1000 + Math.floor(Math.random() * 9000));
  useEffect(() => {
    if (!a.is_test) return;
    testLogin(a.id).then(setL).catch((e) => setErr((e as Error).message));
  }, [a.id, a.is_test]);
  const fresh = async () => { setBusy(true); try { setL(await testLogin(a.id, true)); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  return (
    <div className="card logincard" style={{ marginBottom: 18 }}>
      {a.is_test ? (
        <>
          <div><span className="muted">Login</span><b>{l ? l.login : err ? "–" : "…"}</b></div>
          <div><span className="muted">Password</span><b>{l ? l.password : err ? "–" : "…"}</b></div>
          <button className="btn btn-ghost btn-sm" onClick={fresh} disabled={busy || !l}>{busy ? "…" : "New password"}</button>
          {err && <p className="muted" style={{ fontSize: 13, gridColumn: "1 / -1" }}>Couldn&apos;t load the login: {err}</p>}
        </>
      ) : (
        <>
          <div><span className="muted">Login</span><b>{a.email || "No login yet"}</b></div>
          <div><span className="muted">Password</span><b>Private</b></div>
          <span />
          <p className="muted" style={{ fontSize: 13, gridColumn: "1 / -1" }}>Only the player knows their password. To help them get back in:</p>
          <div className="pwhelp">
            <button className="btn btn-ghost btn-sm" disabled={!a.email || busy || !a.user_id} onClick={async () => {
              setBusy(true); setNote("");
              try { await sendPasswordReset(a.email!); setNote(`Reset email sent to ${a.email}.`); } catch (e) { setNote((e as Error).message); }
              setBusy(false);
            }}>Send password reset email</button>
            {!temp
              ? <button className="btn btn-ghost btn-sm" disabled={!a.user_id} onClick={() => { setTemp(suggestTemp()); setNote(""); }}>Set a temporary password</button>
              : <span className="pwtemp">
                  <input className="input" value={temp} onChange={(e) => setTemp(e.target.value)} aria-label="Temporary password" style={{ maxWidth: 170 }} />
                  <button className="btn btn-ball btn-sm" disabled={busy || temp.length < 8} onClick={async () => {
                    setBusy(true);
                    try { await setTempPassword(a.id, temp); setNote(`Temporary password set: ${temp}. Give it to the player; they'll choose their own the next time they sign in.`); setTemp(""); }
                    catch (e) { setNote((e as Error).message); }
                    setBusy(false);
                  }}>Save</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => setTemp("")}>Cancel</button>
                </span>}
          </div>
          {!a.user_id && <p className="muted" style={{ fontSize: 13, gridColumn: "1 / -1" }}>This player hasn&apos;t created a login yet.</p>}
          {note && <p className="pok" style={{ fontSize: 14, gridColumn: "1 / -1" }}>{note}</p>}
        </>
      )}
    </div>
  );
}

/* Admin: remove a player (file, notes and login). Typed confirmation, since it can't be undone. */
function RemoveButton({ a }: { a: Athlete }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const name = [a.first_name, a.last_name].filter(Boolean).join(" ") || a.email || "this player";
  return (
    <button className="btn btn-ghost btn-sm" style={{ color: "#c0392b" }} disabled={busy} onClick={async () => {
      if (window.prompt(`Remove ${name}? This deletes their profile, results, sessions and login, and can't be undone. Type REMOVE to confirm.`) !== "REMOVE") return;
      setBusy(true);
      try { await removePlayer(a.id); router.push("/coach/players"); } catch (e) { alert(e instanceof Error ? e.message : "Couldn't remove"); setBusy(false); }
    }}>Remove player</button>
  );
}
