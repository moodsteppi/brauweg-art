// Schlussprüfung an den AUSGELIEFERTEN Dateien (nicht an den PNGs):
// Kacheln: Maß, Byte, Naht x/y, Gefälle, Mittelfarbe. Panorama, Titel, Kursbilder: Maß, Byte, Alpha.
//   node pruefen.mjs <public/golf/neu>
import path from 'node:path';
import { readdirSync, statSync, existsSync } from 'node:fs';
import { sharp, naht, gefaelle, mittel } from '../../werkzeug-1024/messen.mjs';
const [wurzel] = process.argv.slice(2);
let fehler = 0;
for (const kurs of ['piratenbucht', 'eisberg']) {
  console.log(`== ${kurs}`);
  for (const f of readdirSync(path.join(wurzel, kurs)).filter((f) => f.endsWith('.webp')).sort()) { // der Ordner modelle/ gehört nicht hierher
    const p = path.join(wurzel, kurs, f);
    const m = await sharp(p).metadata();
    const bytes = statSync(p).size;
    if (f.startsWith('panorama')) { console.log(f, `${m.width}x${m.height}`, bytes, 'B', (bytes / 1024).toFixed(1), 'kB', 'alpha', !!m.hasAlpha); continue; }
    const { data, info } = await sharp(p).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const nt = naht(data, info.width, info.height, info.channels), g = gefaelle(data, info.width, info.height, info.channels);
    const ok = m.width === 1024 && m.height === 1024 && bytes <= 220_000 && nt.fx < 2 && nt.fy < 2 && g.d < 6 && !m.hasAlpha;
    if (!ok) fehler++;
    console.log(f, `${m.width}x${m.height}`, bytes, 'B', (bytes / 1024).toFixed(1), 'kB', 'Naht', nt.fx, '/', nt.fy, 'Gefälle', g.d, 'RGB', mittel(data, info.width, info.height, info.channels).join(','), ok ? 'ok' : 'NICHT OK');
  }
}
console.log('== Titel und Kursbilder');
for (const f of ['titel.webp', 'kurs-burghof.webp', 'kurs-piratenbucht.webp', 'kurs-eisberg.webp']) {
  const p = path.join(wurzel, f);
  if (!existsSync(p)) { console.log(f, 'FEHLT'); fehler++; continue; }
  const m = await sharp(p).metadata();
  console.log(f, `${m.width}x${m.height}`, statSync(p).size, 'B', (statSync(p).size / 1024).toFixed(1), 'kB', 'alpha', !!m.hasAlpha);
}
console.log(fehler ? `${fehler} Datei(en) nicht in Ordnung` : 'alles in Ordnung');
