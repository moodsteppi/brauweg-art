// Abnahme nach Bestellung: Maße/Alpha/Ecken, WebP-Probe (900 px, q88, <=120 kB),
// Überlagerung aller Basis-Posen, Teile auf jeder Pose. Bilder auf rotem Grund.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire('C:/Users/Jan/bildwerkzeug/package.json');
const sharp = require('sharp');
const DIR = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/, '$1');
const F = path.join(DIR, 'fertig');
const ROT = '#c0392b';
const zeilen = [];
const log = (z) => { console.log(z); zeilen.push(z); };

const dateien = [];
for (const d of fs.readdirSync(F)) {
  const p = path.join(F, d);
  if (fs.statSync(p).isDirectory()) for (const f of fs.readdirSync(p)) if (f.endsWith('.png')) dateien.push(path.join(p, f));
}
let fehler = 0;
log('Datei                      Maß        Alpha  Ecken  WebP900q88');
for (const f of dateien.sort()) {
  const name = path.relative(F, f).replace(/\\/g, '/');
  const m = await sharp(f).metadata();
  const { data } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = m.width, H = m.height, a = (x, y) => data[(y * W + x) * 4 + 3];
  // Ecken: 60x60 px in jeder Ecke müssen leer sein
  let ecke = 0;
  for (const [cx, cy] of [[0, 0], [W - 60, 0], [0, H - 60], [W - 60, H - 60]])
    for (let y = cy; y < cy + 60; y++) for (let x = cx; x < cx + 60; x++) if (a(x, y) > 0) ecke++;
  const webp = await sharp(f).resize({ height: 900 }).webp({ quality: 88, alphaQuality: 100 }).toBuffer();
  const kb = Math.round(webp.length / 1024);
  const istTeil = name.startsWith('teile/');
  const ok = W === 1200 && H === 1500 && m.hasAlpha && ecke === 0 && (istTeil || kb <= 120);
  if (!ok) fehler++;
  log(`${ok ? 'OK ' : 'XX '} ${name.padEnd(24)} ${W}x${H}  ${m.hasAlpha ? 'ja' : 'NEIN'}    ${ecke ? ecke + ' px' : 'leer'}   ${kb} kB`);
}
log(fehler ? `${fehler} Dateien mit Fehlern` : 'Alle Dateien bestehen die technische Prüfung.');

// Überlagerung aller Basis-Posen außer verbeugen (je 1/7 deckend) + Hilfslinien
const posen = ['stand', 'winken', 'jubeln', 'lachen', 'daumen', 'tanzen', 'schneeball'];
const hilfs = Buffer.from(`<svg width="1200" height="1500"><line x1="0" x2="1200" y1="1410" y2="1410" stroke="#fff" stroke-width="3" stroke-dasharray="12 8"/><line x1="0" x2="1200" y1="160" y2="160" stroke="#ff0" stroke-width="3" stroke-dasharray="12 8"/><line x1="600" x2="600" y1="0" y2="1500" stroke="#fff" stroke-width="2" stroke-dasharray="6 10"/></svg>`);
const halb = [];
for (const p of posen) {
  const { data, info } = await sharp(path.join(F, 'basis', `${p}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) data[i] = Math.round(data[i] / 3);
  halb.push({ input: await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer() });
}
await sharp({ create: { width: 1200, height: 1500, channels: 4, background: ROT } }).composite([...halb, { input: hilfs }]).png().toFile(path.join(DIR, 'abnahme-ueberlagerung.png'));

// Teile auf jeder Pose
const teile = ['kappe', 'brille', 'muenze'].map((t) => ({ input: path.join(F, 'teile', `${t}.png`) }));
const kacheln = [];
for (const [i, p] of posen.entries()) {
  const b = await sharp({ create: { width: 1200, height: 1500, channels: 4, background: ROT } })
    .composite([{ input: path.join(F, 'basis', `${p}.png`) }, ...teile]).png().toBuffer();
  kacheln.push({ input: await sharp(b).resize(400, 500).png().toBuffer(), left: (i % 4) * 400, top: Math.floor(i / 4) * 500 });
}
await sharp({ create: { width: 1600, height: 1000, channels: 4, background: ROT } }).composite(kacheln).png().toFile(path.join(DIR, 'abnahme-teile.png'));
fs.writeFileSync(path.join(DIR, 'abnahme-bericht.txt'), zeilen.join('\n') + '\n');
console.log('Bilder: abnahme-ueberlagerung.png, abnahme-teile.png');
