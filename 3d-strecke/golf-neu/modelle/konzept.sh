#!/usr/bin/env bash
# Konzeptbilder fuer die 3D-Teile von Golf neu per codex, drei gleichzeitig.
#
#   konzept.sh <name>...
#
# Bildzeile: prompts/_kopf.txt + "Subject: ..." aus prompts/subjekte.txt +
# prompts/_fuss.txt. Liegt prompts/<name>.prompt.txt da, gilt die am Stueck.
# Zweite Stilvorlage ist das Fass der ersten Probe; prompts/<name>.ref.png
# ersetzt sie (Pinguin: die Vorderansicht aus dem Konzeptbogen).
# Ergebnis: konzept/<name>.png, roh von codex mit echtem Alpha. Vorhandenes
# wird nicht ueberschrieben - fuer einen neuen Versuch vorher umbenennen.
set -uo pipefail
HIER="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HIER/../../../../.." && pwd)"
REF1="$(cygpath -m "$REPO/packages/client/public/hub/pinguin.png")"
REF2="$(cygpath -m "$HIER/../fass.png")"
cd "$HIER"
mkdir -p konzept logs
eins() {
  local n="$1" start sitzung ref2="$REF2"
  [ -f "konzept/$n.png" ] && { echo "vorhanden $n"; return; }
  [ -f "prompts/$n.ref.png" ] && ref2="$(cygpath -m "$HIER/prompts/$n.ref.png")"
  start=$(date +%s)
  if [ -f "prompts/$n.prompt.txt" ]; then
    cat "prompts/$n.prompt.txt"
  else
    cat prompts/_kopf.txt
    grep "^$n|" prompts/subjekte.txt | sed "s/^$n|/Subject: /"
    cat prompts/_fuss.txt
  fi | codex exec --skip-git-repo-check --sandbox read-only --image "$REF1" --image "$ref2" - > "logs/$n.codex.log" 2>&1
  sitzung=$(grep -o "session id: [0-9a-f-]*" "logs/$n.codex.log" | head -1 | cut -d' ' -f3)
  if ls ~/.codex/generated_images/"$sitzung"/*.png >/dev/null 2>&1; then
    cp "$(ls -t ~/.codex/generated_images/"$sitzung"/*.png | head -1)" "konzept/$n.png"
    echo "fertig $n $(( $(date +%s) - start )) s"
  else
    echo "FEHLER $n (kein Bild, siehe logs/$n.codex.log)"
  fi
}
laufend=0
for n in "$@"; do
  eins "$n" &
  laufend=$((laufend + 1))
  if [ $laufend -ge 3 ]; then wait -n; laufend=$((laufend - 1)); fi
done
wait
echo "alle fertig"
