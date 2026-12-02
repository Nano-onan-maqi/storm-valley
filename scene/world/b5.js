// 5# STORMCREW (UMOR, 2026) — rebuilt from the floor-plan minimaps of the official tour (assets/10_video_floorplans/P_b5_*.jpg).
// The gabled hall is 62.3 x 18 m, ten bays of 6.23 m. On the boulevard side a 2.5 m deep two-storey glazed bay (u 18.7 .. 43.6)
// stands outside the eave line, which is why the plan sheets are 20.5 m wide there (its parapet is the white line on the orthophoto).
// Plan coordinates: u = 0 (south glass gable) .. 62.3 (north); v = 0 (west eave, water alley) .. 18 (east eave) .. 20.5 (bay face).
// Sheet pixels (3x crops) -> model:  1F  u = (x - 12) / 27.3 - 0.8, v = 0.84 + (y - 5) / 27.3   ·   2F  u = (x + 21) / 23.8 - 0.8, v = (y - 65) / 23.8
// Levels: 1F 0.00 · split-level timber deck +1.20 · 2F +4.20 · eave +8.80 · ridge +12.60.
import * as THREE from 'three';
import { Kit } from '../eng/kit.js';
import { roof, ridgeGlazing, gableEnd, glassGable, portals, fins, desk, chairAt, sofa, table, rail, stair, w2 } from './parts.js';
import { sign, screenMat } from './mats.js';

const L = 62.3, W = 18, F2 = 4.2, EV = 8.8, RG = 12.6, BAY = 6.23, F0 = 0.06;
const XE = 20.5, EU = [3 * BAY, 7 * BAY], XH = 8.3;            // boulevard bay: glass face, extent along u, underside of its flat roof
const uv = (u, v) => [v - W / 2, L / 2 - u];

export function buildB5(M) {
  const g = new THREE.Group(); g.name = 'B5'; const [cx, cz] = w2(579, 930); g.position.set(cx, 0, cz); g.rotation.y = -(1.8 * Math.PI) / 180;
  const K = new Kit('b5shell', { e: 0.6, uv }), I = new Kit('b5in', { e: 0.55, uv }), D = new Kit('b5decor', { e: 99, uv, collide: false });
  const bays = Array.from({ length: 11 }, (_, i) => i * BAY);
  const w2l = (kit, axis, w, s0, s1, y0, y1, ops, out, inn, sgn) => { kit.wall(out, axis, w + sgn * 0.085, s0, s1, y0, y1, 0.17, ops, { e: 1.6 }); kit.wall(inn, axis, w - sgn * 0.085, s0, s1, y0, y1, 0.17, ops, { e: 0.6 }); };
  const Y = F2 - 0.02, H1 = F2 - 0.6, YS = F2 - 0.6;

  // ================================================================================================ shell
  const SK = [18.3, 43.3], SW = 6.0;                         // ridge skylight as it measures on the orthophoto: 25 x 6 m
  roof(K, 'z', L / 2, W / 2, EV, RG, { top: M.roofL, under: M.ceil, e: 2, ei: 0.7, open: { s0: SK[0] - L / 2, s1: SK[1] - L / 2, w: SW } });
  ridgeGlazing(K, 'z', SK[0] - L / 2, SK[1] - L / 2, SW, W / 2, EV, RG, { glass: M.glass, frame: M.steelW, bay: 1.56 });
  glassGable(K, 'z', -L / 2, -1, W / 2, EV, RG, { glass: M.glass, frame: M.steelW, nx: 16, rows: [0, 1.3, 2.6, 3.9, 5.2, 6.5, 7.8, 9.1, 10.4, 11.7] });      // white grid of about 1.1 x 1.3 m (official tour 01:54)
  gableEnd(K, 'z', L / 2, 1, W / 2, EV, RG, { out: M.bronze, in: M.wall, ops: [{ a: -6.5, b: -3.5, y0: 5.2, y1: 7.8 }, { a: 3.5, b: 6.5, y0: 5.2, y1: 7.8 }, { a: -1, b: 1, y0: 0, y1: 2.4 }] });
  for (const [a, b] of [[-6.5, -3.5], [3.5, 6.5]]) K.glaze(M.glass, M.frameDark, 'v', L - 0.15, a + 9, b + 9, 5.2, 7.8, { nx: 2, ny: 2 });
  // --- alley side (west). The two-storey front hall (u < 12.46) stands on the eave line with the STORMCREW portal; north of it the
  //     ground floor is set back 3.6 m behind the colonnade (sheet: 3.1 m behind the hall wall).
  const AT = 2 * BAY, AR = 3.6, ARN = 8 * BAY, portalU = [5.6, 11.4];
  const w1 = [], w2o = [], eLo = [], eHi = [];
  for (let i = 0; i < 10; i++) { const a = bays[i] + 0.55, b = bays[i + 1] - 0.55; if (i >= 2) w1.push({ a, b, y0: 0.2, y1: 3.3 });
    for (const c of [bays[i] + BAY * 0.27, bays[i] + BAY * 0.73]) { const q = { a: c - 1.15, b: c + 1.15 }; w2o.push({ ...q, y0: 5.1, y1: 7.9 });
      if (c < EU[0] || c > EU[1]) eHi.push({ ...q, y0: 5.1, y1: 7.9 }); if (c > EU[1]) eLo.push({ ...q, y0: 0.9, y1: 3.4 }); } }
  const hallW = [{ a: portalU[0] + 0.9, b: portalU[1] - 0.4, y0: 0, y1: 3.4 }, { a: 0.9, b: 3.6, y0: 0.3, y1: 3.3 }];
  w2l(K, 'u', 0.17, 0, AT, 0, YS, hallW, M.bronze, M.corr, -1); K.glaze(M.glass, M.frameDark, 'u', 0.17, 0.9, 3.6, 0.3, 3.3, { nx: 2, ny: 2, inner: M.steelW, os: -1 });
  w2l(K, 'v', AT, 0.17, AR, 0, YS, [], M.bronze, M.wall, 1); w2l(K, 'u', AR, AT, ARN, 0, YS, w1.filter((q) => q.b <= ARN), M.bronze, M.wall, -1);
  w2l(K, 'v', ARN, 0.17, AR, 0, YS, [], M.bronze, M.wall, -1); w2l(K, 'u', 0.17, ARN, L, 0, YS, w1.filter((q) => q.a >= ARN), M.bronze, M.wall, -1);
  w2l(K, 'u', 0.17, 0, L, YS, EV, w2o, M.bronze, M.wall, -1);
  for (const q of w1) K.glaze(M.glass, M.frameDark, 'u', q.b <= ARN ? AR : 0.17, q.a, q.b, q.y0, q.y1, { nx: 3, ny: 2, inner: M.steelW, os: -1 });
  for (const q of w2o) K.glaze(M.glass, M.frameDark, 'u', 0.17, q.a, q.b, q.y0, q.y1, { nx: 2, ny: 3, inner: M.steelW, os: -1 });
  // --- boulevard side (east): solid wall with the glass-block panel and the flush service door at the front hall, the glazed bay in
  //     the middle, punched windows north of it
  const GB = [5.8, 11.6], GD = [2.6, 3.7];        // glazed sectional door (at_00070) and the flush white door south of it
  w2l(K, 'u', W - 0.17, 0, EU[0], 0, EV, eHi.concat([{ a: GB[0], b: GB[1], y0: 0.25, y1: 3.3 }]), M.bronze, M.wall, 1);
  K.bx(M.glassBlock, GB[0], W - 0.26, 0.25, GB[1], W - 0.1, 3.3, { e: 1 }); I.bx(M.louvre, GB[0] - 0.3, W - 0.4, 3.5, GB[1] + 0.3, W - 0.34, 4.6, { e: 1.5 });
  for (const u of [GD[0], GD[1]]) I.bx(M.steelG, u - 0.012, W - 0.35, F0, u + 0.012, W - 0.338, 2.3, { e: 99 }); I.bx(M.steelG, GD[0], W - 0.35, 2.29, GD[1], W - 0.338, 2.31, { e: 99 });
  w2l(K, 'u', W - 0.17, EU[0], EU[1], XH - 0.3, EV, [], M.bronze, M.wall, 1);                                            // lintel over the bay
  w2l(K, 'u', W - 0.17, EU[1], L, 0, EV, eHi.concat(eLo), M.bronze, M.wall, 1);
  for (const q of eHi.concat(eLo)) K.glaze(M.glass, M.frameDark, 'u', W - 0.17, q.a, q.b, q.y0, q.y1, { nx: 2, ny: 3, fw: 0.045, inner: M.steelW, os: 1 });
  // the bay itself: slim piers on the grid, storey-high glass, flat roof with a dark cap, vermilion fins over the upper storey (13_12.jpg)
  { const [a, b] = EU;
    w2l(K, 'v', a + 0.17, W - 0.34, XE, 0, XH, [], M.bronze, M.wall, -1); w2l(K, 'v', b - 0.17, W - 0.34, XE, 0, XH, [], M.bronze, M.wall, 1);
    K.bx(M.bronze, a - 0.15, W - 0.1, XH, b + 0.15, XE + 0.3, XH + 0.5, { e: 2.5 }); I.ceil(M.ceil, a + 0.34, W - 0.34, b - 0.34, XE - 0.1, XH - 0.004, { e: 0.7 });
    K.bx(M.bronze, a, XE - 0.2, 0, b, XE, 0.16, { e: 3 });
    for (let i = 3; i <= 7; i++) K.bx(M.bronze, bays[i] - 0.17 + (i === 3 ? 0.17 : i === 7 ? -0.17 : 0), XE - 0.24, 0.16, bays[i] + 0.17 + (i === 3 ? 0.17 : i === 7 ? -0.17 : 0), XE, XH, { e: 2 });
    for (let i = 3; i < 7; i++) { const s0 = bays[i] + (i === 3 ? 0.34 : 0.17), s1 = bays[i + 1] - (i === 6 ? 0.34 : 0.17);
      K.glaze(M.glass, M.frameDark, 'u', XE - 0.1, s0, s1, 0.16, YS, { nx: 4, ny: 2, inner: M.steelW, os: 1 }); K.bx(M.bronze, s0, XE - 0.2, YS, s1, XE - 0.02, F2 + 0.02, { e: 2 });
      K.glaze(M.glass, M.frameDark, 'u', XE - 0.1, s0, s1, F2 + 0.02, XH, { nx: 4, ny: 2, inner: M.steelW, os: 1 }); }
    fins(K, M.orangeFin, K.P(a, XE + 0.03, 0), K.P(b, XE + 0.03, 0), 4.75, XH + 0.3, { nrm: [1, 0, 0], step: 0.5, d: 0.26, w: 0.06 }); }
  fins(K, M.orangeFin, K.P(0, W + 0.03, 0), K.P(EU[0] - 0.3, W + 0.03, 0), 4.75, 8.55, { nrm: [1, 0, 0], step: 0.5, d: 0.26, w: 0.06 });
  fins(K, M.orangeFin, K.P(EU[1] + 0.3, W + 0.03, 0), K.P(L, W + 0.03, 0), 4.75, 8.55, { nrm: [1, 0, 0], step: 0.5, d: 0.26, w: 0.06 });
  K.bx(M.bronze, -0.5, W, 8.55, EU[0], W + 0.5, 9.0, { e: 3 }); K.bx(M.bronze, EU[1], W, 8.55, L + 0.5, W + 0.5, 9.0, { e: 3 }); K.bx(M.bronze, -0.5, -0.5, 8.55, L + 0.5, 0, 9.0, { e: 3 });
  // the "5" marker just north of the bay (28_27 / 17_16; white frame on the orthophoto): perforated white screen with a rust-steel slot
  { const o = 44.4; K.bx(M.perf, o, W + 0.34, 0, o + 2.2, W + 0.5, 10.2, { e: 2 }); K.bx(M.perf, o + 4, W + 0.34, 0, o + 6.4, W + 0.5, 10.2, { e: 2 }); K.bx(M.perf, o + 2.2, W + 0.34, 8.4, o + 4, W + 0.5, 10.2, { e: 2 }); K.bx(M.corten, o + 2.2, W + 0.4, 0, o + 4, W + 0.46, 8.4, { e: 2 });
    const a5 = K.P(o + 0.3, W + 0.52, 0), b5 = K.P(o + 1.9, W + 0.52, 0); K.quad(sign('5', { w: 256, h: 256, font: '700 210px Helvetica, Arial', color: '#3f4347' }), [a5[0], 7.6, a5[2]], [b5[0], 7.6, b5[2]], [b5[0], 9.4, b5[2]], [a5[0], 9.4, a5[2]], { e: 99, uv: [0, 0, 1, 1] }); }
  portals(K, 'z', bays.map((u) => Math.min(L - 0.5, Math.max(0.5, u)) - L / 2), W / 2, EV, RG, { mat: M.steelW, cw: 0.3, inset: 0.52, purlins: [3.6, 6.2] });
  // STORMCREW portal: white corrugated front on the fin line, a deep brushed-steel reveal that runs through the wall into the hall
  { const a = portalU[0], b = portalU[1], VF = -0.42, VI = 1.0;
    K.bx(M.corr, a, VF, 0, a + 0.9, 0.1, YS, { e: 1.2 }); K.bx(M.corr, b - 0.4, VF, 0, b, 0.1, YS, { e: 1.2 });
    K.bx(M.corr, a - 1.4, VF - 0.06, 3.5, b + 1.4, VF + 0.06, 5.0, { e: 1.2 }); K.bx(M.corr, a - 1.4, VF - 0.06, 0, a, VF + 0.06, 3.5, { e: 1.2 }); K.bx(M.corr, b, VF - 0.06, 0, b + 1.4, VF + 0.06, 3.5, { e: 1.2 });
    K.bx(M.steelBr, a + 0.9, VF, 0, a + 0.96, VI, 3.5, { e: 1.2 }); K.bx(M.steelBr, b - 0.46, VF, 0, b - 0.4, VI, 3.5, { e: 1.2 }); K.bx(M.steelBr, a + 0.9, VF, 3.44, b - 0.4, VI, 3.5, { e: 1.2 });
    I.bx(M.steelBr, a + 0.45, 0.34, F0, a + 0.9, VI, 3.9, { e: 1.2 }); I.bx(M.steelBr, b - 0.4, 0.34, F0, b + 0.05, VI, 3.9, { e: 1.2 }); I.bx(M.steelBr, a + 0.45, 0.34, 3.5, b + 0.05, VI, 3.9, { e: 1.2 });
    K.bx(M.line, a + 0.98, VF + 0.04, 3.4, b - 0.48, VF + 0.1, 3.44, { e: 99 }); K.bx(M.stone, a + 0.9, VF, 0, b - 0.4, 0.34, F0, { e: 1 }); I.floor(M.rubber, a + 0.96, VF + 0.1, b - 0.46, 1.6, F0 + 0.005, { e: 0.8 }); I.bx(M.line, a + 0.5, VI, 3.9, b, VI + 0.03, 3.94, { e: 99 });
    K.glaze(M.glass, M.steelBr, 'u', 0.3, a + 0.96, (a + b) / 2 - 1.0, 0, 3.44, { nx: 1, ny: 1, fw: 0.04 }); K.glaze(M.glass, M.steelBr, 'u', 0.3, (a + b) / 2 + 1.0, b - 0.46, 0, 3.44, { nx: 1, ny: 1, fw: 0.04 });   // 2 m clear doorway
    const p0 = K.P(a + 1.0, VF - 0.08, 3.86), p1 = K.P(b - 1.0, VF - 0.08, 3.86);
    K.quad(sign('STORMCREW', { w: 1024, h: 160, font: 'italic 800 118px "Helvetica Neue", Arial, sans-serif', color: '#9aa0a5', spacing: 8, glow: 0.55 }), [p1[0], 3.95, p1[2]], [p0[0], 3.95, p0[2]], [p0[0], 4.55, p0[2]], [p1[0], 4.55, p1[2]], { e: 99, uv: [0, 0, 1, 1] }); }

  // ================================================================================================ slabs
  I.bx(M.micro, 0.34, 0.34, 0, L - 0.3, W - 0.34, F0, { e: 0.6, skip: 'ny' }); I.bx(M.micro, EU[0] + 0.34, W - 0.34, 0, EU[1] - 0.34, XE - 0.12, F0, { e: 0.6, skip: 'ny' });
  I.floor(M.stone, AT + 0.1, 0.34, ARN - 0.1, AR - 0.1, F0 + 0.004, { e: 0.8 });                                     // colonnade paving
  // split-level stair (sheet: ribbed block + trapezoid deck + dog-leg in the bay): 7 deep timber steps -> deck +1.20 -> 9 + 8 risers -> 2F
  const YP = F0 + 1.2, S1 = [13.4, 13.3, 15.9], DK = [18.79, 24.6], LA = [19.03, 20.13], RUN = 0.27;
  const u2a = LA[1] + 9 * RUN, u2b = LA[1] + 8 * RUN, SO = [LA[0], 16.9, u2b, XE - 0.12];                              // SO = opening in the 2F slab
  const NV = [56.9, 3.8, L - 0.3, 7.6], hole = [2.7, 10.7, 5.5, 13.9];                                                // north stair void, lift shaft
  const slab = (u0, v0, u1, v1, m = M.micro) => { I.bx(M.ceil, u0, v0, F2 - 0.6, u1, v1, Y, { e: 0.6, skip: 'py' }); I.floor(m, u0, v0, u1, v1, Y + 0.001, { e: 0.55 }); };
  slab(AT - 0.06, 0.34, SO[0], W - 0.34); slab(SO[0], 0.34, SO[2], SO[1]); slab(SO[2], 0.34, EU[1] - 0.34, W - 0.34); slab(SO[2], W - 0.34, EU[1] - 0.34, XE - 0.12);
  slab(EU[1] - 0.34, 0.34, NV[0], W - 0.34); slab(NV[0], 0.34, NV[2], NV[1]); slab(NV[0], NV[3], NV[2], W - 0.34);
  slab(hole[2], 10.3, AT - 0.06, 14.3);                                                                              // bridge from the lift to the floor
  const fl = (m, u0, v0, u1, v1, y = Y) => I.floor(m, u0, v0, u1, v1, y + 0.005, { e: 0.55 });
  const f1 = (m, u0, v0, u1, v1) => I.floor(m, u0, v0, u1, v1, F0 + 0.004, { e: 0.55 });

  // ================================================================================================ helpers
  const gbox = (u0, v0, u1, v1, y0, h, door) => {                     // frameless glass box: slim posts, storey-high panes, thin lid with a light film
    const fr = M.steelW, side = (axis, w, s0, s1) => { const d = door && door[0] === axis && Math.abs(door[1] - w) < 0.01 ? door : null;
      if (d) { I.glaze(M.glass, fr, axis, w, s0, d[2], y0, y0 + h, { nx: Math.max(1, Math.round((d[2] - s0) / 1.7)), fw: 0.03 }); I.glaze(M.glass, fr, axis, w, d[3], s1, y0, y0 + h, { nx: Math.max(1, Math.round((s1 - d[3]) / 1.7)), fw: 0.03 }); I.glaze(M.glass, fr, axis, w, d[2], d[3], y0 + 2.3, y0 + h, { fw: 0.03 }); }
      else I.glaze(M.glass, fr, axis, w, s0, s1, y0, y0 + h, { nx: Math.max(1, Math.round((s1 - s0) / 1.7)), fw: 0.03 }); };
    side('u', v0, u0, u1); side('u', v1, u0, u1); side('v', u0, v0, v1); side('v', u1, v0, v1);
    for (const [u, v] of [[u0, v0], [u0, v1], [u1, v0], [u1, v1]]) I.bx(fr, u - 0.06, v - 0.06, y0, u + 0.06, v + 0.06, y0 + h, { e: 99 });
    I.bx(fr, u0 - 0.08, v0 - 0.08, y0 + h, u1 + 0.08, v1 + 0.08, y0 + h + 0.1, { e: 0.8 }); I.bx(M.panel, u0 + 0.7, v0 + 0.7, y0 + h - 0.02, u1 - 0.7, v1 - 0.7, y0 + h - 0.004, { e: 1, skip: 'py' }); };
  const meet = (uc, vc, y, len, n, alongV) => { const p = I.P(uc, vc); table(D, M, p[0], y, p[2], len, 1.2, alongV ? 0 : Math.PI / 2);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const t = -len / 2 + (i + 0.5) * (len / n), q = alongV ? I.P(uc + s * 1.0, vc + t) : I.P(uc + t, vc + s * 1.0);
      chairAt(D, M, q[0], y, q[2], alongV ? (s > 0 ? 0 : Math.PI) : (s > 0 ? -Math.PI / 2 : Math.PI / 2)); } };
  const tv = (u, v, y, w, onU) => { const p = I.P(u, v), hh = w * 0.56, sm = screenMat('STORM CREW', 1);      // onU: on a wall u = const, facing +u; else on a wall v = const, facing +v
    if (onU) { D.box(M.black, p[0] - w / 2, y + 1.1, p[2] - 0.05, p[0] + w / 2, y + 1.1 + hh, p[2], { e: 99 }); const z = p[2] - 0.056; D.quad(sm, [p[0] + w / 2 - 0.03, y + 1.13, z], [p[0] - w / 2 + 0.03, y + 1.13, z], [p[0] - w / 2 + 0.03, y + 1.07 + hh, z], [p[0] + w / 2 - 0.03, y + 1.07 + hh, z], { uv: [0, 0, 1, 1] }); }
    else { D.box(M.black, p[0], y + 1.1, p[2] - w / 2, p[0] + 0.05, y + 1.1 + hh, p[2] + w / 2, { e: 99 }); const x = p[0] + 0.056; D.quad(sm, [x, y + 1.13, p[2] + w / 2 - 0.03], [x, y + 1.13, p[2] - w / 2 + 0.03], [x, y + 1.07 + hh, p[2] - w / 2 + 0.03], [x, y + 1.07 + hh, p[2] + w / 2 - 0.03], { uv: [0, 0, 1, 1] }); } };

  // ================================================================================================ 1F
  // --- front hall (two storeys, u 0 .. 12.46): Cybertruck nose to the north-east, lift by the east wall, robot dolly at the glass blocks
  { const p = I.P(4.0, 6.6); D.at({ p: [p[0], F0, p[2]], ry: 1.15 }, () => cybertruck(D, M)); }
  { const p = I.P(9.2, 15.0); D.at({ p: [p[0], F0, p[2]], ry: 0.4 }, () => { D.box(M.black, -0.8, 0.25, -0.55, 0.8, 0.55, 0.55); for (const [x, z] of [[-0.7, -0.6], [0.7, -0.6], [-0.7, 0.6], [0.7, 0.6]]) D.cyl(M.tire, x, 0, z, 0.16, 0.3, { seg: 10 });
      D.cyl(M.black, 0, 0.55, 0, 0.22, 1.1, { seg: 10 }); D.beam(M.black, [0, 1.1, 0], [0.45, 1.9, 0.2], 0.16); D.beam(M.black, [0.45, 1.9, 0.2], [-0.35, 2.3, -0.3], 0.13); D.box(M.black, -0.6, 2.2, -0.5, -0.3, 2.42, -0.2); }); }
  { const p = I.P(4.4, 1.5); D.cyl(M.red, p[0], F0, p[2], 0.02, F0 + 1.9, { seg: 6 }); D.cyl(M.red, p[0], F0, p[2], 0.2, F0 + 0.03, { seg: 12 }); const gm = new THREE.SphereGeometry(0.34, 14, 8, 0, Math.PI * 2, 0, Math.PI / 3); gm.rotateZ(-Math.PI / 2); gm.translate(p[0] + 0.1, F0 + 2.0, p[2]); D.geo(M.mirror, gm); }
  // lift: green-tinted glass shaft on a pale-green frame, doors to the north (bridge side)
  { const [a, b, c, d] = hole, top = F2 + 3.3, m = M.glassGreen, fr = M.mint;
    for (const [u, v] of [[a, b], [a, d], [c, b], [c, d]]) I.bx(fr, u - 0.07, v - 0.07, F0, u + 0.07, v + 0.07, top, { e: 1.5 });
    for (const y of [2.0, F2 - 0.3, F2 + 1.6, top - 0.14]) { I.bx(fr, a, b - 0.06, y, c, b + 0.06, y + 0.14, { e: 99 }); I.bx(fr, a, d - 0.06, y, c, d + 0.06, y + 0.14, { e: 99 }); I.bx(fr, a - 0.06, b, y, a + 0.06, d, y + 0.14, { e: 99 }); if (y > 2.1) I.bx(fr, c - 0.06, b, y, c + 0.06, d, y + 0.14, { e: 99 }); }
    const pane = (p, q) => { const A = I.P(p[0], p[1]), B = I.P(q[0], q[1]); I.quad(m, [A[0], F0, A[2]], [B[0], F0, B[2]], [B[0], top, B[2]], [A[0], top, A[2]], { e: 99 }); };
    pane([a, b], [c, b]); pane([a, d], [c, d]); pane([a, b], [a, d]); pane([c, b], [c, b + 0.75]); pane([c, d - 0.75], [c, d]);
    I.bx(fr, a, b, top, c, d, top + 0.12, { e: 2 }); }
  // --- timber steps up to the split-level deck, then the dog-leg stair inside the boulevard bay
  { const p = I.P(S1[0], (S1[1] + S1[2]) / 2); stair(I, M.woodStep, M.steelBr, p[0], F0, p[2], Math.PI / 2, S1[2] - S1[1], YP, { run: (DK[0] - S1[0]) / 7 });
    rail(I, M, I.P(S1[0], S1[2], F0), I.P(DK[0], S1[2], YP)); rail(I, M, I.P(S1[0], S1[1], F0), I.P(DK[0], S1[1], YP));
    const deck = (u0, v0, u1, v1) => { I.bx(M.woodStep, u0, v0, YP - 0.22, u1, v1, YP, { e: 0.6 }); };
    deck(DK[0], S1[1], DK[1], 16.6); deck(u2a, 16.6, DK[1], XE - 0.12);
    for (const [u, v] of [[DK[0] + 0.15, S1[1] + 0.15], [DK[1] - 0.15, S1[1] + 0.15], [DK[0] + 0.15, 16.45], [u2a + 0.15, 16.45], [u2a + 0.15, XE - 0.4], [DK[1] - 0.15, XE - 0.4]]) I.bx(M.steelW, u - 0.07, v - 0.07, F0, u + 0.07, v + 0.07, YP - 0.22, { e: 99 });
    rail(I, M, I.P(DK[0], S1[1], YP), I.P(DK[1], S1[1], YP)); rail(I, M, I.P(DK[1], S1[1], YP), I.P(DK[1], XE - 0.2, YP)); rail(I, M, I.P(DK[0], S1[2], YP), I.P(DK[0], 16.6, YP)); rail(I, M, I.P(DK[0], 16.6, YP), I.P(u2a, 16.6, YP)); rail(I, M, I.P(u2a, 16.6, YP), I.P(u2a, 18.5, YP));
    const yL = YP + 1.5, q = I.P(u2a, 19.45); stair(I, M.woodStep, M.steelBr, q[0], YP, q[2], -Math.PI / 2, 1.6, yL, { run: RUN });
    I.bx(M.woodStep, LA[0], SO[1], yL - 0.2, LA[1], XE - 0.12, yL, { e: 0.6 });
    const r = I.P(LA[1], 17.7); stair(I, M.woodStep, M.steelBr, r[0], yL, r[2], Math.PI / 2, 1.6, Y, { run: RUN });
    rail(I, M, I.P(LA[1], 18.55, yL), I.P(u2b, 18.55, Y)); rail(I, M, I.P(LA[0], SO[1], yL), I.P(LA[1], SO[1], yL)); rail(I, M, I.P(LA[1], SO[1], yL), I.P(u2b, SO[1], Y)); }
  // --- two free-standing glass meeting boxes on blue carpet (A next to the hall, B beyond), 3.0 m high under the 3.6 m soffit
  f1(M.carpetB, AT + 0.3, AR + 0.1, 25.4, 10.0);
  for (const [u0, u1, n] of [[12.9, 18.1, 4], [18.8, 25.3, 5]]) { gbox(u0, 5.2, u1, 10.0, F0, 3.0, ['u', 10.0, (u0 + u1) / 2 - 0.5, (u0 + u1) / 2 + 0.5]); meet((u0 + u1) / 2, 7.6, F0, u1 - u0 - 1.8, n, false); tv((u0 + u1) / 2, 5.26, F0, 1.9, false); }
  // --- corridor on the axis (v 10.0 .. 12.4) from the hall to the yellow tile wall at u = 37
  const CV = [10.0, 12.4], CE = 37.0;
  for (let u = AT + 0.9; u < 25.6; u += 1.45) I.bx(M.line, u - 0.04, AR + 0.6, H1 - 0.012, u + 0.04, 16.4, H1 - 0.002, { e: 3, skip: 'py' });
  for (let u = 26.4; u < CE - 0.4; u += 1.45) I.bx(M.line, u - 0.04, CV[0] + 0.15, H1 - 0.012, u + 0.04, CV[1] - 0.15, H1 - 0.002, { e: 3, skip: 'py' }); I.bx(M.panel, CE - 0.5, CV[0] + 0.1, H1 - 0.02, CE - 0.1, CV[1] - 0.1, H1 - 0.005, { e: 1, skip: 'py' });
  I.wall(M.tileY, 'v', CE + 0.06, CV[0], CV[1], F0, H1, 0.12, [], { e: 0.5 });
  { const a = I.P(CE - 0.01, CV[0] + 0.25, 0), b = I.P(CE - 0.01, CV[1] - 0.25, 0); I.quad(sign('', { w: 512, h: 512, draw: (c) => { c.fillStyle = '#f6e9a6'; c.font = '800 190px "Helvetica Neue", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('STORM', 256, 150); c.fillText('CREW®', 256, 350); } }), [a[0], 0.9, a[2]], [b[0], 0.9, b[2]], [b[0], 2.8, b[2]], [a[0], 2.8, a[2]], { e: 99, uv: [0, 0, 1, 1] }); }
  // --- four individual edit suites, 2 x 2 about the corridor: glass front, white shell, sit-stand desk with twin displays
  for (const [u0, u1] of [[26.6, 31.05], [31.15, 35.6]]) for (const side of [-1, 1]) {
    const v0 = side < 0 ? 5.2 : CV[1], v1 = side < 0 ? CV[0] : 17.2, vf = side < 0 ? v1 : v0, vb = side < 0 ? v0 : v1, uc = (u0 + u1) / 2;
    f1(M.carpetB2, u0, v0, u1, v1);
    I.glaze(M.glass, M.steelW, 'u', vf, u0, uc - 0.5, F0, 3.0, { nx: 2, fw: 0.04 }); I.glaze(M.glass, M.steelW, 'u', vf, uc + 0.5, u1, F0, 3.0, { nx: 2, fw: 0.04 }); I.bx(M.steelW, uc - 0.5, vf - 0.04, 2.3, uc + 0.5, vf + 0.04, 3.0, { e: 99 });
    I.wall(M.wall, 'u', vb, u0, u1, F0, 3.0, 0.1, [], { e: 0.6 }); I.wall(M.wall, 'v', u0 + 0.05, v0, v1, F0, 3.0, 0.1, [], { e: 0.6 }); I.wall(M.wall, 'v', u1 - 0.05, v0, v1, F0, 3.0, 0.1, [], { e: 0.6 });
    I.bx(M.ceil, u0, v0, 3.0, u1, v1, 3.1, { e: 0.7 }); I.bx(M.panel, u0 + 0.9, (v0 + v1) / 2 - 0.5, 2.98, u1 - 0.9, (v0 + v1) / 2 + 0.5, 2.995, { e: 1, skip: 'py' });
    const p = I.P(uc, vb - side * 0.7); desk(D, M, p[0], F0, p[2], 1.8, 0.8, side < 0 ? Math.PI / 2 : -Math.PI / 2, { top: M.steelW, leg: M.steelG, mon: 2 });
    { const q = I.P(u0 + 0.8, vf + side * 0.9); D.sphere(M.sofa, q[0], F0 + 0.3, q[2], 0.48, { s: [1, 0.6, 1] }); } }
  // --- shoe lockers facing the cross passage, then the sleep centre: three two-tier birch pods on the old wall line, opening to the bay
  I.bx(M.birch, 24.6, CV[1] + 0.2, F0, 25.3, 19.4, 2.2, { e: 1 }); for (let i = 0; i < 9; i++) I.bx(M.steelG, 25.3, CV[1] + 0.9 + i * 0.75, F0 + 0.1, 25.31, CV[1] + 0.92 + i * 0.75, 2.1, { e: 99 });
  { const u0 = 26.7, n = 3, pw = 2.42, vB = 17.66, vF = 18.96;
    for (let i = 0; i < n; i++) for (const tier of [0, 1]) { const a = u0 + i * pw, y0 = F0 + 0.25 + tier * 1.55;
      I.bx(M.birch, a, vB, y0 - 0.25, a + pw, vF, y0, { e: 1 }); I.bx(M.birch, a, vB, y0 + 1.22, a + pw, vF, y0 + 1.3, { e: 1 }); I.bx(M.birch, a, vB, y0, a + 0.05, vF, y0 + 1.22, { e: 1 }); I.bx(M.birch, a + pw - 0.05, vB, y0, a + pw, vF, y0 + 1.22, { e: 1 }); I.bx(M.birch, a, vB, y0, a + pw, vB + 0.04, y0 + 1.22, { e: 1 });
      I.bx(M.birch, a + pw - 0.75, vF - 0.04, y0, a + pw, vF, y0 + 1.22, { e: 99 });                                     // screen by the headboard
      D.bx(M.linen, a + 0.1, vB + 0.1, y0, a + pw - 0.1, vF - 0.1, y0 + 0.14, { e: 99 }); D.bx(M.warm, a + 0.1, vB + 0.045, y0 + 1.1, a + pw - 0.1, vB + 0.07, y0 + 1.14, { e: 99 });
      const c0 = I.P(a + 0.2, vF - 0.02, 0), c1 = I.P(a + 0.9, vF - 0.02, 0); D.quad(M.linen, [c1[0], y0 + 0.02, c1[2]], [c0[0], y0 + 0.02, c0[2]], [c0[0], y0 + 1.2, c0[2]], [c1[0], y0 + 1.2, c1[2]], { e: 0.5 }); D.quad(M.linen, [c0[0], y0 + 0.02, c0[2]], [c1[0], y0 + 0.02, c1[2]], [c1[0], y0 + 1.2, c1[2]], [c0[0], y0 + 1.2, c0[2]], { e: 0.5 }); }
    for (let i = 1; i <= n; i++) D.beam(M.silver, I.P(u0 + i * pw - 0.9, vF + 0.06, F0), I.P(u0 + i * pw - 0.9, vF + 0.06, 3.0), 0.03);
    I.bx(M.wall, u0 + n * pw, vB, F0, 35.6, vF, H1, { e: 0.7 }); f1(M.carpetG, 25.4, vF, EU[1] - 0.4, XE - 0.15);
    for (let i = 0; i < 3; i++) I.bx(M.warm, 27.6 + i * 2.42, 19.6, H1 - 0.012, 28.6 + i * 2.42, 19.7, H1 - 0.002, { e: 99, skip: 'py' }); }
  // --- the north block of the tenancy (u 37.1 .. 43.4): sound room on the west, 18 % grey Dolby 7.1.4 grading room on the east
  { const a = 37.12, b = 43.4;
    I.wall(M.wall, 'v', a, AR + 0.1, CV[0], F0, H1, 0.16, [{ a: 7.0, b: 8.0, y0: 0, y1: 2.4 }], { e: 0.6 }); I.wall(M.grey18, 'v', a, CV[1], W - 0.34, F0, H1, 0.16, [{ a: 13.6, b: 14.6, y0: 0, y1: 2.4 }], { e: 0.6 });
    I.wall(M.wall, 'v', b, AR + 0.1, W - 0.34, F0, H1, 0.16, [], { e: 0.6 }); I.wall(M.wall, 'u', 10.4, a, b, F0, H1, 0.16, [], { e: 0.6 });
    I.wall(M.grey18, 'u', 17.5, a, b, F0, H1, 0.16, [], { e: 0.6 });
    // sound room: grey slat walls, desk
    f1(M.carpetB2, a + 0.1, AR + 0.2, b - 0.1, 10.3); I.bx(M.greySlat, a + 0.09, 5.4, 0.3, a + 0.12, 10.2, 2.6, { e: 0.6 }); I.bx(M.greySlat, b - 0.12, 5.4, 0.3, b - 0.09, 10.2, 2.6, { e: 0.6 });
    { const p = I.P(40.3, 6.2); desk(D, M, p[0], F0, p[2], 2.2, 0.9, 0, { top: M.steelW, leg: M.steelG, mon: 2 }); I.bx(M.panel, 39, 7.2, H1 - 0.02, 41.6, 8.4, H1 - 0.005, { e: 1, skip: 'py' }); }
    // Dolby room: screen wall to the north (u = b), light slot, sculpted console, monitors
    const u0 = a + 0.1, u1 = b - 0.1, v0 = 10.5, v1 = 17.4, h = 3.3;
    for (const [p, q, r, s] of [[u1 - 0.03, v0, u1, v1], [u0, v0, u1, v0 + 0.03]]) I.bx(M.grey18, p, q, F0, r, s, h, { e: 0.6 });
    I.bx(M.grey18, u0, v0, h, u1, v1, H1, { e: 0.6 }); f1(M.microGrey, u0, v0, u1, v1);
    I.bx(M.greySlat, u0 + 0.03, v0 + 0.03, 0.3, u1 - 0.03, v0 + 0.06, 1.3, { e: 0.6 }); I.bx(M.greySlat, u0 + 0.03, v1 - 0.06, 0.3, u1 - 0.03, v1 - 0.03, 1.3, { e: 0.6 });
    const vc = (v0 + v1) / 2, sx = u1 - 0.035;
    I.bx(M.line, sx - 0.02, vc - 2.4, 0.55, sx, vc - 2.34, 3.0, { e: 99 }); I.bx(M.line, sx - 0.02, vc + 2.34, 0.55, sx, vc + 2.4, 3.0, { e: 99 }); I.bx(M.line, sx - 0.02, vc - 2.4, 2.94, sx, vc + 2.4, 3.0, { e: 99 });
    { const p = I.P(sx - 0.05, vc); D.box(M.black, p[0] - 1.42, 1.05, p[2], p[0] + 1.42, 2.65, p[2] + 0.05, { e: 99 }); D.quad(screenMat('earth', 1), [p[0] - 1.38, 1.1, p[2] + 0.056], [p[0] + 1.38, 1.1, p[2] + 0.056], [p[0] + 1.38, 2.6, p[2] + 0.056], [p[0] - 1.38, 2.6, p[2] + 0.056], { uv: [0, 0, 1, 1] }); }
    { const p = I.P(40.2, vc); D.at({ p: [p[0], F0, p[2]] }, () => { D.box(M.steelW, -1.5, 0.7, -0.5, 1.5, 0.76, 0.5); D.box(M.steelW, -1.45, 0.76, -0.5, 1.45, 0.92, -0.28);
        for (const s of [-1, 1]) { D.quad(M.steelW, [s * 1.2, 0, -0.5], [s * 1.2, 0, 0.1], [s * 1.2, 0.7, 0.45], [s * 1.2, 0.7, -0.5]); D.quad(M.steelW, [s * 1.2, 0, 0.1], [s * 1.2, 0, -0.5], [s * 1.2, 0.7, -0.5], [s * 1.2, 0.7, 0.45]); }
        D.box(M.black, -0.5, 0.78, -0.2, 0.5, 0.82, 0.3); chairAt(D, M, 0, 0, 0.95, Math.PI, M.black); chairAt(D, M, 1.0, 0, 1.0, Math.PI, M.black); });
      for (const dv of [-2.0, 0, 2.0]) { const q = I.P(u1 - 0.4, vc + dv); D.box(M.champagne, q[0] - 0.14, 1.0, q[2] - 0.12, q[0] + 0.14, 1.42, q[2] + 0.12); D.cyl(M.frameDark, q[0], F0, q[2], 0.03, 1.0, { seg: 6 }); } }
    I.bx(M.line, u0 + 0.04, v0 + 0.05, h - 0.03, u1 - 0.04, v0 + 0.11, h - 0.005, { e: 2 }); }
  // --- north of the tenancy the ground floor is not part of the office: plain back-of-house hall with the escape stair
  { const yL = F0 + 2.06, p = I.P(NV[0], 6.7), q = I.P(NV[0] + 12 * 0.26, 4.75); stair(I, M.micro, M.steelW, p[0], F0, p[2], Math.PI / 2, 1.7, yL, { run: 0.26 }); I.bx(M.micro, NV[0] + 12 * 0.26, NV[1] + 0.05, yL - 0.2, L - 0.34, NV[3] - 0.05, yL, { e: 0.6 });
    stair(I, M.micro, M.steelW, q[0], yL, q[2], -Math.PI / 2, 1.7, Y, { run: 0.26 }); I.wall(M.wall, 'u', 5.72, NV[0], NV[0] + 12 * 0.26, F0, Y + 1.0, 0.12, [], { e: 0.6 });
    I.bx(M.panel, 58, 9.5, H1 - 0.02, 60.6, 11, H1 - 0.005, { e: 1, skip: 'py' }); I.bx(M.panel, 46, 8.2, H1 - 0.02, 54, 8.6, H1 - 0.005, { e: 1.5, skip: 'py' }); }

  // ================================================================================================ 2F
  // void edge, bridge and stair-opening rails
  rail(I, M, I.P(AT - 0.06, 0.5, Y), I.P(AT - 0.06, 10.3, Y)); rail(I, M, I.P(AT - 0.06, 14.3, Y), I.P(AT - 0.06, W - 0.5, Y)); rail(I, M, I.P(hole[2], 10.3, Y), I.P(AT - 0.06, 10.3, Y)); rail(I, M, I.P(hole[2], 14.3, Y), I.P(AT - 0.06, 14.3, Y));
  rail(I, M, I.P(SO[0], SO[1], Y), I.P(SO[2], SO[1], Y)); rail(I, M, I.P(SO[2], 18.55, Y), I.P(SO[2], XE - 0.2, Y)); rail(I, M, I.P(SO[0], SO[1], Y), I.P(SO[0], W - 0.34, Y));
  rail(I, M, I.P(NV[0], NV[1], Y), I.P(NV[2] - 0.1, NV[1], Y)); rail(I, M, I.P(NV[0], NV[3], Y), I.P(NV[2] - 0.1, NV[3], Y)); rail(I, M, I.P(NV[0], 5.7, Y), I.P(NV[0], NV[3], Y));
  // --- long boardroom (west) and the small meeting room (east, behind the fins) either side of the bridge landing
  fl(M.carpetB, 12.6, 1.5, 18.6, 11.1); gbox(12.6, 1.5, 18.6, 11.1, Y, 3.0, ['v', 18.6, 5.8, 6.9]); meet(15.6, 6.3, Y, 7.6, 9, true); tv(15.6, 1.56, Y, 2.2, false);
  fl(M.carpetB, 12.6, 13.2, 18.6, W - 0.34); gbox(12.6, 13.2, 18.6, 17.4, Y, 3.0, ['u', 13.2, 16.6, 17.7]); meet(15.4, 15.3, Y, 3.4, 4, false); tv(12.66, 15.3, Y, 1.7, true);
  // --- lobby: folded steel reception desk, sloped luminous ceilings, then the double frosted-glass wall with the wide opening on the axis
  { const p = I.P(21.7, 3.0); D.at({ p: [p[0], Y, p[2]], ry: -Math.PI / 2 }, () => { D.box(M.fabricGrey, -1.1, 0, -0.42, 1.1, 1.05, -0.35); D.box(M.fabricGrey, -1.1, 1.0, -0.42, 1.1, 1.05, 0.25); D.box(M.fabricGrey, -1.1, 0, -0.42, -1.03, 1.05, 0.25); D.box(M.fabricGrey, 1.03, 0, -0.42, 1.1, 1.05, 0.25); });
    I.bx(M.panel, 20.4, 2.4, Y + 2.78, 23, 3.6, Y + 2.8, { e: 1, skip: 'py' }); I.bx(M.steelW, 20.38, 2.38, Y + 2.8, 23.02, 3.62, Y + 2.86, { e: 99 }); for (const [u, v] of [[20.5, 2.5], [22.9, 2.5], [20.5, 3.5], [22.9, 3.5]]) D.rod(M.steelW, I.P(u, v, Y + 2.86), I.P(u, v, EV), 0.006, 4);
    const HW = 25.2; I.bx(M.glassFrost, HW - 0.06, 0.4, Y + 0.02, HW - 0.03, 5.3, Y + 3.3, { e: 99 }); I.bx(M.glassFrost, HW + 0.03, 0.4, Y + 0.02, HW + 0.06, 5.3, Y + 3.3, { e: 99 }); I.bx(M.glassFrost, HW - 0.06, 12.2, Y + 0.02, HW - 0.03, XE - 0.2, Y + 3.3, { e: 99 }); I.bx(M.glassFrost, HW + 0.03, 12.2, Y + 0.02, HW + 0.06, XE - 0.2, Y + 3.3, { e: 99 });
    I.bx(M.steelW, HW - 0.1, 0.4, Y + 3.3, HW + 0.1, XE - 0.2, Y + 3.5, { e: 1.5 }); for (const v of [5.3, 12.2]) I.bx(M.steelW, HW - 0.1, v - 0.08, Y, HW + 0.1, v + 0.08, Y + 3.3, { e: 1.5 }); }
  for (const sg of [-1, 1]) { const k = (RG - EV) / (W / 2), yc = (t) => EV + (W / 2 - t) * k - 0.45, A = I.P(12.9, 9 + sg * 3.4, yc(3.4)), B = I.P(24.8, 9 + sg * 3.4, yc(3.4)), C = I.P(24.8, 9 + sg * 8.3, yc(8.3)), E = I.P(12.9, 9 + sg * 8.3, yc(8.3));
    I.quad(M.softbox, A, B, C, E, { e: 2 }); I.quad(M.softbox, A, B, C, E, { e: 2, flip: true }); }
  // --- hall (u 25.2 .. 44): five benches each side on mustard carpet, white concrete in the 7 m band on the axis
  fl(M.carpetY, 25.5, 0.4, 43.9, 5.25); fl(M.carpetY, 25.5, 12.2, 43.9, W - 0.34); fl(M.carpetY, 25.5, W - 0.34, EU[1] - 0.4, XE - 0.15);
  for (const u of [27.55, 31.15, 34.65, 38.25, 41.75]) for (const side of [-1, 1]) {
    const vs = side < 0 ? [1.4, 2.75, 4.1] : [13.75, 15.25, 16.75, 18.35], dl = side < 0 ? 1.32 : 1.46;
    for (const v of vs) { const p = I.P(u - 0.39, v), q = I.P(u + 0.39, v); desk(D, M, p[0], Y, p[2], dl, 0.74, 0, { mon: 0 }); desk(D, M, q[0], Y, q[2], dl, 0.74, Math.PI, { mon: 0 }); }
    const a = vs[0] - 0.7, b = vs[vs.length - 1] + 0.7, pa = I.P(u, a, Y), pb = I.P(u, b, Y);                           // white tube gantry (task light) over each bench
    D.rod(M.steelW, pa, [pa[0], Y + 1.75, pa[2]], 0.014, 5); D.rod(M.steelW, pb, [pb[0], Y + 1.75, pb[2]], 0.014, 5); D.rod(M.steelW, [pa[0], Y + 1.75, pa[2]], [pb[0], Y + 1.75, pb[2]], 0.014, 5);
    D.bx(M.line, u - 0.02, a + 0.3, Y + 1.72, u + 0.02, b - 0.3, Y + 1.735, { e: 99 }); }
  // island on the axis: olive tree planter, pantry box, sofa group (sheet: 27.3 .. 41.8 x 6.85 .. 10.8)
  { const p = I.P(29.2, 8.8); I.box(M.steelW, p[0] - 1.1, Y, p[2] - 1.1, p[0] + 1.1, Y + 0.78, p[2] + 1.1, { e: 0.8, skip: 'py' }); I.box(M.fabricGrey, p[0] - 1.02, Y + 0.7, p[2] - 1.02, p[0] + 1.02, Y + 0.72, p[2] + 1.02, { e: 99, skip: 'ny' });
    for (const s of [-1, 1]) { D.box(M.steelW, p[0] + s * 1.1, Y + 0.7, p[2] - 0.8, p[0] + s * 1.85, Y + 0.74, p[2] + 0.8); for (const dz of [-0.5, 0.5]) D.box(M.steelW, p[0] + s * 1.45 - 0.2, Y, p[2] + dz - 0.2, p[0] + s * 1.45 + 0.2, Y + 0.44, p[2] + dz + 0.2); }
    olive(D, M, p[0], Y + 0.72, p[2]); }
  { const a = 32.8, b = 36.4, c = 6.85, d = 10.8, h = Y + 3.0, fr = M.steelW;                                        // pantry box, white metal + glass over a 1 m dado, thin lid with a wide overhang
    for (const [u, v] of [[a, c], [a, d], [b, c], [b, d]]) I.bx(fr, u - 0.06, v - 0.06, Y, u + 0.06, v + 0.06, h, { e: 1 });
    I.bx(fr, a - 0.08, c - 0.08, h - 0.16, b + 0.08, d + 0.08, h, { e: 0.8 }); I.bx(fr, a - 0.7, c - 0.7, h, b + 0.7, d + 0.7, h + 0.09, { e: 0.8 });
    const side = (axis, w, s0, s1, door) => { const ops = door ? [{ a: door[0], b: door[1], y0: Y, y1: Y + 2.3 }] : []; I.wall(M.steelW, axis, w, s0, s1, Y, Y + 1.0, 0.08, ops, { e: 0.6 });
      if (door) { I.glaze(M.glassFrost, fr, axis, w, s0, door[0], Y + 1.0, h - 0.16, { nx: 1, ny: 1, fw: 0.04 }); I.glaze(M.glassFrost, fr, axis, w, door[1], s1, Y + 1.0, h - 0.16, { nx: 1, ny: 1, fw: 0.04 }); I.wall(fr, axis, w, door[0], door[1], Y + 2.3, h - 0.16, 0.06, [], { e: 99 }); }
      else I.glaze(M.glassFrost, fr, axis, w, s0, s1, Y + 1.0, h - 0.16, { nx: 3, ny: 1, fw: 0.04 }); };
    side('v', a, c, d, [8.3, 9.4]); side('v', b, c, d, [8.3, 9.4]); side('u', c, a, b, null); side('u', d, a, b, null);
    I.bx(M.steelW, a + 0.3, c + 0.1, Y, b - 0.3, c + 0.7, Y + 0.9, { e: 1 }); I.bx(M.steelBr, a + 0.25, c + 0.08, Y + 0.9, b - 0.25, c + 0.74, Y + 0.94, { e: 99 });
    I.bx(M.steelW, a + 0.3, d - 0.7, Y, b - 0.3, d - 0.1, Y + 0.9, { e: 1 }); I.bx(M.steelBr, a + 0.25, d - 0.74, Y + 0.9, b - 0.25, d - 0.08, Y + 0.94, { e: 99 });
    for (const [u, v] of [[33.6, 7.2], [34.4, 7.2], [35.6, 7.2]]) { const p = I.P(u, v); D.box(M.black, p[0] - 0.16, Y + 0.94, p[2] - 0.2, p[0] + 0.16, Y + 1.38, p[2] + 0.2); }
    I.bx(M.line, a + 0.3, c + 0.3, h - 0.18, b - 0.3, c + 0.36, h - 0.165, { e: 2 }); I.bx(M.line, a + 0.3, d - 0.36, h - 0.18, b - 0.3, d - 0.3, h - 0.165, { e: 2 }); }
  for (const [u, v, ry, l] of [[39.8, 7.4, Math.PI / 2, 2.2], [39.8, 10.3, -Math.PI / 2, 2.2], [38.0, 8.85, Math.PI, 1.6], [41.6, 8.85, 0, 1.6]]) { const p = I.P(u, v); sofa(D, M, p[0], Y, p[2], l, ry); }
  { const p = I.P(39.8, 8.85); table(D, M, p[0], Y, p[2], 1.0, 1.0, 0, M.birch, 0.38); }
  // indirect wash bars under every rafter, motorised white blinds under the ridge glazing (half drawn)
  for (let i = 2; i < 10; i++) for (const s of [-1, 1]) { const u = bays[i], k = (RG - EV) / (W / 2), y = (t) => EV + (W / 2 - t) * k - 0.75, a = I.P(u + 0.3, 9 + s * 3.6, y(3.6)), b = I.P(u + 0.3, 9 + s * 7.6, y(7.6)); D.beam(M.line, a, b, 0.07, 0.05); }
  for (let i = 0; i < 6; i++) { const u = SK[0] + 0.6 + i * 4.1, y = RG - 0.72; for (const s of [-1, 1]) { const a = I.P(u, 9 + s * 0.15, y + 0.52), b = I.P(u + 1.7, 9 + s * 0.15, y + 0.52), c = I.P(u + 1.7, 9 + s * (SW / 2 - 0.2), y - 0.5), d = I.P(u, 9 + s * (SW / 2 - 0.2), y - 0.5); D.quad(M.glassFrost, a, b, c, d, { e: 99 }); } }

  // --- north rooms (u 44 .. 54) under a 3.4 m lid; the 5 m catwalk on the axis ends in the stair lobby
  { const u0 = 44.0, u1 = 54.0, h = Y + 3.4, CH = Y + 5.0, CW = [7.8, 9.8];
    I.wall(M.wall, 'v', u0, 0.34, W - 0.34, Y, h + 0.2, 0.16, [{ a: CW[0], b: CW[1], y0: Y, y1: h + 0.2 }, { a: 3.0, b: 4.1, y0: Y, y1: Y + 2.3 }, { a: 11.6, b: 12.7, y0: Y, y1: Y + 2.3 }], { e: 0.6 });
    I.bx(M.ceil, u0, 0.34, h, u1, CW[0] - 0.08, h + 0.2, { e: 0.6 }); I.bx(M.ceil, u0, CW[1] + 0.08, h, u1, W - 0.34, h + 0.2, { e: 0.6 });
    // hall-facing front of the catwalk volume: deep teal, house-shaped, brushed-steel panels at the foot
    { const x = u0 - 0.09, e0 = Y, ap = Y + 6.1, vm = (CW[0] + CW[1]) / 2, hw = 3.0, ys = Y + 5.0, T = (a, b, c) => { I.tri(M.teal, a, b, c, { e: 1 }); I.tri(M.teal, b, a, c, { e: 1 }); };
      for (const s of [-1, 1]) { I.bx(M.teal, u0 - 0.1, vm + s * hw, e0 + 2.3, u0 - 0.085, vm + s * 1.0, ys, { e: 1 }); I.bx(M.steelBr, u0 - 0.11, vm + s * hw, e0, u0 - 0.085, vm + s * 1.0, e0 + 2.3, { e: 1 }); }
      I.bx(M.teal, u0 - 0.1, CW[0], CH - 0.3, u0 - 0.085, CW[1], ys, { e: 1 }); T(I.P(x, vm - hw, ys), I.P(x, vm + hw, ys), I.P(x, vm, ap)); }
    // catwalk: brushed steel walls, violet light ceiling
    I.bx(M.steelBr, u0 + 0.1, CW[0] - 0.08, Y, u1 + 0.2, CW[0], CH, { e: 0.6 }); I.bx(M.steelBr, u0 + 0.1, CW[1], Y, u1 + 0.2, CW[1] + 0.08, CH, { e: 0.6 }); I.bx(M.ceil, u0 + 0.1, CW[0] - 0.08, CH, u1 + 0.2, CW[1] + 0.08, CH + 0.06, { e: 0.6 });
    I.bx(M.skyblue, u0 + 0.3, CW[0] + 0.3, CH - 0.03, u1, CW[1] - 0.3, CH - 0.01, { e: 1, skip: 'py' });
    // fitting room (NW) + sample store
    fl(M.carpetB, u0 + 0.1, 0.4, 49.7, CW[0] - 0.1); I.wall(M.wall, 'v', 49.7, 0.34, CW[0] - 0.08, Y, h, 0.12, [{ a: 6.3, b: 7.3, y0: Y, y1: Y + 2.3 }], { e: 0.6 }); I.wall(M.wall, 'v', u1, 0.34, CW[0] - 0.08, Y, h, 0.12, [], { e: 0.6 });
    I.bx(M.softbox, 45.4, 2.4, h - 0.02, 48.6, 5.2, h - 0.005, { e: 1, skip: 'py' }); I.bx(M.panel, 50.8, 3.2, h - 0.02, 53, 4.4, h - 0.005, { e: 1, skip: 'py' });
    for (let i = 0; i < 3; i++) { const a = I.P(44.4 + i * 1.5, 0.5, Y), b = I.P(44.4 + i * 1.5, 1.9, Y), c = I.P(45.7 + i * 1.5, 1.9, Y); D.quad(M.linen, a, b, [b[0], Y + 2.2, b[2]], [a[0], Y + 2.2, a[2]], { e: 0.6 }); D.quad(M.linen, b, c, [c[0], Y + 2.2, c[2]], [b[0], Y + 2.2, b[2]], { e: 0.6 }); }
    D.rod(M.silver, I.P(44.6, 6.9, Y + 1.7), I.P(49.2, 6.9, Y + 1.7), 0.015, 6); for (const u of [44.6, 49.2]) D.rod(M.silver, I.P(u, 6.9, Y), I.P(u, 6.9, Y + 1.7), 0.015, 6);
    for (let i = 0; i < 9; i++) { const p = I.P(44.9 + i * 0.5, 6.9); D.box([M.sofa, M.black, M.carpetB3, M.beige][i % 4], p[0] - 0.26, Y + 0.75, p[2] - 0.02, p[0] + 0.26, Y + 1.66, p[2] + 0.02); }
    { const p = I.P(49.6, 3.2); D.box(M.mirror, p[0] - 0.9, Y + 0.1, p[2], p[0] + 0.9, Y + 2.1, p[2] + 0.02); }
    // Piaoyi's office (glass front to the hall side corridor), hardware / tool room (L), small store, east corridor
    I.wall(M.wall, 'u', 14.4, u0, 49.9, Y, h, 0.12, [{ a: 47.9, b: 48.9, y0: Y, y1: Y + 2.3 }], { e: 0.6 }); I.wall(M.wall, 'v', 50.0, CW[1] + 0.08, 15.75, Y, h, 0.12, [], { e: 0.6 }); I.wall(M.wall, 'u', 15.75, 50.0, u1, Y, h, 0.12, [{ a: 51.4, b: 52.4, y0: Y, y1: Y + 2.3 }], { e: 0.6 });
    I.wall(M.wall, 'v', 47.5, 14.4, W - 0.34, Y, h, 0.12, [{ a: 15.9, b: 16.9, y0: Y, y1: Y + 2.3 }], { e: 0.6 }); I.wall(M.wall, 'v', u1, CW[1] + 0.08, W - 0.34, Y, h, 0.12, [{ a: 16.0, b: 17.1, y0: Y, y1: Y + 2.3 }], { e: 0.6 });
    { const p = I.P(46.6, 12.4); desk(D, M, p[0], Y, p[2], 1.8, 0.8, 0, { leg: M.steelW, mon: 1 }); const q = I.P(45.0, 10.6); bike(D, M, q[0], Y, q[2], 0.4); I.bx(M.panel, 45.6, 11.4, h - 0.02, 48.2, 12.6, h - 0.005, { e: 1, skip: 'py' }); }
    { const p = I.P(52, 11.2); table(D, M, p[0], Y, p[2], 2.6, 0.9, Math.PI / 2, M.oak, 0.9); I.bx(M.steelW, 53.3, 10.1, Y, 53.9, 15.5, Y + 2.2, { e: 1 }); I.bx(M.panel, 50.8, 12, h - 0.02, 53.2, 13.2, h - 0.005, { e: 1, skip: 'py' }); I.bx(M.line, 47.8, 16.5, h - 0.02, 53.8, 16.6, h - 0.005, { e: 2, skip: 'py' }); }
    // stair lobby + yellow-tile washroom in the north block (u 54 .. 60.5)
    I.wall(M.wall, 'u', 3.6, u1, L - 0.3, Y, h, 0.14, [], { e: 0.6 }); I.wall(M.wall, 'u', 9.9, 55.2, L - 0.3, Y, h, 0.12, [{ a: 56.4, b: 57.4, y0: Y, y1: Y + 2.3 }], { e: 0.6 });
    I.bx(M.ceil, u1, 3.6, h, L - 0.3, W - 0.34, h + 0.12, { e: 0.7, skip: 'py' }); fl(M.tileW, 55.2, 9.96, L - 0.34, W - 0.34);
    I.bx(M.tileY, 56, W - 0.95, Y, 61.6, W - 0.36, Y + 0.88, { e: 0.6 }); I.bx(M.tileY, 56, W - 0.37, Y + 0.88, 61.6, W - 0.345, Y + 1.5, { e: 0.6 }); I.bx(M.tileY, 55.2, 9.96, Y, 55.26, W - 0.34, h, { e: 0.6 });
    { const a = I.P(56.3, W - 0.39, 0), b = I.P(61.3, W - 0.39, 0); D.quad(M.mirror, [a[0], Y + 1.55, a[2]], [b[0], Y + 1.55, b[2]], [b[0], Y + 2.5, b[2]], [a[0], Y + 2.5, a[2]]); D.bx(M.warm, 56.3, W - 0.42, Y + 1.5, 61.3, W - 0.39, Y + 1.54); }
    for (let i = 0; i < 3; i++) { I.bx(M.steelBr, 57.6 + i * 1.4, 10.0, Y, 57.64 + i * 1.4, 11.9, Y + 2.2, { e: 99 }); I.bx(M.steelBr, 57.6 + i * 1.4, 11.9, Y, 58.6 + i * 1.4, 11.94, Y + 2.2, { e: 99 }); }
    I.bx(M.softbox, 57, 13.2, h - 0.02, 60.4, 15.4, h - 0.005, { e: 1, skip: 'py' }); I.bx(M.panel, 54.5, 5.2, h - 0.02, 56.2, 8.6, h - 0.005, { e: 1, skip: 'py' });
  }
  g.add(K.build(), I.build(), D.build());
  // the lift car: a moving platform (see main.js: lifts)
  const lift = new THREE.Group(); lift.name = 'liftB5'; { const C = new Kit('lift', { e: 99, uv, collide: false }), [a, b, c, d] = hole; C.bx(M.steelBr, a + 0.12, b + 0.12, -0.08, c - 0.12, d - 0.12, 0.0); C.bx(M.mint, a + 0.12, b + 0.12, 2.5, c - 0.12, d - 0.12, 2.56); for (const [u, v] of [[a + 0.15, b + 0.15], [a + 0.15, d - 0.15], [c - 0.15, b + 0.15], [c - 0.15, d - 0.15]]) C.bx(M.mint, u - 0.03, v - 0.03, 0, u + 0.03, v + 0.03, 2.5); lift.add(C.build()); }
  lift.position.y = F0 + 0.085; g.add(lift);
  const lc = uv((hole[0] + hole[2]) / 2, (hole[1] + hole[3]) / 2);
  g.userData.lifts = [{ node: lift, x: lc[0], z: lc[1], hx: (hole[3] - hole[1]) / 2 - 0.15, hz: (hole[2] - hole[0]) / 2 - 0.15, y0: F0 + 0.085, y1: F2 - 0.02 + 0.085 }];
  return g;
}

/** Tesla Cybertruck as a folded-plate solid: 5.68 x 2.20 x 1.79 m. Local +X = front. */
function cybertruck(K, M) {
  const w = 1.0, prof = [[2.84, 0.5], [2.84, 0.98], [0.75, 1.79], [-2.84, 1.3], [-2.84, 0.5]];
  for (const s of [-1, 1]) { const P = prof.map((p) => [p[0], p[1], s * w]); if (s > 0) { K.quad(M.cyber, P[4], P[0], P[1], P[3], { e: 99 }); K.tri(M.cyber, P[3], P[1], P[2], { e: 99 }); } else { K.quad(M.cyber, P[0], P[4], P[3], P[1], { e: 99 }); K.tri(M.cyber, P[1], P[3], P[2], { e: 99 }); } }
  for (let i = 0; i < 4; i++) { const a = prof[i], b = prof[i + 1]; K.quad(i === 1 ? M.blackGloss : M.cyber, [a[0], a[1], w], [a[0], a[1], -w], [b[0], b[1], -w], [b[0], b[1], w], { e: 99 }); }
  K.quad(M.frameDark, [-2.84, 0.5, w], [-2.84, 0.5, -w], [2.84, 0.5, -w], [2.84, 0.5, w], { e: 99 });
  for (const s of [-1, 1]) { K.quad(M.blackGloss, [1.9, 1.3, s * 1.005], [0.75, 1.72, s * 1.005], [-1.2, 1.46, s * 1.005], [-1.2, 1.2, s * 1.005], { e: 99, flip: s < 0 }); K.box(M.frameDark, -2.6, 0.3, s * 0.9 - 0.12, 2.6, 0.55, s * 0.9 + 0.12); }
  for (const sx of [1.85, -1.75]) for (const s of [-1, 1]) { const gq = new THREE.CylinderGeometry(0.44, 0.44, 0.3, 14); gq.rotateX(Math.PI / 2); gq.translate(sx, 0.44, s * 0.92); K.geo(M.tire, gq); }
  K.box(M.line, 2.845, 0.93, -0.98, 2.85, 0.96, 0.98);
}
/** Olive tree, ~4.5 m: leaning grey trunk, a few limbs, sparse silver-green foliage. */
function olive(K, M, x, y, z) {
  const limbs = [[[0, 0, 0], [0.12, 1.3, 0.05], 0.11], [[0.12, 1.3, 0.05], [0.7, 2.6, 0.3], 0.07], [[0.12, 1.3, 0.05], [-0.6, 2.5, -0.35], 0.07], [[0.12, 1.3, 0.05], [0.0, 2.9, -0.5], 0.06], [[0.7, 2.6, 0.3], [1.1, 3.5, 0.7], 0.04], [[-0.6, 2.5, -0.35], [-1.0, 3.4, 0.1], 0.04], [[0, 2.9, -0.5], [0.2, 3.9, -0.8], 0.035]];
  for (const [a, b, r] of limbs) K.rod(M.oliveTrunk, [x + a[0], y + a[1], z + a[2]], [x + b[0], y + b[1], z + b[2]], r, 7);
  let s = 7; const rn = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const tips = [[1.1, 3.5, 0.7], [-1.0, 3.4, 0.1], [0.2, 3.9, -0.8], [0.7, 2.6, 0.3], [-0.6, 2.5, -0.35], [0.0, 2.9, -0.5]];
  for (let i = 0; i < 230; i++) { const t = tips[i % tips.length], rr = 0.07 + rn() * 0.09, d = 0.15 + rn() * 0.95, a = rn() * 6.283, e = (rn() - 0.35) * 1.6;
    const gq = new THREE.SphereGeometry(rr, 5, 4); gq.scale(1.5, 0.55, 1.2); gq.rotateY(rn() * 3); gq.translate(x + t[0] + Math.cos(a) * d * Math.cos(e), y + t[1] + 0.25 + Math.sin(e) * d * 0.8, z + t[2] + Math.sin(a) * d * Math.cos(e)); K.geo(M.olive, gq); }
  for (let i = 0; i < 12; i++) { const t = tips[i % 3], a = rn() * 6.283; K.rod(M.oliveTrunk, [x + t[0], y + t[1], z + t[2]], [x + t[0] + Math.cos(a) * 0.7, y + t[1] + 0.2 + rn() * 0.6, z + t[2] + Math.sin(a) * 0.7], 0.012, 4); }
}
/** Road bike on a stand. */
function bike(K, M, x, y, z, ry) {
  K.at({ p: [x, y, z], ry }, () => { for (const sx of [-0.5, 0.5]) { const gq = new THREE.TorusGeometry(0.33, 0.015, 5, 20); gq.translate(sx, 0.35, 0); K.geo(M.black, gq); }
    K.beam(M.red, [-0.5, 0.35, 0], [-0.1, 0.85, 0], 0.03); K.beam(M.red, [-0.1, 0.85, 0], [0.4, 0.82, 0], 0.03); K.beam(M.red, [0.4, 0.82, 0], [0.5, 0.35, 0], 0.03); K.beam(M.red, [-0.1, 0.85, 0], [0.0, 0.33, 0], 0.03); K.beam(M.red, [0.0, 0.33, 0], [-0.5, 0.35, 0], 0.025); K.beam(M.red, [0.0, 0.33, 0], [0.4, 0.82, 0], 0.03); K.box(M.black, -0.2, 0.9, -0.05, 0.02, 0.94, 0.05); });
}

export const plan = (g, u, v, y = 0) => { const [x, z] = uv(u, v); return g.localToWorld(new THREE.Vector3(x, y, z)); };
export const dims = { L, W };
