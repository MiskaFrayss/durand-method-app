"use client";
import { useEffect, useRef, useState } from "react";
import { speak, unlock } from "@/lib/voice";

/* Timer photo for positions a player can't see themselves (hands behind the back, arms against the wall…).
   Prop the phone up, tap "Take photo in 5 s", get in position: the phone counts down out loud and takes the picture.
   The photo is shown to the player to pick their result, and kept (small) for Sébastien. */
export function PhotoTimer({ where, when, photo, onPhoto }: { where: string; when: string; photo?: string | null; onPhoto: (jpg: string | null) => void }) {
  const [on, setOn] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [count, setCount] = useState(0);
  const [delay, setDelay] = useState(5);
  const [err, setErr] = useState("");
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!on) return;
    let stream: MediaStream | null = null, stop = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        if (stop) { stream.getTracks().forEach((t) => t.stop()); return; }
        if (video.current) { video.current.srcObject = stream; await video.current.play(); }
      } catch { setErr("The camera is blocked. Allow camera access for this site, then try again."); }
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [on, facing]);

  const shoot = () => {
    const v = video.current; if (!v || !v.videoWidth) return;
    const w = 480, h = Math.round((v.videoHeight / v.videoWidth) * w), c = document.createElement("canvas");
    c.width = w; c.height = h; const ctx = c.getContext("2d")!;
    if (facing === "user") { ctx.translate(w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(v, 0, 0, w, h);
    onPhoto(c.toDataURL("image/jpeg", 0.7)); setOn(false);
    try { navigator.vibrate?.(100); } catch { /* not supported */ }
  };
  const start = () => {
    unlock(); setCount(delay); speak(`${when} Photo in ${delay} seconds.`);
    let n = delay;
    const h = setInterval(() => {
      n -= 1; setCount(n);
      if (n <= 3 && n > 0) speak(String(n));
      if (n <= 0) { clearInterval(h); shoot(); speak("Got it."); }
    }, 1000);
  };

  if (!on) return (
    <div className="phototimer">
      {photo ? (
        <>
          <img src={photo} alt="Your timer photo" className="camphoto" />
          <div className="pnav" style={{ marginTop: 6 }}>
            <button type="button" className="plink" onClick={() => { setErr(""); setOn(true); }}>Retake the photo</button>
            <button type="button" className="plink" onClick={() => onPhoto(null)}>Remove it</button>
          </div>
        </>
      ) : (
        <button type="button" className="btn btn-ghostd" onClick={() => { setErr(""); setOn(true); }}>📷 Check yourself with a timer photo</button>
      )}
      <p className="phelp" style={{ marginTop: 6 }}>Can&apos;t see the position yourself? Prop your phone up, start the timer, get in position: it takes the picture for you.</p>
    </div>
  );
  return (
    <div className="phototimer">
      <p className="phelp"><b>Phone:</b> {where}</p>
      <div className="camwrap" style={{ marginTop: 8 }}>
        <video ref={video} playsInline muted className="camcanvas" style={facing === "user" ? { transform: "scaleX(-1)" } : undefined} />
        {count > 0 && <div className="camhud"><div className="cambig">{count}</div></div>}
        {err && <div className="camerr">{err}</div>}
      </div>
      <div className="pchips" style={{ marginTop: 8 }}>
        <span className="phelp" style={{ alignSelf: "center" }}>Timer</span>
        {[5, 10].map((s) => <button key={s} type="button" className="pchip" aria-pressed={delay === s} onClick={() => setDelay(s)}>{s} s</button>)}
        <button type="button" className="pchip" onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}>Flip camera</button>
      </div>
      <button type="button" className="btn btn-ball" style={{ width: "100%", marginTop: 8 }} disabled={count > 0 || !!err} onClick={start}>
        {count > 0 ? `Photo in ${count}…` : `Take the photo in ${delay} s`}</button>
      <button type="button" className="plink" style={{ marginTop: 6 }} onClick={() => setOn(false)}>Cancel</button>
    </div>
  );
}
