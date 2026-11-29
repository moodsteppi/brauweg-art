#!/usr/bin/env bash
# 3D-Teile eines neuen Kurses (piratenbucht, eisberg) erzeugen, eins nach dem
# anderen, und dabei die Grafikkarte mit anderen Sitzungen teilen.
#
#   modelle.sh <kurs> [name...]      (ohne Namen: alle aus <kurs>/teile.txt)
#
# Der Weg ist derselbe wie beim Burghof (../modelle/teil.sh): Konzeptbild ->
# TripoSG-Form -> Farbe -> Web-Export. Die Skripte von dort werden in den
# Kursordner kopiert und nur an zwei Stellen umgebogen (Wurzel des Repos,
# Zielordner), damit Konzepte, Zwischenstufen und Vorschauen je Kurs getrennt
# liegen: <kurs>/konzept, <kurs>/werk, <kurs>/vorschau.
# Ergebnis: packages/client/public/golf/neu/<kurs>/modelle/<name>.glb
#
# GRAFIKKARTE TEILEN: Vor jedem Teil wird D:/Claude/tools/3d-lokal/GPU.lock
# angelegt (Inhalt "golf") und danach geloescht. Liegt die Datei schon da,
# wartet der Lauf. Die Sperre gilt immer nur fuer EIN Teil (rund vier
# Minuten), damit sich zwei Sitzungen abwechseln. Abgesprochen am 29.11.2026
# mit der Brosiedler-Sitzung, die dieselbe Strecke benutzt.
#
# Liegt <kurs>/werk/PAUSE da, wartet der Lauf vor dem naechsten Teil.
set -uo pipefail
kurs="$1"; shift
HIER="$(cd "$(dirname "$0")" && pwd)"
VORLAGE="$HIER/../modelle"
ORT="$HIER/$kurs"
SPERRE="/d/Claude/tools/3d-lokal/GPU.lock"
[ -d "$ORT/konzept" ] || { echo "kein Ordner $ORT/konzept"; exit 1; }
mkdir -p "$ORT/werk" "$ORT/vorschau"

# Skripte aus der Burghof-Strecke holen und umbiegen.
for f in teil.sh putzen.py faerben.py verkleinern.py web_export.py vorschau.py pruefen.mjs ton.py; do
  [ -f "$VORLAGE/$f" ] && cp "$VORLAGE/$f" "$ORT/$f"
done
# teil.sh liegt jetzt eine Ebene tiefer und schreibt in den Kursordner.
sed -i 's|REPO="$(cd "$HIER/../../../../.." \&\& pwd)"|REPO="$(cd "$HIER/../../../../../.." \&\& pwd)"|' "$ORT/teil.sh"
sed -i "s|ZIEL=\"\$REPO/packages/client/public/golf/neu/modelle\"|ZIEL=\"\$REPO/packages/client/public/golf/neu/$kurs/modelle\"|" "$ORT/teil.sh"
grep -q "public/golf/neu/$kurs/modelle" "$ORT/teil.sh" || { echo "teil.sh liess sich nicht umbiegen"; exit 1; }
REPO="$(cd "$HIER/../../../../.." && pwd)"
ZIEL="$REPO/packages/client/public/golf/neu/$kurs/modelle"

sperren() {
  # noclobber: Anlegen scheitert, wenn die Datei schon da ist - so kann nur einer gewinnen.
  until ( set -o noclobber; echo "golf" > "$SPERRE" ) 2>/dev/null; do sleep 5; done
}
freigeben() { [ "$(cat "$SPERRE" 2>/dev/null)" = "golf" ] && rm -f "$SPERRE"; }
trap freigeben EXIT INT TERM

cd "$ORT"
namen=("$@")
[ ${#namen[@]} -eq 0 ] && mapfile -t namen < <(grep -v "^#" teile.txt | awk 'NF {print $1}')
fehler=()
for n in "${namen[@]}"; do
  while [ -f werk/PAUSE ]; do sleep 5; done
  [ -f "konzept/$n.png" ] || { echo "$n: kein Konzeptbild"; fehler+=("$n"); continue; }
  schalter=$(grep "^$n\( \|$\)" teile.txt 2>/dev/null | head -1 | cut -s -d' ' -f2-)
  if [ -f "$ZIEL/$n.glb" ] && [ "$(cat "werk/$n/fertig.txt" 2>/dev/null)" = "schalter: $schalter" ]; then
    echo "$n: schon fertig"
    continue
  fi
  sperren
  # shellcheck disable=SC2086
  nice -n 19 bash teil.sh "$n" $schalter 2>&1 | tail -9
  freigeben
  if [ -f "$ZIEL/$n.glb" ] && [ -f "vorschau/$n.png" ]; then
    echo "schalter: $schalter" > "werk/$n/fertig.txt"
  else
    fehler+=("$n")
  fi
done
echo "$kurs fertig; ohne Ergebnis: ${fehler[*]:-keins}"
node pruefen.mjs "$ZIEL"
