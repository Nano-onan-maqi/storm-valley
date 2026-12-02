// Detailed props for the main building (6# STORMBASE), modelled on what the two tours show: mesh task chairs, white bench desks
// with monitors, rounded "cloud" sofas, felt dome pendants, the darts and claw machines on the stair landing, the snack-shop mascot,
// drinks fridges, clothes rails, plants. Everything is built into a Kit (decor kits: no collision — the building adds invisible
// collision boxes for the big pieces), local +Z is the front of a prop unless noted.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { screenMat, sign } from './mats.js';

const cl = THREE.MathUtils.clamp;
// what is on the monitors: an editing timeline / a document, dim enough not to glow
let _scr = [];
const deskScreen = (k) => _scr[k] || (_scr[k] = sign('', { w: 256, h: 144, bg: k ? '#e9ecef' : '#1b1e24', glow: 0.55, layer: 1, floor: 0.5, draw: (c) => {
  if (k === 0) { c.fillStyle = '#2a2f38'; c.fillRect(0, 0, 256, 12); c.fillStyle = '#0d0f12'; c.fillRect(8, 18, 150, 70); c.fillStyle = '#39424f'; c.fillRect(166, 18, 82, 70); const cols = ['#3d7de0', '#39b98b', '#d9a23c', '#b2567c'];
    for (let r = 0; r < 4; r++) { let x = 8; for (let i = 0; i < 7; i++) { const w = 14 + ((i * 37 + r * 53) % 30); c.fillStyle = cols[(i + r) % 4]; c.fillRect(x, 96 + r * 11, w, 8); x += w + 3; if (x > 240) break; } } c.fillStyle = '#e7453f'; c.fillRect(120, 92, 2, 50); }
  else if (k === 1) { c.fillStyle = '#ffffff'; c.fillRect(30, 10, 196, 134); c.fillStyle = '#3a4048'; c.fillRect(44, 22, 110, 9); c.fillStyle = '#b7bdc6'; for (let i = 0; i < 9; i++) c.fillRect(44, 42 + i * 10, 120 + ((i * 47) % 50), 4); }
  else { c.fillStyle = '#23272e'; c.fillRect(0, 0, 256, 144); c.fillStyle = '#31363f'; c.fillRect(0, 0, 44, 144); c.fillStyle = '#8fd0a6'; for (let i = 0; i < 10; i++) c.fillRect(54 + ((i * 13) % 20), 12 + i * 12, 60 + ((i * 59) % 110), 5); } } }));
/** Box with rounded edges and corners (radius r), centred on the origin. */
export function rbox(w, h, d, r, s = 3) {
  r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3); let g = new THREE.BoxGeometry(w, h, d, s, s, s); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4);
  const p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3(), hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(cl(v.x, -hx, hx), cl(v.y, -hy, hy), cl(v.z, -hz, hz)); v.sub(c); if (v.lengthSq() > 1e-12) v.setLength(r); v.add(c); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
const put = (K, mat, g, x, y, z) => { g.translate(x, y, z); K.geo(mat, g); };
const ball = (K, mat, x, y, z, r, s = [1, 1, 1], ws = 12, hs = 8) => { const g = new THREE.SphereGeometry(r, ws, hs); g.scale(s[0], s[1], s[2]); put(K, mat, g, x, y, z); };
const tube = (K, mat, a, b, r, seg = 6) => K.rod(mat, a, b, r, seg);
/** quad drawn on both sides */
const q2 = (K, mat, a, b, c, d) => { K.quad(mat, a, b, c, d, { e: 99 }); K.quad(mat, b, a, d, c, { e: 99 }); };

/** Ergonomic mesh task chair (the white-framed, grey-mesh chairs all over the office). Faces local +Z. */
export function chairAt(K, M, x, y, z, ry = 0, mat = null) {
  const fab = mat || M.fabricGrey, fr = M.steelW;
  K.at({ p: [x, y, z], ry }, () => {
    put(K, fab, rbox(0.48, 0.07, 0.46, 0.03, 2), 0, 0.47, 0.02);
    // curved mesh back: four vertical strips on an arc, leaning back
    const n = 4, R = 0.46, pts = []; for (let i = 0; i <= n; i++) { const a = (i / n - 0.5) * 1.0; pts.push([Math.sin(a) * R, -0.21 - (Math.cos(a) - Math.cos(0.5)) * R]); }
    for (let i = 0; i < n; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1]; q2(K, fab, [x0, 0.6, z0], [x1, 0.6, z1], [x1, 1.06, z1 - 0.07], [x0, 1.06, z0 - 0.07]); }
    for (const s of [0, n]) { const [px, pz] = pts[s]; tube(K, fr, [px, 0.5, pz + 0.02], [px, 1.08, pz - 0.07], 0.014, 5); }
    tube(K, fr, [pts[0][0], 1.07, pts[0][1] - 0.07], [pts[n][0], 1.07, pts[n][1] - 0.07], 0.014, 5); tube(K, fr, [0, 0.44, -0.12], [0, 0.72, -0.27], 0.02, 5);
    for (const s of [-1, 1]) { tube(K, fr, [s * 0.25, 0.47, -0.02], [s * 0.27, 0.68, -0.02], 0.012, 5); K.box(fab, s * 0.27 - 0.035, 0.68, -0.13, s * 0.27 + 0.035, 0.7, 0.1, { e: 99 }); }
    K.cyl(M.silver, 0, 0.1, 0, 0.026, 0.44, { seg: 8 });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3, cx = Math.cos(a) * 0.3, cz = Math.sin(a) * 0.3; K.beam(fr, [0, 0.1, 0], [cx, 0.06, cz], 0.035, 0.028); ball(K, M.black, cx, 0.03, cz, 0.03, [1, 1, 1], 6, 4); }
  });
}
/** Monitor on a stand; the screen faces local +Z. kind: null = off (dark), else a screenMat picture. */
export function monitor(K, M, x, y, z, ry = 0, w = 0.62, kind = null) {
  const h = w * 0.58;
  K.at({ p: [x, y, z], ry }, () => { K.box(M.black, -w / 2, 0.14, -0.022, w / 2, 0.14 + h, 0, { e: 99 }); K.box(M.silver, -0.02, 0.0, -0.05, 0.02, 0.2, -0.022, { e: 99 }); K.box(M.silver, -0.11, 0, -0.1, 0.11, 0.012, 0.04, { e: 99 });
    const m = kind === null ? M.blackGloss : typeof kind === 'number' ? deskScreen(kind) : screenMat(kind, 1); K.quad(m, [-w / 2 + 0.012, 0.152, 0.007], [w / 2 - 0.012, 0.152, 0.007], [w / 2 - 0.012, 0.128 + h, 0.007], [-w / 2 + 0.012, 0.128 + h, 0.007], { e: 99, uv: [0, 0, 1, 1] }); });
}
/** White bench desk: slab top on white square-tube legs, monitor(s), keyboard, chair. Length along local X, the user sits on local +Z. */
export function desk(K, M, x, y, z, L = 1.6, D = 0.75, ry = 0, { top = null, leg = null, mon = 1, chair = true, seed = 0 } = {}) {
  const tm = top || M.steelW, lm = leg || M.steelW;
  K.at({ p: [x, y, z], ry }, () => {
    K.box(tm, -L / 2, 0.715, -D / 2, L / 2, 0.74, D / 2, { e: 99 });
    for (const sx of [-1, 1]) { const x0 = sx * (L / 2 - 0.07); for (const sz of [-1, 1]) K.box(lm, x0 - 0.02, 0, sz * (D / 2 - 0.07) - 0.02, x0 + 0.02, 0.715, sz * (D / 2 - 0.07) + 0.02, { e: 99 }); K.box(lm, x0 - 0.02, 0.675, -D / 2 + 0.07, x0 + 0.02, 0.715, D / 2 - 0.07, { e: 99 }); }
    K.box(lm, -L / 2 + 0.07, 0.55, -D / 2 + 0.06, L / 2 - 0.07, 0.675, -D / 2 + 0.075, { e: 99 });
    for (let i = 0; i < mon; i++) { const mx = (i - (mon - 1) / 2) * 0.68; monitor(K, M, mx, 0.74, -D / 2 + 0.2, 0, 0.62, (seed + i) % 3 === 2 ? null : (seed + i) % 3); }
    if (mon > 0) { K.box(M.fabricGrey, -0.2, 0.74, 0.02, 0.2, 0.752, 0.15, { e: 99 }); K.box(M.white, 0.27, 0.74, 0.05, 0.33, 0.762, 0.14, { e: 99 }); }
    if ((seed * 7 + 3) % 4 === 0) { K.cyl(M.white, -L / 2 + 0.22, 0.74, 0.1, 0.04, 0.84, { seg: 8 }); } else if ((seed * 5 + 1) % 4 === 0) { K.box(M.silver, L / 2 - 0.42, 0.74, 0.0, L / 2 - 0.12, 0.752, 0.2, { e: 99 }); }
    if (chair) chairAt(K, M, ((seed % 3) - 1) * 0.06, 0, D / 2 + 0.3, Math.PI + ((seed % 5) - 2) * 0.12);
  });
}
/** Rounded modular sofa ("cloud" sofa of the lounge areas). Length along local X, faces local +Z. */
export function sofa(K, M, x, y, z, L = 2.4, ry = 0, mat = null) {
  const c = mat || M.sofa, n = Math.max(1, Math.round(L / 0.85)), w = (L - 0.36) / n;
  K.at({ p: [x, y, z], ry }, () => { put(K, c, rbox(L, 0.3, 0.92, 0.1), 0, 0.2, 0);
    for (let i = 0; i < n; i++) { const cx = -L / 2 + 0.18 + (i + 0.5) * w; put(K, c, rbox(w - 0.02, 0.2, 0.62, 0.085), cx, 0.43, 0.12); put(K, c, rbox(w - 0.02, 0.44, 0.26, 0.11), cx, 0.6, -0.31); }
    for (const s of [-1, 1]) put(K, c, rbox(0.2, 0.46, 0.9, 0.09), s * (L / 2 - 0.1), 0.42, 0); });
}
/** Table: slab top; trestle legs when it is desk height, four short legs when it is a coffee table. */
export function table(K, M, x, y, z, L = 2.4, D = 1.1, ry = 0, top = null, h = 0.74) {
  const tm = top || M.steelW;
  K.at({ p: [x, y, z], ry }, () => { K.box(tm, -L / 2, h - 0.035, -D / 2, L / 2, h, D / 2, { e: 99 });
    if (h > 0.55) for (const sx of [-1, 1]) { const x0 = sx * (L / 2 - 0.32); K.beam(tm, [x0, h - 0.035, 0], [x0 - 0.0, 0, -D / 2 + 0.12], 0.05, 0.05); K.beam(tm, [x0, h - 0.035, 0], [x0, 0, D / 2 - 0.12], 0.05, 0.05); K.box(tm, x0 - 0.025, h - 0.09, -D / 2 + 0.1, x0 + 0.025, h - 0.035, D / 2 - 0.1, { e: 99 }); }
    else for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(tm, sx * (L / 2 - 0.07) - 0.025, 0, sz * (D / 2 - 0.07) - 0.025, sx * (L / 2 - 0.07) + 0.025, h - 0.035, sz * (D / 2 - 0.07) + 0.025, { e: 99 }); });
}
/** Grey pleated felt dome pendant with a warm lamp inside, hung from yTop. */
export function pendant(K, M, x, yTop, z, drop = 0.75, r = 0.42) {
  const y = yTop - drop, g = new THREE.SphereGeometry(r, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.72, 1); put(K, M.fabricGrey, g, x, y - r * 0.72, z);
  const gi = new THREE.SphereGeometry(r * 0.97, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2); gi.scale(1, 0.72, 1); gi.index.array.reverse(); gi.computeVertexNormals(); put(K, M.white, gi, x, y - r * 0.72, z);
  const d = new THREE.CircleGeometry(r * 0.55, 18); d.rotateX(Math.PI / 2); put(K, M.warm, d, x, y - r * 0.72 + 0.1, z); K.rod(M.black, [x, y, z], [x, yTop, z], 0.005, 4);
}
/** Fried-egg floor cushion at the foot of a slide. */
export function eggCushion(K, M, x, y, z, r = 0.72, yolk = null) {
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283 + 0.4, d = r * 0.48; ball(K, M.white, x + Math.cos(a) * d, y + 0.07, z + Math.sin(a) * d, r * 0.52, [1, 0.26, 1], 10, 6); }
  ball(K, M.white, x, y + 0.08, z, r * 0.6, [1, 0.24, 1], 12, 6); ball(K, yolk || M.carpetY, x + 0.05, y + 0.15, z - 0.03, r * 0.3, [1, 0.5, 1], 12, 8);
}
let _dart = null;
const dartTex = () => _dart || (_dart = sign('', { w: 256, h: 256, bg: '#111', draw: (c) => { const R = [118, 110, 72, 64, 14, 6], col = ['#222', '#c22', '#e8e0c8', '#2a8', '#2a8', '#c22']; for (let s = 0; s < 20; s++) { for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(128, 128); c.arc(128, 128, R[k], (s / 20) * 6.283, ((s + 1) / 20) * 6.283); c.closePath(); c.fillStyle = k % 2 ? (s % 2 ? '#1a8a4a' : '#c0282d') : (s % 2 ? '#ece4cc' : '#19191b'); c.fill(); } } c.beginPath(); c.arc(128, 128, 14, 0, 6.283); c.fillStyle = '#1a8a4a'; c.fill(); c.beginPath(); c.arc(128, 128, 6, 0, 6.283); c.fillStyle = '#c0282d'; c.fill(); void col; } }));
/** Electronic darts machine (stair landing, 2024). Faces local +Z. */
export function dartMachine(K, M, x, y, z, ry = 0) {
  K.at({ p: [x, y, z], ry }, () => { K.box(M.black, -0.33, 0, -0.26, 0.33, 2.2, 0.2, { e: 99 }); K.box(M.black, -0.36, 0.72, 0.2, 0.36, 0.9, 0.3, { e: 99 });
    K.quad(screenMat('ui', 1), [-0.26, 1.82, 0.208], [0.26, 1.82, 0.208], [0.26, 2.12, 0.208], [-0.26, 2.12, 0.208], { e: 99, uv: [0, 0, 1, 1] });
    K.quad(dartTex(), [-0.25, 1.18, 0.208], [0.25, 1.18, 0.208], [0.25, 1.68, 0.208], [-0.25, 1.68, 0.208], { e: 99, uv: [0, 0, 1, 1] });
    K.box(M.red, -0.24, 0.94, 0.19, 0.24, 1.1, 0.21, { e: 99 }); for (const s of [-1, 1]) K.box(M.skyblue, s * 0.335 - 0.012, 0.05, 0.19, s * 0.335 + 0.012, 2.15, 0.206, { e: 99 }); K.box(M.carpetB3, -0.45, 0.001, 0.3, 0.45, 0.006, 2.2, { e: 99 }); });
}
/** Claw machine: white cabinet, glass box of plush balls, blue light at the foot. Faces local +Z. */
export function clawMachine(K, M, x, y, z, ry = 0) {
  K.at({ p: [x, y, z], ry }, () => { K.box(M.white, -0.45, 0, -0.45, 0.45, 0.78, 0.45, { e: 99 }); K.box(M.cobalt, -0.4, 0.2, 0.44, 0.4, 0.6, 0.46, { e: 99 }); K.box(M.skyblue, -0.47, 0.0, -0.47, 0.47, 0.03, 0.47, { e: 99 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(M.white, sx * 0.43 - 0.02, 0.78, sz * 0.43 - 0.02, sx * 0.43 + 0.02, 1.72, sz * 0.43 + 0.02, { e: 99 }); K.box(M.white, -0.45, 1.72, -0.45, 0.45, 1.84, 0.45, { e: 99 });
    for (const [a, b] of [[[-0.43, 0.43], [0.43, 0.43]], [[0.43, 0.43], [0.43, -0.43]], [[0.43, -0.43], [-0.43, -0.43]], [[-0.43, -0.43], [-0.43, 0.43]]]) K.quad(M.glass, [a[0], 0.78, a[1]], [b[0], 0.78, b[1]], [b[0], 1.72, b[1]], [a[0], 1.72, a[1]], { e: 99 });
    for (let i = 0; i < 16; i++) { const a = i * 2.4, d = 0.1 + (i % 4) * 0.08; ball(K, [M.white, M.sofa, M.steelW, M.white][i % 4], Math.cos(a) * d, 0.86 + (i % 3) * 0.05, Math.sin(a) * d, 0.085, [1, 1, 1], 8, 6); }
    K.rod(M.silver, [0.05, 1.72, 0.0], [0.05, 1.42, 0.0], 0.008, 4); ball(K, M.silver, 0.05, 1.38, 0, 0.05, [1, 0.7, 1], 8, 5); K.box(M.line, -0.4, 1.7, -0.4, 0.4, 1.715, 0.4, { e: 99 }); });
}
/** The snack shop's mascot: a yellow pear with a chef's hat holding a hot dog, on a round white base. Faces local +Z. */
export function mascot(K, M, x, y, z, ry = 0) {
  K.at({ p: [x, y, z], ry }, () => { K.cyl(M.white, 0, 0, 0, 0.45, 0.1, { seg: 20 });
    ball(K, M.carpetY, 0, 0.56, 0, 0.42, [1, 1.02, 0.95], 16, 12); ball(K, M.carpetY, 0, 0.9, 0, 0.26, [1, 1, 0.95], 14, 10);
    K.cyl(M.white, 0, 1.05, 0, 0.25, 1.2, { seg: 16 }); ball(K, M.white, 0, 1.3, 0, 0.3, [1, 0.6, 1], 14, 8);
    for (const s of [-1, 1]) { ball(K, M.black, s * 0.13, 0.74, 0.36, 0.035, [1, 1.3, 0.5], 8, 6); ball(K, M.carpetY, s * 0.16, 0.14, 0.1, 0.1, [1, 0.6, 1.3], 8, 6); ball(K, M.carpetY, s * 0.42, 0.56, 0.08, 0.09, [1.4, 0.8, 0.8], 8, 6); }
    K.rod(M.sofaTan, [-0.62, 0.42, 0.14], [-0.5, 0.82, 0.14], 0.075, 8); K.rod(M.red, [-0.635, 0.36, 0.15], [-0.485, 0.88, 0.15], 0.045, 8); });
}
/** Glass-door drinks fridge set in a wall: black frame, lit shelves of bottles. Faces local +Z, w wide. */
export function fridge(K, M, x, y, z, ry = 0, w = 1.24, h = 2.05) {
  K.at({ p: [x, y, z], ry }, () => { K.box(M.black, -w / 2, 0, -0.5, w / 2, h, -0.44, { e: 99 }); K.box(M.black, -w / 2, 0, -0.5, -w / 2 + 0.04, h, 0.02, { e: 99 }); K.box(M.black, w / 2 - 0.04, 0, -0.5, w / 2, h, 0.02, { e: 99 }); K.box(M.black, -w / 2, h - 0.12, -0.5, w / 2, h, 0.02, { e: 99 }); K.box(M.black, -w / 2, 0, -0.5, w / 2, 0.14, 0.02, { e: 99 }); K.box(M.black, -0.02, 0.14, 0, 0.02, h - 0.12, 0.02, { e: 99 });
    K.box(M.panel, -w / 2 + 0.04, 0.14, -0.44, w / 2 - 0.04, h - 0.12, -0.42, { e: 99 });
    const cols = [M.red, M.carpetY, M.cobalt, M.white, M.green, M.orange];
    for (let j = 0; j < 5; j++) { const sy = 0.2 + j * 0.36; K.box(M.silver, -w / 2 + 0.04, sy - 0.015, -0.43, w / 2 - 0.04, sy, -0.06, { e: 99 }); for (let i = 0; i < 9; i++) { const bx = -w / 2 + 0.12 + i * ((w - 0.24) / 8); K.cyl(cols[(i + j * 2) % 6], bx, sy, -0.16, 0.034, sy + 0.2 + ((i + j) % 3) * 0.03, { seg: 6 }); } }
    K.quad(M.glass, [-w / 2 + 0.04, 0.14, 0.01], [w / 2 - 0.04, 0.14, 0.01], [w / 2 - 0.04, h - 0.12, 0.01], [-w / 2 + 0.04, h - 0.12, 0.01], { e: 99 }); for (const s of [-1, 1]) K.box(M.silver, s * 0.07 - 0.008, 0.9, 0.02, s * 0.07 + 0.008, 1.3, 0.04, { e: 99 }); });
}
/** Potted plant: white pot, a tuft of long dark-green leaves. */
export function plant(K, M, x, y, z, h = 1.2) {
  K.cyl(M.white, x, y, z, 0.17, y + 0.34, { seg: 12, rTop: 0.21 });
  for (let i = 0; i < 11; i++) { const a = i * 2.39996, t = 0.25 + (i % 4) * 0.12, l = h * (0.55 + (i % 3) * 0.2); const g = new THREE.SphereGeometry(0.5, 6, 5); g.scale(0.09, l, 0.03); g.translate(0, l * 0.5, 0); g.rotateZ(t); g.rotateY(a); put(K, i % 2 ? M.leaf3 : M.hedge, g, x, y + 0.3, z); }
}
/** Timber A-frame clothes rail with garments on hangers. The rail runs along local X. */
export function clothesRail(K, M, x, y, z, ry = 0, L = 1.8) {
  K.at({ p: [x, y, z], ry }, () => { K.rod(M.birch, [-L / 2, 1.62, 0], [L / 2, 1.62, 0], 0.02, 6);
    for (const s of [-1, 1]) { K.rod(M.birch, [s * L / 2, 0, -0.32], [s * L / 2, 1.64, 0], 0.022, 6); K.rod(M.birch, [s * L / 2, 0, 0.32], [s * L / 2, 1.64, 0], 0.022, 6); K.rod(M.birch, [s * L / 2, 0.5, -0.22], [s * L / 2, 0.5, 0.22], 0.015, 5); }
    const cols = [M.fabricGrey, M.sofa, M.white, M.beige, M.black, M.carpetB3]; const n = Math.round((L - 0.3) / 0.16);
    for (let i = 0; i < n; i++) { const gx = -L / 2 + 0.15 + i * 0.16, len = 0.62 + ((i * 7) % 4) * 0.12; put(K, cols[(i * 5) % 6], rbox(0.05, len, 0.42, 0.02, 1), gx, 1.54 - len / 2, 0); K.rod(M.silver, [gx, 1.56, 0], [gx, 1.62, 0], 0.004, 4); } });
}
/** Bicycle on its kickstand, wheels along local Z. col: frame material. */
export function bike(K, M, x, y, z, ry = 0, col = null) {
  const m = col || M.steelG;
  K.at({ p: [x, y, z], ry, rz: 0.07 }, () => { for (const sz of [-0.52, 0.52]) { const g = new THREE.TorusGeometry(0.33, 0.017, 6, 22); g.rotateY(Math.PI / 2); g.translate(0, 0.35, sz); K.geo(M.black, g); const r = new THREE.TorusGeometry(0.3, 0.008, 4, 22); r.rotateY(Math.PI / 2); r.translate(0, 0.35, sz); K.geo(M.silver, r); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI; K.rod(M.silver, [0, 0.35 - Math.sin(a) * 0.3, sz - Math.cos(a) * 0.3], [0, 0.35 + Math.sin(a) * 0.3, sz + Math.cos(a) * 0.3], 0.003, 3); } }
    const A = [0, 0.35, -0.52], B = [0, 0.35, 0.52], C = [0, 0.33, -0.02], S = [0, 0.86, -0.14], H = [0, 0.84, 0.4];
    K.beam(m, C, S, 0.03); K.beam(m, S, H, 0.03); K.beam(m, C, H, 0.034); K.beam(m, A, C, 0.022); K.beam(m, A, S, 0.018); K.beam(m, H, B, 0.026); K.beam(m, H, [0, 0.98, 0.36], 0.022);
    K.box(M.black, -0.06, 0.9, -0.28, 0.06, 0.94, -0.04, { e: 99 }); K.rod(M.black, [-0.24, 0.99, 0.36], [0.24, 0.99, 0.36], 0.012, 5); K.rod(M.silver, [0, 0.33, -0.02], [0.09, 0.2, 0.1], 0.012, 4); K.box(M.black, 0.07, 0.19, 0.05, 0.13, 0.21, 0.15, { e: 99 }); });
}
/** Wall of white parcel / equipment lockers with a violet glow and a kiosk screen (2F, 2024). Faces local +Z; L long. */
export function lockerWall(K, M, x, y, z, ry = 0, L = 3.2, h = 2.2) {
  K.at({ p: [x, y, z], ry }, () => { K.box(M.white, -L / 2, 0, -0.5, L / 2, h, 0, { e: 1 }); const nx = Math.round(L / 0.4), ny = 6, cw = L / nx, ch = (h - 0.16) / ny;
    for (let i = 0; i <= nx; i++) K.box(M.silver, -L / 2 + i * cw - 0.006, 0.08, 0, -L / 2 + i * cw + 0.006, h - 0.08, 0.008, { e: 99 }); for (let j = 0; j <= ny; j++) K.box(M.silver, -L / 2, 0.08 + j * ch - 0.006, 0, L / 2, 0.08 + j * ch + 0.006, 0.008, { e: 99 });
    K.box(M.skyblue, -L / 2, 0.0, 0.0, L / 2, 0.07, 0.02, { e: 99 }); K.box(M.skyblue, -L / 2, 0.08 + 2 * ch, 0.001, L / 2, 0.08 + 2 * ch + 0.03, 0.012, { e: 99 });
    const kx = -L / 2 + (Math.floor(nx / 2) + 0.5) * cw; K.box(M.black, kx - cw / 2 + 0.02, 0.08 + 3 * ch + 0.02, 0.009, kx + cw / 2 - 0.02, 0.08 + 5 * ch - 0.02, 0.014, { e: 99 }); K.quad(screenMat('ui', 1), [kx - cw / 2 + 0.04, 0.08 + 3.6 * ch, 0.015], [kx + cw / 2 - 0.04, 0.08 + 3.6 * ch, 0.015], [kx + cw / 2 - 0.04, 0.08 + 4.8 * ch, 0.015], [kx - cw / 2 + 0.04, 0.08 + 4.8 * ch, 0.015], { e: 99, uv: [0, 0, 1, 1] }); });
}
/** Small counter-top appliance (coffee machine / microwave / oven). */
export function appliance(K, M, x, y, z, ry = 0, kind = 0) {
  K.at({ p: [x, y, z], ry }, () => { if (kind === 0) { K.box(M.black, -0.16, 0, -0.22, 0.16, 0.42, 0.16, { e: 99 }); K.box(M.silver, -0.12, 0.0, 0.16, 0.12, 0.02, 0.26, { e: 99 }); K.box(M.silver, -0.05, 0.2, 0.16, 0.05, 0.3, 0.2, { e: 99 }); K.box(M.blackGloss, -0.1, 0.32, 0.15, 0.1, 0.39, 0.168, { e: 99 }); }
    else if (kind === 1) { K.box(M.white, -0.24, 0, -0.18, 0.24, 0.28, 0.18, { e: 99 }); K.box(M.blackGloss, -0.2, 0.04, 0.17, 0.1, 0.24, 0.188, { e: 99 }); K.box(M.silver, 0.13, 0.05, 0.17, 0.21, 0.23, 0.19, { e: 99 }); }
    else { K.box(M.red, -0.2, 0, -0.16, 0.2, 0.24, 0.16, { e: 99 }); K.box(M.blackGloss, -0.16, 0.04, 0.15, 0.16, 0.2, 0.168, { e: 99 }); } });
}
/** Wall-mounted flat screen: bezel + picture. The screen is in the local XY plane facing +Z, centred at (x, y, z). */
export function wallScreen(K, M, x, y, z, ry, w, h, kind = 'land') {
  K.at({ p: [x, y, z], ry }, () => { K.box(M.black, -w / 2, -h / 2, -0.045, w / 2, h / 2, 0, { e: 99 }); const m = kind ? screenMat(kind, 1) : M.blackGloss; K.quad(m, [-w / 2 + 0.03, -h / 2 + 0.03, 0.008], [w / 2 - 0.03, -h / 2 + 0.03, 0.008], [w / 2 - 0.03, h / 2 - 0.03, 0.008], [-w / 2 + 0.03, h / 2 - 0.03, 0.008], { e: 99, uv: [0, 0, 1, 1] }); });
}
