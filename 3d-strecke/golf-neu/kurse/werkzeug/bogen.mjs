// Kontaktbogen: node bogen.mjs <aus.png|jpg> <kante> <spalten> <grund|-> <bild>...
// grund: Hex-Farbe fuer den Hintergrund (z. B. c81e1e fuer Rot), "-" = dunkelgrau.
// Gibt je Bild Mass, Bytes und (bei Alpha) die Ecken-Alphawerte aus.
import { createRequire } from 'node:module';
import path from 'node:path';
import { statSync } from 'node:fs';
const require = createRequire(import.meta.url);
const sharp = require(path.join(process.env.USERPROFILE ?? process.env.HOME, 'bildwerkzeug/node_modules/sharp'));
const [aus, kanteS, spaltenS, grund, ...bilder] = process.argv.slice(2);
const kante = +kanteS, spalten = +spaltenS;
const zeilen = Math.ceil(bilder.length / spalten);
const bg = grund === '-' ? '#333333' : '#' + grund;
const teile = [];
for (let i = 0; i < bilder.length; i++) {
  const m = await sharp(bilder[i]).metadata();
  const buf = await sharp(bilder[i]).resize(kante, kante, { fit: 'inside' }).png().toBuffer({ resolveWithObject: true });
  let ecken = '';
  if (m.hasAlpha) {
    const { data, info } = await sharp(bilder[i]).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const a = (x, y) => data[(y * info.width + x) * 4 + 3];
    ecken = ' Ecken ' + [a(0, 0), a(info.width - 1, 0), a(0, info.height - 1), a(info.width - 1, info.height - 1)].join('/');
  }
  console.log(path.basename(bilder[i]), `${m.width}x${m.height}`, statSync(bilder[i]).size + ' B', m.hasAlpha ? 'alpha' + ecken : 'kein Alpha');
  teile.push({ input: buf.data, left: (i % spalten) * kante + Math.floor((kante - buf.info.width) / 2), top: Math.floor(i / spalten) * kante + Math.floor((kante - buf.info.height) / 2) });
}
const b = sharp({ create: { width: spalten * kante, height: zeilen * kante, channels: 3, background: bg } }).composite(teile);
if (aus.endsWith('.jpg')) await b.jpeg({ quality: 88 }).toFile(aus); else await b.png().toFile(aus);
