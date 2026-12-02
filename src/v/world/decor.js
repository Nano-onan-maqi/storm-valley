// Furnishings — everything the scene is dressed with, at life size (SCALE.human) next to a small drone.
// Outdoors: the unit's base camp either side of the forecourt (van, tents, crane, dolly track, trusses, set
// walls, scaffold). Indoors: studio kit on the ground floor, lanterns and bunting in the atrium, plants, carts,
// shelves, and clutter on every desk. Props are authored in real metres from boxes, cylinders and spheres and
// merged into one mesh per zone; the solid ones collide triangle for triangle, so they can be flown under,
// between and through.
import * as THREE from 'three';
import { PAL, SCALE } from '../config.js';
import { MAT } from '../toon.js';
import { Geo, M, mulberry, TAU } from '../util.js';
import { LAY } from './terrain.js';
import { SB, plan } from './stormbase.js';
import { HOOPS, START_CLEAR, TRACKS, JIB, PAD } from './course.js';

// a four-sided pyramid on a unit base, apex one unit up
const pyrG = (() => { const g = new THREE.BufferGeometry(), a = 0.5, P = [[-a, 0, a], [a, 0, a], [a, 0, -a], [-a, 0, -a], [0, 1, 0]], T = [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [0, 3, 2], [0, 2, 1]], pos = []; for (const t of T) for (const k of t) pos.push(...P[k]); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; })();
const U = { box: new THREE.BoxGeometry(1, 1, 1), pyr: pyrG, sph: new THREE.SphereGeometry(1, 10, 7), ico: new THREE.IcosahedronGeometry(1, 1), cyls: new Map(), tori: new Map() };
const cylG = (rt, rb, seg) => { const k = rt.toFixed(3) + '_' + rb.toFixed(3) + '_' + seg; let g = U.cyls.get(k); if (!g) U.cyls.set(k, g = new THREE.CylinderGeometry(rt, rb, 1, seg, 1)); return g; };
const torG = (R, r, seg) => { const k = R.toFixed(3) + '_' + r.toFixed(3) + '_' + seg; let g = U.tori.get(k); if (!g) U.tori.set(k, g = new THREE.TorusGeometry(R, r, 6, seg)); return g; };
export const C = { case: 0x343a4a, caseB: 0x4a5266, metal: 0xaab2c2, steel: 0x7d8799, dark: 0x3a4150, black: 0x23262e, orange: PAL.orange, white: 0xf4f5f7, cream: 0xfff3e0, wood: 0xc79a62, oak: 0xdcb884, ply: 0xd8b98a,
  card: 0xc9a26b, red: 0xd9483a, blue: 0x3f7fd2, teal: 0x1f8f8a, yellow: 0xffd23f, green: 0x58b05c, leaf: PAL.leafA, leafB: PAL.leafB, leafD: PAL.leafDark, pot: 0xd8d3c8, terracotta: 0xc9744a, glass: 0x9fe3f5,
  pink: 0xff8fa3, violet: 0xb48aff, canvas: 0xefe6d2, rubber: 0x2a2d36, concrete: 0xc3c6d0, gs: 0x39c46a, warm: 0xfff0b8, paper: 0xfffaf0 };
// the studio's own colours: orange, a teal second, cream and dark for the rest. (Round 4: the eight party colours went.)
const POP = [C.orange, C.teal, C.cream, C.dark, C.orange, 0xe9e4d8];
const BOOK = [C.cream, C.dark, C.orange, 0xb9c2d0, C.teal, 0x8a93a6];

// one zone = one render mesh, one glow mesh, and the index list of its solid triangles
export class Kit {
  constructor(name) { this.name = name; this.g = new Geo(); this.gl = new Geo(); this.ci = []; }
  add(geo, m, color, solid, glow) { if (glow) { this.gl.add(geo, m, color); return; } const i0 = this.g.i.length; this.g.add(geo, m, color); if (solid) { const I = this.g.i; for (let k = i0; k < I.length; k++) this.ci.push(I[k]); } }
}
// a prop is written against `A`: primitives placed in the prop's own metres, under transform T
export function part(K, T) {
  const mm = new THREE.Matrix4();
  const put = (geo, x, y, z, o, sx, sy, sz, color) => { mm.copy(T).multiply(M(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0, sx, sy, sz)); K.add(geo, mm, color, o.solid !== false, o.glow); };
  const A = {
    K, T,
    b: (w, h, d, x, y, z, c, o = {}) => put(U.box, x, y, z, o, w, h, d, c),
    p: (w, h, d, x, y, z, c, o = {}) => put(U.pyr, x, y, z, o, w, h, d, c),
    c: (rt, rb, h, x, y, z, c, o = {}) => put(cylG(rt, rb, o.seg || 8), x, y, z, o, 1, h, 1, c),
    s: (r, x, y, z, c, o = {}) => put(o.ico ? U.ico : U.sph, x, y, z, o, r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1), c),
    t: (R, r, x, y, z, c, o = {}) => put(torG(R, r, o.seg || 16), x, y, z, o, 1, 1, 1, c),
    // a bar from a to b: round by default, square with o.sq
    rod: (a, b, r, c, o = {}) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1e-6, q = { ...o, rx: Math.acos(Math.max(-1, Math.min(1, dy / l))), ry: Math.atan2(dx, dz), rz: 0 };
      if (o.sq) put(U.box, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, q, r * 2, l, r * 2, c); else put(cylG(r, r, o.seg || 6), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, q, 1, l, 1, c); },
    at: (x, y, z, ry = 0, k = 1) => part(K, T.clone().multiply(M(x, y, z, 0, ry, 0, k))),
  };
  return A;
}

// ------------------------------------------------------------------------------------------------ props
export const P = {
  flightCase(A, w = 1.1, h = 0.55, d = 0.6, band = C.orange, y = 0) {
    A.b(w, h, d, 0, y + h / 2, 0, C.case); A.b(w + 0.02, 0.07, d + 0.02, 0, y + h * 0.7, 0, band, { solid: false });
    for (const sx of [-1, 1]) { A.b(0.04, h + 0.01, d + 0.03, sx * (w / 2 - 0.01), y + h / 2, 0, C.metal, { solid: false }); A.b(0.12, 0.09, 0.03, sx * w * 0.25, y + h * 0.42, d / 2 + 0.01, C.metal, { solid: false }); }
    for (const sz of [-1, 1]) for (const sy of [0.02, h - 0.02]) A.b(w + 0.03, 0.04, 0.04, 0, y + sy, sz * (d / 2 - 0.01), C.metal, { solid: false });
  },
  caseStack(A, n = 2, rnd = Math.random) { let y = 0; for (let k = 0; k < n; k++) { const w = 1.1 - k * 0.12 * rnd(), h = 0.5 + rnd() * 0.14; P.flightCase(A.at(0, 0, 0, (rnd() - 0.5) * 0.12), w, h, 0.6, k % 2 ? C.metal : C.orange, y); y += h + 0.01; } },
  // two stacks and a long case bridging them: a tunnel
  caseArch(A) { for (const sx of [-1, 1]) { P.flightCase(A.at(sx * 1.55, 0, 0), 1.0, 0.75, 1.1, C.orange); P.flightCase(A.at(sx * 1.55, 0, 0), 0.95, 0.7, 1.05, C.metal, 0.76); } P.flightCase(A, 4.1, 0.5, 1.0, C.orange, 1.47); },
  lightStand(A, h = 2.8, head = 0) {
    for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + 0.4; A.rod([0, 0.62, 0], [Math.cos(a) * 0.62, 0.02, Math.sin(a) * 0.62], 0.022, C.dark); A.rod([0, 0.28, 0], [Math.cos(a) * 0.3, 0.3, Math.sin(a) * 0.3], 0.014, C.dark, { solid: false }); }
    A.c(0.024, 0.03, h, 0, h / 2, 0, C.dark); A.c(0.04, 0.04, 0.1, 0, 0.62, 0, C.metal, { solid: false });
    const B = A.at(0, h, 0);
    if (head === 0) { B.b(0.95, 0.95, 0.42, 0, 0.1, 0.1, C.black, { rx: 0.3 }); B.b(0.84, 0.84, 0.03, 0, 0.03, 0.31, C.warm, { rx: 0.3, glow: true }); }           // soft box
    else if (head === 1) { B.c(0.2, 0.17, 0.36, 0, 0.1, 0.05, C.black, { rx: Math.PI / 2 - 0.35, seg: 10 }); B.c(0.17, 0.17, 0.02, 0, 0.04, 0.23, C.warm, { rx: Math.PI / 2 - 0.35, seg: 10, glow: true });
      for (const s of [-1, 1]) { B.b(0.26, 0.4, 0.015, s * 0.27, 0.03, 0.3, C.dark, { ry: -s * 0.8, rx: 0.3, solid: false }); B.b(0.4, 0.2, 0.015, 0, 0.03 + s * 0.24, 0.3, C.dark, { rx: 0.3 - s * 0.7, solid: false }); } }   // fresnel with barn doors
    else { B.b(1.2, 0.62, 0.06, 0, 0.1, 0, C.black, { rx: 0.2 }); B.b(1.12, 0.54, 0.02, 0, 0.1, 0.04, 0xeaf6ff, { rx: 0.2, glow: true }); B.rod([-0.62, -0.2, 0], [0.62, -0.2, 0], 0.014, C.dark, { solid: false }); }       // LED panel
  },
  cstand(A) {
    for (let k = 0; k < 3; k++) { const a = k * TAU / 3; A.rod([0, 0.1 + k * 0.05, 0], [Math.cos(a) * 0.55, 0.03, Math.sin(a) * 0.55], 0.02, C.metal); }
    A.c(0.022, 0.026, 2.3, 0, 1.15, 0, C.metal); A.rod([0, 2.15, 0], [1.05, 2.5, 0.1], 0.016, C.metal); A.b(0.9, 0.62, 0.02, 1.0, 2.14, 0.1, C.black); A.s(0.05, 0, 2.15, 0, C.dark, { solid: false });
    A.s(0.16, 0.3, 0.1, 0.25, 0xa46a3a, { sy: 0.45 });
  },
  camera(A, y = 0) { A.b(0.2, 0.2, 0.32, 0, y + 0.1, 0, C.black); A.c(0.07, 0.08, 0.2, 0, y + 0.1, 0.25, 0x596275, { rx: Math.PI / 2, seg: 10 }); A.b(0.22, 0.17, 0.07, 0, y + 0.1, 0.38, C.dark, { solid: false }); A.c(0.06, 0.06, 0.01, 0, y + 0.1, 0.42, C.glass, { rx: Math.PI / 2, seg: 10, glow: true });
    A.b(0.2, 0.03, 0.2, 0, y + 0.24, -0.02, C.orange, { solid: false }); A.b(0.16, 0.1, 0.02, 0.19, y + 0.2, -0.05, 0x7fd0ff, { ry: 0.5, glow: true }); },
  tripodCam(A, h = 1.45) { for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + 0.5; A.rod([0, h - 0.12, 0], [Math.cos(a) * 0.58, 0.02, Math.sin(a) * 0.58], 0.024, C.black); } A.c(0.07, 0.09, 0.14, 0, h - 0.06, 0, C.dark); A.rod([0, h, 0], [-0.25, h - 0.2, -0.42], 0.012, C.dark, { solid: false }); P.camera(A, h); },
  dirChair(A, cloth = C.orange) {
    for (const sz of [-1, 1]) { A.rod([-0.26, 0.02, sz * 0.22], [0.26, 0.74, sz * 0.22], 0.018, C.wood, { sq: true }); A.rod([0.26, 0.02, sz * 0.22], [-0.26, 0.74, sz * 0.22], 0.018, C.wood, { sq: true }); }
    for (const sx of [-1, 1]) { A.b(0.04, 0.04, 0.5, sx * 0.27, 0.99, 0, C.wood); A.rod([sx * 0.27, 0.74, -0.2], [sx * 0.27, 1.32, -0.24], 0.018, C.wood, { sq: true }); A.rod([sx * 0.27, 0.74, 0.2], [sx * 0.27, 0.99, 0.2], 0.018, C.wood, { sq: true }); }
    A.b(0.52, 0.02, 0.42, 0, 0.75, 0, cloth); A.b(0.52, 0.22, 0.02, 0, 1.2, -0.235, cloth);
  },
  stool(A, c = C.wood) { A.c(0.17, 0.17, 0.04, 0, 0.47, 0, c, { seg: 10 }); for (let k = 0; k < 3; k++) { const a = k * TAU / 3; A.rod([Math.cos(a) * 0.1, 0.46, Math.sin(a) * 0.1], [Math.cos(a) * 0.2, 0.01, Math.sin(a) * 0.2], 0.014, C.dark); } },
  foldTable(A, w = 1.8, rnd = Math.random) {
    A.b(w, 0.04, 0.75, 0, 0.74, 0, C.white); for (const sx of [-1, 1]) for (const sz of [-1, 1]) A.rod([sx * (w / 2 - 0.06), 0.72, sz * 0.31], [sx * (w / 2 - 0.06), 0.01, sz * 0.31], 0.016, C.steel);
    for (const sx of [-1, 1]) A.rod([sx * (w / 2 - 0.06), 0.2, -0.31], [sx * (w / 2 - 0.06), 0.2, 0.31], 0.012, C.steel, { solid: false });
    // what the unit eats and drinks
    A.c(0.13, 0.13, 0.36, -w * 0.32, 0.94, 0.05, C.steel, { seg: 10 }); A.c(0.14, 0.14, 0.03, -w * 0.32, 1.13, 0.05, C.black, { seg: 10, solid: false }); A.b(0.05, 0.05, 0.08, -w * 0.32, 0.84, 0.2, C.black, { solid: false });
    for (let i = 0; i < 7; i++) A.c(0.035, 0.03, 0.09, -w * 0.1 + (i % 4) * 0.1, 0.805, -0.2 + Math.floor(i / 4) * 0.11, i % 3 ? C.white : C.orange, { seg: 6, solid: false });
    A.b(0.42, 0.1, 0.3, w * 0.2, 0.81, 0.1, C.card, { ry: 0.2, solid: false }); A.b(0.3, 0.05, 0.3, w * 0.38, 0.79, -0.15, POP[Math.floor(rnd() * POP.length)], { solid: false });
    for (let i = 0; i < 4; i++) A.s(0.045, w * 0.1 + (i % 2) * 0.1, 0.81, -0.22 + Math.floor(i / 2) * 0.1, i % 2 ? C.orange : C.red, { solid: false });
  },
  // a pop-up tent: four poles, a pitched canopy, a scalloped valance. w along x, d along z.
  tent(A, w = 3, d = 3, h = 2.2, col = C.white, trim = C.orange) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { A.c(0.03, 0.03, h, sx * w / 2, h / 2, sz * d / 2, C.metal); A.b(0.3, 0.04, 0.3, sx * w / 2, 0.02, sz * d / 2, C.dark, { solid: false }); }
    for (const sz of [-1, 1]) { A.b(w + 0.06, 0.26, 0.03, 0, h - 0.1, sz * d / 2, trim); A.rod([-w / 2, h - 0.5, sz * d / 2], [-w / 2 + 0.5, h, sz * d / 2], 0.012, C.metal, { solid: false }); A.rod([w / 2, h - 0.5, sz * d / 2], [w / 2 - 0.5, h, sz * d / 2], 0.012, C.metal, { solid: false }); }
    for (const sx of [-1, 1]) A.b(0.03, 0.26, d + 0.06, sx * w / 2, h - 0.1, 0, trim);
    // canopy: a four-sided pyramid stretched to the footprint
    A.p(w + 0.2, 0.85, d + 0.2, 0, h + 0.02, 0, (p, n) => (n.y < -0.5 ? 0xe9e4d8 : col)); A.c(0.03, 0.03, 0.3, 0, h + 0.95, 0, trim, { solid: false });
  },
  van(A) {
    const cl = 0.62;   // ground clearance: room to fly under
    A.b(5.3, 1.7, 2.1, 0, cl + 0.85, 0, 0xfafafa); A.b(5.32, 0.3, 2.12, 0, cl + 0.42, 0, C.orange, { solid: false }); A.b(1.3, 0.72, 2.12, 2.02, cl + 1.2, 0, PAL.glassDark, { solid: false });
    A.b(1.0, 0.5, 2.0, 2.4, cl + 0.3, 0, 0xfafafa); A.b(0.12, 0.3, 2.2, 2.92, cl + 0.12, 0, C.dark); A.b(5.3, 0.1, 2.12, 0, cl + 0.02, 0, C.dark, { solid: false });
    for (const sx of [-1.75, 1.75]) for (const sz of [-1, 1]) { A.c(0.46, 0.46, 0.3, sx, 0.46, sz * 0.94, C.rubber, { rx: Math.PI / 2, seg: 12 }); A.c(0.22, 0.22, 0.32, sx, 0.46, sz * 0.94, C.metal, { rx: Math.PI / 2, seg: 8, solid: false }); }
    A.b(2.6, 0.08, 1.7, -0.6, cl + 1.78, 0, C.dark); for (const sz of [-1, 1]) A.rod([-1.9, cl + 1.95, sz * 0.8], [0.7, cl + 1.95, sz * 0.8], 0.025, C.metal); A.b(1.2, 0.4, 0.9, -0.9, cl + 2.05, 0, C.case); A.b(0.5, 0.12, 1.6, 0.9, cl + 1.9, 0, C.orange, { solid: false });
    for (const sz of [-1, 1]) { A.b(0.9, 0.5, 0.02, 0.4, cl + 1.25, sz * 1.06, PAL.glassDark, { solid: false }); A.b(0.16, 0.2, 0.1, 2.3, cl + 1.1, sz * 1.15, C.dark, { solid: false }); A.b(0.3, 0.12, 0.02, 2.93, cl + 0.5, sz * 0.75, C.warm, { ry: Math.PI / 2, glow: true }); }
    A.b(0.02, 0.55, 1.4, -2.66, cl + 0.95, 0, C.dark, { solid: false }); A.b(0.02, 0.1, 0.4, -2.66, cl + 0.45, 0.6, C.red, { glow: true }); A.b(0.02, 0.1, 0.4, -2.66, cl + 0.45, -0.6, C.red, { glow: true });
  },
  trailer(A) {
    A.b(2.4, 1.2, 1.4, 0, 1.1, 0, 0xf0c63a); A.b(2.44, 0.1, 1.44, 0, 1.72, 0, C.dark, { solid: false }); for (let i = 0; i < 5; i++) A.b(0.5, 0.04, 0.02, -0.6, 0.8 + i * 0.12, 0.71, C.dark, { solid: false });
    for (const sz of [-1, 1]) A.c(0.3, 0.3, 0.2, 0.1, 0.3, sz * 0.75, C.rubber, { rx: Math.PI / 2, seg: 10 }); A.rod([1.2, 0.5, 0], [2.3, 0.4, 0], 0.035, C.dark); A.c(0.03, 0.03, 0.4, 2.3, 0.2, 0, C.dark); A.c(0.06, 0.05, 0.7, -0.8, 2.05, -0.3, C.dark);
  },
  bike(A, col = C.red) {
    const R = [-0.52, 0.35, 0], F = [0.52, 0.35, 0], B = [-0.08, 0.33, 0], S = [-0.2, 0.9, 0], Ht = [0.36, 0.88, 0], Hb = [0.4, 0.64, 0];
    for (const h of [R, F]) { A.t(0.33, 0.022, h[0], h[1], 0, C.rubber, { seg: 18 }); A.c(0.03, 0.03, 0.08, h[0], h[1], 0, C.metal, { rx: Math.PI / 2, solid: false }); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; A.rod([h[0] - Math.cos(a) * 0.31, h[1] - Math.sin(a) * 0.31, 0], [h[0] + Math.cos(a) * 0.31, h[1] + Math.sin(a) * 0.31, 0], 0.004, C.metal, { solid: false, seg: 3 }); } }
    for (const [a, b] of [[R, B], [B, S], [S, Ht], [B, Hb], [R, S], [Hb, F]]) A.rod(a, b, 0.018, col); A.rod(Ht, Hb, 0.024, col); A.rod([0.36, 0.88, 0], [0.33, 1.02, 0], 0.014, C.metal);
    A.rod([0.33, 1.02, -0.26], [0.33, 1.02, 0.26], 0.014, C.black); A.b(0.24, 0.05, 0.12, -0.22, 0.95, 0, C.black); A.rod([-0.08, 0.33, 0.07], [-0.08, 0.2, 0.2], 0.012, C.metal, { solid: false });
  },
  planterTree(A, tall = 3.2) { A.b(1.2, 0.6, 1.2, 0, 0.3, 0, C.pot); A.b(1.06, 0.04, 1.06, 0, 0.61, 0, 0x6a4a3a, { solid: false }); A.c(0.07, 0.1, tall - 1.2, 0, 0.6 + (tall - 1.2) / 2, 0, PAL.trunk);
    const leaf = (p, n) => (n.y > 0.35 ? PAL.leafB : n.y > -0.3 ? PAL.leafA : PAL.leafDark); A.s(0.95, 0, tall, 0, leaf, { ico: true, sy: 0.85, solid: false }); A.s(0.7, 0.55, tall - 0.3, 0.2, leaf, { ico: true, sy: 0.8, ry: 1, solid: false }); A.s(0.65, -0.5, tall - 0.35, -0.3, leaf, { ico: true, sy: 0.8, ry: 2, solid: false }); },
  lampPost(A, h = 4.4) { A.c(0.05, 0.08, h, 0, h / 2, 0, C.dark); A.c(0.14, 0.16, 0.25, 0, 0.12, 0, C.dark, { solid: false }); A.rod([0, h, 0], [0.7, h + 0.25, 0], 0.03, C.dark); A.c(0.2, 0.08, 0.16, 0.7, h + 0.2, 0, C.dark, { solid: false }); A.s(0.13, 0.7, h + 0.08, 0, C.warm, { glow: true }); },
  // box truss along x
  truss(A, len, sect = 0.3, c = C.metal) {
    const h = sect / 2; for (const sy of [-1, 1]) for (const sz of [-1, 1]) A.rod([-len / 2, sy * h, sz * h], [len / 2, sy * h, sz * h], 0.022, c, { sq: true });
    const n = Math.max(2, Math.round(len / (sect * 1.6))), st = len / n;
    for (let i = 0; i <= n; i++) { const x = -len / 2 + i * st; for (const sz of [-1, 1]) A.rod([x, -h, sz * h], [x, h, sz * h], 0.012, c, { sq: true, solid: i % 2 === 0 }); for (const sy of [-1, 1]) A.rod([x, sy * h, -h], [x, sy * h, h], 0.012, c, { sq: true, solid: false });
      if (i < n) { const up = i % 2 ? 1 : -1; for (const sz of [-1, 1]) A.rod([x, -up * h, sz * h], [x + st, up * h, sz * h], 0.011, c, { sq: true, solid: false }); } }
  },
  parCan(A, col = C.warm) { A.rod([0, 0, 0], [0, -0.16, 0], 0.012, C.dark, { solid: false }); A.c(0.11, 0.13, 0.3, 0, -0.3, 0.03, C.black, { rx: 0.5, seg: 8 }); A.c(0.1, 0.1, 0.02, 0, -0.43, 0.1, col, { rx: 0.5, seg: 8, glow: true }); },
  // lighting truss on two towers: fly under, or through the lattice
  goalTruss(A, span = 6.6, h = 3.9) {
    for (const sx of [-1, 1]) { const T2 = A.at(sx * span / 2, 0, 0); T2.b(0.9, 0.06, 0.9, 0, 0.03, 0, C.dark); for (const a of [-1, 1]) for (const b of [-1, 1]) T2.rod([a * 0.15, 0.06, b * 0.15], [a * 0.15, h + 0.15, b * 0.15], 0.022, C.metal, { sq: true });
      for (let y = 0.4; y < h; y += 0.5) for (const a of [-1, 1]) { T2.rod([a * 0.15, y, -0.15], [a * 0.15, y + 0.5, 0.15], 0.011, C.metal, { sq: true, solid: false }); T2.rod([-0.15, y, a * 0.15], [0.15, y + 0.5, a * 0.15], 0.011, C.metal, { sq: true, solid: false }); } }
    P.truss(A.at(0, h, 0), span + 0.3, 0.3); for (let i = 0; i < 6; i++) P.parCan(A.at(-span / 2 + 0.7 + i * (span - 1.4) / 5, h - 0.15, 0), [C.warm, 0xffb38a, 0x9fd8ff][i % 3]);
  },
  jibBase(A) { for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + 0.3; A.rod([0, 1.5, 0], [Math.cos(a) * 0.95, 0.03, Math.sin(a) * 0.95], 0.035, C.black); } A.c(0.06, 0.07, 0.6, 0, 1.8, 0, C.dark); A.b(0.24, 0.3, 0.24, 0, 2.1, 0, C.orange); },
  jib(A, reach = 6) { P.jibBase(A); P.jibArm(A, reach); },
  // the arm alone, pivot at (0, 2.1, 0), reaching along +x
  jibArm(A, reach = 6) {
    const tip = [reach * 0.93, 2.1 + reach * 0.36, 0], tail = [-1.7, 2.1 - 0.65, 0];
    A.rod(tail, tip, 0.05, C.metal, { sq: true }); A.rod([tail[0] * 0.5, 2.45, 0], [tip[0] * 0.9, tip[1] + 0.3, 0], 0.012, C.dark, { solid: false }); A.rod([0, 2.25, 0], [0, 2.9, 0], 0.02, C.dark, { solid: false }); A.rod([0, 2.9, 0], tip, 0.008, C.dark, { solid: false, seg: 3 }); A.rod([0, 2.9, 0], tail, 0.008, C.dark, { solid: false, seg: 3 });
    for (let i = 0; i < 3; i++) A.c(0.17, 0.17, 0.09, tail[0] + 0.12 + i * 0.1, tail[1] + 0.04 + i * 0.04, 0, C.black, { rz: Math.PI / 2 - 0.36, seg: 10 });
    A.rod(tip, [tip[0], tip[1] - 0.45, 0], 0.02, C.dark); P.camera(A.at(tip[0], tip[1] - 0.7, 0, Math.PI / 2));
  },
  dollyTrack(A, len = 8) {
    for (const sz of [-1, 1]) A.rod([-len / 2, 0.06, sz * 0.31], [len / 2, 0.06, sz * 0.31], 0.03, C.metal); for (let x = -len / 2 + 0.3; x < len / 2; x += 0.62) A.b(0.1, 0.035, 0.86, x, 0.02, 0, C.wood, { solid: false });
  },
  dollyCart(D) {
    D.b(1.25, 0.08, 0.82, 0, 0.22, 0, C.black); for (const sx of [-1, 1]) for (const sz of [-1, 1]) D.c(0.07, 0.07, 0.06, sx * 0.5, 0.13, sz * 0.31, C.orange, { rx: Math.PI / 2, solid: false });
    D.c(0.05, 0.07, 0.9, 0.2, 0.7, 0, C.dark); P.camera(D.at(0.2, 1.15, 0, -Math.PI / 2)); D.c(0.03, 0.03, 0.4, -0.35, 0.46, 0, C.metal, { solid: false }); D.c(0.18, 0.16, 0.06, -0.35, 0.68, 0, C.orange, { seg: 10 }); D.rod([-0.6, 0.26, 0], [-0.75, 1.0, 0], 0.016, C.metal); D.rod([-0.75, 1.0, -0.3], [-0.75, 1.0, 0.3], 0.016, C.black, { solid: false });
  },
  cone(A) { A.b(0.36, 0.03, 0.36, 0, 0.015, 0, C.orange, { solid: false }); A.c(0.03, 0.15, 0.62, 0, 0.34, 0, C.orange, { seg: 10 }); A.c(0.068, 0.092, 0.12, 0, 0.42, 0, C.white, { seg: 10, solid: false }); },
  cableReel(A) { for (const sz of [-1, 1]) A.c(0.32, 0.32, 0.03, 0, 0.32, sz * 0.16, C.wood, { rx: Math.PI / 2, seg: 12 }); A.c(0.17, 0.17, 0.3, 0, 0.32, 0, C.black, { rx: Math.PI / 2, seg: 10 }); A.rod([0.1, 0.02, 0], [1.1, 0.02, 0.3], 0.02, C.black, { solid: false }); },
  appleBoxes(A, n = 3) { let y = 0; for (let k = 0; k < n; k++) { const h = [0.2, 0.1, 0.05, 0.2][k % 4]; A.b(0.5, h, 0.3, 0, y + h / 2, 0, k % 2 ? C.ply : C.wood, { ry: k * 0.12 }); y += h; } },
  pallet(A, rnd = Math.random) {
    for (const sx of [-0.5, 0, 0.5]) A.b(0.1, 0.1, 1.0, sx, 0.05, 0, C.wood, { solid: false }); A.b(1.2, 0.03, 1.0, 0, 0.115, 0, C.ply);
    const cols = 2 + (rnd() < 0.5 ? 1 : 0), layers = 1 + Math.floor(rnd() * 3); let y = 0.13;
    for (let l = 0; l < layers; l++) { const h = 0.3 + rnd() * 0.14, n = Math.max(1, cols - (l === layers - 1 && rnd() < 0.5 ? 1 : 0)); for (let i = 0; i < n; i++) for (const sz of [-1, 1]) { A.b(1.16 / cols - 0.03, h, 0.46, -0.58 + (i + 0.5) * 1.16 / cols, y + h / 2, sz * 0.25, rnd() < 0.2 ? C.white : C.card); A.b(1.16 / cols - 0.02, 0.012, 0.06, -0.58 + (i + 0.5) * 1.16 / cols, y + h, sz * 0.25, 0xa6814e, { solid: false }); } y += h + 0.005; }
  },
  ladder(A, h = 2.4) { for (const s of [-1, 1]) { for (const sx of [-1, 1]) A.rod([sx * 0.28, 0.01, s * 0.55], [sx * 0.2, h, s * 0.03], 0.02, s > 0 ? C.orange : C.metal, { sq: true }); for (let k = 1; k < 8; k++) { const t = k / 8; A.rod([-0.28 + 0.08 * t, h * t, s * (0.55 - 0.52 * t)], [0.28 - 0.08 * t, h * t, s * (0.55 - 0.52 * t)], 0.014, C.metal, { sq: true, solid: s > 0 }); } } A.b(0.44, 0.04, 0.16, 0, h + 0.02, 0, C.orange); },
  scaffold(A, levels = 3) {
    const w = 2.1, d = 1.3, lh = 2.0, H = levels * lh;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { A.c(0.028, 0.028, H + 1.0, sx * w / 2, (H + 1.0) / 2, sz * d / 2, C.steel); A.b(0.18, 0.03, 0.18, sx * w / 2, 0.015, sz * d / 2, C.dark, { solid: false }); }
    for (let l = 1; l <= levels; l++) { const y = l * lh; A.b(w - 0.1, 0.05, d - 0.1, 0, y, 0, C.ply); for (const sz of [-1, 1]) { A.rod([-w / 2, y - 0.08, sz * d / 2], [w / 2, y - 0.08, sz * d / 2], 0.022, C.steel); A.rod([-w / 2, y + 1.0, sz * d / 2], [w / 2, y + 1.0, sz * d / 2], 0.02, C.orange); A.rod([-w / 2, y - lh + 0.2, sz * d / 2], [w / 2, y - 0.15, sz * d / 2], 0.016, C.steel, { solid: sz > 0 }); }
      for (const sx of [-1, 1]) { A.rod([sx * w / 2, y - 0.08, -d / 2], [sx * w / 2, y - 0.08, d / 2], 0.022, C.steel); A.rod([sx * w / 2, y + 1.0, -d / 2], [sx * w / 2, y + 1.0, d / 2], 0.02, C.orange); } }
    P.lightStand(A.at(0, H + 0.03, 0, 0.6), 1.3, 1);
  },
  // a run of film-set flats: painted front, plywood back, braced; a door and a window to fly through
  setWall(A) {
    const h = 3.6, th = 0.07, cols = [0xf6d9c8, 0xcfe6d6, 0xf3e3b5], F = (x0, x1, y0, y1, c) => { A.b(x1 - x0, y1 - y0, th, (x0 + x1) / 2, (y0 + y1) / 2, 0, (p, n) => (n.z > 0.5 ? c : C.ply)); };
    F(-3.6, -2.4, 0, h, cols[0]); F(-1.5, -1.2, 0, h, cols[0]); F(-2.4, -1.5, 2.1, h, cols[0]);                                   // flat 1: a doorway 0.9 x 2.1
    F(-1.2, -0.3, 0, h, cols[1]); F(0.9, 1.2, 0, h, cols[1]); F(-0.3, 0.9, 0, 0.9, cols[1]); F(-0.3, 0.9, 2.1, h, cols[1]);          // flat 2: a window 1.2 x 1.2
    F(1.2, 3.6, 0, h, cols[2]);
    for (const [x0, x1, y0, y1] of [[-2.4, -1.5, 0, 2.1], [-0.3, 0.9, 0.9, 2.1]]) { A.b(0.06, y1 - y0, 0.12, x0, (y0 + y1) / 2, 0, C.white, { solid: false }); A.b(0.06, y1 - y0, 0.12, x1, (y0 + y1) / 2, 0, C.white, { solid: false }); A.b(x1 - x0 + 0.06, 0.06, 0.12, (x0 + x1) / 2, y1, 0, C.white, { solid: false }); }
    A.b(1.3, 0.05, 0.2, 0.3, 0.9, 0.06, C.white, { solid: false }); A.b(7.2, 0.12, 0.03, 0, 0.06, 0.05, C.white, { solid: false }); A.b(1.0, 0.7, 0.03, 2.4, 2.0, 0.05, 0x7a5a48, { solid: false }); A.b(0.86, 0.56, 0.02, 2.4, 2.0, 0.07, 0x9fd0c8, { solid: false });
    for (const x of [-3.4, -1.35, 1.05, 3.4]) { A.rod([x, 2.6, -th / 2], [x, 0.03, -1.7], 0.025, C.wood, { sq: true }); A.rod([x, 0.03, -th / 2], [x, 0.03, -1.7], 0.025, C.wood, { sq: true, solid: false }); A.s(0.2, x, 0.1, -1.6, 0xa46a3a, { sy: 0.45 }); }
  },
  greenScreen(A, w = 6, h = 3.6) { for (const sx of [-1, 1]) { A.c(0.03, 0.03, h, sx * w / 2, h / 2, 0, C.metal); A.rod([sx * w / 2, 0.02, -0.7], [sx * w / 2, 0.02, 0.7], 0.025, C.metal, { sq: true }); A.rod([sx * w / 2, 1.0, 0], [sx * w / 2, 0.03, -0.65], 0.016, C.metal, { solid: false }); } A.rod([-w / 2, h, 0], [w / 2, h, 0], 0.03, C.metal); A.b(w - 0.1, h - 0.25, 0.02, 0, h / 2 + 0.08, 0, C.gs); A.b(w - 0.1, 0.02, 1.6, 0, 0.012, 0.8, C.gs, { solid: false }); },
  // a parked heavy-lift camera drone, far bigger than ours
  bigDrone(A) {
    A.b(0.62, 0.14, 0.62, 0, 0.82, 0, C.white); A.b(0.6, 0.09, 0.6, 0, 0.71, 0, C.dark); A.b(0.3, 0.1, 0.34, 0, 0.92, 0, C.orange, { solid: false });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { A.rod([sx * 0.25, 0.8, sz * 0.25], [sx * 0.95, 0.86, sz * 0.95], 0.035, C.dark, { sq: true }); A.c(0.07, 0.08, 0.14, sx * 0.95, 0.92, sz * 0.95, C.black); A.c(0.5, 0.5, 0.01, sx * 0.95, 1.0, sz * 0.95, 0xdfe4ec, { seg: 14, solid: false }); A.rod([sx * 0.95 - 0.5, 1.005, sz * 0.95], [sx * 0.95 + 0.5, 1.005, sz * 0.95], 0.02, C.black, { sq: true, solid: false });
      A.rod([sx * 0.22, 0.7, sz * 0.2], [sx * 0.42, 0.03, sz * 0.2], 0.018, C.dark); }
    for (const sx of [-1, 1]) A.rod([sx * 0.42, 0.03, -0.45], [sx * 0.42, 0.03, 0.45], 0.02, C.dark); P.camera(A.at(0, 0.36, 0.05)); A.s(0.11, 0, 0.56, 0, C.black, { solid: false });
  },
  landingPad(A) { A.c(1.3, 1.3, 0.03, 0, 0.015, 0, C.orange, { seg: 20, solid: false }); A.c(1.1, 1.1, 0.032, 0, 0.016, 0, C.dark, { seg: 20, solid: false }); A.b(0.16, 0.034, 0.9, -0.3, 0.017, 0, C.white, { solid: false }); A.b(0.16, 0.034, 0.9, 0.3, 0.017, 0, C.white, { solid: false }); A.b(0.6, 0.034, 0.16, 0, 0.017, 0, C.white, { solid: false }); },
  cabin(A, col = C.blue) { A.b(1.15, 2.2, 1.15, 0, 1.1, 0, col); A.b(1.25, 0.1, 1.25, 0, 2.25, 0, C.white); A.b(0.7, 1.8, 0.02, 0, 1.0, 0.585, 0xdfe9f7, { solid: false }); A.b(0.06, 0.12, 0.04, 0.26, 1.0, 0.6, C.metal, { solid: false }); A.c(0.06, 0.06, 0.4, -0.35, 2.5, -0.35, C.white, { solid: false }); },
  bench(A) { A.b(1.7, 0.06, 0.42, 0, 0.46, 0, C.wood); A.b(1.7, 0.3, 0.05, 0, 0.74, -0.2, C.wood, { rx: -0.15 }); for (const sx of [-1, 1]) { A.b(0.06, 0.46, 0.4, sx * 0.72, 0.23, 0, C.dark); A.rod([sx * 0.72, 0.46, -0.2], [sx * 0.72, 0.9, -0.25], 0.02, C.dark, { sq: true, solid: false }); } },
  cart(A, rnd = Math.random) {
    for (const y of [0.28, 0.98]) A.b(1.15, 0.03, 0.56, 0, y, 0, C.steel); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { A.c(0.016, 0.016, 1.2, sx * 0.55, 0.7, sz * 0.26, C.steel); A.c(0.07, 0.07, 0.04, sx * 0.5, 0.07, sz * 0.26, C.rubber, { rx: Math.PI / 2, solid: false }); }
    A.rod([-0.55, 1.3, -0.26], [-0.55, 1.3, 0.26], 0.016, C.orange); P.flightCase(A.at(0.1, 0.3, 0), 0.7, 0.36, 0.44, C.orange); A.b(0.5, 0.32, 0.05, 0.2, 1.17, -0.05, C.black, { rx: -0.12 }); A.b(0.44, 0.26, 0.02, 0.2, 1.17, -0.02, 0x7fd0ff, { rx: -0.12, glow: true });
    A.c(0.05, 0.055, 0.14, -0.3, 1.07, 0.1, 0x596275, { solid: false }); A.b(0.2, 0.1, 0.14, -0.28, 1.05, -0.12, POP[Math.floor(rnd() * POP.length)], { solid: false });
  },
  // open shelving: some cubbies full, the rest clear to fly through
  shelf(A, cols = 4, rows = 4, rnd = Math.random) {
    const cw = 0.62, ch = 0.52, d = 0.42, w = cols * cw, h = rows * ch;
    for (let i = 0; i <= cols; i++) A.b(0.035, h + 0.035, d, -w / 2 + i * cw, h / 2 + 0.06, 0, C.oak); for (let j = 0; j <= rows; j++) A.b(w + 0.035, 0.035, d, 0, 0.06 + j * ch, 0, C.oak); A.b(w, 0.06, d - 0.04, 0, 0.03, 0, C.dark, { solid: false });
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const r = rnd(), x = -w / 2 + (i + 0.5) * cw, y = 0.08 + j * ch;
      if (r < 0.3) continue;                                                                                    // left open
      if (r < 0.5) { const n = 3 + Math.floor(rnd() * 4); let bx = x - cw / 2 + 0.08; for (let k = 0; k < n; k++) { const t = 0.03 + rnd() * 0.04, bh = 0.26 + rnd() * 0.16; A.b(t, bh, 0.24, bx, y + bh / 2, 0, BOOK[Math.floor(rnd() * BOOK.length)], { solid: false }); bx += t + 0.004; } }   // books
      else if (r < 0.7) { A.b(0.4, 0.28, 0.3, x, y + 0.14, 0, C.card); A.b(0.42, 0.03, 0.06, x, y + 0.28, 0, 0xa6814e, { solid: false }); }
      else if (r < 0.85) { for (let k = 0; k < 3; k++) A.c(0.05, 0.055, 0.14 + rnd() * 0.1, x - 0.16 + k * 0.16, y + 0.1, 0.02, k % 2 ? C.black : 0x596275, { seg: 8, solid: false }); }   // lenses
      else { P.flightCase(A.at(x, y, 0), 0.48, 0.3, 0.32, POP[Math.floor(rnd() * POP.length)]); } }
  },
  whiteboard(A, rnd = Math.random) { for (const sx of [-1, 1]) { A.c(0.02, 0.02, 1.9, sx * 0.82, 0.95, 0, C.metal); A.rod([sx * 0.82, 0.04, -0.3], [sx * 0.82, 0.04, 0.3], 0.02, C.metal, { sq: true }); } A.b(1.66, 1.05, 0.04, 0, 1.3, 0, C.white); A.b(1.7, 0.04, 0.08, 0, 0.76, 0.03, C.metal, { solid: false });
    for (let i = 0; i < 6; i++) A.b(0.2 + rnd() * 0.7, 0.025, 0.004, (rnd() - 0.5) * 0.7, 0.95 + i * 0.13, 0.023, POP[i % 4], { rz: (rnd() - 0.5) * 0.12, solid: false }); for (let i = 0; i < 4; i++) A.b(0.11, 0.11, 0.004, 0.5 + (i % 2) * 0.14, 1.5 + Math.floor(i / 2) * 0.14, 0.024, [C.yellow, C.pink, 0x9fe3f5, C.yellow][i], { solid: false }); },
  backdrop(A, w = 2.7, col = 0xf4d6c9) { for (const sx of [-1, 1]) { A.c(0.022, 0.026, 2.7, sx * (w / 2 + 0.1), 1.35, 0, C.metal); for (let k = 0; k < 3; k++) { const a = k * TAU / 3; A.rod([sx * (w / 2 + 0.1), 0.5, 0], [sx * (w / 2 + 0.1) + Math.cos(a) * 0.45, 0.02, Math.sin(a) * 0.45], 0.016, C.metal); } }
    A.c(0.07, 0.07, w + 0.2, 0, 2.66, 0, col, { rz: Math.PI / 2, seg: 10 }); A.b(w, 2.6, 0.012, 0, 1.36, 0.02, col); A.b(w, 0.012, 1.9, 0, 0.012, 0.96, col, { solid: false }); },
  plant(A, h = 1.4, rnd = Math.random) {
    A.c(0.2, 0.15, 0.36, 0, 0.18, 0, rnd() < 0.5 ? C.pot : C.terracotta, { seg: 10 }); A.c(0.185, 0.185, 0.02, 0, 0.36, 0, 0x5a4034, { seg: 10, solid: false }); A.c(0.02, 0.03, h * 0.5, 0, 0.36 + h * 0.25, 0, PAL.trunk, { solid: false });
    const n = 6 + Math.floor(rnd() * 4), leaf = (p, nn) => (nn.y > 0.2 ? PAL.leafB : nn.y > -0.4 ? PAL.leafA : PAL.leafDark);
    for (let k = 0; k < n; k++) { const a = k / n * TAU + rnd(), t = 0.45 + rnd() * 0.55, r = 0.18 + rnd() * 0.22 * (1.2 - t); A.s(0.3 * h * (0.5 + rnd() * 0.3), Math.cos(a) * r * h, 0.36 + h * t * 0.85, Math.sin(a) * r * h, leaf, { ico: true, sy: 0.32, sx: 0.5, ry: -a, rz: 0.5 + rnd() * 0.5, solid: false }); }
  },
  beanbag(A, c = C.orange) { A.s(0.48, 0, 0.3, 0, c, { sy: 0.62 }); A.s(0.3, -0.12, 0.55, -0.08, c, { sy: 0.7, solid: false }); },
  boxes(A, rnd = Math.random) { let y = 0; const n = 1 + Math.floor(rnd() * 3); for (let k = 0; k < n; k++) { const w = 0.5 - k * 0.07, h = 0.3 + rnd() * 0.12; A.b(w, h, w * 0.8, (rnd() - 0.5) * 0.06, y + h / 2, 0, C.card, { ry: (rnd() - 0.5) * 0.5 }); A.b(w * 0.9, 0.012, 0.06, 0, y + h, 0, 0xa6814e, { ry: (rnd() - 0.5) * 0.5, solid: false }); y += h; } },
  rug(A, w = 3, d = 2, c = C.teal) { A.b(w, 0.014, d, 0, 0.007, 0, c, { solid: false }); A.b(w - 0.3, 0.016, d - 0.3, 0, 0.008, 0, C.cream, { solid: false }); A.b(w - 0.6, 0.018, d - 0.6, 0, 0.009, 0, c, { solid: false }); },
  balloons(A, n = 5, rnd = Math.random) { A.c(0.06, 0.08, 0.1, 0, 0.05, 0, C.dark, { solid: false }); for (let k = 0; k < n; k++) { const a = rnd() * TAU, r = 0.1 + rnd() * 0.3, y = 1.7 + rnd() * 0.9, x = Math.cos(a) * r, z = Math.sin(a) * r; A.rod([0, 0.1, 0], [x, y - 0.17, z], 0.004, C.white, { solid: false, seg: 3 }); A.s(0.17, x, y, z, POP[(k * 3 + 1) % POP.length], { sy: 1.18, solid: false }); } },
  // hanging things: origin at the fixing point overhead
  pendant(A, drop = 2, r = 0.34, c = C.white) { A.rod([0, 0, 0], [0, -drop + r * 0.6, 0], 0.008, C.black, { solid: false, seg: 4 }); A.c(r * 0.3, r, r * 0.8, 0, -drop + r * 0.2, 0, c, { seg: 12 }); A.s(r * 0.42, 0, -drop - r * 0.05, 0, C.warm, { glow: true }); },
  lantern(A, drop = 2, r = 0.45, c = C.paper, plain = false) { A.rod([0, 0, 0], [0, -drop + r, 0], 0.008, C.black, { solid: false, seg: 4 }); A.s(r, 0, -drop, 0, plain ? 0xfbfaf6 : c, { sy: plain ? 1.0 : 0.9, glow: plain }); if (plain) { A.c(r * 0.22, r * 0.22, 0.05, 0, -drop + r * 0.98, 0, C.black, { solid: false }); return; } for (const y of [-0.55, 0, 0.55]) A.t(r * Math.sqrt(1 - y * y * 0.9) * 1.005, 0.012, 0, -drop + y * r * 0.9, 0, C.orange, { rx: Math.PI / 2, solid: false, seg: 14 }); A.c(r * 0.3, r * 0.3, 0.06, 0, -drop + r * 0.9, 0, C.black, { solid: false }); A.s(r * 0.25, 0, -drop - r * 0.95, 0, C.orange, { solid: false }); },
  banner(A, w = 1.2, h = 3.4, c = C.orange) { A.rod([-w / 2 - 0.05, 0, 0], [w / 2 + 0.05, 0, 0], 0.02, C.dark); A.b(w, h, 0.02, 0, -h / 2, 0, c); A.b(w, h * 0.16, 0.024, 0, -h * 0.2, 0, C.cream, { solid: false }); A.b(w * 0.5, w * 0.5, 0.026, 0, -h * 0.58, 0, C.cream, { rz: Math.PI / 4, solid: false }); },
  hoop(A, R = 1.0, drop = 0.5, c = C.warm) { for (const s of [-1, 1]) A.rod([s * R * 0.5, 0, 0], [s * R * 0.5, -drop - R * 0.14, 0], 0.008, C.black, { solid: false, seg: 4 }); A.t(R, 0.05, 0, -drop - R, 0.035, c, { glow: true, seg: 28 }); A.t(R, 0.065, 0, -drop - R, 0, C.dark, { solid: false, seg: 24 }); },
  paperPlane(A, c = C.white) { A.b(0.34, 0.01, 0.5, 0, 0, 0, c, { rz: 0.25, solid: false }); A.b(0.34, 0.01, 0.5, 0, 0, 0, c, { rz: -0.25, solid: false }); A.b(0.01, 0.1, 0.46, 0, -0.05, 0, 0xdfe4ec, { solid: false }); },
  // roof plant
  acUnit(A) { A.b(1.1, 0.95, 0.95, 0, 0.6, 0, 0xe2e6ec); A.b(1.14, 0.06, 1.0, 0, 1.1, 0, C.steel, { solid: false }); A.c(0.36, 0.36, 0.03, 0.2, 0.62, 0.48, C.dark, { rx: Math.PI / 2, seg: 12, solid: false }); for (const sx of [-1, 1]) A.b(0.08, 0.12, 0.9, sx * 0.45, 0.06, 0, C.dark, { solid: false }); },
  dish(A) { A.c(0.04, 0.05, 0.9, 0, 0.45, 0, C.metal); A.c(0.55, 0.08, 0.22, 0, 1.0, 0.1, C.white, { rx: 0.9, seg: 14 }); A.rod([0, 1.0, 0.1], [0, 1.25, 0.42], 0.012, C.dark, { solid: false }); },
  vent(A) { A.c(0.16, 0.16, 0.9, 0, 0.45, 0, C.steel, { seg: 10 }); A.c(0.26, 0.2, 0.14, 0, 0.97, 0, C.dark, { seg: 10 }); },
  solar(A, n = 3) { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 1.75; A.b(1.65, 0.05, 1.05, x, 0.52, 0, 0x2a4f94, { rx: -0.42 }); A.b(1.55, 0.052, 0.02, x, 0.52, 0, 0x9fc0f0, { rx: -0.42, solid: false }); for (const sz of [-1, 1]) A.c(0.02, 0.02, 0.5 + sz * 0.2, x, 0.26 + sz * 0.1, sz * 0.4, C.metal, { solid: false }); } },
  mast(A, h = 4.5) { A.c(0.03, 0.05, h, 0, h / 2, 0, C.metal); for (const y of [0.6, 0.75, 0.9]) A.rod([-0.45, h * y, 0], [0.45, h * y, 0], 0.014, C.metal, { solid: false }); A.s(0.07, 0, h + 0.05, 0, C.red, { glow: true }); for (let k = 0; k < 3; k++) { const a = k * TAU / 3; A.rod([0, h * 0.7, 0], [Math.cos(a) * 1.6, 0.02, Math.sin(a) * 1.6], 0.006, C.dark, { solid: false, seg: 3 }); } },
};

// what sits on a desk
function clutter(A, rnd) {
  const r = rnd();
  if (r < 0.16) { A.c(0.04, 0.034, 0.09, 0, 0.045, 0, POP[Math.floor(rnd() * POP.length)], { seg: 8, solid: false }); A.t(0.026, 0.007, 0.05, 0.045, 0, C.white, { solid: false, seg: 8 }); }
  else if (r < 0.3) { let y = 0; const n = 2 + Math.floor(rnd() * 4); for (let k = 0; k < n; k++) { const t = 0.022 + rnd() * 0.03; A.b(0.2, t, 0.15, 0, y + t / 2, 0, POP[Math.floor(rnd() * POP.length)], { ry: (rnd() - 0.5) * 0.7, solid: false }); y += t; } }
  else if (r < 0.42) { A.c(0.07, 0.085, 0.02, 0, 0.01, 0, C.dark, { seg: 10, solid: false }); A.rod([0, 0.02, 0], [0.06, 0.3, 0], 0.008, C.dark, { solid: false }); A.rod([0.06, 0.3, 0], [-0.1, 0.42, 0], 0.008, C.dark, { solid: false }); A.c(0.03, 0.075, 0.09, -0.13, 0.4, 0, POP[Math.floor(rnd() * POP.length)], { rz: -0.7, seg: 8, solid: false }); A.s(0.03, -0.155, 0.375, 0, C.warm, { glow: true }); }
  else if (r < 0.55) { A.c(0.06, 0.045, 0.09, 0, 0.045, 0, C.terracotta, { seg: 8, solid: false }); const leaf = (p, n) => (n.y > 0 ? PAL.leafB : PAL.leafA); for (let k = 0; k < 5; k++) { const a = k * 1.26 + rnd(); A.s(0.09, Math.cos(a) * 0.05, 0.16 + rnd() * 0.08, Math.sin(a) * 0.05, leaf, { ico: true, sy: 0.4, sx: 0.5, ry: -a, rz: 0.7, solid: false }); } }
  else if (r < 0.64) { A.b(0.14, 0.09, 0.07, 0, 0.045, 0, C.black, { solid: false }); A.c(0.035, 0.04, 0.07, 0, 0.045, 0.07, 0x596275, { rx: Math.PI / 2, seg: 8, solid: false }); A.b(0.04, 0.02, 0.04, -0.04, 0.1, 0, C.orange, { solid: false }); }
  else if (r < 0.72) { A.c(0.04, 0.045, 0.13, 0, 0.065, 0, rnd() < 0.5 ? C.black : 0xf2f2ee, { seg: 8, solid: false }); A.c(0.046, 0.046, 0.02, 0, 0.1, 0, C.orange, { seg: 8, solid: false }); }
  else if (r < 0.8) { A.b(0.3, 0.014, 0.21, 0, 0.007, 0, 0xc9ccd3, { solid: false }); A.b(0.3, 0.2, 0.012, 0, 0.11, -0.11, 0xc9ccd3, { rx: -0.2, solid: false }); A.b(0.27, 0.17, 0.004, 0, 0.112, -0.102, 0x7fd0ff, { rx: -0.2, glow: true }); }
  else if (r < 0.87) { A.s(0.045, 0, 0.045, 0, C.yellow, { solid: false }); A.s(0.03, 0.01, 0.1, 0.02, C.yellow, { solid: false }); A.b(0.03, 0.012, 0.03, 0.02, 0.095, 0.05, C.orange, { solid: false }); }      // the duck
  else if (r < 0.94) { A.b(0.22, 0.14, 0.16, 0, 0.07, 0, C.card, { ry: rnd(), solid: false }); A.b(0.2, 0.004, 0.04, 0, 0.142, 0, 0xa6814e, { ry: rnd(), solid: false }); }
  else { A.c(0.03, 0.03, 0.2, 0, 0.1, 0, 0x7fd0ff, { seg: 8, solid: false }); A.c(0.015, 0.02, 0.03, 0, 0.215, 0, C.white, { seg: 6, solid: false }); }
}

// a string of lights or flags hung between two points (world metres), sagging
function festoon(K, a, b, sag, n, flags = false) {
  const A = part(K, new THREE.Matrix4()), pt = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  const seg = Math.max(6, Math.min(16, n)); for (let i = 0; i < seg; i++) A.rod(pt(i / seg), pt((i + 1) / seg), 0.02, C.black, { solid: false, seg: 3 });
  const ry = Math.atan2(b[0] - a[0], b[2] - a[2]) + Math.PI / 2;
  for (let i = 0; i < n; i++) { const p = pt((i + 0.5) / n);
    if (flags) A.c(0.001, 0.36, 0.7, p[0], p[1] - 0.36, p[2], POP[i % POP.length], { seg: 3, ry, rz: Math.PI, solid: false, sx: 1 });
    else { A.c(0.07, 0.07, 0.12, p[0], p[1] - 0.08, p[2], C.black, { solid: false, seg: 6 }); A.s(0.17, p[0], p[1] - 0.28, p[2], [C.warm, 0xffc98a, 0xfff6dc][i % 3], { glow: true }); } }
}

// ------------------------------------------------------------------------------------------------ build
// base: the building's collider before any of this is added (for finding floors, tabletops and free space)
// keep: [{ a: [u, v], b: [u, v], y0, y1, r }] plan-space lanes that scattered props must leave clear
export function buildDecor(G, col, base, keep = []) {
  const Y = LAY.plateau.y, H = SCALE.human, st = LAY.studio, s = SB.s, rnd = mulberry(2026);
  const kits = { out: new Kit('decorOut'), f1: new Kit('decorF1'), f2: new Kit('decorF2'), f3: new Kit('decorF3') };
  const PLAN = M(st.x - SB.L / 2 * s, Y, st.z - SB.W / 2 * s, 0, 0, 0, s);
  const out = (x, z, ry = 0, k = H, y = 0) => part(kits.out, M(x, Y + y, z, 0, ry, 0, k));                     // a prop outdoors, world metres
  const inn = (K, u, v, y, ry = 0, k = 1) => part(K, PLAN.clone().multiply(M(u, y, v, 0, ry, 0, k)));            // a prop indoors, plan metres
  const q = new THREE.Vector3();
  // is a column of radius r (real metres), from y0 to y1, free of the building and its own furniture?
  const free = (u, v, y0, y1, r) => {
    const rr = Math.min(r, (y1 - y0) / 2), n = Math.max(1, Math.ceil((y1 - y0) / (rr * 1.6))), ring = r - rr > 0.05 ? 6 : 0;
    for (let i = 0; i < n; i++) { const y = y0 + rr + (y1 - y0 - 2 * rr) * (n > 1 ? i / (n - 1) : 0.5);
      for (let k = -1; k < ring; k++) { const a = k * TAU / 6, d = k < 0 ? 0 : r - rr; plan(u + Math.cos(a) * d, v + Math.sin(a) * d, y, q); if (base.sphere(q, rr * s * 0.96)) return false; } }
    return true; };
  const surface = (u, v, yTop, max) => { plan(u, v, yTop, q); const h = base.down(q.x, q.y, q.z, max * s); return h === -Infinity ? null : (h - Y) / s; };
  const inLane = (u, v, y0, y1, r) => { for (const k of keep) { if (y1 < k.y0 || y0 > k.y1) continue; const ax = k.a[0], az = k.a[1], dx = k.b[0] - ax, dz = k.b[1] - az, l2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((u - ax) * dx + (v - az) * dz) / l2)); if (Math.hypot(u - ax - dx * t, v - az - dz * t) < r + k.r) return true; } return false; };

  // ============================================================================== outdoors: the unit's base camp
  // (round 4: fewer pieces, set square to the buildings, grouped by what they are for; the crane arm, the dolly
  //  carts, the hovering drone and the wind machines move — those are built in movers.js)
  const lw = LAY.lots[0], le = LAY.lots[1];
  // --- west lot: the van, the catering tent, bikes, the generator. The building's entrance is on its north side.
  P.van(out(16, -99.5, 0));
  { const A = out(16.5, -116.5); P.tent(A, 6.2, 3.0, 2.3, C.white, C.orange); P.foldTable(A.at(-1.25, 0, 0), 1.8, rnd); P.foldTable(A.at(1.25, 0, 0), 1.8, rnd); P.bench(A.at(-1.3, 0, 1.05)); P.bench(A.at(1.3, 0, -1.05, Math.PI)); }
  for (let i = 0; i < 5; i++) P.bike(out(9.5 + i * 2.5, -88.5, Math.PI / 2 + 0.2), [C.orange, C.dark, C.teal, C.cream, C.orange][i]);
  { const A = out(11, -86.6); A.rod([-1.2, 0.8, 0], [4.9, 0.8, 0], 0.03, C.metal); for (const x of [-1.2, 1.85, 4.9]) A.c(0.03, 0.03, 0.8, x, 0.4, 0, C.metal); }
  P.trailer(out(27.5, -90.5, 0)); P.caseStack(out(31.3, -94.6, Math.PI / 2), 3, rnd); P.caseStack(out(31.3, -98.6, Math.PI / 2), 2, rnd); P.pallet(out(21.5, -92, 0), rnd);
  P.cabin(out(34.5, -123.5, 0), C.teal); P.cabin(out(38.7, -123.5, 0), C.teal);   // v11: moved off the way in to the new front door (x 4.5-24)
  // --- the forecourt: video village by the gate, a soft box at each corner, the case tunnel, the crane, dolly track, the lighting truss
  { const A = out(50, -89.5, 0); P.tent(A, 3, 3, 2.3, C.orange, C.white); P.dirChair(A.at(-0.55, 0, 0.2, Math.PI), C.orange); P.dirChair(A.at(0.55, 0, 0.2, Math.PI), C.dark); P.cart(A.at(0, 0, 0.95, Math.PI), rnd); P.rug(A.at(0, 0, 0), 2.6, 2.4, C.teal); }
  for (const [x, z, ry] of [[40.5, -86.5, 0.8], [119.5, -86.5, -0.8], [119.5, -123.5, -2.35], [40.5, -123.5, 2.35]]) P.lightStand(out(x, z, ry), 3.0, 0);
  P.caseArch(out(100, -93, 0.3)); P.caseStack(out(64, -121.5, 0), 2, rnd); P.caseStack(out(107, -116, 0), 2, rnd);
  P.tripodCam(out(70.5, -89, Math.atan2(80 - 70.5, -104 + 89)));
  P.jibBase(out(JIB.x, JIB.z, 0));
  P.dollyTrack(out(TRACKS.plaza.x, TRACKS.plaza.z, 0), TRACKS.plaza.len);
  P.goalTruss(out(80, -120.5, 0), 6.6, 3.9);
  for (const [x, z] of [[38.5, -99], [38.5, -111], [121.5, -103], [121.5, -115]]) P.planterTree(out(x, z, 0), 3.4);
  // --- east lot: a film set being built — flats with a door and a window, lit from the front; scaffold, green screen, the test pad
  P.setWall(out(142, -101, 0)); P.lightStand(out(131.5, -94, Math.PI - 0.5), 3.0, 1); P.lightStand(out(151.5, -94, Math.PI + 0.5), 3.0, 1);
  P.scaffold(out(132.5, -116.5, 0), 3); P.greenScreen(out(147, -120, -0.25), 6, 3.6);
  P.landingPad(out(PAD.x, PAD.z)); P.pallet(out(153.2, -113.5, Math.PI / 2), rnd);
  // lamp posts round both lots, strung with lights
  const posts = (l, zs) => { const xs = [l.x0 + 1.5, (l.x0 + l.x1) / 2, l.x1 - 1.5], top = Y + 4.4 * H; for (const z of zs) { xs.forEach((x, i) => { if (i !== 1 || z > -100) P.lampPost(out(x, z, z > -100 ? -Math.PI / 2 : Math.PI / 2)); }); festoon(kits.out, [xs[0], top, z], [xs[2], top, z], 2.4, 11); } };
  posts(lw, [-85.5, -125]); posts(le, [-85.5, -125]);
  // roof plant, set on the slopes
  const roofY = (u, v) => surface(u, v, 17, 9), vents = [];
  for (const [fn, u, v, ry, k] of [[P.acUnit, 6, 16.4, 0, 1], [P.acUnit, 8.6, 16.4, 0, 1], [P.acUnit, 44.5, 16.2, 0.1, 1], [P.acUnit, 47, 16.2, 0, 1], [P.vent, 4, 5.5, 0, 1], [P.vent, 10.5, 15, 0, 1], [P.vent, 46, 4.5, 0, 1], [P.dish, 3.5, 13.8, 2.4, 1.3], [P.mast, 48.5, 10.3, 0, 1], [P.acUnit, 20, 17.6, 0, 1], [P.acUnit, 33, 17.6, 0, 1], [P.vent, 26.5, 18.2, 0, 1]]) {
    const y = roofY(u, v); if (y === null) continue; const A = inn(kits.out, u, v, y - 0.03, ry, k); if (fn !== P.mast && fn !== P.dish) A.b(1.5, 0.5, 1.4, 0, -0.1, 0, C.concrete); fn(A); if (fn === P.acUnit) vents.push(plan(u, v, y + 1.15, new THREE.Vector3())); }
  // v10: the three solar arrays that stood on the west slope are gone — the real roof has none there (结尾参考2 15:19–15:21), and the ending flies that slope
  for (const u of []) { const y = roofY(u, 3.2); if (y !== null) P.solar(inn(kits.out, u, 3.2, y + 0.05, Math.PI / 2), 3); }

  // ============================================================================== indoors
  const F = [SB.F1, SB.F2, SB.F3], KF = [kits.f1, kits.f2, kits.f3];
  // --- hand-placed: the atrium (timber floor on 2F, open to the roof monitor)
  { const K = kits.f2, top = 13.85;   // underside of the monitor
    // v5: the real atrium has no festoons, hoops or rugs (user: 中庭必须一比一). Only the "lantern array" the story needs stays, as what a
    // film crew would hang: plain white paper-ball softboxes on thin black cables, one even height, two neat rows under the ridge.
    let lanterns = 0; for (let u = 16.2; u < 35; u += 3.6) for (const v of [12.0, 13.9]) { const A = inn(K, u, v, top), drop = 3.6;
      if (inLane(u, v, top - drop - 0.7, top - drop + 0.7, 0.55) || !free(u, v, top - drop - 0.55, top - drop + 0.6, 0.45)) continue; lanterns++;
      P.lantern(A, drop, 0.5, C.paper, true); }
    console.log('[decor] atrium lanterns', lanterns);
    // camera crane reaching over the sofas, a dolly track along the east edge, studio kit at the ends
    P.jib(inn(K, 35.6, 14.4, SB.F2, Math.PI - 0.5), 4.6); P.dollyTrack(inn(K, TRACKS.atrium.u, TRACKS.atrium.v, SB.F2, 0), TRACKS.atrium.len);
  }
  // --- dressing the floors (round 4): not a scatter any more. Three kinds of thing, all set square to the building:
  //     groups that belong together (a shoot set, a lounge corner, a kit stack), furniture backed onto a wall,
  //     and a few plants. Far fewer pieces than before, with clear floor between them.
  const dens = G.Q.decor || 1;   // phones get a thinner dressing (the hand-placed pieces and the course stay the same)
  // where nothing may stand: the open timber floor the crew fight on (level 2), the stair landings, the lobby's way in
  const NO = [...START_CLEAR, [17.2, 9.6, 32.4, 15.9, 1], [0.3, 7.3, 5.1, 16.2, 0], [0.3, 7.3, 5.1, 14.0, 1], [0.4, 15.6, 6.9, 20.6, 0], [6.6, 16.0, 9.6, 20.6, 0], [5.8, 16.6, 9.6, 20.4, 1], [7.3, 15.4, 8.8, 17.8, 1], [38.8, 4.2, 44.2, 9.0, 0], [38.8, 4.2, 44.2, 9.0, 1], [38.8, 4.2, 44.2, 9.0, 2], [10.4, 3.1, 16.5, 4.9, 1], [10.4, 3.1, 16.5, 4.9, 2], [39.6, 10.3, 43.0, 13.7, 1]];   // v11: the way in is the new door on the stair's axis, the lift stands right of it (1F, 2F)
  const blocked = (u, v, r, fi) => NO.some((n) => n[4] === fi && u > n[0] - r && u < n[2] + r && v > n[1] - r && v < n[3] + r);
  const placed = [[], [], []], count = { groups: 0, wall: 0, plants: 0, clutter: 0 };
  const floorAt = (u, v, y) => { const f = surface(u, v, y + 0.45, 0.6); return f !== null && Math.abs(f - y) < 0.06; };
  const room = (fi, u, v, r, h, gap) => { const y = F[fi]; if (blocked(u, v, r, fi) || inLane(u, v, y, y + h, r + 0.3)) return false; if (!floorAt(u, v, y)) return false;
    for (const [du, dv] of [[r * 0.75, 0], [-r * 0.75, 0], [0, r * 0.75], [0, -r * 0.75]]) if (!floorAt(u + du, v + dv, y)) return false;
    if (placed[fi].some((p) => Math.hypot(p[0] - u, p[1] - v) < p[2] + r + gap)) return false; return free(u, v, y + 0.08, y + h, r); };
  const square = () => Math.floor(rnd() * 4) * Math.PI / 2;
  const a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  // the nearest wall within reach along the four plan directions: [direction index, distance]
  const wallNear = (u, v, y, reach) => { let best = null; for (let k = 0; k < 4; k++) { plan(u, v, y + 1.1, a1); plan(u + DIRS[k][0] * reach, v + DIRS[k][1] * reach, y + 1.1, a2); const t = base.segment(a1.x, a1.y, a1.z, a2.x, a2.y, a2.z); if (t < 1 && (!best || t * reach < best[1])) best = [k, t * reach]; } return best; };
  const GROUPS = {
    // a small shoot: paper backdrop, two lights on the subject's stool, the camera looking in
    shoot: [2.7, 2.9, (A) => { P.backdrop(A.at(0, 0, -1.6), 2.7, [0xf4d6c9, 0xcfe0f6, 0xd8ecd0][Math.floor(rnd() * 3)]); P.lightStand(A.at(-1.75, 0, 0.5, Math.atan2(1.75, -1.1)), 2.5, 0); P.lightStand(A.at(1.75, 0, 0.5, Math.atan2(-1.75, -1.1)), 2.4, 2); P.stool(A.at(0, 0, -0.5), C.wood); P.tripodCam(A.at(0, 0, 2.0, Math.PI), 1.4); P.appleBoxes(A.at(0.75, 0, 1.9), 2); }],
    // somewhere to sit: a rug, two bean bags, a box for a table, a plant
    lounge: [1.75, 1.3, (A) => { P.rug(A, 2.9, 2.3, C.teal); P.beanbag(A.at(-0.7, 0, 0.15), C.orange); P.beanbag(A.at(0.75, 0, -0.25), C.cream); P.appleBoxes(A.at(0.05, 0, 0.8), 2); P.plant(A.at(1.2, 0, 0.75), 1.3, rnd); }],
    // kit waiting to be used: two case stacks and the cart
    kit: [1.5, 1.8, (A) => { P.caseStack(A.at(-0.62, 0, -0.3), 2, rnd); P.caseStack(A.at(0.62, 0, -0.3), 3, rnd); P.cart(A.at(0, 0, 0.75), rnd); }],
  };
  // against a wall: [half width along the wall, depth, height, build, weight]
  const WALL = [[1.3, 0.42, 2.25, (A) => P.shelf(A, 4, 4, rnd), 5], [0.9, 0.62, 2.0, (A) => P.whiteboard(A, rnd), 2], [0.6, 0.62, 1.7, (A) => P.caseStack(A, 2 + Math.floor(rnd() * 2), rnd), 3], [0.4, 0.8, 1.9, (A) => P.plant(A, 1.4 + rnd() * 0.5, rnd), 4], [0.72, 0.6, 1.4, (A) => P.cart(A.at(0, 0, 0, Math.PI / 2), rnd), 1]];
  const wallW = WALL.reduce((a, t) => a + t[4], 0), pickWall = () => { let r = rnd() * wallW; for (const t of WALL) { r -= t[4]; if (r <= 0) return t; } return WALL[0]; };
  [[0, [['shoot', 4], ['kit', 3]], 13, 6], [1, [['lounge', 3], ['kit', 2]], 10, 6], [2, [['lounge', 3], ['kit', 2]], 8, 5]].forEach(([fi, groups, nWall, nPlant]) => {
    const y = F[fi], K = KF[fi], rndUV = () => [0.9 + rnd() * (SB.L - 1.8), 0.9 + rnd() * (SB.W - 1.8)];
    for (const [name, max] of groups) { const [r, h, fn] = GROUPS[name]; let n = 0;
      for (let t = 0; t < 140 && n < Math.round(max * dens); t++) { const [u, v] = rndUV(); if (fi === 2 && (v < 3.4 || v > 17.2)) continue; if (!room(fi, u, v, r, h, 1.1)) continue; placed[fi].push([u, v, r]); fn(inn(K, u, v, y, square())); n++; count.groups++; } }
    let n = 0;
    for (let t = 0; t < 420 && n < Math.round(nWall * dens); t++) {
      const [hw, dp, h, fn] = pickWall(), [u, v] = rndUV(); if (fi === 2 && h > 2.0 && (v < 3.4 || v > 17.2)) continue;
      const w = wallNear(u, v, y, 1.6); if (!w) continue; const [du, dv] = DIRS[w[0]], sh = w[1] - dp / 2 - 0.1, uu = u + du * sh, vv = v + dv * sh, tu = -dv, tv = du;
      if (blocked(uu, vv, hw, fi) || inLane(uu, vv, y, y + h, hw + 0.3)) continue;
      let ok = true; for (const k of [-0.75, 0, 0.75]) { const pu = uu + tu * hw * k, pv = vv + tv * hw * k; if (!floorAt(pu, pv, y) || !free(pu, pv, y + 0.08, y + h, dp / 2 + 0.04)) { ok = false; break; } const w2 = wallNear(pu, pv, y, dp / 2 + 0.6); if (!w2 || w2[0] !== w[0]) { ok = false; break; } } if (!ok) continue;   // the wall runs the whole width of the piece
      if (placed[fi].some((p) => Math.hypot(p[0] - uu, p[1] - vv) < p[2] + hw + 0.7)) continue;
      placed[fi].push([uu, vv, hw]); fn(inn(K, uu, vv, y, Math.atan2(-du, -dv))); n++; count.wall++;
    }
    n = 0; for (let t = 0; t < 200 && n < Math.round(nPlant * dens); t++) { const [u, v] = rndUV(); if (!room(fi, u, v, 0.42, 1.9, 1.6)) continue; placed[fi].push([u, v, 0.42]); P.plant(inn(K, u, v, y, rnd() * TAU), 1.2 + rnd() * 0.8, rnd); n++; count.plants++; }
  });
  // --- desks: one thing on about a third of the places, not a pile on each
  [0, 1, 2].forEach((fi) => {
    const y = F[fi], K = KF[fi], done = [];
    for (let u = 0.6; u < SB.L - 0.5; u += 0.34) for (let v = 0.6; v < SB.W - 0.5; v += 0.34) {
      if (rnd() > 0.3 * dens) continue; const uu = u + (rnd() - 0.5) * 0.2, vv = v + (rnd() - 0.5) * 0.2, top = surface(uu, vv, y + 1.02, 0.5); if (top === null) continue; const hh = top - y;
      if (hh < 0.66 || hh > 0.8) continue; if (surface(uu + 0.12, vv, y + 1.02, 0.5) === null || Math.abs(surface(uu + 0.12, vv, y + 1.02, 0.5) - top) > 0.02) continue; if (Math.abs((surface(uu, vv + 0.12, y + 1.02, 0.5) ?? -9) - top) > 0.02) continue;
      plan(uu, vv, top + 0.17, q); if (base.sphere(q, 0.11 * s)) continue;                                 // already something there (a monitor)
      if (done.some((d) => Math.hypot(d[0] - uu, d[1] - vv) < 0.7)) continue; done.push([uu, vv]);
      clutter(inn(K, uu, vv, top + 0.004, square() + (rnd() - 0.5) * 0.3, 1.15), rnd); count.clutter++;
    }
  });

  // ============================================================================== meshes and collision
  const meshes = [], glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  for (const k of Object.values(kits)) {
    if (k.g.i.length) { const m = new THREE.Mesh(k.g.build(), MAT.vc); m.name = k.name; m.castShadow = k === kits.out; m.receiveShadow = k === kits.out; meshes.push(m); }
    if (k.gl.i.length) { const m = new THREE.Mesh(k.gl.build(), glow); m.name = k.name + 'Glow'; meshes.push(m); }
  }
  // indoor kits go into the building's collider, the outdoor kit into its own
  const join = (list) => { let nv = 0, ni = 0; for (const k of list) { nv += k.g.p.length; ni += k.ci.length; } const pos = new Float32Array(nv), idx = new Uint32Array(ni); let pv = 0, pi = 0; for (const k of list) { pos.set(k.g.p, pv); const off = pv / 3; for (let i = 0; i < k.ci.length; i++) idx[pi + i] = k.ci[i] + off; pv += k.g.p.length; pi += k.ci.length; } return { pos, idx }; };
  const indoor = join([kits.f1, kits.f2, kits.f3]), outdoor = join([kits.out]);
  const tris = Object.values(kits).reduce((a, k) => a + (k.g.i.length + k.gl.i.length) / 3, 0);
  return { meshes, indoor, outdoor, vents, free, plan, stats: { tris, solid: (indoor.idx.length + outdoor.idx.length) / 3, ...count } };
}
