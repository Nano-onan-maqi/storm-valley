// Village, windmill, bridge, fences, haystacks, signpost. Everything static is merged into one mesh.
import * as THREE from '../../vendor/three.module.js';
import { PAL, SCALE } from '../config.js';
import { MAT, textTexture } from '../toon.js';
import { Geo, M, box, cyl, cone, sph, prism, mulberry, TAU } from '../util.js';
import { LAY, heightAt, bankY } from './terrain.js';

function house(g, col, x, z, ry, rnd) {
  const w = 6.4 + rnd() * 2.4, d = 5.4 + rnd() * 1.4, h = 3.1 + rnd() * 1.3, rh = 2.3 + rnd() * 0.9, y = Math.min(heightAt(x, z), heightAt(x + 3, z + 3), heightAt(x - 3, z - 3)) - 0.15;
  const roof = rnd() < 0.62 ? PAL.roofRed : PAL.roofBlue, K = SCALE.house, T = M(x, y, z, 0, ry, 0, K);
  const A = (geo, lx, ly, lz, c, rx = 0, ryy = 0) => g.add(geo, T.clone().multiply(M(lx, ly, lz, rx, ryy, 0)), c);
  A(box(w + 0.3, 0.9, d + 0.3), 0, 0.2, 0, PAL.stone);
  A(box(w, h, d), 0, 0.65 + h / 2, 0, (p, n) => (n.y < -0.5 ? PAL.wallShade : PAL.wall));
  A(prism(d + 1.0, rh, w + 1.1), 0, 0.65 + h, 0, (p, n) => (Math.abs(n.z) > 0.9 ? PAL.wallShade : n.y < -0.5 ? PAL.wood : roof), 0, Math.PI / 2);
  A(box(w + 1.3, 0.16, 0.5), 0, 0.65 + h + rh + 0.02, 0, PAL.wood);
  A(box(0.7, 1.7, 0.7), w * 0.26, 0.65 + h + rh * 0.75, -d * 0.12, PAL.stone);
  A(box(1.15, 2.1, 0.16), -w * 0.18, 0.65 + 1.05, d / 2 + 0.03, PAL.wood);
  A(box(1.45, 0.16, 0.3), -w * 0.18, 0.65 + 2.2, d / 2 + 0.06, PAL.roofBlue === roof ? PAL.roofRed : PAL.roofBlue);
  for (const wx of [w * 0.2, w * 0.36]) { A(box(1.0, 1.0, 0.12), wx, 0.65 + h * 0.56, d / 2 + 0.03, PAL.window); A(box(1.16, 0.12, 0.2), wx, 0.65 + h * 0.56 - 0.56, d / 2 + 0.05, PAL.wood); A(box(0.08, 1.0, 0.16), wx, 0.65 + h * 0.56, d / 2 + 0.05, PAL.wood); }
  for (const sx of [-1, 1]) A(box(0.12, 0.95, 0.95), sx * (w / 2 + 0.03), 0.65 + h * 0.56, 0, PAL.window);
  A(box(1.0, 1.0, 0.12), 0, 0.65 + h * 0.56, -d / 2 - 0.03, PAL.window);
  col.addBox(x, z, (w / 2 + 0.15) * K, (d / 2 + 0.15) * K, -ry, y - 3, y + (0.65 + h + rh) * K, { los: true });
}

function fence(g, col, x0, z0, x1, z1) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2.4)), ry = Math.atan2(-(z1 - z0), x1 - x0);
  for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; g.add(box(0.16, 1.15, 0.16), M(x, heightAt(x, z) + 0.5, z, 0, ry, 0), PAL.wood); }
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n, ax = x0 + (x1 - x0) * a, az = z0 + (z1 - z0) * a, bx = x0 + (x1 - x0) * b, bz = z0 + (z1 - z0) * b, ya = heightAt(ax, az), yb = heightAt(bx, bz), l = Math.hypot(bx - ax, bz - az);
    for (const hgt of [0.45, 0.85]) g.add(box(l, 0.1, 0.07), M((ax + bx) / 2, (ya + yb) / 2 + hgt, (az + bz) / 2, 0, ry, Math.atan2(yb - ya, l)), 0xb98a5c);
  }
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  col.addBox(mx, mz, len / 2, 0.14, -ry, -99, Math.max(heightAt(x0, z0), heightAt(x1, z1)) + 1.05, { los: false });
}

export function buildStructures(G, col) {
  const g = new Geo(), rnd = mulberry(11), V = LAY.village, out = { meshes: [], spin: [] };
  // houses in a loose ring round the green, doors facing in; the gap is where the path comes through
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU + 0.25, R = i % 2 ? 39 : 27; let da = (a + 0.61) % TAU; if (da > Math.PI) da -= TAU;
    if (Math.abs(da) < 0.42) continue;
    house(g, col, V.x + Math.cos(a) * R, V.z + Math.sin(a) * R * 0.9, Math.atan2(-Math.cos(a), -Math.sin(a)) + (rnd() - 0.5) * 0.3, rnd);
  }
  // well
  { const y = heightAt(V.x, V.z); g.add(cyl(1.25, 1.35, 0.9, 10), M(V.x, y + 0.45, V.z), PAL.stone); g.add(cyl(0.95, 0.95, 0.1, 10), M(V.x, y + 0.86, V.z), PAL.waterDeep);
    for (const s of [-1, 1]) g.add(box(0.16, 2.3, 0.16), M(V.x + s * 1.2, y + 1.15, V.z), PAL.wood);
    g.add(prism(1.9, 0.8, 3.1), M(V.x, y + 2.3, V.z, 0, Math.PI / 2, 0), (p, n) => (n.y < -0.5 ? PAL.wood : PAL.roofRed)); col.addCircle(V.x, V.z, 1.45, y + 2.6); }
  // windmill on the west rise
  { const x = -116, z = 44, y = heightAt(x, z) - 0.2;
    g.add(cyl(1.9, 2.9, 9.5, 10), M(x, y + 4.75, z), (p, n) => (p.y < -3.6 ? PAL.stone : PAL.wall)); g.add(cone(2.5, 2.6, 10), M(x, y + 10.8, z), PAL.roofRed);
    g.add(box(1.0, 1.9, 0.2), M(x + 1.9, y + 1.1, z + 1.9, 0, Math.PI / 4, 0), PAL.wood); col.addCircle(x, z, 3.0, y + 12, true);
    const s = new Geo(); s.add(cyl(0.3, 0.3, 1.2, 8), M(0, 0, 0.5, Math.PI / 2, 0, 0), PAL.wood);
    for (let k = 0; k < 4; k++) { const T = M(0, 0, 1.0, 0, 0, k * Math.PI / 2); s.add(box(0.2, 6.6, 0.16), T.clone().multiply(M(0, 3.5, 0)), PAL.wood); s.add(box(1.5, 4.8, 0.06), T.clone().multiply(M(0.85, 4.2, 0)), 0xfff4dc); for (const yy of [2.2, 3.5, 4.8, 6.1]) s.add(box(1.5, 0.08, 0.1), T.clone().multiply(M(0.85, yy, 0)), PAL.wood); }
    const sails = new THREE.Mesh(s.build(), MAT.vcDouble); sails.position.set(x + 1.6, y + 8.4, z + 1.6); sails.rotation.y = Math.PI / 4; sails.castShadow = true; out.meshes.push(sails);
    out.spin.push({ obj: sails, axis: 'z', speed: 0.55 }); }
  // bridge
  { const b = LAY.bridge, top = bankY(b.z) + 0.3;
    g.add(box(b.hx * 2, 0.45, b.hz * 2), M(b.x, top - 0.225, b.z), (p, n) => (n.y > 0.5 ? 0xdcd3c0 : PAL.stone));
    for (const dx of [-6.5, 0, 6.5]) g.add(box(1.3, 2.6, b.hz * 2 - 0.4), M(b.x + dx, top - 1.7, b.z), PAL.stone);
    for (const s of [-1, 1]) { g.add(box(b.hx * 2, 0.14, 0.2), M(b.x, top + 1.0, b.z + s * (b.hz - 0.15)), PAL.wood); g.add(box(b.hx * 2, 0.1, 0.12), M(b.x, top + 0.55, b.z + s * (b.hz - 0.15)), 0xb98a5c);
      for (let x = -b.hx; x <= b.hx + 0.01; x += 2.83) g.add(box(0.2, 1.15, 0.2), M(b.x + x, top + 0.55, b.z + s * (b.hz - 0.15)), PAL.wood);
      col.addBox(b.x, b.z + s * (b.hz - 0.1), b.hx, 0.14, 0, top - 0.2, top + 1.05, { los: false }); }
    col.addBox(b.x, b.z, b.hx, b.hz, 0, top - 4, top, { platform: true, los: false }); }
  // fences and haystacks
  fence(g, col, -106, 4, -106, 30); fence(g, col, -106, 30, -68, 34); fence(g, col, -40, 104, 2, 106); fence(g, col, 40, 86, 40, 40); fence(g, col, -30, -30, -70, -32);
  for (const [x, z] of [[-24, 80], [-8, 92], [-30, 96], [-58, -18], [-40, -4], [52, 50], [68, 74], [58, 80]]) { const y = heightAt(x, z); g.add(cyl(1.1, 1.3, 1.3, 9), M(x, y + 0.65, z), 0xe8c24a); g.add(sph(1.12, 9, 5), M(x, y + 1.3, z, 0, 0, 0, 1, 0.6, 1), 0xf4d560); col.addCircle(x, z, 1.3, y + 1.9); }
  // signpost by the bridge
  { const x = 47, z = 1.5, y = heightAt(x, z); g.add(cyl(0.09, 0.11, 2.8, 6), M(x, y + 1.4, z), PAL.wood); col.addCircle(x, z, 0.25, y + 2.8);
    const mk = (text, yy, ry, bg) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.56), new THREE.MeshBasicMaterial({ map: textTexture(text, { w: 512, h: 128, bg, fg: '#fff8e8', font: '900 64px "PingFang SC","Microsoft YaHei",sans-serif' }), side: THREE.DoubleSide })); m.position.set(x, y + yy, z); m.rotation.y = ry; out.meshes.push(m); };
    mk('STORMBASE  →', 2.45, -0.45, '#ff6a1f'); mk('←  村 子', 1.8, -0.66, '#4477b8'); }
  const mesh = new THREE.Mesh(g.build(), MAT.vc); mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'village'; out.meshes.push(mesh);
  return out;
}
