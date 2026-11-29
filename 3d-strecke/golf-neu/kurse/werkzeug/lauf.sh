#!/usr/bin/env bash
# EIN codex-Bild erzeugen (Golf neu, Kurse Piratenbucht und Eisberg).
#
#   lauf.sh <arbeitsordner> <name> <vorlage1> [vorlage2]
#
# Prompt: <arbeitsordner>/prompts/<name>.txt (kommt ueber stdin, sonst frisst
# --image ihn als Dateinamen). Ergebnis: <arbeitsordner>/roh/<name>.png, roh von
# codex. Protokoll: <arbeitsordner>/logs/<name>.log. Vorhandenes wird nicht
# ueberschrieben - fuer einen neuen Versuch vorher umbenennen (-v1).
# Laeuft bewusst NICHT parallel: Der Rechner wird nebenher gebraucht.
set -uo pipefail
ordner="$1"; n="$2"; ref1="$3"; ref2="${4:-}"
mkdir -p "$ordner/roh" "$ordner/logs"
if [ -f "$ordner/roh/$n.png" ]; then echo "vorhanden $n"; exit 0; fi
if [ ! -f "$ordner/prompts/$n.txt" ]; then echo "FEHLER $n (kein Prompt)"; exit 1; fi
bilder=(--image "$(cygpath -m "$ref1")")
[ -n "$ref2" ] && bilder+=(--image "$(cygpath -m "$ref2")")
start=$(date +%s)
codex exec --skip-git-repo-check --sandbox read-only "${bilder[@]}" - < "$ordner/prompts/$n.txt" > "$ordner/logs/$n.log" 2>&1
sitzung=$(grep -o "session id: [0-9a-f-]*" "$ordner/logs/$n.log" | head -1 | cut -d' ' -f3)
if [ -n "$sitzung" ] && ls ~/.codex/generated_images/"$sitzung"/*.png >/dev/null 2>&1; then
  cp "$(ls -t ~/.codex/generated_images/"$sitzung"/*.png | head -1)" "$ordner/roh/$n.png"
  echo "fertig $n $(( $(date +%s) - start )) s"
else
  echo "FEHLER $n (kein Bild, siehe $ordner/logs/$n.log)"
fi
