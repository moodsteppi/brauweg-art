// Wo liegen die waagerechten Fugen einer Kachel? Für den Einbau (Mauerkrone auf
// einer Fuge enden lassen o. ä.). Sucht Zeilen, deren mittlere Helligkeit deutlich
// vom Rest abweicht (dunkle Pechfuge, heller Frost), und fasst Nachbarzeilen zusammen.
//   node fugen.mjs <kachel.webp>...
import { sharp } from '../../werkzeug-1024/messen.mjs';
for (const p of process.argv.slice(2)) {
  const { data, info } = await sharp(p).removeAlpha().greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const L = new Float64Array(h);
  for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) s += data[y * w + x]; L[y] = s / w; }
  const m = L.reduce((a, b) => a + b, 0) / h;
  const sd = Math.sqrt(L.reduce((a, b) => a + (b - m) ** 2, 0) / h);
  const gruppen = [];
  for (let y = 0; y < h; y++) {
    if (Math.abs(L[y] - m) < 1.5 * sd) continue;
    const g = gruppen[gruppen.length - 1];
    if (g && y - g.bis <= 6) g.bis = y; else gruppen.push({ von: y, bis: y });
  }
  console.log(p.split(/[\\/]/).slice(-2).join('/'), 'Mittel', m.toFixed(0), '| Fugen bei y =', gruppen.map((g) => Math.round((g.von + g.bis) / 2)).join(', '));
}
