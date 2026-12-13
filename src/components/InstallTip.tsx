"use client";
import { useEffect, useState } from "react";

/* "Put the app on your home screen" tip, shown on phones that are still in the browser. Dismissable. */
export function InstallTip() {
  const [show, setShow] = useState<"ios" | "android" | null>(null);
  useEffect(() => {
    let dismissed = false;
    try { dismissed = localStorage.getItem("dm-install-tip") === "no"; } catch { /* storage off */ }
    const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    const ua = navigator.userAgent;
    const phone = /iPhone|iPad|iPod|Android/i.test(ua);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!dismissed && !standalone && phone) setShow(/iPhone|iPad|iPod/i.test(ua) ? "ios" : "android");
  }, []);
  if (!show) return null;
  const close = () => { try { localStorage.setItem("dm-install-tip", "no"); } catch { /* storage off */ } setShow(null); };
  return (
    <div className="tile installtip">
      <button type="button" className="tipx" onClick={close} aria-label="Hide this tip">✕</button>
      <p className="eyebrow">Tip</p>
      <h3>Put Durand Method on your home screen</h3>
      <p>{show === "ios"
        ? "In Safari, tap the Share button (square with an arrow), then “Add to Home Screen”. It opens full screen, like an app."
        : "Tap the ⋮ menu in Chrome, then “Add to Home screen” or “Install app”. It opens full screen, like an app."}</p>
    </div>
  );
}
