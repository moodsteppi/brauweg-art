// Breites Startbild: das erzeugte Querbild so skalieren, dass das Original
// (1024 x 1536) pixelgleich in seine Mitte passt, Original weich einsetzen,
// Seiten abdunkeln. Aufruf aus ~/bildwerkzeug (dort liegt sharp):
//   node montage.mjs <erzeugt.png> <original.png> <ziel.png>
import sharp from 'sharp';

const [, , erzeugtPfad, originalPfad, zielPfad] = process.argv;
const OW = 1024, OH = 1536;

const grau = async (pfad, w, h) => {
  const { data, info } = await sharp(pfad).resize(w, h, { fit: 'fill' }).greyscale().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
};

const meta = await sharp(erzeugtPfad).metadata();
const GW = meta.width, GH = meta.height;
console.log('erzeugt', GW + 'x' + GH);

// Grobsuche auf verkleinertem Bild: Massstab s (Originalpixel -> erzeugte Pixel) und Versatz.
const K = 256 / GH; // erzeugtes Bild auf 256 px Hoehe
const G = await grau(erzeugtPfad, Math.round(GW * K), 256);
let best = { fehler: Infinity };
for (let hoehe = 0.8; hoehe <= 1.06; hoehe += 0.01) {
  // Hoehe des Originals im erzeugten Bild, als Anteil von GH
  const oh = Math.round(256 * hoehe), ow = Math.round((oh * OW) / OH);
  const O = await grau(originalPfad, ow, oh);
  const mitteX = Math.round((G.w - ow) / 2);
  for (let dx = -Math.round(G.w * 0.08); dx <= Math.round(G.w * 0.08); dx += 1) {
    for (let y = Math.min(0, 256 - oh); y <= Math.max(0, 256 - oh); y += 1) {
      const x = mitteX + dx;
      let summe = 0, n = 0;
      for (let j = 4; j < oh - 4; j += 2) {
        const gy = y + j;
        if (gy < 0 || gy >= G.h) continue;
        for (let i = 4; i < ow - 4; i += 2) {
          const gx = x + i;
          if (gx < 0 || gx >= G.w) continue;
          summe += Math.abs(G.data[gy * G.w + gx] - O.data[j * ow + i]);
          n++;
        }
      }
      const fehler = summe / n;
      if (n > 200 && fehler < best.fehler) best = { fehler, hoehe, x, y, oh, ow };
    }
  }
}
console.log('grob', JSON.stringify({ ...best, fehler: best.fehler.toFixed(1) }));
{
  const K2 = 768 / GH, F = 768 / 256;
  const G2 = await grau(erzeugtPfad, Math.round(GW * K2), 768);
  const grob = best; best = { fehler: Infinity };
  for (let hoehe = grob.hoehe - 0.012; hoehe <= grob.hoehe + 0.012; hoehe += 0.002) {
    const oh = Math.round(768 * hoehe), ow = Math.round((oh * OW) / OH);
    const O = await grau(originalPfad, ow, oh);
    for (let x = Math.round(grob.x * F) - 6; x <= Math.round(grob.x * F) + 6; x++) {
      for (let y = Math.round(grob.y * F) - 8; y <= Math.round(grob.y * F) + 8; y++) {
        let summe = 0, n = 0;
        for (let j = 12; j < oh - 12; j += 3) { const gy = y + j; if (gy < 0 || gy >= G2.h) continue;
          for (let i = 12; i < ow - 12; i += 3) { const gx = x + i; if (gx < 0 || gx >= G2.w) continue;
            summe += Math.abs(G2.data[gy * G2.w + gx] - O.data[j * ow + i]); n++; } }
        const fehler = summe / n;
        if (n > 2000 && fehler < best.fehler) best = { fehler, hoehe, x: x / F, y: y / F, oh: oh / F, ow: ow / F };
      }
    }
  }
}
console.log('treffer', JSON.stringify({ ...best, fehler: best.fehler.toFixed(1) }));

// Auf Originalmassstab: erzeugtes Bild so vergroessern, dass das Original 1:1 passt.
const faktor = OH / (best.oh / K); // Originalpixel je erzeugtem Pixel
const ZW = Math.round(GW * faktor), ZH = Math.round(GH * faktor);
const ox = Math.round((best.x / K) * faktor), oy = Math.round((best.y / K) * faktor);
console.log('ziel', ZW + 'x' + ZH, 'original bei', ox, oy);

// Weiche Kante des Originals: 90 px links/rechts, oben 60 px, falls Luft darueber.
const RAND = 90, OBEN = oy > 0 ? 60 : 0;
const maske = Buffer.alloc(OW * OH);
for (let j = 0; j < OH; j++) {
  for (let i = 0; i < OW; i++) {
    const a = Math.min(1, i / RAND, (OW - 1 - i) / RAND, OBEN ? j / OBEN : 1);
    maske[j * OW + i] = Math.round(255 * Math.max(0, a));
  }
}
const original = await sharp(originalPfad).removeAlpha().joinChannel(maske, { raw: { width: OW, height: OH, channels: 1 } }).png().toBuffer();

// Seiten abdunkeln: Mitte (Original) 1.0, aussen 0.62 — dort liegen Knoepfe.
const dunkel = Buffer.alloc(ZW * 4);
for (let i = 0; i < ZW; i++) {
  const abstand = Math.max(0, Math.abs(i - (ox + OW / 2)) - OW / 2) / Math.max(1, ZW / 2 - OW / 2);
  const hell = 1 - 0.38 * Math.min(1, Math.pow(abstand, 0.8));
  dunkel[i * 4 + 3] = Math.round(255 * (1 - hell));
}
const schleier = await sharp(dunkel, { raw: { width: ZW, height: 1, channels: 4 } }).resize(ZW, ZH, { kernel: 'nearest' }).png().toBuffer();

const obenDazu = Math.max(0, -oy), untenDazu = Math.max(0, oy + OH - ZH);
const grund = await sharp(erzeugtPfad).resize(ZW, ZH, { kernel: 'lanczos3' }).removeAlpha()
  .extend({ top: obenDazu, bottom: untenDazu, extendWith: 'copy' }).png().toBuffer();
console.log('verlaengert oben', obenDazu, 'unten', untenDazu);
await sharp(grund)
  .composite([
    { input: await sharp(schleier).resize(ZW, ZH + obenDazu + untenDazu, { fit: 'fill' }).png().toBuffer(), left: 0, top: 0 },
    { input: original, left: ox, top: oy + obenDazu },
  ])
  .png()
  .toFile(zielPfad);
console.log('fertig', zielPfad);
