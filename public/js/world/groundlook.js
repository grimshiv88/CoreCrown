// The look of the ground up close: soil, rock and sand, each with its own bumps, mixed by how high
// those bumps stand, so rock shows through the grass in its cracks and sand drifts into the hollows
// instead of one colour fading softly into the next. The ideas come from Terrain3D (a land tool for
// another engine), done here in three's own ground material:
//   - height blending: where two kinds of ground meet, the higher bumps of either win (crisp edges),
//   - no tiling: the soil is looked up twice, shifted by an amount that changes slowly across the
//     land, and blended, so its 7 m repeat never shows; big soft patches of colour cross the fields,
//   - cliffs wrapped from the side: rock is laid on from three directions (x, y and z) and blended
//     by which way the slope faces, so steep faces show layered stone instead of a stretched smear.
// The pictures are made in code once (no downloads): each holds the bump's slope in red and green,
// its brightness in blue and its height in alpha. Each tile tells, per point, how much of it is
// rock or sand (the `ground` attribute, see land.js groundColor); the soil's colour is the tile's
// own vertex colour, as before.
//
// Cost: one material, no extra draw calls or passes. Battery saver (and phones on it) take the
// lighter version (one lookup per kind of ground). ?off=groundlook goes back to the old flat look.
import * as THREE from 'three';

// how many metres each picture covers, and the period all of them repeat in together (the world
// position the shader sees is taken from a corner moved in steps of PERIOD, which keeps the numbers
// small far from the middle of the world without any seam: every picture repeats a whole number of
// times in PERIOD)
const SOIL_M = 7, ROCK_M = 16, ROCK_BIG_M = 84, SAND_M = 6, PERIOD = 1344;

// ---------- pictures made in code ----------

// a smooth noise that tiles: `period` cells across the picture, values 0..1
function noise(size, period, seed) {
  const cell = new Float32Array(period * period);
  for (let i = 0; i < cell.length; i++) { const s = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; cell[i] = s - Math.floor(s); }
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * period, iy = Math.floor(fy), v = fy - iy, sv = v * v * (3 - 2 * v);
    const r0 = iy * period, r1 = ((iy + 1) % period) * period;
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * period, ix = Math.floor(fx), u = fx - ix, su = u * u * (3 - 2 * u);
      const ix1 = (ix + 1) % period;
      const a = cell[r0 + ix], b = cell[r0 + ix1], c = cell[r1 + ix], d = cell[r1 + ix1];
      out[y * size + x] = a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
    }
  }
  return out;
}
// layers of noise added together: [[period, weight], ...]
function fbm(size, layers, seed) {
  const out = new Float32Array(size * size);
  layers.forEach(([p, w], k) => { const n = noise(size, p, seed * 13 + k); for (let i = 0; i < out.length; i++) out[i] += n[i] * w; });
  return out;
}
// a gradient noise that tiles (smoother and less blocky than `noise`): `px` × `py` cells across the
// picture, values about 0..1
function gnoise(size, px, py, seed) {
  const ang = new Float32Array(px * py);
  for (let i = 0; i < ang.length; i++) { const s = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453; ang[i] = (s - Math.floor(s)) * Math.PI * 2; }
  const gx = ang.map(Math.cos), gy = ang.map(Math.sin);
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * py, iy = Math.floor(fy), v = fy - iy, sv = v * v * v * (v * (v * 6 - 15) + 10);
    const r0 = iy * px, r1 = ((iy + 1) % py) * px;
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * px, ix = Math.floor(fx), u = fx - ix, su = u * u * u * (u * (u * 6 - 15) + 10);
      const ix1 = (ix + 1) % px;
      const a = gx[r0 + ix] * u + gy[r0 + ix] * v, b = gx[r0 + ix1] * (u - 1) + gy[r0 + ix1] * v;
      const c = gx[r1 + ix] * u + gy[r1 + ix] * (v - 1), d = gx[r1 + ix1] * (u - 1) + gy[r1 + ix1] * (v - 1);
      const ab = a + (b - a) * su, cd = c + (d - c) * su;
      out[y * size + x] = 0.5 + (ab + (cd - ab) * sv) * 0.75;
    }
  }
  return out;
}
function gfbm(size, layers, seed) {
  const out = new Float32Array(size * size);
  layers.forEach(([px, py, w], k) => { const n = gnoise(size, px, py, seed * 13 + k); for (let i = 0; i < out.length; i++) out[i] += n[i] * w; });
  return out;
}
// broken cells that tile (`cx` × `cy` across the picture, a point in each): for every pixel the
// distance to the nearest point and the next nearest (in cells), which cell it is in and how far
// across from its point (ux, uy). `warp` ([wx, wy], in cells) bends the edges.
function cells(size, cx, cy, seed, warp = null) {
  const rnd = (i, k) => { const s = Math.sin(i * 91.3 + k * 47.7 + seed * 13.1) * 43758.5453; return s - Math.floor(s); };
  const ptx = new Float32Array(cx * cy), pty = new Float32Array(cx * cy);
  for (let i = 0; i < ptx.length; i++) { ptx[i] = 0.1 + rnd(i, 1) * 0.8; pty[i] = 0.1 + rnd(i, 2) * 0.8; }
  const f1 = new Float32Array(size * size), f2 = new Float32Array(size * size), id = new Int32Array(size * size);
  const ux = new Float32Array(size * size), uy = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i0 = y * size + x;
      const fx = (x / size) * cx + (warp ? warp[0][i0] : 0), fy = (y / size) * cy + (warp ? warp[1][i0] : 0);
      const ix = Math.floor(fx), iy = Math.floor(fy);
      let d1 = 9, d2 = 9, best = 0, bx = 0, by = 0;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const jx = ix + ox, jy = iy + oy, k = (((jy % cy) + cy) % cy) * cx + (((jx % cx) + cx) % cx);
          const dx = jx + ptx[k] - fx, dy = jy + pty[k] - fy, d = Math.sqrt(dx * dx + dy * dy);
          if (d < d1) { d2 = d1; d1 = d; best = k; bx = dx; by = dy; } else if (d < d2) d2 = d;
        }
      }
      f1[i0] = d1; f2[i0] = d2; id[i0] = best; ux[i0] = -bx; uy[i0] = -by;
    }
  }
  return { f1, f2, id, ux, uy, rnd };
}
// a picture from a height (0..1) and a brightness (around 1): slope in red/green, brightness in
// blue (0..2 → 0..255), height in alpha. `bump` scales the slope.
function pack(size, height, bright, bump) {
  const data = new Uint8Array(size * size * 4);
  const at = (x, y) => height[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const du = (at(x + 1, y) - at(x - 1, y)) * bump, dv = (at(x, y + 1) - at(x, y - 1)) * bump;
      data[i * 4] = Math.max(0, Math.min(255, Math.round(128 + du * 127)));
      data[i * 4 + 1] = Math.max(0, Math.min(255, Math.round(128 + dv * 127)));
      data[i * 4 + 2] = Math.max(0, Math.min(255, Math.round(bright[i] * 127.5)));
      data[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(height[i] * 255)));
    }
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
const norm = (a) => { let lo = Infinity, hi = -Infinity; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } const k = 1 / (hi - lo || 1); for (let i = 0; i < a.length; i++) a[i] = (a[i] - lo) * k; return a; };

// soil: soft lumps of earth with a few small stones and fine crumbs (the colour comes from the land:
// grass, earth, snow...)
function soilPicture(size) {
  const h = gfbm(size, [[5, 5, 0.42], [14, 14, 0.3], [40, 40, 0.18], [110, 110, 0.1]], 1);
  const st = cells(size, 22, 22, 2), crumbs = gnoise(size, 150, 150, 3);
  const b = new Float32Array(size * size);
  for (let i = 0; i < h.length; i++) {
    // a stone in about one cell in five: a low dome where the cell's point is near
    const stone = st.rnd(st.id[i], 5) < 0.2 ? Math.max(0, 1 - st.f1[i] / (0.16 + st.rnd(st.id[i], 6) * 0.14)) : 0;
    const dome = Math.sqrt(stone);
    h[i] = h[i] * 0.8 + crumbs[i] * 0.12 + dome * 0.35;
    b[i] = 0.74 + h[i] * 0.36 + (crumbs[i] - 0.5) * 0.18 + dome * 0.12;
  }
  norm(h);
  return pack(size, h, b, 5);
}
// rock: broken, chiselled faces (each cell of stone a flat face tilted its own way), split by
// cracks, in rough layers: the cells are wider than tall, and the picture's up is the world's up on
// the side views, so on a cliff the layers run level
function rockPicture(size) {
  // (the edges bent by a noise, more across than up, so the blocks are ragged and roughly level)
  const wx = gfbm(size, [[4, 4, 0.9], [11, 11, 0.5]], 16).map((v) => (v - 0.8) * 1.1);
  const wy = gfbm(size, [[4, 4, 0.9], [11, 11, 0.5]], 17).map((v) => (v - 0.8) * 0.8);
  const big = cells(size, 4, 8, 11, [wx, wy]);
  const small = cells(size, 12, 20, 12, [wx.map((v) => v * 2.4), wy.map((v) => v * 2.4)]);
  const fade = gfbm(size, [[6, 6, 0.7], [15, 15, 0.3]], 18); // (where the cracks between blocks show)
  const grit = gfbm(size, [[48, 48, 0.6], [140, 140, 0.4]], 14), lumps = gfbm(size, [[9, 9, 0.6], [22, 22, 0.4]], 19);
  const stain = gfbm(size, [[10, 2, 0.7], [24, 4, 0.3]], 15); // (long streaks down the face)
  const h = new Float32Array(size * size), b = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const r = big.rnd, k = big.id[i], k2 = small.id[i];
    // each block a face leaning its own way, the small chips on it leaning theirs
    const lean = (r(k, 7) - 0.5) * big.ux[i] + (r(k, 8) - 0.5) * big.uy[i];
    const chip = (small.rnd(k2, 7) - 0.5) * small.ux[i] + (small.rnd(k2, 8) - 0.5) * small.uy[i];
    const show = Math.min(1, Math.max(0, (fade[i] - 0.4) * 3)), show2 = Math.min(1, Math.max(0, (fade[i] - 0.62) * 3));
    const crack = Math.max(0, 1 - (big.f2[i] - big.f1[i]) * 7) ** 3 * (0.15 + 0.85 * show);
    const crack2 = Math.max(0, 1 - (small.f2[i] - small.f1[i]) * 10) ** 4 * show2;
    h[i] = 0.3 + r(k, 9) * 0.22 + lean * 0.5 + chip * 0.22 + lumps[i] * 0.22 + grit[i] * 0.14 - crack * 0.5 - crack2 * 0.18;
    b[i] = 0.88 + (r(k, 10) - 0.5) * 0.18 + (lumps[i] - 0.5) * 0.18 + (grit[i] - 0.5) * 0.2 + (stain[i] - 0.5) * 0.32 - crack * 0.42 - crack2 * 0.14;
  }
  norm(h);
  return pack(size, h, b, 6);
}
// sand: wind ripples running across at a slant, with fine grain
function sandPicture(size) {
  const warp = fbm(size, [[3, 0.7], [7, 0.3]], 21), grain = noise(size, 160, 22), soft = noise(size, 20, 23);
  const h = new Float32Array(size * size), b = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const w = (x / size) * 9 + (y / size) * 3 + (warp[i] - 0.5) * 2.2; // (whole numbers across and up: it tiles)
      const f = w - Math.floor(w);
      const ripple = f < 0.7 ? f / 0.7 : (1 - f) / 0.3; // (a long gentle side and a short steep one, as the wind makes them)
      h[i] = ripple * 0.45 + soft[i] * 0.35 + grain[i] * 0.2;
      b[i] = 0.92 + ripple * 0.1 + (grain[i] - 0.5) * 0.14 + (soft[i] - 0.5) * 0.1;
    }
  }
  norm(h);
  return pack(size, h, b, 3);
}
// slow changes across the land (repeat every PERIOD metres): red picks the soil's shift (no tiling),
// green and blue the big patches of colour
function driftPicture(size) {
  const r = noise(size, 16, 31), g = fbm(size, [[4, 0.6], [8, 0.4]], 32), bl = fbm(size, [[16, 0.6], [32, 0.4]], 33);
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = Math.round(r[i] * 255); data[i * 4 + 1] = Math.round(g[i] * 255); data[i * 4 + 2] = Math.round(bl[i] * 255); data[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// ---------- the shader ----------

const vertPars = /* glsl */`
attribute vec4 ground;
varying vec4 vGround;
varying vec3 vGW;
uniform vec3 gOrigin;
`;
const vertMain = /* glsl */`
vGround = ground;
vGW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz - gOrigin;
`;
const fragPars = /* glsl */`
varying vec4 vGround;
varying vec3 vGW;
uniform sampler2D gSoil, gRock, gSand, gDrift;
uniform vec3 gRockCol, gClayCol, gSandCol;
uniform float gSea;
`;
// after the colour (the tile's vertex colour) is known: the three kinds of ground, mixed
const fragColor = /* glsl */`
vec3 gNW = vec3( 0.0, 1.0, 0.0 );
vec3 gB = vec3( 1.0, 0.0, 0.0 );
{
  vec3 gN = normalize( transpose( mat3( viewMatrix ) ) * normalize( vNormal ) ); // (the smooth slope, in the world's directions)
  vec3 gP = vGW;
  float gDist = length( vViewPosition );
  vec4 gD = texture( gDrift, gP.xz * ${(1 / PERIOD).toFixed(9)} );
  // (the edges where kinds of ground meet wander a little: a finer look at the slow-change picture)
  float gWob = texture( gDrift, gP.xz * ${(32 / PERIOD).toFixed(9)} ).r - 0.5;
  // Rock and sand are only looked up where the tile has some, the second soil lookup only where the
  // two blend, and the small side views of the rock only where the slope faces that way: most of
  // the land is soil seen from above, and costs two or three lookups. (So the lookups sit in
  // branches, they are given their rates of change worked out beforehand: textureGrad.)
  vec3 gPx = dFdx( gP ), gPy = dFdy( gP );
  // soil, looked up with a shift that changes slowly across the land (two, blended, where it changes)
  vec2 gU = gP.xz * ${(1 / SOIL_M).toFixed(9)}, gdx = gPx.xz * ${(1 / SOIL_M).toFixed(9)}, gdy = gPy.xz * ${(1 / SOIL_M).toFixed(9)};
#ifdef GROUND_LITE
  vec4 gS = textureGrad( gSoil, gU, gdx, gdy );
#else
  float gL = gD.r * 8.0, gI = floor( gL ), gF = fract( gL );
  vec4 gS;
  // (past 400 m one is enough: the soil is a blur there)
  if ( gF < 0.1 || gDist > 400.0 ) gS = textureGrad( gSoil, gU + sin( vec2( 3.0, 7.0 ) * gI ), gdx, gdy );
  else if ( gF > 0.9 ) gS = textureGrad( gSoil, gU + sin( vec2( 3.0, 7.0 ) * ( gI + 1.0 ) ), gdx, gdy );
  else {
    vec4 gSa = textureGrad( gSoil, gU + sin( vec2( 3.0, 7.0 ) * gI ), gdx, gdy );
    vec4 gSb = textureGrad( gSoil, gU + sin( vec2( 3.0, 7.0 ) * ( gI + 1.0 ) ), gdx, gdy );
    gS = mix( gSa, gSb, smoothstep( 0.2, 0.8, gF - 0.1 * ( gSa.a - gSb.a ) ) );
  }
#endif
  // rock, laid on from the side on steep faces (x and z views, the world's up as the picture's up)
  // and from above on gentle ones
  vec3 gW = pow( abs( gN ), vec3( 4.0 ) );
  gW /= gW.x + gW.y + gW.z;
  vec4 gR = vec4( 0.5, 0.5, 0.5, 0.0 );
  vec3 gRg = vec3( 0.0 );
  if ( vGround.x > 0.004 ) {
    vec3 gR3 = gP * ${(1 / ROCK_M).toFixed(9)}, gRx = gPx * ${(1 / ROCK_M).toFixed(9)}, gRy = gPy * ${(1 / ROCK_M).toFixed(9)};
#ifdef GROUND_LITE
    if ( gW.y > max( gW.x, gW.z ) ) { gR = textureGrad( gRock, gR3.xz, gRx.xz, gRy.xz ); gRg = vec3( gR.r * 2.0 - 1.0, 0.0, gR.g * 2.0 - 1.0 ); }
    else if ( gW.x > gW.z ) { gR = textureGrad( gRock, gR3.zy, gRx.zy, gRy.zy ); gRg = vec3( 0.0, gR.g * 2.0 - 1.0, gR.r * 2.0 - 1.0 ); }
    else { gR = textureGrad( gRock, gR3.xy, gRx.xy, gRy.xy ); gRg = vec3( gR.r * 2.0 - 1.0, gR.g * 2.0 - 1.0, 0.0 ); }
#else
    vec4 gAcc = vec4( 0.0 ); float gWu = 0.0; vec4 t;
    if ( gW.x > 0.02 ) { t = textureGrad( gRock, gR3.zy, gRx.zy, gRy.zy ); gAcc += t * gW.x; gWu += gW.x; gRg += vec3( 0.0, t.g * 2.0 - 1.0, t.r * 2.0 - 1.0 ) * gW.x; }
    if ( gW.y > 0.02 ) { t = textureGrad( gRock, gR3.xz, gRx.xz, gRy.xz ); gAcc += t * gW.y; gWu += gW.y; gRg += vec3( t.r * 2.0 - 1.0, 0.0, t.g * 2.0 - 1.0 ) * gW.y; }
    if ( gW.z > 0.02 ) { t = textureGrad( gRock, gR3.xy, gRx.xy, gRy.xy ); gAcc += t * gW.z; gWu += gW.z; gRg += vec3( t.r * 2.0 - 1.0, t.g * 2.0 - 1.0, 0.0 ) * gW.z; }
    gR = gAcc / gWu; gRg /= gWu;
    // and the same rock five times bigger over it (side views only: the big shapes of a cliff, which
    // still show from far off where the small ones have blurred away)
    float gWs = gW.x + gW.z;
    if ( gWs > 0.04 ) {
      vec3 gQ = gP * ${(1 / ROCK_BIG_M).toFixed(9)}, gQx = gPx * ${(1 / ROCK_BIG_M).toFixed(9)}, gQy = gPy * ${(1 / ROCK_BIG_M).toFixed(9)};
      vec4 gRB = ( textureGrad( gRock, gQ.zy, gQx.zy, gQy.zy ) * gW.x + textureGrad( gRock, gQ.xy, gQx.xy, gQy.xy ) * gW.z ) / gWs;
      gR.ba = mix( gR.ba, vec2( gR.b * gRB.b * 2.0, gR.a * 0.55 + gRB.a * 0.45 ), gWs );
    }
#endif
  }
  vec4 gA = vec4( 0.5, 0.5, 0.5, 0.0 );
  if ( vGround.y > 0.004 ) gA = textureGrad( gSand, gP.xz * ${(1 / SAND_M).toFixed(9)}, gPx.xz * ${(1 / SAND_M).toFixed(9)}, gPy.xz * ${(1 / SAND_M).toFixed(9)} );
  // how much of each this point is (from the tile), then the higher bumps win where they meet
  float gRw = clamp( vGround.x + gWob * 0.5 * step( 0.004, vGround.x ), 0.0, 1.0 ), gAw = clamp( vGround.y + gWob * 0.4 * step( 0.004, vGround.y ), 0.0, 1.0 );
  vec3 gw = vec3( ( 1.0 - gRw ) * ( 1.0 - gAw ), gRw * ( 1.0 - gAw ), gAw );
  vec3 gh = vec3( gS.a, gR.a, gA.a ) + gw * 1.6;
  float gTop = max( gh.x, max( gh.y, gh.z ) ) - 0.22;
  gB = max( gh - gTop, 0.0 ) * step( 0.004, gw );
  gB /= max( 1e-4, gB.x + gB.y + gB.z );
  // colours: the land's own colour for the soil, with big soft patches lighter and darker, a little
  // greener or warmer, across the fields; the rock's and the sand's own colours
  vec3 gSoilC = diffuseColor.rgb * ( gS.b * 2.0 ) * mix( 0.8, 1.15, gD.g * 0.6 + gD.b * 0.4 ) * mix( vec3( 1.08, 1.0, 0.82 ), vec3( 0.9, 1.05, 1.06 ), smoothstep( 0.2, 0.8, gD.b ) );
  vec3 gRockC = mix( gRockCol, gClayCol, vGround.z ) * ( gR.b * 2.0 ) * mix( 0.82, 1.12, gD.b ) * mix( vec3( 1.04, 1.0, 0.94 ), vec3( 0.95, 0.99, 1.04 ), gD.g );
  vec3 gSandC = gSandCol * ( gA.b * 2.0 );
  // wet sand just above the sea
  gSandC *= 1.0 - 0.32 * ( 1.0 - smoothstep( 0.05, 0.7, vGW.y - gSea ) );
  // the bumps: each kind's slope (in the world's directions), kept along the ground, fading far off
  vec3 gG = vec3( gS.r * 2.0 - 1.0, 0.0, gS.g * 2.0 - 1.0 ) * gB.x + gRg * gB.y + vec3( gA.r * 2.0 - 1.0, 0.0, gA.g * 2.0 - 1.0 ) * gB.z;
  gG -= dot( gG, gN ) * gN;
  gNW = normalize( gN - gG * 0.55 * ( 1.0 - smoothstep( 120.0, 500.0, gDist ) ) );
  // on the rock, the land's own soil (grass, earth, snow) gathers on ledges that face up and in its hollows
  float gLedge = smoothstep( 0.4, 0.75, gNW.y ) * smoothstep( 0.5, 0.25, gR.a ) * ( 1.0 - vGround.z * 0.7 );
  gRockC = mix( gRockC, gSoilC * 0.9, gLedge * 0.85 );
  diffuseColor.rgb = gSoilC * gB.x + gRockC * gB.y + gSandC * gB.z;
}
`;
const fragRough = /* glsl */`
roughnessFactor = clamp( roughnessFactor - gB.y * 0.12 - gB.z * 0.05 * ( 1.0 - smoothstep( 0.05, 0.7, vGW.y - gSea ) ) * 4.0, 0.3, 1.0 );
`;
const fragNormal = /* glsl */`
normal = normalize( mat3( viewMatrix ) * gNW );
`;

// ---------- the cliff rocks ----------
// The rock pieces that stand out of the steep faces (cliffrocks.js) wear the same rock picture as
// the ground's cliffs, laid on from the side in the world's directions at the same sizes, so where a
// piece goes into the face its stone runs on into the ground's. Each piece's own colour (per
// instance) holds data, not a colour: red, how light the stone is; green, how much it is the red
// clay of the warrens and the deserts.
const rockVertPars = /* glsl */`
varying vec3 vGW;
varying vec3 vRUp;
uniform vec3 gOrigin;
`;
const rockVertMain = /* glsl */`
{
  vec4 gwp = vec4( transformed, 1.0 );
#if defined USE_INSTANCING || defined USE_INSTANCING_INDIRECT
  gwp = instanceMatrix * gwp;
  vRUp = normalize( mat3( modelMatrix ) * mat3( instanceMatrix ) * vec3( 0.0, 1.0, 0.0 ) );
#else
  vRUp = vec3( 0.0, 1.0, 0.0 );
#endif
  vGW = ( modelMatrix * gwp ).xyz - gOrigin;
}
`;
const rockFragPars = /* glsl */`
varying vec3 vGW;
varying vec3 vRUp;
uniform sampler2D gRock, gDrift;
uniform vec3 gRockCol, gClayCol;
`;
const rockFragColor = /* glsl */`
vec3 gNW;
{
  vec3 gP = vGW, gPx = dFdx( gP ), gPy = dFdy( gP );
  vec3 gN = normalize( cross( gPx, gPy ) ); // (the face's own slope: the pieces are cut flat)
  float gDist = length( vViewPosition );
  vec4 gD = texture( gDrift, gP.xz * ${(1 / PERIOD).toFixed(9)} );
  vec3 gW = pow( abs( gN ), vec3( 4.0 ) );
  gW /= gW.x + gW.y + gW.z;
  vec3 gR3 = gP * ${(1 / ROCK_M).toFixed(9)}, gRx = gPx * ${(1 / ROCK_M).toFixed(9)}, gRy = gPy * ${(1 / ROCK_M).toFixed(9)};
  vec4 gR; vec3 gRg;
#ifdef GROUND_LITE
  if ( gW.y > max( gW.x, gW.z ) ) { gR = textureGrad( gRock, gR3.xz, gRx.xz, gRy.xz ); gRg = vec3( gR.r * 2.0 - 1.0, 0.0, gR.g * 2.0 - 1.0 ); }
  else if ( gW.x > gW.z ) { gR = textureGrad( gRock, gR3.zy, gRx.zy, gRy.zy ); gRg = vec3( 0.0, gR.g * 2.0 - 1.0, gR.r * 2.0 - 1.0 ); }
  else { gR = textureGrad( gRock, gR3.xy, gRx.xy, gRy.xy ); gRg = vec3( gR.r * 2.0 - 1.0, gR.g * 2.0 - 1.0, 0.0 ); }
#else
  vec4 gAcc = vec4( 0.0 ); float gWu = 0.0; vec4 t; gRg = vec3( 0.0 );
  if ( gW.x > 0.02 ) { t = textureGrad( gRock, gR3.zy, gRx.zy, gRy.zy ); gAcc += t * gW.x; gWu += gW.x; gRg += vec3( 0.0, t.g * 2.0 - 1.0, t.r * 2.0 - 1.0 ) * gW.x; }
  if ( gW.y > 0.02 ) { t = textureGrad( gRock, gR3.xz, gRx.xz, gRy.xz ); gAcc += t * gW.y; gWu += gW.y; gRg += vec3( t.r * 2.0 - 1.0, 0.0, t.g * 2.0 - 1.0 ) * gW.y; }
  if ( gW.z > 0.02 ) { t = textureGrad( gRock, gR3.xy, gRx.xy, gRy.xy ); gAcc += t * gW.z; gWu += gW.z; gRg += vec3( t.r * 2.0 - 1.0, t.g * 2.0 - 1.0, 0.0 ) * gW.z; }
  gR = gAcc / gWu; gRg /= gWu;
  float gWs = gW.x + gW.z;
  if ( gWs > 0.04 ) {
    vec3 gQ = gP * ${(1 / ROCK_BIG_M).toFixed(9)}, gQx = gPx * ${(1 / ROCK_BIG_M).toFixed(9)}, gQy = gPy * ${(1 / ROCK_BIG_M).toFixed(9)};
    vec4 gRB = ( textureGrad( gRock, gQ.zy, gQx.zy, gQy.zy ) * gW.x + textureGrad( gRock, gQ.xy, gQx.xy, gQy.xy ) * gW.z ) / gWs;
    gR.b = mix( gR.b, gR.b * gRB.b * 2.0, gWs );
  }
#endif
  // (the instance's colour: red how light, green how much clay)
  vec3 gIn = diffuseColor.rgb;
  vec3 gC = mix( gRockCol, gClayCol, gIn.g ) * ( gR.b * 2.0 ) * gIn.r * mix( 0.82, 1.12, gD.b ) * mix( vec3( 1.04, 1.0, 0.94 ), vec3( 0.95, 0.99, 1.04 ), gD.g );
  // tops that face the sky catch a little dust and weather paler; undersides sit in shade
  gC *= mix( 0.8, 1.06, smoothstep( -0.6, 0.8, gN.y ) );
  diffuseColor.rgb = gC;
  vec3 gG = gRg - dot( gRg, gN ) * gN;
  gNW = normalize( gN - gG * 0.6 * ( 1.0 - smoothstep( 80.0, 300.0, gDist ) ) );
  // lit as if each face leaned a good way towards the piece's own up (out of the cliff, to the sky):
  // the faces still read one from another, but those turned down or away from the sun don't go
  // black as raw stone would under this game's soft sky light (the painted look of the reference games)
  gNW = normalize( gNW + vRUp * 0.9 );
}
`;
const rockFragNormal = /* glsl */`
normal = normalize( mat3( viewMatrix ) * gNW );
`;
function dressRock(rmat, uniforms, groundMat) {
  rmat.onBeforeCompile = (sh) => {
    for (const k of ['gRock', 'gDrift', 'gOrigin', 'gRockCol', 'gClayCol']) sh.uniforms[k] = uniforms[k];
    sh.vertexShader = swap(swap(sh.vertexShader, '#include <common>', rockVertPars), '#include <begin_vertex>', rockVertMain);
    let f = swap(sh.fragmentShader, '#include <common>', rockFragPars);
    f = swap(f, '#include <color_fragment>', rockFragColor);
    f = swap(f, '#include <normal_fragment_maps>', rockFragNormal);
    sh.fragmentShader = f;
  };
  rmat.customProgramCacheKey = () => 'cliffrock';
  // (Battery saver: the lighter version, as the ground: setLite switches both)
  rmat.defines = { ...(rmat.defines || {}), ...('GROUND_LITE' in groundMat.defines ? { GROUND_LITE: '' } : {}) };
}

const swap = (src, token, extra, where = 'after') => {
  if (!src.includes(token)) throw new Error(`groundlook.js: three's shader has no ${token}`);
  return src.replace(token, where === 'after' ? `${token}\n${extra}` : `${extra}\n${token}`);
};

// Give `mat` (the ground's MeshStandardMaterial, vertex colours on) the mixed ground. Returns
// { update(x, z), setLite(on) }: update with the player's place every frame (moves the corner the
// shader measures from), setLite for Battery saver.
export function groundLook(mat, colours) {
  const size = 512;
  const uniforms = {
    gSoil: { value: soilPicture(size) },
    gRock: { value: rockPicture(size) },
    gSand: { value: sandPicture(size) },
    gDrift: { value: driftPicture(256) },
    gOrigin: { value: new THREE.Vector3() },
    gRockCol: { value: colours.rock.clone() },
    gClayCol: { value: colours.clay.clone() },
    gSandCol: { value: colours.sand.clone() },
    gSea: { value: colours.sea },
  };
  mat.defines = { ...(mat.defines || {}), GROUND: '' };
  const rocks = []; // (the cliff rocks' material, dressed to match)
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = swap(swap(sh.vertexShader, '#include <common>', vertPars), '#include <begin_vertex>', vertMain);
    let f = swap(sh.fragmentShader, '#include <common>', fragPars);
    f = swap(f, '#include <color_fragment>', fragColor);
    f = swap(f, '#include <roughnessmap_fragment>', fragRough);
    f = swap(f, '#include <normal_fragment_maps>', fragNormal);
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => 'groundlook';
  return {
    // give the cliff rocks (scenery.js, cliffrocks.js) the same rock as the ground's cliffs
    dressRock(rmat) { dressRock(rmat, uniforms, mat); rocks.push(rmat); },
    update(x, z) { uniforms.gOrigin.value.set(Math.floor(x / PERIOD) * PERIOD, 0, Math.floor(z / PERIOD) * PERIOD); },
    setLite(on) {
      if (('GROUND_LITE' in mat.defines) === !!on) return;
      if (on) mat.defines.GROUND_LITE = ''; else delete mat.defines.GROUND_LITE;
      mat.needsUpdate = true;
      for (const r of rocks) { if (on) r.defines.GROUND_LITE = ''; else delete r.defines.GROUND_LITE; r.needsUpdate = true; }
    },
  };
}
