#!/usr/bin/env bash
# Compress converted GLB files (geometry with meshopt; textures already 1024px JPEG/PNG from conv.html).
# Usage: bash tools/convert/optimize.sh out/noor.glb assets/chars/noor.glb
set -euo pipefail
npx gltf-transform optimize "$1" "$2" --compress meshopt --texture-compress false --simplify false --flatten false --join false --instance false
