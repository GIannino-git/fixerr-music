// Generates a 6-second soft synthesized tone (original, no third-party rights)
// used only for testing the player with placeholder releases.
import { writeFileSync } from "node:fs";
const rate = 22050, secs = 6, n = rate * secs;
const data = Buffer.alloc(n * 2);
for (let i = 0; i < n; i++) {
  const t = i / rate;
  const env = Math.min(1, t * 4) * Math.min(1, (secs - t) * 2);
  const beat = Math.exp(-((t * 2) % 1) * 9);
  const v = env * (0.18 * Math.sin(2 * Math.PI * 110 * t) * beat + 0.08 * Math.sin(2 * Math.PI * 220 * t + Math.sin(t * 3)));
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2);
}
const h = Buffer.alloc(44);
h.write("RIFF", 0); h.writeUInt32LE(36 + data.length, 4); h.write("WAVE", 8); h.write("fmt ", 12);
h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24);
h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(data.length, 40);
writeFileSync("public/audio/demo-tone.wav", Buffer.concat([h, data]));
console.log("wrote public/audio/demo-tone.wav");
