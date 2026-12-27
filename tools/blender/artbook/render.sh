#!/bin/sh
# Jeden render naraz, na rdzeniach oszczednych i z najnizszym priorytetem, zeby komputer zostal wolny do pracy.
# Uzycie: render.sh KATALOG "A B C" "gra pojazdy" [opcje artbook.py]
cd "$(dirname "$0")" || exit 1
out=$1; style=$2; plansze=$3; shift 3
for p in $plansze; do for s in $style; do
  taskpolicy -b nice -n 19 blender -b --factory-startup -t 2 -P artbook.py -- --styl "$s" --plansza "$p" --out "$out" "$@" 2>&1 | grep -E "GOTOWE|Error|error|line [0-9]+|Traceback"
  sleep 2
done; done
