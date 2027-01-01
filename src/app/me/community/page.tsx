"use client";
/* Community (Phil, Dec 31): everyone on the app as "First L.", days in a row, sessions this month, and friendly rankings:
   streak, sessions, overall test score (adjusted for age and sex), and each measured test with 🥇🥈🥉 for the top 3. */
import { useEffect, useMemo, useState } from "react";
import { usePlayer } from "@/components/playerContext";
import Avatar from "@/components/Avatar";
import { loadCommunity, type CommunityRow } from "@/lib/data";
import { buildReport, CATS } from "@/lib/report";
import { liveStreak } from "@/lib/streak";
import { today } from "@/lib/program";

const MEDAL = ["🥇", "🥈", "🥉"];
const ageGroup = (age?: string | null) => { const n = +(age || 0); return !n ? "" : n < 12 ? "Under 12" : n < 18 ? "12–17" : n < 35 ? "18–34" : n < 50 ? "35–49" : "50+"; };
const ICON: Record<string, string> = { mobility: "🧘", balance: "🦩", power: "💥", lower: "🦵", core: "🧱", upper: "💪", speed: "⚡", cardio: "❤️" };

type Board = { id: string; title: string; unit: string; rows: { p: CommunityRow; v: number }[] };

export default function CommunityPage() {
  const { a } = usePlayer();
  const [rows, setRows] = useState<CommunityRow[] | null>(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<"players" | "rankings">("players");
  const [filt, setFilt] = useState<"all" | "age" | "gender">("all");
  const [open, setOpen] = useState<string | null>("streak");
  const [view, setView] = useState<CommunityRow | null>(null);
  useEffect(() => { loadCommunity(a.id).then(setRows).catch((e) => setErr(String(e?.message || e))); }, [a.id]);

  const t = today(), meAge = ageGroup(String(a.data?.profile?.age || "")), meG = a.data?.profile?.gender;
  const shown = useMemo(() => (rows || []).filter((p) => filt === "all" || (filt === "age" ? ageGroup(p.age) === meAge : p.gender === meG)), [rows, filt, meAge, meG]);

  const boards = useMemo<Board[]>(() => {
    const month = (p: CommunityRow) => (p.stats?.monthKey === t.slice(0, 7) ? p.stats?.month || 0 : 0);
    const sort = (L: { p: CommunityRow; v: number }[], low = false) => L.filter((x) => x.v > 0).sort((x, y) => (low ? x.v - y.v : y.v - x.v));
    // Category scores /100 from the results report (adjusted for age and sex), same as the player's own results.
    const rep = new Map(shown.map((p) => {
      if (!p.results) return [p.id, null] as const;
      try { return [p.id, buildReport({ profile: { age: p.age, gender: p.gender }, growth: p.bio ? { biologicalAge: p.bio } : undefined, baseline: { results: p.results, skipped: p.skipped || {} } })] as const; } catch { return [p.id, null] as const; }
    }));
    const cat = (p: CommunityRow, id: string) => rep.get(p.id)?.cats.find((c) => c.id === id)?.score || 0;
    return [
      { id: "streak", title: "🔥 Days in a row", unit: "days", rows: sort(shown.map((p) => ({ p, v: liveStreak(p.stats, t) }))) },
      { id: "month", title: "📅 Sessions this month", unit: "sessions", rows: sort(shown.map((p) => ({ p, v: month(p) }))) },
      { id: "overall", title: "⭐ Overall score", unit: "/100", rows: sort(shown.map((p) => ({ p, v: rep.get(p.id)?.overall || 0 }))) },
      ...CATS.map((c) => ({ id: c.id, title: `${ICON[c.id] || "•"} ${c.name}`, unit: "/100", rows: sort(shown.map((p) => ({ p, v: cat(p, c.id) }))) })),
    ];
  }, [shown, t]);

  // Medals across every test ranking (everyone), for the players list.
  const medals = useMemo(() => {
    const m: Record<string, string[]> = {}, det: Record<string, string[]> = {};
    for (const b of boards) if (b.id !== "streak" && b.id !== "month") b.rows.slice(0, 3).forEach((x, i) => { (m[x.p.id] ||= []).push(MEDAL[i]); (det[x.p.id] ||= []).push(`${MEDAL[i]} ${b.title.replace(/^\S+\s/, "")}`); });
    return Object.assign(m, { __det: det }) as Record<string, string[]> & { __det: Record<string, string[]> };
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
              <button type="button" key={p.id} className={`comrow ${p.me ? "me" : ""}`} onClick={() => setView(p)} aria-label={`See ${p.name}'s profile`}>
                <Avatar avatar={p.avatar} name={p.name} />
                <span className="comwho"><b>{p.name}{p.me && <em className="youtag">You</em>}</b><small>{ageGroup(p.age) || "–"}{medals[p.id]?.length ? ` · ${MEDAL.map((m) => [m, medals[p.id].filter((x) => x === m).length] as const).filter(([, n]) => n).map(([m, n]) => `${m}${n > 1 ? "×" + n : ""}`).join(" ")}` : ""}</small></span>
                <span className="comstat"><b>🔥 {st}</b><small>{mo} this month</small></span>
              </button>);
          })}
          {!shown.length && <p className="phelp">No one in this group yet.</p>}
        </div>
      ) : (
        <div className="comlist">
          <p className="phelp" style={{ margin: "0 0 4px" }}>Tap a ranking to see the top 10. Scores are out of 100, adjusted for age and sex, so everyone competes fairly.</p>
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
                      <li key={x.p.id} className={x.p.me ? "me" : ""} onClick={() => setView(x.p)} style={{ cursor: "pointer" }}><span className="rk">{MEDAL[i] || `#${i + 1}`}</span><Avatar avatar={x.p.avatar} name={x.p.name} size={28} /><span className="nm">{x.p.name}{x.p.me && <em className="youtag">You</em>}</span><b>{fmt(x.v, b.unit)}</b></li>))}
                    {mine >= 10 && <li className="me"><span className="rk">#{mine + 1}</span><span className="nm">{b.rows[mine].p.name}<em className="youtag">You</em></span><b>{fmt(b.rows[mine].v, b.unit)}</b></li>}
                    {!b.rows.length && <li><span className="nm phelp">Nobody yet. Be the first!</span></li>}
                  </ol>
                )}
              </div>);
          })}
        </div>
      )}
      {view && (() => { const st = liveStreak(view.stats, t), mo = view.stats?.monthKey === t.slice(0, 7) ? view.stats?.month || 0 : 0, md = medals.__det[view.id] || []; return (
        <div className="dmwrap" role="dialog" aria-modal="true" aria-label={view.name} onClick={() => setView(null)}>
          <div className="dmbox profpop" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="calclose" aria-label="Close" onClick={() => setView(null)}>✕</button>
            <Avatar avatar={view.avatar} name={view.name} size={200} />
            <h2 style={{ margin: "12px 0 2px" }}>{view.name}{view.me && <em className="youtag">You</em>}</h2>
            <p className="phelp" style={{ margin: 0 }}>{ageGroup(view.age) || ""}</p>
            <div className="profstats"><span><b>🔥 {st}</b><small>days in a row</small></span><span><b>{view.stats?.best || st}</b><small>best streak</small></span><span><b>{mo}</b><small>this month</small></span></div>
            {md.length > 0 && <p style={{ margin: "10px 0 0" }}>{md.join(" · ")}</p>}
          </div>
        </div>); })()}
      <p className="phelp" style={{ marginTop: 14 }}>Others see only your picture, first name, last initial, age group, streak and test scores. Hide yourself in My info.</p>
    </>
  );
}
