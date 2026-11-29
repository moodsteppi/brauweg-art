// Titelbild und Kursbilder von Golf neu aufbereiten und nach public legen.
//
//   node titel-kursbilder.mjs vorlagen <kurse-ordner> <client-ordner>
//       baut die beiden Vorlagen für codex: gemeinsam/ref-welten.png (die drei
//       Zielbilder nebeneinander) und gemeinsam/ref-spielart.png (eine Spielart-Karte als PNG)
//   node titel-kursbilder.mjs wandeln <kurse-ordner> <public/golf/neu>
//       titel.webp (900 × 1200, kein Alpha, <= 150 kB, wie tafelrunde/neu/titel.webp)
//       kurs-<name>.webp (256², Alpha, Profil wie `wappen`: q90, alphaQuality 100 —
//       so liegen die Spielart-Bilder unter public/hub/spielarten/)
import path from 'node:path';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { sharp, putze } from './putzen.mjs';

const [was, kurse, ziel] = process.argv.slice(2);
const gem = path.join(kurse, 'gemeinsam');
mkdirSync(gem, { recursive: true });

if (was === 'vorlagen') {
  const z = (n) => path.join(kurse, '..', 'zielbild', `zielbild-${n}.png`);
  const H = 1100;
  const teile = [];
  let x = 0;
  for (const n of ['tag', 'piratenbucht', 'eisberg']) {
    const b = await sharp(z(n)).resize({ height: H }).png().toBuffer({ resolveWithObject: true });
    teile.push({ input: b.data, left: x, top: 0 });
    x += b.info.width + 12;
  }
  await sharp({ create: { width: x - 12, height: H, channels: 3, background: '#ffffff' } }).composite(teile).png().toFile(path.join(gem, 'ref-welten.png'));
  await sharp(path.join(ziel, 'public/hub/spielarten/eiland-klar.webp')).resize(768, 768, { kernel: 'lanczos3' }).png().toFile(path.join(gem, 'ref-spielart.png'));
  console.log('Vorlagen gebaut:', x - 12, 'x', H);
}

if (was === 'wandeln') {
  mkdirSync(ziel, { recursive: true });
  const titel = path.join(gem, 'roh', 'titel.png');
  if (existsSync(titel)) {
    const m = await sharp(titel).metadata();
    // Auf 3:4 beschneiden: unten bleibt (Figur und Bahn), oben fällt weg, was zu viel ist —
    // aber nur, wenn das Bild höher als 3:4 ist. Ist es breiter, mittig beschneiden.
    const sollH = Math.round((m.width * 4) / 3);
    let kette = sharp(titel).removeAlpha();
    if (m.height > sollH) kette = kette.extract({ left: 0, top: Math.round((m.height - sollH) / 2), width: m.width, height: sollH });
    else if (m.height < sollH) { const b = Math.round((m.height * 3) / 4); kette = kette.extract({ left: Math.round((m.width - b) / 2), top: 0, width: b, height: m.height }); }
    const png = await kette.resize(900, 1200, { kernel: 'lanczos3' }).png().toBuffer();
    await sharp(png).toFile(path.join(gem, 'titel.png'));
    let gewaehlt = null;
    for (const q of [85, 82, 80, 77, 74, 70]) {
      const buf = await sharp(png).webp({ quality: q, effort: 6 }).toBuffer();
      gewaehlt = { q, buf };
      if (buf.length <= 150_000) break;
    }
    writeFileSync(path.join(ziel, 'titel.webp'), gewaehlt.buf);
    console.log('titel.webp', `roh ${m.width}x${m.height}`, '-> 900x1200', 'q' + gewaehlt.q, gewaehlt.buf.length, 'B');
  } else console.log('titel: kein Rohbild');

  for (const n of ['burghof', 'piratenbucht', 'eisberg']) {
    const roh = path.join(gem, 'roh', `kurs-${n}.png`);
    if (!existsSync(roh)) { console.log(`kurs-${n}: kein Rohbild`); continue; }
    const r = await putze(roh);
    // Auf das Motiv zuschneiden, quadratisch mit 4 % Rand auf 256 einpassen.
    const K = 256, rand = Math.round(K * 0.04);
    const motiv = await sharp(r.data, { raw: { width: r.w, height: r.h, channels: 4 } })
      .extract({ left: r.huelle.x0, top: r.huelle.y0, width: r.huelle.b, height: r.huelle.h })
      .resize(K - 2 * rand, K - 2 * rand, { fit: 'inside', kernel: 'lanczos3' }).png().toBuffer({ resolveWithObject: true });
    const png = await sharp({ create: { width: K, height: K, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: motiv.data, left: Math.round((K - motiv.info.width) / 2), top: Math.round((K - motiv.info.height) / 2) }]).png().toBuffer();
    await sharp(png).toFile(path.join(gem, `kurs-${n}.png`));
    const buf = await sharp(png).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toBuffer();
    writeFileSync(path.join(ziel, `kurs-${n}.webp`), buf);
    console.log(`kurs-${n}.webp`, `roh ${r.w}x${r.h} alpha ${r.hatteAlpha}`, `Motiv ${r.huelle.b}x${r.huelle.h}`, `sichtbar ${Math.round(r.sichtbarAnteil * 100)} %`, `Ecken ${r.ecken.join('/')}`, buf.length, 'B');
  }
}
