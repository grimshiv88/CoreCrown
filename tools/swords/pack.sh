#!/bin/sh
# Pack a sword .glb from build.py for the game and the website, in two builds:
#   <id>.glb       1024 textures, every triangle (the website's viewer, Far view, Finest detail)
#   <id>-lean.glb  512 textures, triangles simplified to about half (phones, Balanced, Battery saver)
# Both: meshopt-compressed geometry and WebP pictures, plus the .b64.txt copy the preview needs.
#   tools/swords/pack.sh work/iron_sword.glb public/models/items/iron_sword
# Needs @gltf-transform/cli 4 (GLTF_TRANSFORM=path/to/node_modules/.bin/gltf-transform).
set -e
IN="$1"; OUT="$2"; GT="${GLTF_TRANSFORM:-gltf-transform}"
TMP="$(mktemp -d)"
"$GT" dedup "$IN" "$TMP/a.glb" >/dev/null
"$GT" prune "$TMP/a.glb" "$TMP/b.glb" >/dev/null
"$GT" resize "$TMP/b.glb" "$TMP/f1.glb" --width 1024 --height 1024 >/dev/null
"$GT" webp "$TMP/f1.glb" "$TMP/f2.glb" --quality 88 >/dev/null
"$GT" meshopt "$TMP/f2.glb" "$OUT.glb" --level medium >/dev/null
"$GT" weld "$TMP/b.glb" "$TMP/l0.glb" >/dev/null
"$GT" simplify "$TMP/l0.glb" "$TMP/l1.glb" --ratio 0.5 --error 0.0004 >/dev/null
"$GT" resize "$TMP/l1.glb" "$TMP/l2.glb" --width 512 --height 512 >/dev/null
"$GT" webp "$TMP/l2.glb" "$TMP/l3.glb" --quality 85 >/dev/null
"$GT" meshopt "$TMP/l3.glb" "$OUT-lean.glb" --level medium >/dev/null
base64 -w0 "$OUT.glb" > "$OUT.glb.b64.txt"
base64 -w0 "$OUT-lean.glb" > "$OUT-lean.glb.b64.txt"
ls -l "$OUT".glb "$OUT"-lean.glb
rm -rf "$TMP"
