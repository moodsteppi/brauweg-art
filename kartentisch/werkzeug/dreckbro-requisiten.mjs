import { createRequire } from 'node:module';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const sharp = require(join(process.env.USERPROFILE, 'bildwerkzeug/node_modules/sharp'));
const ziel = process.argv[2];
const R = 'requisiten-frei.png';
async function bbox(x, y, w, h) {
  const { data, info } = await sharp(R).extract({ left: x, top: y, width: w, height: h }).raw().toBuffer({ resolveWithObject: true });
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (data[(j * w + i) * info.channels + 3] > 24) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
  return { left: x + x0, top: y + y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}
const teile = [['scholle', 0, 0, 600], ['iglu', 768, 0, 360], ['kiste', 0, 512, 260], ['schneebaelle', 768, 512, 220]];
for (const [n, x, y, w] of teile) {
  const b = await bbox(x, y, 768, 512);
  await sharp(R).extract(b).resize({ width: w }).webp({ quality: 86, alphaQuality: 90 }).toFile(join(ziel, `${n}.webp`));
  console.log(n, b.width, b.height);
}
