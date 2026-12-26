# Swords made in Blender

Every sword is built by script in Blender (`designs.py`, one function per sword, from the parts in
`kit.py` and the materials in `materials.py`), then baked into a small game model.

| step | command |
|---|---|
| close-up pictures | `python build.py <id> shots <outdir> [samples] [width]` |
| save the .blend | `python build.py <id> blend <out.blend>` |
| game model | `python build.py <id> export work/<id>.glb 1024` then `pack.sh work/<id>.glb public/models/items/<id>` |

`pack.sh` writes `<id>.glb` (1024 pictures, every triangle) and `<id>-lean.glb` (512 pictures, about
half the triangles: phones), both meshopt + WebP, and their `.b64.txt` copies for the preview. Add the
id to `public/models/items/index.json` (the website's viewer reads it).

Setup: `python3.13 -m venv bvenv && bvenv/bin/pip install bpy numpy`, `apt-get install libegl1 libgl1`,
and `npm i @gltf-transform/cli@4` somewhere (`GLTF_TRANSFORM=.../gltf-transform`).

## The model's layout (other code depends on it)

- glTF +Y runs along the blade; the guard is at the origin, the grip runs down -Y; metres.
- Node `blade`: the blade steel only (length along +Y from y = 0, width X, thickness Z), 96 rings
  along it, the edge bevel its own row of vertices. Forged copies are reshaped from it
  (`characters/bladeshape.js`).
- Node `sword`: guard, grip, pommel. Node `glow`: Core Crystals (plain emissive material).
- One material for `blade` and `sword` (colour, ORM, normal pictures).

## Rules

No faces, skulls, figures or religious signs; elements are machine-made (Core Crystals and conduits).
