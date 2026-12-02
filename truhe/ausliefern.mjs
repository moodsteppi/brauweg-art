// Kopiert Filme, Standbild und Münzhaufen nach public/truhe (klein, WebP).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const require = createRequire('C:/Users/robin/bildwerkzeug/');
const sharp = require('sharp');
const ZIEL = 'D:/Claude/Repos/moodsteppi/brauweg-spiele/packages/client/public/truhe';
fs.mkdirSync(ZIEL, { recursive: true });
for (const g of ['holz', 'bronze', 'silber', 'gold', 'diamant']) {
  for (const t of ['landen', 'warten', 'auf']) fs.copyFileSync(`aus/video/truhe-${g}-${t}.mp4`, `${ZIEL}/truhe-${g}-${t}.mp4`);
  const bilder = fs.readdirSync(`aus/bilder/${g}-auf`).sort();
  await sharp(`aus/bilder/${g}-auf/${bilder.at(-1)}`).resize(720, 1280).webp({ quality: 78 }).toFile(`${ZIEL}/truhe-${g}-offen.webp`);
  const zu = await sharp(`aus/haufen/${g}.png`).trim({ threshold: 1 }).toBuffer();
  await sharp(zu).resize(400, 400, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 85, alphaQuality: 90 }).toFile(`${ZIEL}/muenzen-${g}.webp`);
}
for (const f of fs.readdirSync(ZIEL)) console.log(f.padEnd(28), (fs.statSync(`${ZIEL}/${f}`).size / 1024).toFixed(0), 'kB');
void execFileSync;
