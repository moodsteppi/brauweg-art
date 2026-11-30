# Kartentisch neu (30.11.2026)

Originale der Grafiken für den neuen Kartentisch im Hauptrepo
(`packages/client/src/kartentisch/`, Doku: `docs/ASSETS-KARTENTISCH.md`).

Je Spiel (`doko`, `skat`, `cambio`, `zauberer`) und für `gemeinsam` (Siegertreppchen):

- `*.prompt.txt`: der Auftrag an codex. Stilvorlage war jeweils `public/hub/banner-<spiel>.webp`.
- `*.png`: das gelieferte Bild in voller Auflösung, so wie codex es gemalt hat.
- `*-frei.png`: freigestellt von Magenta mit `werkzeug/freistellen.mjs`.
- Weitere Zwischenstufen beim Rand: `rand-zu.png` (beschnitten), Skat `rand-sauber.png` (Mittel-Ornamente retuschiert) und Cambio `rand-kachel.png` (Seitenstücke aus genau sechs Seildrehungen, für `border-image-repeat: round`).

Die Raumbilder wurden für die Auslieferung mit Real-ESRGAN (x4plus) hochgerechnet und danach auf 1440 × 2160 bzw. 2160 × 1440 verkleinert. Die x4-Zwischenstufen (je ca. 25 MB) liegen nicht hier, sie lassen sich aus `raum-*.png` jederzeit neu erzeugen.
