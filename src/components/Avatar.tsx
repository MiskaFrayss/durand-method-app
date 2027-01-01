"use client";
/* Profile picture (Phil, Jan 1): a fun avatar or a photo from the phone. Stored small (160 px JPEG) in the player's file. */
export type AvatarData = { kind: "emoji"; v: string; bg: string } | { kind: "photo"; src: string; orig?: string; crop?: { z: number; x: number; y: number } } | null | undefined;
export const AVATARS: { v: string; bg: string }[] = [
  { v: "🎾", bg: "#e6e550" }, { v: "🦁", bg: "#f5b36b" }, { v: "🐯", bg: "#ff9a5a" }, { v: "🦊", bg: "#ff8a65" },
  { v: "🐺", bg: "#9fb3c8" }, { v: "🦅", bg: "#c8a97e" }, { v: "🐻", bg: "#b08968" }, { v: "🐼", bg: "#e0e0e0" },
  { v: "🐸", bg: "#8fe3b0" }, { v: "🦈", bg: "#7ab8ff" }, { v: "🚀", bg: "#b39ddb" }, { v: "⚡", bg: "#ffe082" },
  { v: "🔥", bg: "#ff8a80" }, { v: "🏆", bg: "#ffd54f" }, { v: "💎", bg: "#80deea" }, { v: "👑", bg: "#f48fb1" },
];

export default function Avatar({ avatar, name, size = 40 }: { avatar?: AvatarData; name: string; size?: number }) {
  const st = { width: size, height: size, fontSize: Math.round(size * 0.5) };
  if (avatar?.kind === "photo") return <span className="avatar" style={st}><img src={avatar.src} alt="" /></span>;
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
