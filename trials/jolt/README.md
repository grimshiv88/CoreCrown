# Jolt Physics trial (not part of the live game)

This folder is outside `public/`, so neither the game server nor Vercel ever sends it to players.

- `sim.mjs`: the physics side (ground height field, crates, stones, logs, barrels, felled trees, heavy blow).
- `index.html`: test page drawing it with the game's own three.js (r160). Serve the repo root
  (`python3 -m http.server`) and open `/trials/jolt/index.html`.
- `bench.mjs`: lag bench, no drawing. `node trials/jolt/bench.mjs` (or pass cases such as `200:1,1000:s`;
  `:1` = one heap, `:s` = heaps of 50 spread out).
- Uses the game's copy of jolt-physics 1.1.2 in `public/vendor/jolt/` (single-thread WebAssembly, MIT licence).
- `felling-test.html`: the game's own felling.js + physics.js with real game trees (`?demo` = two pines and an oak, `&x=1150000` = far out like interiors).

## Results (2026-12-25, one core of a cloud server, no GPU)

Download: 2.03 MB wasm + 0.97 MB js = 3.0 MB raw, about 0.88 MB gzipped (the game's `public/` is 19 MB;
three.js alone is 0.67 MB). Starts in about 40-50 ms. Memory: about 11 MB JS heap in Chromium.

Physics time per 60 Hz step while everything is falling (the worst part), out of a 16.7 ms frame:

| Things | avg | 95% under | worst | once settled |
|---|---|---|---|---|
| 50, one heap | 0.47 ms | 0.8 ms | 4.0 ms | 0.01 ms |
| 100, spread | 0.87 ms | 1.2 ms | 4.9 ms | 0.17 ms |
| 200, one heap | 1.44 ms | 1.9 ms | 2.0 ms | 0.05 ms |
| 300, spread | 2.17 ms | 2.8 ms | 3.2 ms | 0.09 ms |
| 500, one heap | 3.67 ms | 4.7 ms | 5.7 ms | 1.85 ms (big heap keeps sliding) |
| 1000, spread | 7.42 ms | 9.5 ms | 15.9 ms | 0.47 ms |
| 40 trees felled at once | 0.33 ms | | 0.52 ms | |

Chromium gave the same figures (500 things: 3.6-3.9 ms avg, 6.3 ms worst). Drawing all of it costs
4 draw calls (one instanced mesh per kind).

## Limits found

- Jolt 1.1.2's browser build has a fixed 10 MB scratch space: around 1,400-2,000 things moving at once
  it stops with "TempAllocator: Out of memory". The game must cap active things (300 is a safe cap).
- Single precision: fine within a few km of its origin. Corecrown's world is far bigger, so a hookup
  must run a small physics bubble round the player with its own origin.
- Multi-thread builds need SharedArrayBuffer (COOP/COEP headers), which would affect voice chat and
  other outside scripts; the single-thread build is the one to use.
- A tall heap on a slope can keep sliding for a long time; the game should freeze anything still
  moving after ~8 s.
- Jolt returns BodyID and vectors in shared temporary objects: copy a BodyID
  (`new Jolt.BodyID(id.GetIndexAndSequenceNumber())`) before keeping it.

## In the game (2026-12-25)

`public/js/world/physics.js` + `felling.js`: felled trees and split wood use Jolt. Loaded at the first blow
on a tree (nothing for players who never chop), ground patches built a frame at a time while you chop.
Full-game check: a falling pine costs ~0.07 ms a frame, the fall itself ~6 ms once.
