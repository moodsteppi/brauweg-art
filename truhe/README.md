# Truhenöffnung — vorgerenderte 3D-Filme

Quelle der Filme unter `brauweg/packages/client/public/truhe/` (eingebaut in
`TruhenOeffnung.tsx`). Die Truhe ist eine echte three.js-Szene (Bretter mit
gemalter Maserung, Metallbänder, Nieten, Schloss, Steine je Stufe), offline Bild
für Bild mit Schatten, Bloom und 8-fach-MSAA gerendert. Im Gerät läuft nur
noch Video — kein WebGL, kein Ruckeln auf alten Handys.

Das Design folgt den gemalten Truhen-Icons im Hub (`public/hub/truhe-*.webp`),
damit Icon und Öffnung dieselbe Truhe zeigen.

## Je Stufe (holz, bronze, silber, gold, diamant, tag)

`tag` ist die Tageskiste (grün, Goldbeschlag, rote Schleife) wie `public/kisten/kiste-tag.webp`; sie hat landen, warten, leer und die Raus-Filme.

| Datei | Inhalt |
| --- | --- |
| `truhe-<g>-landen.mp4` | 1,3 s: fällt herein, staucht beim Aufprall, Staubring, Deckel klappert |
| `truhe-<g>-warten.mp4` | 2,0 s Schleife: atmet, Licht aus der Fuge und dem Schlüsselloch, Glitzern |
| `truhe-<g>-auf.mp4` | 2,6 s: spannen und zittern, aufplatzen, Lichtsäule, Strahlen, Münzregen, Kamera schwenkt hoch |
| `truhe-<g>-leer.mp4` | 2,6 s: wie „auf", aber ohne Münzregen — für die Kistenöffnung mit Zufallsinhalt, danach springen die Funde einzeln aus der Kiste (Robin, 07.12.2026) |
| `truhe-<g>-raus-<fund>.mp4` | je Fund ein Film: das Ding springt aus der offenen Truhe und schwebt (`muenzen`, `edelsteine`, `joker-<stufe>`, `teil-<stufe>`, `bild` = Lichtkugel, über die die App Boost/Skin/Tischware legt). Ab `SCHLEIFE[art]` eine nahtlose 2-s-Schleife mit Schlüsselbild am Anfang — die App springt am Ende dorthin zurück |
| `truhe-<g>-offen.webp` | letztes Bild von „auf" (für weniger Bewegung) |
| `muenzen-<g>.webp` | freigestellter Münzhaufen für die Belohnungskarte (Original: `haufen/<g>.png`) |

720 × 1280, H.264 crf 25 (Raus-Filme crf 31), 30 fps. Gerendert wird in 1080 × 1920 und mit Lanczos verkleinert.
Die Ränder blendet die Seite per CSS-Maske in die Hintergrundfarbe aus.

## Neu rechnen (Windows, Git Bash)

Braucht: Playwright-Chromium (`~/pw-probead`), ffmpeg, `sharp` in `~/bildwerkzeug`,
und `three` aus `brauweg/node_modules`.

```bash
node render.mjs probe gold                 # Probebilder nach aus/probe
node render.mjs film gold [landen|warten|auf|leer|raus|raus-joker-episch,…]
node render.mjs haufen gold
node ausliefern.mjs [ziel]                 # kopiert/wandelt nach public/truhe (Standard: Arbeitsbaum siedlerstadt)
```

Die Pfade zu Chromium, three und dem Zielordner stehen oben in `render.mjs`,
`server.mjs` und `ausliefern.mjs`. Läuft auf der GPU (ANGLE/D3D11) in ~20 s je Stufe.

Stellschrauben in `szene.js`: `STIL` (Farben/Materialien je Stufe),
`setze()` (Zeitachse aller drei Filme), Kamera am Ende von `setze()`.
Die App-Zeitachse (`TRUHEN_ZEIT` in `truhen-ablauf.ts`) muss zu „auf" passen:
Aufplatzen bei 0,6 s, Münzklang 0,85 s, Karte 1,65 s.
