/* Ball mark from the V1 brand. */
export function Mark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <defs><clipPath id="dmc"><circle cx="20" cy="20" r="18" /></clipPath></defs>
      <circle cx="20" cy="20" r="18" fill="#e6e550" />
      <g clipPath="url(#dmc)" fill="none" stroke="#1d2b44" strokeLinecap="round" opacity=".28" strokeWidth="1.1">
        <path d="M3 6C12 13 12 27 3 34" /><path d="M37 6C28 13 28 27 37 34" />
      </g>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 9.5C37 8.5 37 31.5 11 30.5" stroke="#e6e550" strokeWidth="5" />
        <path d="M11 9.5C37 8.5 37 31.5 11 30.5" stroke="#1d2b44" strokeWidth="2.6" />
        <path d="M11 9.5L19 23L27.5 9.5V31.5" stroke="#e6e550" strokeWidth="5" />
        <path d="M11 9.5L19 23L27.5 9.5V31.5" stroke="#1d2b44" strokeWidth="2.2" />
        <path d="M11 9.5V30.5" stroke="#1d2b44" strokeWidth="3" />
      </g>
    </svg>
  );
}

export function Brand({ sub }: { sub?: string }) {
  return (
    <span className="brand">
      <Mark />
      <span><b>Durand</b>{sub ? <em>{sub}</em> : <em>Method</em>}</span>
    </span>
  );
}
