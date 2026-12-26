# Element Art effects (Effekseer)

The rich effects in `public/fx/effects.json` are made here. The game plays them with
EffekseerForWebGL 1.80.8 (`public/vendor/effekseer/`, MIT licence), driven by
`public/js/world/efkfx.js`.

## Remaking the effects

1. Download the Effekseer 1.80.8 editor for Linux from
   https://github.com/effekseer/Effekseer/releases and unpack it.
2. On a server without a screen, install `xvfb libgtk-3-0 libopengl0 libgl1 libglx-mesa0 libegl1 libglu1-mesa libpulse0 libasound2t64`.
3. `python3 gen.py OUTDIR` writes one `.efkproj` per effect (66 of them) and copies the textures.
4. `EFK=/path/to/Effekseer/Tool/Effekseer ./export.sh OUTDIR` exports each one to `.efk`.
   The editor needs **absolute** paths; a relative path gives an empty 820-byte file.
5. `python3 pack.py OUTDIR ../../public/fx/effects.json` packs them as `{name: base64}`.

`leaf.py` draws `public/fx/tex/Leaf.png`, the only texture made here.

## Names

`impact_<El>`, `orb_<El>`, `nova_<El>`, `heal_<El>`, `buff_<El>`, `breath_<El>` for
Fire, Water, Earth, Wind, Lightning, Nature, Light, Shadow, Steel and Gold, plus
`hit_blade`, `hit_blunt`, `hit_guard`, `hit_magic`, `strike` (weather lightning) and `whirl`.

## Rules

No circles of runes, symbols, stars, faces or skulls. Shapes are flames, smoke, shards,
sparks, rings of light, leaves and wind only.

## Credits

Textures in `public/fx/tex/` (except Leaf.png) come from the Effekseer sample pack,
CC0, by Effekseer and contributors.
