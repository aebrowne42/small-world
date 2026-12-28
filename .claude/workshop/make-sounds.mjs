// Calculates the wind and the songs of the birds: node make-sounds.mjs   They are only made of numbers, so they belong to this game alone.
import fs from 'node:fs'; import path from 'node:path';
const OUT = path.join(import.meta.dirname, '../../assets/sounds'), RATE = 22050, dice = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function write(name, list, loud) {
  let top = 0; for (const n of list) top = Math.max(top, Math.abs(n)); const b = Buffer.alloc(44 + list.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + list.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(list.length * 2, 40);
  list.forEach((n, i) => b.writeInt16LE(Math.round(n / top * loud * 32767), 44 + i * 2)); fs.writeFileSync(path.join(OUT, name), b); console.log(name, `${(list.length / RATE).toFixed(1)} s, ${Math.round(b.length / 1024)} KB`);
}
/** Wind: noise with the high tones taken away, which swells and fades. The end runs softly into the beginning, so that it can go on for ever. */
function wind(seconds, r) {
  const n = seconds * RATE, over = RATE * 2, all = []; let a = 0, b = 0, c = 0;
  for (let i = 0; i < n + over; i++) { const t = i / n * Math.PI * 2, gust = 0.5 + 0.28 * Math.sin(t) + 0.16 * Math.sin(t * 3 + 1) + 0.08 * Math.sin(t * 7 + 2), k = 0.012 + 0.05 * gust; a += (r() * 2 - 1 - a) * k; b += (a - b) * k * 2; c += (b - c) * 0.002; all.push((b - c) * (0.35 + gust)); }
  return Array.from({ length: n }, (_, i) => { if (i >= over) return all[i]; const k = i / over; return all[i] * Math.sqrt(k) + all[n + i] * Math.sqrt(1 - k); });
}
/** A song: whistles one after another, each [when, how long, from which tone, over which tone, to which tone, trill]. */
function bird(notes) {
  const n = Math.ceil((Math.max(...notes.map(([t, l]) => t + l)) + 0.12) * RATE), out = new Array(n).fill(0);
  for (const [when, long, from, over, to, trill = 0] of notes) { let phase = 0; for (let i = 0; i < long * RATE; i++) { const t = i / (long * RATE), tone = (1 - t) ** 2 * from + 2 * t * (1 - t) * over + t * t * to + Math.sin(i / RATE * Math.PI * 2 * 38) * trill; phase += tone / RATE * Math.PI * 2; out[Math.floor(when * RATE) + i] += (Math.sin(phase) + 0.12 * Math.sin(phase * 2)) * Math.min(1, t * 12) * (1 - t) ** 0.7; } }
  const back = Math.floor(0.07 * RATE); for (let i = back; i < n; i++) out[i] += out[i - back] * 0.22;      // a little echo from the trees
  return out;
}
write('breeze.wav', wind(9, dice(4)), 0.55);
write('bird1.wav', bird([[0, 0.14, 3200, 4300, 3600], [0.2, 0.14, 3200, 4300, 3600], [0.42, 0.3, 4100, 3300, 2700]]), 0.6);
write('bird2.wav', bird(Array.from({ length: 9 }, (_, n) => [n * 0.095, 0.06, 4700 - n * 90, 5200 - n * 90, 4100 - n * 90])), 0.5);
write('bird3.wav', bird([[0, 0.34, 2500, 2700, 2450], [0.42, 0.22, 2950, 3100, 2800], [0.72, 0.5, 2350, 2500, 2200, 120]]), 0.6);
write('bird4.wav', bird([[0, 0.09, 3800, 5400, 4600], [0.13, 0.09, 3800, 5400, 4600]]), 0.5);
write('bird5.wav', bird([[0, 0.12, 3000, 3900, 3300], [0.17, 0.1, 3700, 4400, 3500], [0.32, 0.45, 3900, 3500, 4300, 260], [0.86, 0.2, 4200, 3300, 2900]]), 0.55);
