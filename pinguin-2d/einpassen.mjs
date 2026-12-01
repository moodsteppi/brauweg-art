// Bringt alle Rohbilder (roh/*.png) auf die gemeinsame Leinwand 1200x1500 nach den drei Regeln
// und schneidet die Teile (Kappe, Brille, Münze) als eigene Ebenen heraus.
// Ausgabe: fertig/basis/*.png, fertig/teile/*.png, fertig/<skin>/*.png
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire('C:/Users/Jan/bildwerkzeug/package.json');
const sharp = require('sharp');

const DIR = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/, '$1');
const ROH = path.join(DIR, 'roh');
const OUT = path.join(DIR, 'fertig');
const W = 1200, H = 1500, FUSS = 1410, FIG = 1250, CX = 600;
const KOPF_TOP = FUSS - FIG;              // 160
const HALS = KOPF_TOP + Math.round(0.5 * FIG); // Kopf reicht bis etwa hier

// ---------- Grundfunktionen ----------
async function laden(file, S = 1) {
  let p = sharp(file).ensureAlpha();
  if (S !== 1) {
    const m = await sharp(file).metadata();
    p = sharp(file).ensureAlpha().resize(Math.round(m.width * S), Math.round(m.height * S), { kernel: 'lanczos3' });
  }
  const { data, info } = await p.raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}
function rahmen(img, thr = 128) {
  let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++)
    if (img.data[(y * img.w + x) * 4 + 3] > thr) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, x1, y0, y1 };
}
function schwerpunktX(img, ya, yb, nurHell = false) {
  let s = 0, n = 0;
  for (let y = Math.max(0, ya); y < Math.min(img.h, yb); y++) for (let x = 0; x < img.w; x++) {
    const i = (y * img.w + x) * 4; const a = img.data[i + 3];
    if (a < 128) continue;
    if (nurHell && img.data[i] + img.data[i + 1] + img.data[i + 2] < 560) continue;
    s += x; n++;
  }
  return n ? s / n : img.w / 2;
}
function platzieren(img, ox, oy) {
  const c = Buffer.alloc(W * H * 4);
  for (let y = 0; y < img.h; y++) {
    const cy = y + oy; if (cy < 0 || cy >= H) continue;
    for (let x = 0; x < img.w; x++) {
      const cx = x + ox; if (cx < 0 || cx >= W) continue;
      img.data.copy(c, (cy * W + cx) * 4, (y * img.w + x) * 4, (y * img.w + x) * 4 + 4);
    }
  }
  return { data: c, w: W, h: H };
}
async function speichern(canvas, file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await sharp(canvas.data, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(file);
}
// Merkmal je Pixel: Helligkeit*Alpha und Alpha
function merkmal(img) {
  const n = img.w * img.h, l = new Float32Array(n), a = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const al = img.data[i * 4 + 3] / 255;
    a[i] = al * 255;
    l[i] = (0.3 * img.data[i * 4] + 0.59 * img.data[i * 4 + 1] + 0.11 * img.data[i * 4 + 2]) * al;
  }
  return { l, a, w: img.w, h: img.h };
}
function verkleinern(img, f) {
  const w = Math.floor(img.w / f), h = Math.floor(img.h / f), d = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = [0, 0, 0, 0];
    for (let yy = 0; yy < f; yy++) for (let xx = 0; xx < f; xx++) {
      const i = ((y * f + yy) * img.w + x * f + xx) * 4;
      for (let k = 0; k < 4; k++) s[k] += img.data[i + k];
    }
    for (let k = 0; k < 4; k++) d[(y * w + x) * 4 + k] = s[k] / (f * f);
  }
  return { data: d, w, h };
}
function punkte(ref, box, schritt) {
  const p = [];
  for (let y = box.y0; y < box.y1; y += schritt) for (let x = box.x0; x < box.x1; x += schritt)
    if (x >= 0 && y >= 0 && x < ref.w && y < ref.h) p.push(y * ref.w + x);
  return p;
}
function wert(ref, pf, P, dx, dy) {
  let s = 0;
  for (const i of P) {
    const x = (i % ref.w) - dx, y = ((i / ref.w) | 0) - dy;
    let l = 0, a = 0;
    if (x >= 0 && y >= 0 && x < pf.w && y < pf.h) { const j = y * pf.w + x; l = pf.l[j]; a = pf.a[j]; }
    s += Math.min(140, Math.abs(ref.l[i] - l) + Math.abs(ref.a[i] - a));
  }
  return s / P.length;
}

// Sucht Maßstab S und Versatz, damit das Bild im Feld `box` der Referenzleinwand am besten passt.
async function registrieren(file, refCanvas, box, S0, start) {
  // grob: 1/4
  const F = 4;
  const refK = merkmal(verkleinern(refCanvas, F));
  const boxK = { x0: Math.floor(box.x0 / F), x1: Math.ceil(box.x1 / F), y0: Math.floor(box.y0 / F), y1: Math.ceil(box.y1 / F) };
  const PK = punkte(refK, boxK, 2);
  let best = { s: Infinity };
  for (let S = S0 * 0.84; S <= S0 * 1.16; S += S0 * 0.02) {
    const img = await laden(file, S / F);
    const pf = merkmal(img);
    const gx = Math.round(start(S).ox / F), gy = Math.round(start(S).oy / F);
    for (let dy = gy - 30; dy <= gy + 30; dy++) for (let dx = gx - 30; dx <= gx + 30; dx++) {
      const s = wert(refK, pf, PK, dx, dy);
      if (s < best.s) best = { s, S, ox: dx * F, oy: dy * F };
    }
  }
  // fein: volle Auflösung
  const refF = merkmal(refCanvas);
  const PF = punkte(refF, box, 4);
  let fein = { s: Infinity };
  for (let S = best.S - S0 * 0.02; S <= best.S + S0 * 0.0201; S += S0 * 0.005) {
    const img = await laden(file, S);
    const pf = merkmal(img);
    for (let dy = best.oy - 8; dy <= best.oy + 8; dy++) for (let dx = best.ox - 8; dx <= best.ox + 8; dx++) {
      const s = wert(refF, pf, PF, dx, dy);
      if (s < fein.s) fein = { s, S, ox: dx, oy: dy };
    }
  }
  return fein;
}

// Platziert Bild mit Füßen auf FUSS und x-Mitte nach Funktion; Maßstab S
async function nachFuessen(file, S, mitteHell = true) {
  const img = await laden(file, S);
  const r = rahmen(img);
  const hoch = r.y1 - r.y0;
  const cx = schwerpunktX(img, r.y0 + hoch * 0.6, r.y0 + hoch * 0.85, mitteHell);
  return { img, ox: Math.round(CX - cx), oy: FUSS - r.y1, S };
}

const bericht = [];
function melden(name, canvas, extra = '') {
  const r = rahmen(canvas);
  const z = `${name.padEnd(18)} Füße y=${r.y1} (Soll ${FUSS}, ${r.y1 - FUSS >= 0 ? '+' : ''}${r.y1 - FUSS})  oben y=${r.y0}  x ${r.x0}–${r.x1} ${extra}`;
  console.log(z); bericht.push(z);
}

// ---------- 1. Hauptfigur ----------
const masterFile = path.join(ROH, 'basis-stand.png');
const m0 = await laden(masterFile);
const r0 = rahmen(m0);
const S0 = FIG / (r0.y1 - r0.y0);
const master = await nachFuessen(masterFile, S0);
const masterCanvas = platzieren(master.img, master.ox, master.oy);
await speichern(masterCanvas, path.join(OUT, 'basis', 'stand.png'));
melden('basis/stand', masterCanvas, `S=${S0.toFixed(3)}`);

// Kopffeld der Hauptfigur
function kopfFeld(canvas, rand = 0.06) {
  const r = rahmen(canvas);
  let x0 = 1e9, x1 = -1;
  for (let y = r.y0; y < HALS; y++) for (let x = 0; x < W; x++)
    if (canvas.data[(y * W + x) * 4 + 3] > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
  const bw = x1 - x0;
  return { x0: Math.round(x0 - bw * rand), x1: Math.round(x1 + bw * rand), y0: Math.round(r.y0 - 40), y1: HALS };
}
const kopf = kopfFeld(masterCanvas);
console.log('Kopffeld', kopf);

const startNach = (file) => async () => null;
async function posePlatzieren(file, refCanvas, box, S0ref) {
  const grob = await nachFuessen(file, S0ref);
  const g = await registrieren(file, refCanvas, box, S0ref, (S) => ({ ox: grob.ox + (1 - S / S0ref) * 0, oy: grob.oy }));
  const img = await laden(file, g.S);
  return { canvas: platzieren(img, g.ox, g.oy), g };
}

const NUR = process.argv[2] || 'alles';
const tun = (t) => NUR === 'alles' || NUR === t;

// ---------- 2. Basis-Posen ----------
const posen = tun('basis') ? ['winken', 'jubeln', 'lachen', 'daumen', 'tanzen', 'schneeball'] : [];
for (const p of posen) {
  const f = path.join(ROH, `basis-${p}.png`);
  if (!fs.existsSync(f)) { console.log(`fehlt: basis-${p}`); continue; }
  const { canvas, g } = await posePlatzieren(f, masterCanvas, kopf, S0);
  await speichern(canvas, path.join(OUT, 'basis', `${p}.png`));
  melden(`basis/${p}`, canvas, `S=${g.S.toFixed(3)} Abw.=${g.s.toFixed(1)}`);
}
{ // verbeugen: an den Füßen ausrichten
  const f = path.join(ROH, 'basis-verbeugen.png');
  if (tun('basis') && fs.existsSync(f)) {
    const fussFeld = { x0: 250, x1: 950, y0: FUSS - 260, y1: FUSS + 20 };
    const { canvas, g } = await posePlatzieren(f, masterCanvas, fussFeld, S0);
    await speichern(canvas, path.join(OUT, 'basis', 'verbeugen.png'));
    melden('basis/verbeugen', canvas, `S=${g.S.toFixed(3)} Abw.=${g.s.toFixed(1)}`);
  } else console.log('fehlt: basis-verbeugen');
}

// ---------- 3. Teile ----------
function komponenten(maske, w, h) {
  const lab = new Int32Array(w * h), groessen = [0];
  let n = 0;
  for (let i = 0; i < w * h; i++) {
    if (!maske[i] || lab[i]) continue;
    n++; let g = 0; const st = [i]; lab[i] = n;
    while (st.length) {
      const j = st.pop(); g++;
      const x = j % w, y = (j / w) | 0;
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + ax, yy = y + ay; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const k = yy * w + xx; if (maske[k] && !lab[k]) { lab[k] = n; st.push(k); }
      }
    }
    groessen.push(g);
  }
  return { lab, groessen };
}
function hsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: mx ? d / mx : 0, v: mx };
}
for (const t of tun('teile') ? ['kappe', 'brille', 'muenze'] : []) {
  const f = path.join(ROH, `teil-${t}.png`);
  if (!fs.existsSync(f)) { console.log(`fehlt: teil-${t}`); continue; }
  // Registrieren: Kappe über Gesicht (unterer Kopf), Brille über Kopfoberteil+Schnabel, Münze über Kopf
  const feld = t === 'kappe' ? { ...kopf, y0: KOPF_TOP + Math.round(FIG * 0.2) } : kopf;
  const { canvas, g } = await posePlatzieren(f, masterCanvas, feld, S0);
  // Unterschied zur Hauptfigur
  const mk = new Uint8Array(W * H), staerke = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const a = canvas.data[i * 4 + 3]; if (a < 20) continue;
    const ma = masterCanvas.data[i * 4 + 3];
    let d;
    if (ma < 60) d = 255; // Teil ragt über die Figur hinaus
    else {
      const dr = canvas.data[i * 4] - masterCanvas.data[i * 4], dg = canvas.data[i * 4 + 1] - masterCanvas.data[i * 4 + 1], db = canvas.data[i * 4 + 2] - masterCanvas.data[i * 4 + 2];
      d = Math.sqrt(dr * dr + dg * dg + db * db);
    }
    const { h, s, v } = hsv(canvas.data[i * 4], canvas.data[i * 4 + 1], canvas.data[i * 4 + 2]);
    if (t === 'kappe') {
      // grüne Kappe: Farbton grün, auch dunkel; oder ragt über die Figur hinaus
      const gruen = h > 70 && h < 170 && s > 0.18 && v > 18;
      d = gruen || ma < 60 ? 255 : 0;
    } else if (t === 'muenze') {
      // Gold: Gelb/Orange-Ton, gesättigt, und deutlich anders als die Hauptfigur
      const gold = h > 28 && h < 62 && s > 0.3 && v > 60;
      d = gold && d > 45 ? 255 : 0;
    }
    staerke[i] = d;
    if (d > 70) mk[i] = 1;
  }
  // Nur Bereich, in dem das Teil liegen kann
  const zone = t === 'muenze' ? { y0: HALS - 120, y1: FUSS - 250 } : { y0: 0, y1: HALS + 40 };
  for (let y = 0; y < H; y++) if (y < zone.y0 || y > zone.y1) for (let x = 0; x < W; x++) mk[y * W + x] = 0;
  const { lab, groessen } = komponenten(mk, W, H);
  const groesste = Math.max(...groessen.slice(1));
  const behalten = new Set(groessen.map((g2, i) => (i && g2 >= groesste * (t === 'brille' ? 0.08 : t === 'muenze' ? 0.01 : 0.25) ? i : 0)).filter(Boolean));
  // Maske schließen (Löcher füllen) für Kappe/Münze
  const out = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    if (!behalten.has(lab[i])) continue;
    const weich = Math.min(1, (staerke[i] - 50) / 60);
    out[i * 4] = canvas.data[i * 4]; out[i * 4 + 1] = canvas.data[i * 4 + 1]; out[i * 4 + 2] = canvas.data[i * 4 + 2];
    out[i * 4 + 3] = Math.round(canvas.data[i * 4 + 3] * Math.max(0, weich));
  }
  if (t !== 'brille') { // Löcher in Kappe/Münze füllen: Zeilenweise zwischen erstem und letztem Teilpixel innerhalb der Teil-Hülle
    for (let y = 0; y < H; y++) {
      let a = -1, b = -1;
      for (let x = 0; x < W; x++) if (behalten.has(lab[y * W + x])) { if (a < 0) a = x; b = x; }
      for (let x = a; x >= 0 && x <= b; x++) {
        const i = y * W + x; if (out[i * 4 + 3] === 255) continue;
        if (canvas.data[i * 4 + 3] > 200 && !behalten.has(lab[i])) {
          // nur füllen, wenn auch senkrecht eingeschlossen
          let o = false, u = false;
          for (let yy = y - 1; yy >= Math.max(0, y - 80); yy--) if (behalten.has(lab[yy * W + x])) { o = true; break; }
          for (let yy = y + 1; yy < Math.min(H, y + 80); yy++) if (behalten.has(lab[yy * W + x])) { u = true; break; }
          if (o && u) { out[i * 4] = canvas.data[i * 4]; out[i * 4 + 1] = canvas.data[i * 4 + 1]; out[i * 4 + 2] = canvas.data[i * 4 + 2]; out[i * 4 + 3] = 255; }
        }
      }
    }
  }
  const teilCanvas = { data: out, w: W, h: H };
  await speichern(teilCanvas, path.join(OUT, 'teile', `${t}.png`));
  const r = rahmen(teilCanvas, 20);
  const z = `teile/${t.padEnd(12)} Fläche x ${r.x0}–${r.x1}, y ${r.y0}–${r.y1}  S=${g.S.toFixed(3)} Abw.=${g.s.toFixed(1)}`;
  console.log(z); bericht.push(z);
}

// ---------- 4. Skins ----------
// Skins tragen ihre Ausstattung fest -> keine Teile-Ebenen. Ausrichtung nur nach Füßen:
// Unterkante Füße auf FUSS, Mitte der Füße auf CX. Maßstab: Körperhöhe (Füße bis Hals) wie Hauptfigur,
// je Skin für alle Posen gleich; wenn die Kopfbedeckung oben nicht passt, so weit verkleinert, dass 16 px Rand bleiben.
function fussMitte(img) {
  const r = rahmen(img); let s = 0, n = 0;
  for (let y = r.y1 - Math.round((r.y1 - r.y0) * 0.06); y <= r.y1; y++) for (let x = 0; x < img.w; x++)
    if (img.data[(y * img.w + x) * 4 + 3] > 128) { s += x; n++; }
  return s / n;
}
for (const s of tun('skins') ? ['eisvogel', 'robin', 'mia', 'tom', 'lea', 'jonas'] : []) {
  const f = path.join(ROH, `${s}-stand.png`);
  if (!fs.existsSync(f)) { console.log(`fehlt: ${s}-stand`); continue; }
  // Maßstab über Körperregistrierung an der Hauptfigur
  const koerper = { x0: 200, x1: 1000, y0: HALS, y1: FUSS + 20 };
  const st = await posePlatzieren(f, masterCanvas, koerper, S0);
  let S = st.g.S;
  // Platz für Kopfbedeckung über alle Posen prüfen
  for (const p of ['stand', 'winken', 'jubeln']) {
    const fp = path.join(ROH, `${s}-${p}.png`); if (!fs.existsSync(fp)) continue;
    const r = rahmen(await laden(fp));
    const hoehe = (r.y1 - r.y0) * S;
    if (FUSS - hoehe < 16) S = (FUSS - 16) / (r.y1 - r.y0);
  }
  let standCanvas = null;
  for (const p of ['stand', 'winken', 'jubeln']) {
    const fp = path.join(ROH, `${s}-${p}.png`);
    if (!fs.existsSync(fp)) { console.log(`fehlt: ${s}-${p}`); continue; }
    let Sp = S;
    if (standCanvas) {
      // Maßstab so, dass der Kopf (mit Kopfbedeckung) so groß ist wie in stand
      const vor = await laden(fp, S), rv = rahmen(vor);
      const start = { ox: Math.round(CX - fussMitte(vor)), oy: FUSS - rv.y1 };
      const g = await registrieren(fp, standCanvas, kopfFeld(standCanvas), S, () => start);
      Sp = g.S;
    }
    let img = await laden(fp, Sp);
    let r = rahmen(img);
    if (FUSS - (r.y1 - r.y0) < 16) { Sp *= (FUSS - 16) / (r.y1 - r.y0); img = await laden(fp, Sp); r = rahmen(img); }
    const canvas = platzieren(img, Math.round(CX - fussMitte(img)), FUSS - r.y1);
    if (!standCanvas) standCanvas = canvas;
    await speichern(canvas, path.join(OUT, s, `${p}.png`));
    melden(`${s}/${p}`, canvas, `S=${Sp.toFixed(3)}${S < st.g.S - 1e-6 ? ' (verkleinert für Kopfbedeckung)' : ''}`);
  }
}
fs.writeFileSync(path.join(OUT, `einpassen-bericht-${NUR}.txt`), bericht.join('\n') + '\n');
console.log('fertig');
