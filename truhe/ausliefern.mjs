// Kopiert Filme, Standbild und Münzhaufen nach public/truhe (klein, WebP).
// node ausliefern.mjs [ziel]   — Standard: der Client im Arbeitsbaum siedlerstadt.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('C:/Users/robin/bildwerkzeug/');
const sharp = require('sharp');
const ZIEL = process.argv[2] ?? 'D:/Claude/Repos/moodsteppi/brauweg-siedlerstadt/packages/client/public/truhe';
fs.mkdirSync(ZIEL, { recursive: true });
// Alle fertigen Filme (landen, warten, auf, leer, raus-…) — was gerendert ist, geht raus.
for (const f of fs.readdirSync('aus/video')) if (f.endsWith('.mp4')) fs.copyFileSync(`aus/video/${f}`, `${ZIEL}/${f}`);
for (const g of ['holz', 'bronze', 'silber', 'gold', 'diamant']) {
  if (fs.existsSync(`aus/bilder/${g}-auf`)) {
    const bilder = fs.readdirSync(`aus/bilder/${g}-auf`).sort();
    await sharp(`aus/bilder/${g}-auf/${bilder.at(-1)}`).resize(720, 1280).webp({ quality: 78 }).toFile(`${ZIEL}/truhe-${g}-offen.webp`);
  }
  if (fs.existsSync(`aus/haufen/${g}.png`)) {
    const zu = await sharp(`aus/haufen/${g}.png`).trim({ threshold: 1 }).toBuffer();
    await sharp(zu).resize(400, 400, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 85, alphaQuality: 90 }).toFile(`${ZIEL}/muenzen-${g}.webp`);
  }
}
let summe = 0;
for (const f of fs.readdirSync(ZIEL)) { const n = fs.statSync(`${ZIEL}/${f}`).size; summe += n; console.log(f.padEnd(36), (n / 1024).toFixed(0), 'kB'); }
console.log('zusammen', (summe / 1048576).toFixed(1), 'MB');
