#!/bin/sh
# Pack a .glb from stage C for the game, in two builds:
#   <name>-full.glb  body colour and normal and the armour's colour at 2048 (the gold trim is fine work),
#                    the rest 1024 (Far view, Finest detail)
#   <name>-lean.glb  the same at 1024, the rest 512 (phones, Balanced, Battery saver)
# Both: meshopt-compressed geometry, WebP pictures, and a .b64.txt copy (the preview can only host text).
#   tools/models/pack.sh work/king.glb public/models/king-of-dragons
# Needs @gltf-transform/cli 4 (GLTF_TRANSFORM=path/to/node_modules/.bin/gltf-transform).
set -e
IN="$1"; OUT="$2"; GT="${GLTF_TRANSFORM:-gltf-transform}"
TMP="$(mktemp -d)"
"$GT" dedup "$IN" "$TMP/a.glb"
"$GT" prune "$TMP/a.glb" "$TMP/b.glb"
build() { # name, size for the body's colour and normal and the armour's colour, size for the rest, size for glow (thin blade cracks need 1024)
  "$GT" resize "$TMP/b.glb" "$TMP/r1.glb" --width "$3" --height "$3" --pattern '{gear_normal,gear_orm,wings_*}'
  "$GT" resize "$TMP/r1.glb" "$TMP/r2.glb" --width "$3" --height "$3" --pattern 'body_orm'
  "$GT" resize "$TMP/r2.glb" "$TMP/r3.glb" --width "$2" --height "$2" --pattern '{body_basecolor,body_normal,gear_basecolor}'
  "$GT" resize "$TMP/r3.glb" "$TMP/r4.glb" --width "$4" --height "$4" --pattern '*_emissive'
  "$GT" webp "$TMP/r4.glb" "$TMP/w.glb" --quality 85
  "$GT" meshopt "$TMP/w.glb" "$OUT-$1.glb" --level medium
  base64 -w0 "$OUT-$1.glb" > "$OUT-$1.glb.b64.txt"
}
build full 2048 1024 1024
build lean 1024 512 512
ls -l "$OUT"-*.glb*
rm -rf "$TMP"
