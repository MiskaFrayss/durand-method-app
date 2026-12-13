"use client";
import { useState } from "react";
import { useCoach } from "@/components/coachContext";
import { updateLead } from "@/lib/data";
import { ago, planLabel, type Lead } from "@/lib/athlete";

function followUp(l: Lead) {
  const first = (l.name || "").split(" ")[0] || "there";
  return `Hi ${first},

Thanks for taking the Durand Method questionnaire. From your answers, ${planLabel(l.recommended)} looks like the right fit: it starts with your Baseline tests, then Sébastien builds your program around your results, your courts and your calendar.

Any questions before you start? Just reply here, or we can do a quick call.

Phil & Sébastien
Durand Method`;
}

export default function Leads() {
  const { leads, reload } = useCoach();
  const [filter, setFilter] = useState<"open" | "all">("open");
  const [copied, setCopied] = useState("");
  const list = leads.filter((l) => filter === "all" || l.status === "new" || l.status === "contacted");

  async function mark(l: Lead, status: Lead["status"]) {
    await updateLead(l.id, { status, contacted_at: status === "contacted" ? new Date().toISOString() : l.contacted_at, follow_ups: status === "contacted" ? l.follow_ups + 1 : l.follow_ups });
    await reload();
  }
  async function copy(l: Lead) {
    try { await navigator.clipboard.writeText(followUp(l)); setCopied(l.id); setTimeout(() => setCopied(""), 2000); } catch { /* clipboard blocked */ }
  }

  return (
    <div className="page">
      <div className="pagehead">
        <div><h1>Leads</h1><p>Did the questionnaire, didn&apos;t buy. Follow up after 1 day, again after 4, then stop.</p></div>
        <div className="chips">
          <button className="chip" aria-pressed={filter === "open"} onClick={() => setFilter("open")}>Open</button>
          <button className="chip" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All</button>
        </div>
      </div>
      {list.length === 0 ? <div className="card empty">No open leads.</div> : list.map((l) => {
        const due = l.status === "new" ? "First follow-up" : l.follow_ups === 1 && l.contacted_at && (Date.now() - new Date(l.contacted_at).getTime()) / 864e5 >= 3 ? "Second follow-up" : null;
        return (
          <div className="card" key={l.id}>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
              <div style={{ flex: 1, minWidth: 220 }}>
                <b>{l.name || "No name"}</b> {l.is_test && <span className="pill test">TEST</span>}
                <div className="muted" style={{ fontSize: 13 }}>{l.email}{l.phone ? ` · ${l.phone}` : ""} · questionnaire {ago(l.created_at)}</div>
              </div>
              {l.recommended && <span className={`pill ${l.recommended}`}>Recommended: {planLabel(l.recommended)}</span>}
              <span className={`pill ${l.status === "new" ? "orange" : l.status === "converted" ? "green" : ""}`}>{l.status === "contacted" ? `Contacted ×${l.follow_ups}` : l.status}</span>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12, alignItems: "center" }}>
              {due && <span className="pill orange">{due} due</span>}
              <button className="btn btn-ghost btn-sm" onClick={() => copy(l)}>{copied === l.id ? "Copied ✓" : "Copy follow-up email"}</button>
              {l.email && <a className="btn btn-ghost btn-sm" href={`mailto:${l.email}?subject=${encodeURIComponent("Your Durand Method plan")}&body=${encodeURIComponent(followUp(l))}`}>Open in email</a>}
              {(l.status === "new" || l.status === "contacted") && <button className="btn btn-sm" onClick={() => mark(l, "contacted")}>Mark contacted</button>}
              {l.status !== "converted" && <button className="btn btn-ghost btn-sm" onClick={() => mark(l, "converted")}>Became a player</button>}
              {l.status !== "lost" && <button className="btn btn-danger btn-sm" onClick={() => mark(l, "lost")}>Close</button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
