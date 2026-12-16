"use client";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { Frame } from "@/lib/pose";

/* Camera + body tracking, entirely on the phone. MediaPipe Pose (Google) finds 33 body points
   in each frame; we draw them over the picture and hand every frame to the test that's running. */

const WASM = "/mediapipe"; // copied from node_modules at build (scripts/copy-mediapipe.mjs)
const MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task";

const BONES: [number, number][] = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28],
  [27, 29], [29, 31], [27, 31], [28, 30], [30, 32], [28, 32], [15, 19], [16, 20], [7, 11], [8, 12]];

export interface PoseCamHandle { snapshot: (w?: number) => string | null }
interface Props {
  facing: "user" | "environment";
  onFrame: (f: Frame | null, t: number) => void;
  /** Points to highlight (the ones the test needs). */
  focus?: number[];
  onStatus?: (s: "loading" | "ready" | "error", msg?: string) => void;
  /** Lines to draw, in video pixels (e.g. the finish line). */
  lines?: { a: { x: number; y: number }; b: { x: number; y: number } }[];
  /** Tap on the picture, in video pixels. */
  onTap?: (x: number, y: number) => void;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let landmarkerP: Promise<any> | null = null;
async function getLandmarker() {
  // Test hook: automated tests feed made-up body points instead of running the model.
  const mock = (globalThis as { __DM_POSE_MOCK?: (t: number) => unknown }).__DM_POSE_MOCK;
  if (mock) return { detectForVideo: (_v: unknown, t: number) => ({ landmarks: [mock(t / 1000)], worldLandmarks: [] }) };
  if (!landmarkerP) {
    landmarkerP = (async () => {
      const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
      const files = await FilesetResolver.forVisionTasks(WASM);
      const opts = (delegate: "GPU" | "CPU") => ({ baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: "VIDEO" as const, numPoses: 1,
        minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
      try { return await PoseLandmarker.createFromOptions(files, opts("GPU")); }
      catch { return await PoseLandmarker.createFromOptions(files, opts("CPU")); }
    })();
    landmarkerP.catch(() => { landmarkerP = null; });
  }
  return landmarkerP;
}

export const PoseCam = forwardRef<PoseCamHandle, Props>(function PoseCam({ facing, onFrame, focus, onStatus, lines, onTap }, ref) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cb = useRef(onFrame); cb.current = onFrame;
  const st = useRef(onStatus); st.current = onStatus;
  const foc = useRef(focus); foc.current = focus;
  const lns = useRef(lines); lns.current = lines;
  const [err, setErr] = useState("");

  useImperativeHandle(ref, () => ({
    snapshot: (w = 320) => {
      const c = canvas.current; if (!c || !c.width) return null;
      const o = document.createElement("canvas"); o.width = w; o.height = Math.round((c.height / c.width) * w);
      o.getContext("2d")!.drawImage(c, 0, 0, o.width, o.height);
      return o.toDataURL("image/jpeg", 0.6);
    },
  }));

  useEffect(() => {
    let stream: MediaStream | null = null, raf = 0, stop = false, lastT = -1;
    st.current?.("loading");
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        if (stop) return;
        const v = video.current!; v.srcObject = stream; await v.play();
        const lm = await getLandmarker();
        if (stop) return;
        st.current?.("ready");
        const loop = () => {
          if (stop) return;
          raf = requestAnimationFrame(loop);
          if (v.readyState < 2 || v.currentTime === lastT) return;
          lastT = v.currentTime;
          const now = performance.now();
          const W = v.videoWidth, H = v.videoHeight, c = canvas.current!;
          if (c.width !== W) { c.width = W; c.height = H; }
          const ctx = c.getContext("2d")!;
          ctx.save();
          if (facing === "user") { ctx.translate(W, 0); ctx.scale(-1, 1); }
          ctx.drawImage(v, 0, 0, W, H);
          let frame: Frame | null = null;
          try {
            const res = lm.detectForVideo(v, now);
            const n = res.landmarks?.[0];
            if (n) {
              frame = { p: n.map((q: { x: number; y: number; visibility?: number }) => ({ x: q.x * W, y: q.y * H, v: q.visibility ?? 1 })),
                w: res.worldLandmarks?.[0] ?? null, width: W, height: H };
              const f = new Set(foc.current || []);
              ctx.lineWidth = Math.max(3, W / 250); ctx.lineCap = "round";
              for (const [a, b] of BONES) {
                const A = frame.p[a], B = frame.p[b]; if (A.v < 0.3 || B.v < 0.3) continue;
                ctx.strokeStyle = f.has(a) && f.has(b) ? "#e6e550" : "rgba(251,246,236,.55)";
                ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
              }
              for (let i = 11; i < 33; i++) {
                const P = frame.p[i]; if (P.v < 0.3) continue;
                ctx.fillStyle = f.has(i) ? "#e6e550" : "rgba(251,246,236,.8)";
                ctx.beginPath(); ctx.arc(P.x, P.y, f.has(i) ? W / 140 : W / 220, 0, Math.PI * 2); ctx.fill();
              }
            }
          } catch { /* skip a bad frame */ }
          for (const l of lns.current || []) {
            ctx.strokeStyle = "#e6e550"; ctx.lineWidth = Math.max(4, W / 200); ctx.setLineDash([W / 60, W / 90]);
            ctx.beginPath(); ctx.moveTo(l.a.x, l.a.y); ctx.lineTo(l.b.x, l.b.y); ctx.stroke(); ctx.setLineDash([]);
            for (const q of [l.a, l.b]) { ctx.fillStyle = "#e6e550"; ctx.beginPath(); ctx.arc(q.x, q.y, W / 90, 0, Math.PI * 2); ctx.fill(); }
          }
          ctx.restore();
          cb.current(frame, now / 1000);
        };
        loop();
      } catch (e) {
        const m = e instanceof Error && /Permission|NotAllowed/i.test(e.name + e.message)
          ? "The camera is blocked. Allow camera access for this site in your browser settings, then reload."
          : "The camera or the body tracker couldn't start. Check your connection and reload.";
        setErr(m); st.current?.("error", m);
      }
    })();
    return () => { stop = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, [facing]);

  return (
    <div className="camwrap">
      <video ref={video} playsInline muted style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }} />
      <canvas ref={canvas} className="camcanvas" onClick={(e) => {
        if (!onTap || !canvas.current) return;
        const r = canvas.current.getBoundingClientRect(), c = canvas.current;
        let x = ((e.clientX - r.left) / r.width) * c.width; const y = ((e.clientY - r.top) / r.height) * c.height;
        if (facing === "user") x = c.width - x;
        onTap(x, y);
      }} style={onTap ? { cursor: "crosshair" } : undefined} />
      {err && <div className="camerr">{err}</div>}
    </div>
  );
});
