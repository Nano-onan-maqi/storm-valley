// The valley as a height function, plus everything painted or draped on it:
// terrain mesh, ground map (path, fields, plaza), grass mask, height texture, river.
import * as THREE from '../../vendor/three.module.js';
import { PAL, SCALE } from '../config.js';
import { toon } from '../toon.js';
import { clamp, lerp, smooth, fbm, ridged, noise2, mulberry } from '../util.js';

// The main building is the real STORMBASE (51 x 20.6 m) at SCALE.human times life size: the player is a small FPV drone,
// so a person, a desk and this hall are all that many times larger than a 1.8 m figure.
// Its entrance face stays on the forecourt line; the building grows backward and sideways, and the shelf it
// stands on is sized from it. Change SCALE.human (config.js) alone to resize it: levels, paving and grass follow.
const SB_S = SCALE.human, SB_FRONT = -127.5, SB_W = 51 * SB_S, SB_D = 20.6 * SB_S, SHELF_BACK = SB_FRONT - SB_D - 9, SHELF_FRONT = -76;

export const LAY = {
  half: 640,          // terrain mesh half size
  mapHalf: 400,       // ground map / mask / height texture half size
  bound: 252,         // playable limit (elliptical radius, z squashed by 1.35)
  plateau: { x: 80, z: (SHELF_BACK + SHELF_FRONT) / 2, hx: Math.max(58, SB_W / 2 + 7), hz: (SHELF_FRONT - SHELF_BACK) / 2, y: 12 },
  studio: { x: 80, z: SB_FRONT - SB_D / 2, w: SB_W, d: SB_D, s: SB_S },
  plaza: { x0: 36, x1: 124, z0: -126, z1: -82 },
  // the back lots either side of the forecourt: where the unit parks its van, tents, crane and kit
  lots: [{ x0: 6, x1: 34, z0: -126, z1: -84 }, { x0: 126, x1: 156, z0: -126, z1: -84 }],
  arena: { x: 80, z: -104 },
  village: { x: -72, z: 74, r: 44 },
  bridge: { x: 25, z: 10, hx: 17, hz: 2.6 },
  start: { x: 54, z: 4, yaw: -0.35 },
  path: [[-72, 74], [-52, 60], [-30, 40], [-8, 20], [8, 10], [42, 10], [54, 2], [64, -14], [72, -40], [79, -62], [80, -84]],
  fields: [
    { x: -18, z: 86, w: 40, d: 30, r: 0.1, t: 'wheat' }, { x: -28, z: 126, w: 46, d: 28, r: -0.05, t: 'lavender' },
    { x: -86, z: 16, w: 36, d: 30, r: 0.2, t: 'veg' }, { x: -50, z: -12, w: 44, d: 34, r: -0.12, t: 'wheat' },
    { x: -98, z: -30, w: 34, d: 30, r: 0.1, t: 'tilled' }, { x: 60, z: 62, w: 36, d: 46, r: 0.08, t: 'wheat' },
    { x: 66, z: 114, w: 40, d: 36, r: -0.1, t: 'lavender' }, { x: -124, z: 100, w: 30, d: 40, r: 0.3, t: 'veg' },
  ],
};

export const riverX = (z) => 34 * Math.sin(z * 0.011 + 0.4) + 10 * Math.sin(z * 0.031 + 1.7);
export const bankY = (z) => -z * 0.012;
export const waterY = (z) => bankY(z) - 0.85;
export const ellR = (x, z) => Math.hypot(x, z / 1.35);

export function heightAt(x, z) {
  const d = Math.abs(x - riverX(z));
  const P = LAY.plateau, V = LAY.village;
  const vm = 1 - smooth(V.r * 0.6, V.r * 1.3, Math.hypot(x - V.x, z - V.z));
  let h = bankY(z) + (fbm(x * 0.011 + 3.1, z * 0.011 - 7.7, 3) - 0.5) * 5.5 * smooth(6, 44, d) * (1 - 0.8 * vm) + smooth(40, 170, d) * 2.2;
  const r = ellR(x, z), m = smooth(150, 440, r);
  if (m > 0) {
    const rd = ridged(x * 0.0052, z * 0.0052, 4), big = fbm(x * 0.0023 + 11, z * 0.0023 + 5, 2);
    let mh = Math.pow(m, 1.55) * (110 + 190 * rd * (0.45 + 1.0 * big));
    mh *= 1 - 0.72 * smooth(480, 640, r);
    h += mh * smooth(16, 78, d);
  }
  // the shelf the studio stands on: steep at the back, a long easy slope down to the south
  const px = x - P.x, pz = z - P.z;
  const ex = Math.abs(px) - P.hx, ez = pz > 0 ? (pz - P.hz) * 0.42 : -pz - P.hz;
  const sd = Math.hypot(Math.max(ex, 0), Math.max(ez, 0)) + Math.min(Math.max(ex, ez), 0);
  if (sd < 26) { const pm = (1 - smooth(0, 26, sd)) * smooth(12, 30, d); h += (P.y - h) * pm; }   // the shelf holds level to within 30 m of the river
  h -= 1.5 * (1 - smooth(4, 13, d));
  return h;
}

function distToPath(x, z) {
  let best = 1e9; const P = LAY.path;
  for (let i = 0; i < P.length - 1; i++) {
    const ax = P[i][0], az = P[i][1], bx = P[i + 1][0], bz = P[i + 1][1], vx = bx - ax, vz = bz - az;
    const t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1);
    const d = Math.hypot(x - ax - vx * t, z - az - vz * t); if (d < best) best = d;
  }
  return best;
}
export function inField(x, z, margin = 0) {
  for (const f of LAY.fields) { const c = Math.cos(f.r), s = Math.sin(f.r), dx = x - f.x, dz = z - f.z; if (Math.abs(dx * c + dz * s) < f.w / 2 + margin && Math.abs(-dx * s + dz * c) < f.d / 2 + margin) return f; }
  return null;
}
// where trees, rocks and props may not stand
export function isOpen(x, z, margin = 0) {
  const p = LAY.plaza, v = LAY.village;
  if (Math.abs(x - riverX(z)) < 15 + margin) return false;
  if (distToPath(x, z) < 6 + margin) return false;
  const P = LAY.plateau; if (Math.abs(x - P.x) < P.hx + 4 + margin && z > P.z - P.hz - 4 - margin && z < -14) return false; // plateau top and the approach slope
  if (Math.hypot(x - v.x, z - v.z) < v.r + margin) return false;
  if (inField(x, z, 3 + margin)) return false;
  return true;
}

export function buildTerrain(Q) {
  const N = Q.terrain, S = LAY.half, a = 0.42;
  const warp = (u) => S * (a * u + (1 - a) * u * u * u);
  const n1 = N + 1, pos = new Float32Array(n1 * n1 * 3), col = new Float32Array(n1 * n1 * 3), uv = new Float32Array(n1 * n1 * 2), idx = [];
  const cA = new THREE.Color(PAL.grassA), cB = new THREE.Color(PAL.grassB), cD = new THREE.Color(PAL.grassDark), cF = new THREE.Color(PAL.forest),
    cR = new THREE.Color(PAL.rock), cR2 = new THREE.Color(PAL.rockDark), cP = new THREE.Color(PAL.peak), cS = new THREE.Color(PAL.snow), c = new THREE.Color();
  for (let j = 0; j < n1; j++) for (let i = 0; i < n1; i++) {
    const x = warp(i / N * 2 - 1), z = warp(j / N * 2 - 1), h = heightAt(x, z), k = j * n1 + i;
    pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
    uv[k * 2] = x / (2 * LAY.mapHalf) + 0.5; uv[k * 2 + 1] = 0.5 - z / (2 * LAY.mapHalf);
    const e = 3, sx = heightAt(x + e, z) - heightAt(x - e, z), sz = heightAt(x, z + e) - heightAt(x, z - e), slope = Math.hypot(sx, sz) / (2 * e);
    const n = fbm(x * 0.02 + 40, z * 0.02 - 13, 3), rel = h - bankY(z);
    c.copy(cA).lerp(cB, smooth(0.35, 0.65, n)).lerp(cD, smooth(0.62, 0.8, n) * 0.6);
    c.lerp(cF, smooth(22, 60, rel) * 0.85);
    c.lerp(n > 0.5 ? cR : cR2, Math.max(smooth(0.62, 0.95, slope) * smooth(8, 30, rel), smooth(66, 92, rel + n * 10)));   // a clean tree line: green below, rock above
    c.lerp(cP, smooth(120, 170, rel + n * 20) * 0.7);
    c.lerp(cS, smooth(168, 205, rel + n * 46 - slope * 14));
    col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const p = j * n1 + i; idx.push(p, p + n1, p + 1, p + 1, p + n1, p + n1 + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();

  const map = buildGroundMap(Q.map);
  const mat = toon({ vertexColors: true, map });
  // painted features sit on top of the vertex-coloured land; their alpha says how much
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', '#include <color_fragment>\n vec4 gm = texture2D(map, vMapUv);\n diffuseColor.rgb = mix(diffuseColor.rgb, gm.rgb, gm.a);');
  };
  const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.name = 'terrain';
  return { mesh, map };
}

const hexCss = (hex, a = 1) => `rgba(${hex >> 16 & 255},${hex >> 8 & 255},${hex & 255},${a})`;

function tracePath(x, pts, k, o) { x.beginPath(); pts.forEach((p, i) => { const X = (p[0] / (2 * LAY.mapHalf) + 0.5) * o, Y = (p[1] / (2 * LAY.mapHalf) + 0.5) * o; if (i) x.lineTo(X, Y); else x.moveTo(X, Y); }); }
function riverPts(step = 6) { const a = []; for (let z = -LAY.mapHalf - 10; z <= LAY.mapHalf + 10; z += step) a.push([riverX(z), z]); return a; }

function buildGroundMap(size) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const x = cv.getContext('2d');
  const k = size / (2 * LAY.mapHalf), W = (v) => (v / (2 * LAY.mapHalf) + 0.5) * size, rnd = mulberry(7);
  x.lineCap = 'round'; x.lineJoin = 'round';
  // sun-bleached and shaded patches of meadow: flat-colour blobs, as a background painter would block them in
  for (let i = 0; i < 520; i++) {
    const px = (rnd() * 2 - 1) * 300, pz = (rnd() * 2 - 1) * 330, r = 5 + rnd() * 16, light = rnd() > 0.45;
    if (ellR(px, pz) > 200) continue;
    const tone = rnd(); x.fillStyle = hexCss(tone < 0.16 ? 0xd9c85c : tone < 0.3 ? 0xc4d85a : light ? 0xa6dc58 : 0x4fa24a, 0.26 + rnd() * 0.24);   // ochre and yellow-green patches among the greens
    x.beginPath(); x.ellipse(W(px), W(pz), r * k * (1 + rnd()), r * k * 0.7, rnd() * 3.14, 0, 6.3); x.fill();
  }
  // river banks: sand, then wet sand
  const rp = riverPts();
  x.strokeStyle = hexCss(PAL.sand, 0.55); x.lineWidth = 31 * k; tracePath(x, rp, k, size); x.stroke();
  x.strokeStyle = hexCss(PAL.sand, 1); x.lineWidth = 25 * k; tracePath(x, rp, k, size); x.stroke();
  x.strokeStyle = hexCss(0xd9c58a, 1); x.lineWidth = 19 * k; tracePath(x, rp, k, size); x.stroke();
  x.strokeStyle = hexCss(0x9fd0c8, 1); x.lineWidth = 14 * k; tracePath(x, rp, k, size); x.stroke();
  // fields: a ground colour and furrows
  const FC = { wheat: [0xe2bb4a, 0xc99f3a], lavender: [0x9a86d8, 0x7a5fc4], veg: [0x8d6b47, 0x5b8a4a], tilled: [PAL.tilled, 0x98683c] };
  for (const f of LAY.fields) {
    x.save(); x.translate(W(f.x), W(f.z)); x.rotate(f.r);
    x.fillStyle = hexCss(FC[f.t][0]); x.beginPath(); x.roundRect(-f.w / 2 * k, -f.d / 2 * k, f.w * k, f.d * k, 2.5 * k); x.fill();
    x.strokeStyle = hexCss(FC[f.t][1], 0.9); x.lineWidth = 0.7 * k;
    for (let u = -f.w / 2 + 1.6; u < f.w / 2 - 1; u += 2.2) { x.beginPath(); x.moveTo(u * k, (-f.d / 2 + 1) * k); x.lineTo(u * k, (f.d / 2 - 1) * k); x.stroke(); }
    x.strokeStyle = hexCss(0xa77d48, 0.9); x.lineWidth = 1.1 * k; x.beginPath(); x.roundRect(-f.w / 2 * k, -f.d / 2 * k, f.w * k, f.d * k, 2.5 * k); x.stroke();
    x.restore();
  }
  // village green: trodden earth
  const V = LAY.village;
  x.fillStyle = hexCss(PAL.pathEdge, 0.85); x.beginPath(); x.ellipse(W(V.x), W(V.z), 21 * k, 17 * k, 0.3, 0, 6.3); x.fill();
  x.fillStyle = hexCss(PAL.path, 1); x.beginPath(); x.ellipse(W(V.x), W(V.z), 17 * k, 13 * k, 0.3, 0, 6.3); x.fill();
  // the path
  x.strokeStyle = hexCss(PAL.pathEdge, 1); x.lineWidth = 6.4 * k; tracePath(x, LAY.path, k, size); x.stroke();
  x.strokeStyle = hexCss(PAL.path, 1); x.lineWidth = 4.6 * k; tracePath(x, LAY.path, k, size); x.stroke();
  x.fillStyle = hexCss(0xf8e6b8, 0.9);
  for (let i = 0; i < LAY.path.length - 1; i++) for (let t = 0; t < 1; t += 0.09) { const a = LAY.path[i], b = LAY.path[i + 1]; x.beginPath(); x.ellipse(W(lerp(a[0], b[0], t) + (rnd() - 0.5) * 3), W(lerp(a[1], b[1], t) + (rnd() - 0.5) * 3), (0.4 + rnd() * 0.5) * k, 0.35 * k, rnd() * 3, 0, 6.3); x.fill(); }
  // plaza paving in front of the studio
  const p = LAY.plaza, st = LAY.studio;
  x.fillStyle = hexCss(PAL.plazaLine); x.beginPath(); x.roundRect(W(p.x0 - 1.2), W(st.z - st.d / 2 - 3), (p.x1 - p.x0 + 2.4) * k, (p.z1 - (st.z - st.d / 2 - 3) + 1.2) * k, 3 * k); x.fill();
  // the building is wider than the forecourt: a paved apron all round it
  x.beginPath(); x.roundRect(W(st.x - st.w / 2 - 4.2), W(st.z - st.d / 2 - 4.2), (st.w + 8.4) * k, (st.d + 8.4) * k, 3 * k); x.fill();
  x.fillStyle = hexCss(PAL.plaza); x.fillRect(W(p.x0), W(st.z - st.d / 2 - 2), (p.x1 - p.x0) * k, (p.z1 - (st.z - st.d / 2 - 2)) * k);
  x.fillRect(W(st.x - st.w / 2 - 3), W(st.z - st.d / 2 - 3), (st.w + 6) * k, (st.d + 6) * k);
  x.strokeStyle = hexCss(PAL.plazaLine, 0.9); x.lineWidth = Math.max(1, 0.16 * k);
  for (let u = p.x0 + 4; u < p.x1; u += 4) { x.beginPath(); x.moveTo(W(u), W(p.z0)); x.lineTo(W(u), W(p.z1)); x.stroke(); }
  for (let v = p.z0 + 4; v < p.z1; v += 4) { x.beginPath(); x.moveTo(W(p.x0), W(v)); x.lineTo(W(p.x1), W(v)); x.stroke(); }
  // back lots: asphalt with painted bays
  for (const l of LAY.lots) {
    x.fillStyle = hexCss(0x8f97a8); x.beginPath(); x.roundRect(W(l.x0), W(l.z0), (l.x1 - l.x0) * k, (l.z1 - l.z0) * k, 2 * k); x.fill();
    x.strokeStyle = hexCss(0xf4f1e6, 0.85); x.lineWidth = Math.max(1, 0.35 * k);
    for (let u = l.x0 + 8; u < l.x1 - 2; u += 8) { x.beginPath(); x.moveTo(W(u), W(l.z1 - 1)); x.lineTo(W(u), W(l.z1 - 13)); x.stroke(); }
    x.strokeStyle = hexCss(PAL.orange, 0.9); x.lineWidth = Math.max(1, 0.5 * k); x.strokeRect(W(l.x0 + 1), W(l.z0 + 1), (l.x1 - l.x0 - 2) * k, (l.z1 - l.z0 - 2) * k);
  }
  // orange guide band from the path to the door, and a ring where the first scene plays out
  x.strokeStyle = hexCss(PAL.orange, 1); x.lineWidth = 0.7 * k; x.beginPath(); x.moveTo(W(80), W(p.z1)); x.lineTo(W(80), W(p.z0)); x.stroke();
  x.lineWidth = 0.6 * k; x.beginPath(); x.arc(W(LAY.arena.x), W(LAY.arena.z), 15 * k, 0, 6.3); x.stroke();
  x.strokeStyle = hexCss(PAL.orange, 0.5); x.lineWidth = 0.3 * k; x.beginPath(); x.arc(W(LAY.arena.x), W(LAY.arena.z), 16.2 * k, 0, 6.3); x.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// R = grass density, G = what grows there (0 grass, 85 wheat, 170 lavender, 255 vegetables)
export function buildGrassMask() {
  const size = 512, cv = document.createElement('canvas'); cv.width = cv.height = size; const x = cv.getContext('2d');
  const k = size / (2 * LAY.mapHalf), W = (v) => (v / (2 * LAY.mapHalf) + 0.5) * size;
  x.fillStyle = 'rgb(255,0,0)'; x.fillRect(0, 0, size, size); x.lineCap = 'round'; x.lineJoin = 'round';
  const G = { wheat: 'rgb(255,85,0)', lavender: 'rgb(255,170,0)', veg: 'rgb(255,255,0)', tilled: 'rgb(0,0,0)' };
  for (const f of LAY.fields) { x.save(); x.translate(W(f.x), W(f.z)); x.rotate(f.r); x.fillStyle = G[f.t]; x.fillRect((-f.w / 2 + 1) * k, (-f.d / 2 + 1) * k, (f.w - 2) * k, (f.d - 2) * k); x.restore(); }
  x.strokeStyle = '#000'; x.fillStyle = '#000';
  x.lineWidth = 27 * k; tracePath(x, riverPts(), k, size); x.stroke();
  x.lineWidth = 7.5 * k; tracePath(x, LAY.path, k, size); x.stroke();
  const V = LAY.village; x.beginPath(); x.ellipse(W(V.x), W(V.z), 20 * k, 16 * k, 0.3, 0, 6.3); x.fill();
  const p = LAY.plaza, st = LAY.studio; x.fillRect(W(p.x0 - 2), W(st.z - st.d / 2 - 4), (p.x1 - p.x0 + 4) * k, (p.z1 - (st.z - st.d / 2 - 4) + 2) * k);
  x.fillRect(W(st.x - st.w / 2 - 5), W(st.z - st.d / 2 - 5), (st.w + 10) * k, (st.d + 10) * k);
  for (const l of LAY.lots) x.fillRect(W(l.x0 - 1), W(l.z0 - 1), (l.x1 - l.x0 + 2) * k, (l.z1 - l.z0 + 2) * k);
  const t = new THREE.CanvasTexture(cv); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false;
  return t;
}

export function buildHeightTexture() {
  const size = 512, d = new Uint16Array(size * size), H = LAY.mapHalf;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) d[j * size + i] = THREE.DataUtils.toHalfFloat(heightAt(((i + 0.5) / size * 2 - 1) * H, ((j + 0.5) / size * 2 - 1) * H));
  const t = new THREE.DataTexture(d, size, size, THREE.RedFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}

// the river: a ribbon along the centre line, shaded as flat bands with foam at the banks
export function buildWater(G) {
  const hw = 14, pos = [], uv = [], idx = []; let n = 0;
  for (let z = -LAY.half; z <= LAY.half; z += 4) {
    const cx = riverX(z), tx = (riverX(z + 0.5) - riverX(z - 0.5)), l = Math.hypot(tx, 1), nx = 1 / l, nz = -tx / l, y = waterY(z);
    pos.push(cx - nx * hw, y, z - nz * hw, cx + nx * hw, y, z + nz * hw); uv.push(-1, z / 9, 1, z / 9);
    if (n) { const a = (n - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } n++;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, cDeep: { value: new THREE.Color(PAL.waterDeep) }, cShal: { value: new THREE.Color(PAL.waterShallow) }, cFoam: { value: new THREE.Color(PAL.foam) }, cSky: { value: new THREE.Color(PAL.skyMid) } }]),
    vertexShader: `varying vec2 vUv; varying vec3 vW;
      #include <common>
      #include <fog_pars_vertex>
      void main() { vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime; uniform vec3 cDeep, cShal, cFoam, cSky; varying vec2 vUv; varying vec3 vW;
      #include <common>
      #include <fog_pars_fragment>
      float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float a = abs(vUv.x), flow = vUv.y - uTime * 0.22;
        float w = vn(vec2(vUv.x * 3.0, flow * 1.4)) * 0.5 + vn(vec2(vUv.x * 7.0 + 3.0, flow * 3.1)) * 0.5;
        vec3 c = mix(cDeep, cShal, smoothstep(0.12, 0.5, a + (w - 0.5) * 0.16));
        float band = smoothstep(0.62, 0.66, vn(vec2(vUv.x * 2.2 + 9.0, flow * 0.8)) * 0.6 + vn(vec2(vUv.x * 9.0, flow * 2.0 - 4.0)) * 0.4);
        c = mix(c, mix(c, cSky + 0.25, 0.75), band * (1.0 - smoothstep(0.3, 0.52, a)));
        float foam = smoothstep(0.49, 0.53, a + (w - 0.5) * 0.12);
        c = mix(c, cFoam, foam * 0.92);
        float streak = step(0.93, vn(vec2(vUv.x * 14.0, flow * 0.55)));
        c = mix(c, cFoam, streak * 0.75 * (1.0 - foam));
        gl_FragColor = vec4(c, mix(0.86, 1.0, max(foam, band)));
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.renderOrder = 1; mesh.frustumCulled = false; mesh.name = 'river';
  return { mesh, mat };
}
