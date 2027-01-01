"use client";
/* Adjust a profile photo (Phil, Jan 1): drag to center, pinch or slide to zoom, then save a 160 px round picture. */
import { useEffect, useRef, useState } from "react";

const V = 260; // viewport size, px
export type Crop = { z: number; x: number; y: number };

export default function PhotoEditor({ src, crop, onSave, onCancel }: { src: string; crop?: Crop; onSave: (out: Blob, crop: Crop, thumb: Blob) => void; onCancel: () => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [c, setC] = useState<Crop>(crop || { z: 1, x: 0, y: 0 });
  const pts = useRef(new Map<number, { x: number; y: number }>()), pinch = useRef<{ d: number; z: number } | null>(null);
  useEffect(() => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => setImg(i); i.src = src; }, [src]);

  const s0 = img ? V / Math.min(img.width, img.height) : 1;
  const clamp = (k: Crop): Crop => {
    if (!img) return k;
    const z = Math.min(4, Math.max(1, k.z)), s = s0 * z, mx = (img.width * s - V) / 2, my = (img.height * s - V) / 2;
    return { z, x: Math.max(-mx, Math.min(mx, k.x)), y: Math.max(-my, Math.min(my, k.y)) };
  };
  const down = (e: React.PointerEvent) => { (e.target as Element).setPointerCapture(e.pointerId); pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.current.size === 2) { const [a, b] = [...pts.current.values()]; pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), z: c.z }; } };
  const move = (e: React.PointerEvent) => {
    const p = pts.current.get(e.pointerId); if (!p) return;
    const nx = e.clientX, ny = e.clientY;
    if (pts.current.size === 2 && pinch.current) {
      pts.current.set(e.pointerId, { x: nx, y: ny }); const [a, b] = [...pts.current.values()];
      const z = pinch.current.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.d; setC((k) => clamp({ ...k, z }));
    } else { setC((k) => clamp({ ...k, x: k.x + nx - p.x, y: k.y + ny - p.y })); pts.current.set(e.pointerId, { x: nx, y: ny }); }
  };
  const up = (e: React.PointerEvent) => { pts.current.delete(e.pointerId); if (pts.current.size < 2) pinch.current = null; };
  // Two sizes: 1080 px for the big view (sharp on any phone), 256 px for lists.
  const render = (S: number, q: number) => new Promise<Blob | null>((res) => {
    const f = S / V, cv = document.createElement("canvas"); cv.width = S; cv.height = S;
    const ctx = cv.getContext("2d")!; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#1c2a44"; ctx.fillRect(0, 0, S, S);
    ctx.translate(S / 2 + c.x * f, S / 2 + c.y * f); ctx.scale(s0 * c.z * f, s0 * c.z * f); ctx.drawImage(img!, -img!.width / 2, -img!.height / 2);
    cv.toBlob(res, "image/jpeg", q);
  });
  const save = async () => {
    if (!img) return;
    const [big, thumb] = await Promise.all([render(1080, 0.92), render(256, 0.88)]);
    if (big && thumb) onSave(big, c, thumb);
  };

  return (
    <div className="dmwrap" role="dialog" aria-modal="true" aria-label="Adjust your photo">
      <div className="dmbox" style={{ textAlign: "center" }}>
        <h3 style={{ marginBottom: 4 }}>Adjust your photo</h3>
        <p className="phelp" style={{ margin: "0 0 12px" }}>Drag to move, pinch or slide to zoom.</p>
        <div className="cropview" style={{ width: V, height: V }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onWheel={(e) => setC((k) => clamp({ ...k, z: k.z * (e.deltaY < 0 ? 1.06 : 0.94) }))}>
          {img && <img src={src} crossOrigin="anonymous" alt="" draggable={false} style={{ width: img.width * s0 * c.z, height: img.height * s0 * c.z, transform: `translate(-50%, -50%) translate(${c.x}px, ${c.y}px)` }} />}
          <span className="cropring" aria-hidden="true" />
        </div>
        <input type="range" min={1} max={4} step={0.01} value={c.z} aria-label="Zoom" onChange={(e) => setC((k) => clamp({ ...k, z: +e.target.value }))} style={{ width: V, margin: "14px 0 6px" }} />
        <div className="pnav">
          <button type="button" className="btn btn-ghostd" onClick={onCancel}>Cancel</button>
          <button type="button" className="btn btn-ball" disabled={!img} onClick={save}>Save</button>
        </div>
      </div>
    </div>
  );
}

/** Phone photo → JPEG, longest side 2400 px (kept so the picture can be re-adjusted later in good quality). */
export function loadOriginal(file: File): Promise<Blob> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, 2400 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? res(b) : rej(new Error("Couldn't read that picture."))), "image/jpeg", 0.92);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Couldn't read that picture.")); };
    img.src = url;
  });
}
