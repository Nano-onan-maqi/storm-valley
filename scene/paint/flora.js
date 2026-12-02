// Things the breeze moves: tufts of grass on the lawns (instanced, bent by a travelling gust) and the crowns of the trees
// (the leaf materials of the set get a slow sway + a quick flutter in the vertex shader, shadows included).
import * as THREE from 'three';
import { dyn } from '../eng/mat.js';
import { w2 } from '../world/parts.js';

export const WIND = { uWind: { value: 0 }, uGust: { value: 1 } };
const WIND_FN = `
  uniform float uWind, uGust;
  float gustAt(vec2 p){ return sin(p.x * 0.11 + p.y * 0.07 + uWind * 0.9) * 0.55 + sin(p.x * 0.31 - p.y * 0.23 + uWind * 1.7) * 0.3 + sin(p.y * 0.83 + p.x * 0.57 + uWind * 3.1) * 0.15; }
`;
/** Lawn outlines in orthophoto pixels (the same ones world/site.js paints) + rough verges around the main hall. */
const LAWNS = [
  [[404, 800], [432, 806], [430, 1000], [330, 992], [352, 900]], [[568, 742], [696, 768], [668, 824], [582, 796]], [[678, 916], [768, 838], [772, 920], [682, 984]],
  [[888, 738], [1030, 742], [1000, 846], [886, 806]], [[910, 608], [1038, 612], [1036, 676], [910, 672]], [[704, 1188], [850, 1164], [888, 1196], [714, 1222]],
  [[330, 1178], [450, 1186], [450, 1230], [320, 1226]], [[470, 1196], [600, 1200], [560, 1244], [470, 1236]], [[312, 792], [404, 800], [352, 900], [330, 992], [294, 986], [302, 880]],
];
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

/** Grass. `blocked(x, z)` lets the caller keep tufts out of buildings and off paths. Returns the instanced mesh. */
export function buildGrass(amb, { density = 5.5, blocked = null } = {}) {
  // a tuft: five blades fanning out of one point, each a tapered quad strip bent outwards; local height 0..1
  const pos = [], nor = [], hgt = [], idx = [];
  for (let b = 0; b < 5; b++) { const a = (b / 5) * Math.PI * 2 + b * 0.7, lean = 0.18 + 0.1 * (b % 3), w = 0.07 + 0.02 * (b % 2), h = 0.72 + 0.28 * ((b * 7) % 5) / 4, base = pos.length / 3, sx = Math.cos(a), sz = Math.sin(a), tx = -sz, tz = sx;
    for (let k = 0; k <= 3; k++) { const t = k / 3, ww = w * (1 - t * 0.85), out = lean * t * t, y = h * t;
      pos.push(sx * out - tx * ww, y, sz * out - tz * ww, sx * out + tx * ww, y, sz * out + tz * ww); nor.push(0, 1, 0, 0, 1, 0); hgt.push(t, t); }
    for (let k = 0; k < 3; k++) { const q = base + k * 2; idx.push(q, q + 1, q + 3, q, q + 3, q + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(hgt, 1)); g.setIndex(idx);
  const mat = dyn({ color: 0xffffff, roughness: 1, metalness: 0, side: THREE.DoubleSide }, { key: 'grass', onCompile(sh) {
    Object.assign(sh.uniforms, WIND);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aH;\nvarying float vH;' + WIND_FN)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 o = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float gst = gustAt(o.xz) * uGust, k = aH * aH;
          vec3 push = vec3(0.10 + 0.16 * gst, 0.0, 0.05 + 0.10 * gst) * k;                                   // lean with the wind, in world axes
          transformed += (inverse(mat3(instanceMatrix)) * push); transformed.y -= 0.10 * k * abs(gst); vH = aH; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb *= mix(0.55, 1.12, vH);');   // darker in the roots: tufts read as shapes, not as lines
  } });
  mat.userData.amb.value.copy(amb);
  // scatter
  const M4 = [], C = [], tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  let s = 12345; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const GREENS = ['#6E9A3C', '#86AC45', '#587F38', '#9DB652', '#4E7440', '#7FA24A'], DRY = ['#B9AD62', '#A8A058'], BLOOM = ['#F4EFE2', '#F2C84B', '#E98B6E', '#D9B4E0'];
  const k = 329.7 / 1280;
  for (const P of LAWNS) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const n = Math.round((x1 - x0) * (y1 - y0) * k * k * density);
    for (let i = 0; i < n; i++) { const px = x0 + rnd() * (x1 - x0), py = y0 + rnd() * (y1 - y0), r1 = rnd(), r2 = rnd(), r3 = rnd(), r4 = rnd(); if (!inPoly(px, py, P)) continue; const [x, z] = w2(px, py); if (blocked && blocked(x, z)) continue;
      const clump = 0.5 + 0.5 * Math.sin(x * 0.45 + Math.sin(z * 0.3) * 2) * Math.sin(z * 0.38 + 1.3); if (r4 > 0.35 + 0.65 * clump) continue;                   // grass grows in drifts, with bare ground between
      const sc = 0.2 + r1 * 0.2 + clump * 0.12, wd = 0.5 + r3 * 0.25; q.setFromAxisAngle(up, r2 * 6.283); tmp.compose(new THREE.Vector3(x, 0.0, z), q, new THREE.Vector3(wd, sc * (0.8 + r1 * 0.6), wd)); M4.push(tmp.clone());      // 15–45 cm tall, in broad tufts: shapes for the brush, not hairs
      col.set(r3 > 0.965 ? BLOOM[Math.floor(r1 * 4)] : r3 < 0.08 ? DRY[Math.floor(r1 * 2)] : GREENS[Math.floor(r1 * 6)]).multiplyScalar(0.82 + r2 * 0.3); C.push(col.r, col.g, col.b); } }
  const mesh = new THREE.InstancedMesh(g, mat, M4.length); M4.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(C), 3);
  mesh.name = 'grass'; mesh.castShadow = false; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.collide = false; mesh.userData.gi = false; mesh.userData.mat = mat;
  return mesh;
}
const SWAY = `
  { vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz; float up = smoothstep(1.2, 7.5, wp.y), g = gustAt(wp.xz * 0.35) * uGust;
    float fl = sin(uWind * 3.3 + wp.x * 2.1 + wp.y * 2.7) * sin(uWind * 2.1 + wp.z * 1.9 + wp.y * 1.3);                                // leaves shiver
    transformed.x += (0.10 + 0.16 * g) * up + fl * (0.018 + 0.03 * up); transformed.z += (0.05 + 0.10 * g) * up + fl * 0.014; transformed.y += fl * 0.02 * up; }`;
/** Make a leaf material sway (keeps whatever its shader hook already does: the baked-light patch). */
export function swayMaterial(mat) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); Object.assign(sh.uniforms, WIND);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + WIND_FN).replace('#include <begin_vertex>', '#include <begin_vertex>' + SWAY); };
  mat.customProgramCacheKey = () => key + '|sway'; mat.needsUpdate = true; return mat;
}
/** Depth material with the same sway, so the tree shadows on the lawn move with the crowns. */
export function swayDepth() {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, WIND); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + WIND_FN).replace('#include <begin_vertex>', '#include <begin_vertex>' + SWAY); };
  return m;
}
