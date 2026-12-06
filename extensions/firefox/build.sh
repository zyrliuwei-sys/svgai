#!/usr/bin/env bash
# Package the VectorMint Firefox extension into an installable .xpi and a .zip.
# Requires `zip`. Run from the extension directory (extensions/firefox).
set -euo pipefail

cd "$(dirname "$0")"

version="$(node -p "require('./manifest.json').version" 2>/dev/null || sed -n 's/.*"version": *"\([0-9.]*\)".*/\1/p' manifest.json | head -1)"
name="vectormint-firefox-${version}"

out="../dist"
mkdir -p "$out"

# Files to ship (manifest.json must be at the archive root).
files=(
  manifest.json
  protocol.js
  background.js
  handoff.js
  panel.html
  panel.js
  panel.css
  assets/mark.svg
  assets/display.woff2
  assets/body.woff2
  assets/bricolage-license.txt
  assets/geist-license.txt
)

rm -f "$out/$name.zip" "$out/$name.xpi"

zip -q -X "$out/$name.zip" "${files[@]}"
cp "$out/$name.zip" "$out/$name.xpi"

# Shareable bundle: same archive but as a single zip with manifest.json at the
# root so Firefox's "Load Temporary Add-on" accepts it directly. Written next to
# the repo root so it's the obvious file to send or load.
bundle="../../vectormint-firefox-extension.zip"
rm -f "$bundle"
zip -q -X "$bundle" "${files[@]}"

echo "Built:"
echo "  $out/$name.zip"
echo "  $out/$name.xpi"
echo "  ../../vectormint-firefox-extension.zip (loadable + shareable bundle)"
