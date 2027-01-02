#!/usr/bin/env bash
# Godot 4.7.2 plus matching Web and macOS templates, Node 22+, meshoptimizer
# 1.3.0 (or set MESHOPT to its index.js), Python 3.10+. No upload step.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
out=${1:?Usage: godot_export.sh /absolute/output/directory}
mkdir -p "$out/web"
out=$(cd "$out" && pwd)
copy=$(mktemp -d "${TMPDIR:-/tmp}/168-export.XXXXXXXX")
printf 'Building a separate distribution tree in %s\n' "$copy"
cd "$root"
tar -C godot --exclude=.godot --exclude=build -cf - . | tar -C "$copy" -xf -
node tools/godot_optimize.mjs "$copy/characters"
cd "$copy"
# Keep the UI and original title at full quality. Do not process the master
# project in place. Portably update the texture import metadata on this copy.
python3 - <<'PY'
from pathlib import Path
for p in Path('.').rglob('*.import'):
    if p.parts[0]=='art' or p.suffixes[-2] not in ('.webp','.jpg'):
        continue
    s=p.read_text().replace('compress/mode=0','compress/mode=1')
    s=s.replace('compress/lossy_quality=0.7\n','compress/lossy_quality=0.84\n')
    p.write_text(s.replace('process/size_limit=2048','process/size_limit=1024'))
PY
godot --headless --single-threaded-scene --import > "$out/import.log" 2>&1
godot --headless --single-threaded-scene --export-release Web "$out/web/index.html" > "$out/web.log" 2>&1
python3 "$root/tools/godot_bundle.py" "$out/web" "$out/168.html"
godot --headless --single-threaded-scene --export-release macOS "$out/168-Mac.zip" > "$out/mac.log" 2>&1
if grep -En 'ERROR:|Failed to load|failed to export' "$out"/{import,web,mac}.log; then exit 1; fi
ls -lh "$out/168.html" "$out/168-Mac.zip"
