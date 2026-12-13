"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useCoach } from "@/components/coachContext";
import { setSetting, listStaff, addStaff, removeStaff, type StaffRow } from "@/lib/data";
import { PLANS } from "@/lib/athlete";

export default function Settings() {
  const { profile, demo } = useAuth();
  const { settings, reload, showTest, setShowTest } = useCoach();
  const isAdmin = profile?.role === "admin";
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [spots, setSpots] = useState(0);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<"coach" | "admin">("coach");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    setPrices((settings.prices || {}) as Record<string, number>);
    setSpots(Number(settings.tour_spots ?? 0));
  }, [settings]);
  useEffect(() => { listStaff().then(setStaff).catch(() => {}); }, []);

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 2500); };

  async function saveBusiness() {
    try { await setSetting("prices", prices); await setSetting("tour_spots", spots); await reload(); flash("Saved ✓"); }
    catch (e) { flash("Couldn't save: " + (e as Error).message); }
  }

  return (
    <div className="page">
      <div className="pagehead"><div><h1>Settings</h1><p>{isAdmin ? "Prices, capacity and who can open this dashboard." : "Only Phil (admin) can change these."}</p></div>
        {msg && <span className="pill green">{msg}</span>}</div>

      <div className="card">
        <h2>Prices</h2>
        <div className="grid cols-4">
          {PLANS.map((p) => (
            <div key={p.id}>
              <label className="label" htmlFor={`pr-${p.id}`}>{p.label} {p.id === "baseline" ? "(one-off, $)" : "($/month)"}</label>
              <input id={`pr-${p.id}`} className="input" type="number" min={0} disabled={!isAdmin} value={prices[p.id] ?? 0}
                onChange={(e) => setPrices({ ...prices, [p.id]: Number(e.target.value) })} />
            </div>
          ))}
        </div>
        <div style={{ marginTop: 14, maxWidth: 220 }}>
          <label className="label" htmlFor="spots">Tour spots</label>
          <input id="spots" className="input" type="number" min={0} disabled={!isAdmin} value={spots} onChange={(e) => setSpots(Number(e.target.value))} />
        </div>
        {isAdmin && <button className="btn btn-ball" style={{ marginTop: 14 }} onClick={saveBusiness}>Save</button>}
      </div>

      <div className="card">
        <h2>Staff</h2>
        <p className="muted" style={{ marginBottom: 12 }}>Anyone on this list gets the dashboard when they create their account with that email.</p>
        <div className="rows">
          {staff.map((s) => (
            <div className="row" key={s.email}>
              <span>{s.email}</span>
              <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <span className="pill">{s.role === "admin" ? "Admin" : "Coach"}</span>
                {isAdmin && s.email !== profile?.email && <button className="btn btn-danger btn-sm" onClick={async () => { await removeStaff(s.email); setStaff(await listStaff()); }}>Remove</button>}
              </span>
            </div>
          ))}
        </div>
        {isAdmin && !demo && (
          <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
            <input className="input" style={{ maxWidth: 300 }} type="email" placeholder="email@example.com" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
            <select className="select" style={{ width: "auto" }} value={newRole} onChange={(e) => setNewRole(e.target.value as "coach" | "admin")}>
              <option value="coach">Coach</option><option value="admin">Admin</option>
            </select>
            <button className="btn btn-sm" disabled={!newEmail.includes("@")} onClick={async () => { await addStaff(newEmail, newRole); setNewEmail(""); setStaff(await listStaff()); flash("Added ✓"); }}>Add</button>
          </div>
        )}
      </div>

      <div className="card">
        <h2>Test data</h2>
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input type="checkbox" checked={showTest} onChange={(e) => setShowTest(e.target.checked)} />
          Show test players and leads (marked TEST) in the dashboard
        </label>
      </div>
    </div>
  );
}
