#!/usr/bin/env bash
# Der Golf-Pinguin als geriggtes Modell mit den Bewegungen der Tafelrunde
# (docs/ASSETS-TAFELRUNDE-NEU.md, Abschnitt 1: eigenes Pinguin-Skelett mit
# zehn Knochen, riggen.py). Form und Farbe laufen ueber teil.sh, danach:
#
#   Gelenkpunkte   punkte_auto.py am Konzeptbild  -> werk/golf-pinguin/punkte.json
#                  (liegt die Datei schon da, bleibt sie - von Hand nachbessern
#                  und pinguin.sh noch einmal laufen lassen)
#   Skelett        riggen.py, unveraendert        -> werk/golf-pinguin/roh.glb
#   Textur klein   glb_textur.py                  -> public/golf/neu/modelle/golf-pinguin.glb
#
#   pinguin.sh [dreiecke]
set -euo pipefail
name=golf-pinguin
dreiecke="${1:-10000}"
WERK="${WERK:-/d/Claude/tools/3d-lokal}"
HIER="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HIER/../../../../.." && pwd)"
ZIEL="$REPO/packages/client/public/golf/neu/modelle"
BLENDER="$WERK/blender-4.5.17-windows-x64/blender.exe"
werk="$HIER/werk/$name"
m() { cygpath -m "$1"; }

# Figur: nur um die Bildansicht suchen, und hinten KEIN gespiegeltes Gesicht.
# Rueckansicht eigens gemalt (konzept/golf-pinguin-hinten.png): Beim Zielen sieht man den Golfer
# von hinten, und aus TripoSR allein kam der Ruecken blassgrau.
bash "$HIER/teil.sh" "$name" --dreiecke "$dreiecke" --azimut vorn --rueckseite triposr --ansicht konzept/golf-pinguin-hinten.png:180:0 --ansicht konzept/golf-pinguin-links.png:90:0 --ansicht konzept/golf-pinguin-rechts.png:-90:0 --nur-textur
log="$werk/rig.log"; : > "$log"
[ -f "$werk/punkte.json" ] || "$WERK/venv/Scripts/python" "$WERK/werkzeug/punkte_auto.py" "$(m "$werk/konzept.png")" "$(m "$werk/punkte.json")"
mkdir -p "$werk/rig"
rm -f "$werk/roh.glb"
# TripoSG/faerben liefern Z oben, Gesicht nach +X; das Skelett erwartet das
# Gesicht bei -Y (wie figur-sg.sh).
"$BLENDER" -b -P "$WERK/werkzeug/riggen.py" -- \
    --eingang "$(m "$werk/textur/mesh.obj")" --ausgang "$(m "$werk/roh.glb")" \
    --punkte "$(m "$werk/punkte.json")" --vorschau "$(m "$werk/rig")" --drehen-z -90 >> "$log" 2>&1 || true
grep "\[riggen\]" "$log" || true
[ -f "$werk/roh.glb" ] || { echo "FEHLER beim Riggen:"; tail -20 "$log"; exit 1; }
"$WERK/venv/Scripts/python" "$HIER/glb_textur.py" "$(m "$werk/roh.glb")" "$(m "$ZIEL/$name.glb")" --kante 1024 --max-kb 900
"$BLENDER" -b -P "$HIER/vorschau.py" -- "$(m "$ZIEL/$name.glb")" "$(m "$HIER/vorschau/$name.png")" 2>&1 | grep "\[vorschau\]"
