// Serve the body-tracking engine (MediaPipe WASM) from our own site instead of a third-party CDN.
import { cpSync, mkdirSync } from "node:fs";
mkdirSync("public/mediapipe", { recursive: true });
for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) cpSync(`node_modules/@mediapipe/tasks-vision/wasm/${f}`, `public/mediapipe/${f}`);
console.log("MediaPipe WASM copied to public/mediapipe");
