#!/usr/bin/env bash
# Laesst die Teile aus teile.txt nacheinander durch teil.sh laufen (der
# Golf-Pinguin geht durch pinguin.sh). Immer nur ein Lauf zur Zeit: TripoSG
# (4,9 GB) und TripoSR (6 GB) passen nicht gleichzeitig auf die 8-GB-Karte.
#
#   alle.sh [name...]      (ohne Namen: alle aus teile.txt, in der Reihenfolge dort)
#
# Was schon fertig ist, wird uebersprungen: Liegt die .glb da und steht in
# werk/<name>/fertig.txt dieselbe Schalterzeile wie in teile.txt, passiert
# nichts. Wer ein Teil neu will, loescht die fertig.txt (oder aendert die
# Schalter). Liegt werk/PAUSE da, wartet der Lauf vor dem naechsten Teil.
# Der Lauf braucht die Grafikkarte ganz - nicht starten, waehrend jemand spielt.
set -uo pipefail
HIER="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HIER/../../../../.." && pwd)"
ZIEL="$REPO/packages/client/public/golf/neu/modelle"
cd "$HIER"
namen=("$@")
[ ${#namen[@]} -eq 0 ] && mapfile -t namen < <(grep -v "^#" teile.txt | awk 'NF {print $1}')
fehler=()
for n in "${namen[@]}"; do
  while [ -f werk/PAUSE ]; do sleep 5; done
  schalter=$(grep "^$n\( \|$\)" teile.txt | head -1 | cut -s -d' ' -f2-)
  if [ -f "$ZIEL/$n.glb" ] && [ "$(cat "werk/$n/fertig.txt" 2>/dev/null)" = "schalter: $schalter" ]; then
    echo "$n: schon fertig"
    continue
  fi
  if [ "$n" = golf-pinguin ]; then
    # shellcheck disable=SC2086
    bash pinguin.sh $schalter 2>&1 | tail -12
  else
    # shellcheck disable=SC2086
    bash teil.sh "$n" $schalter 2>&1 | tail -9
  fi
  if [ -f "$ZIEL/$n.glb" ] && [ -f "vorschau/$n.png" ]; then
    echo "schalter: $schalter" > "werk/$n/fertig.txt"
  else
    fehler+=("$n")
  fi
done
echo "alle fertig; ohne Ergebnis: ${fehler[*]:-keins}"
node pruefen.mjs "$ZIEL"
