"use client";
/* Profile picture (Phil, Jan 1): a fun avatar or a photo from the phone. Stored small (160 px JPEG) in the player's file. */
export type AvatarData = { kind: "emoji"; v: string; bg: string } | { kind: "photo"; src: string; full?: string; orig?: string; crop?: { z: number; x: number; y: number }; at?: string } | null | undefined;
const BG = ["#e6e550", "#f5b36b", "#ff9a5a", "#ff8a65", "#9fb3c8", "#c8a97e", "#b08968", "#e0e0e0", "#8fe3b0", "#7ab8ff", "#b39ddb", "#ffe082", "#ff8a80", "#ffd54f", "#80deea", "#f48fb1"];
const EMO = ["🎾", "🦁", "🐯", "🦊", "🐺", "🦅", "🐻", "🐼", "🐸", "🦈", "🚀", "⚡", "🔥", "🏆", "💎", "👑",
  "🐨", "🐵", "🦄", "🐙", "🦖", "🐬", "🦉", "🐝", "🐧", "🦒", "🐆", "🦓", "🐲", "🦋", "🐢", "🐳",
  "🌟", "🌈", "🌊", "⛰️", "🌵", "🍀", "🌻", "🍉", "🥑", "🍩", "🎯", "🎸", "🎧", "🏄", "🚴", "🏅"];
export const AVATARS: { v: string; bg: string }[] = EMO.map((v, i) => ({ v, bg: BG[i % BG.length] }));

export default function Avatar({ avatar, name, size = 40 }: { avatar?: AvatarData; name: string; size?: number }) {
  const st = { width: size, height: size, fontSize: Math.round(size * 0.5) };
  if (avatar?.kind === "photo") return <span className="avatar" style={st}><img src={size > 80 && avatar.full ? avatar.full : avatar.src} alt="" loading="lazy" /></span>;
  if (avatar?.kind === "emoji") return <span className="avatar" style={{ ...st, background: avatar.bg }} aria-hidden="true">{avatar.v}</span>;
  return <span className="avatar" style={{ ...st, fontSize: Math.round(size * 0.42) }} aria-hidden="true">{(name || "?").slice(0, 1).toUpperCase()}</span>;
}

/** Phone photo → square 160 px JPEG data URL (about 10 KB). */
export function shrinkPhoto(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const S = 160, c = document.createElement("canvas"); c.width = S; c.height = S;
      const k = Math.min(img.width, img.height), x = (img.width - k) / 2, y = (img.height - k) / 2;
      c.getContext("2d")!.drawImage(img, x, y, k, k, 0, 0, S, S);
      URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Couldn't read that picture.")); };
    img.src = url;
  });
}
