#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
cache=$(mktemp -d "${TMPDIR:-/tmp}/musicbox.XXXXXXXX")
trap 'rm -rf "$cache"' EXIT
export BLOOD_DB="$cache/store" TMPDIR="$cache/tmp" XDG_CACHE_HOME="$cache/xdg"
mkdir -p "$TMPDIR" "$XDG_CACHE_HOME"
compiler=${BLOOD:-"$HOME/.blood/toolchains/v0.0.28/blood"}
if [ ! -x "$compiler" ]; then compiler=blood; fi
"$compiler" check
"$compiler" lint
"$compiler" test
BLOOD_CPU=-mno-simd128 "$compiler" build musicbox --emit cdylib --target wasm32-unknown-unknown -o ../assets/musicbox.wasm
