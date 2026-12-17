import type { NextRequest } from "next/server";

/* Natural coach voice for the guided tests. Turns a sentence into an MP3 with a text-to-speech service.
   - ELEVENLABS_API_KEY (+ optional ELEVENLABS_VOICE_ID): most human-sounding; pick a French-accented male voice in their library.
   - otherwise OPENAI_API_KEY: gpt-4o-mini-tts, told to speak like a warm French coach.
   The same sentence always gives the same URL, so Vercel's CDN caches it: each sentence is paid for once, not once per player.
   With no key set the route answers 501 and the app falls back to the phone's built-in voice. */

const COACH = "You are a warm, upbeat tennis fitness coach from France speaking English with a light, natural French accent. " +
  "Sound like a real person encouraging an athlete in the room: relaxed, friendly, clear, not robotic. Short natural pauses between instructions.";

export async function GET(req: NextRequest) {
  const text = (req.nextUrl.searchParams.get("t") || "").slice(0, 1500).trim();
  if (!text) return new Response("No text", { status: 400 });
  const origin = req.headers.get("referer") || "";
  if (origin && !origin.includes(req.nextUrl.host)) return new Response("Forbidden", { status: 403 });

  const eleven = process.env.ELEVENLABS_API_KEY, openai = process.env.OPENAI_API_KEY;
  let res: Response | null = null;
  let used = "none";
  try {
    if (eleven) {
      // Alex ("Seductive, Gentle and Pleasant"), Phil’s pick (ElevenLabs voice library). If the plan doesn't allow
      // library voices through the API, fall back to a built-in ElevenLabs voice so it still sounds human.
      const call = (voice: string) => fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_64`, {
        method: "POST", headers: { "xi-api-key": eleven, "Content-Type": "application/json", Accept: "audio/mpeg" },
        body: JSON.stringify({ text, model_id: process.env.ELEVENLABS_MODEL || "eleven_flash_v2_5", voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.3 } }),
      });
      used = "alex"; res = await call(process.env.ELEVENLABS_VOICE_ID || "dDpKZ6xv1gpboV4okVbc");
      if (!res.ok && res.status !== 401 && res.status !== 429) { used = `fallback(${res.status})`; res = await call("pNInz6obpgDQGcFmaJgB"); }
    } else if (openai) {
      res = await fetch("https://api.openai.com/v1/audio/speech", {
        method: "POST", headers: { Authorization: `Bearer ${openai}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: "gpt-4o-mini-tts", voice: process.env.OPENAI_TTS_VOICE || "ash", input: text, instructions: COACH, response_format: "mp3" }),
      });
    } else return new Response("No voice service set up", { status: 501 });
  } catch { return new Response("Voice service unreachable", { status: 502 }); }

  if (!res.ok) return new Response(`Voice service error ${res.status}`, { status: 502 });
  return new Response(res.body, { headers: {
    "Content-Type": "audio/mpeg", "X-Voice": used,
    "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
  } });
}
