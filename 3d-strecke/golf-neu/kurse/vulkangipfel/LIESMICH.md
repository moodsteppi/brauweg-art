# Wolkeninseln und Vulkangipfel (Expertenkurse, 06.12.2026)

Originale aus `codex exec` (Bildwerkzeug), je 1254² bzw. 1536×1024.

- `originale/tex-*.png` — Kacheln, roh. Eingebaut nach `werkzeug/kachel.py`
  (Ausschnitt mit den best passenden Gegenkanten, dann schmaler Überblendrand,
  gemessen mit `werkzeug/naht.py`: alle unter Faktor 2) und
  `~/bildwerkzeug/wandeln.mjs … szene`.
- `originale/pan-*-{1,2}-{L,R}.png` — je Panoramastreifen zwei Bilder (links,
  Fortsetzung rechts), zusammengesetzt mit `werkzeug/panorama.py` auf
  3378 × 760 (Streifen 1 gespiegelt, damit an der Naht zu Streifen 2 nur
  Himmel steht).
- Obsidian (`tex-vulkan-eis`) ist nachträglich aufgehellt (Gamma 0,55): schwarz
  sah die Brücke über der Lava aus wie ein Loch.
- `tex-vulkan-bahn` ist verworfen (zu grell, eigene Mähstreifen) — der Kurs
  nimmt den getönten Burgrasen.

Kurssymbole, Inselbilder und die Reisekarte mit fünf Inseln liegen unter
`../gemeinsam/originale/` (Symbole freigestellt mit `werkzeug/frei.py`).
