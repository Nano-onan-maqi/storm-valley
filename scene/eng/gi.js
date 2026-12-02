// Baked global illumination plumbing — after github.com/Leonxlnx/room-at-dawn (MIT, see LICENSE.room-at-dawn), reworked:
//   · up to three light LAYERS per vertex (gi, gi1, gi2 = irradiance / PI), each scaled live by a colour (GI.k[i]), so a
//     screen can flicker, house lights can come up and a lamp can die without re-baking;
//   · gd = mean direction of layer 0's light (lets normal maps shade);
//   · real three.js lights still work on top (the "key" lights with shadow maps): the bake then only holds their bounce.
import * as THREE from 'three';

export const GI = {
  uniforms: {
    giBoxMin: { value: new THREE.Vector3(-1, -1, -1) }, giBoxMax: { value: new THREE.Vector3(1, 1, 1) }, giProbePos: { value: new THREE.Vector3() },
    giK0: { value: new THREE.Color(1, 1, 1) }, giK1: { value: new THREE.Color(1, 1, 1) }, giK2: { value: new THREE.Color(1, 1, 1) },
    giNK: { value: 1.4 }, giSpecOcc: { value: 0.012 }, giFallback: { value: new THREE.Color(0, 0, 0) }, uTime: { value: 0 }, uFrameN: { value: 0 },
  },
  k: null,
};
GI.k = [GI.uniforms.giK0.value, GI.uniforms.giK1.value, GI.uniforms.giK2.value];

{
  const C = THREE.ShaderChunk;
  C.lights_fragment_maps = C.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );',
    '#ifndef USE_GI\n\t\t\tiblIrradiance += getIBLIrradiance( geometryNormal );\n\t\t\t#endif');
  const before = C.envmap_physical_pars_fragment;
  C.envmap_physical_pars_fragment = before
    .replace('vec3 getIBLRadiance(', `#ifdef GI_BOXPROJ
	uniform vec3 giBoxMin; uniform vec3 giBoxMax; uniform vec3 giProbePos;
	vec3 giBoxProject( vec3 v ) {
		vec3 r1 = ( giBoxMax - vGiW ) / v; vec3 r2 = ( giBoxMin - vGiW ) / v; vec3 rm = max( r1, r2 );
		float d = min( min( rm.x, rm.y ), rm.z );
		return normalize( vGiW + v * d - giProbePos );
	}
	#endif
	vec3 getIBLRadiance(`)
    .replace(/(vec3 getIBLRadiance\([\s\S]*?reflectVec = transformDirectionByInverseViewMatrix\( reflectVec, viewMatrix \);)/,
      '$1\n\t\t\t#ifdef GI_BOXPROJ\n\t\t\treflectVec = giBoxProject( reflectVec );\n\t\t\t#endif');
  if (!C.envmap_physical_pars_fragment.includes('reflectVec = giBoxProject')) console.warn('[gi] envmap chunk patch did not apply');
  // Basic shadow maps, softened: 4 rotated taps. The real penumbra comes from moving the light inside its own size on
  // every sub-frame (see Stage.jitterLights); these taps only hide the steps between sub-frames.
  const sb = C.shadowmap_pars_fragment;
  C.shadowmap_pars_fragment = sb.replace(/float depth = texture2D\( shadowMap, shadowCoord\.xy \)\.r;\s*#ifdef USE_REVERSED_DEPTH_BUFFER\s*shadow = step\( depth, shadowCoord\.z \);\s*#else\s*shadow = step\( shadowCoord\.z, depth \);\s*#endif/,
    `float gRot = fract( 52.9829189 * fract( dot( gl_FragCoord.xy + giFrameN * vec2( 5.588, 3.17 ), vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853;
				vec2 gTx = shadowRadius / shadowMapSize; shadow = 0.0;
				for ( int gi_ = 0; gi_ < 4; gi_ ++ ) {
					float ga_ = gRot + float( gi_ ) * 1.5707963; float gr_ = sqrt( ( float( gi_ ) + 0.5 ) / 4.0 );
					float depth = texture2D( shadowMap, shadowCoord.xy + vec2( cos( ga_ ), sin( ga_ ) ) * gr_ * gTx ).r;
					shadow += step( shadowCoord.z, depth );
				}
				shadow *= 0.25;`).replace('#if NUM_SPOT_LIGHT_COORDS > 0', 'uniform float giFrameN;\n#if NUM_SPOT_LIGHT_COORDS > 0');
  if (C.shadowmap_pars_fragment === sb || !C.shadowmap_pars_fragment.includes('gRot')) console.warn('[gi] shadow chunk patch did not apply');
}

const VERT_DECL = `
#ifdef USE_GI
attribute vec3 gi; attribute vec3 gi1; attribute vec3 gi2; attribute vec3 gd;
varying vec3 vGi; varying vec3 vGi1; varying vec3 vGi2; varying vec3 vGd; varying vec3 vGiW;
#endif
`;
const VERT_MAIN = `
#ifdef USE_GI
{
	vec4 gw = vec4( transformed, 1.0 );
	#ifdef USE_INSTANCING
	gw = instanceMatrix * gw;
	#endif
	gw = modelMatrix * gw; vGiW = gw.xyz; vGi = gi; vGi1 = gi1; vGi2 = gi2; vGd = ( viewMatrix * vec4( gd, 0.0 ) ).xyz;
}
#endif
`;
const FRAG_DECL = `
#ifdef USE_GI
varying vec3 vGi; varying vec3 vGi1; varying vec3 vGi2; varying vec3 vGd; varying vec3 vGiW;
uniform vec3 giK0; uniform vec3 giK1; uniform vec3 giK2; uniform float giNK; uniform float giSpecOcc; uniform vec3 giFallback; uniform float giGain; uniform float giSSR;
#endif
`;
const FRAG_LIGHT = `
#include <lights_fragment_maps>
#ifdef USE_GI
{
	vec3 gF = vGi * giK0 + vGi1 * giK1 + vGi2 * giK2;
	if ( dot( vGd, vGd ) > 1e-6 ) {
		float ga = dot( normal, vGd ); float gb = dot( nonPerturbedNormal, vGd );
		gF *= clamp( ( 1.0 + giNK * ga ) / max( 0.3, 1.0 + giNK * gb ), 0.0, 2.5 );
	}
	gF = gF * giGain + giFallback;
	irradiance += gF * PI;
	#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	radiance *= smoothstep( 0.0, giSpecOcc, dot( gF, vec3( 0.3333 ) ) );
	#endif
}
#endif
`;

// Opaque surfaces hand the post pass their reflection strength and roughness in the colour target's alpha (opaque draws
// are not blended, so alpha is free): a = 2 + level (0..7) + roughness (0..0.99). Anything else (sky, emitters, real-light
// materials, glass) leaves alpha <= 1, which reads as "no reflection".
const FRAG_SSR = `
#ifdef USE_GI
if ( giSSR > 0.0 && gl_FragColor.a > 0.999 ) gl_FragColor.a = 2.0 + floor( clamp( giSSR, 0.0, 1.0 ) * 7.0 + 0.5 ) + min( material.roughness, 0.99 );
#endif
`;

/** Patch a Standard/Physical material to read baked light. opts.box: box-projected reflections (off by default);
 *  opts.onCompile(shader) + opts.key: extra shader edits; opts.gain: per-material scale of the baked light. */
export function giPatch(mat, opts = {}) {
  mat.defines = mat.defines || {};
  mat.defines.USE_GI = '';
  if (opts.box) mat.defines.GI_BOXPROJ = '';
  const giGain = { value: opts.gain ?? 1 }; mat.userData.giGain = giGain;
  const giSSR = { value: opts.ssr ?? 0 }; mat.userData.giSSR = giSSR;      // screen-space reflection strength (0..1), main.js reads it from alpha
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, GI.uniforms, { giGain, giSSR, giFrameN: GI.uniforms.uFrameN });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>' + VERT_DECL).replace('#include <project_vertex>', '#include <project_vertex>' + VERT_MAIN);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>' + FRAG_DECL).replace('#include <lights_fragment_maps>', FRAG_LIGHT)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + FRAG_SSR);
    if (opts.onCompile) opts.onCompile(shader);
  };
  mat.customProgramCacheKey = () => 'gi|' + (opts.box ? 'b' : '') + (opts.key || '');
  return mat;
}
/** A material that is lit only by real lights (moving things): still needs giFrameN for the shadow taps. */
export function dynPatch(mat, opts = {}) {
  mat.onBeforeCompile = (shader) => { shader.uniforms.giFrameN = GI.uniforms.uFrameN; if (opts.onCompile) opts.onCompile(shader); };
  mat.customProgramCacheKey = () => 'dyn|' + (opts.key || '');
  return mat;
}

/** Meshes that carry baked light, in a stable order. */
export function giMeshes(root) {
  const out = [], seen = new Map();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || o.userData.gi === false) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m || !m.defines || m.defines.USE_GI === undefined) return;
    let path = o.name || 'mesh';
    for (let p = o.parent; p && p !== root; p = p.parent) path = (p.name || 'g') + '/' + path;
    const n = seen.get(path) || 0; seen.set(path, n + 1);
    const inst = !!(o.isInstancedMesh);
    out.push({ mesh: o, key: path + '#' + n, inst, count: inst ? o.count : o.geometry.attributes.position.count });
  });
  return out;
}
const NAMES = ['gi', 'gi1', 'gi2', 'gd'];
export function setGiAttr(entry, name, arr) {
  const g = entry.mesh.geometry;
  g.setAttribute(name, entry.inst ? new THREE.InstancedBufferAttribute(arr, 3) : new THREE.BufferAttribute(arr, 3));
}
export function packBake(list, meta = {}) {
  const man = { version: 2, meta, meshes: [] };
  let total = 0;
  for (const e of list) { man.meshes.push({ key: e.key, count: e.count, off: total }); total += e.count * 12; }
  const json = new TextEncoder().encode(JSON.stringify(man));
  const pad = (4 - ((8 + json.length) % 4)) % 4;
  const buf = new ArrayBuffer(8 + json.length + pad + total * 2);
  const dv = new DataView(buf); dv.setUint32(0, 0x47494232, true); dv.setUint32(4, json.length, true);
  new Uint8Array(buf, 8, json.length).set(json);
  const data = new Uint16Array(buf, 8 + json.length + pad, total);
  let o = 0;
  for (const e of list) for (const name of NAMES) {
    const a = e.mesh.geometry.attributes[name].array;
    for (let i = 0; i < a.length; i++) data[o++] = THREE.DataUtils.toHalfFloat(Math.max(-60000, Math.min(60000, a[i])));
  }
  return buf;
}
export function applyBake(root, buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x47494232) return { ok: false, reason: 'bad magic' };
  const jl = dv.getUint32(4, true);
  const man = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, jl)));
  const pad = (4 - ((8 + jl) % 4)) % 4;
  const data = new Uint16Array(buf, 8 + jl + pad);
  const byKey = new Map(man.meshes.map((m) => [m.key, m]));
  let applied = 0, stale = 0;
  for (const e of giMeshes(root)) {
    const m = byKey.get(e.key);
    if (!m || m.count !== e.count) { stale++; zeroGi(e); continue; }
    let o = m.off;
    for (const name of NAMES) {
      const arr = new Float32Array(e.count * 3);
      for (let i = 0; i < arr.length; i++) arr[i] = THREE.DataUtils.fromHalfFloat(data[o++]);
      setGiAttr(e, name, arr);
    }
    applied++;
  }
  return { ok: true, applied, stale, meta: man.meta };
}
function zeroGi(e) { for (const name of NAMES) { const arr = new Float32Array(e.count * 3); if (name === 'gi') arr.fill(0.05); setGiAttr(e, name, arr); } }
export function placeholderGi(root) { for (const e of giMeshes(root)) zeroGi(e); }

/** Capture the lit set into a PMREM environment for specular reflections (optionally box-projected). */
export function captureEnv(renderer, scene, pos, boxMin, boxMax, size = 256) {
  const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cam = new THREE.CubeCamera(0.03, 300, rt);
  cam.position.copy(pos);
  const prev = scene.environment; scene.environment = null;
  cam.update(renderer, scene);
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromCubemap(rt.texture).texture;
  pm.dispose(); rt.dispose();
  if (prev) prev.dispose?.();
  scene.environment = env;
  GI.uniforms.giProbePos.value.copy(pos);
  if (boxMin) { GI.uniforms.giBoxMin.value.copy(boxMin); GI.uniforms.giBoxMax.value.copy(boxMax); }
  return env;
}
