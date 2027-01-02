#!/bin/bash
# the seated skeleton as the game poses it -> $SAPA_TMP/sitpose.json (sit.py needs it)
cd "$(dirname "$0")/../../.."; T=${SAPA_TMP:-/tmp/claude-0/s/379605983975/scratchpad/sapa/build/}
timeout 110 node tools/shot.mjs --demo chars/sapa_demo --page "stance=sit&sitk=1&auto=0" --size 200x200 --q 0 --run 2 --eval "const h=G.sapaDemo; h.root.updateMatrixWorld(true); const o={}; for(const b of h.skeleton.bones) o[b.name]=Array.from(b.matrixWorld.elements).map(v=>+v.toFixed(6)); return JSON.stringify(o)" | grep '^=>' | cut -c4- > $T/sitpose.json; wc -c $T/sitpose.json
