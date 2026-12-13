"use client";
import { useEffect, useRef, useState } from "react";

/* Built-in timer for timed tests: start, stop, and drop the time straight into the result.
   Stops by itself at the test's maximum (2 or 4 minutes). */
export function Stopwatch({ max, decimals = 0, onUse, disabled }: { max?: number; decimals?: number; onUse: (sec: number) => void; disabled?: boolean }) {
  const [ms, setMs] = useState(0);
  const [running, setRunning] = useState(false);
  const start = useRef(0);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const t = performance.now() - start.current;
      if (max && t >= max * 1000) {
        setMs(max * 1000); setRunning(false);
        try { navigator.vibrate?.(200); } catch { /* not supported */ }
        return;
      }
      setMs(t); raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => { if (raf.current) cancelAnimationFrame(raf.current); };
  }, [running, max]);

  const sec = ms / 1000;
  const shown = decimals ? sec.toFixed(decimals) : String(Math.floor(sec));
  const value = decimals ? +sec.toFixed(decimals) : Math.floor(sec);

  return (
    <div className="watch">
      <span className="wtime" aria-live="off">{shown}<small> s</small></span>
      {!running ? (
        <button type="button" className="btn btn-ball btn-sm" disabled={disabled} onClick={() => { start.current = performance.now() - (ms && ms < (max ?? Infinity) * 1000 ? ms : 0); if (ms >= (max ?? Infinity) * 1000) setMs(0); setRunning(true); }}>
          {ms ? "Resume" : "Start"}
        </button>
      ) : (
        <button type="button" className="btn btn-sm wstop" onClick={() => setRunning(false)}>Stop</button>
      )}
      {!running && ms > 0 && (
        <>
          <button type="button" className="btn btn-ghostd btn-sm" disabled={disabled} onClick={() => onUse(value)}>Use {shown} s</button>
          <button type="button" className="plink" onClick={() => setMs(0)}>Reset</button>
        </>
      )}
    </div>
  );
}
