#!/usr/bin/env bash
# Compile the 3D arcade to world/world.wasm. `build.sh check` also tests it.
set -euo pipefail
cd "$(dirname "$0")/.."
BLOOD="${BLOOD:-$HOME/.blood/toolchains/v0.0.28/blood}"
[[ -x "$BLOOD" ]] || BLOOD=$(command -v blood)
"$BLOOD" --version | grep -qF "blood 0.0.28 " || { echo "Blood 0.0.28 is required" >&2; exit 1; }
if [[ "${1:-}" == check ]]; then
  "$BLOOD" check
  "$BLOOD" lint
  # Tests run on this computer, where the linker has never heard of the flag
  # that lets WebAssembly leave the page's functions for later.
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  cp -R src "$tmp/src"
  sed 's/"--allow-undefined"//' package.blood > "$tmp/package.blood"
  (cd "$tmp" && "$BLOOD" test)
fi
"$BLOOD" build world --emit cdylib --target wasm32-unknown-unknown --release -o world.wasm
