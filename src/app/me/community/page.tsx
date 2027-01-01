"use client";
/* Community (Phil, Dec 31): everyone on the app as "First L.", days in a row, sessions this month, and friendly rankings:
   streak, sessions, overall test score (adjusted for age and sex), and each measured test with 🥇🥈🥉 for the top 3. */
import { useEffect, useMemo, useState } from "react";
import { usePlayer } from "@/components/playerContext";
import { loadCommunity, type CommunityRow } from "@/lib/data";
import { ALL_TESTS, type TestDef } from "@/lib/tests";
import { buildReport } from "@/lib/report";
import { liveStreak } from "@/lib/streak";
import { today } from "@/lib/program";

const MEDAL = ["🥇", "🥈", "🥉"];
const ageGroup = (age?: string | null) => { const n = +(age || 0); return !n ? "" : n < 12 ? "Under 12" : n < 18 ? "12–17" : n < 35 ? "18–34" : n < 50 ? "35–49" : "50+"; };
const RANKED = ALL_TESTS.filter((t) => t.type !== "score");

/** A player's value for a test: the better side for two-sided tests. */
function valueOf(t: TestDef, r?: CommunityRow["results"], sk?: CommunityRow["skipped"]): number | null {
  if (!r || sk?.[t.id]) return null;
  const x = r[t.id]; if (!x) return null;
  const vals = (t.sides ? [x.R, x.L] : [x.x]).map((v) => (v == null || String(v) === "" ? NaN : +v)).filter((v) => !isNaN(v) && v > 0);
  if (!vals.length) return null;
  return t.lowBest ? Math.min(...vals) : Math.max(...vals);
}

type Board = { id: string; title: string; unit: string; rows: { p: CommunityRow; v: number }[] };

export default function CommunityPage() {
  const { a } = usePlayer();
  const [rows, setRows] = useState<CommunityRow[] | null>(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<"players" | "rankings">("players");
  const [filt, setFilt] = useState<"all" | "age" | "gender">("all");
  const [open, setOpen] = useState<string | null>("streak");
  useEffect(() => { loadCommunity(a.id).then(setRows).catch((e) => setErr(String(e?.message || e))); }, [a.id]);

  const t = today(), meAge = ageGroup(String(a.data?.profile?.age || "")), meG = a.data?.profile?.gender;
  const shown = useMemo(() => (rows || []).filter((p) => filt === "all" || (filt === "age" ? ageGroup(p.age) === meAge : p.gender === meG)), [rows, filt, meAge, meG]);

  const boards = useMemo<Board[]>(() => {
    const month = (p: CommunityRow) => (p.stats?.monthKey === t.slice(0, 7) ? p.stats?.month || 0 : 0);
    const sort = (L: { p: CommunityRow; v: number }[], low = false) => L.filter((x) => x.v > 0).sort((x, y) => (low ? x.v - y.v : y.v - x.v));
    const overall = (p: CommunityRow) => {
      if (!p.results) return 0;
      try { return buildReport({ profile: { age: p.age, gender: p.gender }, growth: p.bio ? { biologicalAge: p.bio } : undefined, baseline: { results: p.results, skipped: p.skipped || {} } }).overall || 0; } catch { return 0; }
    };
    return [
      { id: "streak", title: "🔥 Days in a row", unit: "days", rows: sort(shown.map((p) => ({ p, v: liveStreak(p.stats, t) }))) },
      { id: "month", title: "💪 Sessions this month", unit: "sessions", rows: sort(shown.map((p) => ({ p, v: month(p) }))) },
      { id: "overall", title: "⭐ Overall test score", unit: "/100", rows: sort(shown.map((p) => ({ p, v: overall(p) }))) },
      ...RANKED.map((tt) => ({ id: tt.id, title: tt.name, unit: tt.unit || "", rows: sort(shown.map((p) => ({ p, v: valueOf(tt, p.results, p.skipped) ?? 0 })), !!tt.lowBest) })),
    ];
  }, [shown, t]);

  // Medals across every test ranking (everyone), for the players list.
  const medals = useMemo(() => {
    const m: Record<string, string[]> = {};
    for (const b of boards) if (b.id !== "streak" && b.id !== "month") b.rows.slice(0, 3).forEach((x, i) => { (m[x.p.id] ||= []).push(MEDAL[i]); });
    return m;
  }, [boards]);

  if (err) return <div className="pcard"><h2>Community</h2><p className="phelp">Couldn&apos;t load the community right now. Try again in a moment.</p></div>;
  if (!rows) return <p className="pmuted">Loading the community…</p>;

  const fmt = (v: number, unit: string) => `${Math.round(v * 10) / 10} ${unit}`.trim();
  return (
    <>
      <h1 className="phello">Community</h1>
      <p className="phelp" style={{ margin: "-6px 0 12px" }}>{rows.length} player{rows.length === 1 ? "" : "s"} training with the Durand Method. Cheer each other on! 🎾</p>
      <div className="calseg" role="tablist" style={{ marginBottom: 12 }}>
        <button role="tab" aria-selected={tab === "players"} onClick={() => setTab("players")}>Players</button>
        <button role="tab" aria-selected={tab === "rankings"} onClick={() => setTab("rankings")}>Rankings</button>
      </div>
      <div className="pchips" style={{ marginBottom: 12 }}>
        {([["all", "Everyone"], ["age", meAge ? `My age (${meAge})` : "My age"], ["gender", meG === "Female" ? "Women" : "Men"]] as const).map(([k, l]) => (
          <button key={k} type="button" className="pchip" aria-pressed={filt === k} onClick={() => setFilt(k)}>{l}</button>))}
      </div>

      {tab === "players" ? (
        <div className="comlist">
          {[...shown].sort((x, y) => liveStreak(y.stats, t) - liveStreak(x.stats, t)).map((p) => {
            const st = liveStreak(p.stats, t), mo = p.stats?.monthKey === t.slice(0, 7) ? p.stats?.month || 0 : 0;
            return (
              <div key={p.id} className={`comrow ${p.me ? "me" : ""}`}>
                <span className="avatar" aria-hidden="true">{p.name.slice(0, 1)}</span>
                <span className="comwho"><b>{p.name}{p.me && <em className="youtag">You</em>}</b><small>{ageGroup(p.age) || "–"}{medals[p.id]?.length ? ` · ${MEDAL.map((m) => [m, medals[p.id].filter((x) => x === m).length] as const).filter(([, n]) => n).map(([m, n]) => `${m}${n > 1 ? "×" + n : ""}`).join(" ")}` : ""}</small></span>
                <span className="comstat"><b>🔥 {st}</b><small>{mo} this month</small></span>
              </div>);
          })}
          {!shown.length && <p className="phelp">No one in this group yet.</p>}
        </div>
      ) : (
        <div className="comlist">
          <p className="phelp" style={{ margin: "0 0 4px" }}>Tap a ranking to see the top 10. Test scores are adjusted for age and sex; single tests show the raw result.</p>
          {boards.map((b) => {
            const mine = b.rows.findIndex((x) => x.p.me), top = b.rows[0];
            return (
              <div key={b.id} className="board">
                <button type="button" className="boardhead" aria-expanded={open === b.id} onClick={() => setOpen(open === b.id ? null : b.id)}>
                  <b>{b.title}</b>
                  <span>{top ? `🥇 ${top.p.name}` : "No results yet"}{mine >= 0 ? ` · you #${mine + 1}` : ""}</span>
                </button>
                {open === b.id && (
                  <ol className="boardlist">
                    {b.rows.slice(0, 10).map((x, i) => (
                      <li key={x.p.id} className={x.p.me ? "me" : ""}><span className="rk">{MEDAL[i] || `#${i + 1}`}</span><span className="nm">{x.p.name}{x.p.me && <em className="youtag">You</em>}</span><b>{fmt(x.v, b.unit)}</b></li>))}
                    {mine >= 10 && <li className="me"><span className="rk">#{mine + 1}</span><span className="nm">{b.rows[mine].p.name}<em className="youtag">You</em></span><b>{fmt(b.rows[mine].v, b.unit)}</b></li>}
                    {!b.rows.length && <li><span className="nm phelp">Nobody yet. Be the first!</span></li>}
                  </ol>
                )}
              </div>);
          })}
        </div>
      )}
      <p className="phelp" style={{ marginTop: 14 }}>Others see only your first name, last initial, age group, streak and test results. Hide yourself in My info.</p>
    </>
  );
}
