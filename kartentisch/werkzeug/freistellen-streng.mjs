// Strenger als freistellen.mjs: nur Farben nahe an reinem Magenta (#FF00FF)
// werden durchsichtig — fuer violette Motive, die sonst mitverschwinden.
//   node freistellen-streng.mjs in.png out.png
import { createRequire } from 'node:module';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const sharp = require(join(process.env.USERPROFILE, 'bildwerkzeug/node_modules/sharp'));
const [ein, aus] = process.argv.slice(2);
const { data, info } = await sharp(ein).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 0; i < data.length; i += 4) {
  const r = data[i], g = data[i + 1], b = data[i + 2];
  const d = Math.sqrt((255 - r) ** 2 + g ** 2 + (255 - b) ** 2);
  const a = Math.min(1, Math.max(0, (d - 70) / (150 - 70)));
  if (a <= 0.02) { data[i + 3] = 0; continue; }
  if (a < 1) {
    // Saum entfaerben: den Magenta-Anteil des Hintergrunds herausrechnen.
    const k = 1 - a;
    data[i] = Math.max(0, Math.min(255, (r - 255 * k) / a));
    data[i + 2] = Math.max(0, Math.min(255, (b - 255 * k) / a));
    data[i + 1] = Math.max(0, Math.min(255, g / a));
  }
  data[i + 3] = Math.round(a * 255);
}
await sharp(data, { raw: info }).png().toFile(aus);
console.log('ok', aus);
