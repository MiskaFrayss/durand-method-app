"use client";
import StreakCard from "@/components/StreakCard";
import InjuryAsk from "@/components/InjuryAsk";
import Link from "next/link";
import { usePlayer, can, dowOf } from "@/components/playerContext";
import { progress } from "@/lib/tests";
import { today, daysBetween, planLabel } from "@/lib/athlete";
import { InstallTip } from "@/components/InstallTip";
import { TodaySession } from "@/components/TodaySession";

export default function Today() {
  const { a, href } = usePlayer();
  const d = a.data || {}, t = today();
  const first = a.first_name || d.contact?.firstName || "";
  const ob = d.onboarding || {};
  const b = d.baseline || {};
  const { done, total } = progress(d);
  const ci = (d.checkins || {})[t];
  const tours = ((ob.tournaments || []) as { name?: string; date?: string; surface?: string }[])
    .filter((x) => x.date && x.date >= t).sort((x, y) => (x.date! < y.date! ? -1 : 1));
  const next = tours[0];
  const pain = Object.keys(d.checkins || {}).sort().reverse().slice(0, 1).map((k) => d.checkins[k]).find((c) => c?.pain);

  const cards: React.ReactNode[] = [];

  if (!ob.done) {
    cards.push(
      <div className="tile hot" key="setup">
        <p className="eyebrow">Step 1 · 5 minutes</p>
        <h3>Set up your profile</h3>
        <p>Your courts, your week, where you train and how your body feels. Everything Sébastien needs to build your program.</p>
        <Link className="btn btn-ball btn-sm" href={href("/me/start")}>Start</Link>
      </div>,
    );
  }

  if (pain) {
    cards.push(
      <div className="tile hot" key="pain">
        <p className="eyebrow">Pain · {(pain.painAreas || []).join(", ") || "noted"}</p>
        <h3>Let&apos;s look after it</h3>
        <p>We keep load off that area. If it&apos;s sharp, getting worse, or still there in 24 to 48 hours, see a doctor or physio. Sébastien will get back to you within 12 hours.</p>
      </div>,
    );
  }

  if (b.status !== "submitted" && b.status !== "approved") {
    cards.push(
      <div className={`tile ${ob.done ? "hot" : ""}`} key="tests">
        <p className="eyebrow">{ob.done ? "Step 2" : "Then"} · Baseline tests</p>
        <h3>{done ? `${done} of ${total} done` : "Do your Baseline tests"}</h3>
        <p>Over 1 or 2 days, warmed up, with someone to help you measure. Your program is built from them.</p>
        <Link className={`btn ${ob.done ? "btn-ball" : "btn-ghostd"} btn-sm`} href={href("/me/tests")}>{done ? "Continue" : "See the tests"}</Link>
      </div>,
    );
  } else if (b.resultsSeenAt && (b.status !== "approved" || !b.approvedAt || b.resultsSeenAt >= b.approvedAt)) {
    /* results already seen: they live in My info → My test results */
  } else if (b.status === "submitted") {
    cards.push(
      <div className="tile" key="sent">
        <p className="eyebrow">Baseline · sent</p>
        <h3>Sébastien is reviewing your results</h3>
        <p>You&apos;ll hear back within 48 hours, often sooner. Meanwhile you can look at how you did, test by test.</p>
        <Link className="btn btn-ghostd btn-sm" href={href("/me/tests")}>See my results</Link>
      </div>,
    );
  } else {
    cards.push(
      <div className="tile" key="approved">
        <p className="eyebrow">Baseline · reviewed by Sébastien</p>
        <h3>Your results are in</h3>
        {b.coachNote && <p className="quote">“{b.coachNote}”</p>}
        <Link className="btn btn-ghostd btn-sm" href={href("/me/tests")}>See my results</Link>
      </div>,
    );
  }

  let checkCard: React.ReactNode = null;
  if (can(a, "checkin")) {
    checkCard = (
      <div className={`tile ${ci ? "" : "hot"}`} key="check">
        <p className="eyebrow">Morning check · {dowOf(t)}</p>
        <h3>{ci ? "Done for today ✓" : "How do you feel this morning?"}</h3>
        <p>{ci ? "Today's session takes it into account." : "30 seconds: sleep, energy, mood, soreness, pain."}</p>
        <Link className={`btn ${ci ? "btn-ghostd" : "btn-ball"} btn-sm`} href={href("/me/check")}>{ci ? "Update" : "Check in"}</Link>
      </div>
    );
  }

  /* Days in a row: one card only, StreakCard (Phil, Jan 1). */

  if (!can(a, "program")) {
    cards.push(
      <div className="tile" key="upgrade">
        <p className="eyebrow">{planLabel(a.plan)}</p>
        <h3>Turn your results into a program</h3>
        <p>Rally, Match Play and Tour give you weekly sessions built from your Baseline, your courts and your calendar.</p>
        <Link className="btn btn-ball btn-sm" href={href("/me/plan")}>Choose a program</Link>
      </div>,
    );
  } else if (b.status !== "approved" && b.status !== "submitted") {
    cards.push(
      <div className="tile" key="program">
        <p className="eyebrow">Program</p>
        <h3>Built from your tests</h3>
        <p>Send your Baseline tests: Sébastien builds your first week from them within 48 hours.</p>
      </div>,
    );
  }

  if (next) {
    const n = daysBetween(t, next.date!);
    cards.push(
      <div className="tile" key="tourney">
        <p className="eyebrow">Next tournament</p>
        <h3>{next.name || "Tournament"} · {next.surface}</h3>
        <p>In {n} day{n === 1 ? "" : "s"} ({next.date}). {n <= 21 ? "Your sessions are tuned to those courts now." : "Sessions switch to those courts 3 weeks out."}</p>
      </div>,
    );
  }

  return (
    <>
      <h1 className="phello">{first ? `Hi ${first}` : "Hi there"}</h1>
      <p className="pmuted" style={{ marginBottom: 18 }}>{dowOf(t)} {t} · {planLabel(a.plan)}</p>
      <div className="tiles"><InjuryAsk />{checkCard}<TodaySession /><StreakCard />{cards}<InstallTip /></div>
    </>
  );
}
