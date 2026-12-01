// Entfernt Alpha-Rauschen: Alpha < 12 -> 0, und lose Flecken (< 0,3 % der größten Fläche) außerhalb der Figur.
// Aufruf: node saeubern.mjs   (alle fertig/*/*.png außer teile/)
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire('C:/Users/Jan/bildwerkzeug/package.json');
const sharp = require('sharp');
const DIR = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/, '$1');
const F = path.join(DIR, 'fertig');
for (const d of fs.readdirSync(F)) {
  const p = path.join(F, d);
  if (d === 'teile' || !fs.statSync(p).isDirectory()) continue;
  for (const f of fs.readdirSync(p).filter((x) => x.endsWith('.png'))) {
    const file = path.join(p, f);
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const W = info.width, H = info.height, n = W * H;
    let weg = 0;
    for (let i = 0; i < n; i++) if (data[i * 4 + 3] > 0 && data[i * 4 + 3] < 12) { data[i * 4 + 3] = 0; weg++; }
    // Flecken (8er-Nachbarschaft)
    const lab = new Int32Array(n), gr = [0]; let k = 0;
    for (let i = 0; i < n; i++) {
      if (!data[i * 4 + 3] || lab[i]) continue;
      k++; let g = 0; const st = [i]; lab[i] = k;
      while (st.length) {
        const j = st.pop(); g++; const x = j % W, y = (j / W) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const q = yy * W + xx; if (data[q * 4 + 3] && !lab[q]) { lab[q] = k; st.push(q); }
        }
      }
      gr.push(g);
    }
    const max = Math.max(...gr);
    let flecken = 0;
    for (let i = 0; i < n; i++) if (lab[i] && gr[lab[i]] < max * 0.003) { data[i * 4 + 3] = 0; flecken++; }
    await sharp(data, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(file + '.tmp');
    fs.renameSync(file + '.tmp', file);
    console.log(`${d}/${f}: ${weg} Rauschpixel, ${flecken} Fleckpixel entfernt, ${gr.length - 1} Flächen`);
  }
}
