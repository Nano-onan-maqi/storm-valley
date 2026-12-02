// 会动的东西 — the parts of the set that move, and the air that moves us.
//   dolly carts running their tracks · the forecourt crane swinging its arm · the glass lift going floor to floor ·
//   a heavy drone hovering over its test pad · robot vacuums on the timber floor · the unit's people walking
//   their rounds (only when nobody is filming) · wind machines and roof vents that push the drone.
// Everything solid here collides through a box in the shared collider, moved every frame.
import * as THREE from 'three';
import { SCALE } from '../config.js';
import { MAT, scaleOutlines, setOutlines } from '../toon.js';
import { TAU } from '../util.js';
import { LAY } from './terrain.js';
import { SB, plan } from './stormbase.js';
import { Kit, part, P, C } from './decor.js';
import { TRACKS, JIB, PAD, WIND, WALKS } from './course.js';
import { makeLee, walkPose } from '../figure.js';

export function buildMovers(G, col, decor) {
  const H = SCALE.human, Y = LAY.plateau.y, s = SB.s, meshes = [], zones = [], ticks = [];
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  // a prop built from the decor kit, as its own object: scale and place it per frame
  const prop = (build, scale = H) => { const K = new Kit('mover'); build(part(K, new THREE.Matrix4())); const g = new THREE.Group(); if (K.g.i.length) { const m = new THREE.Mesh(K.g.build(), MAT.vc); m.castShadow = true; g.add(m); } if (K.gl.i.length) g.add(new THREE.Mesh(K.gl.build(), glowMat)); g.scale.setScalar(scale); meshes.push(g); return g; };
  const OFF = 1e9, box = (hx, hz, los = false) => col.addBox(0, 0, hx, hz, 0, OFF, OFF, { los });
  const put = (b, x, z, y0, y1, yaw = 0) => { b.x = x; b.z = z; b.y0 = y0; b.y1 = y1; b.c = Math.cos(yaw); b.s = -Math.sin(yaw); };
  const v = new THREE.Vector3();

  // ---- dolly carts: out and back along the track, easing at the ends
  { const T = TRACKS.plaza, g = prop(P.dollyCart), b = box(0.72 * H, 0.46 * H, true), A = T.len / 2 - 0.9;
    ticks.push((dt, t) => { const x = T.x + Math.sin(t * 0.42) * A * H; g.position.set(x, Y, T.z); put(b, x, T.z, Y, Y + 1.75 * H); }); }
  { const T = TRACKS.atrium, g = prop(P.dollyCart, s), b = box(0.72 * s, 0.46 * s, true), A = T.len / 2 - 0.9;
    ticks.push((dt, t) => { plan(T.u + Math.sin(t * 0.36 + 1.3) * A, T.v, SB.F2, v); g.position.copy(v); put(b, v.x, v.z, v.y, v.y + 1.75 * s); }); }

  // ---- the forecourt crane: the arm sweeps back and forth; a row of boxes follows it
  { const g = prop((A) => P.jibArm(A, JIB.reach)), N = 6, bs = Array.from({ length: N }, () => box(0.6, 0.6, false)), head = box(0.75, 0.75, false);
    const tail = [-1.7, 1.45], tip = [JIB.reach * 0.93, 2.1 + JIB.reach * 0.36];
    g.position.set(JIB.x, Y, JIB.z);
    ticks.push((dt, t) => { const ry = JIB.yaw + Math.sin(t * 0.33) * JIB.swing, cx = Math.cos(ry), cz = -Math.sin(ry); g.rotation.y = ry;
      for (let i = 0; i < N; i++) { const f = (i + 0.5) / N, px = (tail[0] + (tip[0] - tail[0]) * f) * H, py = (tail[1] + (tip[1] - tail[1]) * f) * H; put(bs[i], JIB.x + cx * px, JIB.z + cz * px, Y + py - 0.55, Y + py + 0.55, ry); }
      put(head, JIB.x + cx * tip[0] * H, JIB.z + cz * tip[0] * H, Y + (tip[1] - 1.05) * H, Y + tip[1] * H, ry); }); }

  // ---- the heavy drone on test over its pad: up, down, slowly round
  { const K = H * 1.5, g = prop(P.bigDrone, K), b = box(0.75 * K, 0.75 * K, true);
    ticks.push((dt, t) => { const y = Y + 1.2 + (0.5 + 0.5 * Math.sin(t * 0.5)) * 7.5; g.position.set(PAD.x, y, PAD.z); g.rotation.set(Math.sin(t * 1.3) * 0.03, t * 0.25, Math.cos(t * 1.1) * 0.03); put(b, PAD.x, PAD.z, y + 0.25 * K, y + 1.05 * K, t * 0.25); }); }

  // ---- the glass lift (v11: just inside the front door, right of it): ground and second, with a wait at each
  { const L = [7.0, 17.55, 9.25, 19.75], cu = (L[0] + L[2]) / 2, cv = (L[1] + L[3]) / 2, w = L[2] - L[0] - 0.2, d = L[3] - L[1] - 0.2;
    const g = prop((A) => { A.b(w, 0.08, d, 0, -0.04, 0, 0x9aa3b4); A.b(w, 0.06, d, 0, 2.23, 0, C.dark); for (const sx of [-1, 1]) for (const sz of [-1, 1]) A.b(0.05, 2.2, 0.05, sx * (w / 2 - 0.03), 1.1, sz * (d / 2 - 0.03), C.dark); A.b(w - 0.8, 0.02, d - 0.8, 0, 2.19, 0, C.warm, { glow: true }); A.b(w - 0.1, 0.04, 0.04, 0, 1.0, -d / 2 + 0.04, C.metal); }, s);
    const floor = box(w / 2 * s, d / 2 * s, true), roof = box(w / 2 * s, d / 2 * s, true); floor.slab = roof.slab = true;   // the car is 2.2 m tall: room is left above it at the top stop
    const stops = [SB.F1 + 0.085, SB.F2 + 0.085]; let i = 0, wait = 2, y = stops[0];   // v11: the entrance lift serves 1F and 2F
    ticks.push((dt) => { const to = stops[(i + 1) % stops.length]; if (wait > 0) wait -= dt; else { const dy = to - y, step = 1.25 * dt; if (Math.abs(dy) <= step) { y = to; i = (i + 1) % stops.length; wait = 2.6; } else y += Math.sign(dy) * step; }
      plan(cu, cv, y, v); g.position.copy(v); put(floor, v.x, v.z, v.y - 0.1 * s, v.y + 0.01); put(roof, v.x, v.z, v.y + 2.19 * s, v.y + 2.27 * s); }); }

  // ---- robot vacuums on the atrium's timber floor: round and round, one each way
  for (const [dir, ph, inset] of [[1, 0, 0], [-1, 0.5, 1.1]]) {
    const g = prop((A) => { A.c(0.17, 0.17, 0.085, 0, 0.045, 0, C.dark, { seg: 14 }); A.c(0.172, 0.172, 0.02, 0, 0.03, 0, C.orange, { seg: 14, solid: false }); A.c(0.05, 0.05, 0.03, 0, 0.1, 0, C.metal, { seg: 10 }); A.b(0.05, 0.012, 0.02, 0, 0.092, 0.1, C.glass, { glow: true }); }, s);
    const R = [18.4 + inset, 10.3 + inset * 0.6, 31.2 - inset, 15.2 - inset * 0.6], pts = [[R[0], R[1]], [R[2], R[1]], [R[2], R[3]], [R[0], R[3]]], b = box(0.2 * s, 0.2 * s, false);
    const per = 2 * (R[2] - R[0] + R[3] - R[1]);
    ticks.push((dt, t) => { let dd = ((t * 0.55 * dir + ph * per) % per + per) % per, k = 0; for (; k < 4; k++) { const a = pts[k], c = pts[(k + 1) % 4], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (dd <= l) { const f = dd / l; plan(a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f, SB.F2 + 0.004, v); g.rotation.y = Math.atan2(c[0] - a[0], c[1] - a[1]) + (dir < 0 ? Math.PI : 0); break; } dd -= l; }
      g.position.copy(v); put(b, v.x, v.z, v.y, v.y + 0.11 * s); }); }

  // ---- wind: machines on the ground, vents on the roof. A zone is a cylinder of moving air.
  const zone = (ox, oy, oz, dx, dy, dz, len, r, speed) => { const z = { o: new THREE.Vector3(ox, oy, oz), d: new THREE.Vector3(dx, dy, dz).normalize(), len, r, speed, acc: 0 }; zones.push(z); return z; };
  // a wind machine: a caged fan on a yoke blowing along its +z, or lying on its back blowing straight up
  const spinners = [];
  const machine = (x, y, z, yaw, k, up) => {
    const root = new THREE.Group(), head = new THREE.Group(), KS = new Kit('fanStand'), KH = new Kit('fanHead'), KB = new Kit('fanBlades'), A = part(KS, new THREE.Matrix4()), B = part(KH, new THREE.Matrix4()), D = part(KB, new THREE.Matrix4());
    if (up) for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.78; A.rod([Math.cos(a) * 0.6, 0.36, Math.sin(a) * 0.6], [Math.cos(a) * 0.74, 0.01, Math.sin(a) * 0.74], 0.024, C.dark); }
    else { for (const sx of [-1, 1]) { A.rod([sx * 0.72, 0.03, -0.45], [sx * 0.72, 0.03, 0.45], 0.03, C.dark, { sq: true }); A.rod([sx * 0.72, 0.03, 0], [sx * 0.68, 0.9, 0], 0.028, C.dark, { sq: true }); } A.rod([-0.72, 0.03, -0.45], [0.72, 0.03, -0.45], 0.022, C.dark, { sq: true }); }
    for (const z of [-0.14, 0.14]) B.t(0.62, 0.03, 0, 0, z, C.dark, { seg: 22 });
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; B.rod([Math.cos(a) * 0.62, Math.sin(a) * 0.62, -0.14], [Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.14], 0.012, C.dark); B.rod([0, 0, 0.14], [Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.14], 0.008, C.metal, { seg: 3 }); }
    B.c(0.13, 0.13, 0.26, 0, 0, -0.08, C.orange, { rx: Math.PI / 2, seg: 10 });
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4; D.b(0.2, 0.46, 0.025, Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0, C.metal, { rz: a - Math.PI / 2, rx: 0.3 }); }
    const blades = new THREE.Mesh(KB.g.build(), MAT.vcDouble); head.add(new THREE.Mesh(KH.g.build(), MAT.vc), blades); head.position.y = up ? 0.36 : 0.9; if (up) head.rotation.x = -Math.PI / 2;
    root.add(new THREE.Mesh(KS.g.build(), MAT.vc), head); root.position.set(x, y, z); root.rotation.y = yaw; root.scale.setScalar(k); meshes.push(root); spinners.push(blades);
    col.addBox(x, z, 0.72 * k, (up ? 0.72 : 0.42) * k, -yaw, y, y + (up ? 0.56 : 1.56) * k, { los: false });
  };
  // one blowing north through the set wall's door; one on its back at the north end of the atrium, a lift to the top floor
  machine(WIND.door.x, Y, WIND.door.z, Math.PI, H, false); zone(WIND.door.x, Y + 0.88 * H, WIND.door.z - 1, 0, 0, -1, 30, 2.5, 13);
  { let at = null; for (const c of [WIND.atrium, [36.4, 10.6], [37.2, 14.0], [14.0, 14.6]]) if (decor.free(c[0], c[1], SB.F2 + 0.08, SB.F2 + 1.0, 0.8)) { at = c; break; }
    if (at) { plan(at[0], at[1], SB.F2, v); machine(v.x, v.y, v.z, 0, s, true); zone(v.x, v.y + 0.5 * s, v.z, 0, 1, 0, 6.6 * s, 2.3, 12); } }
  for (const p of decor.vents) zone(p.x, p.y, p.z, 0, 1, 0, 9, 1.8, 9);
  const wind = (pos, out) => { out.set(0, 0, 0); for (const z of zones) { const rx = pos.x - z.o.x, ry = pos.y - z.o.y, rz = pos.z - z.o.z, t = rx * z.d.x + ry * z.d.y + rz * z.d.z; if (t < -0.6 || t > z.len) continue;
      const px = rx - z.d.x * t, py = ry - z.d.y * t, pz = rz - z.d.z * t, d2 = (px * px + py * py + pz * pz) / (z.r * z.r); if (d2 >= 1) continue; out.addScaledVector(z.d, z.speed * (1 - d2) * (1 - 0.5 * Math.max(0, t) / z.len)); } return out; };
  // streaks so the moving air can be seen
  const streaks = (dt) => { const cam = G.camera.position; for (const z of zones) { if (z.o.distanceToSquared(cam) > 90 * 90) continue; z.acc += dt * 16; while (z.acc >= 1) { z.acc -= 1;
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * z.r * 0.85, t = Math.random() * z.len * 0.45, ux = Math.abs(z.d.y) > 0.9 ? 1 : 0, uz = 1 - ux;   // any direction across the stream
      const bx = z.d.y * uz - z.d.z * 0, by = z.d.z * ux - z.d.x * uz, bz = z.d.x * 0 - z.d.y * ux, bl = Math.hypot(bx, by, bz) || 1, cx = (z.d.y * bz - z.d.z * by) / bl, cy = (z.d.z * bx - z.d.x * bz) / bl, cz = (z.d.x * by - z.d.y * bx) / bl;
      const ox = (bx / bl * Math.cos(a) + cx * Math.sin(a)) * r, oy = (by / bl * Math.cos(a) + cy * Math.sin(a)) * r, oz = (bz / bl * Math.cos(a) + cz * Math.sin(a)) * r;
      G.fx.spawn(z.o.x + z.d.x * t + ox, z.o.y + z.d.y * t + oy, z.o.z + z.d.z * t + oz, z.d.x * z.speed, z.d.y * z.speed, z.d.z * z.speed, 0.55 + Math.random() * 0.35, 0.24, 0.04, 0xffffff, 0.6); } } };

  // ---- the unit's people on their rounds. Hidden (and not solid) whenever a fight is on.
  const walkers = WALKS.flatMap((loop, li) => (li === 0 ? [0, 0.5] : [0.2]).map((ph, k) => {
    const r = makeLee((li + k) % 2 ? 'tele' : 'prime'); r.root.scale.setScalar(H); scaleOutlines(r.root, H * 0.6); r.root.visible = false; meshes.push(r.root);
    let per = 0; const seg = loop.map((a, i) => { const c = loop[(i + 1) % loop.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); per += l; return { a, c, l }; });
    return { r, seg, per, off: ph * per, b: box(0.4 * H, 0.4 * H, false), face: 0, speed: 4.2 + li * 0.5 }; }));
  let calmWas = null;
  const walk = (dt, t, calm) => { for (const w of walkers) {
    if (!calm) { if (calmWas !== false) { w.r.root.visible = false; w.b.y0 = w.b.y1 = OFF; } continue; }
    let d = (t * w.speed + w.off) % w.per, sg = w.seg[0]; for (const q of w.seg) { if (d <= q.l) { sg = q; break; } d -= q.l; }
    const f = d / sg.l, x = sg.a[0] + (sg.c[0] - sg.a[0]) * f, z = sg.a[1] + (sg.c[1] - sg.a[1]) * f, want = Math.atan2(sg.c[0] - sg.a[0], sg.c[1] - sg.a[1]);
    let df = (want - w.face) % TAU; if (df > Math.PI) df -= TAU; if (df < -Math.PI) df += TAU; w.face += df * (1 - Math.exp(-5 * dt));
    const r = w.r; r.root.visible = true; r.root.position.set(x, Y, z); r.root.rotation.y = w.face; r.shadow.visible = !G.quality.shadow;
    const ph = t * w.speed / H * 2.6 + w.off; walkPose(r, ph, 0.8, 0); r.armL.rotation.set(-0.95 + Math.sin(ph) * 0.06, 0, -0.42); r.armR.rotation.set(-0.95 - Math.sin(ph) * 0.06, 0, 0.42); r.head.rotation.y = Math.sin(t * 0.4 + w.off) * 0.5;
    put(w.b, x, z, Y, Y + 1.85 * H, w.face); }
    calmWas = calm; };

  const api = { meshes, wind, zones,
    update(dt, t, calm) { for (const f of ticks) f(dt, t); for (const b of spinners) b.rotation.z += dt * 13; walk(dt, t, calm); if (dt > 0) streaks(dt); },
    setQuality(q) { for (const w of walkers) setOutlines(w.r.root, q.outline); },
  };
  return api;
}
