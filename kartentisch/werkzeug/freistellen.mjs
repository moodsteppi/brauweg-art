// Magenta-Hintergrund (#FF00FF) freistellen, mit Entfärbung halbdurchsichtiger Stellen (Glas).
//   node freistellen.mjs in.png out.png
import { createRequire } from 'node:module';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const sharp = require(join(process.env.USERPROFILE, 'bildwerkzeug/node_modules/sharp'));
const [ein, aus] = process.argv.slice(2);
const { data, info } = await sharp(ein).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 0; i < data.length; i += 4) {
  const r = data[i], g = data[i + 1], b = data[i + 2];
  // Magenta-Anteil: wie weit Rot und Blau über Grün liegen (beide gleich).
  const m = Math.max(0, Math.min(r, b) - g);
  // Abstand zu Reinmagenta in der Sättigung: m 255 = ganz Hintergrund.
  let a = 1 - Math.min(1, Math.max(0, (m - 60) / (200 - 60)));
  if (a <= 0.02) { data[i + 3] = 0; continue; }
  // Entfärben: Magentastich aus Rot und Blau nehmen und durch Alpha teilen.
  const spill = Math.max(0, Math.min(r, b) - g) * (1 - a) ;
  data[i] = Math.min(255, Math.max(0, (r - spill * 1.0)));
  data[i + 2] = Math.min(255, Math.max(0, (b - spill * 1.0)));
  // Restlichen Rosastich bei fast deckenden Pixeln dämpfen
  const rest = Math.min(data[i], data[i + 2]) - data[i + 1];
  if (rest > 30) { data[i] -= rest * 0.5; data[i + 2] -= rest * 0.5; }
  data[i + 3] = Math.round(a * 255);
}
await sharp(data, { raw: info }).png().toFile(aus);
console.log('ok', aus, info.width, info.height);
