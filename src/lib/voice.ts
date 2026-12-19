"use client";
/* The coach's voice in the guided tests.
   It plays real audio (an <audio> element), which phones play even with the silent switch on, and uses a
   natural voice from /api/tts. If no voice service is set up, it falls back to the phone's built-in voice
   (which iPhones mute in silent mode). Phones only allow sound after a tap, so unlock() runs inside the first tap. */

let el: HTMLAudioElement | null = null;
let useServer = true;
let builtinTalking = false;
const SILENT = "/silence.mp3";
/* While the camera runs, sound must use "play-and-record": "playback" makes iPhones pause the camera. */
let camOn = false;
export function setCamOn(on: boolean) { camOn = on; }

function audio() {
  if (!el) { el = new Audio(); el.setAttribute("playsinline", ""); el.preload = "auto"; }
  return el;
}
const clean = (t: string) => t.replace(/–/g, " to ").replace(/(\d) m\b/g, "$1 meters").replace(/\s+/g, " ").trim();

/** Call inside a tap: lets the page play sound from then on. */
export function unlock() {
  // Safari 16.4+: ask for "playback" audio, which ignores the silent switch where the phone allows it.
  try { const n = navigator as Navigator & { audioSession?: { type: string } }; if (n.audioSession) n.audioSession.type = camOn ? "play-and-record" : "playback"; } catch { /* ignore */ }
  try { const a = audio(); a.onerror = null; a.src = SILENT; a.play().catch(() => {}); } catch { /* ignore */ }
  try { const ss = window.speechSynthesis; ss.resume(); const u = new SpeechSynthesisUtterance(" "); u.volume = 0; ss.speak(u); } catch { /* ignore */ }
}

function builtin(text: string) {
  try {
    const ss = window.speechSynthesis;
    const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = 0.98;
    const vs = ss.getVoices();
    const v = vs.find((x) => /^en(-|_)/i.test(x.lang) && /premium|enhanced|natural/i.test(x.name)) || vs.find((x) => /^en(-|_)US/i.test(x.lang) && x.localService) || vs.find((x) => /^en/i.test(x.lang));
    if (v) u.voice = v;
    u.onstart = () => { builtinTalking = true; }; u.onend = u.onerror = () => { builtinTalking = false; };
    if (ss.speaking || ss.pending) { ss.cancel(); setTimeout(() => { ss.resume(); ss.speak(u); }, 80); } else { ss.resume(); ss.speak(u); }
    builtinTalking = true;
  } catch { /* no voice */ }
}

export function speak(raw: string) {
  const text = clean(raw); if (!text) return;
  if (!useServer) { builtin(text); return; }
  const a = audio();
  try { window.speechSynthesis?.cancel(); } catch { /* ignore */ }
  a.onerror = () => { if (a.src.includes("/api/tts")) { useServer = false; builtin(text); } };
  a.src = `/api/tts?t=${encodeURIComponent(text)}`;
  a.play().catch(() => { /* blocked or failed: onerror handles a missing service */ });
}

export function stop() {
  try { el?.pause(); } catch { /* ignore */ }
  try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
  builtinTalking = false;
}

/** Still talking? (used to wait for instructions to finish) */
export function talking() {
  if (el && !el.paused && !el.ended && el.src && !el.src.endsWith(SILENT)) return true;
  try { return builtinTalking || window.speechSynthesis.speaking; } catch { return false; }
}
