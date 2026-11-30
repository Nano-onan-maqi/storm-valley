// The company building: the real 6# STORMBASE, exported from the walkable scene (tools/export-stormbase.mjs)
// at LAY.studio.s times life size (SCALE.human in config.js: we are a small drone, the building is built for people). Same structure as the original — three floors, the timber stair, the 2F atrium under the
// roof monitor, the mezzanine ring and slides, the lift core — rendered flat-shaded in the toon palette.
// Plan coordinates as in the scene: u = metres from the south gable (0..51), v = metres from the west wall (0..20.6).
import * as THREE from 'three';
import { bytes } from '../../pack.js';
import { toon } from '../toon.js';
import { MeshCollider } from './meshcol.js';
import { LAY } from './terrain.js';

export const SB = { s: LAY.studio.s, L: 51, W: 20.6, F1: 0.06, F2: 4.2, F3: 7.5, EAVE: 9.3, RIDGE: 12.9 };
// plan (u, v, height in real metres) -> game world. The east side (v = 20.6, where the entrance is) faces the forecourt.
export function plan(u, v, y = 0, out = new THREE.Vector3()) { const st = LAY.studio; return out.set(st.x - (SB.L / 2 - u) * SB.s, LAY.plateau.y + y * SB.s, st.z + (v - SB.W / 2) * SB.s); }

// v5 (user: 游戏内没有光影效果): the lit building — the scene's full tessellation with its path-traced sky and bounce light per
// vertex (tools/export-lit.mjs), drawn with Lambert so the game's sun adds real light and real-time shadows on top.
// Both files go through ../../pack.js (one download each, counted on the loading bar, unpacked if the site build packed them).
export const BASE_URL = new URL('./stormbase.bin', import.meta.url).href, LIT_URL = new URL('./stormbase.lit.bin', import.meta.url).href;
export const loadBase = () => bytes(BASE_URL);
export async function loadLit() { try { return await bytes(LIT_URL); } catch { return null; } }
export const LIT = { gi: 1.75, amb: 0.07 };
function litMesh(buf, st, Y) {
  const dv = new DataView(buf); if (dv.getUint32(0, true) !== 0x314c4253) return null;
  const nV = dv.getUint32(4, true), nI = dv.getUint32(8, true), gS = dv.getFloat32(12, true), pad4 = (n) => (n + 3) & ~3, s = SB.s / 1000, u8 = new Uint8Array(buf);
  let o = 32; const pos = new Float32Array(nV * 3), nrm = new Float32Array(nV * 3), col = new Float32Array(nV * 3), gi = new Float32Array(nV * 3), c = new THREE.Color();
  for (let i = 0; i < nV; i++) { const x = dv.getInt16(o + i * 6, true), y = dv.getInt16(o + i * 6 + 2, true), z = dv.getInt16(o + i * 6 + 4, true); pos[i * 3] = st.x - z * s; pos[i * 3 + 1] = Y + y * s; pos[i * 3 + 2] = st.z + x * s; }
  o = pad4(o + nV * 6);
  for (let i = 0; i < nV; i++) { const x = dv.getInt8(o + i * 3), y = dv.getInt8(o + i * 3 + 1), z = dv.getInt8(o + i * 3 + 2), l = Math.hypot(x, y, z) || 1; nrm[i * 3] = -z / l; nrm[i * 3 + 1] = y / l; nrm[i * 3 + 2] = x / l; }
  o = pad4(o + nV * 3);
  for (let i = 0; i < nV; i++) { c.setRGB(u8[o + i * 3] / 255, u8[o + i * 3 + 1] / 255, u8[o + i * 3 + 2] / 255, THREE.SRGBColorSpace); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  o = pad4(o + nV * 3);
  for (let i = 0; i < nV * 3; i++) { const v = u8[o + i] / 255; gi[i] = v * v * gS; }
  o = pad4(o + nV * 3);
  const idx = new Uint32Array(buf, o, nI);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('gi', new THREE.BufferAttribute(gi, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGi = { value: LIT.gi }; sh.uniforms.uAmb = { value: LIT.amb }; LIT.uniform = sh.uniforms.uGi;
    sh.uniforms.uRoofY = { value: Y + (SB.EAVE - 0.6) * SB.s }; sh.uniforms.uSeam = { value: 0.42 * SB.s };
    sh.uniforms.uSign = { value: new THREE.Vector2(st.z + (1.0 - SB.W / 2) * SB.s, Y + (SB.EAVE + 0.9) * SB.s) };   // the roof-sign letters stand west of this line, above this height: they stay white
    sh.vertexShader = 'attribute vec3 gi;\nvarying vec3 vGiL;\nvarying vec3 vWp;\nvarying vec3 vWn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvGiL = gi;\n\tvWp = (modelMatrix * vec4(position, 1.0)).xyz;\n\tvWn = normalize(mat3(modelMatrix) * normal);');
    // v10 (user: 模型…纹理质量等还有光影; 结尾参考2 15:19): the roof is dark standing-seam zinc — a rib every 0.42 m running down the slope,
    // each with a lit and a shaded flank, and a soft sheen where the sun grazes the metal. Found by height, slope and the sheet's own grey.
    sh.fragmentShader = 'uniform float uGi, uAmb, uRoofY, uSeam;\nuniform vec2 uSign;\nvarying vec3 vGiL;\nvarying vec3 vWp;\nvarying vec3 vWn;\nfloat roofK;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
	{ float lum = dot(diffuseColor.rgb, vec3(0.333)), sat = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
	  roofK = step(uRoofY, vWp.y) * smoothstep(0.7, 0.86, abs(vWn.y)) * smoothstep(0.42, 0.6, lum) * (1.0 - smoothstep(0.05, 0.12, sat)) * (1.0 - step(vWp.z, uSign.x) * step(uSign.y, vWp.y));   // the sheet is exported near-white
	  float q = vWp.x / uSeam, f = fract(q), fw = fwidth(q), vis = 1.0 - smoothstep(0.25, 0.8, fw);
	  float rib = (smoothstep(0.0, 0.05, f) - smoothstep(0.05, 0.11, f)) * 0.55 - (smoothstep(0.11, 0.16, f) - smoothstep(0.16, 0.26, f)) * 0.42;
	  float pan = 0.94 + 0.06 * sin(floor(q) * 12.9898) ;
	  vec3 zinc = vec3(0.082, 0.094, 0.104) * pan * (1.0 + rib * vis);
	  diffuseColor.rgb = mix(diffuseColor.rgb, zinc, roofK);
	  diffuseColor.rgb *= mix(1.0, 0.6, step(vWp.z, uSign.x) * step(uSign.y - 0.75 * uSeam / 0.42, vWp.y) * smoothstep(0.7, 0.9, lum)); }`)   // the sign's letters: white paint, not a light source
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
	#if NUM_DIR_LIGHTS > 0
	{ vec3 hv = normalize(directionalLights[0].direction + geometryViewDir); float sp = pow(max(dot(geometryNormal, hv), 0.0), 38.0) * roofK;
	  reflectedLight.directDiffuse += directionalLights[0].color * sp * 0.07; }
	#endif`)
      .replace('#include <lights_fragment_begin>',
      THREE.ShaderChunk.lights_fragment_begin.replace('irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );', '') + '\n\tirradiance += vGiL * uGi + uAmb;');
  };
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'stormbaseLit'; return mesh;
}

export function buildStormbase(G, col, baseBuf, litBuf = null) {
  const bin = new Uint8Array(baseBuf), dv = new DataView(baseBuf), pad4 = (n) => (n + 3) & ~3;
  if (dv.getUint32(0, true) !== 0x32364253) throw new Error('stormbase.bin: not the SB62 format');
  const nV = dv.getUint32(4, true), nO = dv.getUint32(8, true), nG = dv.getUint32(12, true), nC = dv.getUint32(16, true), nCI = dv.getUint32(20, true);
  let o = 32; const st = LAY.studio, Y = LAY.plateau.y, s = SB.s / 1000;
  const world = (off, n) => { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = dv.getInt16(off + i * 6, true), y = dv.getInt16(off + i * 6 + 2, true), z = dv.getInt16(off + i * 6 + 4, true); a[i * 3] = st.x - z * s; a[i * 3 + 1] = Y + y * s; a[i * 3 + 2] = st.z + x * s; } return a; };
  const idx24 = (off, n) => { const a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = bin[off + i * 3] | (bin[off + i * 3 + 1] << 8) | (bin[off + i * 3 + 2] << 16); return a; };
  const pos = world(o, nV); o = pad4(o + nV * 6);
  const colr = new Float32Array(nV * 3), c = new THREE.Color();
  for (let i = 0; i < nV; i++) {
    c.setRGB(bin[o + i * 3] / 255, bin[o + i * 3 + 1] / 255, bin[o + i * 3 + 2] / 255, THREE.SRGBColorSpace);
    // the scene's palette is photographic (near-white plaster, near-black steel); pull it toward the painted look
    const l = (c.r + c.g + c.b) / 3, sat = Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
    if (sat < 0.06) { if (l > 0.6) { c.r *= 1.0; c.g *= 0.985; c.b *= 0.93; } else if (l < 0.05) { c.r = c.r * 0.6 + 0.035; c.g = c.g * 0.6 + 0.04; c.b = c.b * 0.6 + 0.07; } else { c.b *= 1.08; } } else { c.offsetHSL(0, 0.12, 0.02); }
    colr[i * 3] = c.r; colr[i * 3 + 1] = c.g; colr[i * 3 + 2] = c.b;
  }
  o = pad4(o + nV * 3);
  const idx = idx24(o, nO + nG); o = pad4(o + (nO + nG) * 3);
  const cpos = world(o, nC); o = pad4(o + nC * 6); const cidx = idx24(o, nCI);
  // round 3: the roof monitor's glazing is left out — the clerestory stands open, bay after bay between its mullions,
  // so a small drone can dart from the atrium out onto the roof and back
  const open = (P, I, n0, n1, test) => { const keep = []; const onPane = test || ((k) => { const v = (P[k * 3 + 2] - st.z) / SB.s + SB.W / 2, y = (P[k * 3 + 1] - Y) / SB.s, u = (P[k * 3] - st.x) / SB.s + SB.L / 2; return (Math.abs(v - 6.45) < 0.012 || Math.abs(v - 14.15) < 0.012) && y > 11.6 && u > 14.2 && u < 41; });
    for (let i = n0; i < n1; i += 3) if (!(onPane(I[i]) && onPane(I[i + 1]) && onPane(I[i + 2]))) keep.push(I[i], I[i + 1], I[i + 2]); return Uint32Array.from(keep); };
  const gidx = open(pos, idx, nO, nO + nG), cidx2 = open(cpos, cidx, 0, cidx.length);
  // round 4: the lift car drawn parked on the ground floor is left out too — a moving one (movers.js) takes its place
  const inCar = (k) => { const v = (pos[k * 3 + 2] - st.z) / SB.s + SB.W / 2, y = (pos[k * 3 + 1] - Y) / SB.s, u = (pos[k * 3] - st.x) / SB.s + SB.L / 2; return u > 40.27 && u < 42.33 && v > 10.97 && v < 13.03 && y > -0.05 && y < 2.65; };
  const oidx = open(pos, idx, 0, nO, inCar);
  const pa = new THREE.BufferAttribute(pos, 3), mk = (ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', pa); g.setAttribute('color', new THREE.BufferAttribute(colr, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); return g; };
  // no stored normals: the shader takes the face normal from screen-space derivatives (three's FLAT_SHADED path)
  const hm = toon({ vertexColors: true, side: THREE.DoubleSide }); hm.defines = { FLAT_SHADED: '' };
  const hall = new THREE.Mesh(mk(oidx), hm);
  hall.castShadow = true; hall.receiveShadow = false; hall.name = 'stormbase';
  const glass = new THREE.Mesh(mk(gidx), new THREE.MeshBasicMaterial({ color: 0x9bdcff, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }));
  glass.renderOrder = 2; glass.name = 'stormbaseGlass';
  // the mesh winds differently after the quarter turn used to face the forecourt; collision does not care
  // the collision mesh is the building plus its furniture, triangle for triangle; decor.js adds more furnishings
  // to the same arrays (extend), after asking this first version where the floors and tabletops are
  const build = (extraPos, extraIdx) => {
    let P = cpos, I = cidx2;
    if (extraPos && extraPos.length) { P = new Float32Array(cpos.length + extraPos.length); P.set(cpos); P.set(extraPos, cpos.length); I = new Uint32Array(cidx2.length + extraIdx.length); I.set(cidx2); const off = cpos.length / 3; for (let i = 0; i < extraIdx.length; i++) I[cidx2.length + i] = extraIdx[i] + off; }
    const m = new MeshCollider(P, I, 2.2, cpos.length / 3); col.mesh = m; return m;
  };
  const mesh = build();
  const lit = litBuf ? litMesh(litBuf, st, Y) : null;
  if (lit) { hall.visible = false; hall.castShadow = false; }
  return { meshes: lit ? [hall, lit, glass] : [hall, glass], mesh, extend: build, tris: (nO + nG) / 3, colTris: nCI / 3, opened: (nG - gidx.length) / 3 + (cidx.length - cidx2.length) / 3, lit };
}
