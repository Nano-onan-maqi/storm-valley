// Exterior-only buildings (ArchDaily 4#, 5# south/north, 6#, 7#, 8#) and the vermilion-orange site structures:
// water alley, wedge canopy, elevated walkways, sky-bridges, the folded canopy of 8#.
// Dimensions: docs/STORM_LANDING_1to1_DETAIL_SPEC.md section 2 + docs/floors/05_Campus_Exterior_All_8_Buildings.md.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { Kit } from '../eng/kit.js';
import { roof, gableEnd, fins, w2, PX } from './parts.js';
import { sign } from './mats.js';

const rad = (d) => (d * Math.PI) / 180;
const place = (g, x, z, deg) => { g.position.set(x, 0, z); g.rotation.y = -rad(deg); return g; };

/** Extrude a plan polygon (world x, z). bands: [[y0, y1]] ribbon windows drawn `proud` of the wall. */
export function extrude(K, pts, y0, y1, wall, top, { e = 2, bands = null, glass = null, inset = 1.2, proud = 0.05, et = 3 } = {}) {
  let A = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; A += p[0] * q[1] - q[0] * p[1]; }
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length], a0 = [p[0], y0, p[1]], b0 = [q[0], y0, q[1]], a1 = [p[0], y1, p[1]], b1 = [q[0], y1, q[1]];
    if (wall) { if (A > 0) K.quad(wall, b0, a0, a1, b1, { e }); else K.quad(wall, a0, b0, b1, a1, { e }); }
    if (bands && glass) {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < inset * 2 + 1) continue;
      const dx = (q[0] - p[0]) / L, dz = (q[1] - p[1]) / L, s = A > 0 ? -1 : 1, nx = -dz * s * -1, nz = dx * s * -1;   // outward
      const ox = (A > 0 ? dz : -dz) * proud, oz = (A > 0 ? -dx : dx) * proud; void nx; void nz;
      for (const [b0y, b1y] of bands) {
        const a = [p[0] + dx * inset + ox, b0y, p[1] + dz * inset + oz], b = [q[0] - dx * inset + ox, b0y, q[1] - dz * inset + oz], c = [b[0], b1y, b[2]], d = [a[0], b1y, a[2]];
        if (A > 0) K.quad(glass, b, a, d, c, { e: 3 }); else K.quad(glass, a, b, c, d, { e: 3 });
      }
    }
  }
  if (top) {
    const tris = THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(p[0], p[1])), []);
    for (const t of tris) { const a = pts[t[0]], b = pts[t[1]], c = pts[t[2]], cr = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
      if (cr > 0) K.tri(top, [a[0], y1, a[1]], [b[0], y1, b[1]], [c[0], y1, c[1]], { e: et }); else K.tri(top, [a[0], y1, a[1]], [c[0], y1, c[1]], [b[0], y1, b[1]], { e: et }); }
  }
}
const scalePoly = (pts, k) => { const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length; return pts.map((p) => [cx + (p[0] - cx) * k, cz + (p[1] - cz) * k]); };
const pw = (list) => list.map((p) => w2(p[0], p[1]));
/** orange canopy on square columns (32_31): polygon in px, soffit at y0 (optionally one height per corner), 0.9 m fascia */
function canopy(K, M, px, y0, _y1, cols = [], colW = 0.8, hs = null) {
  const pts = pw(px), T = 0.9, yb = (i) => (hs ? hs[i] : y0), n = pts.length;
  let A = 0; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a0 = [pts[i][0], yb(i), pts[i][1]], b0 = [pts[j][0], yb(j), pts[j][1]], a1 = [a0[0], a0[1] + T, a0[2]], b1 = [b0[0], b0[1] + T, b0[2]]; if (A > 0) K.quad(M.orange, b0, a0, a1, b1, { e: 3 }); else K.quad(M.orange, a0, b0, b1, a1, { e: 3 }); }
  const tris = THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(p[0], p[1])), []);
  for (const t of tris) { const V = t.map((i) => [pts[i][0], yb(i), pts[i][1]]), cr = (V[1][2] - V[0][2]) * (V[2][0] - V[0][0]) - (V[1][0] - V[0][0]) * (V[2][2] - V[0][2]), U = V.map((v) => [v[0], v[1] + T, v[2]]);
    if (cr > 0) { K.tri(M.orange, V[0], V[2], V[1], { e: 2 }); K.tri(M.roof, U[0], U[1], U[2], { e: 3 }); } else { K.tri(M.orange, V[0], V[1], V[2], { e: 2 }); K.tri(M.roof, U[0], U[2], U[1], { e: 3 }); } }
  const cx = pts.reduce((q, p) => q + p[0], 0) / n, cz = pts.reduce((q, p) => q + p[1], 0) / n;
  for (const c of cols) { const [x, z] = w2(c[0], c[1]); let h = y0; if (hs) { let best = 1e9; pts.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - z); if (d < best) { best = d; h = hs[i]; } }); } K.cbox(M.orange, x, 0, z, colW, h + 0.05, colW, { e: 2 }); }
  void cx; void cz;
}

export function buildShells(M) {
  const root = new THREE.Group(); root.name = 'shells';

  // ======================================================== old 4#: white star-perforated block, 33 x 15 m, three storeys (02_02 / 19_18)
  { const K = new Kit('old4', { e: 2 }), hl = 16.5, hw = 7.5, H = 12.6, G = 4.3;
    K.box(M.stone, -hl, 0, -hw, hl, 0.3, hw, { e: 99, skip: 'ny' });
    K.box(M.curtain, -hl + 0.6, 0.3, -hw + 0.6, hl - 0.6, G, hw - 0.6, { skip: 'py ny', e: 3 });                    // glazed ground floor, set back behind white piers
    for (let i = 0; i <= 8; i++) for (const sz of [-1, 1]) K.cbox(M.white, -hl + 0.3 + i * ((2 * hl - 0.6) / 8), 0.3, sz * (hw - 0.3), 0.5, G - 0.3, 0.5, { e: 99 });
    for (const sx of [-1, 1]) for (const z of [-2.4, 2.4]) K.cbox(M.white, sx * (hl - 0.3), 0.3, z, 0.5, G - 0.3, 0.5, { e: 99 });
    K.box(M.white, -hl, G - 0.25, -hw, hl, G, hw, { e: 3 });
    K.box(M.perf, -hl, G, -hw, hl, H, hw, { skip: 'py ny' });                                                       // two upper floors wrapped in the star-perforated skin
    K.box(M.white, -hl - 0.1, H, -hw - 0.1, hl + 0.1, H + 0.35, hw + 0.1, { e: 4, skip: 'ny' }); K.box(M.solar, -hl + 1, H + 0.35, -hw + 1, hl - 1, H + 0.45, hw - 1, { e: 4, skip: 'ny' });
    // window openings cut in the skin: 8 bays x 2 floors on the long sides, 3 on the ends; some lit
    for (let f = 0; f < 2; f++) { const y = G + 1.0 + f * 4.1;
      for (const sz of [-1, 1]) for (let i = 0; i < 8; i++) { const x = -hl + 1.7 + i * 3.95; K.box((i * 3 + f * 5 + (sz > 0 ? 1 : 0)) % 4 === 0 ? M.curtainLit : M.curtain, x, y, sz * (hw + 0.04) - 0.03, x + 2.0, y + 2.3, sz * (hw + 0.04) + 0.03, { e: 99 }); }
      for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { const z = -hw + 1.6 + i * 4.3; K.box(i === 1 ? M.curtainLit : M.curtain, sx * (hl + 0.04) - 0.03, y, z, sx * (hl + 0.04) + 0.03, y + 2.3, z + 2.0, { e: 99 }); } }
    root.add(place(K.build(), ...w2(541, 1113.5), 1.5)); }

  // ======================================================== 8# report hall (ArchDaily "5#"), 45.3 (E-W) x 28.85 (N-S). As photographed (26_25 / 13_12):
  // the roof falls to deep dark eaves on the EAST (boulevard) and west sides, the SOUTH wall is white star-perforated panel
  // with the number 8 at its east corner, the east wall is clear glazing under hanging vermilion fins.
  { const K = new Kit('hall8', { e: 2 }), hl = 12.4, hw = 20.7, ev = 10.4, rg = 12.3, G = 4.9;      // hl = half length along the ridge (N-S), hw = half span (E-W)
    roof(K, 'z', hl, hw, ev, rg, { top: M.roof, under: M.bronze, e: 3, ei: 4, oh: 2.0, th: 0.45 });
    for (const sg of [1, -1]) { const k = (rg - ev) / hw, t0 = 1.2, t1 = hw - 0.4, y = (t) => ev + (hw - t) * k + 0.53; const a = [sg * t1, y(t1), hl * 0.9], b = [sg * t1, y(t1), -hl * 0.9], c = [sg * t0, y(t0), -hl * 0.9], d = [sg * t0, y(t0), hl * 0.9]; if (sg > 0) K.quad(M.solar, a, b, c, d, { e: 4 }); else K.quad(M.solar, b, a, d, c, { e: 4 }); }
    gableEnd(K, 'z', -hl, -1, hw, ev, rg, { out: M.perf, in: M.charcoal, e: 2, ei: 9 });                    // south wall (z = +hl)
    gableEnd(K, 'z', hl, 1, hw, ev, rg, { out: M.perf, in: M.charcoal, e: 2, ei: 9 });                      // north wall
    K.quad(sign('8', { w: 256, h: 256, font: '700 210px Helvetica, Arial', color: '#4a4f54' }), [hw - 3.3, ev - 2.6, hl + 0.06], [hw - 1.3, ev - 2.6, hl + 0.06], [hw - 1.3, ev - 0.4, hl + 0.06], [hw - 3.3, ev - 0.4, hl + 0.06], { e: 99, uv: [0, 0, 1, 1] });
    K.box(M.curtain, -hw + 6, 0.2, hl + 0.02, hw - 6, 3.6, hl + 0.08, { e: 3 });                                   // glazed entrances under the wedge canopy
    // east wall: curtain wall below, fins above; west wall: bronze cladding with windows
    K.box(M.bronze, hw - 0.3, G, -hl, hw, ev, hl, { skip: 'ny' }); K.box(M.curtain, hw - 0.14, 0.15, -hl + 0.3, hw - 0.08, G, hl - 0.3, { e: 3 });
    for (let i = 0; i <= 11; i++) K.box(M.frameDark, hw - 0.12, 0, -hl + 0.3 + i * 2.2 - 0.035, hw + 0.0, G, -hl + 0.3 + i * 2.2 + 0.035, { e: 99 });
    fins(K, M.orangeFin, [hw + 0.02, 0, -hl], [hw + 0.02, 0, hl], G + 0.05, ev - 0.15, { nrm: [1, 0, 0], step: 0.5, d: 0.3, w: 0.06 });
    K.box(M.bronze, -hw, 0, -hl, -hw + 0.3, ev, hl, { skip: 'py ny' }); for (let i = 0; i < 4; i++) { K.box(M.curtain, -hw - 0.05, 1.2, -hl + 2 + i * 6, -hw + 0.02, 3.8, -hl + 5.4 + i * 6, { e: 99 }); K.box(M.curtain, -hw - 0.05, 5.6, -hl + 2 + i * 6, -hw + 0.02, 8.6, -hl + 5.4 + i * 6, { e: 99 }); }
    root.add(place(K.build(), ...w2(664, 656), 1.5)); }

  // ======================================================== old 5# north hall 32.45 x 21.64, eave 7, ridge 10
  { const K = new Kit('old5N', { e: 2 }), hl = 16.22, hw = 10.82, ev = 8.4, rg = 11.2;
    roof(K, 'x', hl, hw, ev, rg, { top: M.roof, under: M.bronze, e: 3, ei: 4, oh: 1.6 });
    for (const sg of [1, -1]) { const k = (rg - ev) / hw, t0 = 1.2, t1 = hw - 1.4, y = (t) => ev + (hw - t) * k + 0.33; const a = [-hl * 0.88, y(t1), sg * t1], b = [hl * 0.88, y(t1), sg * t1], c = [hl * 0.88, y(t0), sg * t0], d = [-hl * 0.88, y(t0), sg * t0]; if (sg > 0) K.quad(M.solar, a, b, c, d, { e: 4 }); else K.quad(M.solar, b, a, d, c, { e: 4 }); }
    gableEnd(K, 'x', hl, 1, hw, ev, rg, { out: M.bronze, in: M.charcoal, e: 2, ei: 9 }); gableEnd(K, 'x', -hl, -1, hw, ev, rg, { out: M.bronze, in: M.charcoal, e: 2, ei: 9 });
    K.box(M.curtain, hl + 0.02, 0.2, -hw + 1.2, hl + 0.08, 6.6, hw - 1.2, { e: 3 }); for (let i = 0; i <= 8; i++) K.box(M.frameDark, hl + 0.04, 0, -hw + 1.2 + i * 2.4 - 0.04, hl + 0.14, 6.6, -hw + 1.2 + i * 2.4 + 0.04, { e: 99 });
    for (const sg of [1, -1]) { K.box(M.bronze, -hl, 0, sg > 0 ? hw - 0.3 : -hw, hl, ev, sg > 0 ? hw : -hw + 0.3, { skip: 'py ny' });
      for (let i = 0; i < 5; i++) { K.box(M.curtain, -hl + 2.2 + i * 6.1, 1.2, sg * (hw + 0.03) - 0.03, -hl + 5.8 + i * 6.1, 3.6, sg * (hw + 0.03) + 0.03, { e: 99 }); K.box(M.curtain, -hl + 2.2 + i * 6.1, 4.7, sg * (hw + 0.03) - 0.03, -hl + 5.8 + i * 6.1, 6.2, sg * (hw + 0.03) + 0.03, { e: 99 }); } }
    root.add(place(K.build(), ...w2(697, 510), 1.5));
    const L = new Kit('old5link', { e: 2 }); L.box(M.white, -3.25, 0, -6.5, 3.25, 5.2, 6.5, { skip: 'ny' }); L.box(M.curtain, 3.26, 0.4, -5.5, 3.3, 4.2, 5.5, { e: 99 }); root.add(place(L.build(), ...w2(738, 576), 1.5)); }

  // ======================================================== old 6#: jade-cong white block 39.15 x 52.03 x 13.8 (3 storeys)
  { const K = new Kit('old6', { e: 2.5 }), hx = 19.575, hz = 26.015;
    K.box(M.white, -hx, 0, -hz, hx, 13.8, hz, { skip: 'py ny' });
    K.box(M.white, -hx - 0.5, 13.5, -hz - 0.5, hx + 0.5, 14.3, hz + 0.5, { e: 4, skip: 'ny' });                     // projecting sloped cornice (simplified)
    K.box(M.solar, -hx + 2, 14.3, -hz + 3, hx - 9, 14.4, hz - 3, { e: 5, skip: 'ny' }); K.box(M.curtain, hx - 8, 14.3, -hz + 7, hx - 1.5, 14.45, hz - 7, { e: 5, skip: 'ny' });
    for (const [y0, y1] of [[1.0, 4.0], [5.2, 8.2], [9.4, 12.2]]) {
      // floor-edge slabs
      K.box(M.white, -hx - 0.55, y0 - 0.5, -hz - 0.55, hx + 0.55, y0, hz + 0.55, { e: 4 });
      if (y1 > 12) K.box(M.white, -hx - 0.55, y1, -hz - 0.55, hx + 0.55, y1 + 0.45, hz + 0.55, { e: 4 });
      // recessed glazing ribbon
      K.box(M.curtain, -hx - 0.06, y0, -hz + 1.2, hx + 0.06, y1, hz - 1.2, { e: 4, skip: 'py ny pz nz' }); K.box(M.curtain, -hx + 1.2, y0, -hz - 0.06, hx - 1.2, y1, hz + 0.06, { e: 4, skip: 'py ny px nx' });
      // the jade-cong rhythm: 6 graded frames + 5 open glass bays + 6 graded frames on N / S; 8 + 6 + 8 on E / W
      const row = (n, L, mid, f) => { const b = L / n; for (let i = 0; i < n; i++) { if (i >= (n - mid) / 2 && i < (n + mid) / 2) { if (i > (n - mid) / 2) f(-L / 2 + i * b, 0.07, 0.28); continue; } const d = i < n / 2 ? i : n - 1 - i, wv = 0.9 - d * 0.1; f(-L / 2 + i * b, 0.1, 0.56); f(-L / 2 + i * b + b * 0.5, wv, 0.5); } f(L / 2, 0.1, 0.56); };
      row(17, 2 * hx, 5, (x, w, d) => { for (const s of [-1, 1]) K.box(M.perf, x - w / 2, y0, s > 0 ? hz : -hz - d, x + w / 2, y1, s > 0 ? hz + d : -hz, { e: 99 }); });
      row(22, 2 * hz, 6, (z, w, d) => { for (const s of [-1, 1]) K.box(M.perf, s > 0 ? hx : -hx - d, y0, z - w / 2, s > 0 ? hx + d : -hx, y1, z + w / 2, { e: 99 }); });
    }
    root.add(place(K.build(), ...w2(915, 499), 1.6));
    const W = new Kit('old6west', { e: 2.5 }); W.box(M.white, -3.4, 0, -12.75, 3.4, 9.6, 12.75, { skip: 'ny' });
    for (const [y0, y1] of [[1.0, 4.0], [5.2, 8.2]]) { W.box(M.curtain, -3.46, y0, -11.5, -3.4, y1, 11.5, { e: 99 }); for (let i = 0; i <= 10; i++) W.box(M.white, -3.6, y0, -11.5 + i * 2.3 - 0.06, -3.4, y1, -11.5 + i * 2.3 + 0.06, { e: 99 }); }
    root.add(place(W.build(), ...w2(829, 498), 1.6)); }

  // ======================================================== old 7#: three-storey U around a courtyard, 12.8 / 13.2
  { const K = new Kit('old7', { e: 2.5 });
    const U = pw([[828, 674], [1046, 682], [1044, 738], [884, 732], [880, 808], [1004, 854], [986, 912], [822, 862]]);
    extrude(K, U, 0, 12.8, M.whitePanel, M.white, { bands: [[1.2, 3.8], [5.0, 7.6], [8.8, 11.4]], glass: M.curtain, inset: 1.5 });
    extrude(K, pw([[835, 682], [1038, 689], [1036, 731], [876, 725], [872, 814], [994, 859], [980, 902], [830, 856]]), 12.8, 13.2, M.roof, M.solar, { e: 4, et: 5 });
    extrude(K, pw([[812, 860], [880, 882], [868, 916], [802, 892]]), 0, 8.2, M.whitePanel, M.white, { bands: [[1.2, 3.6], [4.9, 7.4]], glass: M.curtain, inset: 1.2 });
    // the courtyard is a one-storey podium with a planted roof and a white rim (orthophoto), plus the pavilion north of old 5#
    extrude(K, pw([[886, 733], [1042, 738], [1038, 792], [1000, 852], [884, 808]]), 0, 4.6, M.whitePanel, M.leaf2, { e: 3, et: 4 });
    root.add(K.build());
    { const P2 = new Kit('pavilionN', { e: 2 }); P2.box(M.white, -7, 0, -6, 7, 4.2, 6, { skip: 'ny' }); P2.box(M.curtain, -7.05, 0.5, -4.5, -7, 3.4, 4.5, { e: 99 }); P2.box(M.leaf2, -6.2, 4.2, -5.2, 6.2, 4.3, 5.2, { e: 4, skip: 'ny' }); root.add(place(P2.build(), ...w2(720, 436), 1.5)); }
    // west portal: lobby box 9.2 x 18.5 x 8.6 with the 11.5 x 7.2 m recessed vermilion frame
    const P = new Kit('old7portal', { e: 2 });
    P.box(M.whitePanel, -4.6, 0, -9.25, 4.6, 8.6, 9.25, { skip: 'ny' });
    P.box(M.orange, -6.2, 0, -5.75, -4.6, 7.2, -5.2, { e: 1.5 }); P.box(M.orange, -6.2, 0, 5.2, -4.6, 7.2, 5.75, { e: 1.5 }); P.box(M.orange, -6.2, 6.7, -5.2, -4.6, 7.2, 5.2, { e: 1.5 });
    P.box(M.orange, -4.66, 0, -5.2, -4.6, 6.7, 5.2, { e: 1.5, skip: 'px' }); P.box(M.curtain, -4.72, 0.1, -2.4, -4.66, 3.2, 2.4, { e: 99 });
    root.add(place(P.build(), ...w2(810, 768), 1.5)); }

  // ======================================================== old 8#: trapezoid entrance block; every storey is a white band that flares outwards (01_01 / 20_19 / 37_36)
  { const K = new Kit('old8', { e: 2.5 }), B = pw([[770, 940], [714, 986], [792, 1126], [888, 1070]]);
    const loft = (m, k0, k1, y0, y1, e = 3) => { const P0 = scalePoly(B, k0), P1 = scalePoly(B, k1); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; K.quad(m, [P0[i][0], y0, P0[i][1]], [P0[j][0], y0, P0[j][1]], [P1[j][0], y1, P1[j][1]], [P1[i][0], y1, P1[i][1]], { e }); } };
    const cap = (m, k, y, up) => { const P = scalePoly(B, k), a = [P[0][0], y, P[0][1]], b = [P[1][0], y, P[1][1]], c = [P[2][0], y, P[2][1]], d = [P[3][0], y, P[3][1]]; if (up) K.quad(m, a, b, c, d, { e: 3 }); else K.quad(m, d, c, b, a, { e: 3 }); };
    loft(M.white, 0.86, 0.86, 0, 0.9); loft(M.curtain, 0.86, 0.86, 0.9, 4.0);                                       // recessed ground floor
    { const g = scalePoly(B, 0.865); for (let i = 0; i < 4; i++) { const p = g[i], q = g[(i + 1) % 4], n = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3.2); for (let j = 0; j <= n; j++) K.cbox(M.white, p[0] + ((q[0] - p[0]) * j) / n, 0, p[1] + ((q[1] - p[1]) * j) / n, 0.3, 4.0, 0.3, { e: 99 }); } }
    cap(M.white, 0.97, 4.0, false); loft(M.white, 0.97, 1.0, 4.0, 5.5); cap(M.white, 1.0, 5.5, true);               // band 1
    loft(M.curtain, 0.95, 0.95, 5.5, 8.0); cap(M.white, 0.99, 8.0, false); loft(M.white, 0.99, 1.035, 8.0, 9.6); cap(M.white, 1.035, 9.6, true);   // glass + band 2
    loft(M.curtain, 0.975, 0.975, 9.6, 12.0); cap(M.white, 1.02, 12.0, false); loft(M.warmExt, 1.015, 1.02, 11.86, 12.0, 99); loft(M.white, 1.02, 1.085, 12.0, 14.0); cap(M.white, 1.085, 14.0, true);   // glass + lit cornice
    extrude(K, scalePoly(B, 0.84), 14.0, 14.3, M.roof, M.solar, { e: 5, et: 5 });
    // terraced steps + planted slope along the south-west face
    for (let i = 0; i < 6; i++) { const [sx, sz] = w2(730 + i * 3.4, 1086 - i * 1.9); K.at({ p: [sx, 0, sz], ry: rad(29) }, () => K.box(M.stone, -1.2, 0.0, -(8 - i * 0.3), 1.2, 0.17 + i * 0.17, 8 - i * 0.3, { e: 2 })); }
    root.add(K.build());
    // the folded vermilion canopy (30_29): a tall canted wall on the plaza side folding into a roof that drops to the building
    const C = new Kit('canopy8', { e: 1.5 }), cp = pw([[722, 996], [666, 1012], [660, 1054], [732, 1024]]), h = [6.0, 9.6, 6.6, 5.6], th = 0.6;
    const tp = cp.map((p, i) => [p[0], h[i], p[1]]), bt = cp.map((p, i) => [p[0], h[i] - th, p[1]]);
    C.tri(M.orange, tp[0], tp[1], tp[3]); C.tri(M.orange, tp[1], tp[2], tp[3]); C.tri(M.orange, bt[0], bt[3], bt[1]); C.tri(M.orange, bt[1], bt[3], bt[2]);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; C.quad(M.orange, bt[i], bt[j], tp[j], tp[i], { e: 99 }); }
    { const a = cp[1], b = cp[2], t = 0.6, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = (dz / L) * t, nz = (-dx / L) * t, q = (p, y, s) => [p[0] + nx * s, y, p[1] + nz * s];
      C.quad(M.orange, q(a, 0, 1), q(b, 0, 1), q(b, h[2] - th, 1), q(a, h[1] - th, 1)); C.quad(M.orange, q(b, 0, -1), q(a, 0, -1), q(a, h[1] - th, -1), q(b, h[2] - th, -1));
      C.quad(M.orange, q(a, 0, -1), q(a, 0, 1), q(a, h[1] - th, 1), q(a, h[1] - th, -1), { e: 99 }); C.quad(M.orange, q(b, 0, 1), q(b, 0, -1), q(b, h[2] - th, -1), q(b, h[2] - th, 1), { e: 99 }); }
    root.add(C.build()); }

  // ======================================================== orange walkways, wedge canopy, sky-bridges
  { const K = new Kit('corridors', { e: 2 });
    canopy(K, M, [[543, 708], [753, 715], [740, 770], [560, 735]], 5.0, 0, [[580, 737], [622, 745], [664, 753], [706, 761], [736, 764]], 0.9, [8.6, 5.6, 4.6, 6.4]);   // the wedge south of old 5# (21_20): a tilted slab, high at the west end
    canopy(K, M, [[544, 728], [562, 730], [558, 814], [540, 812]], 4.2, 4.8, [[551, 760], [550, 800]], 0.5);
    canopy(K, M, [[450, 1024], [476, 1026], [472, 1152], [446, 1150]], 4.5, 5.1, [[458, 1040], [458, 1088], [458, 1136]], 0.65);                                              // between 3# and 4#
    canopy(K, M, [[472, 1044], [608, 1056], [606, 1076], [470, 1064]], 4.5, 5.1, [[510, 1060], [558, 1064], [600, 1068]], 0.65);
    canopy(K, M, [[878, 886], [898, 892], [894, 974], [874, 970]], 4.2, 4.8, [[886, 905], [885, 938], [884, 966]], 0.5);                                                      // 7# -> 8#
    canopy(K, M, [[812, 954], [894, 960], [892, 976], [810, 970]], 4.2, 4.8, [[848, 964], [818, 962]], 0.5);
    canopy(K, M, [[788, 498], [832, 500], [832, 542], [788, 540]], 4.0, 4.5, [[792, 502], [792, 538]], 0.75);                                                                 // entrance canopy of old 6#
    root.add(K.build());
    for (const [px, py, w, d, y0, y1] of [[788, 494, 15, 6.8, 4.6, 8.6], [898, 636, 5.8, 17.5, 4.5, 8.2]]) {
      const B = new Kit('bridge', { e: 2 }); B.box(M.orange, -w / 2 - 0.1, y0 - 0.2, -d / 2 - 0.15, w / 2 + 0.1, y0 + 0.3, d / 2 + 0.15); B.box(M.curtain, -w / 2, y0 + 0.3, -d / 2, w / 2, y1 - 0.3, d / 2, { skip: 'py ny', e: 3 }); B.box(M.roof, -w / 2 - 0.1, y1 - 0.3, -d / 2 - 0.15, w / 2 + 0.1, y1, d / 2 + 0.15);
      root.add(place(B.build(), ...w2(px, py), 1.5)); } }

  // ======================================================== the water alley between STORMBASE (6#) and STORMCREW (5#)  (33_32 / 34_33 / 31_30)
  // Section: fin screens 6.2 m apart on the eave lines, steel-clad columns under them, a 3.6 m pool between 1.3 m walks,
  // and a 2.7 m covered arcade behind each colonnade under the upper floor of each hall.
  { const K = new Kit('alley', { e: 1.2 }), g = place(new THREE.Group(), ...w2(531, 926), 1.8); g.name = 'alleyGroup';
    const zN = -24.5, zS = 23.5, XF = 3.1;
    K.box(M.stoneDark, -1.95, 0, -22.1, -1.8, 0.16, 22.1, { e: 99 }); K.box(M.stoneDark, 1.8, 0, -22.1, 1.95, 0.16, 22.1, { e: 99 }); K.box(M.stoneDark, -1.95, 0, -22.1, 1.95, 0.16, -22.0, { e: 99 }); K.box(M.stoneDark, -1.95, 0, 22.0, 1.95, 0.16, 22.1, { e: 99 });
    K.box(M.stone, -1.95, 0.02, 17.6, 1.95, 0.19, 22.0, { e: 1 });                                                      // crossing deck in front of the 影视飓风 shopfront (v11: the door is at 6# u 0.3-6.8)
    const colZ = { 1: [13.49, 7.26, 1.03, -5.2, -11.43, -17.66, -23.89], [-1]: [12.23, 5.86, -0.52, -6.9, -13.27, -19.65] };   // the halls' own frame lines (6.23 / 6.375 m)
    for (const sx of [-1, 1]) {
      for (const z of colZ[sx]) K.cyl(M.steelBr, sx * 2.96, 0, z, 0.3, 3.62, { seg: 16 });
      // arcade soffit (timber-toned perforated panels with downlights) + the vermilion beam that carries the fins
      const gap = sx > 0 ? [18.3, 24.4] : [15.8, 27.7], runs = [[zN, gap[0]], [gap[1], zS]].filter((r) => r[1] - r[0] > 0.5);   // the beam and fins stop at each entrance front (umor_03)
      for (const [z0, z1] of (sx < 0 ? runs : [[zN, zS]])) K.box(M.oak, sx * 3.2, 3.5, z0, sx * 6.1, 3.58, z1, { e: 1.2, skip: 'py' });      // (no soffit through the 影视飓风 entrance box)
      for (const [z0, z1] of runs) K.box(M.orange, sx * (XF - 0.3), 3.58, z0, sx * (XF + 0.35), 4.9, z1, { e: 2 });
      for (let i = 0; i < 16; i++) if (sx > 0 || zN + 1.5 + i * 3 < gap[0] - 0.3 || zN + 1.5 + i * 3 > gap[1] + 0.3) K.box(M.warm, sx * 4.5 - 0.07, 3.49, zN + 1.5 + i * 3, sx * 4.5 + 0.07, 3.5, zN + 1.64 + i * 3, { e: 99, skip: 'px nx py pz nz' });
      // fin screen: 5 m of vertical fins above the beam, up-lit
      for (const [z0, z1] of runs) fins(K, M.orangeFin, [sx * (XF + 0.32), 0, z0], [sx * (XF + 0.32), 0, z1], 4.9, 9.9, { nrm: [-sx, 0, 0], step: 0.3, d: 0.5, w: 0.07 });
      fins(K, M.orangeFin, [sx * (XF + 0.32), 0, gap[0]], [sx * (XF + 0.32), 0, Math.min(gap[1], zS)], 5.6, 9.9, { nrm: [-sx, 0, 0], step: 0.3, d: 0.5, w: 0.07 });
      K.box(M.warmExt, sx * (XF - 0.42) - 0.06, 4.9, zN + 0.5, sx * (XF - 0.42) + 0.06, 4.95, zS - 0.5, { e: 3, skip: 'ny' });
    }
    // the open portal tower at the north end (31_30): four legs and a lid, 10.5 m
    for (const x of [-1.9, 1.9]) for (const z of [zN - 4.2, zN - 0.6]) K.cbox(M.orange, x, 0, z, 0.6, 10.5, 0.6, { e: 2 });
    K.box(M.orange, -2.2, 9.7, zN - 4.5, 2.2, 10.5, zN - 0.3, { e: 2 }); K.box(M.orange, -2.2, 4.4, zN - 4.5, 2.2, 4.9, zN - 4.0, { e: 2 }); K.box(M.orange, -2.2, 4.4, zN - 0.8, 2.2, 4.9, zN - 0.3, { e: 2 });
    // v8 — the canopy over the two entrances is solid orange panels with triangular perforations (2023 tour 02:15), not an open lattice:
    // one flat soffit just above the entrance boxes, a 0.3 m fascia round it
    // v11: it reaches south past the end of 6# over the forecourt in front of the box, on an orange column numbered 6 (2023 tour 00:46, 02:16)
    { const y = 5.14, x0 = -3.5, x1 = 2.8, z0 = 5.0, z1 = 31.5;
      K.box(M.orange, -1.65, 0, 29.75, -0.75, y, 30.65, { e: 2 });
      K.quad(sign('6', { w: 128, h: 192, font: '700 150px Georgia, "Times New Roman", serif' }), [-0.745, 2.2, 30.45], [-0.745, 2.2, 29.95], [-0.745, 2.95, 29.95], [-0.745, 2.95, 30.45], { e: 99, uv: [0, 0, 1, 1] });   // the number on its alley face
      K.box(M.orangePerf, x0, y, z0, x1, y + 0.05, z1, { e: 2.4 });
      K.box(M.orange, x0 - 0.06, y - 0.02, z0 - 0.06, x0 + 0.06, y + 0.3, z1 + 0.06, { e: 3 }); K.box(M.orange, x1 - 0.06, y - 0.02, z0 - 0.06, x1 + 0.06, y + 0.3, z1 + 0.06, { e: 3 });
      K.box(M.orange, x0, y - 0.02, z0 - 0.06, x1, y + 0.3, z0 + 0.06, { e: 3 }); K.box(M.orange, x0, y - 0.02, z1 - 0.06, x1, y + 0.3, z1 + 0.06, { e: 3 }); }
    g.add(K.build());
    // the mirror itself
    const refl = new Reflector(new THREE.PlaneGeometry(3.6, 44), { textureWidth: 1024, textureHeight: 1024, clipBias: 0.003, multisample: 4,
      shader: { name: 'PoolShader', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
        vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv = textureMatrix * vec4(position,1.0); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
        fragmentShader: 'uniform vec3 color; uniform sampler2D tDiffuse; varying vec4 vUv; varying vec3 vW; void main(){ vec3 v = normalize(cameraPosition - vW); float f = 0.35 + 0.65*pow(1.0 - clamp(v.y,0.0,1.0), 3.0); vec2 uv = vUv.xy / vUv.w; uv.x += sin(vW.z*9.0 + vW.x*4.0)*0.0006; vec3 r = texture2D(tDiffuse, uv).rgb; gl_FragColor = vec4(mix(vec3(0.006,0.009,0.011), r, f), 1.0); }' } });
    refl.getRenderTarget().texture.type = THREE.HalfFloatType; refl.rotation.x = -Math.PI / 2; refl.position.y = 0.13; refl.name = 'pool'; refl.userData.collide = false; refl.userData.bakeOccluder = false; refl.userData.gi = false;
    g.add(refl); root.add(g); root.userData.pool = refl; }
  return root;
}
void PX;
