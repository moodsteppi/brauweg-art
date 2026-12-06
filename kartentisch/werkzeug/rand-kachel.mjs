// Baut aus einem freigestellten Tischrand (Quadrat) einen Rand zum Wiederholen
// (`border-image-repeat: round`): Ecken bleiben, jedes Seitenstueck wird so
// lang geschnitten, dass sein Ende nahtlos an seinen Anfang passt (kleinster
// Pixelunterschied zwischen Anfangs- und Endspalte ueber die Randbreite) —
// dann laufen Seildrehungen beim Kacheln ohne Knick.
//   node rand-kachel.mjs ein.png aus.png <ecke> <minLaenge> <maxLaenge>
import { createRequire } from 'node:module';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const sharp = require(join(process.env.USERPROFILE, 'bildwerkzeug/node_modules/sharp'));
const [ein, aus, eckeS, minS, maxS] = process.argv.slice(2);
const E = Number(eckeS), MIN = Number(minS), MAX = Number(maxS);
const meta = await sharp(ein).metadata();
const W = meta.width, H = meta.height;
const { data } = await sharp(ein).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const px = (x, y) => { const i = (y * W + x) * 4; return [data[i], data[i + 1], data[i + 2], data[i + 3]]; };

// Unterschied zweier Spalten (waagrecht) bzw. Zeilen (senkrecht) ueber die Randtiefe E,
// gemittelt ueber ein Fenster von 3 Pixeln, damit Rauschen nicht entscheidet.
function abstand(horizontal, a, b, seite) {
  let s = 0;
  for (let w = 0; w < 3; w++)
    for (let d = 0; d < E; d++) {
      const off = seite === 0 ? d : (horizontal ? H : W) - 1 - d;
      const p = horizontal ? px(a + w, off) : px(off, a + w);
      const q = horizontal ? px(b + w, off) : px(off, b + w);
      for (let k = 0; k < 4; k++) s += Math.abs(p[k] - q[k]);
    }
  return s;
}
function laenge(horizontal) {
  const n = horizontal ? W : H;
  const start = Math.round(n / 2 - MAX / 2);
  let best = Infinity, bestL = MIN;
  for (let L = MIN; L <= MAX && start + L + 3 < n - E; L++) {
    const d = abstand(horizontal, start, start + L, 0) + abstand(horizontal, start, start + L, 1);
    if (d < best) { best = d; bestL = L; }
  }
  return { start, L: bestL };
}
const h = laenge(true), v = laenge(false);
console.log('waagrecht', h, 'senkrecht', v);
const BW = 2 * E + h.L, BH = 2 * E + v.L;
const teile = [
  { l: 0, t: 0, w: E, h: E, x: 0, y: 0 },
  { l: W - E, t: 0, w: E, h: E, x: E + h.L, y: 0 },
  { l: 0, t: H - E, w: E, h: E, x: 0, y: E + v.L },
  { l: W - E, t: H - E, w: E, h: E, x: E + h.L, y: E + v.L },
  { l: h.start, t: 0, w: h.L, h: E, x: E, y: 0 },
  { l: h.start, t: H - E, w: h.L, h: E, x: E, y: E + v.L },
  { l: 0, t: v.start, w: E, h: v.L, x: 0, y: E },
  { l: W - E, t: v.start, w: E, h: v.L, x: E + h.L, y: E },
];
const comps = [];
for (const s of teile) comps.push({ input: await sharp(ein).extract({ left: s.l, top: s.t, width: s.w, height: s.h }).png().toBuffer(), left: s.x, top: s.y });
await sharp({ create: { width: BW, height: BH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(comps).png().toFile(aus);
console.log('ok', aus, BW, 'x', BH, 'Ecke', E);
