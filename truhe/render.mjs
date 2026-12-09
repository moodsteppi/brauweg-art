// node render.mjs probe gold            -> einzelne Probebilder
// node render.mjs film gold [landen|warten|auf|leer|raus|raus-joker-episch,…]  -> Bildfolge + Video
// Raus-Filme haben ein Schlüsselbild am Schleifenanfang: Die App springt am Ende dorthin zurück.
// node render.mjs haufen gold           -> Münzhaufen-PNG
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { starte } from './server.mjs';
const require = createRequire('C:/Users/robin/pw-probead/');
const { chromium } = require('playwright');

const [modus = 'probe', grad = 'gold', nur] = process.argv.slice(2);
const FPS = 30, B = 1080, H = 1920;
const server = await starte();
const browser = await chromium.launch({ executablePath: 'C:/Users/robin/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const seite = await browser.newPage({ viewport: { width: 400, height: 400 } });
seite.on('console', m => { if (m.type() === 'error') console.log('KONSOLE', m.text()); });
seite.on('pageerror', e => console.log('FEHLER', e.message));
await seite.goto('http://localhost:5391/');
await seite.waitForFunction(() => window.bereit === true);
const speichern = (url, datei) => fs.writeFileSync(datei, Buffer.from(url.split(',')[1], 'base64'));

if (modus === 'haufen') {
  await seite.evaluate(([g]) => window.truhe.aufbauen(g, 768, 768, 'haufen'), [grad]);
  fs.mkdirSync('aus/haufen', { recursive: true });
  speichern(await seite.evaluate(([g]) => window.truhe.haufen(g), [grad]), `aus/haufen/${grad}.png`);
} else {
  await seite.evaluate(([g, b, h]) => window.truhe.aufbauen(g, b, h), [grad, modus === 'probe' ? 540 : B, modus === 'probe' ? 960 : H]);
  console.log('GPU:', await seite.evaluate(() => window.truhe.gpu()));
  const dauer = await seite.evaluate(() => window.truhe.DAUER);
  if (modus === 'probe') {
    fs.mkdirSync('aus/probe', { recursive: true });
    const punkte = (nur ? nur.split(',') : ['landen:0.2', 'landen:0.5', 'warten:1.0', 'auf:0.45', 'auf:0.75', 'auf:1.0', 'auf:2.6']);
    for (const p of punkte) { const [seg, t] = p.split(':'); speichern(await seite.evaluate(([s, t]) => window.truhe.bild(s, t), [seg, +t]), `aus/probe/${grad}-${seg}-${t}.png`); }
  } else {
    const { SCHLEIFE } = await seite.evaluate(() => ({ SCHLEIFE: window.truhe.SCHLEIFE }));
    const wahl = nur ? nur.split(',').flatMap(n => n === 'raus' ? Object.keys(dauer).filter(k => k.startsWith('raus-')) : [n]) : Object.keys(dauer);
    for (const seg of wahl) {
      const ordner = `aus/bilder/${grad}-${seg}`; fs.rmSync(ordner, { recursive: true, force: true }); fs.mkdirSync(ordner, { recursive: true });
      const schleife = seg === 'warten' || seg.startsWith('raus-'), n = Math.round(dauer[seg] * FPS) + (schleife ? 0 : 1);
      const start = Date.now();
      for (let i = 0; i < n; i++) speichern(await seite.evaluate(([s, t]) => window.truhe.bild(s, t), [seg, i / FPS]), `${ordner}/${String(i).padStart(4, '0')}.png`);
      console.log(seg, n, 'Bilder in', ((Date.now() - start) / 1000).toFixed(1), 's');
      fs.mkdirSync('aus/video', { recursive: true });
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${ordner}/%04d.png`, '-vf', 'scale=720:1280:flags=lanczos', ...(seg.startsWith('raus-') ? ['-force_key_frames', `0,${SCHLEIFE[seg.slice(5).split('-')[0]]}`] : []), '-c:v', 'libx264', '-preset', 'slow', '-crf', seg.startsWith('raus-') ? '31' : '25', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `aus/video/truhe-${grad}-${seg}.mp4`]);
      console.log('Video', `aus/video/truhe-${grad}-${seg}.mp4`, fs.statSync(`aus/video/truhe-${grad}-${seg}.mp4`).size);
    }
  }
}
await browser.close(); server.close();
