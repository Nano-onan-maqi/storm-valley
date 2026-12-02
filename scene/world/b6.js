// 6# STORMBASE — the MediaStorm headquarters, rebuilt from the two tours in 参考/ (2023-05 official tour, 2024-11 visit) and the
// Aqara 3D floor model that appears on a tablet in the 2023 tour (assets/12_b6_stormbase_analysis). Notes: scene/B6_NOTES.md.
// 51.0 x 20.6 m, eight bays of 6.375 m, three floors (3000 m2 in all):
//   1F  lobby + dog-leg timber stair (SE), exhibition hall with the STORM BASE wall, LED hall, east studio, lab, studios, north core
//   2F  the main office floor: snack shop, coffee bar, big meeting room, bench desks either side of the timber-floored "atrium"
//   3F  a mezzanine ring round the void over that timber floor (two slides come down from it), review / mixing rooms at the north end
// Plan coordinates: u = 0 (south gable) .. 51 (north), v = 0 (west, lawn) .. 20.6 (east, water alley).
import * as THREE from 'three';
import { Kit } from '../eng/kit.js';
import { roof, monitor, gableEnd, portals, fins, rail, stair, w2 } from './parts.js';
import { desk, chairAt, sofa, table, pendant, eggCushion, dartMachine, clawMachine, mascot, fridge, plant, clothesRail, bike, lockerWall, appliance, wallScreen } from './props.js';
import { sign, screenMat } from './mats.js';
import { logoGeo } from './logo.js';
import { LOGO } from './logo.data.js';
import { WORD } from './word.data.js';

const L = 51, W = 20.6, BAY = 6.375, F0 = 0.06, F2 = 4.2, F3 = 7.07, EV = 9.3, RG = 12.9, MT = 14.2;
const uv = (u, v) => [v - W / 2, L / 2 - u];
const yRoof = (v) => EV + (W / 2 - Math.abs(v - W / 2)) * ((RG - EV) / (W / 2));
const G = (k) => k * BAY;
// v12 (2026-12-01, user: 「屋顶的顶灯对着地板，和原视频中的位置都是不一样的…滑梯的长度也是不对的…空间关系也要一比一」): the atrium re-measured from a
// structure-from-motion solve of the 2023 tour 09:12-10:22 (62 frames; 1.05 m per unit from the camera height, the presenter and the 1.1 m balustrade).
// The void is two bays, not one 25 m well: bay A over the two slides (7.1 x 6.2 m, centred under the ridge light) and a narrower bay B beyond a 1.5 m
// slab band; the 2F ceiling at the void edge is 2.63 m and the 3F floor 2.87 m above 2F (it was 3.3 m: the white stair's 19 risers are 151 mm, not 174).
const VA = [13.25, 7.2, 20.37, 13.4], VB = [21.84, 8.72, 28.4, 13.13];   // [u0, v0, u1, v1] of the two openings in the 3F slab
const VW = VA[1], VE = VA[3], AU = [VA[0], 38.4];                       // AU[1]: the white wall that closes the 2F open floor to the north
const VG = 18.0;                                                     // 1F east glazing line (colonnade outside it)
// v11 (2026-12-01, user: 「六号楼大门明明是对应着楼梯，进门右拐才是电梯」) — the entrance re-measured from the tours, frame by frame:
// the 2023 tour 02:48 looks straight through the glass front up the timber stair (1-point view; camera height, lens and depths solved
// from the 17 lit tread nosings), the 2024 visit 01:04-01:32 walks in past a black-framed glass lift standing just inside on the right.
// So the door sits on the stair's axis at the SE corner (glass 5.9 x 3.45 m, its south edge flush with the lobby's south wall) and the
// lift stands right of it; before v11 the door was 5.6 m further north, facing the hall, and the only lift was at the north core.
// Stair: base of three seat-steps 4.2 m inside the glass, run 1 (south, 14 risers) starts 6.2 m in, landing at 17 risers, run 2 (north, 11).
const SW = { u0: 0.36, um: 2.62, u1: 4.95, v0: 7.5, vl: 10.16, v1: 13.8, v2: 13.02, vh: 13.02 }; /* v12 (user, 2024 03:24 screenshot): the 2F glass balustrade over run 1 runs straight from the south wall to the stair mouth at v 13.02, no notch — the slab covers run 1 only east of v2 */   // vh: the 2F slab covers run 1 east of here (2.1 m headroom); the darts / claw machines stand on it (2024 03:24-03:45)   // lobby stairwell: run 1 (south) v1 -> vl, landing west of vl, run 2 (north) vl -> v2
const CORE = [39.3, 4.6, 43.8, 8.6], WS = [10.69, 3.4, 16.2, 4.6];   // north stair, white stair 2F -> 3F
const LIFTE = [7.1, 17.6, 9.4, 19.75];                                // v11: the glass lift just inside the front door, on the right (doors face south, toward the stair)

export function buildB6(M) {
  const g = new THREE.Group(); g.name = 'B6'; const [cx, cz] = w2(477, 924); g.position.set(cx, 0, cz); g.rotation.y = -(1.8 * Math.PI) / 180;
  const LT = new Kit('b6letters', { e: 99, uv, collide: false }), K = new Kit('b6shell', { e: 0.6, uv }), I = new Kit('b6in', { e: 0.42, uv }), D = new Kit('b6decor', { e: 99, uv, collide: false }), C = new Kit('b6col', { e: 99, uv });
  // invisible collision boxes for furniture (the decor kit itself is not solid): centre (u, v), half sizes, base, height
  const blk = (u, v, du, dv, y, h) => C.bx(M.collider, u - du, v - dv, y, u + du, v + dv, y + h);
  const sofaS = (u, v, y, l, ry, m) => { const p = I.P(u, v), along = Math.abs(Math.sin(ry)) > 0.5; sofa(D, M, p[0], y, p[2], l, ry, m); blk(u, v, along ? l / 2 : 0.46, along ? 0.46 : l / 2, y, 0.72); };
  const w2l = (axis, w, s0, s1, y0, y1, ops, out, inn, sgn) => { K.wall(out, axis, w + sgn * 0.085, s0, s1, y0, y1, 0.17, ops, { e: 1.6 }); K.wall(inn, axis, w - sgn * 0.085, s0, s1, y0, y1, 0.17, ops, { e: 0.6 }); };
  const H1 = F2 - 0.55, H2 = F3 - 0.24, RH = (F2 - F0) / 28, yP = F0 + 3 * RH, yL = yP + 14 * RH;         // 1F / 2F ceilings; lobby stair riser (28 of 14.8 cm), plinth and landing levels

  // ================================================================================================ shell
  const sl = [14.3 - L / 2, 40.9 - L / 2], MW = 7.7;          // roof monitor as it measures on the orthophoto: 26.5 x 7.7 m
  roof(K, 'z', L / 2, W / 2, EV, RG, { top: M.roofL, under: M.ceil, e: 2, ei: 0.7, open: { s0: sl[0], s1: sl[1], w: MW } });
  monitor(K, 'z', sl[0], sl[1], MW, W / 2, EV, RG, MT, { glass: M.glass, frame: M.steelW, top: M.roofL, under: M.ceil, bay: 2.04 });
  gableEnd(K, 'z', -L / 2, -1, W / 2, EV, RG, { out: M.bronze, in: M.wall });       // south gable: solid (the stair and the snack shop back onto it)
  gableEnd(K, 'z', L / 2, 1, W / 2, EV, RG, { out: M.bronze, in: M.wall, ops: [{ a: -1.0, b: 0.2, y0: F0, y1: 2.4 }] });
  // --- lawn side (west): dark metal pilasters on the grid, one big window per bay on 1F and 2F, a low ribbon window under the eave on 3F
  const wOps = [], eUp = [], eLo = [];
  for (let k = 0; k < 8; k++) { const a = G(k) + 0.75, b = G(k + 1) - 0.75;
    wOps.push({ a, b, y0: 0.25, y1: 3.45 }, { a, b, y0: 4.75, y1: 7.0 }, { a, b, y0: F3 + 0.55, y1: F3 + 1.45 });
    eUp.push({ a, b, y0: F2 + 0.12, y1: 7.0 }, { a, b, y0: F3 + 0.55, y1: F3 + 1.45 }); if (G(k) >= 12.7) eLo.push({ a: G(k) + 0.3, b: G(k + 1) - 0.3, y0: 0.12, y1: 3.4 }); }
  w2l('u', 0.17, 0.3, L - 0.3, 0, EV, wOps, M.silverPanel, M.wall, -1);                 // the long walls stop at the gable walls (no coplanar end caps)
  for (const q of wOps) K.glaze(M.glass, M.frameDark, 'u', 0.17, q.a, q.b, q.y0, q.y1, { nx: 4, ny: q.y1 < 4 ? 3 : q.y1 < F3 ? 2 : 1, inner: M.steelW, os: -1 });
  for (let k = 0; k <= 8; k++) K.bx(M.silverDeep, Math.max(-0.1, G(k) - 0.45), -0.16, 0, Math.min(L + 0.1, G(k) + 0.45), 0, EV - 0.3, { e: 2 });
  K.bx(M.silverPanel, 0, -0.08, 3.62, L, 0, 4.58, { e: 3 }); K.bx(M.silverPanel, -0.5, -0.5, EV - 0.3, L + 0.5, 0, EV + 0.2, { e: 3 });
  K.floor(M.lawn, -2.0, -14.0, L + 0.5, -0.5, 0.025, { e: 2 });      // v12: the lawn runs up to the lawn facade (2023 02:01: grass, star tents, timber tables)
  // --- alley side (east): 2F / 3F on the roof line behind the vermilion fins; on 1F the glazing stands back 2.6 m behind the colonnade,
  //     except at the south end where the white 影视飓风 entrance box projects past the colonnade line
  const EB = [-2.2, 9.6], ED = [0.62, 6.52];                               // v11: entrance box (wraps the SE corner, 2.2 m past the gable) and its glass front (along u)
  eLo.unshift({ a: EB[1] + 0.3, b: G(2) - 0.3, y0: 0.12, y1: 3.4 });         // v11: the colonnade glazing now starts at the box: from it you look into the hall and the STORM BASE wall (2024 visit 01:14-01:18)
  w2l('u', W - 0.17, 0.3, L - 0.3, H1, EV, eUp, M.bronze, M.wall, 1);
  for (const q of eUp) K.glaze(M.glass, M.frameDark, 'u', W - 0.17, q.a, q.b, q.y0, q.y1, { nx: 5, ny: 1, inner: M.steelW, os: 1 });
  w2l('u', VG, EB[1], L - 0.3, 0, H1, eLo, M.bronze, M.wall, 1); for (const q of eLo) K.glaze(M.glass, M.frameDark, 'u', VG, q.a, q.b, q.y0, q.y1, { nx: 4, ny: 2 });
  for (let k = 2; k <= 8; k++) K.bx(M.charcoal, Math.min(L - 0.5, G(k)) - 0.28, W - 0.78, 0, Math.min(L - 0.5, G(k)) + 0.28, W - 0.22, H1, { e: 2 });        // colonnade columns (wrap the portal legs)
  K.bx(M.oak, EB[1], VG + 0.18, H1 - 0.06, L - 0.32, W - 0.02, H1 - 0.005, { e: 2, skip: 'py' });                                   // timber-slat soffit of the colonnade
  K.bx(M.charcoal, -0.5, W, EV - 0.5, L + 0.5, W + 0.5, EV + 0.2, { e: 3 });       // the vermilion fin screen and its orange beam belong to the alley (world/shells.js); north of the alley the fins are hung here
  fins(K, M.orangeFin, K.P(49.0, W + 0.03, 0), K.P(L, W + 0.03, 0), F2 + 0.7, EV - 0.5, { nrm: [1, 0, 0], step: 0.3, d: 0.3, w: 0.06 });
  { // v8 — the entrance as it is (2023 tour 02:15–02:20, 2024 visit 01:10): a smooth white box 8 x 5 m standing out past the colonnade, a doorway
    // 5.4 x 3.7 m at its face whose jambs and soffit taper in to frameless glass 1.1 m back, the real 影视飓风 mark as raised lit letters over it,
    // a dark STORMCREW mat, the orange perforated canopy just above (world/shells.js).
    // v11: the doorway's south reveal is the lobby's south wall (the gable): the glass starts 0.3 m in from it, the opening 6.5 x 3.9 m
    const [a, b] = EB, vo = W + 0.5, top = 5.05, vd = W - 0.6, m = M.white, O = [0.32, 6.84, 3.9], N = [ED[0], ED[1], 3.45], vf = vo - 0.2, q = (u, v, y) => K.P(u, v, y);
    K.bx(m, a, VG, 0, -0.005, vo, top, { e: 1.2, skip: 'ny nz' });                                                 // the part of the box standing past the south gable: solid
    K.wall(m, 'v', b - 0.1, VG + 0.17, vo, 0, top - 0.2, 0.2, [], { e: 1.2 });
    K.wall(m, 'u', vo - 0.1, 0, b - 0.2, 0, top - 0.2, 0.2, [{ a: O[0], b: O[1], y0: 0, y1: O[2] }], { e: 1.0 }); K.bx(m, 0, W, top - 0.2, b, vo, top, { e: 1.5 });
    K.quad(m, q(O[0], vf, 0), q(N[0], vd, 0), q(N[0], vd, N[2]), q(O[0], vf, O[2]), { e: 0.7 });                       // south jamb, splayed
    K.quad(m, q(N[1], vd, 0), q(O[1], vf, 0), q(O[1], vf, O[2]), q(N[1], vd, N[2]), { e: 0.7 });                       // north jamb
    K.quad(m, q(N[0], vd, N[2]), q(N[1], vd, N[2]), q(O[1], vf, O[2]), q(O[0], vf, O[2]), { e: 0.7 });                 // soffit, falling toward the glass
    K.wall(M.wall, 'u', vd, 0.3, N[0], 0, H1, 0.16, [], { e: 0.7 }); K.wall(M.wall, 'u', vd, N[1], b - 0.2, 0, H1, 0.16, [], { e: 0.7 }); K.wall(M.wall, 'u', vd, N[0], N[1], N[2], H1, 0.16, [], { e: 0.7 });
    const um = (N[0] + N[1]) / 2; K.glaze(M.glass, M.steelBr, 'u', vd, N[0], um - 0.95, F0, N[2], { fw: 0.02 }); K.glaze(M.glass, M.steelBr, 'u', vd, um + 0.95, N[1], F0, N[2], { fw: 0.02 });   // frameless panes; the 1.9 m doorway stands open
    K.bx(M.micro, N[0], W - 0.34, 0, N[1], vd + 0.08, F0, { e: 0.8, skip: 'ny' }); K.bx(M.stone, O[0] - 0.3, vd + 0.08, 0, O[1] + 0.3, vo + 0.6, F0, { e: 1 });
    K.bx(M.charcoal, um - 1.6, vo + 0.2, F0, um + 1.6, vo + 1.9, F0 + 0.02, { e: 99 });                                // the door mat
    { const p0 = K.P(um - 1.35, vo + 1.5, 0), p1 = K.P(um + 1.35, vo + 0.6, 0), y = F0 + 0.026;
      K.quad(sign('STORMCREW®', { w: 1024, h: 340, font: 'bold 150px "Helvetica Neue", Helvetica, Arial, sans-serif', spacing: 10, glow: 0.5 }), [p0[0], y, p0[2]], [p0[0], y, p1[2]], [p1[0], y, p1[2]], [p1[0], y, p0[2]], { e: 99, uv: [0, 0, 1, 1] }); }
    K.bx(M.frameDark, N[1] + 0.2, vd + 0.5, 1.2, N[1] + 0.26, vd + 0.62, 1.5, { e: 99 });                              // card reader on the north jamb
    for (const du of [-0.9, -2.4]) { const p = K.P(O[0] + du + 0.6, vo + 1.0, 0); K.cyl(M.steelBr, p[0], F0, p[2], 0.16, F0 + 0.03, { seg: 14 }); K.cyl(M.steelBr, p[0], F0, p[2], 0.025, F0 + 0.95, { seg: 8 }); }
    { const g = logoGeo(LOGO, 3.2, 0.07); g.rotateY(Math.PI / 2); const p = K.P((O[0] + O[1]) / 2, vo + 0.03, 0); g.translate(p[0], (O[2] + top - 0.2) / 2 + 0.02, p[2]); K.geo(M.logo, g); } }
  portals(K, 'z', Array.from({ length: 9 }, (_, k) => Math.min(L - 0.5, Math.max(0.5, G(k))) - L / 2), W / 2, EV, RG, { mat: M.steelW, cw: 0.3, inset: 0.52, purlins: [4.4, 7.2] });
  // STORMBASE letters standing on the west eave at the south end, DJI Dock on its platform on the west slope
  { const y = EV + 0.25, a = K.P(2.5, -0.25, 0), b = K.P(17.5, -0.25, 0);
    { const hgt = 1.9, g = logoGeo(WORD, hgt * WORD.aspect, 0.28); g.rotateY(-Math.PI / 2); const c = K.P(10, -0.22, 0); g.translate(c[0], y + hgt / 2, c[2]); if (K.M) g.applyMatrix4(K.M); { const s = new THREE.Mesh(g, M.signPaint); s.name = 'b6signWord'; s.castShadow = s.receiveShadow = true; s.userData.gi = false; s.userData.collide = false; K.mesh(s); }   // v10: white paint (M.signPaint), kept out of the bake's mesh list                  // v8: solid letters (DIN Condensed), 1.75 m tall, on struts
      for (let k = 0; k < 9; k++) { const p = K.P(10 - hgt * WORD.aspect / 2 + (k + 0.5) * hgt * WORD.aspect / 9, 0.05, 0); K.beam(M.frameDark, [p[0], y + 0.9, p[2]], [p[0] + 0.9, y - 0.1, p[2]], 0.05, 0.05); } }
    const d = K.P(8, 6.4, 0); K.box(M.frameDark, d[0] - 1.1, yRoof(6.4) - 0.3, d[2] - 1.1, d[0] + 1.1, yRoof(6.4) + 0.75, d[2] + 1.1, { e: 99 }); K.box(M.white, d[0] - 0.55, yRoof(6.4) + 0.75, d[2] - 0.45, d[0] + 0.55, yRoof(6.4) + 1.4, d[2] + 0.45, { e: 99 }); }

  // ================================================================================================ floors
  // plate: a slab with rectangular holes, cut into cells along the hole edges
  const plate = (y, th, rect, holes, top) => { const [a, b, c, d] = rect, us = [a, c], vs = [b, d];
    for (const h of holes) { for (const u of [h[0], h[2]]) if (u > a + 1e-6 && u < c - 1e-6) us.push(u); for (const v of [h[1], h[3]]) if (v > b + 1e-6 && v < d - 1e-6) vs.push(v); }
    us.sort((p, q) => p - q); vs.sort((p, q) => p - q);
    for (let i = 0; i < us.length - 1; i++) { if (us[i + 1] - us[i] < 1e-6) continue; let run = null;
      for (let j = 0; j < vs.length - 1; j++) { const um = (us[i] + us[i + 1]) / 2, vm = (vs[j] + vs[j + 1]) / 2, inside = vs[j + 1] - vs[j] < 1e-6 || holes.some((h) => um > h[0] && um < h[2] && vm > h[1] && vm < h[3]);
        if (!inside) { if (run) run[1] = vs[j + 1]; else run = [vs[j], vs[j + 1]]; }
        if ((inside || j === vs.length - 2) && run) { I.bx(M.ceil, us[i], run[0], y - th, us[i + 1], run[1], y, { e: 0.6, skip: 'py' }); I.floor(top, us[i], run[0], us[i + 1], run[1], y + 0.001, { e: 0.4 }); run = null; } } } };
  const fin = (m, u0, v0, u1, v1, y) => I.floor(m, u0, v0, u1, v1, y + 0.018, { e: 0.4 });      // finishes lie 18 mm proud of the slab: far enough apart for the depth buffer
  I.bx(M.micro, 0.34, 0.34, 0, L - 0.3, W - 0.34, F0, { e: 0.6, skip: 'ny' }); fin(M.stone, EB[1], VG + 0.1, L - 0.3, W - 0.34, F0);
  const stairHoles = [[SW.u0, SW.v0, SW.um, SW.vh], [SW.um, SW.v0, SW.u1, SW.v2]];                                // v11: run 1's void runs to its foot, run 2 lands at v2
  const holeOf = (R) => [R[0] - 0.03, R[1] - 0.03, R[2] + 0.03, R[3] + 0.03], liftHoleE = holeOf(LIFTE);   // 3 cm clear of the glass shafts
  plate(F2, F2 - H1, [0.34, 0.34, L - 0.3, W - 0.34], [...stairHoles, CORE, liftHoleE], M.micro);
  plate(F3, F3 - H2, [0.34, 0.34, L - 0.3, W - 0.34], [VA, VB, CORE, WS], M.microGrey);      // the entrance lift serves 1F and 2F only: at 3F it would stand under the low east eave      // the slab between the two holes is the bridge
  for (const [k, v] of [[2, 6.4], [3, 6.4], [4, 6.4], [5, 6.4], [6, 6.4], [3, 13.85], [4, 13.85], [5, 13.85], [6, 13.85]]) I.bx(M.steelW, G(k) - 0.22, v - 0.22, F2, G(k) + 0.22, v + 0.22, H2, { e: 1.5 });      // two rows of square columns carry the mezzanine edges (the halls below are column-free)
  const door = (a, b, y) => ({ a, b, y0: y, y1: y + 2.3 });

  // ================================================================================================ 1F
  // --- lobby stair (2023 tour 02:48 / 04:15, 2024 visit 01:28): three wide timber seat-steps, run 1 west along the south wall to a
  //     timber landing, run 2 back east on its north side up to 2F. The plinth carries on along the south side of the hall.
  // v11: three timber seat-steps, the stair foot 4.2 m inside the glass, their NE corners cut on the diagonal (2023 tour 02:48, 2024 visit 01:28)
  const prism = (m, pts, y0, y1, o = { e: 0.6 }) => { const P3 = (q, y) => I.P(q[0], q[1], y), n = pts.length, cu = pts.reduce((s, q) => s + q[0], 0) / n, cv = pts.reduce((s, q) => s + q[1], 0) / n;
    const face = (A, B, C, D, out) => { const nr = new THREE.Vector3().subVectors(new THREE.Vector3(...B), new THREE.Vector3(...A)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...D), new THREE.Vector3(...A)));
      if (nr.dot(out) < 0) I.quad(m, D, C, B, A, o); else I.quad(m, A, B, C, D, o); };
    const c0 = P3([cu, cv], y1);
    for (let i = 0; i < n; i++) { const qa = pts[i], qb = pts[(i + 1) % n], A = P3(qa, y1), B = P3(qb, y1), up = new THREE.Vector3(0, 1, 0);
      const nt = new THREE.Vector3().subVectors(new THREE.Vector3(...A), new THREE.Vector3(...c0)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...B), new THREE.Vector3(...c0)));
      if (nt.dot(up) >= 0) I.tri(m, c0, A, B, o); else I.tri(m, c0, B, A, o);
      const mid = P3([(qa[0] + qb[0]) / 2, (qa[1] + qb[1]) / 2], y0), out = new THREE.Vector3(mid[0] - c0[0], 0, mid[2] - c0[2]);
      face(P3(qa, y0), P3(qb, y0), P3(qb, y1), P3(qa, y1), out); } };
  for (let i = 0; i < 3; i++) { const u0 = SW.u0 + i * 0.004, w0 = 0.36 + i * 0.004, vE = 15.84 - 0.49 * i, uN = 7.2 - 0.45 * i, c = 1.25;
    prism(M.woodStep, [[u0, w0], [u0, vE], [uN - c, vE], [uN, vE - c], [uN, w0]], F0, F0 + (i + 1) * RH); }
  { const a = I.P((SW.u0 + SW.um) / 2 - 0.02, SW.v1), b = I.P((SW.um + SW.u1) / 2 + 0.02, SW.vl);
    stair(I, M.woodStep, M.wall, a[0], yP, a[2], Math.PI, SW.um - SW.u0 - 0.05, yL, { run: (SW.v1 - SW.vl) / 14, n: 14, glow: M.warm }); stair(I, M.woodStep, M.wall, b[0], yL, b[2], 0, SW.u1 - SW.um - 0.05, F2, { run: (SW.v2 - SW.vl) / 11, n: 11, glow: M.warm });
    // v11: the landing is a floating white slab and the plinth runs on under it and under the low end of run 2 (2023 05:53, from the plinth);
    // run 1 has glass on its north side; run 2 glass on its north side (to the hall) and a solid white folded plate on its south side (2024 03:24)
    I.bx(M.woodStep, SW.u0, SW.v0 + 0.06, yL - 0.04, SW.u1, SW.vl, yL, { e: 0.7 }); I.bx(M.wall, SW.u0, SW.v0 + 0.06, yL - 0.3, SW.u1, SW.vl, yL - 0.04, { e: 0.8 });
    C.bx(M.collider, SW.u0, SW.v0, yP, SW.u1, SW.vl, yL - 0.3); C.bx(M.collider, SW.um, SW.vl, yP, SW.u1, 11.2, yL - 0.3); { const t0 = C.P(SW.um, SW.v1, yP), t1 = C.P(SW.um, SW.vl, yP), t2 = C.P(SW.um, SW.vl, yL - 0.3); C.tri(M.collider, t0, t1, t2); C.tri(M.collider, t1, t0, t2); }   // headroom under 2 m: nobody walks in there
    rail(I, M, I.P(SW.um - 0.04, SW.v1, yP), I.P(SW.um - 0.04, SW.vl, yL)); rail(I, M, I.P(SW.u1 - 0.03, SW.vl, yL), I.P(SW.u1 - 0.03, SW.v2, F2));
    rail(I, M, I.P(SW.um + 0.06, SW.vl, yL), I.P(SW.um + 0.06, SW.v2, F2));      /* v12 (user, 2024 03:24 screenshot): run 2's south side is frameless glass with a steel rail, continuing the 2F balustrade straight down — not a solid white parapet */
    I.wall(M.wall, 'u', SW.v0, 0.34, SW.u1, F0, H2, 0.16, [], { e: 0.8 });                                                  // west wall of the stairwell (white), with 無限進步 high on its east face
    { // 無限進步 as raised white letters (2023 tour 05:54): the glyphs are rasterised and extruded 11 cm off the wall, run by run
      const cw = 360, ch = 90, cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.font = '900 80px "PingFang TC", "PingFang SC", "Heiti TC", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('無限進步', cw / 2, ch / 2 + 4);
      const d = g.getImageData(0, 0, cw, ch).data, uA = 1.1, uB = 4.2, yA = 4.62, yB = 5.5, du = (uB - uA) / cw, dy = (yB - yA) / ch;
      for (let y = 0; y < ch; y++) { let x = 0; while (x < cw) { while (x < cw && d[(y * cw + x) * 4 + 3] < 128) x++; const x0 = x; while (x < cw && d[(y * cw + x) * 4 + 3] >= 128) x++;
        if (x > x0) { const y1 = yB - y * dy; LT.bx(M.white, uA + x0 * du, SW.v0 + 0.085, y1 - dy, uA + x * du, SW.v0 + 0.195, y1, { e: 99 }); } } } }
    I.bx(M.softbox, SW.u0 + 0.3, SW.v0 + 0.5, H2 - 0.03, SW.u1 - 0.3, SW.v2 - 0.4, H2 - 0.008, { e: 1, skip: 'py' });       // luminous ceiling over the stairwell
    { const a = I.P(0.68, 14.55), b = I.P(0.82, 13.65); dartMachine(D, M, a[0], F2, a[2], Math.PI); clawMachine(D, M, b[0], F2, b[2], Math.PI); blk(0.68, 14.55, 0.3, 0.36, F2, 2.2); blk(0.82, 13.65, 0.47, 0.47, F2, 1.84); /* v12: the claw machine stands right at the balustrade, the darts machine east of it */   // v11: on 2F at the stair top, against the south wall (2024 03:24-03:45)
      D.bx(M.charcoal, 1.0, 14.2, F2 + 0.018, 2.4, 14.9, F2 + 0.03, { e: 99 }); for (const v of [15.25, 15.65]) { const q = I.P(0.85, v); D.box(M.white, q[0] - 0.22, F2, q[2] - 0.18, q[0] + 0.22, F2 + 0.9, q[2] + 0.18, { e: 99 }); } blk(0.85, 15.45, 0.24, 0.4, F2, 0.9); }   // the DART mat, the bins
    rail(I, M, I.P(SW.u0, SW.vh, F2), I.P(SW.um, SW.vh, F2)); rail(I, M, I.P(SW.u1, SW.v0 + 0.1, F2), I.P(SW.u1, SW.vl, F2)); }
  // v12, 2024 layout (user: 「按2024年的布置来」): the 2023 gym in this corner became the lounge below; the platform runs out to the lawn windows again
  // lounge (2024 01:40-01:42): on the platform in the south-west corner under the 2F slab, out to the lawn windows: a long white sofa facing a TV
  // on the south wall; along the slab edge an oak bulkhead with white cupboard doors
  { sofaS(3.5, 3.9, yP, 3.0, Math.PI, M.white); sofaS(2.0, 6.4, yP, 1.6, -Math.PI / 2, M.white); const q = I.P(2.3, 3.9); table(D, M, q[0], yP, q[2], 1.2, 0.7, 0, M.oak, 0.38); blk(2.3, 3.9, 0.35, 0.6, yP, 0.42);
    const t = I.P(0.43, 3.9); wallScreen(D, M, t[0], yP + 1.4, t[2], Math.PI, 2.2, 1.24, null); const pl = I.P(5.6, 0.9); plant(D, M, pl[0], yP, pl[2], 1.4); blk(5.6, 0.9, 0.2, 0.2, yP, 1.2);
    I.bx(M.oak, 5.95, 0.34, H1 - 0.8, 6.35, SW.v0 - 0.08, H1, { e: 0.6 }); I.bx(M.white, 6.351, 0.6, H1 - 0.68, 6.36, SW.v0 - 0.35, H1 - 0.12, { e: 99 }); for (let k = 1; k < 6; k++) I.bx(M.line, 6.361, 0.6 + k * (SW.v0 - 0.95) / 6, H1 - 0.68, 6.365, 0.61 + k * (SW.v0 - 0.95) / 6, H1 - 0.12, { e: 99 }); }
  // --- exhibition hall 1: white floor, one huge luminous ceiling, STORM BASE in lit letters on the grey north wall, a glass door east of the sign
  const SB = G(2), HV = 13.0;                                              // the wall line and the east edge of hall 1 / hall 2
  I.bx(M.softbox, 7.0, 1.2, H1 - 0.03, SB - 0.6, 10.6, H1 - 0.008, { e: 1.2, skip: 'py' });
  I.wall(M.wallGrey, 'v', SB, 0.34, HV, F0, H1, 0.24, [{ a: 10.7, b: 12.3, y0: F0, y1: 2.5 }], { e: 0.7 }); I.glaze(null, M.frameDark, 'v', SB, 10.7, 12.3, F0 + 0.03, 2.5, { pane: false, fw: 0.06, fd: 0.27 });
  { const a = I.P(SB - 0.135, 6.9, 0), b = I.P(SB - 0.135, 9.5, 0);
    I.quad(sign('', { w: 512, h: 400, glow: 2.2, layer: 1, floor: 0.9, draw: (c) => { c.fillStyle = c.strokeStyle = '#fff'; c.lineWidth = 7; c.lineJoin = 'round'; c.font = 'bold 150px Helvetica, Arial, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.scale(0.8, 1);      // heavy condensed grotesque, as on the wall
      for (const [t, y] of [['STORM', 112], ['BAS', 292]]) { c.fillText(t, 18, y); c.strokeText(t, 18, y); } const x = 26 + c.measureText('BAS').width; c.fillRect(x, 236, 600 - x, 112); c.clearRect(x + 52, 262, 600, 22); c.clearRect(x + 52, 302, 600, 22); } }), [a[0], 1.75, a[2]], [b[0], 1.75, b[2]], [b[0], 3.15, b[2]], [a[0], 3.15, a[2]], { e: 99, uv: [0, 0, 1, 1] }); }
  for (const u of [2.0, 5.1]) I.bx(M.line, u - 0.05, 16.2, H1 - 0.02, u + 0.05, 19.7, H1 - 0.006, { e: 99, skip: 'py' }); for (let i = 0; i < 2; i++) I.bx(M.line, 10.0 + i * 1.5, 13.4, H1 - 0.02, 10.1 + i * 1.5, 17.6, H1 - 0.006, { e: 99, skip: 'py' });     // v11: two slots running in from the door (2023 02:48)
  for (const [u, v, h] of [[12.0, 17.3, 1.7], [11.6, 13.6, 1.5]]) { const p = I.P(u, v); plant(D, M, p[0], F0, p[2], h); blk(u, v, 0.2, 0.2, F0, 1.2); }                       // lobby: linear slots in a flat white ceiling
  // glass partition (with a door gap) between the lobby and the east studio
  I.glaze(M.glass, M.steelBr, 'v', SB, HV + 0.15, 15.0, F0, H1, { nx: 2, fw: 0.03 }); I.glaze(M.glass, M.steelBr, 'v', SB, 16.2, VG - 0.1, F0, H1, { nx: 2, fw: 0.03 }); I.glaze(M.glass, M.steelBr, 'v', SB, 15.0, 16.2, 2.4, H1, { fw: 0.03 });
  // --- exhibition hall 2 (LED hall): dark grey floor, luminous strips, black LED wall 8 x 3 m on the east wall
  fin(M.epoxyGrey, SB + 0.15, 0.34, G(4) - 0.1, HV - 0.1, F0);
  I.wall(M.wall, 'u', HV, SB, G(4), F0, H1, 0.2, [], { e: 0.7 }); I.wall(M.wall, 'v', G(4), 0.34, HV, F0, H1, 0.2, [door(8.2, 9.8, F0)], { e: 0.7 });
  for (let i = 0; i < 4; i++) I.bx(M.softbox, SB + 0.9, 1.4 + i * 2.9, H1 - 0.03, G(4) - 0.9, 3.4 + i * 2.9, H1 - 0.008, { e: 1.2, skip: 'py' });
  { const uc = (SB + G(4)) / 2, p = I.P(uc, HV - 0.105); D.box(M.black, p[0] - 0.06, F0 + 0.5, p[2] - 4.0, p[0], F0 + 3.4, p[2] + 4.0, { e: 99 });
    // v11 (2024 01:44-01:50): the LED wall is switched off (black); a whiteboard on the north wall, a flight case under the lawn window
    { const w = I.P(G(4) - 0.11, 4.3); D.box(M.steelW, w[0] - 0.03, F0 + 0.85, w[2] - 1.3, w[0], F0 + 2.05, w[2] + 1.3, { e: 99 }); D.box(M.white, w[0] - 0.035, F0 + 0.89, w[2] - 1.26, w[0] - 0.03, F0 + 2.01, w[2] + 1.26, { e: 99 }); }
    { const c = I.P(24.3, 1.15); D.box(M.steelW, c[0] - 0.42, F0 + 0.1, c[2] - 0.32, c[0] + 0.42, F0 + 0.72, c[2] + 0.32, { e: 99 }); D.box(M.black, c[0] - 0.43, F0, c[2] - 0.33, c[0] + 0.43, F0 + 0.1, c[2] + 0.33, { e: 99 }); blk(24.3, 1.15, 0.33, 0.43, F0, 0.72); } }
  // --- east studio (in 2024 the staff bike park): white, glazed to the colonnade, a long black panel on its west wall
  fin(M.microGrey, SB + 0.1, HV + 0.1, G(4) - 0.1, VG - 0.1, F0); I.wall(M.wall, 'v', G(4), HV, VG, F0, H1, 0.2, [], { e: 0.7 });
  for (let i = 0; i < 3; i++) I.bx(M.softbox, SB + 0.8 + i * 4.0, HV + 0.5, H1 - 0.03, SB + 3.9 + i * 4.0, VG - 2.7, H1 - 0.008, { e: 1.2, skip: 'py' });
  { const p = I.P(17.5, HV + 0.105); D.box(M.black, p[0], F0 + 1.0, p[2] - 3.2, p[0] + 0.05, F0 + 2.3, p[2] + 3.2, { e: 99 });
    for (let i = 0; i < 9; i++) { const q = I.P(14.4 + i * 1.15, VG - 1.0); bike(D, M, q[0], F0, q[2], 0.25 + (i % 3) * 0.12, [M.steelG, M.black, M.white, M.cobalt, M.red][i % 5]); } blk(19.0, VG - 1.0, 5.3, 0.5, F0, 1.0);
    // v11 (2024 02:42-03:10): no timber slats inside (those are the colonnade's soffit, outside the glass): AC cassettes and a cable tray along the glazing
    for (let i = 0; i < 3; i++) I.bx(M.white, 14.6 + i * 3.6 - 0.42, VG - 1.9, H1 - 0.05, 14.6 + i * 3.6 + 0.42, VG - 1.06, H1 - 0.004, { e: 99 }); I.bx(M.steelW, SB + 0.4, VG - 0.62, H1 - 0.42, G(4) - 0.4, VG - 0.42, H1 - 0.36, { e: 99 }); }
  // --- north half of the ground floor: corridor from the LED hall to the north core, lab on the lawn side, a closed studio on the alley side
  const NC = [8.0, 10.0], NU = 37.9;
  I.wall(M.wall, 'u', NC[0], G(4), NU, F0, H1, 0.16, [door(28.0, 29.1, F0)], { e: 0.7 }); I.wall(M.wall, 'u', NC[1], G(4), NU, F0, H1, 0.16, [door(30.5, 31.6, F0)], { e: 0.7 });
  I.wall(M.wall, 'v', G(5), 0.34, NC[0], F0, H1, 0.14, [], { e: 0.7 }); I.wall(M.wall, 'v', NU, NC[1], VG, F0, H1, 0.16, [], { e: 0.7 }); I.wall(M.wall, 'v', NU, 0.34, NC[0], F0, H1, 0.16, [], { e: 0.7 });
  for (let i = 0; i < 5; i++) I.bx(M.line, G(4) + 0.8 + i * 2.5, 8.95, H1 - 0.02, G(4) + 2.4 + i * 2.5, 9.05, H1 - 0.006, { e: 99, skip: 'py' });
  { // lab: benches with microscopes along the walls, grey curtains at the window
    I.bx(M.steelW, G(4) + 0.3, 0.5, F0, G(5) - 0.3, 1.2, F0 + 0.86, { e: 1 }); I.bx(M.black, G(4) + 0.25, 0.45, F0 + 0.86, G(5) - 0.25, 1.25, F0 + 0.9, { e: 99 }); I.bx(M.steelW, G(5) - 1.0, 2.2, F0, G(5) - 0.3, 7.0, F0 + 0.86, { e: 1 }); I.bx(M.black, G(5) - 1.05, 2.15, F0 + 0.86, G(5) - 0.25, 7.05, F0 + 0.9, { e: 99 });
    blk((G(4) + G(5)) / 2, 0.82, BAY / 2 - 0.3, 0.44, F0 + 0.9, 2.5); blk(G(5) - 0.65, 4.6, 0.36, 2.42, F0 + 0.9, 2.5);      // nobody stands on the lab benches (a body squeezed between the curtains and the window used to come out through the glass)
    for (let i = 0; i < 4; i++) { const p = I.P(G(5) - 0.65, 2.9 + i * 1.2); D.box(M.white, p[0] - 0.16, F0 + 0.9, p[2] - 0.14, p[0] + 0.16, F0 + 1.3, p[2] + 0.14); D.box(M.black, p[0] - 0.05, F0 + 1.3, p[2] - 0.05, p[0] + 0.05, F0 + 1.45, p[2] + 0.05); }
    for (let i = 0; i < 12; i++) I.bx(M.fabricGrey, G(4) + 0.26 + i * 0.5, 0.42, F0 + 0.2, G(4) + 0.5 + i * 0.5, 0.46, H1 - 0.1, { e: 99 }); I.bx(M.panel, 27.5, 3.4, H1 - 0.02, 30, 4.6, H1 - 0.006, { e: 1, skip: 'py' });
    fin(M.microGrey, G(5) + 0.1, 0.34, NU - 0.1, NC[0] - 0.1, F0); I.bx(M.panel, 33.5, 3.4, H1 - 0.02, 36.5, 4.6, H1 - 0.006, { e: 1, skip: 'py' });
    fin(M.microGrey, G(4) + 0.1, NC[1] + 0.1, NU - 0.1, VG - 0.1, F0); for (let i = 0; i < 3; i++) I.bx(M.softbox, G(4) + 1 + i * 4.0, 11.4, H1 - 0.03, G(4) + 3.8 + i * 4.0, 16.6, H1 - 0.008, { e: 1.2, skip: 'py' }); }
  // behind the north core: stores, the back door in the north gable
  I.wall(M.wall, 'v', 44.6, 0.34, VG, F0, H1, 0.16, [door(9.2, 10.4, F0)], { e: 0.7 }); for (const v of [3, 15]) I.bx(M.steelW, 45.2, v - 1.6, F0, 50.4, v + 1.6, F0 + 2.0, { e: 1.2 }); I.bx(M.panel, 46, 8.6, H1 - 0.02, 49.5, 9.8, H1 - 0.006, { e: 1, skip: 'py' });
  for (let i = 0; i < 2; i++) I.bx(M.line, 38.6 + i * 3, 14.9, H1 - 0.02, 40.6 + i * 3, 15.0, H1 - 0.006, { e: 99, skip: 'py' });

  // ================================================================================================ north core (all floors)
  // switch-back stair in a white shaft (run A on the west half going north, run B back on the east half), glass lift with three stops
  for (const [y0, y1, top] of [[F0, F2, H1], [F2, F3, H2], [F3, null, F3 + 0.06]]) {
    I.wall(M.wall, 'u', CORE[1], CORE[0], CORE[2], y0, top, 0.14, [], { e: 0.7 }); I.wall(M.wall, 'u', CORE[3], CORE[0], CORE[2], y0, top, 0.14, [], { e: 0.7 }); I.wall(M.wall, 'v', CORE[2], CORE[1], CORE[3], y0, top, 0.14, [], { e: 0.7 });
    const vm = (CORE[1] + CORE[3]) / 2; if (y1 === null) { rail(I, M, I.P(CORE[0], CORE[1] + 0.1, F3), I.P(CORE[0], vm, F3)); continue; }
    const ym = (y0 + y1) / 2, n = Math.round((ym - y0) / 0.17), run = 0.29, ue = CORE[0] + n * run, a = I.P(CORE[0], (CORE[1] + vm) / 2), b = I.P(ue, (vm + CORE[3]) / 2);
    stair(I, M.micro, M.steelW, a[0], y0, a[2], Math.PI / 2, vm - CORE[1] - 0.2, ym, { run }); stair(I, M.micro, M.steelW, b[0], ym, b[2], -Math.PI / 2, CORE[3] - vm - 0.2, y1, { run });
    I.bx(M.micro, ue, CORE[1] + 0.07, ym - 0.18, CORE[2] - 0.07, CORE[3] - 0.07, ym, { e: 0.7 }); I.wall(M.wall, 'u', vm, CORE[0], ue, y0, y1 + (y1 === F3 ? 1.0 : 0), 0.1, [], { e: 0.7 });
    I.bx(M.line, CORE[2] - 0.12, CORE[1] + 0.5, ym + 2.0, CORE[2] - 0.075, CORE[3] - 0.5, ym + 2.06, { e: 99 });
    if (y0 === F0) I.wall(M.wall, 'v', CORE[0] + 0.06, vm, CORE[3], F0, H1, 0.12, [], { e: 0.7 }); }                       // 1F: nothing to walk into under the returning flight
  { const [a, b, c, d] = CORE, h = F3 + 2.55, top = Math.min(F3 + 3.75, yRoof(b) - 0.35);          // at 3F the stair stands in a glass box with a white air-handling box on top (user photo: far left)
    I.glaze(M.glass, M.frameDark, 'u', d, a, c - 1.2, F3, h, { nx: 3, fw: 0.04 }); I.bx(M.frameDark, c - 1.2, d - 0.03, F3 + 2.25, c, d + 0.03, h, { e: 99 }); I.glaze(M.glass, M.frameDark, 'v', a, b, d, F3, h, { nx: 2, fw: 0.04 });
    I.bx(M.white, a - 0.08, b - 0.08, h, c + 0.08, d + 0.08, top, { e: 0.7 }); for (let i = 0; i < 7; i++) I.bx(M.black, a + 0.5 + i * 0.12, d + 0.081, h + 0.45, a + 0.56 + i * 0.12, d + 0.09, top - 0.35, { e: 99 }); }
  // v11: no lift at the north core any more — the 'black-framed glass lift' read off the 2023 3F shot is one of the glass pods (white air box on top)
  for (const [R, top] of [[LIFTE, H2 - 0.01]]) { const [a, b, c, d] = R, fr = M.frameDark, m = M.glass;
    for (const [u, v] of [[a, b], [a, d], [c, b], [c, d]]) I.bx(fr, u - 0.06, v - 0.06, F0, u + 0.06, v + 0.06, top, { e: 1.5 });
    for (const y of (top > F3 ? [F2 - 0.4, F3 - 0.3, top - 0.12] : [F2 - 0.4, top - 0.12])) { I.bx(fr, a, b - 0.05, y, c, b + 0.05, y + 0.12, { e: 99 }); I.bx(fr, a, d - 0.05, y, c, d + 0.05, y + 0.12, { e: 99 }); I.bx(fr, c - 0.05, b, y, c + 0.05, d, y + 0.12, { e: 99 }); I.bx(fr, a - 0.05, b, y, a + 0.05, d, y + 0.12, { e: 99 }); }
    const pane = (p, q) => { const A = I.P(p[0], p[1]), B = I.P(q[0], q[1]); I.quad(m, [A[0], F0, A[2]], [B[0], F0, B[2]], [B[0], top, B[2]], [A[0], top, A[2]], { e: 99 }); };
    pane([a, b], [c, b]); pane([a, d], [c, d]); pane([c, b], [c, d]); pane([a, b], [a, b + 0.35]); pane([a, d - 0.35], [a, d]);          // doorway on the south side at every floor
    I.bx(fr, a, b, top, c, d, top + 0.1, { e: 2 }); }

  // ================================================================================================ 2F
  const Y2 = F2;
  fin(M.oakFloor, 10.4, 6.67, 28.5, 13.08, Y2); fin(M.carpetG, 10.7, 0.4, AU[1], 6.67, Y2); fin(M.carpetG, 12.4, 13.08, AU[1], W - 0.4, Y2); fin(M.carpetG, 28.5, 6.67, AU[1], 13.08, Y2); /* v12: timber v 6.67-13.08 (floor mosaic), carpet either side */  fin(M.oakFloor, 44.0, 0.4, L - 0.34, W - 0.4, Y2); fin(M.oakFloor, 0.45, SW.v1 + 0.2, 7.8, W - 0.4, Y2); fin(M.oakFloor, 0.45, SW.vh + 0.02, SW.um, SW.v1 + 0.2, Y2); fin(M.oakFloor, SW.um, SW.v2 + 0.02, 7.8, SW.v1 + 0.2, Y2);
  // --- snack shop in the SE corner (stair mouth): oak wall with drinks fridges on the south wall, white counter under the east windows, the mascot
  { I.bx(M.oak, 0.36, 15.0, Y2, 0.62, 19.9, H2, { e: 0.6 }); for (const v of [16.3, 17.75]) { const p = I.P(0.665, v); fridge(D, M, p[0], Y2, p[2], Math.PI, 1.3); }
    I.bx(M.steelW, 1.6, 19.5, Y2, 6.85, 20.2, Y2 + 0.9, { e: 0.6 }); I.bx(M.steelW, 4.6, 16.2, Y2, 7.0, 16.9, Y2 + 0.9, { e: 0.6 });
    for (let i = 0; i < 4; i++) { const p = I.P(2.2 + i * 1.15, 19.86); appliance(D, M, p[0], Y2 + 0.9, p[2], -Math.PI / 2, [1, 2, 1, 0, 1][i]); } for (let i = 0; i < 3; i++) { const p = I.P(5.0 + i * 0.8, 16.55); D.box(M.birch, p[0] - 0.25, Y2 + 0.9, p[2] - 0.18, p[0] + 0.25, Y2 + 0.93, p[2] + 0.18); D.box([M.sofaTan, M.red, M.white][i], p[0] - 0.18, Y2 + 0.93, p[2] - 0.12, p[0] + 0.18, Y2 + 1.0, p[2] + 0.12); }
    for (let j = 0; j < 5; j++) { I.bx(M.oak, 0.62, 18.55, Y2 + 0.35 + j * 0.42, 0.95, 19.85, Y2 + 0.38 + j * 0.42, { e: 99 }); for (let i = 0; i < 6; i++) { const p = I.P(0.8, 18.68 + i * 0.21); D.box([M.red, M.carpetY, M.cobalt, M.white, M.orange, M.green][(i + j * 2) % 6], p[0] - 0.09, Y2 + 0.38 + j * 0.42, p[2] - 0.11, p[0] + 0.09, Y2 + 0.56 + j * 0.42 + ((i + j) % 3) * 0.04, p[2] + 0.11); } }      // snack shelves beside the fridges
    { const p = I.P(3.9, 16.6); mascot(D, M, p[0], Y2, p[2], -Math.PI / 2); blk(3.9, 16.6, 0.45, 0.45, Y2, 1.4); }
    blk(0.79, 19.2, 0.19, 0.68, Y2, H2 - Y2); blk(4.22, 19.85, 2.62, 0.35, Y2 + 0.9, 2.3); blk(5.8, 16.55, 1.2, 0.35, Y2 + 0.9, 2.3);      // the shelf unit is solid, and nobody stands on the counters (thin boards next to the window used to squeeze a body out through the glass)
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) I.bx(M.panel, 1.2 + i * 1.7, 15.2 + j * 1.6, H2 - 0.02, 2.5 + i * 1.7, 15.36 + j * 1.6, H2 - 0.006, { e: 99, skip: 'py' }); }
  // --- wall behind the coffee bar (oak shelving on its north face), oak-slat island with a white top, three pleated grey pendants
  I.wall(M.wall, 'v', 8.0, 10.4, LIFTE[1] - 0.07, Y2, H2, 0.4, [door(15.9, 17.4, Y2)], { e: 0.7 }); I.wall(M.wall, 'v', 8.0, LIFTE[3] + 0.07, W - 0.34, Y2, H2, 0.4, [], { e: 0.7 });   // v11: the entrance lift stands in this wall
  { // v11 (2023 07:27-07:33): the cabinet wall — a row of open oak cubbies across the top, a lit white splashback, a white counter with the
    // machines, a tall oak panel at the east end and a white double fridge at the west end
    const v0 = 11.45, v1 = 15.65, n = 11, cw = (v1 - v0) / n, yc0 = Y2 + 1.72, yc1 = Y2 + 2.3;
    I.bx(M.oak, 8.2, v0, yc0, 8.58, v1, yc0 + 0.03, { e: 99 }); I.bx(M.oak, 8.2, v0, yc1 - 0.03, 8.58, v1, yc1, { e: 99 }); I.bx(M.oak, 8.2, v0, yc0, 8.23, v1, yc1, { e: 99 });
    for (let i = 0; i <= n; i++) I.bx(M.oak, 8.2, v0 + i * cw - 0.015, yc0, 8.58, v0 + i * cw + 0.015, yc1, { e: 99 });
    I.bx(M.oak, 8.2, v0, yc1, 8.58, v1, H2 - 0.02, { e: 0.8 }); I.bx(M.white, 8.2, v0, Y2 + 0.9, 8.22, v1, yc0, { e: 99 }); I.bx(M.warm, 8.24, v0 + 0.05, yc0 - 0.05, 8.27, v1 - 0.05, yc0 - 0.02, { e: 99 });
    I.bx(M.oak, 8.2, v1, Y2, 8.8, 16.0, H2 - 0.02, { e: 0.8 });
    I.bx(M.white, 8.2, v0, Y2, 8.8, v1, Y2 + 0.9, { e: 1 });
    I.bx(M.white, 8.22, 10.55, Y2, 8.95, 11.4, Y2 + 1.85, { e: 0.8 }); I.bx(M.line, 8.951, 10.97, Y2 + 0.1, 8.96, 10.98, Y2 + 1.75, { e: 99 }); blk(8.58, 10.97, 0.37, 0.43, Y2, 1.85);
    for (let i = 0; i < 4; i++) { const p = I.P(8.52, v0 + 0.5 + i * 1.05); appliance(D, M, p[0], Y2 + 0.9, p[2], Math.PI, [0, 1, 0, 2][i]); }
    for (let i = 0; i < n; i++) for (let k = 0; k < 3 + (i % 2); k++) { if ((i + k) % 3 === 2) continue; const p = I.P(8.4, v0 + i * cw + 0.12 + k * 0.09); D.box([M.red, M.cobalt, M.white, M.sofaTan, M.carpetY, M.black][(i + k * 2) % 6], p[0] - 0.1, yc0 + 0.03, p[2] - 0.03, p[0] + 0.1, yc0 + 0.25 + (k % 2) * 0.04, p[2] + 0.03); }
    for (let i = 0; i < 40; i++) I.bx(M.oak, 10.79, 11.05 + i * 0.123, Y2 + 0.02, 10.83, 11.12 + i * 0.123, Y2 + 0.96, { e: 99 });          // the island's oak slats
    { const p = I.P(10.35, 13.4); plant(D, M, p[0], Y2 + 1.04, p[2], 0.5); }
    I.bx(M.oak, 9.9, 11.0, Y2, 10.8, 16.0, Y2 + 0.98, { e: 1 }); I.bx(M.steelW, 9.8, 10.9, Y2 + 0.98, 10.9, 16.1, Y2 + 1.04, { e: 99 });
    for (let i = 0; i < 3; i++) { const p = I.P(10.35, 12.0 + i * 1.5); pendant(D, M, p[0], H2, p[2], 0.62, 0.44); const q = I.P(11.35, 12.0 + i * 1.5); D.cyl(M.steelW, q[0], Y2, q[2], 0.2, Y2 + 0.03, { seg: 14 }); D.cyl(M.steelW, q[0], Y2, q[2], 0.03, Y2 + 0.62, { seg: 6 }); D.cyl(M.white, q[0], Y2 + 0.62, q[2], 0.19, Y2 + 0.68, { seg: 14 }); } }
  // --- big meeting room 2F-R1 (20 seats) in the SW corner: glass front, long white table, screen
  { const a = 5.05, b = 10.6, c = 7.85; fin(M.carpetB3, a + 0.1, 0.4, b - 0.1, c - 0.05, Y2);   // v11: a moved off the widened stair hole; v12: the glass front at v 7.85 — the 2023 tour walks past it at v 8.3 (SfM camera, 09:14)
    I.wall(M.wall, 'v', a, 0.34, c, Y2, H2, 0.14, [], { e: 0.7 }); I.wall(M.wall, 'v', b, 0.34, c, Y2, H2, 0.14, [], { e: 0.7 });
    I.glaze(M.glass, M.steelW, 'u', c, a, 7.0, Y2, H2, { nx: 2, fw: 0.04 }); I.glaze(M.glass, M.steelW, 'u', c, 8.1, b, Y2, H2, { nx: 2, fw: 0.04 }); I.bx(M.steelW, 7.0, c - 0.03, Y2 + 2.3, 8.1, c + 0.03, H2, { e: 99 });
    const p = I.P(7.5, 4.1); table(D, M, p[0], Y2, p[2], 6.6, 1.5, 0); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const q = I.P(7.5 + s * 1.15, 1.2 + i * 0.72); chairAt(D, M, q[0], Y2, q[2], s > 0 ? 0 : Math.PI, M.steelW); }
    const t = I.P(b - 0.075, 4.1); wallScreen(D, M, t[0], Y2 + 1.75, t[2], 0, 2.6, 1.46, 'ui'); blk(7.5, 4.1, 0.8, 3.3, Y2, 0.75);
    I.bx(M.panel, 5.6, 2.2, H2 - 0.02, 9.4, 6.6, H2 - 0.006, { e: 1.2, skip: 'py' }); I.bx(M.panel, 5.2, 10.6, H2 - 0.02, 7.0, 13.4, H2 - 0.006, { e: 1, skip: 'py' }); }
  // --- R1's door (user photo 7/11): booking tablet on a dark post, frosted "R1 会议室 Meeting Room" on the glass, honeycomb light wall inside
  { const c = 7.85, y = Y2; I.bx(M.charcoal, 6.62, c + 0.03, y, 6.98, c + 0.13, H2, { e: 0.6 });
    const tab = sign('', { w: 512, h: 352, glow: 1.4, layer: 1, floor: 0.9, bg: '#111', draw: (g, w, h) => { g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, w, h); g.fillStyle = '#12c24a'; g.fillRect(18, 18, w - 36, h - 36);
      g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '600 30px "PingFang SC", sans-serif'; g.fillText('2F-R1会议室(20)', 46, 70); g.font = '700 58px "PingFang SC", sans-serif'; g.fillText('空闲 / Available', 46, 150); g.font = '500 26px "PingFang SC", sans-serif'; g.fillText('20 分钟 / for 20 min', 46, 200);
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(46, 262, 118, 34); g.fillStyle = '#12c24a'; g.font = '500 20px "PingFang SC", sans-serif'; g.fillText('预定 / Reserve', 56, 280); } });
    D.quad(tab, I.P(6.66, c + 0.135, y + 1.25), I.P(6.94, c + 0.135, y + 1.25), I.P(6.94, c + 0.135, y + 1.45), I.P(6.66, c + 0.135, y + 1.45), { e: 99, uv: [0, 0, 1, 1] });
    const lab = sign('', { w: 640, h: 512, draw: (g, w, h) => { g.strokeStyle = 'rgba(70,74,78,0.8)'; g.lineWidth = 9; for (const [x, yy, sx, sy] of [[60, 50, 1, 1], [580, 50, -1, 1], [60, 300, 1, -1], [580, 300, -1, -1]]) { g.beginPath(); g.moveTo(x, yy + sy * 60); g.lineTo(x, yy); g.lineTo(x + sx * 60, yy); g.stroke(); }
      g.fillStyle = 'rgba(70,74,78,0.85)'; g.textAlign = 'center'; g.font = '300 190px "Helvetica Neue", sans-serif'; g.fillText('R1', w / 2, 180); g.font = '600 92px "PingFang SC", sans-serif'; g.fillText('会议室', w / 2, 390); g.font = '500 62px "Helvetica Neue", sans-serif'; g.fillText('Meeting Room', w / 2, 470); } });
    D.quad(lab, I.P(8.35, c + 0.025, y + 1.0), I.P(9.9, c + 0.025, y + 1.0), I.P(9.9, c + 0.025, y + 2.25), I.P(8.35, c + 0.025, y + 2.25), { e: 99, uv: [0, 0, 1, 1] });
    const hex = sign('', { w: 768, h: 512, glow: 1.6, layer: 1, floor: 0.6, bg: '#cfd3d6', draw: (g, w, h) => { g.fillStyle = '#cfd3d6'; g.fillRect(0, 0, w, h); const R = 34;
      for (let j = 0; j < 9; j++) for (let i = 0; i < 13; i++) { const x = 30 + i * R * 1.75 + (j % 2) * R * 0.875, yy = 30 + j * R * 1.5; g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; g.lineTo(x + Math.cos(a) * R * 0.86, yy + Math.sin(a) * R * 0.86); } g.closePath(); g.fillStyle = '#fbfdff'; g.fill(); } } });
    const t0 = I.P(5.05 + 0.08, 1.4, y + 0.9), t1 = I.P(5.05 + 0.08, 7.4, y + 0.9);
    D.quad(hex, [t1[0], y + 0.9, t1[2]], [t0[0], y + 0.9, t0[2]], [t0[0], H2 - 0.25, t0[2]], [t1[0], H2 - 0.25, t1[2]], { e: 99, uv: [0, 0, 1, 1] }); }
  // --- white steel stair to the mezzanine along the west side
  { const p = I.P(WS[2], (WS[1] + WS[3]) / 2); stair(I, M.steelW, M.steelW, p[0], Y2, p[2], -Math.PI / 2, WS[3] - WS[1] - 0.1, F3, { run: (WS[2] - WS[0]) / 19 });
    for (const v of [WS[1], WS[3]]) { const vi = v === WS[1] ? v + 0.035 : v - 0.035; rail(I, M, I.P(WS[2], vi, Y2), I.P(WS[0], vi, F3)); rail(I, M, I.P(WS[0], v, F3), I.P(WS[2], v, F3)); } rail(I, M, I.P(WS[2], WS[1], F3), I.P(WS[2], WS[3], F3));
    const ub = WS[2] - 3.9, hb = Y2 + (3.9 / (WS[2] - WS[0])) * (F3 - Y2) - 0.32;                                          // boxed in under the stair where the headroom is under 2 m
    for (const v of [WS[1] + 0.03, WS[3] - 0.03]) { const a = I.P(WS[2], v, Y2), b = I.P(ub, v, Y2), c = I.P(ub, v, hb); I.tri(M.steelW, a, b, c, { e: 0.7 }); I.tri(M.steelW, b, a, c, { e: 0.7 }); }
    I.wall(M.steelW, 'v', ub, WS[1], WS[3], Y2, hb, 0.06, [], { e: 0.7 }); }
  // --- bench desks: six rows on the lawn side, three + two on the alley side
  let seed = 0; const bench = (u, vs, y, len = 1.5) => { for (const v of vs) { const p = I.P(u - 0.4, v), q = I.P(u + 0.4, v); desk(D, M, p[0], y, p[2], len, 0.76, 0, { mon: 1, seed: seed++ }); desk(D, M, q[0], y, q[2], len, 0.76, Math.PI, { mon: 1, seed: seed++ }); }
    D.bx(M.steelW, u - 0.012, vs[0] - len / 2, y + 0.74, u + 0.012, vs[vs.length - 1] + len / 2, y + 1.08, { e: 99 }); blk(u, (vs[0] + vs[vs.length - 1]) / 2, 0.78, (vs[vs.length - 1] - vs[0] + len) / 2, y, 0.76); };      // low screen along the spine; one collision box per bench
  for (const u of [18.6, 22.0, 25.2, 28.3, 31.4, 34.6]) { bench(u, [1.65, 3.2, 4.75], Y2); I.bx(M.line, u - 0.04, 0.9, H2 - 0.02, u + 0.04, 5.5, H2 - 0.006, { e: 2, skip: 'py' }); }      // v12: the lawn-side desks stop at the column line v 6.4
  { const p = I.P(36.7, 18.05); lockerWall(D, M, p[0], Y2, p[2], 0, 3.5); blk(36.95, 18.05, 0.27, 1.75, Y2, 2.2); }                          // the equipment lockers with their violet glow (2024)
  for (const u of [33.2]) { bench(u, [17.5, 19.05], Y2); I.bx(M.line, u - 0.04, 16.4, H2 - 0.02, u + 0.04, 19.7, H2 - 0.006, { e: 2, skip: 'py' }); }
  // --- two glass-fronted offices on the alley side; the LED wall hangs on their west face towards the timber floor
  // v12 (reference: 参考/4284_raw.MP4, winter 2025 visit): the slides, the LED wall and its white wall are all still there — the 2024 racks guess is withdrawn
  { const a = 13.0, b = 18.7, c = 13.18; I.wall(M.wall, 'u', c, a, b, Y2, H2, 0.2, [], { e: 0.7 }); /* v12: the white wall east of the slides ends at u 18.7: from 09:47 (SfM) the oak table and booths are in open view past it */  I.wall(M.wall, 'v', (a + b) / 2, c, W - 0.34, Y2, H2, 0.12, [], { e: 0.7 });
    for (const [u, s] of [[a, 1], [b, -1]]) { I.glaze(M.glass, M.steelW, 'v', u, c + 0.1, 18.0, Y2, H2, { nx: 2, fw: 0.04 }); I.glaze(M.glass, M.steelW, 'v', u, 19.1, W - 0.34, Y2, H2, { fw: 0.04 }); I.bx(M.steelW, u - 0.03, 18.0, Y2 + 2.3, u + 0.03, 19.1, H2, { e: 99 });
      const p = I.P(u + s * 1.6, 17.6); desk(D, M, p[0], Y2, p[2], 1.8, 0.8, s > 0 ? Math.PI / 2 : -Math.PI / 2, { mon: 1, seed: 2 }); blk(u + s * 1.6, 17.6, 0.9, 0.42, Y2, 0.76); I.bx(M.panel, u + s * 0.8, 17.2, H2 - 0.02, u + s * 2.2, 18.6, H2 - 0.006, { e: 1, skip: 'py' }); }
    const p = I.P(16.96, c - 0.105); D.box(M.black, p[0] - 0.05, Y2 + 0.87, p[2] - 1.22, p[0], Y2 + 2.07, p[2] + 1.22, { e: 99 });      // v12: LED 2.44 x 1.2 m, u 15.75-18.17, 0.89 m off the floor (triangulated)
    D.quad(screenMat('land', 1), [p[0] - 0.056, Y2 + 0.9, p[2] - 1.19], [p[0] - 0.056, Y2 + 0.9, p[2] + 1.19], [p[0] - 0.056, Y2 + 2.04, p[2] + 1.19], [p[0] - 0.056, Y2 + 2.04, p[2] - 1.19], { uv: [0, 0, 1, 1] }); }
  // --- the timber floor: sofas, the two slides landing on their cushions, clothes rails; lit by the strip under the ridge and the monitor
  // v12, every position below is a floor hit or a triangulation in the 2023 SfM solve (scene/REBUILD_V12.md):
  // the two white cloud sofas face north to the earth TV on a free-standing white wall at u 28.6; two dark grey booths and a light oak table to the NE
  sofaS(26.3, 10.5, Y2, 2.4, 0, M.white); sofaS(26.6, 12.55, Y2, 1.6, 0, M.white);
  I.wall(M.wall, 'v', 28.6, 8.6, 13.2, Y2, H2, 0.2, [], { e: 0.7 }); { const t = I.P(28.435, 11.6); wallScreen(D, M, t[0], Y2 + 1.78, t[2], 0, 2.0, 1.13, 'land'); }
  for (const [u0, u1] of [[23.8, 25.4], [25.5, 27.1]]) { const v0 = 15.9, v1 = 18.3, gh = Y2 + 2.25;
    I.bx(M.boothGrey, u0, v1, Y2, u1, v1 + 0.12, gh, { e: 0.8 }); for (const u of [u0, u1 - 0.08]) I.bx(M.boothGrey, u, v0, Y2, u + 0.08, v1, gh, { e: 0.8 });
    for (const [a, b] of [[u0 + 0.08, u0 + 0.6], [u1 - 0.6, u1 - 0.08]]) { I.bx(M.white, a, v0 + 0.15, Y2, b, v1, Y2 + 0.45, { e: 0.8 }); I.bx(M.white, u0 + 0.08 === a ? a : b - 0.16, v0 + 0.15, Y2 + 0.45, u0 + 0.08 === a ? a + 0.16 : b, v1, Y2 + 1.15, { e: 0.8 }); }
    const q = I.P((u0 + u1) / 2, (v0 + v1) / 2 + 0.25); table(D, M, q[0], Y2, q[2], 0.5, 1.2, 0, M.white, 0.74); blk((u0 + u1) / 2, (v0 + v1) / 2, (u1 - u0) / 2, (v1 - v0) / 2, Y2, 2.25); }
  { const q = I.P(21.5, 15.3); table(D, M, q[0], Y2, q[2], 2.0, 1.0, Math.PI / 2, M.oak, 0.76); blk(21.5, 15.3, 0.5, 1.0, Y2, 0.76); }
  // 2025 (参考/4284_raw.MP4 01:24-01:46): a white pool table between the two slides, long side north-south. Position from the SfM of that walk
  // registered on the slides and the LED wall (residuals 0.1-0.4 m) and the frame layout: +-0.5 m. Standard 8 ft table, 2.54 x 1.42 m.
  { const cu = 18.45, cv = 9.55, hu = 1.27, hv = 0.71, ty = Y2 + 0.8;      /* leg feet triangulated in two frames (01:26, 01:42) agree within 0.2 m */
    I.bx(M.white, cu - hu, cv - hv, ty - 0.14, cu + hu, cv + hv, ty, { e: 0.9 }); D.bx(M.fabricGrey, cu - hu + 0.12, cv - hv + 0.12, ty + 0.001, cu + hu - 0.12, cv + hv - 0.12, ty + 0.012, { e: 99 });
    for (const [su, sv] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { const a = I.P(cu + su * (hu - 0.35), cv + sv * (hv - 0.2), ty - 0.14), b = I.P(cu + su * (hu - 0.15), cv + sv * (hv + 0.05), Y2 + 0.06);
      D.rod(M.oak, a, b, 0.035, 6); D.cyl(M.white, b[0], Y2, b[2], 0.09, Y2 + 0.06, { seg: 12 }); }
    blk(cu, cv, hu, hv, Y2, 0.82); }
  sofaS(14.25, 9.15, Y2, 2.4, 0, M.white); sofaS(15.3, 6.35, Y2, 2.6, Math.PI / 2, M.white);      /* 2025 01:26: two long low white sofas at the south end of the timber floor (floor hits, SfM re-registered on the fitted floor plane) */
  // the tube slide starts on the slab band, closed, and drops steeply south to the egg cushion; the open chute starts at the SE corner of bay A
  // and runs north-north-west onto a grey mat. Plan run 3.2 m / 3.0 m (they were 8.4 m / 6.6 m).
  slide(D, M, [I.P(21.65, 8.95, F3 + 0.45), I.P(20.85, 8.95, F3 + 0.45), I.P(20.25, 8.93, F3 + 0.42), I.P(19.85, 8.85, F3 - 0.25), I.P(19.4, 8.6, Y2 + 1.75), I.P(18.95, 8.25, Y2 + 0.85), I.P(18.45, 8.02, Y2 + 0.4)], 0.42, Y2, { tube: 0.3 });      /* v12: clears the band's south edge (it used to cut through the slab edge) */
  slide(D, M, [I.P(12.75, 12.98, F3 + 0.32), I.P(13.3, 12.82, F3 + 0.21), I.P(13.6, 12.68, F3 - 0.15), I.P(15.9, 11.65, Y2 + 0.5), I.P(16.35, 11.47, Y2 + 0.4)], 0.46, Y2, { flat: true });      /* v12: crosses bay A's south edge above the slab (its bottom used to dip into the fascia) */
  { const a = I.P(17.72, 7.98), b = I.P(17.55, 12.0); eggCushion(D, M, a[0], Y2 + 0.018, a[2], 0.72); D.cyl(M.white, b[0], Y2 + 0.018, b[2], 0.6, Y2 + 0.03, { seg: 28 });
    D.box(M.fabricGrey, b[0] - 0.5, Y2 + 0.03, b[2] - 0.3, b[0] + 0.5, Y2 + 0.13, b[2] + 0.3, { e: 99 }); }
  blk(19.3, 8.5, 0.9, 0.45, Y2, 1.9); blk(14.6, 12.25, 1.2, 0.5, Y2 + 0.4, 2.4);       // the slides can't be walked through below head height
  // v12: the 2024 clothes racks and their sofa are gone — the 2023 tour (the reference) walks across open timber floor here, u 9.7-13
  for (const [u, v, h] of [[12.0, 6.9, 1.5], [37.6, 10.1, 1.4], [37.6, 15.1, 1.2], [37.6, 12.6, 1.3]]) { const p = I.P(u, v); plant(D, M, p[0], Y2, p[2], h); blk(u, v, 0.2, 0.2, Y2, 1.2); }
  I.bx(M.softbox, 3.0, W / 2 - 0.6, RG - 1.2, L - 3.0, W / 2 + 0.6, RG - 1.08, { e: 1.5 }); I.bx(M.steelW, 2.9, W / 2 - 0.67, RG - 1.08, L - 2.9, W / 2 + 0.67, RG - 1.0, { e: 1.5 });      // the long light box under the ridge
  // --- north end of the timber floor: white wall with a doorway to the lift lobby and the stair; lounge and a glass meeting room beyond
  I.wall(M.wall, 'v', AU[1], VW, VE, Y2, H2, 0.2, [door(11.7, 13.3, Y2)], { e: 0.7 }); I.wall(M.wall, 'v', AU[1], 0.34, CORE[1], Y2, H2, 0.16, [], { e: 0.7 }); I.wall(M.wall, 'v', AU[1], VE, W - 0.34, Y2, H2, 0.16, [door(17.4, 18.6, Y2)], { e: 0.7 });
  { const t = I.P(AU[1] - 0.105, 10.5); D.box(M.black, t[0] - 0.7, Y2 + 1.2, t[2], t[0] + 0.7, Y2 + 2.0, t[2] + 0.04); sofaS(47.4, 11.6, Y2, 2.2, 0, M.white); sofaS(47.4, 14.6, Y2, 2.2, Math.PI, M.white); { const q = I.P(47.4, 13.1); table(D, M, q[0], Y2, q[2], 1.0, 0.7, 0, M.oak, 0.36); blk(47.4, 13.1, 0.4, 0.5, Y2, 0.4); const pl = I.P(50.2, 9.6); plant(D, M, pl[0], Y2, pl[2], 1.5); blk(50.2, 9.6, 0.2, 0.2, Y2, 1.2); } blk(47.8, 4.6, 0.7, 2.2, Y2, 0.75);
    I.glaze(M.glass, M.steelW, 'u', 8.8, 44.8, 47.2, Y2, H2, { nx: 2, fw: 0.04 }); I.glaze(M.glass, M.steelW, 'u', 8.8, 48.3, L - 0.34, Y2, H2, { nx: 2, fw: 0.04 }); I.bx(M.steelW, 47.2, 8.77, Y2 + 2.3, 48.3, 8.83, H2, { e: 99 }); I.wall(M.wall, 'v', 44.8, 0.34, 8.8, Y2, H2, 0.14, [], { e: 0.7 });
    const p = I.P(47.8, 4.6); table(D, M, p[0], Y2, p[2], 4.4, 1.3, 0); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const q = I.P(47.8 + s * 1.05, 2.8 + i * 0.9); chairAt(D, M, q[0], Y2, q[2], s > 0 ? 0 : Math.PI, M.steelW); }
    I.bx(M.panel, 46.4, 3.4, H2 - 0.02, 49.2, 5.8, H2 - 0.006, { e: 1, skip: 'py' }); I.wall(M.wall, 'v', 44.8, 16.2, W - 0.34, Y2, H2, 0.14, [], { e: 0.7 }); I.wall(M.wall, 'u', 16.2, 44.8, L - 0.34, Y2, H2, 0.14, [door(45.4, 46.6, Y2)], { e: 0.7 });       // nap room
    fin(M.carpetG, 44.9, 16.3, L - 0.4, W - 0.4, Y2);
    { const v1 = W - 0.36, d = 2.2, v0 = v1 - d, u0 = 46.9, u1 = 50.5, hh = 2.6, um = (u0 + u1) / 2;         // 2 x 2 timber capsules, open to the west, Room 01-04
      I.bx(M.oak, u0, v0, Y2, u1, v1, Y2 + 0.06, { e: 0.8 }); I.bx(M.oak, u0, v0, Y2 + hh - 0.06, u1, v1, Y2 + hh, { e: 0.8 }); I.bx(M.oak, u0, v0, Y2 + hh / 2 - 0.05, u1, v1, Y2 + hh / 2 + 0.05, { e: 0.8 });
      for (const u of [u0, um - 0.04, u1 - 0.08]) I.bx(M.oak, u, v0, Y2, u + 0.08, v1, Y2 + hh, { e: 0.8 });
      for (const [ua, ub] of [[u0, um], [um, u1]]) for (const [y0, k] of [[Y2, 0], [Y2 + hh / 2, 1]]) { const lo = k ? 0.12 : 0.42, hi = k ? 1.05 : 1.12, wa = ua + 0.35, wb = ub - 0.3;
        I.bx(M.oak, ua + 0.08, v0, y0 + 0.05, wa, v0 + 0.06, y0 + hh / 2 - 0.05, { e: 0.8 }); I.bx(M.oak, wb, v0, y0 + 0.05, ub - 0.04, v0 + 0.06, y0 + hh / 2 - 0.05, { e: 0.8 });
        I.bx(M.oak, wa, v0, y0 + 0.05, wb, v0 + 0.06, y0 + lo, { e: 0.8 }); I.bx(M.oak, wa, v0, y0 + hi, wb, v0 + 0.06, y0 + hh / 2 - 0.05, { e: 0.8 });
        I.bx(M.fabricGrey, wa + 0.05, v0 + 0.2, y0 + lo, wb - 0.05, v1 - 0.05, y0 + lo + 0.16, { e: 99 }); I.bx(M.warm, wa, v0 + 0.3, y0 + hi - 0.06, wb, v0 + 0.36, y0 + hi - 0.03, { e: 99 });
        I.bx(M.white, wb - 0.3, v0 - 0.02, y0 + lo, wb - 0.05, v0 + 0.02, y0 + hi, { e: 99 }); }
      for (const u of [u0 + 0.22, um + 0.22]) { for (const s of [-0.18, 0.18]) I.bx(M.steelG, u + s - 0.02, v0 - 0.32, Y2, u + s + 0.02, v0 - 0.28, Y2 + hh, { e: 99 }); for (let i = 1; i < 6; i++) I.bx(M.oak, u - 0.2, v0 - 0.33, Y2 + i * 0.42, u + 0.2, v0 - 0.27, Y2 + i * 0.42 + 0.04, { e: 99 }); }
      for (const u of [um - 1.0, um + 0.9]) { const p = I.P(u, v0 - 1.0); D.cyl(M.black, p[0], Y2 + 0.02, p[2], 0.62, Y2 + 0.035, { seg: 28 }); D.cyl(u > um ? M.cobalt : M.white, p[0], Y2 + 0.035, p[2], 0.22, Y2 + 0.04, { seg: 20 }); }
      blk(um, (v0 + v1) / 2, (u1 - u0) / 2, d / 2, Y2, hh); }
    for (let i = 0; i < 3; i++) I.bx(M.line, 45 + i * 2, 12.2, H2 - 0.02, 46.4 + i * 2, 12.3, H2 - 0.006, { e: 99, skip: 'py' }); I.bx(M.line, 38.8, 9.6, H2 - 0.02, 39.0, 15.4, H2 - 0.006, { e: 99, skip: 'py' }); }

  // ================================================================================================ 3F (mezzanine under the roof)
  const Y3 = F3, pitchWall = (m, u, v0, v1, t = 0.12) => { const n = Math.ceil((v1 - v0) / 0.6);
    for (let i = 0; i < n; i++) { const a = v0 + ((v1 - v0) * i) / n, b = v0 + ((v1 - v0) * (i + 1)) / n, hi = Math.min(yRoof(a), yRoof(b)) - 0.02; if (hi - Y3 > 0.05) I.bx(m, u - t / 2, a, Y3, u + t / 2, b, hi, { e: 0.7 }); } };
  // glass balustrades round the void, slide mouths left open
  { const [a0, a1, a2, a3] = VA, [b0, b1, b2, b3] = VB;      // v12: bay A (slide mouths open: the chute over its south edge, the tube over the band's south edge) and bay B
    rail(I, M, I.P(a0, a1, Y3), I.P(a0, 12.45, Y3)); rail(I, M, I.P(a0, a1, Y3), I.P(a2, a1, Y3)); rail(I, M, I.P(a0, a3, Y3), I.P(a2, a3, Y3));
    rail(I, M, I.P(a2, a1, Y3), I.P(a2, 8.45, Y3)); rail(I, M, I.P(a2, 9.45, Y3), I.P(a2, a3, Y3));
    rail(I, M, I.P(b0, b1, Y3), I.P(b0, b3, Y3)); rail(I, M, I.P(b0, b1, Y3), I.P(b2, b1, Y3)); rail(I, M, I.P(b0, b3, Y3), I.P(b2, b3, Y3)); rail(I, M, I.P(b2, b1, Y3), I.P(b2, b3, Y3));
    for (const [p, q] of [[[a0, a1], [a2, a1]], [[a0, a3], [a2, a3]], [[a0, a1], [a0, a3]], [[a2, a1], [a2, a3]], [[b0, b1], [b2, b1]], [[b0, b3], [b2, b3]], [[b0, b1], [b0, b3]], [[b2, b1], [b2, b3]]]) D.beam(M.black, I.P(p[0], p[1], H2 - 0.04), I.P(q[0], q[1], H2 - 0.04), 0.05, 0.05); }   // black track along every slab edge
  // west mezzanine: rows of desks; east mezzanine: one row along the ribbon window; south: glass meeting room and a lounge
  for (const u of [23.0, 34.6, 37.4]) bench(u, [1.6, 3.15, 4.7], Y3);      /* v12: west of the camera-wall line, the walkway along the void stays clear */ for (const [i, u] of [21.6, 24.8, 35.0, 38.0].entries()) { const p = I.P(u, W - 1.5); desk(D, M, p[0], Y3, p[2], 1.6, 0.76, Math.PI / 2, { mon: 2, seed: i + 2 }); blk(u, W - 1.5, 0.8, 0.4, Y3, 0.76); }
  // glass rooms on the mezzanine, each with a white box on top (the air handling), two at either end of the void (user photo from the 3F south end)
  const pod = (u0, u1, v0, v1, dv) => { const h = Y3 + 2.55, top = Math.min(Y3 + 3.75, Math.min(yRoof(v0), yRoof(v1)) - 0.35), vf = dv > 0 ? v1 : v0, vb = dv > 0 ? v0 : v1;
    I.glaze(M.glass, M.frameDark, 'v', u0, v0, v1, Y3, h, { nx: 2, fw: 0.04 }); I.glaze(M.glass, M.frameDark, 'v', u1, v0, v1, Y3, h, { nx: 2, fw: 0.04 });
    I.glaze(M.glass, M.frameDark, 'u', vf, u0, u1 - 1.1, Y3, h, { nx: 2, fw: 0.04 }); I.bx(M.frameDark, u1 - 1.1, vf - 0.03, Y3 + 2.25, u1, vf + 0.03, h, { e: 99 });
    I.glaze(M.glass, M.frameDark, 'u', vb, u0, u1, Y3, h, { nx: 3, fw: 0.04 });
    I.bx(M.white, u0 - 0.08, v0 - 0.08, h, u1 + 0.08, v1 + 0.08, top, { e: 0.7 });
    for (let i = 0; i < 7; i++) { const a = vf + dv * 0.081, b = vf + dv * 0.09; I.bx(M.black, u0 + 0.5 + i * 0.12, Math.min(a, b), h + 0.45, u0 + 0.56 + i * 0.12, Math.max(a, b), top - 0.35, { e: 99 }); }     // louvre on the void side
    I.bx(M.panel, u0 + 0.5, v0 + 0.5, h - 0.02, u1 - 0.5, v1 - 0.5, h - 0.006, { e: 1, skip: 'py' });
    const p = I.P((u0 + u1) / 2, (v0 + v1) / 2 - dv * 0.6); desk(D, M, p[0], Y3, p[2], 1.8, 0.8, 0, { mon: 1, seed: Math.round(u0) }); blk((u0 + u1) / 2, (v0 + v1) / 2 - dv * 0.6, 0.42, 0.9, Y3, 0.76);
    C.bx(M.collider, u0 - 0.05, v0 - 0.05, Y3, u1 + 0.05, v0 + 0.05, h); C.bx(M.collider, u0 - 0.05, v1 - 0.05, Y3, u1 + 0.05, v1 + 0.05, h); };
  pod(16.2, 20.2, 3.4, VW - 0.15, 1); pod(21.2, 24.6, VB[3] + 0.17, 16.8, -1); pod(29.6, 33.6, 2.4, 6.2, 1); pod(29.6, 33.6, VB[3] + 0.17, 16.8, -1);      // v12: NW pod beside bay A, NE pod beyond the band (2023 13:35 from the 3F south end)      // two at either end of the void: the far pair flanks the bridge (user's 3F photo)
  for (const u of [16, 22, 28, 34]) for (const v of [5.6, W - 2.6]) { const a = I.P(u, v, yRoof(v) - 0.25), b = I.P(u + 2.6, v, yRoof(v) - 0.25); D.beam(M.line, a, b, 0.06, 0.04); }
  { const a = 13.6, b = 19.0, c = 14.2, d = 17.6, h = Y3 + 2.5;      /* v12: the 3F glass meeting room stands on the east edge of void bay A, glass to the void (2023 13:35 from the 3F south end; 2024 04:28 looking east under bay A) — it was at the 3F south end, u 4.6-10 */ I.glaze(M.glass, M.steelW, 'v', b, c, 15.4, Y3, h, { nx: 2, fw: 0.04 }); I.glaze(M.glass, M.steelW, 'v', b, 16.5, d, Y3, h, { nx: 2, fw: 0.04 }); I.bx(M.steelW, b - 0.03, 15.4, Y3 + 2.2, b + 0.03, 16.5, h, { e: 99 });
    I.glaze(M.glass, M.steelW, 'u', c, a, b, Y3, h, { nx: 3, fw: 0.04 }); I.wall(M.wall, 'u', d, a, b, Y3, h, 0.12, [], { e: 0.7 }); I.wall(M.wall, 'v', a, c, d, Y3, h, 0.12, [], { e: 0.7 }); I.bx(M.steelW, a - 0.06, c - 0.06, h, b + 0.06, d + 0.06, h + 0.1, { e: 0.8 }); I.bx(M.panel, a + 1, c + 1.2, h - 0.02, b - 1, d - 1.2, h - 0.006, { e: 1, skip: 'py' });
    const p = I.P(16.3, 15.9); table(D, M, p[0], Y3, p[2], 3.6, 1.2, Math.PI / 2); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const q = I.P(14.9 + i * 0.95, 15.9 + s * 1.0); chairAt(D, M, q[0], Y3, q[2], s > 0 ? -Math.PI / 2 : Math.PI / 2, M.steelW); }
    const t = I.P(a + 0.065, 15.9); wallScreen(D, M, t[0], Y3 + 1.55, t[2], Math.PI, 2.0, 1.13, 'land'); blk(16.3, 15.9, 1.8, 0.62, Y3, 0.75);
    sofaS(6.0, 6.5, Y3, 2.2, Math.PI / 2); sofaS(3.0, 9.6, Y3, 2.2, 0); { const pl = I.P(2.0, 6.0); plant(D, M, pl[0], Y3, pl[2], 1.4); blk(2.0, 6.0, 0.2, 0.2, Y3, 1.2); } I.bx(M.line, 2, 9.4, yRoof(9.4) - 0.5, 9, 9.5, yRoof(9.4) - 0.46, { e: 99 }); }
  // v12 (user: 「56格墙不是朝向正面的，是在侧面的」; 2025 visit 05:08-06:20): the camera "museum" wall is a side wall — 8 x 7 = 56 silver modules
  // with lit round niches standing north-south on the column line v 6.4, facing east across a 2.3 m walkway to the glass balustrade of void bay B
  // (05:11 walking north it is on the left; 06:18 looking back south the balustrade and the atrium are on the left). u position +-3 m (to confirm).
  { const u0 = 25.0, n = 8, rows = 7, c = 0.42, vf = 6.4, y0 = Y3 + 0.08;
    I.bx(M.steelW, u0 - 0.05, vf - 0.3, Y3, u0 + n * c + 0.05, vf, y0 + rows * c + 0.06, { e: 0.6 });
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const uc = u0 + (i + 0.5) * c, y = y0 + (j + 0.5) * c, p = I.P(uc, vf + 0.034, 0);
      I.bx(M.silverPanel, uc - c / 2 + 0.012, vf, y - c / 2 + 0.012, uc + c / 2 - 0.012, vf + 0.03, y + c / 2 - 0.012, { e: 99 });
      const gq = new THREE.CircleGeometry(0.15, 24); gq.rotateY(Math.PI / 2); gq.translate(p[0], y, p[2]); D.geo(M.niche, gq);
      if (j === rows - 1) D.bx(M.carpetY, uc - 0.035, vf + 0.04, y - 0.12, uc + 0.035, vf + 0.11, y + 0.05, { e: 99 });
      else if ((i * 5 + j * 3) % 7 < 5) D.bx(M.black, uc - 0.08, vf + 0.04, y - 0.07, uc + 0.08, vf + 0.15, y + 0.05, { e: 99 }); }
    blk(u0 + (n * c) / 2, vf - 0.15, (n * c) / 2 + 0.05, 0.16, Y3, rows * c + 0.2); }
  // north end: corridor past the lift, timber review room, mixing room, washrooms
  { const u0 = 45.6, u1 = L - 0.34, h = Y3 + 2.45;
    const room = (v0, v1, m, dr) => { I.wall(m, 'v', u0, v0, v1, Y3, h, 0.16, [door(dr, dr + 1.0, Y3)], { e: 0.7 }); I.wall(m, 'u', v0, u0, u1, Y3, h, 0.14, [], { e: 0.7 }); I.wall(m, 'u', v1, u0, u1, Y3, h, 0.14, [], { e: 0.7 }); I.bx(m, u0 - 0.08, v0 - 0.07, h, u1, v1 + 0.07, h + 0.12, { e: 0.7 }); I.bx(m, u1 - 0.06, v0 + 0.07, Y3, u1, v1 - 0.07, h, { e: 0.7 }); };
    room(9.6, 16.4, M.beige, 9.9); room(4.2, 9.5, M.beige, 8.3);
    // review room: OLED on the north wall, console, speakers, warm coves, timber slats
    { fin(M.carpetG, u0 + 0.1, 9.7, u1 - 0.1, 16.3, Y3); const s = I.P(u1 - 0.07, 13.0); D.box(M.black, s[0] - 1.1, Y3 + 0.95, s[2], s[0] + 1.1, Y3 + 2.15, s[2] + 0.05); D.quad(screenMat('land', 1), [s[0] - 1.06, Y3 + 0.99, s[2] + 0.056], [s[0] + 1.06, Y3 + 0.99, s[2] + 0.056], [s[0] + 1.06, Y3 + 2.11, s[2] + 0.056], [s[0] - 1.06, Y3 + 2.11, s[2] + 0.056], { uv: [0, 0, 1, 1] });
      const p = I.P(48.2, 13.0); D.box(M.black, p[0] - 1.3, Y3 + 0.7, p[2] - 0.45, p[0] + 1.3, Y3 + 0.76, p[2] + 0.45); for (const sx of [-1.1, 1.1]) D.box(M.black, p[0] + sx - 0.04, Y3, p[2] - 0.4, p[0] + sx + 0.04, Y3 + 0.7, p[2] + 0.4); chairAt(D, M, p[0], Y3, p[2] + 0.95, Math.PI, M.fabricGrey); blk(48.2, 13.0, 0.5, 1.35, Y3, 0.76);
      for (const dx of [-1.8, 0, 1.8]) D.box(M.black, s[0] + dx - 0.13, Y3 + 1.0, s[2] + 0.1, s[0] + dx + 0.13, Y3 + 1.42, s[2] + 0.32);
      I.bx(M.warm, u0 + 0.3, 9.76, h - 0.12, u1 - 0.3, 9.82, h - 0.06, { e: 99 }); I.bx(M.warm, u0 + 0.3, 16.18, h - 0.12, u1 - 0.3, 16.24, h - 0.06, { e: 99 }); for (let i = 0; i < 5; i++) I.bx(M.oak, u0 + 0.6 + i * 0.9, 16.2, Y3 + 0.2, u0 + 0.9 + i * 0.9, 16.33, h - 0.3, { e: 99 }); }
    // mixing room: desk, grid of timber acoustic boxes on the west wall
    { fin(M.carpetG, u0 + 0.1, 4.3, u1 - 0.1, 9.4, Y3); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) I.bx(M.oak, u0 + 0.5 + i * 0.75, 4.27, Y3 + 0.5 + j * 0.45, u0 + 1.15 + i * 0.75, 4.4, Y3 + 0.9 + j * 0.45, { e: 99 });
      const p = I.P(48.4, 7.0); desk(D, M, p[0], Y3, p[2], 2.2, 0.9, Math.PI, { top: M.black, leg: M.black, mon: 2, seed: 1 }); blk(48.4, 7.0, 0.48, 1.12, Y3, 0.76); I.bx(M.warm, u0 + 0.3, 9.3, h - 0.12, u1 - 0.3, 9.36, h - 0.06, { e: 99 }); }
    pitchWall(M.wall, u0, 16.5, W - 0.34, 0.16); pitchWall(M.wall, u0, 0.34, 4.1, 0.16); I.bx(M.line, 44.6, 9.4, yRoof(15.6) - 0.3, 44.7, 15.6, yRoof(15.6) - 0.26, { e: 99 }); }      // hangs level under the lower (east) end of the pitch: it used to sit at the ridge-side height and came out through the roof

  const col = C.build(); col.traverse((o) => { if (o.isMesh) { o.visible = false; o.castShadow = false; o.userData.gi = false; o.userData.bakeOccluder = false; } });
  const shell = K.build(); shell.traverse((o) => { if (o.isMesh && o.material === M.roofL) o.material = M.zinc; });   // v10: dark zinc roof (same mesh, same bake)
  g.add(shell, I.build(), D.build(), col);
  { const lt = LT.build(); lt.traverse((o) => { if (o.isMesh) { o.material = M.signPaint; o.userData.gi = false; o.userData.collide = false; o.castShadow = o.receiveShadow = true; } }); lt.name = 'b6letters'; g.add(lt); }   // v11: 無限進步 in white paint, out of the bake (it baked near-black in the shaft)
  // lift car with three stops (main.js: lifts)
  g.userData.lifts = [];
  for (const [R, nm, kn] of [[LIFTE, 'liftB6', 'lift6e']]) {                                                  // v11: the one lift, just inside the front door
  const car = new THREE.Group(); car.name = nm; { const C = new Kit(kn, { e: 99, uv, collide: false }), [a, b, c, d] = R; C.bx(M.steelBr, a + 0.1, b + 0.1, -0.08, c - 0.1, d - 0.1, 0.0); C.bx(M.frameDark, a + 0.1, b + 0.1, 2.4, c - 0.1, d - 0.1, 2.46); for (const [u, v] of [[a + 0.13, b + 0.13], [a + 0.13, d - 0.13], [c - 0.13, b + 0.13], [c - 0.13, d - 0.13]]) C.bx(M.frameDark, u - 0.025, v - 0.025, 0, u + 0.025, v + 0.025, 2.4); C.bx(M.line, a + 0.5, b + 0.5, 2.38, c - 0.5, d - 0.5, 2.395); car.add(C.build()); }
  car.position.y = F0 + 0.085; g.add(car);
  const lc = uv((R[0] + R[2]) / 2, (R[1] + R[3]) / 2);
  g.userData.lifts.push({ node: car, x: lc[0], z: lc[1], hx: (R[3] - R[1]) / 2 - 0.12, hz: (R[2] - R[0]) / 2 - 0.12, y0: F0 + 0.085, y1: F2 + 0.085, stops: R === LIFTE ? [F0 + 0.085, F2 + 0.085] : [F0 + 0.085, F2 + 0.085, F3 + 0.085] }); }
  return g;
}
/** Stainless slide swept along a path, on props standing on `base`: an open half-pipe, or a flat chute with low side walls (`flat`),
 *  optionally closed into a full tube over its first `tube` fraction (the spiral entry). */
function slide(K, M, pts, r, base = 0.06, { tube = 0, flat = false } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), n = 40, m = flat ? 12 : 10, pos = [], T = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(), P = new THREE.Vector3();
  const prof = (j) => { if (!flat) { const a = Math.PI + (j / m) * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r + r * 0.2]; }
    const q = j / m; if (q < 0.12) return [-r, r * 0.55 - (q / 0.12) * r * 0.55 - r * 0.25]; if (q > 0.88) return [r, -r * 0.25 + ((q - 0.88) / 0.12) * r * 0.55]; return [-r + ((q - 0.12) / 0.76) * 2 * r, -r * 0.25]; };
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, P); c.getTangentAt(i / n, T); S.crossVectors(T, new THREE.Vector3(0, 1, 0)).normalize(); U.crossVectors(S, T).normalize();
    for (let j = 0; j <= m; j++) { const [x, y] = prof(j); pos.push(P.x + S.x * x + U.x * y, P.y + S.y * x + U.y * y, P.z + S.z * x + U.z * y); } }
  for (const flip of [0, 1]) { const idx2 = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; if (flip) idx2.push(a, a + 1, b, a + 1, b + 1, b); else idx2.push(a, b, a + 1, a + 1, b, b + 1); }
    const gq = new THREE.BufferGeometry(); gq.setAttribute('position', new THREE.Float32BufferAttribute(pos.slice(), 3)); gq.setIndex(idx2); gq.computeVertexNormals(); gq.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    K.geo(M.steelBr, gq); }
  for (const j of [0, m]) for (let i = 0; i < n; i++) { const a = (i * (m + 1) + j) * 3, b = ((i + 1) * (m + 1) + j) * 3; K.rod(M.steelBr, [pos[a], pos[a + 1], pos[a + 2]], [pos[b], pos[b + 1], pos[b + 2]], 0.022, 6); }      // rolled rims
  if (tube > 0) { const nt = Math.round(n * tube), mt = 12, tp = [];          // the closed upper half that turns the spiral entry into a tube
    for (let i = 0; i <= nt; i++) { c.getPointAt(i / n, P); c.getTangentAt(i / n, T); S.crossVectors(T, new THREE.Vector3(0, 1, 0)).normalize(); U.crossVectors(S, T).normalize();
      for (let j = 0; j <= mt; j++) { const a = (j / mt) * Math.PI, R = r * 1.04; tp.push(P.x + S.x * Math.cos(a) * R + U.x * (Math.sin(a) * R + r * 0.2), P.y + S.y * Math.cos(a) * R + U.y * (Math.sin(a) * R + r * 0.2), P.z + S.z * Math.cos(a) * R + U.z * (Math.sin(a) * R + r * 0.2)); } }
    for (const flip of [0, 1]) { const idx2 = []; for (let i = 0; i < nt; i++) for (let j = 0; j < mt; j++) { const a = i * (mt + 1) + j, b = a + mt + 1; if (flip) idx2.push(a, a + 1, b, a + 1, b + 1, b); else idx2.push(a, b, a + 1, a + 1, b, b + 1); }
      const gq = new THREE.BufferGeometry(); gq.setAttribute('position', new THREE.Float32BufferAttribute(tp.slice(), 3)); gq.setIndex(idx2); gq.computeVertexNormals(); gq.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((tp.length / 3) * 2), 2)); K.geo(M.steelBr, gq); } }
  for (const t of tube > 0 ? [0.55, 0.8] : [0.4, 0.72]) { c.getPointAt(t, P); K.rod(M.steelBr, [P.x, base, P.z], [P.x, P.y - r * 0.8, P.z], 0.03, 6); }
}
export const plan = (g, u, v, y = 0) => { const [x, z] = uv(u, v); return g.localToWorld(new THREE.Vector3(x, y, z)); };
export const dims = { L, W, F2, F3 };
