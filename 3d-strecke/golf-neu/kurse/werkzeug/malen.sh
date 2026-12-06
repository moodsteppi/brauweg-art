#!/bin/bash
# malen.sh <name> <prompt-datei> [vorlage ...] : codex malt roh/<name>.png
cd /d/Claude/entwuerfe/golf-experten
mkdir -p roh
name=$1; prompt=$2; shift 2
args=()
for v in "$@"; do args+=(-i "$v"); done
start=$(date +%s)
codex exec --skip-git-repo-check --sandbox read-only "${args[@]}" - < "$prompt" > roh/log-$name.txt 2>&1
bild=$(find ~/.codex/generated_images -name '*.png' -newermt "@$start" -printf '%T@ %p\n' 2>/dev/null | sort -n | tail -1 | cut -d' ' -f2-)
[ -n "$bild" ] && cp "$bild" roh/$name.png && echo "$name ok" || { echo "$name FEHLT"; tail -5 roh/log-$name.txt; }
