#!/usr/bin/env bash
# Ein 3D-Teil fuer Golf neu vom Konzeptbild bis zur .glb (docs/ASSETS-GOLF-NEU.md,
# Abschnitt "3D-Teile"). Der Weg ist der von Tafelrunde neu
# (docs/ASSETS-TAFELRUNDE-NEU.md): Form von TripoSG, Farbe vorn aus dem
# Konzeptbild, Rest aus TripoSR - nur ohne Skelett und fuers Web verkleinert.
#
#   teil.sh <name> [--dreiecke 6000] [--max-kb 350] [--normiere breite]
#                  [--ausrichten] [--drehen <grad>] [--azimut vorn] [--seed 42]
#                  [--rueckseite triposr] [--ansicht bild.png:azimut:hoehenwinkel]...
#                  [--mass 2.0] [--nur-form] [--nur-textur]
#
# --normiere breite --mass 2.0 bringt die Breite auf 2,0 (Bahnmauer); die
# Schalter der Farbe (--azimut, --rueckseite, --ansicht) erklaert faerben.py.
#
# Erwartet konzept/<name>.png (konzept.sh). Zwischenstufen unter werk/<name>/,
# Ergebnis packages/client/public/golf/neu/modelle/<name>.glb und
# vorschau/<name>.png. Schritte, deren Ergebnis schon da ist, werden
# uebersprungen: Form neu -> werk/<name>/form.obj loeschen, nur neu faerben ->
# werk/<name>/textur/texture.png loeschen. Eine andere Dreieckszahl verkleinert
# und faerbt von selbst neu.
set -euo pipefail
name="$1"; shift
dreiecke=6000; maxkb=350; seed=42; nur_form=0; nur_textur=0
export_args=(); faerb_args=()
while [ $# -gt 0 ]; do
  case "$1" in
    --dreiecke) dreiecke="$2"; shift 2 ;;
    --max-kb) maxkb="$2"; shift 2 ;;
    --seed) seed="$2"; shift 2 ;;
    --normiere) export_args+=(--normiere "$2"); shift 2 ;;
    --drehen) export_args+=(--drehen "$2"); shift 2 ;;
    --ausrichten) export_args+=(--ausrichten); shift ;;
    --azimut) faerb_args+=(--azimut "$2"); shift 2 ;;
    --rueckseite) faerb_args+=(--rueckseite "$2"); shift 2 ;;
    --ansicht) faerb_args+=(--ansicht "$2"); shift 2 ;;
    --mass) export_args+=(--mass "$2"); shift 2 ;;
    --nur-form) nur_form=1; shift ;;
    --nur-textur) nur_textur=1; shift ;;
    *) echo "unbekannt: $1"; exit 1 ;;
  esac
done
WERK="${WERK:-/d/Claude/tools/3d-lokal}"
HIER="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HIER/../../../../.." && pwd)"
ZIEL="$REPO/packages/client/public/golf/neu/modelle"
BLENDER="$WERK/blender-4.5.17-windows-x64/blender.exe"
werk="$HIER/werk/$name"
roh="$HIER/konzept/$name.png"
konzept="$werk/konzept.png"
mkdir -p "$werk" "$ZIEL" "$HIER/vorschau"
export HF_HOME="$WERK/hf-cache"
export WERK_WIN="$(cygpath -m "$WERK")"
m() { cygpath -m "$1"; }

log="$werk/lauf.log"
# Jeder Schritt schreibt alles ins Protokoll und zeigt nur seine Kennzeile.
# Fehlt danach das Ergebnis, bricht der Lauf mit dem Ende des Protokolls ab.
schritt() { # <ergebnisdatei> <kennung> <befehl...>
  local ergebnis="$1" kennung="$2"; shift 2
  "$@" >> "$log" 2>&1 || true
  grep "\[$kennung\]" "$log" | tail -6 || true
  [ -f "$ergebnis" ] || { echo "FEHLER bei $kennung:"; tail -15 "$log"; exit 1; }
}
t0=$(date +%s)
: > "$log"
# Die Skripte des Tafelrunde-Wegs laufen aus $WERK/werkzeug (dieselben wie
# unter packages/client/src/figuren3d/lokal, sie suchen TripoSG/TripoSR
# relativ zu ihrem eigenen Ort).
[ -f "$konzept" ] || schritt "$konzept" putzen "$WERK/venv/Scripts/python" "$HIER/putzen.py" "$(m "$roh")" "$(m "$konzept")"
[ -f "$werk/eingang.png" ] || schritt "$werk/eingang.png" vorbereiten "$WERK/venv/Scripts/python" "$WERK/werkzeug/vorbereiten.py" "$konzept" "$werk/eingang.png"
[ -f "$werk/form.obj" ] || schritt "$werk/form.obj" triposg "$WERK/venv-sg/Scripts/python" "$WERK/werkzeug/triposg_lauf.py" "$konzept" "$werk/form.obj" --seed "$seed"
t1=$(date +%s)
[ "$nur_form" = 1 ] && { echo "$name: Form $((t1 - t0)) s"; exit 0; }
if [ ! -f "$werk/form-klein.obj" ] || [ "$(cat "$werk/dreiecke.txt" 2>/dev/null)" != "$dreiecke" ]; then
  rm -f "$werk/form-klein.obj" "$werk/textur/texture.png"
  schritt "$werk/form-klein.obj" verkleinern "$WERK/venv-sg/Scripts/python" "$HIER/verkleinern.py" "$(m "$werk/form.obj")" "$(m "$werk/form-klein.obj")" "$dreiecke"
  echo "$dreiecke" > "$werk/dreiecke.txt"
fi
[ -f "$werk/textur/texture.png" ] || schritt "$werk/textur/texture.png" faerben "$WERK/venv/Scripts/python" "$HIER/faerben.py" "$konzept" "$werk/eingang.png" "$werk/form-klein.obj" "$werk/textur" "${faerb_args[@]}"
t2=$(date +%s)
[ "$nur_textur" = 1 ] && { echo "$name: Form $((t1 - t0)) s, Farbe $((t2 - t1)) s"; exit 0; }
rm -f "$ZIEL/$name.glb" "$HIER/vorschau/$name.png"
schritt "$ZIEL/$name.glb" web_export "$BLENDER" -b -P "$HIER/web_export.py" -- --eingang "$(m "$werk/textur/mesh.obj")" --ausgang "$(m "$ZIEL/$name.glb")" \
    --max-kb "$maxkb" "${export_args[@]}"
schritt "$HIER/vorschau/$name.png" vorschau "$BLENDER" -b -P "$HIER/vorschau.py" -- "$(m "$ZIEL/$name.glb")" "$(m "$HIER/vorschau/$name.png")"
t3=$(date +%s)
echo "$name: Form $((t1 - t0)) s, Farbe $((t2 - t1)) s, Export $((t3 - t2)) s"
