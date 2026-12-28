/* The results email: same intro and content as the in-app results, as plain HTML that works in Gmail/Outlook/iPhone Mail. */
import type { AthleteData } from "./athlete";
import { ALL_TESTS, TESTS, rateTest, RATING_LABEL } from "./tests";
import { resultShown, unitsOf } from "./units";
import { buildReport, INTRO, LEVEL_COLOR, LEVEL_LABEL, type CatScore } from "./report";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

export function resultsEmail(d: AthleteData, firstName: string, appUrl: string) {
  const r = buildReport(d), u = unitsOf(d), res = d?.baseline?.results || {};
  const bar = (c: CatScore) => `
    <tr><td style="padding:6px 0;font:600 14px Arial;color:#1d2a44">${esc(c.name)}</td>
      <td style="padding:6px 0;width:55%"><div style="background:#eef0f4;border-radius:6px;height:12px"><div style="background:${LEVEL_COLOR[c.level]};width:${c.score}%;height:12px;border-radius:6px"></div></div></td>
      <td style="padding:6px 0 6px 10px;font:700 14px Arial;color:${LEVEL_COLOR[c.level]};white-space:nowrap">${c.score} · ${LEVEL_LABEL[c.level]}</td></tr>`;
  const block = (title: string, color: string, list: CatScore[], line: (c: CatScore) => string) => !list.length ? "" : `
    <h3 style="font:700 15px Arial;color:${color};margin:20px 0 6px">${title}</h3>
    ${list.map((c) => `<p style="font:14px/1.5 Arial;color:#1d2a44;margin:0 0 10px"><b>${esc(c.name)} ${c.score}</b><br>${line(c)}</p>`).join("")}`;
  const tests = TESTS.map((g) => {
    const sk = d?.baseline?.skipped || {}, why = d?.baseline?.skipReason || {};
    const rows = g.tests.filter((t) => res[t.id] || sk[t.id]).map((t0) => {
      if (!res[t0.id]) return `<tr><td style="padding:4px 0;font:13px Arial;color:#1d2a44">⚠ ${esc(t0.name)}</td><td style="padding:4px 0;font:13px Arial;color:#b36b00;text-align:right">N/A · ${esc(String(why[t0.id] || "not done"))}</td></tr>`;
      const t = ALL_TESTS.find((x) => x.id === t0.id)!, rt = rateTest(t, d);
      return `<tr><td style="padding:4px 0;font:13px Arial;color:#1d2a44">${esc(t.name)}</td><td style="padding:4px 0;font:13px Arial;color:#1d2a44;text-align:right">${esc(resultShown(t, res[t.id], u))}${rt ? ` <span style="color:#6b7280">· ${RATING_LABEL[rt.rating]}</span>` : ""}</td></tr>`;
    }).join("");
    return rows ? `<h4 style="font:700 13px Arial;color:#6b7280;text-transform:uppercase;margin:16px 0 4px">${g.sec}</h4><table width="100%" cellpadding="0" cellspacing="0">${rows}</table>` : "";
  }).join("");

  const html = `<!doctype html><html><body style="margin:0;background:#f4f5f7">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:20px 10px">
  <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:12px;overflow:hidden">
    <tr><td style="background:#1d2a44;padding:18px 24px;font:800 20px Arial;color:#fff">DURAND <span style="color:#e8e44a;font-weight:400;letter-spacing:2px">METHOD</span></td></tr>
    <tr><td style="padding:24px">
      <p style="font:16px/1.5 Arial;color:#1d2a44;margin:0 0 12px">Hi ${esc(firstName || "there")},</p>
      <p style="font:15px/1.6 Arial;color:#1d2a44;margin:0 0 18px">${esc(INTRO)}</p>
      ${r.overall != null ? `<p style="font:700 18px Arial;color:#1d2a44;margin:0 0 6px">Overall: ${r.overall}/100 <span style="font:13px Arial;color:#6b7280">· ${r.done} of ${r.total} tests</span></p>` : ""}
      <p style="font:12px Arial;color:#6b7280;margin:0 0 8px">Scores out of 100 compared with players your age and sex. Green 75+ = strength, yellow 50–74 = OK, red under 50 = to improve.</p>
      <table width="100%" cellpadding="0" cellspacing="0">${r.cats.map(bar).join("")}</table>
      ${block("Your strengths", LEVEL_COLOR.strength, r.strengths, (c) => `Best: ${esc(c.best.join(", "))}. We keep it with about 1 session a week.`)}
      ${block("Areas to improve", LEVEL_COLOR.weak, r.improve, (c) => `Lowest: ${esc(c.lowest.join(", "))}. ${esc(c.advice)}`)}
      ${block("Maintaining your level", "#b38700", r.maintain, () => "Keep your current training.")}
      ${r.sides.length ? `<h3 style="font:700 15px Arial;color:#d64545;margin:20px 0 6px">Left / right balance</h3><p style="font:14px/1.5 Arial;color:#1d2a44;margin:0">${esc(r.sides.join(" · "))}. We add extra single-side work on the weaker side.</p>` : ""}
      ${r.skipped.length ? `<p style="font:13px/1.5 Arial;color:#6b7280;margin:16px 0 0">Not done: ${esc(r.skipped.map((s) => `${s.name} (${s.reason.toLowerCase()})`).join(", "))}. Sébastien knows and plans around it.</p>` : ""}
      <h3 style="font:700 15px Arial;color:#1d2a44;margin:24px 0 0">All your results</h3>${tests}
      <p style="text-align:center;margin:28px 0 8px"><a href="${esc(appUrl)}" style="background:#e8e44a;color:#1d2a44;font:700 15px Arial;padding:12px 24px;border-radius:99px;text-decoration:none">Open the app</a></p>
      <p style="font:14px/1.5 Arial;color:#1d2a44;margin:20px 0 0">Talk soon,<br>Sébastien · Durand Method</p>
    </td></tr></table></td></tr></table></body></html>`;
  const text = `Hi ${firstName || "there"},\n\n${INTRO}\n\n` + (r.overall != null ? `Overall: ${r.overall}/100 (${r.done} of ${r.total} tests)\n` : "") +
    r.cats.map((c) => `${c.name}: ${c.score} (${LEVEL_LABEL[c.level]})`).join("\n") + `\n\nOpen the app: ${appUrl}\n\nSébastien · Durand Method`;
  return { subject: "Your fitness test results", html, text };
}
