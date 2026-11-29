// Liest .glb-Dateien ohne fremde Pakete aus und gibt je Datei eine Zeile:
// Dreiecke, Texturmass, Dateigroesse, Huelle (Fuss, Hoehe, Breite, Tiefe),
// Knochen und Bewegungen. Unabhaengig von Blender, damit die Pruefung nicht
// mit demselben Werkzeug misst, das die Datei geschrieben hat.
//
//   node pruefen.mjs <ordner-oder-datei>... [--md]
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';

function bildmass(b) {
  if (b[0] === 0x89 && b[1] === 0x50) return { art: 'PNG', b: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length) {
      const marke = b[i + 1];
      const laenge = b.readUInt16BE(i + 2);
      // SOF0..SOF15 ausser DHT (C4), JPG (C8), DAC (CC)
      if (marke >= 0xc0 && marke <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marke)) {
        return { art: 'JPEG', b: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      }
      i += 2 + laenge;
    }
  }
  if (b.toString('ascii', 0, 4) === 'RIFF') return { art: 'WebP', b: 0, h: 0 };
  return { art: '?', b: 0, h: 0 };
}

function lies(pfad) {
  const d = readFileSync(pfad);
  if (d.toString('ascii', 0, 4) !== 'glTF') throw new Error(`${pfad}: kein glb`);
  const jsonLaenge = d.readUInt32LE(12);
  const j = JSON.parse(d.toString('utf8', 20, 20 + jsonLaenge));
  const bin = d.subarray(20 + jsonLaenge + 8);
  let dreiecke = 0;
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const netz of j.meshes ?? []) {
    for (const p of netz.primitives) {
      const pos = j.accessors[p.attributes.POSITION];
      dreiecke += (p.indices !== undefined ? j.accessors[p.indices].count : pos.count) / 3;
      for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], pos.min[k]);
        hi[k] = Math.max(hi[k], pos.max[k]);
      }
    }
  }
  const bilder = (j.images ?? []).map((bild) => {
    const bv = j.bufferViews[bild.bufferView];
    const m = bildmass(bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength));
    return `${m.b}×${m.h} ${m.art} (${Math.round(bv.byteLength / 1000)} kB)`;
  });
  const knochen = (j.skins ?? []).flatMap((s) => s.joints.map((n) => j.nodes[n].name));
  const clips = (j.animations ?? []).map((a) => {
    const ende = Math.max(...a.samplers.map((s) => j.accessors[s.input].max[0]));
    return `${a.name} (${ende.toFixed(2)} s)`;
  });
  return {
    datei: basename(pfad), kb: statSync(pfad).size / 1000, dreiecke, bilder, lo, hi, knochen, clips,
    materialien: (j.materials ?? []).length, netze: (j.meshes ?? []).length,
  };
}

const args = process.argv.slice(2);
const md = args.includes('--md');
const dateien = args.filter((x) => !x.startsWith('--')).flatMap((p) =>
  statSync(p).isDirectory() ? readdirSync(p).filter((f) => f.endsWith('.glb')).sort().map((f) => join(p, f)) : [p]);
const z = (x) => x.toFixed(3).replace('.', ',');
if (md) console.log('| Datei | Dreiecke | Textur | Größe | Breite × Höhe × Tiefe | Fuß |\n| --- | --- | --- | --- | --- | --- |');
for (const pfad of dateien) {
  const e = lies(pfad);
  const mass = `${z(e.hi[0] - e.lo[0])} × ${z(e.hi[1] - e.lo[1])} × ${z(e.hi[2] - e.lo[2])}`;
  if (md) {
    console.log(`| \`${e.datei}\` | ${e.dreiecke} | ${e.bilder.join(', ')} | ${Math.round(e.kb)} kB | ${mass} | ${z(e.lo[1])} |`);
  } else {
    console.log(`${e.datei}: ${e.dreiecke} Dreiecke, ${e.netze} Netz(e), ${e.materialien} Material(ien), Textur ${e.bilder.join(', ') || 'keine'}, ${Math.round(e.kb)} kB`);
    console.log(`  Hülle B×H×T ${mass}, Fuß y=${z(e.lo[1])}, Mitte x=${z((e.lo[0] + e.hi[0]) / 2)} z=${z((e.lo[2] + e.hi[2]) / 2)}`);
    if (e.knochen.length) console.log(`  Knochen: ${e.knochen.join(', ')}\n  Bewegungen: ${e.clips.join(', ')}`);
  }
}
