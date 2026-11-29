#!/usr/bin/env bash
# Arbeitet eine Auftragsliste STRENG NACHEINANDER ab (nie zwei codex-Laeufe zugleich).
#
#   reihe.sh <liste.txt>
#
# Jede Zeile: <arbeitsordner>|<name>|<vorlage1>|<vorlage2 oder leer>
# Pfade relativ zum Ordner kurse/. Zeilen mit # und leere Zeilen werden uebersprungen.
# Anhalten zwischen zwei Bildern: die leere Datei kurse/PAUSE anlegen.
set -uo pipefail
HIER="$(cd "$(dirname "$0")" && pwd)"
KURSE="$(cd "$HIER/.." && pwd)"
cd "$KURSE"
while IFS='|' read -r ordner n ref1 ref2 || [ -n "${ordner:-}" ]; do
  case "${ordner:-}" in ''|\#*) continue;; esac
  if [ -f "$KURSE/PAUSE" ]; then echo "PAUSE gesetzt, halte vor $n an"; break; fi
  ref2="${ref2%$'\r'}"; ref1="${ref1%$'\r'}"
  bash "$HIER/lauf.sh" "$ordner" "$n" "$ref1" "$ref2" < /dev/null
done < "$1"
echo "reihe fertig: $1"
