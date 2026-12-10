#!/usr/bin/env bash
# Comprueba el resumen TAP de `node --test` (leído de stdin o de un fichero):
# falla si se ejecutaron menos de MINIMO pruebas o si hay pruebas omitidas o
# pendientes. `node --test` sale con 0 aunque no encuentre ninguna prueba, así
# que sin esta comprobación un glob que deja de casar dejaría la CI en verde.
set -euo pipefail

minimo="${1:?uso: minimo-pruebas.sh MINIMO [fichero.tap]}"
log="${2:-/dev/stdin}"
resumen="$(cat "$log")"

campo() {
  # Última línea «# <campo> N» del resumen; vacío si no existe.
  printf '%s\n' "$resumen" | sed -n "s/^# $1 \([0-9][0-9]*\)$/\1/p" | tail -n 1
}

pruebas="$(campo tests)"
omitidas="$(campo skipped)"
pendientes="$(campo todo)"

if [[ -z "$pruebas" ]]; then
  echo "::error::No se encuentra «# tests N» en la salida de node --test (¿reporter TAP?)." >&2
  exit 1
fi
if (( pruebas < minimo )); then
  echo "::error::Se ejecutaron $pruebas pruebas de la web; el mínimo es $minimo." >&2
  exit 1
fi
if (( ${omitidas:-0} > 0 || ${pendientes:-0} > 0 )); then
  echo "::error::Hay pruebas omitidas ($omitidas) o pendientes ($pendientes); no se admiten." >&2
  exit 1
fi
echo "Pruebas de la web: $pruebas (mínimo $minimo), sin omitidas ni pendientes."
