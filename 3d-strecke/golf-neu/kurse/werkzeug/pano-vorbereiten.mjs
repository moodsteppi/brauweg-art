// Panorama-Tafeln eines Kurses aufbereiten: alle vier auf dasselbe Maß bringen
// (1774 × 887 wie die Burghof-Tafeln) und, wenn nötig, senkrecht verschieben,
// damit der Meereshorizont in allen Tafeln auf derselben Zeile liegt. Beim
// Burghof verstecken Hügel einen Versatz; ein gerader Meereshorizont tut das
// nicht, und streifen.mjs blendet die Ränder über 170 Spalten ineinander.
//
//   node pano-vorbereiten.mjs <kurs-ordner> [a=dy b=dy c=dy d=dy | auto]
//
// dy > 0 schiebt den Bildinhalt nach unten (oben wird die Randzeile wiederholt).
// "auto" richtet B, C, D am Horizont von A aus (Mittel aus linkem und rechtem Rand).
// Liest <kurs>/roh/pano-<x>.png, schreibt <kurs>/panorama/pano-<x>.png.
// Danach: node ../panorama/streifen.mjs <kurs>/panorama <public/golf/neu/kurs>
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { sharp } from './putzen.mjs';

const [kurs, ...args] = process.argv.slice(2);
const W = 1774, H = 887;
mkdirSync(path.join(kurs, 'panorama'), { recursive: true });

/** Zeile des stärksten waagerechten Helligkeitssprungs zwischen 30 und 70 % der Höhe in einem Spaltenband. */
function horizont(data, w, h, x0, x1) {
  const L = new Float64Array(h);
  for (let y = 0; y < h; y++) {
    let s = 0;
    for (let x = x0; x < x1; x++) { const i = (y * w + x) * 3; s += data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11; }
    L[y] = s / (x1 - x0);
  }
  let best = { y: 0, d: -1 };
  for (let y = Math.round(h * 0.3); y < Math.round(h * 0.7); y++) {
    const d = Math.abs((L[y + 1] + L[y + 2] + L[y + 3]) - (L[y - 1] + L[y - 2] + L[y - 3])) / 3;
    if (d > best.d) best = { y, d: +d.toFixed(1) };
  }
  return best;
}

const roh = {};
for (const t of ['a', 'b', 'c', 'd']) {
  const q = path.join(kurs, 'roh', `pano-${t}.png`);
  const m = await sharp(q).metadata();
  const { data } = await sharp(q).removeAlpha().resize(W, H, { fit: 'cover', kernel: 'lanczos3' }).raw().toBuffer({ resolveWithObject: true });
  const l = horizont(data, W, H, 0, 80), r = horizont(data, W, H, W - 80, W);
  roh[t] = { data, mass: `${m.width}x${m.height}`, l, r };
}
const dy = { a: 0, b: 0, c: 0, d: 0 };
if (args[0] === 'auto') {
  const soll = (roh.a.l.y + roh.a.r.y) / 2;
  for (const t of ['b', 'c', 'd']) dy[t] = Math.round(soll - (roh[t].l.y + roh[t].r.y) / 2);
} else for (const a of args) { const [t, v] = a.split('='); dy[t] = +v; }

for (const t of ['a', 'b', 'c', 'd']) {
  let bild = sharp(roh[t].data, { raw: { width: W, height: H, channels: 3 } });
  const v = dy[t];
  if (v > 0) bild = sharp(await bild.extend({ top: v, extendWith: 'copy' }).raw().toBuffer(), { raw: { width: W, height: H + v, channels: 3 } }).extract({ left: 0, top: 0, width: W, height: H });
  if (v < 0) bild = sharp(await bild.extend({ bottom: -v, extendWith: 'copy' }).raw().toBuffer(), { raw: { width: W, height: H - v, channels: 3 } }).extract({ left: 0, top: -v, width: W, height: H });
  await bild.png({ compressionLevel: 9 }).toFile(path.join(kurs, 'panorama', `pano-${t}.png`));
  console.log(`pano-${t}`, 'roh', roh[t].mass, 'Horizont links', roh[t].l.y, `(Sprung ${roh[t].l.d})`, 'rechts', roh[t].r.y, `(Sprung ${roh[t].r.d})`, 'verschoben um', v);
}
