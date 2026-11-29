// Putzt den Alphakanal eines freigestellten codex-Bilds — dieselbe Regel wie
// modelle/putzen.py (Burghof), nur in Node, weil scipy auf diesem Rechner fehlt:
//   - Motiv hat teils Alpha 253 statt 255 -> ab 250 voll deckend
//   - einzelne Hintergrundpixel mit Alpha 1  -> unter 24 leer
//   - lose Flecken unter 0,05 % der größten Insel fliegen raus
//
//   node putzen.mjs <quellordner> <zielordner> [vorsilbe]
//
// Nimmt alle <vorsilbe>*.png aus der Quelle und legt sie ohne Vorsilbe im Ziel ab
// (roh/konzept-palme.png -> konzept/palme.png). Meldet Maß, Motivhülle, Ecken.
import { createRequire } from 'node:module';
import path from 'node:path';
import { readdirSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
export const sharp = require(path.join(process.env.USERPROFILE ?? process.env.HOME, 'bildwerkzeug/node_modules/sharp'));

/** Liefert { data (RGBA), w, h, huelle, deckend, inseln, hatteAlpha }. */
export async function putze(quelle) {
  const meta = await sharp(quelle).metadata();
  const { data, info } = await sharp(quelle).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  for (let i = 0; i < w * h; i++) {
    const a = data[i * 4 + 3];
    data[i * 4 + 3] = a < 24 ? 0 : Math.min(255, Math.round((a * 255) / 250));
  }
  // Inseln zählen (Vierer-Nachbarschaft), kleine löschen
  const marke = new Int32Array(w * h);
  const flaechen = [0];
  const stapel = [];
  for (let s = 0; s < w * h; s++) {
    if (data[s * 4 + 3] === 0 || marke[s]) continue;
    const nr = flaechen.length;
    let f = 0;
    marke[s] = nr; stapel.push(s);
    while (stapel.length) {
      const p = stapel.pop(); f++;
      const x = p % w, y = (p - x) / w;
      if (x > 0 && !marke[p - 1] && data[(p - 1) * 4 + 3]) { marke[p - 1] = nr; stapel.push(p - 1); }
      if (x < w - 1 && !marke[p + 1] && data[(p + 1) * 4 + 3]) { marke[p + 1] = nr; stapel.push(p + 1); }
      if (y > 0 && !marke[p - w] && data[(p - w) * 4 + 3]) { marke[p - w] = nr; stapel.push(p - w); }
      if (y < h - 1 && !marke[p + w] && data[(p + w) * 4 + 3]) { marke[p + w] = nr; stapel.push(p + w); }
    }
    flaechen.push(f);
  }
  const groesste = Math.max(...flaechen);
  let x0 = w, x1 = -1, y0 = h, y1 = -1, voll = 0, sichtbar = 0;
  for (let i = 0; i < w * h; i++) {
    if (marke[i] && flaechen[marke[i]] < groesste * 0.0005) data[i * 4 + 3] = 0;
    const a = data[i * 4 + 3];
    if (a === 0) { data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = 0; continue; }
    sichtbar++; if (a === 255) voll++;
    const x = i % w, y = (i - x) / w;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const a = (x, y) => data[(y * w + x) * 4 + 3];
  return {
    data, w, h, hatteAlpha: !!meta.hasAlpha,
    huelle: { x0, y0, x1, y1, b: x1 - x0 + 1, h: y1 - y0 + 1 },
    sichtbarAnteil: +(sichtbar / (w * h)).toFixed(3),
    deckendAnteil: +(voll / Math.max(1, sichtbar)).toFixed(3),
    inseln: flaechen.length - 1,
    ecken: [a(0, 0), a(w - 1, 0), a(0, h - 1), a(w - 1, h - 1)],
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [quelle, ziel, vorsilbe = ''] = process.argv.slice(2);
  mkdirSync(ziel, { recursive: true });
  for (const f of readdirSync(quelle).filter((f) => f.startsWith(vorsilbe) && f.endsWith('.png')).sort()) {
    const r = await putze(path.join(quelle, f));
    const name = f.slice(vorsilbe.length);
    await sharp(r.data, { raw: { width: r.w, height: r.h, channels: 4 } }).png({ compressionLevel: 9 }).toFile(path.join(ziel, name));
    // Ein Motiv, das fast das ganze Bild deckt, ist kein freigestelltes Bild (Schachbrett oder Hintergrund gemalt).
    const warn = !r.hatteAlpha || r.sichtbarAnteil > 0.9 || r.ecken.some((e) => e !== 0) ? '  <-- PRUEFEN' : '';
    console.log(name, `${r.w}x${r.h}`, `Motiv ${r.huelle.b}x${r.huelle.h}`, `sichtbar ${Math.round(r.sichtbarAnteil * 100)} %`, `deckend ${Math.round(r.deckendAnteil * 100)} %`, `Inseln ${r.inseln}`, `Ecken ${r.ecken.join('/')}` + warn);
  }
}
