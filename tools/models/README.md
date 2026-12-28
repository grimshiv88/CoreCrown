# Blender models into the game

Characters and creatures sculpted in Blender come into Corecrown as one `.glb` each in
`public/models/`: a game-weight mesh, its textures baked from the full-detail sculpt, a skeleton and
its animations. The game loads it only when such a creature is made (`public/js/characters/glbmodel.js`),
never before the world opens. The first one is the King of Dragons (Vorthax Emberhorn).

## Steps (all run headless, in the cloud container)

| stage | script | what it does |
|---|---|---|
| A | `stage_a.py <showcase.blend> <a.blend>` | keeps the character (drops the stage, lights, camera), applies modifiers, makes decimated copies joined per texture set (`body`, `gear`, `wings`), UV-unwraps them |
| B | `stage_b.py <a.blend> <texdir> <b.blend>` | bakes from the full-detail parts onto the copies: colour, roughness, metalness, glow, normal detail, and ambient shade in creases |
| C | `stage_c.py <b.blend> <texdir> <out.glb>` | game materials from the bakes, the skeleton, skin weights, the animations (`anim_<model>.py`), and the `.glb` export |
| pack | `pack.sh <out.glb> <public/models/name.glb>` | glTF-Transform: meshopt-compressed geometry, WebP textures; also writes the `.b64.txt` copy the preview needs |

Setup once: `python3.13 -m venv bvenv && bvenv/bin/pip install bpy scikit-image numpy` (Blender 5.3 as a
Python module) and `apt-get install libegl1 libgl1`. Name no script after a Python module (`inspect.py`
breaks `import bpy`). For glTF-Transform: `npm i @gltf-transform/cli@4` in a scratch folder.

## No faces

No character has a face (Mohammed, 2026-12-28): no eyes, brows, nose or mouth, one smooth surface.
`blank_face.mjs` (with `blank_face.py`) did this to the packed King of Dragons: it takes off the eyes,
teeth and open muzzle, and puts on a smooth closed one coloured from the scales it replaces. If the King is
ever baked again from the `.blend`, run it on both builds after `pack.sh`. New characters: model them blank.
The sculpted Dwarf and Dragonewt (`public/models/*.bin`) went through `tools/sculpt/blank_face.py`.

## Rules the stages keep

- Triangles per texture set are set in `stage_a.py` (`TARGET`): King of Dragons 30k body, 30k gear, 3k wings.
- Texture sizes in `stage_b.py` (`SIZE`). Glow is stored as colour / 4 with emissive strength 4.
- Skin weights: the body by Blender's heat weighting (wing bones left out); hands, fingers and claws
  follow their hand only; every loose piece of armour is rigid on one bone (armour doesn't stretch),
  except long pieces (dorsal spikes, tabard) that bend with the body under them; the sword is in the
  right hand; wing pieces blend between the wing bones by distance.
- Animations are named `Idle`, `Walk`, `Attack`. The game blends Idle/Walk by speed and sets the
  Attack's time from the blow (`mobstrike.js` k 0..1, landing at 0.45), so an Attack clip's hit
  should land about 45% of the way through.
- The model's standing height (top of the head, metres) goes in `MODELS` in `glbmodel.js`; the game
  scales it to the height that body has in the game.
- Off switch: `?off=models` keeps the old built-up bodies (the lag test can compare with `--off models`).
