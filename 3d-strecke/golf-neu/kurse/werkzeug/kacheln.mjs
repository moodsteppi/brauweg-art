// Golf neu, Kurse Piratenbucht und Eisberg: Kacheln aufbereiten, wandeln, prüfen.
// Abkömmling von werkzeug-1024/verarbeiten-1024.mjs + wandeln-eigen.mjs +
// pruefen-1024.mjs (Burghof); dieselbe Nahtmessung (messen.mjs), dieselbe
// Halbversatz-Heilung, dieselben Mähstreifen — nur je Kurs über eine Planliste
// (<kurs>/kacheln.json) gesteuert statt fest verdrahtet.
//
//   node kacheln.mjs <kurs-ordner> <public-zielordner> [namen...]
//
// Liest   <kurs>/roh/kachel-<name>.png   (roh von codex, 1254 × 1254)
// Schreibt <kurs>/kacheln/<name>.png      (1024, aufbereitet, Quelle der WebP)
//          <ziel>/<name>.webp             (Auslieferung)
//          <kurs>/vorschau/<name>-2x2.png und <name>-naht.png (aus der WebP gebaut)
//
// Plan je Kachel (alles optional):
//   farbe       { saturation, brightness, hue } für sharp.modulate
//   band        Breite der Heilzone je Seite (Anteil der Kante), Vorgabe 0.08
//   periodisch  regelmäßiges Muster: bester Versatz gesucht, linear geblendet
//   linear      schmale Zone linear blenden, ohne Suche (Wasser, Rasen)
//   rollen      [dx, dy] oder "auto": Kachelkante von den Fugen weg in die
//               Mitte der breitesten fugenfreien Strecke legen
//   streifen    Zahl der Mähstreifen-Paare
//   heilen      "immer" = auch unter der Schwelle heilen; "nie" = nie
//   webp        feste sharp-Einstellung statt der Leiter
import { join } from 'node:path';
import { mkdirSync, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { sharp, naht, gefaelle, mittel } from '../../werkzeug-1024/messen.mjs';

const [kurs, ziel, ...nurNamen] = process.argv.slice(2);
const PLAN = JSON.parse(readFileSync(join(kurs, 'kacheln.json'), 'utf8'));
const N = 1024;
const GRENZE = 220_000; // Byte; bleibt damit in 1000er- wie in 1024er-Kilobyte unter 220
// Geheilt wird nur, wo das Rohbild die Schwelle reißt: Jede Heilung kostet etwas
// Zeichnung in der Zone, und was nahtlos kam, bleibt unangetastet.
const SCHWELLE = 1.7;
for (const d of ['kacheln', 'vorschau']) mkdirSync(join(kurs, d), { recursive: true });
mkdirSync(ziel, { recursive: true });
const glatt = (t) => t * t * (3 - 2 * t);

/** Versatz (ex, ey) um die halbe Kante herum, bei dem das Bild am besten auf sich passt. */
function besterVersatz(px, w, h, c, achse, weite = 28) {
  const s = 4;
  let best = { ex: 0, ey: 0, d: Infinity };
  for (let ey = -weite; ey <= weite; ey++) for (let ex = -weite; ex <= weite; ex++) {
    const dx = (achse === 'x' ? w / 2 : 0) + ex, dy = (achse === 'y' ? h / 2 : 0) + ey;
    let d = 0;
    for (let y = 0; y < h; y += s) {
      const ys = ((y + dy) % h + h) % h;
      for (let x = 0; x < w; x += s) {
        const xs = ((x + dx) % w + w) % w;
        d += Math.abs(px[(y * w + x) * c + 1] - px[(ys * w + xs) * c + 1]);
      }
    }
    if (d < best.d) best = { ex, ey, d };
  }
  return best;
}

/** Eine Achse nahtlos machen: Bild mit seinem verschobenen Selbst überblenden. */
function heileAchse(px, w, h, c, achse, band, periodisch, linear, fest) {
  const n = achse === 'x' ? w : h;
  // fest = [ex, ey]: fester Versatz neben der halben Kante. Noetig, wenn das Rohbild selbst
  // eine schwache Mittellinie hat (Burgrasen, Eisberg-Neuschnee): Der sture Halbversatz
  // holt genau diese Linie an die Kante.
  const v = fest ? { ex: fest[0], ey: fest[1] } : periodisch ? besterVersatz(px, w, h, c, achse) : { ex: 0, ey: 0 };
  const dx = (achse === 'x' ? w / 2 : 0) + v.ex, dy = (achse === 'y' ? h / 2 : 0) + v.ey;
  const m = [0, 0, 0];
  for (let i = 0; i < w * h; i++) for (let k = 0; k < 3; k++) m[k] += px[i * c + k];
  for (let k = 0; k < 3; k++) m[k] /= w * h;
  const out = Buffer.from(px);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = achse === 'x' ? x : y;
    const d = Math.min(p + 0.5, n - p - 0.5) / (n * band);
    if (d >= 1) continue;
    const a = glatt(Math.max(0, d));
    const xs = ((x + dx) % w + w) % w, ys = ((y + dy) % h + h) % h;
    const norm = linear ? 1 : Math.sqrt(a * a + (1 - a) * (1 - a));
    for (let k = 0; k < 3; k++) {
      const v1 = px[(y * w + x) * c + k] - m[k];
      const v2 = px[(ys * w + xs) * c + k] - m[k];
      out[(y * w + x) * c + k] = Math.max(0, Math.min(255, Math.round((a * v1 + (1 - a) * v2) / norm + m[k])));
    }
  }
  return { px: out, versatz: v };
}

/** Mähstreifen wie beim Burgrasen: `paare` Streifenpaare senkrecht, Kante mitten im Streifen. */
function maehstreifen(px, w, h, c, paare) {
  const periode = w / paare, weich = 10;
  const out = Buffer.from(px);
  for (let x = 0; x < w; x++) {
    const t = ((x + 0.5) % periode) / periode;
    const kante = (g) => { const d = (t - g) * periode; return glatt(Math.max(0, Math.min(1, d / weich + 0.5))); };
    const s = (kante(0.25) - kante(0.75)) * 2 - 1;
    const f = [1 + 0.075 * s, 1 + 0.055 * s, 1 + 0.015 * s];
    for (let y = 0; y < h; y++) for (let k = 0; k < 3; k++) {
      const i = (y * w + x) * c + k;
      out[i] = Math.max(0, Math.min(255, Math.round(px[i] * f[k])));
    }
  }
  return out;
}

/** Zyklisch verschieben: neu[x, y] = alt[x + dx, y + dy]. Verlustfrei. */
function rolle(px, w, h, c, dx, dy) {
  const out = Buffer.alloc(px.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const q = (((y + dy) % h) * w + ((x + dx) % w)) * c, z = (y * w + x) * c;
    for (let k = 0; k < c; k++) out[z + k] = px[q + k];
  }
  return out;
}

/** Fugen suchen (Zeilen bzw. Spalten mit auffällig großem Sprung zum Nachbarn) und
 * den Versatz liefern, der die Kachelkante mitten in die breiteste fugenfreie
 * Strecke legt. Liegt eine Fuge auf der Kante, zählt die Nahtmessung sie als Sprung
 * (Burghof-Mauer: 1,79 / 2,41 auf der Fuge, 1,15 / 0,77 mitten durch die Quader). */
function autoRollen(px, w, h, c) {
  const eine = (achse) => {
    const n = achse === 'y' ? h : w, m = achse === 'y' ? w : h;
    const r = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const j = (i + n - 1) % n;
      let s = 0;
      for (let q = 0; q < m; q += 2) {
        const a = achse === 'y' ? (i * w + q) * c : (q * w + i) * c;
        const b = achse === 'y' ? (j * w + q) * c : (q * w + j) * c;
        s += Math.abs(px[a] - px[b]) + Math.abs(px[a + 1] - px[b + 1]) + Math.abs(px[a + 2] - px[b + 2]);
      }
      r[i] = s;
    }
    const mw = r.reduce((a, b) => a + b, 0) / n;
    const sd = Math.sqrt(r.reduce((a, b) => a + (b - mw) ** 2, 0) / n);
    const fugen = [];
    for (let i = 0; i < n; i++) if (r[i] > mw + 1.5 * sd) fugen.push(i);
    if (fugen.length === 0) return { versatz: 0, fugen: 0 };
    let best = { luecke: -1, mitte: 0 };
    for (let k = 0; k < fugen.length; k++) {
      const a = fugen[k], b = fugen[(k + 1) % fugen.length] + (k + 1 === fugen.length ? n : 0);
      if (b - a > best.luecke) best = { luecke: b - a, mitte: Math.round((a + b) / 2) % n };
    }
    return { versatz: best.mitte, fugen: fugen.length };
  };
  const x = eine('x'), y = eine('y');
  return { dx: x.versatz, dy: y.versatz, fugenX: x.fugen, fugenY: y.fugen };
}

async function messeWebp(buf) {
  const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return naht(data, info.width, info.height, info.channels);
}

/** WebP-Leiter: q85 ist das Profil `szene`. Reißt die Datei die Grenze, geht es
 * abwärts; reißt die Naht (Encoder-Fehler an der Kante, Burghof-Holz), aufwärts. */
async function wandle(png, plan) {
  const versuch = async (e) => {
    const buf = await sharp(png).webp(e).toBuffer();
    const nt = await messeWebp(buf);
    return { e, buf, nt, ok: buf.length <= GRENZE && nt.fx < 2 && nt.fy < 2 };
  };
  if (plan.webp) return versuch(plan.webp);
  let v = await versuch({ quality: 85, effort: 6 });
  if (v.ok) return v;
  const leiter = v.buf.length > GRENZE
    ? [82, 80, 77, 74, 70, 66, 62].map((q) => ({ quality: q, effort: 6 }))
    : [90, 92, 94, 95].map((q) => ({ quality: q, effort: 6, preset: 'drawing' }));
  for (const e of leiter) {
    v = await versuch(e);
    if (v.ok) return v;
  }
  return v; // nicht gelungen: die letzte Stufe, ok = false
}

async function kachel(n) {
  const plan = PLAN[n];
  const quelle = join(kurs, 'roh', `kachel-${n}.png`);
  if (!existsSync(quelle)) { console.log(JSON.stringify({ n, fehler: 'kein Rohbild' })); return; }
  const meta = await sharp(quelle).metadata();
  let kette = sharp(quelle).removeAlpha().resize(N, N, { fit: 'cover', kernel: 'lanczos3' });
  if (plan.farbe) kette = kette.modulate(plan.farbe);
  const { data, info } = await kette.raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;
  const vor = naht(data, w, h, c);
  let px = data;
  const achsen = [], versatz = {};
  for (const achse of ['x', 'y']) {
    const f = naht(px, w, h, c)[achse === 'x' ? 'fx' : 'fy'];
    if (plan.heilen !== 'nie' && (plan.heilen === 'immer' || f > SCHWELLE)) {
      const r = heileAchse(px, w, h, c, achse, plan.band ?? 0.08, plan.periodisch, plan.periodisch || plan.linear, plan.versatz);
      px = r.px; achsen.push(achse); if (plan.periodisch) versatz[achse] = [r.versatz.ex, r.versatz.ey];
    }
  }
  let gerollt = null;
  if (plan.rollen === 'auto') {
    const a = autoRollen(px, w, h, c);
    gerollt = a;
    if (a.dx || a.dy) px = rolle(px, w, h, c, a.dx, a.dy);
  } else if (Array.isArray(plan.rollen)) {
    gerollt = { dx: plan.rollen[0], dy: plan.rollen[1] };
    px = rolle(px, w, h, c, plan.rollen[0], plan.rollen[1]);
  }
  if (plan.streifen) px = maehstreifen(px, w, h, c, plan.streifen);
  const nachPng = naht(px, w, h, c);
  const png = await sharp(px, { raw: { width: w, height: h, channels: c } }).png({ compressionLevel: 9 }).toBuffer();
  await sharp(png).toFile(join(kurs, 'kacheln', `${n}.png`));
  const v = await wandle(png, plan);
  const zielDatei = join(ziel, `${n}.webp`);
  writeFileSync(zielDatei, v.buf); // die gemessenen Bytes selbst, nicht neu kodiert
  // Prüfung an der abgelegten Datei
  const m = await sharp(zielDatei).metadata();
  const dek = await sharp(zielDatei).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const nt = naht(dek.data, dek.info.width, dek.info.height, dek.info.channels);
  const g = gefaelle(dek.data, dek.info.width, dek.info.height, dek.info.channels);
  const bytes = statSync(zielDatei).size;
  const ok = m.width === N && m.height === N && bytes <= GRENZE && nt.fx < 2 && nt.fy < 2 && g.d < 6 && !m.hasAlpha;
  console.log(JSON.stringify({ n, roh: `${meta.width}x${meta.height}`, nahtRoh: vor, geheilt: achsen, versatz, gerollt, nahtPng: nachPng, webp: v.e, bytes, kB: +(bytes / 1024).toFixed(1), naht: nt, gefaelle: g.d, rgb: mittel(dek.data, dek.info.width, dek.info.height, dek.info.channels), ok }));
  // Vorschauen aus der WebP
  const kachelPng = await sharp(zielDatei).png().toBuffer();
  const teile = [];
  for (let i = 0; i < 4; i++) teile.push({ input: kachelPng, left: (i % 2) * N, top: Math.floor(i / 2) * N });
  const gross = await sharp({ create: { width: 2 * N, height: 2 * N, channels: 3, background: '#000' } }).composite(teile).png().toBuffer();
  await sharp(gross).resize(1024).png().toFile(join(kurs, 'vorschau', `${n}-2x2.png`));
  await sharp(gross).extract({ left: N - 384, top: N - 384, width: 768, height: 768 }).png().toFile(join(kurs, 'vorschau', `${n}-naht.png`));
}

// Streng nacheinander (der Rechner wird nebenher gebraucht).
for (const n of Object.keys(PLAN)) if (nurNamen.length === 0 || nurNamen.includes(n)) await kachel(n);
