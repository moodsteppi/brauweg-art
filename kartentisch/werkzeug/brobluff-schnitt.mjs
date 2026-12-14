// BroBluff: Kartenmotive (3x2), Requisiten (2x2), Rand und Filz als WebP.
import { createRequire } from 'node:module';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const sharp = require(join(process.env.USERPROFILE, 'bildwerkzeug/node_modules/sharp'));
const ziel = process.argv[2];
async function bbox(file, x, y, w, h) {
  const { data, info } = await sharp(file).extract({ left: x, top: y, width: w, height: h }).raw().toBuffer({ resolveWithObject: true });
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (data[(j * w + i) * info.channels + 3] > 24) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
  return { left: x + x0, top: y + y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}
const karten = ['krone', 'anker', 'diamant', 'joker', 'ruecken', 'platsch'];
for (let n = 0; n < 6; n++) {
  const b = await bbox('karten-frei.png', (n % 3) * 512, Math.floor(n / 3) * 512, 512, 512);
  const s = Math.max(b.width, b.height) + 16;
  await sharp('karten-frei.png').extract(b)
    .extend({ top: Math.floor((s - b.height) / 2), bottom: Math.ceil((s - b.height) / 2), left: Math.floor((s - b.width) / 2), right: Math.ceil((s - b.width) / 2), background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .resize({ width: 260 }).webp({ quality: 86, alphaQuality: 90 }).toFile(join(ziel, `motiv-${karten[n]}.webp`));
}
const req = [['laterne', 0, 0, 220], ['fernrohr', 768, 0, 320], ['kakao', 0, 512, 240], ['rettungsring', 768, 512, 320]];
for (const [n, x, y, w] of req) {
  const b = await bbox('requisiten-frei.png', x, y, 768, 512);
  await sharp('requisiten-frei.png').extract(b).resize({ width: w }).webp({ quality: 86, alphaQuality: 90 }).toFile(join(ziel, `${n}.webp`));
}
await sharp('rand-kachel.png').webp({ quality: 88, alphaQuality: 92 }).toFile(join(ziel, 'rand.webp'));
await sharp('filz.png').resize({ width: 900 }).webp({ quality: 80 }).toFile(join(ziel, 'filz.webp'));
console.log('ok');
