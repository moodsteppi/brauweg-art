// Schneidet DreckBro-Pinguine (3 Spalten) und Kartenmotive (4x2) aus den freigestellten Blaettern.
import { createRequire } from 'node:module';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const sharp = require(join(process.env.USERPROFILE, 'bildwerkzeug/node_modules/sharp'));
const ziel = process.argv[2];
async function bbox(file, x, y, w, h) {
  const { data, info } = await sharp(file).extract({ left: x, top: y, width: w, height: h }).raw().toBuffer({ resolveWithObject: true });
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (data[(j * w + i) * info.channels + 3] > 24) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
  }
  return { x0: x + x0, y0: y + y0, x1: x + x1, y1: y + y1 };
}
// Pinguine: gemeinsame Hoehe und Fusslinie, gleiche Breite
const P = 'pinguine-frei.png';
const bs = [];
for (let c = 0; c < 3; c++) bs.push(await bbox(P, c * 512, 0, 512, 1024));
const top = Math.min(...bs.map((b) => b.y0)) - 8, bot = Math.max(...bs.map((b) => b.y1)) + 8;
const breite = Math.max(...bs.map((b) => b.x1 - b.x0)) + 16;
for (let c = 0; c < 3; c++) {
  const mitte = Math.round((bs[c].x0 + bs[c].x1) / 2);
  const left = Math.max(0, Math.min(1536 - breite, mitte - Math.round(breite / 2)));
  await sharp(P).extract({ left, top, width: breite, height: bot - top }).resize({ width: 300 }).webp({ quality: 86, alphaQuality: 90 }).toFile(join(ziel, `pinguin-${c}.webp`));
}
console.log('pinguine', breite, bot - top);
// Karten 4x2
const K = 'karten-frei.png';
const namen = ['pfuetze', 'schlammrutsche', 'schneeball', 'eisregen', 'iglu', 'tauwetter', 'robbenklau', 'ruecken'];
for (let n = 0; n < 8; n++) {
  const cx = (n % 4) * 384, cy = Math.floor(n / 4) * 512;
  const b = await bbox(K, cx, cy, 384, 512);
  const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1, s = Math.max(w, h) + 24;
  await sharp(K).extract({ left: b.x0, top: b.y0, width: w, height: h })
    .extend({ top: Math.floor((s - h) / 2), bottom: Math.ceil((s - h) / 2), left: Math.floor((s - w) / 2), right: Math.ceil((s - w) / 2), background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .resize({ width: 280 }).webp({ quality: 86, alphaQuality: 90 }).toFile(join(ziel, `karte-${namen[n]}.webp`));
}
console.log('karten ok');
