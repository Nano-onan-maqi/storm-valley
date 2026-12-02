// 3# leisure building — rebuilt from the floor-plan minimaps of the 2026-04 / 2026-06 tours (assets/10_video_floorplans/P_b3_*.jpg).
// T-shaped: a gabled two-storey hall 34.75 x 12.6 m with a single-storey flat-roofed wing (25 x 7.3 m) on its north side.
// The gabled roof runs 3 m past the west wall and covers the west porch / balcony (that is the longer roof on the orthophoto).
// Plan coordinates as on the 1F sheet: u = 0 (east wall, entrance lobby) .. 34.75 (west wall); v = 0 (south wall, windows) .. 12.6 (column
// line of the hall) .. 19.9 (north wall of the wing).  Sheet -> model: 1F  u = (x - 40) / 30.5, v = (y - 130) / 30.5;
// 2F (sheet turned 180 deg)  u = 34.75 - (x - 90) / 29.35, v = 12.27 - (y - 237) / 29.35.
// Levels: 1F +0.51 (plinth, so the lounge can sink 0.45 m) · 2F +4.20 · eave +7.20 · ridge +9.80.
import * as THREE from 'three';
import { Kit } from '../eng/kit.js';
import { roof, monitor, gableEnd, portals, desk, chairAt, sofa, table, rail, stair, w2 } from './parts.js';
import { sign, screenMat } from './mats.js';

const L = 34.75, W = 12.6, WN = 19.9, F1 = 0.51, F2 = 4.2, EV = 7.2, RG = 9.8, WG = [6.72, 31.6];
const CL = [2.3, 7.09, 11.88, 16.67, 21.46, 26.25, 31.04];                 // column lines (bays of 4.79 m)
const uv = (u, v) => [L / 2 - u, W / 2 - v];

export function buildB3(M) {
  const g = new THREE.Group(); g.name = 'B3'; const [cx, cz] = w2(376, 1132.5); g.position.set(cx, 0, cz); g.rotation.y = -(1.5 * Math.PI) / 180;
  const K = new Kit('b3shell', { e: 0.6, uv }), I = new Kit('b3in', { e: 0.55, uv }), D = new Kit('b3decor', { e: 99, uv, collide: false });
  const w2l = (axis, w, s0, s1, y0, y1, ops, out, inn, sgn) => { K.wall(out, axis, w + sgn * 0.085, s0, s1, y0, y1, 0.17, ops, { e: 1.6 }); K.wall(inn, axis, w - sgn * 0.085, s0, s1, y0, y1, 0.17, ops, { e: 0.6 }); };
  const Y1 = F1, Y2 = F2 - 0.02, H1 = F2 - 0.5, tz = (v) => W / 2 - v;

  // ================================================================================================ shell
  K.at({ p: [-1.5, 0, 0] }, () => roof(K, 'x', L / 2 + 1.5, W / 2, EV, RG, { top: M.roofL, under: M.ceil, e: 2, ei: 0.7, oh: 0.8 }));
  monitor(K, 'x', -16.5, 10.0, 8.6, W / 2, EV, RG, 10.6, { glass: M.glass, frame: M.steelW, top: M.roofL, under: M.ceil, bay: 2.2 });          // the raised lantern outlined on the orthophoto
  // east gable = entrance front: brushed metal, a tall glazed slot over the door into the two-storey lobby
  gableEnd(K, 'x', L / 2, 1, W / 2, EV, RG, { out: M.steelBr, in: M.wall, ops: [{ a: tz(4.3), b: tz(2.3), y0: 0, y1: 6.9 }, { a: tz(11.4), b: tz(8.6), y0: 4.9, y1: 6.9 }] });
  K.glaze(M.glass, M.frameDark, 'v', 0.15, 2.3, 4.3, 3.3, 6.9, { nx: 2, ny: 3 }); K.bx(M.steelBr, 0.02, 2.3, 3.1, 0.28, 4.3, 3.3, { e: 99 }); K.glaze(M.glass, M.frameDark, 'v', 0.15, 2.3, 2.8, F1, 3.1, { fw: 0.04 }); K.glaze(M.glass, M.frameDark, 'v', 0.15, 3.8, 4.3, F1, 3.1, { fw: 0.04 });
  K.glaze(M.glass, M.frameDark, 'v', 0.15, 8.6, 11.4, 4.9, 6.9, { nx: 2, ny: 2 });
  { const x = L / 2 + 0.03; K.quad(sign('3', { w: 128, h: 256, font: '700 170px Helvetica, Arial', color: '#f2f2f0' }), [x, 5.2, tz(5.2)], [x, 5.2, tz(6.0)], [x, 6.8, tz(6.0)], [x, 6.8, tz(5.2)], { e: 99, uv: [0, 0, 1, 1] });
    K.quad(sign('', { w: 256, h: 256, draw: (c) => { c.fillStyle = '#1a1b1d'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#fff'; c.font = '800 78px "Helvetica Neue", Arial'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('STORM', 22, 88); c.fillText('BASE', 22, 170); }, bg: '#1a1b1d' }), [x, 1.5, tz(4.7)], [x, 1.5, tz(5.6)], [x, 2.4, tz(5.6)], [x, 2.4, tz(4.7)], { e: 99, uv: [0, 0, 1, 1] }); }
  K.bx(M.stone, -1.8, 1.6, 0, 0, 5.0, F1, { e: 1 }); K.bx(M.stone, 0, 2.3, 0, 0.34, 4.3, F1, { e: 99 }); for (let i = 0; i < 2; i++) K.bx(M.stone, -2.4 + i * 0.3, 1.6, 0, -1.8, 5.0, 0.17 * (i + 1), { e: 1 });
  // west gable: door to the porch on 1F, door to the balcony on 2F (one slot, a spandrel at the floor)
  gableEnd(K, 'x', -L / 2, -1, W / 2, EV, RG, { out: M.brick, in: M.wall, ops: [{ a: tz(7.6), b: tz(5.5), y0: F1, y1: 6.6 }] });
  K.bx(M.brick, L - 0.3, 5.5, 3.0, L, 7.6, F2 + 0.02, { e: 1 }); K.glaze(M.glass, M.frameDark, 'v', L - 0.15, 5.5, 6.0, F1, 3.0, { fw: 0.04 }); K.glaze(M.glass, M.frameDark, 'v', L - 0.15, 7.1, 7.6, F1, 3.0, { fw: 0.04 });
  K.glaze(M.glass, M.frameDark, 'v', L - 0.15, 5.5, 6.0, F2 + 0.02, 6.6, { fw: 0.04 }); K.glaze(M.glass, M.frameDark, 'v', L - 0.15, 7.1, 7.6, F2 + 0.02, 6.6, { fw: 0.04 }); K.glaze(M.glass, M.frameDark, 'v', L - 0.15, 6.0, 7.1, F2 + 2.3, 6.6, { fw: 0.04 });
  // west porch (1F vestibule 4.6 x 3.9 on the plinth) carrying the 2F balcony, under the roof overhang
  { const a = L, b = L + 2.6, c = 4.6, d = 8.5; K.bx(M.stone, a, c, 0, b + 1.6, d, F1, { e: 1 }); for (let i = 0; i < 2; i++) K.bx(M.stone, b + 1.6, c, 0, b + 2.2 - i * 0.3, d, 0.17 * (2 - i), { e: 1 });
    K.bx(M.ceil, a, c - 0.1, F2 - 0.3, b, d + 0.1, F2, { e: 0.8 }); for (const v of [c, d]) for (const u of [b - 0.12]) K.bx(M.steelW, u - 0.1, v - 0.1, F1, u + 0.1, v + 0.1, F2 - 0.3, { e: 1.5 });
    I.floor(M.micro, a - 0.3, c, b, d, F2 + 0.004, { e: 0.6 }); rail(I, M, I.P(a, c, F2), I.P(b, c, F2)); rail(I, M, I.P(b, c, F2), I.P(b, d, F2)); rail(I, M, I.P(b, d, F2), I.P(a, d, F2)); }
  // long walls. South: one window per bay on each floor. North of the hall: solid ends, open between the columns to the wing; windows above the wing roof.
  const bayOps = (y0, y1) => { const o = [], c = [0, ...CL, L]; for (let i = 0; i < c.length - 1; i++) if (c[i + 1] - c[i] > 3) o.push({ a: c[i] + 0.7, b: c[i + 1] - 0.7, y0, y1 }); return o; };
  const s1 = bayOps(1.35, 3.85), s2 = bayOps(4.85, 6.85), n2 = bayOps(5.5, 6.85);
  w2l('u', 0.17, 0, L, 0, EV, s1.concat(s2), M.brick, M.wall, -1); for (const q of s1.concat(s2)) K.glaze(M.glass, M.frameDark, 'u', 0.17, q.a, q.b, q.y0, q.y1, { nx: 3, ny: q.y1 < 4 ? 3 : 2, fw: 0.045, inner: M.steelW, os: -1 });
  w2l('u', W - 0.17, 0, WG[0], 0, 5.0, [], M.brick, M.wall, 1); w2l('u', W - 0.17, WG[1], L, 0, 5.0, [], M.brick, M.wall, 1); w2l('u', W - 0.17, 0, L, 5.0, EV, n2, M.brick, M.wall, 1);
  for (const q of n2) K.glaze(M.glass, M.frameDark, 'u', W - 0.17, q.a, q.b, q.y0, q.y1, { nx: 3, ny: 1, fw: 0.045, inner: M.steelW, os: 1 });
  portals(K, 'x', [0.5, ...CL, L - 0.5].map((u) => L / 2 - u), W / 2, EV, RG, { mat: M.steelW, cw: 0.34, inset: 0.5, purlins: [3.0], y0: 0 });
  // wing: brick walls with a window between 2.4 m piers, door on the north side, flat roof at +5.0
  { const [a, b] = WG, ops = []; for (let u = a + 0.9; u + 1.7 < b; u += 2.4) if (u + 1.7 < 12.2 || u > 14.0) ops.push({ a: u, b: u + 1.7, y0: 1.4, y1: 3.9 });
    ops.push({ a: 12.4, b: 13.8, y0: F1, y1: 3.0 });
    w2l('u', WN - 0.17, a, b, 0, 5.0, ops, M.brick, M.wall, 1); for (const q of ops) if (q.y0 > 1) K.glaze(M.glass, M.frameDark, 'u', WN - 0.17, q.a, q.b, q.y0, q.y1, { nx: 2, ny: 2, fw: 0.045, inner: M.steelW, os: 1 });
    w2l('v', a + 0.17, W - 0.34, WN, 0, 5.0, [], M.brick, M.wall, -1); w2l('v', b - 0.17, W - 0.34, WN, 0, 5.0, [], M.brick, M.wall, 1);
    K.bx(M.roof, a - 0.2, W - 0.1, 4.75, b + 0.2, WN + 0.2, 5.0, { e: 2, skip: 'ny' }); I.ceil(M.ceil, a + 0.34, W - 0.6, b - 0.34, WN - 0.34, 4.6, { e: 0.6 }); w2l('u', W - 0.17, a, b, H1, 5.0, [], M.wall, M.wall, 1);
    K.bx(M.stone, 12.2, WN, 0, 14.0, WN + 1.2, F1, { e: 1 }); K.bx(M.stone, 12.2, WN + 1.2, 0, 14.0, WN + 1.5, 0.26, { e: 1 }); }

  // ================================================================================================ 1F floor, sunken lounge
  const PIT = [9.4, 1.8, 24.1, 9.7], d = 0.45;
  const fl = (m, u0, v0, u1, v1, y = Y1) => I.bx(m, u0, v0, y - 0.5, u1, v1, y, { e: 0.6, skip: 'ny' });
  fl(M.micro, 0.34, 0.34, PIT[0], W); fl(M.micro, PIT[2], 0.34, L - 0.34, W); fl(M.micro, PIT[0], 0.34, PIT[2], PIT[1]); fl(M.micro, PIT[0], PIT[3], PIT[2], W); fl(M.micro, WG[0] + 0.34, W, WG[1] - 0.34, WN - 0.34);
  for (let i = 0; i < 3; i++) { const o = i * 0.4, n = o + 0.4, y = Y1 - (i + 1) * (d / 3), [a, b, c, e] = PIT;
    if (i === 2) { I.bx(M.green, a + o, b + o, y - 0.3, c - o, e - o, y, { e: 0.6, skip: 'ny' }); break; }
    I.bx(M.green, a + o, b + o, y - 0.3, c - o, b + n, y, { e: 0.6, skip: 'ny' }); I.bx(M.green, a + o, e - n, y - 0.3, c - o, e - o, y, { e: 0.6, skip: 'ny' });     // a ring per tread
    I.bx(M.green, a + o, b + n, y - 0.3, a + n, e - n, y, { e: 0.6, skip: 'ny' }); I.bx(M.green, c - n, b + n, y - 0.3, c - o, e - n, y, { e: 0.6, skip: 'ny' }); }
  for (const [a, b] of [[[PIT[0], PIT[1]], [PIT[2], PIT[1]]], [[PIT[2], PIT[1]], [PIT[2], PIT[3]]], [[PIT[2], PIT[3]], [PIT[0], PIT[3]]], [[PIT[0], PIT[3]], [PIT[0], PIT[1]]]]) I.bx(M.green, Math.min(a[0], b[0]) - 0.001, Math.min(a[1], b[1]) - 0.001, Y1 - 0.15, Math.max(a[0], b[0]) + 0.001, Math.max(a[1], b[1]) + 0.001, Y1 + 0.002, { e: 99 });
  const YP = Y1 - d;
  // white modular sofas in two groups, low birch tables, acoustic sails at the corners (tour 2026-04 opening shot)
  for (const [u, v, ry, l] of [[13.0, 4.3, Math.PI, 3.6], [11.4, 5.9, -Math.PI / 2, 2.2], [13.4, 7.6, 0, 2.6], [19.6, 4.3, Math.PI, 3.2], [21.6, 5.9, Math.PI / 2, 2.2], [19.2, 7.6, 0, 2.6]]) { const p = I.P(u, v); sofa(D, M, p[0], YP, p[2], l, ry, M.white); }
  for (const [u, v] of [[13.2, 5.9], [19.6, 5.9]]) { const p = I.P(u, v); table(D, M, p[0], YP, p[2], 0.9, 0.9, 0, M.birch, 0.4); }
  for (const [u, v, ry] of [[8.6, 1.5, 0.5], [8.6, 9.9, -0.6], [24.8, 1.4, 2.6], [24.8, 10.0, -2.5]]) { const p = I.P(u, v); sail(D, M, p[0], Y1, p[2], ry); }
  // board-game table, then the screen wall: 163" MicroLED flanked by lit pale-oak shelving, facing the lounge
  { const p = I.P(26.4, 5.75); table(D, M, p[0], Y1, p[2], 3.8, 1.3, 0, M.birch); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const q = I.P(26.4 + s * 1.05, 4.3 + i * 0.97); chairAt(D, M, q[0], Y1, q[2], s > 0 ? 0 : Math.PI, M.birch); } }
  { const u = 28.7, vc = 5.75; I.bx(M.wall, u, PIT[1], Y1, u + 0.5, PIT[3], H1, { e: 0.6 });
    D.bx(M.black, u - 0.04, vc - 1.84, Y1 + 0.78, u, vc + 1.84, Y1 + 2.9); D.quad(screenMat('land', 1), D.P(u - 0.046, vc - 1.8, Y1 + 0.82), D.P(u - 0.046, vc + 1.8, Y1 + 0.82), D.P(u - 0.046, vc + 1.8, Y1 + 2.84), D.P(u - 0.046, vc - 1.8, Y1 + 2.84), { uv: [0, 0, 1, 1] });
    for (const v0 of [PIT[1] + 0.1, vc + 2.0]) { for (let j = 0; j < 6; j++) I.bx(M.oak, u - 0.35, v0, Y1 + 0.2 + j * 0.5, u, v0 + 1.9, Y1 + 0.24 + j * 0.5, { e: 99 }); for (let i = 0; i < 4; i++) I.bx(M.oak, u - 0.35, v0 + i * 0.62, Y1 + 0.2, u, v0 + i * 0.62 + 0.03, Y1 + 2.74, { e: 99 });
      I.bx(M.warm, u - 0.02, v0, Y1 + 0.2, u - 0.005, v0 + 1.9, Y1 + 2.74, { e: 99 });
      for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if ((i + j) % 2) { const q = I.P(u - 0.18, v0 + 0.32 + i * 0.62); D.box([M.sofa, M.cobalt, M.orange, M.leaf2][(i + j) % 4], q[0] - 0.1, Y1 + 0.26 + j * 0.5, q[2] - 0.16, q[0] + 0.1, Y1 + 0.52 + j * 0.5, q[2] + 0.16); } } }
  // coffered white ceiling with luminous panels over the hall
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) I.bx(M.softbox, 8.4 + i * 4.0, 2.2 + j * 4.4, H1 - 0.03, 11.2 + i * 4.0, 5.2 + j * 4.4, H1 - 0.01, { e: 1, skip: 'py' });
  for (let i = 0; i <= 5; i++) I.bx(M.ceil, 7.8 + i * 4.0 - 0.1, 1.2, H1 - 0.3, 7.8 + i * 4.0 + 0.1, 11.4, H1, { e: 1.5 });
  // --- bar between the three columns of the hall line: lit white counter with a green top, STORM BASE letter panels behind, servery to the north
  { const b0 = CL[2] + 0.3, b1 = CL[4] - 0.3, cm = CL[3], vw = 13.5;
    for (const [a, b] of [[b0, cm - 0.3], [cm + 0.3, b1]]) { I.bx(M.softbox, a, 11.75, Y1 + 0.06, b, 12.35, Y1 + 1.02, { e: 1 }); I.bx(M.green, a - 0.05, 11.7, Y1 + 1.02, b + 0.05, 12.4, Y1 + 1.08, { e: 99 }); I.bx(M.green, a, 11.72, Y1, b, 12.38, Y1 + 0.06, { e: 99 });
      I.bx(M.steelW, a, 14.1, Y1, b, 14.7, Y1 + 0.92, { e: 1 }); I.bx(M.birch, a - 0.04, 14.06, Y1 + 0.92, b + 0.04, 14.74, Y1 + 0.97, { e: 99 }); }
    I.bx(M.fabricGrey, b0 - 0.3, vw, Y1, b1 + 0.3, vw + 0.08, 3.5, { e: 0.8 });
    'STORMBASE'.split('').forEach((ch, i) => { const uc = b1 - 0.35 - i * ((b1 - b0 - 0.7) / 8), a = I.P(uc + 0.45, vw - 0.035, 0), b = I.P(uc - 0.45, vw - 0.035, 0); I.bx(M.steelBr, uc - 0.5, vw - 0.03, 1.9, uc + 0.5, vw, 3.4, { e: 99 });
      I.quad(sign(ch, { w: 128, h: 192, font: '800 150px "Helvetica Neue", Arial', color: '#17181a' }), [a[0], 2.0, a[2]], [b[0], 2.0, b[2]], [b[0], 3.3, b[2]], [a[0], 3.3, a[2]], { e: 99, uv: [0, 0, 1, 1] }); });
    I.bx(M.steelW, b0, vw - 0.5, Y1, b1, vw - 0.04, Y1 + 0.9, { e: 1 }); for (let i = 0; i < 14; i++) { const p = I.P(b0 + 0.5 + i * 0.62, vw - 0.28); D.cyl([M.glassGreen, M.black, M.champagne, M.steelBr][i % 4], p[0], Y1 + 0.9, p[2], 0.04, Y1 + 1.16 + (i % 3) * 0.05, { seg: 6 }); }
    I.bx(M.line, b0, 11.73, Y1 + 0.07, b1, 11.75, Y1 + 0.12, { e: 99 }); for (const a of [b0 + 1, cm + 1.3]) I.bx(M.panel, a, 12.6, 3.2, a + 2.2, 12.7, 3.22, { e: 1, skip: 'py' }); }
  // --- dining in the wing, U-shaped round the bar: booths on the east and west walls, four-tops under the north windows, kitchen at the west end
  { const KW = 26.1; I.wall(M.wall, 'v', KW, W, WN - 0.34, Y1, 4.6, 0.14, [{ a: 13.4, b: 14.4, y0: Y1, y1: Y1 + 2.2 }], { e: 0.6 });
    for (const [ub, ut, sg] of [[WG[0] + 0.36, WG[0] + 1.75, 1], [KW - 0.5, KW - 1.55, -1]]) { I.bx(M.sofaTan, ub, 13.2, Y1, ub + 0.5 * 1, 19.3, Y1 + 0.45, { e: 1 }); I.bx(M.birch, sg > 0 ? ub : ub + 0.38, 13.2, Y1 + 0.45, sg > 0 ? ub + 0.12 : ub + 0.5, 19.3, Y1 + 1.15, { e: 1 });
      for (let k = 0; k < 2; k++) { const a = I.P(sg > 0 ? ub + 0.2 : ub + 0.3, 13.3, Y1 + 0.66 + k * 0.22), b = I.P(sg > 0 ? ub + 0.2 : ub + 0.3, 19.2, Y1 + 0.66 + k * 0.22); D.rod(M.orange, a, b, 0.1, 8); }
      for (let i = 0; i < 6; i++) { const p = I.P(ut, 13.8 + i * 1.0); const gq = new THREE.CylinderGeometry(0.42, 0.42, 0.04, 20); gq.translate(p[0], Y1 + 0.74, p[2]); D.geo(M.birch, gq); D.cyl(M.steelW, p[0], Y1, p[2], 0.04, Y1 + 0.72, { seg: 8 });
        if (i % 2 === 0) { const q = I.P(ut + sg * 0.75, 13.8 + i * 1.0); chairAt(D, M, q[0], Y1, q[2], sg > 0 ? Math.PI / 2 : -Math.PI / 2, M.birch); } } }
    for (const u of [10.4, 15.6, 17.9, 20.2, 22.5]) { const p = I.P(u, 18.2); table(D, M, p[0], Y1, p[2], 1.2, 1.5, 0, M.birch); for (const [du, dv, ry] of [[-0.35, -1.05, Math.PI], [0.35, -1.05, Math.PI], [-0.35, 1.0, 0], [0.35, 1.0, 0]]) { const q = I.P(u + du, 18.2 + dv); chairAt(D, M, q[0], Y1, q[2], dv > 0 ? 0 : Math.PI, M.birch); void ry; } }
    for (let i = 0; i < 6; i++) I.bx(M.panel, 8.2 + i * 3.1, 16.2, 4.57, 10.4 + i * 3.1, 17.0, 4.59, { e: 1, skip: 'py' }); I.bx(M.leaf3, 9.6, 15.3, Y1, 23.6, 15.6, Y1 + 0.5, { e: 99 }); }
  // --- west end: washrooms either side of the passage to the porch door
  I.wall(M.wall, 'v', 31.15, 0.34, 4.6, Y1, H1, 0.14, [{ a: 2.6, b: 3.6, y0: Y1, y1: Y1 + 2.2 }], { e: 0.6 }); I.wall(M.wall, 'v', 31.15, 8.5, W - 0.34, Y1, H1, 0.14, [{ a: 9.5, b: 10.5, y0: Y1, y1: Y1 + 2.2 }], { e: 0.6 });
  I.wall(M.wall, 'u', 4.6, 31.15, L - 0.3, Y1, H1, 0.12, [], { e: 0.6 }); I.wall(M.wall, 'u', 8.5, 31.15, L - 0.3, Y1, H1, 0.12, [], { e: 0.6 });
  for (const [v0, v1] of [[0.4, 4.5], [8.6, W - 0.4]]) { I.bx(M.steelW, 34.0, v0 + 0.3, Y1, 34.4, v1 - 0.3, Y1 + 0.85, { e: 1 }); I.bx(M.warm, 34.41, v0 + 0.4, Y1 + 1.0, 34.43, v1 - 0.4, Y1 + 1.06, { e: 99 }); for (let i = 0; i < 2; i++) I.bx(M.steelBr, 31.9 + i * 1.0, v0, Y1, 31.94 + i * 1.0, v0 + 1.5, Y1 + 2.1, { e: 99 }); I.bx(M.line, 31.6, (v0 + v1) / 2 - 0.05, H1 - 0.02, 34.2, (v0 + v1) / 2 + 0.05, H1 - 0.005, { e: 99, skip: 'py' }); }
  I.bx(M.panel, 31.6, 6.1, H1 - 0.02, 34.3, 7.0, H1 - 0.005, { e: 1, skip: 'py' });
  // --- east end: two-storey entrance lobby (SE), lift with a stair wrapped round it (NE)
  const CORE = [1.9, 6.9, 7.3, W - 0.34], LIFT = [3.6, 8.4, 5.7, 10.5], RUN = 0.29, yL = Y1 + (Y2 - Y1) / 2, vL = CORE[1] + 11 * RUN;
  I.glaze(M.glass, M.steelW, 'v', 7.09, 0.6, 3.6, Y1, 3.0, { nx: 2, ny: 1, fw: 0.04 }); I.bx(M.steelW, 7.03, 0.5, 3.0, 7.15, 5.6, 3.12, { e: 2 });
  I.wall(M.wall, 'v', CORE[2] + 0.08, CORE[1], W - 0.34, Y1, Y2 + 1.1, 0.14, [], { e: 0.6 });
  { const a = I.P(CORE[2] - 0.75, CORE[1]), b = I.P(CORE[0] + 0.75, vL); stair(I, M.micro, M.steelW, a[0], Y1, a[2], Math.PI / 2, 1.5, yL, { run: RUN }); stair(I, M.micro, M.steelW, b[0], yL, b[2], -Math.PI / 2, 1.5, Y2, { run: RUN });
    for (const [u0, v0, u1, v1] of [[CORE[0], vL, LIFT[0] - 0.1, CORE[3]], [LIFT[2] + 0.1, vL, CORE[2], CORE[3]], [LIFT[0] - 0.1, LIFT[3] + 0.06, LIFT[2] + 0.1, CORE[3]]]) I.bx(M.micro, u0, v0, yL - 0.2, u1, v1, yL, { e: 0.6 });
    const [p, q, r, s] = LIFT, top = Y2 + 2.9, fr = M.steelW; for (const [u, v] of [[p, q], [p, s], [r, q], [r, s]]) I.bx(fr, u - 0.06, v - 0.06, Y1, u + 0.06, v + 0.06, top, { e: 1.5 });
    const pane = (A, B) => { const a2 = I.P(A[0], A[1]), b2 = I.P(B[0], B[1]); I.quad(M.glass, [a2[0], Y1, a2[2]], [b2[0], Y1, b2[2]], [b2[0], top, b2[2]], [a2[0], top, a2[2]], { e: 99 }); };
    pane([p, q], [p, s]); pane([r, q], [r, s]); pane([p, s], [r, s]); pane([p, q], [p + 0.5, q]); pane([r - 0.5, q], [r, q]); I.bx(fr, p, q, top, r, s, top + 0.1, { e: 2 }); I.bx(M.steelBr, p + 0.1, q + 0.1, Y1, r - 0.1, s - 0.1, Y1 + 0.03, { e: 99 });
    for (const y of [Y2 - 0.3, top - 0.12]) { I.bx(fr, p, q - 0.05, y, r, q + 0.05, y + 0.12, { e: 99 }); I.bx(fr, p, s - 0.05, y, r, s + 0.05, y + 0.12, { e: 99 }); }
    I.bx(M.wall, 0.34, 8.4, Y1, 1.8, 10.6, H1, { e: 0.7 }); I.bx(M.panel, 2.6, 2.2, EV - 0.4, 5.0, 3.6, EV - 0.38, { e: 1, skip: 'py' }); }

  // ================================================================================================ 2F
  const slab = (u0, v0, u1, v1, top = M.micro) => { I.bx(M.ceil, u0, v0, F2 - 0.5, u1, v1, Y2, { e: 0.6, skip: 'py' }); I.floor(top, u0, v0, u1, v1, Y2 + 0.001, { e: 0.55 }); };
  slab(CORE[2], 0.34, L - 0.3, W - 0.34); slab(0.34, 5.6, CORE[2], CORE[1]); slab(LIFT[0] - 0.2, CORE[1], LIFT[2] + 0.1, LIFT[1]); slab(0.34, CORE[1], CORE[0], W - 0.34);
  rail(I, M, I.P(0.34, 5.6, Y2), I.P(7.3, 5.6, Y2)); rail(I, M, I.P(7.3, 0.4, Y2), I.P(7.3, 5.6, Y2)); rail(I, M, I.P(LIFT[2] + 0.1, CORE[1], Y2), I.P(CORE[2], CORE[1], Y2)); rail(I, M, I.P(LIFT[2] + 0.1, CORE[1], Y2), I.P(LIFT[2] + 0.1, LIFT[1], Y2)); rail(I, M, I.P(LIFT[0] - 0.2, CORE[1], Y2), I.P(LIFT[0] - 0.2, vL, Y2)); rail(I, M, I.P(CORE[0], CORE[1], Y2), I.P(CORE[0], CORE[3], Y2));
  const lum = (u0, v0, u1, v1) => { const k = (RG - EV) / (W / 2), y = (v) => EV + (W / 2 - Math.abs(v - W / 2)) * k - 0.06; I.quad(M.panel, I.P(u0, v0, y(v0)), I.P(u1, v0, y(v0)), I.P(u1, v1, y(v1)), I.P(u0, v1, y(v1)), { e: 99 }); };
  for (let i = 0; i < 7; i++) { lum(8.6 + i * 3.7, 1.6, 10.8 + i * 3.7, 3.2); lum(8.6 + i * 3.7, 9.4, 10.8 + i * 3.7, 11.0); }
  // --- the space pod (sheet: 13.1 x 6.8 m): two esports rooms one behind the other (north white, south black) with switchable glass between,
  //     a cross aisle, and the long narrow room at its west end
  { const a = 10.9, b = 24.0, c = 3.0, e = 9.8, h = Y2 + 3.1, m = M.spaceAl, ua = 19.0, ub = 20.8, vg = 6.4, hc = Y2 + 2.75;
    const dN = [{ a: ua + 0.35, b: ua + 1.45, y0: Y2, y1: Y2 + 2.25 }];
    I.wall(m, 'u', c + 0.1, a, b, Y2, h, 0.2, dN, { e: 0.7 }); I.wall(m, 'u', e - 0.1, a, b, Y2, h, 0.2, dN.concat([{ a: 12.4, b: 13.2, y0: Y2 + 1.3, y1: Y2 + 1.9 }, { a: 16.4, b: 17.2, y0: Y2 + 1.3, y1: Y2 + 1.9 }]), { e: 0.7 });
    for (const [s0, s1] of [[12.4, 13.2], [16.4, 17.2]]) I.glaze(M.glass, M.frameDark, 'u', e - 0.1, s0, s1, Y2 + 1.3, Y2 + 1.9, { fw: 0.03 });
    I.wall(m, 'v', a + 0.1, c, e, Y2, h, 0.2, [], { e: 0.7 }); I.wall(m, 'v', b - 0.1, c, e, Y2, h, 0.2, [], { e: 0.7 });
    I.bx(m, a - 0.12, c - 0.12, h, b + 0.12, e + 0.12, h + 0.14, { e: 0.8 }); for (const [u, v] of [[a, c], [a, e], [b, c], [b, e]]) { const p = I.P(u, v); D.cyl(m, p[0], Y2, p[2], 0.16, h, { seg: 12 }); }
    for (const v of [c - 0.02, e + 0.02]) for (let i = 0; i < 4; i++) I.bx(M.line, a + 1.2 + i * 2.1, v - 0.012, Y2 + 0.5, a + 1.26 + i * 2.1, v + 0.012, Y2 + 2.6, { e: 99 });               // tall lit slots on the pod walls
    I.wall(M.wall, 'v', ua, c + 0.2, e - 0.2, Y2, h, 0.14, [{ a: 4.1, b: 5.1, y0: Y2, y1: Y2 + 2.2 }, { a: 7.6, b: 8.6, y0: Y2, y1: Y2 + 2.2 }], { e: 0.6 });
    I.wall(M.cream, 'v', ub, c + 0.2, e - 0.2, Y2, h, 0.14, [{ a: 5.9, b: 6.9, y0: Y2, y1: Y2 + 2.2 }], { e: 0.6 }); I.bx(M.ceil, ua, c + 0.2, hc, ub, e - 0.2, hc + 0.04, { e: 0.7 }); I.bx(M.line, ua + 0.8, c + 0.5, hc - 0.02, ua + 0.9, e - 0.5, hc - 0.005, { e: 2, skip: 'py' });
    I.wall(M.wall, 'u', vg, a + 0.2, ua, Y2, h, 0.12, [{ a: a + 0.9, b: ua - 0.9, y0: Y2 + 0.9, y1: Y2 + 2.2 }], { e: 0.6 }); I.bx(M.glassFrost, a + 0.9, vg - 0.01, Y2 + 0.9, ua - 0.9, vg + 0.01, Y2 + 2.2, { e: 99 }); I.glaze(null, M.frameDark, 'u', vg, a + 0.9, ua - 0.9, Y2 + 0.9, Y2 + 2.2, { nx: 4, pane: false, fw: 0.04 });
    for (const [v0, v1, dark] of [[vg + 0.06, e - 0.2, 0], [c + 0.2, vg - 0.06, 1]]) { const wm = dark ? M.black : M.wall, cm = dark ? M.black : M.ceil, u0 = a + 0.2, u1 = ua - 0.07, vm = (v0 + v1) / 2;
      I.floor(dark ? M.rubber : M.micro, u0, v0, u1, v1, Y2 + 0.004, { e: 0.6 });
      I.bx(wm, u0, dark ? v0 : v1 - 0.04, Y2, u1, dark ? v0 + 0.04 : v1, hc, { e: 0.6 }); I.bx(wm, u0, v0, Y2, u0 + 0.04, v1, hc, { e: 0.6 }); if (dark) { I.bx(wm, u1 - 0.04, v0, Y2 + 2.2, u1, v1, hc, { e: 0.6 }); I.bx(wm, u1 - 0.04, v0, Y2, u1, 4.1, hc, { e: 0.6 }); I.bx(wm, u1 - 0.04, 5.1, Y2, u1, v1, hc, { e: 0.6 }); I.bx(wm, u0, vg - 0.07, Y2, u1, vg - 0.062, Y2 + 0.9, { e: 0.6 }); }
      // splayed ceiling with a folded LED line, wall-wash strips
      I.quad(cm, I.P(u0, v0, hc - 0.45), I.P(u1, v0, hc - 0.45), I.P(u1, vm, hc), I.P(u0, vm, hc), { e: 0.6 }); I.quad(cm, I.P(u0, vm, hc), I.P(u1, vm, hc), I.P(u1, v1, hc - 0.45), I.P(u0, v1, hc - 0.45), { e: 0.6 });
      for (let i = 0; i < 4; i++) { const s0 = u0 + 0.5 + i * 1.75, z = i % 2 ? 0.6 : -0.6; D.beam(M.line, I.P(s0, vm + z, hc - 0.24), I.P(s0 + 1.75, vm - z, hc - 0.24), 0.05, 0.03); }
      for (const vv of [v0 + 0.14, v1 - 0.24]) I.bx(M.line, u0 + 0.5, vv, hc - 0.5, u1 - 0.5, vv + 0.1, hc - 0.48, { e: 2 });
      // a row of six stations facing the glass, chairs behind
      for (let i = 0; i < 6; i++) { const p = I.P(u0 + 0.85 + i * 1.2, dark ? vg - 0.95 : vg + 0.95); D.at({ p: [p[0], Y2, p[2]], ry: dark ? 0 : Math.PI }, () => { D.box(M.steelW, -0.55, 0.72, -0.4, 0.55, 0.75, 0.4); D.box(M.steelW, -0.52, 0, -0.38, -0.48, 0.72, 0.38); D.box(M.steelW, 0.48, 0, -0.38, 0.52, 0.72, 0.38); D.box(M.black, -0.32, 0.86, -0.3, 0.32, 1.26, -0.27); D.box(dark ? M.steelW : M.black, 0.3, 0.75, -0.2, 0.46, 1.2, 0.25); chairAt(D, M, 0, 0, 0.85, Math.PI, dark ? M.black : M.steelW); }); }
    }
    // west room: warm cream therapy / observers' room with two couches and a mirror wall
    { I.bx(M.cream, ub + 0.07, c + 0.2, Y2, b - 0.2, c + 0.24, hc, { e: 0.6 }); I.bx(M.cream, ub + 0.07, e - 0.24, Y2, b - 0.2, e - 0.2, hc, { e: 0.6 }); I.bx(M.cream, b - 0.24, c + 0.2, Y2, b - 0.2, e - 0.2, hc, { e: 0.6 }); I.bx(M.ceil, ub + 0.07, c + 0.2, hc, b - 0.2, e - 0.2, hc + 0.04, { e: 0.6 });
      I.bx(M.warm, ub + 0.12, c + 0.26, hc - 0.08, b - 0.25, c + 0.3, hc - 0.04, { e: 99 }); I.bx(M.warm, ub + 0.12, e - 0.3, hc - 0.08, b - 0.25, e - 0.26, hc - 0.04, { e: 99 });
      for (const v of [4.6, 8.2]) { const p = I.P(22.6, v); D.box(M.sofa, p[0] - 0.35, Y2 + 0.5, p[2] - 0.95, p[0] + 0.35, Y2 + 0.62, p[2] + 0.95); D.box(M.birch, p[0] - 0.28, Y2, p[2] - 0.8, p[0] + 0.28, Y2 + 0.5, p[2] + 0.8); } }
    for (let i = 0; i < 6; i++) I.bx(M.panel, a + 0.6 + i * 2.1, 6.0, h + 1.2, a + 2.2 + i * 2.1, 6.9, h + 1.23, { e: 99 }); }
  // --- east of the pod: table tennis (north) and the grey-felt pool table (south)
  { const p = I.P(9.1, 9.4); D.at({ p: [p[0], Y2, p[2]], ry: 0 }, () => { D.box(M.pingpong, -1.37, 0.72, -0.76, 1.37, 0.76, 0.76); D.box(M.steelW, -0.01, 0.76, -0.84, 0.01, 0.91, 0.84); for (const sx of [-1, 1]) D.box(M.black, sx * 0.9 - 0.03, 0, -0.6, sx * 0.9 + 0.03, 0.72, 0.6); });
    const q = I.P(9.1, 2.9); D.at({ p: [q[0], Y2, q[2]], ry: 0 }, () => { D.box(M.steelW, -1.4, 0.55, -0.8, 1.4, 0.82, 0.8); D.box(M.felt, -1.27, 0.82, -0.67, 1.27, 0.83, 0.67); for (const sx of [-1, 1]) D.quad(M.steelW, [sx * 1.0, 0, -0.5], [sx * 1.0, 0, 0.5], [sx * 1.2, 0.55, 0.7], [sx * 1.2, 0.55, -0.7], { flip: sx < 0 }); }); }
  // --- along the north windows: aubergine stepped lounge with bean bags (beside the pod), then cardio machines
  for (let i = 0; i < 2; i++) I.bx(M.purple, 11.0, W - 0.36 - 1.1 + i * 0.5, Y2, 21.0, W - 0.36, Y2 + 0.22 * (i + 1), { e: 0.8 });
  for (const u of [12.4, 15.2, 18.0, 20.2]) { const p = I.P(u, W - 1.15); D.sphere(M.sofa, p[0], Y2 + 0.6, p[2], 0.5, { s: [1, 0.62, 1], ws: 10, hs: 7 }); }
  for (let i = 0; i < 5; i++) for (const v of [W - 1.3, 1.3]) { const q = I.P(22.4 + i * 1.6, v); D.box(M.black, q[0] - 0.4, Y2, q[2] - 0.85, q[0] + 0.4, Y2 + 0.16, q[2] + 0.85); D.beam(M.black, [q[0], Y2 + 0.16, q[2] + (v > 6 ? -0.7 : 0.7)], [q[0], Y2 + 1.3, q[2] + (v > 6 ? -0.8 : 0.8)], 0.07); D.box(M.black, q[0] - 0.3, Y2 + 1.25, q[2] + (v > 6 ? -0.86 : 0.74), q[0] + 0.3, Y2 + 1.5, q[2] + (v > 6 ? -0.74 : 0.86)); }
  // --- west of the pod: black training rig with wall-ball targets, benches either side (2 x 5 on the sheet), rubber floor
  I.floor(M.rubber, 24.4, 2.6, 29.6, 9.9, Y2 + 0.004, { e: 0.6 });
  { const p = I.P(26.9, 6.2); D.at({ p: [p[0], Y2, p[2]] }, () => { for (const z of [-2.3, 0, 2.3]) for (const x of [-0.6, 0.6]) D.beam(M.black, [x, 0, z], [x, 2.9, z], 0.08); for (const x of [-0.6, 0.6]) D.beam(M.black, [x, 2.9, -2.3], [x, 2.9, 2.3], 0.08); for (const z of [-2.3, 0, 2.3]) D.beam(M.black, [-0.6, 2.9, z], [0.6, 2.9, z], 0.08);
      for (const [z, y] of [[-2.3, 2.7], [2.3, 3.0]]) { const gq = new THREE.CircleGeometry(0.33, 16); gq.rotateY(Math.PI / 2); gq.translate(0.66, y - 0.1, z); D.geo(M.steelW, gq); } D.beam(M.silver, [0.6, 1.3, -2.2], [0.6, 1.3, -0.1], 0.03); for (let i = 0; i < 5; i++) D.sphere(M.black, -1.2, 0.18, -2 + i * 0.5, 0.18, { ws: 8, hs: 6 }); });
    for (const du of [-1.9, 1.9]) for (let i = 0; i < 5; i++) { const q = I.P(26.9 + du, 4.1 + i * 1.05); D.box(M.steelW, q[0] - 0.6, Y2 + 0.38, q[2] - 0.18, q[0] + 0.6, Y2 + 0.46, q[2] + 0.18); D.box(M.black, q[0] - 0.5, Y2, q[2] - 0.12, q[0] - 0.44, Y2 + 0.38, q[2] + 0.12); D.box(M.black, q[0] + 0.44, Y2, q[2] - 0.12, q[0] + 0.5, Y2 + 0.38, q[2] + 0.12); } }
  // --- west end: dry / wet showers either side of the passage to the balcony
  I.wall(M.wall, 'v', 29.8, 0.34, 4.85, Y2, Y2 + 2.9, 0.12, [{ a: 3.3, b: 4.3, y0: Y2, y1: Y2 + 2.2 }], { e: 0.6 }); I.wall(M.wall, 'v', 29.8, 8.25, W - 0.34, Y2, Y2 + 2.9, 0.12, [{ a: 8.7, b: 9.7, y0: Y2, y1: Y2 + 2.2 }], { e: 0.6 });
  I.wall(M.wall, 'u', 4.85, 29.8, L - 0.3, Y2, Y2 + 2.9, 0.12, [], { e: 0.6 }); I.wall(M.wall, 'u', 8.25, 29.8, L - 0.3, Y2, Y2 + 2.9, 0.12, [], { e: 0.6 });
  for (const [v0, v1] of [[0.34, 4.79], [8.31, W - 0.34]]) { I.bx(M.ceil, 29.86, v0, Y2 + 2.9, L - 0.3, v1, Y2 + 2.98, { e: 0.7 }); I.floor(M.birch, 29.86, v0, 31.6, v1, Y2 + 0.004, { e: 0.6 }); I.floor(M.microGrey, 31.6, v0, L - 0.34, v1, Y2 + 0.004, { e: 0.6 });
    for (let i = 0; i < 3; i++) { const v = v0 + 0.2 + i * ((v1 - v0 - 0.4) / 3); I.bx(M.birch, 31.6, v, Y2, L - 0.4, v + 0.05, Y2 + 2.2, { e: 0.8 }); D.rod(M.black, I.P(L - 0.5, v + 0.7, Y2 + 2.05), I.P(L - 0.85, v + 0.7, Y2 + 2.05), 0.012, 5); }
    I.bx(M.warm, 30.2, (v0 + v1) / 2 - 0.05, Y2 + 2.86, 34.2, (v0 + v1) / 2 + 0.05, Y2 + 2.89, { e: 99 }); }
  g.add(K.build(), I.build(), D.build());
  return g;
}
/** Acoustic sail: an arched white membrane between two bowed steel rods. */
function sail(K, M, x, y, z, ry) {
  K.at({ p: [x, y, z], ry }, () => {
    const n = 8, pos = [], idx = [], H = 3.2, Wd = 2.2;
    for (let j = 0; j <= n; j++) { const t = j / n, hw = (Wd / 2) * Math.sin(Math.PI * (0.12 + 0.88 * t) * 0.92) * (1 - 0.25 * t), bow = 0.5 * Math.sin(Math.PI * t);
      for (let i = 0; i <= 6; i++) { const s = i / 6 - 0.5; pos.push(s * 2 * hw, 0.15 + t * H, bow - 0.9 * s * s * hw); } }
    for (let j = 0; j < n; j++) for (let i = 0; i < 6; i++) { const a = j * 7 + i, b = a + 7; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const gq = new THREE.BufferGeometry(); gq.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gq.setIndex(idx); gq.computeVertexNormals(); gq.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    K.geo(M.tent, gq);
    for (const s of [-1, 1]) for (let j = 0; j < n; j++) { const a = (j * 7 + (s < 0 ? 0 : 6)) * 3, b = ((j + 1) * 7 + (s < 0 ? 0 : 6)) * 3; K.rod(M.silver, [pos[a], pos[a + 1], pos[a + 2]], [pos[b], pos[b + 1], pos[b + 2]], 0.012, 4); }
    K.rod(M.silver, [0, 0, 0.1], [0, 0.2, 0.0], 0.03, 5);
  });
}

export const plan = (g, u, v, y = 0) => { const [x, z] = uv(u, v); return g.localToWorld(new THREE.Vector3(x, y, z)); };
export const dims = { L, W, WN };
