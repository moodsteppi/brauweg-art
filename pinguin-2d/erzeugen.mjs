// Erzeugt alle 2D-Bilder der Startbühne mit Codex (Imagegen), 4 parallel.
// Aufruf: node erzeugen.mjs [filter]   -> Rohbilder landen in roh/<name>.png
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const DIR = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/, '$1');
const V = (n) => path.join(DIR, 'vorlagen', n);
const filter = process.argv[2] ? new RegExp(process.argv[2]) : null;
const PARALLEL = 4;

const GEMEINSAM = `
Stil exakt wie Bild 1: gemalter, weicher 3D-Look, warmes Licht von oben links, saubere kräftige Kanten zwischen Weiß und Dunkelblau.
Bildformat EXAKT wie Bild 1 (gleiche Pixelgröße, Hochformat 4:5). Gleicher Blickwinkel (leicht von vorn-rechts, Körper frontal), gleiche Figurengröße.
Die Füße stehen flach auf DERSELBEN Höhe wie in Bild 1, die Figur steht waagerecht an derselben Stelle.
HINTERGRUND TRANSPARENT (echter Alphakanal). Kein Boden, kein Schatten auf einer Fläche, kein Text, kein Rahmen.
Erzeuge genau EIN Bild mit deinem Bildwerkzeug. Schreib keinen Code. Nenne am Ende nur den vollständigen Pfad der erzeugten PNG-Datei.`;

const KOPF = `
WICHTIG: Der Kopf muss in Größe, Lage, Neigung und Umriss IDENTISCH zu Bild 1 bleiben, an genau derselben Stelle im Bild. Nur der Körper unterhalb des Halses, die Flossen und der Gesichtsausdruck (Augen/Mund) dürfen sich ändern.
Nackt: keine Mütze, keine Brille, keine Münze, keine Kleidung.`;

const posen = {
  winken: 'Pose „winken“: die rechte Flosse (vom Betrachter aus links) hoch erhoben, winkt fröhlich. Linke Flosse locker am Körper. Freundlicher Blick, kleines Lächeln.',
  jubeln: 'Pose „jubeln“: beide Flossen weit nach oben gestreckt, Schnabel offen (jubelnd), Augen fröhlich zu Halbmonden zusammengekniffen.',
  lachen: 'Pose „lachen“: Augen fest zugekniffen (lachende Bögen), Schnabel offen lachend, beide Flossen auf dem Bauch.',
  daumen: 'Pose „daumen“: rechte Flosse (vom Betrachter aus links) nach vorn zum Betrachter gestreckt, die Flossenspitze nach oben geknickt wie ein „Daumen hoch“. Zwinkert nicht, zufriedenes Lächeln.',
  tanzen: 'Pose „tanzen“: Hüfte/Unterkörper zur Seite geschwungen, eine Flosse hoch in der Luft, die andere unten seitlich ausgestreckt. Füße bleiben beide auf dem Boden. Fröhliches Gesicht.',
  schneeball: 'Pose „schneeball“: hält in der rechten Flosse (vom Betrachter aus links) einen runden weißen Schneeball schulterhoch, bereit zum Werfen; linke Flosse zum Ausgleich leicht nach vorn. Verschmitzter Blick.',
  verbeugen: 'Pose „verbeugen“: Oberkörper leicht nach vorn geneigt, höfliche Verbeugung, eine Flosse vor dem Bauch, die andere hinter dem Rücken. Augen geschlossen und lächelnd. Hier darf der Kopf etwas tiefer liegen als in Bild 1; die Füße bleiben aber auf derselben Höhe.',
};

const teile = {
  kappe: 'eine grüne Basecap genau wie in Bild 2 (Schirm nach vorn, sitzt oben auf dem Kopf)',
  brille: 'eine runde Brille mit dunklem Rand genau wie in Bild 2 (sitzt auf Augenhöhe, Gläser klar)',
  muenze: 'eine goldene Münze mit den Buchstaben „BG“ genau wie in Bild 2, an einer kurzen Kette/Band, auf der Brust (oberer Bauch). Kein anderer Text.',
};

const skins = ['eisvogel', 'robin', 'mia', 'tom', 'lea', 'jonas'];
const skinPosen = { stand: 'Pose „stand“: genau wie Bild 1, ruhig stehend, Flossen leicht abgespreizt.', winken: posen.winken, jubeln: posen.jubeln };

const jobs = [];
for (const [n, txt] of Object.entries(posen))
  jobs.push({ name: `basis-${n}`, bilder: [V('master-stand.png'), V('portrait-basis.png')],
    prompt: `Bild 1 ist unsere Pinguin-Figur „stand“. Bild 2 zeigt sein Gesicht.\nZeichne DENSELBEN Pinguin in einer neuen Pose.\n${txt}\n${KOPF}\n${GEMEINSAM}` });
for (const [n, txt] of Object.entries(teile))
  jobs.push({ name: `teil-${n}`, bilder: [V('master-stand.png'), V(`teil-${n}.png`)],
    prompt: `Bild 1 ist unsere Pinguin-Figur. Gib EXAKT dasselbe Bild zurück – jeder Pixel der Figur unverändert, gleiche Pose, gleiche Lage, gleiche Bildgröße – und füge NUR ${txt} hinzu. Sonst nichts ändern.\n${GEMEINSAM}` });
for (const s of skins)
  for (const [n, txt] of Object.entries(skinPosen))
    jobs.push({ name: `${s}-${n}`, bilder: [V('master-stand.png'), V(`portrait-${s}.png`)],
      prompt: `Bild 1 ist unsere Pinguin-Figur (Körperform, Größe, Lage, Stil). Bild 2 ist der Freund „${s}“: übernimm sein Aussehen und seine komplette feste Ausstattung (Kopfbedeckung, Kleidung, Accessoires, Farben) genau wie in Bild 2.\nZeichne diesen Freund als ganze Figur wie Bild 1.\n${txt}\nKopf in Größe und Lage wie Bild 1.\n${GEMEINSAM}` });

const todo = jobs.filter((j) => (!filter || filter.test(j.name)) && !fs.existsSync(path.join(DIR, 'roh', `${j.name}.png`)));
console.log(`${todo.length} Aufträge`);

function lauf(job) {
  return new Promise((resolve) => {
    const args = ['exec', '--skip-git-repo-check', '-s', 'read-only', '-C', DIR];
    for (const b of job.bilder) args.push('-i', b);
    const out = path.join(DIR, 'roh', `${job.name}.antwort.txt`);
    args.push('-o', out, '-');
    const start = Date.now();
    const p = spawn('codex', args, { shell: true, cwd: DIR });
    p.stdin.end(job.prompt);
    let log = '';
    p.stdout.on('data', (d) => (log += d));
    p.stderr.on('data', (d) => (log += d));
    p.on('close', () => {
      const text = (fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '') + '\n' + log;
      const m = [...text.matchAll(/([A-Za-z]:[\\/][^\s"'()\]\[]*generated_images[\\/][^\s"'()\]\[]+?\.png)/g)].pop();
      const sek = Math.round((Date.now() - start) / 1000);
      if (m && fs.existsSync(m[1])) {
        fs.copyFileSync(m[1], path.join(DIR, 'roh', `${job.name}.png`));
        console.log(`OK   ${job.name} (${sek}s)`);
      } else {
        fs.writeFileSync(path.join(DIR, 'roh', `${job.name}.log`), log);
        console.log(`FEHL ${job.name} (${sek}s) – siehe roh/${job.name}.log`);
      }
      resolve();
    });
  });
}

const queue = [...todo];
await Promise.all(Array.from({ length: PARALLEL }, async () => { while (queue.length) await lauf(queue.shift()); }));
console.log('fertig');
