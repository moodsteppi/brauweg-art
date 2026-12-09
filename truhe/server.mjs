// Kleiner Server für den Offline-Renderer: Szene + three aus dem Spiele-Repo.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const HIER = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/, '$1');
const THREE = 'D:/Claude/Repos/moodsteppi/brauweg-spiele/node_modules/three';
const TYPEN = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.webp': 'image/webp' };

export function starte(port = 5391) {
  const server = http.createServer((anf, ant) => {
    const url = decodeURIComponent(new URL(anf.url, 'http://x').pathname);
    const datei = url.startsWith('/three/') ? path.join(THREE, url.slice(7)) : path.join(HIER, url === '/' ? 'szene.html' : url);
    fs.readFile(datei, (fehler, inhalt) => {
      if (fehler) { ant.writeHead(404); ant.end('weg'); return; }
      ant.writeHead(200, { 'content-type': TYPEN[path.extname(datei)] ?? 'application/octet-stream' });
      ant.end(inhalt);
    });
  });
  return new Promise(fertig => server.listen(port, () => fertig(server)));
}
