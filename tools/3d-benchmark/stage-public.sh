#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
out="../../lab-public/3d-benchmark"
npm run build -- --base ./ --outDir "$out" --emptyOutDir
for package in '@babylonjs/core' 'three' 'vite'; do
  dest="$out/licenses/$package"
  mkdir -p "$dest"
  count=0
  while IFS= read -r -d '' source; do
    cp "$source" "$dest/"
    count=$((count+1))
  done < <(find "node_modules/$package" -maxdepth 1 -type f \( -iname 'license*' -o -iname 'notice*' -o -iname 'copying*' \) -print0)
  test "$count" -gt 0 || { echo "Missing license for $package"; exit 1; }
done
