"use client";
/* One-tap injury question when the player skipped the morning check (Phil, Dec 31): shown on Today and above today's session. */
import { useState } from "react";
import { usePlayer } from "@/components/playerContext";
import { today } from "@/lib/athlete";
import { ANSWERS, answerInjury, injuriesOf, toAsk, type Answer } from "@/lib/injuries";

export default function InjuryAsk() {
  const { a, save, readOnly } = usePlayer();
  const [msg, setMsg] = useState<string[] | null>(null);
  const t = today(), d = a.data || {};
  const ask = d.checkins?.[t] ? [] : toAsk(d, t);
  if (msg) return msg.length ? <div className="pcard injask"><ul>{msg.map((l) => <li key={l}>{l}</li>)}</ul><button type="button" className="plink" onClick={() => setMsg(null)}>OK</button></div> : null;
  if (!ask.length) return null;
  const x = ask[0];
  const pick = (k: Answer) => {
    if (readOnly) return;
    const r = answerInjury(x, k, t), list = injuriesOf(d).map((y) => (y.id === x.id ? r.next : y));
    save((dd) => { dd.injuries = list; });
    if (r.lines.length) setMsg(r.lines);
  };
  return (
    <div className="pcard injask">
      <b>Your {x.area.toLowerCase()} today?</b>
      <div className="pchips">{ANSWERS.map(([k, l]) => <button key={k} type="button" className="pchip" disabled={readOnly} onClick={() => pick(k)}>{l}</button>)}</div>
    </div>
  );
}
