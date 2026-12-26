// The look of things up close: a little light round the edges of shapes (rim light), light that
// glows through leaves, grass and skin (soft light), the fine grain and weathering of stone, plaster
// and wood (detail), see-through shallow water that turns to a mirror at a low angle, and the dancing
// light on the bed of shallow water (caustics).
//
// Like atmosphere.js, three's own shader code is changed here once, before anything is drawn, so
// every lit material in the world gets it without a draw call or a render pass more. The numbers live
// in LOOK, which every lit material reads by reference: setting them costs nothing, and turning one
// off (a 0) costs nothing either (the graphics settings do that per device: quality.js `look`).
//
// Which material gets what is chosen with defines (part of the material, so no material changes at
// runtime and no shader is ever rebuilt for it):
//   SOFT_LIGHT  leaves, grass, reeds, skin: light wraps round and shines through from behind
//   DETAIL      merged city stone/plaster/wood and rocks: fine bumps, grain and weathering worked out
//               from where each point is in the world (no pictures to load, survives merge.js)
//   CAUSTIC     the ground: dancing light under shallow water
//   WATER       the sea and lakes: see-through looking down, a mirror at a low angle
// Rim light is on every lit material unless it has NO_RIM.
import * as THREE from 'three';

export const LOOK = {
  origin: new THREE.Vector3(), // the camera's place, wrapped every PERIOD metres (keeps the numbers small)
  rimColor: new THREE.Color(0), // the colour of the edge light (from the sky's light: see setLook)
  sun: new THREE.Color(0),      // the sun's (or moon's) light, for the caustics
  rim: 1,      // how strong each effect is (0 = off)
  soft: 1,
  detail: 1,
  caustic: 1,
  time: 0,     // seconds, wrapped (the caustics move with it)
  water: -1e9, // the height of the water surface nearest the camera (sea or lake)
};
// The pattern of the fine detail repeats every PERIOD metres, so wrapping the camera's place by it
// never makes the pattern jump. (Its frequencies below must be whole numbers per metre... or whole
// numbers per PERIOD: each noise below repeats on a grid of PERIOD * frequency cells.)
const PERIOD = 256;
// how far (metres, each way) the wide far shadow reaches from its centre (see world.js farSun)
export const FAR_SHADOW = 420;
// Only things on this layer cast the far shadows: the merged buildings, walls and castles (merge.js).
// Trees, grass, people and small props keep to the near shadow, so the far one stays cheap to draw.
export const FAR_LAYER = 7;

for (const k of ['standard', 'physical']) THREE.ShaderLib[k].uniforms.look = { value: LOOK };

const pars = /* glsl */`
#define RL_LOOK
struct Look { vec3 origin; vec3 rimColor; vec3 sun; float rim; float soft; float detail; float caustic; float time; float water; };
uniform Look look;
// where this point is in the world (wrapped like look.origin): the view-space point turned back
// into the world's directions, plus the wrapped camera place
vec3 rlWorld() { return transpose( mat3( viewMatrix ) ) * ( - vViewPosition ) + look.origin; }
vec3 rlWorldDir( vec3 v ) { return transpose( mat3( viewMatrix ) ) * v; }
// a repeating hash on whole cells (p wrapped by the period, so the pattern tiles exactly)
float rlHash( vec3 p, float period ) {
  p = mod( p, period );
  p = fract( p * 0.3183099 + 0.1 ) * 17.0;
  return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
}
// value noise with its slope (x: 0..1, yzw: the slope per cell), smooth across cells
vec4 rlNoise( vec3 x, float period ) {
  vec3 i = floor( x ), w = fract( x );
  vec3 u = w * w * ( 3.0 - 2.0 * w ), du = 6.0 * w * ( 1.0 - w );
  float a = rlHash( i, period ), b = rlHash( i + vec3( 1, 0, 0 ), period ), c = rlHash( i + vec3( 0, 1, 0 ), period ), d = rlHash( i + vec3( 1, 1, 0 ), period );
  float e = rlHash( i + vec3( 0, 0, 1 ), period ), f = rlHash( i + vec3( 1, 0, 1 ), period ), g = rlHash( i + vec3( 0, 1, 1 ), period ), h = rlHash( i + vec3( 1, 1, 1 ), period );
  float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f, k7 = - a + b + c - d + e - f - g + h;
  return vec4( a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z,
    du * vec3( k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y ) );
}
#define RL_N( p, f ) rlNoise( ( p ) * f, ${PERIOD.toFixed(1)} * f )
`;

// fine bumps, grain and weathering (after the normal is known, before the light is worked out)
const detail = /* glsl */`
#if defined( DETAIL ) && defined( RL_LOOK )
if ( look.detail > 0.0 ) {
  float rlDist = length( vViewPosition );
  vec3 rlP = rlWorld();
  // weathering: broad patches a little darker or lighter, seen from afar too
  float rlPatch = RL_N( rlP, 0.25 ).x * 0.65 + RL_N( rlP, 1.0 ).x * 0.35;
  diffuseColor.rgb *= mix( 1.0, mix( 0.76, 1.12, rlPatch ), look.detail * ( 1.0 - smoothstep( 300.0, 600.0, rlDist ) ) );
  // the fine bumps and grain, only close by (they would only shimmer further off)
  float rlNear = look.detail * ( 1.0 - smoothstep( 22.0, 55.0, rlDist ) );
  if ( rlNear > 0.0 ) {
    vec4 rlA = RL_N( rlP, 3.0 ), rlB = RL_N( rlP, 11.0 );
    vec3 rlSlope = rlA.yzw * 3.0 * 0.6 + rlB.yzw * 11.0 * 0.22; // (per metre)
    vec3 rlS = mat3( viewMatrix ) * rlSlope;
    rlS -= dot( rlS, normal ) * normal;
    normal = normalize( normal - rlS * 0.085 * rlNear );
    float rlGrain = rlA.x * 0.6 + rlB.x * 0.4;
    diffuseColor.rgb *= 1.0 + ( rlGrain - 0.5 ) * 0.28 * rlNear;
    roughnessFactor = clamp( roughnessFactor * ( 1.0 + ( rlGrain - 0.5 ) * 0.5 * rlNear ), 0.04, 1.0 );
  }
}
#endif
`;

// after the lights: rim light, soft light and caustics, added to the light the surface gives back
const after = /* glsl */`
#ifdef RL_LOOK
{
  vec3 rlUp = rlWorldDir( normal );
  float rlDist = length( vViewPosition );
#ifndef NO_RIM
  // a thin light round the edges of shapes, from the sky behind them: strongest on the side toward
  // the sun, kept off the flat ground (it would light every far field at a low angle) and fading off
  // with distance
  float rlNV = saturate( dot( normal, geometryViewDir ) );
  float rlRim = pow( 1.0 - rlNV, 3.0 ) * ( 1.0 - smoothstep( 0.3, 0.7, rlUp.y ) ) * ( 1.0 - smoothstep( 30.0, 80.0, rlDist ) );
  #if NUM_DIR_LIGHTS > 0
  rlRim *= 0.45 + 0.55 * saturate( dot( normal, directionalLights[ 0 ].direction ) + 0.35 );
  #endif
  reflectedLight.indirectDiffuse += look.rimColor * rlRim * look.rim * mix( vec3( 1.0 ), diffuseColor.rgb, 0.45 );
#endif
#if NUM_DIR_LIGHTS > 0 && ( defined( SOFT_LIGHT ) || defined( CAUSTIC ) )
  vec3 rlL = directionalLights[ 0 ].direction;
  float rlShade = 1.0;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  rlShade = receiveShadow ? getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] ) : 1.0;
  #endif
#endif
#if NUM_DIR_LIGHTS > 0 && defined( SOFT_LIGHT )
  {
    // the light wraps a little way round the shape (where it would be lit, the plain light already is)
    float rlNL = dot( normal, rlL );
    float rlWrap = saturate( ( rlNL + 0.5 ) / 1.5 ) - saturate( rlNL );
    // and shines through thin edges when you look toward the sun, in the colour of what it goes through
    float rlBack = pow( saturate( dot( - geometryViewDir, rlL ) ), 6.0 ) * saturate( 0.6 - 0.6 * rlNL );
    // (deeper in its own colour, as light is that has passed through a leaf or skin)
    vec3 rlThrough = diffuseColor.rgb * diffuseColor.rgb * 1.6;
    reflectedLight.directDiffuse += directionalLights[ 0 ].color * RECIPROCAL_PI * look.soft * rlShade
      * ( diffuseColor.rgb * rlWrap * 0.3 + rlThrough * rlBack * 0.45 );
  }
#endif
#if NUM_DIR_LIGHTS > 0 && defined( CAUSTIC )
  {
    // under shallow water: two layers of bright lines drifting across each other, fading out with
    // depth (and gone more than 4 m down or above the water)
    vec3 rlP = rlWorld();
    float rlDepth = look.water - rlP.y; // (rlP.y is the true height: look.origin.y isn't wrapped)
    float rlOn = look.caustic * smoothstep( 0.02, 0.25, rlDepth ) * ( 1.0 - smoothstep( 1.5, 4.0, rlDepth ) ) * ( 1.0 - smoothstep( 30.0, 70.0, rlDist ) );
    if ( rlOn > 0.0 ) {
      float rlT = look.time;
      float rlC1 = 1.0 - abs( RL_N( vec3( rlP.xz * 0.9, rlT * 0.35 ), 1.0 ).x * 2.0 - 1.0 );
      float rlC2 = 1.0 - abs( RL_N( vec3( rlP.xz * 1.3 + 7.3, - rlT * 0.27 ), 1.0 ).x * 2.0 - 1.0 );
      float rlC = pow( rlC1, 7.0 ) + pow( rlC2, 7.0 ) * 0.7;
      reflectedLight.directDiffuse += look.sun * diffuseColor.rgb * rlC * rlOn * rlShade * saturate( rlUp.y ) * 1.4;
    }
  }
#endif
}
#endif
`;

// water: see-through looking down, nearly solid at a low angle (where it mirrors the sky)
const water = /* glsl */`
#if defined( WATER ) && defined( RL_LOOK )
{
  float rlF = pow( 1.0 - saturate( dot( normal, geometryViewDir ) ), 3.0 );
  diffuseColor.a = mix( 0.58, 0.97, rlF );
}
#endif
`;

// The sun's shadow: the sharp near shadow (light 0), and past its edge the wide far shadow (light 1,
// which gives no light itself), blended across the last part of the near one so no line shows
const nearFar = /* glsl */`
		#if ( UNROLLED_LOOP_INDEX == 0 ) && ( NUM_DIR_LIGHT_SHADOWS > 1 )
		if ( directLight.visible && receiveShadow ) {
			vec3 rlNear = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w;
			float rlEdge = smoothstep( 0.78, 0.96, max( abs( rlNear.x * 2.0 - 1.0 ), abs( rlNear.y * 2.0 - 1.0 ) ) );
			float rlSh = 1.0;
			if ( rlEdge < 1.0 ) rlSh = getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] );
			if ( rlEdge > 0.0 ) rlSh = mix( rlSh, getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ), rlEdge );
			directLight.color *= rlSh;
		}
		#else
		$&
		#endif`;

const C = THREE.ShaderChunk;
C.lights_physical_pars_fragment += pars;
const DIR_SHADOW = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;';
if (!C.lights_fragment_begin.includes(DIR_SHADOW)) throw new Error('realism.js: three changed its sun shadow code');
C.lights_fragment_begin = C.lights_fragment_begin.replace(DIR_SHADOW, nearFar.replace('$&', DIR_SHADOW));
C.normal_fragment_maps += detail;
C.lights_fragment_end += after;
C.opaque_fragment = water + C.opaque_fragment;

const v = new THREE.Vector3(), c = new THREE.Color();
// Call once a frame. `sky` is the sky's light colour × strength (the hemisphere light), `sun` the
// sun's or moon's colour × strength, `water` the height of the nearest water surface, `q` the
// graphics setting's look (quality.js).
export function setLook(camera, sky, sun, waterLevel, q, t) {
  camera.getWorldPosition(v);
  LOOK.origin.set(v.x - Math.floor(v.x / PERIOD) * PERIOD, v.y, v.z - Math.floor(v.z / PERIOD) * PERIOD);
  LOOK.rimColor.copy(sky).multiplyScalar(1.0).add(c.copy(sun).multiplyScalar(0.12));
  LOOK.sun.copy(sun);
  LOOK.rim = q.rim; LOOK.soft = q.soft; LOOK.detail = q.detail; LOOK.caustic = q.caustic;
  LOOK.time = t % 1000;
  LOOK.water = waterLevel;
}
