/* 4-week readiness line with the player's usual level as a dashed line. Gaps where no check-in. */
export function Trend({ series, baseline, height = 90 }: { series: { day: string; score: number | null }[]; baseline: number | null; height?: number }) {
  const W = 700, H = height, pad = 6, n = series.length;
  const x = (i: number) => pad + (i * (W - 2 * pad)) / Math.max(1, n - 1);
  const y = (v: number) => H - pad - (v / 100) * (H - 2 * pad);
  const segs: string[] = []; let cur = "";
  series.forEach((p, i) => { if (p.score == null) { if (cur) segs.push(cur); cur = ""; } else cur += `${cur ? "L" : "M"}${x(i).toFixed(1)},${y(p.score).toFixed(1)}`; });
  if (cur) segs.push(cur);
  const last = [...series].reverse().find((p) => p.score != null);
  const li = last ? series.indexOf(last) : -1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", maxHeight: 180, display: "block" }} role="img" aria-label={`Readiness over 4 weeks${last ? `, latest ${last.score}` : ""}${baseline != null ? `, usual ${baseline}` : ""}`}>
      <rect x={pad} y={y(50)} width={W - 2 * pad} height={y(0) - y(50)} fill="#fdecea" opacity=".5" />
      {baseline != null && <line x1={pad} x2={W - pad} y1={y(baseline)} y2={y(baseline)} stroke="#7b8599" strokeDasharray="4 4" strokeWidth="1" />}
      {segs.map((d, i) => <path key={i} d={d} fill="none" stroke="#1d2b44" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />)}
      {series.map((p, i) => p.score != null && <circle key={i} cx={x(i)} cy={y(p.score)} r={i === li ? 4 : 2.2} fill={p.score < 50 ? "#c8372d" : "#1d2b44"}><title>{`${p.day}: ${p.score}`}</title></circle>)}
    </svg>
  );
}
