// Shared maths, noise and a small geometry builder. No dependencies beyond three.js.
import * as THREE from '../vendor/three.module.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
export const dampAngle = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function hash2(x, y) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, oct = 4) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * noise2(x * f, y * f); n += a; a *= 0.5; f *= 2.03; } return s / n; }
export function ridged(x, y, oct = 4) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { const v = 1 - Math.abs(noise2(x * f + 17.3, y * f - 9.1) * 2 - 1); s += a * v * v; n += a; a *= 0.5; f *= 2.1; } return s / n; }

// ---- geometry builder: merge primitives with a transform and a vertex colour ----
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _c = new THREE.Color();
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
export function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz));
}
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  // color: hex number, or (localPos, localNormal) => hex number
  add(g, m, color = 0xffffff) {
    const base = this.p.length / 3, pos = g.attributes.position, nor = g.attributes.normal, fn = typeof color === 'function';
    if (m) _nm.getNormalMatrix(m);
    if (!fn) _c.setHex(color);
    for (let k = 0; k < pos.count; k++) {
      _v.fromBufferAttribute(pos, k); _n.fromBufferAttribute(nor, k);
      if (fn) _c.setHex(color(_v, _n));
      if (m) { _v.applyMatrix4(m); _n.applyMatrix3(_nm).normalize(); }
      this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z); this.c.push(_c.r, _c.g, _c.b);
    }
    if (g.index) { const ix = g.index; for (let k = 0; k < ix.count; k++) this.i.push(base + ix.getX(k)); } else for (let k = 0; k < pos.count; k++) this.i.push(base + k);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
// normals averaged across welded positions, so an inverted-hull outline has no gaps at hard edges
export function addOutlineNormals(g) {
  const pos = g.attributes.position, nor = g.attributes.normal, map = new Map(), acc = [], ids = new Array(pos.count);
  for (let k = 0; k < pos.count; k++) {
    const key = Math.round(pos.getX(k) * 400) + ',' + Math.round(pos.getY(k) * 400) + ',' + Math.round(pos.getZ(k) * 400);
    let id = map.get(key); if (id === undefined) { id = acc.length / 3; map.set(key, id); acc.push(0, 0, 0); }
    ids[k] = id; acc[id * 3] += nor.getX(k); acc[id * 3 + 1] += nor.getY(k); acc[id * 3 + 2] += nor.getZ(k);
  }
  const out = new Float32Array(pos.count * 3);
  for (let k = 0; k < pos.count; k++) { const id = ids[k] * 3; const l = Math.hypot(acc[id], acc[id + 1], acc[id + 2]) || 1; out[k * 3] = acc[id] / l; out[k * 3 + 1] = acc[id + 1] / l; out[k * 3 + 2] = acc[id + 2] / l; }
  g.setAttribute('onormal', new THREE.BufferAttribute(out, 3));
  return g;
}

// ---- primitives ----
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rt, rb, h, seg = 10, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
export const sph = (r, ws = 12, hs = 8) => new THREE.SphereGeometry(r, ws, hs);
export const ico = (r, detail = 1) => new THREE.IcosahedronGeometry(r, detail);
export const cone = (r, h, seg = 8) => new THREE.ConeGeometry(r, h, seg);
// triangular prism: gable of width w (x), rise h (y, base at 0), length d (z)
export function prism(w, h, d) {
  const a = w / 2, b = d / 2;
  const P = [[-a, 0, b], [a, 0, b], [0, h, b], [-a, 0, -b], [a, 0, -b], [0, h, -b]];
  const T = [[0, 1, 2], [4, 3, 5], [1, 4, 5], [1, 5, 2], [3, 0, 2], [3, 2, 5], [0, 3, 4], [0, 4, 1]];
  const pos = []; for (const t of T) for (const k of t) pos.push(...P[k]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
export function flat(g) { const n = g.toNonIndexed(); n.computeVertexNormals(); return n; }
