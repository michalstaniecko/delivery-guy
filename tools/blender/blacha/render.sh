#!/bin/sh
# Renderuje grafiki gry po jednej, z niskim priorytetem, zeby komputer zostal wolny do pracy.
# Uzycie: render.sh swiat | podloze | modele van pickup ... | karty van ... [-- opcje z baza.py]
cd "$(dirname "$0")" || exit 1
skrypt=$1; shift
oszczednie=""; command -v taskpolicy >/dev/null && oszczednie="taskpolicy -b"
exec $oszczednie nice -n 19 "${BLENDER:-blender}" -b --factory-startup -t 2 -P "$skrypt.py" -- "$@"
