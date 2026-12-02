// Shared building parts: pitched roofs, gable ends, portal frames, louvre fins, trees, cars, furniture.
// Roof helpers work in (s, t): s runs along the ridge, t across it. axis 'x' = ridge east-west (s = x, t = z);
// axis 'z' = ridge north-south (s points north: x = t, z = -s). Both are pure rotations, so winding is kept.
import * as THREE from 'three';
import { RNG } from '../eng/rng.js';

export const frameOf = (axis) => (axis === 'x' ? (s, t, y) => [s, y, t] : (s, t, y) => [t, y, -s]);
export const PX = 329.7 / 1280;
export const w2 = (px, py) => [(px - 672) * PX, (py - 768) * PX];          // orthophoto pixel -> world (x, z)

/** Pitched roof. hl = half length (along the ridge), hw = half width, eave / ridge heights (structure line).
 *  o: th thickness, oh overhang, top / under materials, e, open: {s0, s1, w} leaves a slot along the ridge. */
export function roof(K, axis, hl, hw, eave, ridge, o) {
  const F = frameOf(axis), th = o.th ?? 0.25, oh = o.oh ?? 0.45, k = (ridge - eave) / hw, e = o.e ?? 2, ei = o.ei ?? 0.8;
  const yAt = (t) => eave + (hw - Math.abs(t)) * k;
  const spans = [];                                  // [s0, s1, tInner]
  if (o.open) { const { s0, s1, w } = o.open; if (s0 > -hl) spans.push([-hl - oh, s0, 0]); spans.push([s0, s1, w / 2]); if (s1 < hl) spans.push([s1, hl + oh, 0]); } else spans.push([-hl - oh, hl + oh, 0]);
  for (const [s0, s1, ti] of spans) for (const sg of [1, -1]) {
    const tO = hw + oh, yO = yAt(tO), yI = yAt(ti);
    const a = F(s0, sg * tO, yO + th), b = F(s1, sg * tO, yO + th), c = F(s1, sg * ti, yI + th), d = F(s0, sg * ti, yI + th);
    if (sg > 0) K.quad(o.top, a, b, c, d, { e }); else K.quad(o.top, b, a, d, c, { e });
    // underside (interior ceiling) only between the walls
    const u0 = Math.max(s0, -hl), u1 = Math.min(s1, hl);
    const a2 = F(u0, sg * hw, eave), b2 = F(u1, sg * hw, eave), c2 = F(u1, sg * ti, yI), d2 = F(u0, sg * ti, yI);
    if (sg > 0) K.quad(o.under, b2, a2, d2, c2, { e: ei }); else K.quad(o.under, a2, b2, c2, d2, { e: ei });
    // eave fascia + soffit
    const f0 = F(s0, sg * tO, yO), f1 = F(s1, sg * tO, yO);
    if (sg > 0) K.quad(o.top, f0, f1, b, a, { e: 99 }); else K.quad(o.top, f1, f0, a, b, { e: 99 });
    const g0 = F(s0, sg * hw, eave), g1 = F(s1, sg * hw, eave);
    if (sg > 0) K.quad(o.top, g0, g1, f1, f0, { e: 99 }); else K.quad(o.top, g1, g0, f0, f1, { e: 99 });
    if (ti > 0) {                                    // close the slot edge
      if (sg > 0) K.quad(o.under, c2, d2, d, c, { e: 99 }); else K.quad(o.under, d2, c2, c, d, { e: 99 });
    }
  }
  // verge (gable edge) closures
  for (const se of [-1, 1]) for (const sg of [1, -1]) {
    const s = se * (hl + oh), tO = hw + oh, yO = yAt(tO);
    const a = F(s, sg * tO, yO), b = F(s, 0, ridge + (0) ), c = F(s, 0, ridge + th), d = F(s, sg * tO, yO + th);
    if (se * sg > 0) K.quad(o.top, a, b, c, d, { e: 99 }); else K.quad(o.top, b, a, d, c, { e: 99 });
  }
  if (o.open) {                                      // ends of the slot: only the cut through the roof build-up (a chevron band as deep as the roof is thick).
    const { s0, s1, w } = o.open, yI = yAt(w / 2);   // The space under the ridge runs on into the slot, so nothing closes the triangle below it.
    for (const [s, dir] of [[s0, 1], [s1, -1]]) {
      if (Math.abs(s) >= hl) continue;
      for (const sg of [1, -1]) { const a = F(s, sg * w / 2, yI), b = F(s, 0, ridge), c = F(s, 0, ridge + th), d = F(s, sg * w / 2, yI + th);
        if ((dir > 0) === (sg > 0)) K.quad(o.under, a, b, c, d, { e: ei }); else K.quad(o.under, b, a, d, c, { e: ei }); }      // the cut face looks into the slot
    }
  }
  return yAt;
}
/** Glazed ridge following the roof pitch over an open slot (B5): glass + white glazing bars every `bay`. */
export function ridgeGlazing(K, axis, s0, s1, w, hw, eave, ridge, o) {
  const F = frameOf(axis), k = (ridge - eave) / hw, yI = eave + (hw - w / 2) * k + 0.14, yR = ridge + 0.14, n = Math.round((s1 - s0) / (o.bay ?? 1.2));
  for (const sg of [1, -1]) {
    const a = F(s0, sg * w / 2, yI), b = F(s1, sg * w / 2, yI), c = F(s1, 0, yR), d = F(s0, 0, yR);
    if (sg > 0) K.quad(o.glass, a, b, c, d, { e: 99 }); else K.quad(o.glass, b, a, d, c, { e: 99 });
    for (let i = 0; i <= n; i++) { const s = s0 + ((s1 - s0) * i) / n; K.beam(o.frame, F(s, sg * w / 2, yI), F(s, 0, yR), 0.06, 0.1); }
    K.beam(o.frame, F(s0, sg * w / 2, yI), F(s1, sg * w / 2, yI), 0.1, 0.14);
    K.beam(o.frame, F(s0, sg * w / 4, (yI + yR) / 2), F(s1, sg * w / 4, (yI + yR) / 2), 0.05, 0.08);
  }
  K.beam(o.frame, F(s0, 0, yR), F(s1, 0, yR), 0.12, 0.14);
}
/** Raised clerestory monitor over an open slot (B6) or sitting on a closed roof (B3): glass sides, solid lid.
 *  Everything starts at the roof's top surface (th above the structure line): below it the slot edge / the roof itself is the
 *  surface, and a second one in the same plane would fight it for depth. */
export function monitor(K, axis, s0, s1, w, hw, eave, ridge, top, o) {
  const F = frameOf(axis), k = (ridge - eave) / hw, th = o.th ?? 0.25, yI = eave + (hw - w / 2) * k + th, yR = ridge + th, n = Math.round((s1 - s0) / (o.bay ?? 2)), hd = top - 0.3, ew = o.ew ?? 0.7;
  const P = (s, t, y) => F(s, t, y);
  for (const sg of [1, -1]) {
    const t = sg * w / 2;
    // sill + glass + head
    const a = P(s0, t, yI), b = P(s1, t, yI), c = P(s1, t, hd), d = P(s0, t, hd);
    if (sg > 0) { K.quad(o.glass, a, b, c, d, { e: 99 }); } else { K.quad(o.glass, b, a, d, c, { e: 99 }); }
    for (let i = 0; i <= n; i++) { const s = s0 + ((s1 - s0) * i) / n; K.beam(o.frame, P(s, t, yI - 0.03), P(s, t, hd), 0.07, 0.09); }
    K.beam(o.frame, P(s0, t, yI + 0.02), P(s1, t, yI + 0.02), 0.12, 0.12);
    K.beam(o.frame, P(s0, t, (yI + top) / 2), P(s1, t, (yI + top) / 2), 0.05, 0.07);
  }
  // lid (top + white underside) and its fascia
  const oh = 0.3, A = P(s0 - oh, -w / 2 - oh, top), B = P(s1 + oh, -w / 2 - oh, top), C = P(s1 + oh, w / 2 + oh, top), D = P(s0 - oh, w / 2 + oh, top);
  K.quad(o.top, D, C, B, A, { e: 3 });
  const A2 = P(s0, -w / 2, hd), B2 = P(s1, -w / 2, hd), C2 = P(s1, w / 2, hd), D2 = P(s0, w / 2, hd);
  K.quad(o.under, A2, B2, C2, D2, { e: 1 });
  const lo = (p) => [p[0], hd, p[2]];
  K.quad(o.top, lo(D), lo(C), C, D, { e: 99 }); K.quad(o.top, lo(B), lo(A), A, B, { e: 99 }); K.quad(o.top, lo(A), lo(D), D, A, { e: 99 }); K.quad(o.top, lo(C), lo(B), B, C, { e: 99 });
  // soffit of the lid's overhang (the lid is a closed box: no see-through edge from below)
  K.quad(o.top, lo(A), lo(B), B2, A2, { e: 99 }); K.quad(o.top, lo(C), lo(D), D2, C2, { e: 99 }); K.quad(o.top, lo(B), lo(C), C2, B2, { e: 99 }); K.quad(o.top, lo(D), lo(A), A2, D2, { e: 99 });
  // end walls: the gable-shaped piece between the roof's top surface and the lid, in two halves, finely divided so that the light
  // baked at its vertices never comes only from the four corners buried in the glazing frame
  for (const [s, dir] of [[s0, 1], [s1, -1]]) for (const sg of [1, -1]) {
    const a = P(s, sg * w / 2, yI), b = P(s, 0, yR), c = P(s, 0, hd), d = P(s, sg * w / 2, hd);
    if ((dir > 0) === (sg > 0)) { K.quad(o.under, a, b, c, d, { e: ew }); K.quad(o.top, b, a, d, c, { e: ew }); } else { K.quad(o.under, b, a, d, c, { e: ew }); K.quad(o.top, a, b, c, d, { e: ew }); }   // inside face looks into the monitor
  }
}
/** Gable end wall at s = sEnd (dir = +1 faces +s, -1 faces -s): rectangle to the eave + triangle to the ridge.
 *  o.out / o.in: materials, t: thickness, ops: rectangular openings [{a, b, y0, y1}] in t. */
export function gableEnd(K, axis, sEnd, dir, hw, eave, ridge, o) {
  const F = frameOf(axis), th = o.t ?? 0.3, e = o.e ?? 1.5, ei = o.ei ?? 0.6, sO = sEnd, sI = sEnd - dir * th;
  const rects = []; let cur = -hw;
  const ops = (o.ops || []).slice().sort((p, q) => p.a - q.a);
  for (const q of ops) { if (q.a > cur) rects.push([cur, q.a, 0, eave]); if (q.y0 > 0) rects.push([q.a, q.b, 0, q.y0]); if (q.y1 < eave) rects.push([q.a, q.b, q.y1, eave]); cur = q.b; }
  if (cur < hw) rects.push([cur, hw, 0, eave]);
  for (const [t0, t1, y0, y1] of rects) {
    const a = F(sO, t0, y0), b = F(sO, t1, y0), c = F(sO, t1, y1), d = F(sO, t0, y1), a2 = F(sI, t0, y0), b2 = F(sI, t1, y0), c2 = F(sI, t1, y1), d2 = F(sI, t0, y1);
    if (dir > 0) { K.quad(o.out, b, a, d, c, { e }); K.quad(o.in, a2, b2, c2, d2, { e: ei }); } else { K.quad(o.out, a, b, c, d, { e }); K.quad(o.in, b2, a2, d2, c2, { e: ei }); }
  }
  for (const q of ops) {                             // reveals
    const j = [[q.a, q.a, q.y0, q.y1], [q.b, q.b, q.y0, q.y1]];
    for (const [t0, , y0, y1] of j) { const a = F(sO, t0, y0), b = F(sI, t0, y0), c = F(sI, t0, y1), d = F(sO, t0, y1); K.quad(o.in, a, b, c, d, { e: 99 }); K.quad(o.in, b, a, d, c, { e: 99 }); }
    const a = F(sO, q.a, q.y1), b = F(sO, q.b, q.y1), c = F(sI, q.b, q.y1), d = F(sI, q.a, q.y1); K.quad(o.in, a, b, c, d, { e: 99 }); K.quad(o.in, b, a, d, c, { e: 99 });
  }
  const A = F(sO, -hw, eave), B = F(sO, hw, eave), C = F(sO, 0, ridge), A2 = F(sI, -hw, eave), B2 = F(sI, hw, eave), C2 = F(sI, 0, ridge);
  if (dir > 0) { K.tri(o.out, B, A, C, { e }); K.tri(o.in, A2, B2, C2, { e: ei }); } else { K.tri(o.out, A, B, C, { e }); K.tri(o.in, B2, A2, C2, { e: ei }); }
}
/** Fully glazed gable (B5 south): mullion grid clipped to the roof line. */
export function glassGable(K, axis, sEnd, dir, hw, eave, ridge, o) {
  const F = frameOf(axis), nx = o.nx ?? 10, rows = o.rows ?? [0, 2.5, 5.0, 7.5, 10.0], yAt = (t) => eave + (hw - Math.abs(t)) * ((ridge - eave) / hw);
  const A = F(sEnd, -hw, 0), B = F(sEnd, hw, 0), C = F(sEnd, hw, eave), D = F(sEnd, -hw, eave), R = F(sEnd, 0, ridge);
  if (dir > 0) { K.quad(o.glass, B, A, D, C, { e: 99 }); K.tri(o.glass, C, D, R, { e: 99 }); } else { K.quad(o.glass, A, B, C, D, { e: 99 }); K.tri(o.glass, D, C, R, { e: 99 }); }
  for (let i = 0; i <= nx; i++) { const t = -hw + (2 * hw * i) / nx; K.beam(o.frame, F(sEnd, t, 0), F(sEnd, t, yAt(t) - 0.02), 0.07, 0.16); }
  for (const y of rows) { const tm = y <= eave ? hw : hw * (1 - (y - eave) / (ridge - eave)); if (tm > 0.2) K.beam(o.frame, F(sEnd, -tm, y + 0.04), F(sEnd, tm, y + 0.04), 0.07, 0.14); }
  K.beam(o.frame, F(sEnd, -hw, eave), F(sEnd, 0, ridge), 0.12, 0.2); K.beam(o.frame, F(sEnd, hw, eave), F(sEnd, 0, ridge), 0.12, 0.2);
}
/** White steel portal frames: columns on both long walls + rafters under the roof, purlins along the ridge. */
export function portals(K, axis, sList, hw, eave, ridge, o) {
  const F = frameOf(axis), m = o.mat, cw = o.cw ?? 0.28, inset = o.inset ?? 0.32, y0 = o.y0 ?? 0, k = (ridge - eave) / hw, drop = o.drop ?? 0.22;
  const yAt = (t) => eave + (hw - Math.abs(t)) * k - drop;
  for (const s of sList) {
    for (const sg of [1, -1]) {
      const t = sg * (hw - inset);
      if (o.columns !== false) K.beam(m, F(s, t, y0), F(s, t, yAt(t)), cw, cw, { e: 1.5 });
      K.beam(m, F(s, t, yAt(t)), F(s, 0, yAt(0)), cw * 0.7, cw * 1.25, { e: 1.5 });
      if (o.haunch) K.beam(m, F(s, t, yAt(t) - 1.1), F(s, sg * (hw - inset - 1.3), yAt(hw - inset - 1.3)), cw * 0.5, cw * 0.6);
    }
    if (o.tie) K.beam(m, F(s, -(hw - inset), o.tie), F(s, hw - inset, o.tie), 0.08, 0.12);
  }
  if (o.purlins) for (const t of o.purlins) for (const sg of [1, -1]) K.beam(m, F(sList[0], sg * t, yAt(t) + 0.06), F(sList[sList.length - 1], sg * t, yAt(t) + 0.06), 0.1, 0.16);
}
/** Vertical louvre fins on a wall plane. Runs along plan axis from s0 to s1; fins stick out by `d` towards `side`. */
export function fins(K, mat, P0, P1, y0, y1, { step = 0.3, w = 0.07, d = 0.28, nrm = [1, 0, 0] } = {}) {
  const A = new THREE.Vector3(...P0), B = new THREE.Vector3(...P1), L = A.distanceTo(B), n = Math.max(1, Math.round(L / step)), dir = B.clone().sub(A).normalize(), N = new THREE.Vector3(...nrm);
  for (let i = 0; i <= n; i++) {
    const p = A.clone().addScaledVector(dir, (L * i) / n), q = p.clone().addScaledVector(N, d);
    const hx = dir.x * w / 2, hz = dir.z * w / 2;
    K.quad(mat, [p.x - hx, y0, p.z - hz], [q.x - hx, y0, q.z - hz], [q.x - hx, y1, q.z - hz], [p.x - hx, y1, p.z - hz], { e: 99 });
    K.quad(mat, [q.x + hx, y0, q.z + hz], [p.x + hx, y0, p.z + hz], [p.x + hx, y1, p.z + hz], [q.x + hx, y1, q.z + hz], { e: 99 });
    K.quad(mat, [q.x - hx, y0, q.z - hz], [q.x + hx, y0, q.z + hz], [q.x + hx, y1, q.z + hz], [q.x - hx, y1, q.z - hz], { e: 99 });
  }
}
// ---------------------------------------------------------------------------------------------------- landscape
/** Stylised tree: tapering trunk + a cloud of soft crowns. */
export function tree(K, M, x, z, h = 7, r = 2.8, { leaf = null, seed = 1, y = 0, trunk = null } = {}) {
  const R = new RNG(Math.round(seed * 977 + x * 31 + z * 17) | 0), th = h * 0.38, lm = leaf || [M.leaf, M.leaf2, M.leaf3][R.int(0, 2)];
  K.cyl(trunk || M.trunk, x, y, z, 0.11 + h * 0.014, y + th + h * 0.15, { seg: 6, rTop: 0.07 });
  const n = 5 + R.int(0, 2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + R.range(-0.4, 0.4), d = i === 0 ? 0 : r * R.range(0.3, 0.55), rr = r * R.range(0.5, 0.72) * (i === 0 ? 1.1 : 1);
    const g = new THREE.SphereGeometry(rr, 8, 6); const p = g.attributes.position;
    for (let q = 0; q < p.count; q++) { const k = 1 + 0.16 * Math.sin(p.getX(q) * 3.1 + i) * Math.cos(p.getZ(q) * 2.7 + i * 2) + 0.1 * Math.sin(p.getY(q) * 4.3); p.setXYZ(q, p.getX(q) * k, p.getY(q) * k * 0.82, p.getZ(q) * k); }
    g.computeVertexNormals(); g.translate(x + Math.cos(a) * d, y + th + (h - th) * (i === 0 ? 0.62 : R.range(0.3, 0.6)), z + Math.sin(a) * d);
    K.geo(lm, g);
  }
}
/** Low hedge / shrub mass. */
export function shrub(K, M, x, z, r = 1, h = 0.8, seed = 1) { const g = new THREE.SphereGeometry(r, 8, 5); g.scale(1, h / r, 1); g.translate(x, h * 0.45, z); K.geo(seed % 2 ? M.hedge : M.leaf3, g); }
/** Parked car (generic low-poly). heading in radians. */
export function car(K, M, x, z, ry, col) {
  K.at({ p: [x, 0, z], ry }, () => {
    K.box(col, -0.9, 0.28, -2.15, 0.9, 0.82, 2.15, { e: 99 }); K.box(M.blackGloss, -0.78, 0.82, -1.1, 0.78, 1.38, 1.0, { e: 99 }); K.box(col, -0.8, 1.38, -1.0, 0.8, 1.42, 0.9, { e: 99 });
    for (const sx of [-1, 1]) for (const sz of [-1.35, 1.35]) { const g = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 10); g.rotateZ(Math.PI / 2); g.translate(sx * 0.82, 0.33, sz); K.geo(M.tire, g); }
  });
}
// ---------------------------------------------------------------------------------------------------- furniture
/** Trapezoid-leg desk (B5 2F): top at 0.74, slanted plate legs with a birch edge. Centre (x, z), length along local X. */
export function desk(K, M, x, y, z, L = 1.6, D = 0.75, ry = 0, { top = null, leg = null, mon = 1, chair = true } = {}) {
  K.at({ p: [x, y, z], ry }, () => {
    K.box(top || M.steelW, -L / 2, 0.71, -D / 2, L / 2, 0.74, D / 2, { e: 99 });
    for (const sx of [-1, 1]) { const x0 = sx * (L / 2 - 0.08);
      K.quad(leg || M.birch, [x0, 0, -D / 2 + 0.12], [x0, 0, D / 2 - 0.12], [x0, 0.71, D / 2 - 0.02], [x0, 0.71, -D / 2 + 0.02], { e: 99 });
      K.quad(leg || M.birch, [x0, 0, D / 2 - 0.12], [x0, 0, -D / 2 + 0.12], [x0, 0.71, -D / 2 + 0.02], [x0, 0.71, D / 2 - 0.02], { e: 99 }); }
    for (let i = 0; i < mon; i++) { const mx = (i - (mon - 1) / 2) * 0.66; K.box(M.black, mx - 0.3, 0.9, -D / 2 + 0.16, mx + 0.3, 1.26, -D / 2 + 0.19, { e: 99 }); K.box(M.silver, mx - 0.02, 0.74, -D / 2 + 0.12, mx + 0.02, 0.95, -D / 2 + 0.16, { e: 99 }); }
    if (chair) chairAt(K, M, 0, 0, D / 2 + 0.42, Math.PI);
  });
}
/** Ergonomic task chair. */
export function chairAt(K, M, x, y, z, ry = 0, mat = null) {
  const c = mat || M.fabricGrey;
  K.at({ p: [x, y, z], ry }, () => {
    K.box(c, -0.24, 0.44, -0.23, 0.24, 0.5, 0.23, { e: 99 }); K.box(M.fabricGrey, -0.22, 0.56, -0.26, 0.22, 1.08, -0.21, { e: 99 });
    K.cyl(M.silver, 0, 0.08, 0, 0.03, 0.44, { seg: 6 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; K.beam(M.steelG, [0, 0.08, 0], [Math.cos(a) * 0.3, 0.04, Math.sin(a) * 0.3], 0.035, 0.03); }
  });
}
/** Simple sofa block (seat + back + arms), length along local X. */
export function sofa(K, M, x, y, z, L = 2.4, ry = 0, mat = null) {
  const c = mat || M.sofa;
  K.at({ p: [x, y, z], ry }, () => { K.box(c, -L / 2, 0.08, -0.48, L / 2, 0.42, 0.48, { e: 1 }); K.box(c, -L / 2, 0.42, -0.48, L / 2, 0.78, -0.2, { e: 1 }); K.box(c, -L / 2, 0.42, -0.2, -L / 2 + 0.22, 0.6, 0.48, { e: 99 }); K.box(c, L / 2 - 0.22, 0.42, -0.2, L / 2, 0.6, 0.48, { e: 99 }); });
}
/** Meeting / dining table with slab legs. */
export function table(K, M, x, y, z, L = 2.4, D = 1.1, ry = 0, top = null, h = 0.74) {
  K.at({ p: [x, y, z], ry }, () => { K.box(top || M.steelW, -L / 2, h - 0.04, -D / 2, L / 2, h, D / 2, { e: 99 }); for (const sx of [-1, 1]) K.box(top || M.steelW, sx * (L / 2 - 0.25) - 0.03, 0, -D / 2 + 0.15, sx * (L / 2 - 0.25) + 0.03, h - 0.04, D / 2 - 0.15, { e: 99 }); });
}
/** Glass balustrade between two points (handrail + pane + shoe). */
export function rail(K, M, a, b, h = 1.1) {
  K.quad(M.glass, a, b, [b[0], b[1] + h, b[2]], [a[0], a[1] + h, a[2]], { e: 99 });
  K.beam(M.silver, [a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.045, 0.03); K.beam(M.steelG, [a[0], a[1] + 0.03, a[2]], [b[0], b[1] + 0.03, b[2]], 0.05, 0.06);
}
/** Straight stair: from (x, y0, z) rising along +local X to y1; width w (local Z); n steps computed. Returns run length. */
export function stair(K, mTread, mSide, x, y0, z, ry, w, y1, { run = 0.28, glow = null, n: nr = 0 } = {}) {
  const n = nr || Math.round((y1 - y0) / 0.17), rise = (y1 - y0) / n, L = n * run;
  K.at({ p: [x, y0, z], ry }, () => {
    for (let i = 0; i < n; i++) { K.box(mTread, i * run, i * rise, -w / 2, (i + 1) * run + 0.02, (i + 1) * rise, w / 2, { e: 99, skip: 'ny' }); if (glow) K.box(glow, i * run - 0.012, (i + 1) * rise - 0.045, -w / 2 + 0.05, i * run, (i + 1) * rise - 0.02, w / 2 - 0.05, { e: 99, skip: 'px py ny pz nz' }); }
    // stringers / soffit — v11: the side plates rise to the tread tops (a closed stringer hides the tread ends, as on the lobby stair)
    const H = y1 - y0;
    K.quad(mSide, [0, rise, w / 2], [0.3, -0.0, w / 2], [L, H - 0.3, w / 2], [L, H, w / 2], { e: 99 });
    K.quad(mSide, [L, H, -w / 2], [L, H - 0.3, -w / 2], [0.3, 0, -w / 2], [0, rise, -w / 2], { e: 99 });
    K.quad(mSide, [0.3, 0, w / 2], [0.3, 0, -w / 2], [L, y1 - y0 - 0.3, -w / 2], [L, y1 - y0 - 0.3, w / 2], { e: 1 });      // soffit, facing down
    // v11: both faces of each side plate, so the flight reads as a solid folded plate from either side (it looked open-risered from the far side)
    K.quad(mSide, [L, H, w / 2], [L, H - 0.3, w / 2], [0.3, -0.0, w / 2], [0, rise, w / 2], { e: 99 });
    K.quad(mSide, [0, rise, -w / 2], [0.3, 0, -w / 2], [L, H - 0.3, -w / 2], [L, H, -w / 2], { e: 99 });
  });
  return L;
}
