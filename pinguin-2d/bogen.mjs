// Kontaktbogen auf Rot: node bogen.mjs <ausgabe.png> <ordner-oder-dateien...>
// Zeichnet Fußlinie (1410) und Kopflinie (160) als dünne Hilfslinien.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire('C:/Users/Jan/bildwerkzeug/package.json');
const sharp = require('sharp');
const [out, ...ein] = process.argv.slice(2);
const files = ein.flatMap((e) => (fs.statSync(e).isDirectory() ? fs.readdirSync(e).filter((f) => f.endsWith('.png')).map((f) => path.join(e, f)) : [e]));
const TW = 240, TH = 300, SP = 8, k = TW / 1200;
const linien = Buffer.from(`<svg width="${TW}" height="${TH}"><line x1="0" x2="${TW}" y1="${1410 * k}" y2="${1410 * k}" stroke="#fff" stroke-width="1" stroke-dasharray="3 3"/><line x1="0" x2="${TW}" y1="${160 * k}" y2="${160 * k}" stroke="#ff0" stroke-width="1" stroke-dasharray="3 3"/><line y1="0" y2="${TH}" x1="${600 * k}" x2="${600 * k}" stroke="#fff" stroke-width="1" stroke-dasharray="2 4" opacity="0.5"/></svg>`);
const comps = [];
for (const [i, f] of files.entries()) {
  const x = (i % SP) * TW, y = Math.floor(i / SP) * (TH + 22);
  comps.push({ input: await sharp(f).resize(TW, TH).png().toBuffer(), left: x, top: y });
  comps.push({ input: linien, left: x, top: y });
  const label = path.relative(path.dirname(path.dirname(f)), f).replace(/\\/g, '/');
  comps.push({ input: Buffer.from(`<svg width="${TW}" height="22"><text x="4" y="16" font-family="Arial" font-size="14" fill="#fff">${label}</text></svg>`), left: x, top: y + TH });
}
const rows = Math.ceil(files.length / SP);
await sharp({ create: { width: Math.min(files.length, SP) * TW, height: rows * (TH + 22), channels: 4, background: '#c0392b' } }).composite(comps).png().toFile(out);
console.log(out);
