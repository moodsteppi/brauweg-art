# Adventskalender (App) – Originale

Bestellung von Tom, 30.11.2026: der Moment, in dem das Türchen des Tages aufgeht.

- `enthuellung/` – A2, das Spiel hinter der Tür. codex-Originale 1536×1024 mit Prompt. Für die App auf 16:10 zugeschnitten (oben 32 px weg, auf 960 Höhe), auf 1600×1000 hochgerechnet und als WebP unter 180 kB gespeichert (Qualität 64–78, `effort 6`). Liegen im App-Repo unter `public/kalender/enthuellung-<kennung>.webp`.
- `tuer/` – A1, die Tür geht auf.
  - `tuer-original.png`: codex-Original der Tür, frontal und randlos.
  - `tuer_film.py`: rechnet daraus die Einzelbilder (1600×1000, 30 fps, 42 Bilder). Die Tür dreht sich in Perspektive um die linke Kante auf 110°, dahinter leuchtet Gold, Funken und Schnee kommen aus dem Spalt. Außerhalb ist alles echt transparent.

Neu rechnen:

```
# Tür auf 1600×1000 stauchen (nicht beschneiden, sonst fehlt der Goldrand), 10 % dunkler
node -e "require('sharp')('tuer-original.png').resize(1600,1000,{fit:'fill'}).modulate({brightness:0.9}).toFile('tuer-1600.png')"
python tuer_film.py tuer-1600.png film
ffmpeg -framerate 30 -i film/f%03d.png -c:v libvpx-vp9 -pix_fmt yuva420p -b:v 0 -crf 36 -row-mt 1 -cpu-used 1 -auto-alt-ref 0 -an tuer-oeffnen.webm
ffmpeg -f lavfi -i color=c=black:s=1600x1000:r=30 -framerate 30 -i film/f%03d.png -filter_complex "[0][1]overlay=shortest=1,format=yuv420p" -c:v libx264 -preset slow -crf 22 -movflags +faststart -an tuer-oeffnen.mp4
```

Das Startbild `tuer-oeffnen-start.webp` ist `film/f000.png` (WebP, Qualität 70).
