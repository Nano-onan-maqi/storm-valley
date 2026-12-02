// The forecourt in front of the building: paving, the big reel, and the campus gate. The film kit standing on it
// is in decor.js. The building itself is the real STORMBASE, see stormbase.js.
import * as THREE from 'three';
import { PAL } from '../config.js';
import { MAT, textTexture, toon } from '../toon.js';
import { Geo, M, box, cyl, sph, ico, prism } from '../util.js';
import { LAY } from './terrain.js';
import { plan } from './stormbase.js';

export function buildStudio(G, col) {
  const st = LAY.studio, Y = LAY.plateau.y, g = new Geo(), out = { meshes: [], spin: [] };
  const T = M(st.x, Y, st.z);
  const B = (w, h, d, x, y, z, c, rx = 0, ry = 0) => g.add(box(w, h, d), T.clone().multiply(M(x, y, z, rx, ry, 0)), c);

  // ---- forecourt ----
  const P = (geo, x, y, z, c, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => g.add(geo, M(x, Y + y, z, rx, ry, rz, sx, sy, sz), c);
  // (the kit that used to stand here — flight cases, light stands, the van — is in decor.js now, life-size, with
  //  triangle collision so it can be flown under and through)
  // the campus gate, GK times its first size so the crew can walk under it: two pylons and a beam across the path,
  // low hedged walls either side
  { const z = -81.5, GK = 1.6, px = 8.2 * GK, ph = 7.2 * GK, pw = 1.6 * GK;
    for (const sx of [-1, 1]) { P(box(pw, ph, pw), 80 + sx * px, ph / 2, z, (p) => (p.y < -ph / 2 + 1.0 ? PAL.stDark : 0xf4f5f7)); P(box(pw + 0.16, 0.8, pw + 0.16), 80 + sx * px, 5.6 * GK, z, PAL.orange); col.addBox(80 + sx * px, z, pw / 2, pw / 2, 0, Y - 1, Y + ph, { los: true });
      const x0 = px + pw / 2, x1 = 46, L = x1 - x0, cx = 80 + sx * (x0 + L / 2);
      P(box(L, 1.7, 1.2), cx, 0.85, z, 0xe8e2d6); P(box(L, 1.3, 1.9), cx, 2.3, z, (p, n) => (n.y > 0.5 ? PAL.leafB : PAL.leafA)); col.addBox(cx, z, L / 2, 0.95, 0, Y - 1, Y + 2.95, { los: false }); }
    P(box(18.4 * GK, 1.5 * GK, 1.1 * GK), 80, 7.6 * GK, z, PAL.stDark); P(box(18.4 * GK, 0.18 * GK, 1.2 * GK), 80, 6.78 * GK, z, PAL.orange); col.addBox(80, z, 9.2 * GK, 0.6 * GK, 0, Y + 6.7 * GK, Y + 8.4 * GK, { los: true });
    for (const [face, zz] of [[0, z + 0.57 * GK], [Math.PI, z - 0.57 * GK]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(15 * GK, 1.05 * GK), new THREE.MeshBasicMaterial({ map: textTexture('STORM LANDING · 飓风之地', { w: 1024, h: 72, fg: '#fff6ea', font: '900 52px "PingFang SC","Microsoft YaHei","Arial Black",sans-serif' }), transparent: true })); m.position.set(80, Y + 7.6 * GK, zz); m.rotation.y = face; out.meshes.push(m); }
    // banners flanking the way in
    for (const s of [-1, 1]) { const x = 80 + s * 21, bz = -88; P(cyl(0.13, 0.16, 10.4, 6), x, 5.2, bz, PAL.metal); P(box(2.1, 6.2, 0.1), x + s * 1.2, 7.0, bz, PAL.orange); P(box(2.1, 0.8, 0.11), x + s * 1.2, 9.1, bz, 0xfff3e0); col.addCircle(x, bz, 0.3, Y + 10.4); } }

  // valley2 — the orange canopy over the entrance (2023 tour 02:15; v11: the entrance is at the SE corner, on the stair's axis): flat perforated panels just above the white box, a fascia round
  // them, square orange columns along the outer edge, the one by the door carrying the building's number
  { const S = st.s, pu = (u, v, h) => plan(u, v, h), a = pu(-7.0, 21.0, 5.14), b = pu(20.0, 26.6, 5.14), cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2, w = Math.abs(b.x - a.x), d = Math.abs(b.z - a.z), y = a.y;
    const T2 = (() => { const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const q = c.getContext('2d'); q.fillStyle = '#ff6a26'; q.fillRect(0, 0, N, N); q.strokeStyle = '#d24a14'; q.lineWidth = 4; q.strokeRect(2, 2, N - 4, N - 4);
      const n = 12, sz = N / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const dn = 0.55 + 0.45 * Math.sin(i * 0.9 + j * 0.37) * Math.cos(j * 0.61 - i * 0.2), r = sz * (0.14 + 0.2 * Math.max(0, dn)), x = (i + 0.5) * sz, yy = (j + 0.5) * sz, up = (i + j) % 2 ? 1 : -1;
        q.fillStyle = 'rgba(255,240,224,0.92)'; q.beginPath(); q.moveTo(x - r, yy + up * r * 0.6); q.lineTo(x + r, yy + up * r * 0.6); q.lineTo(x, yy - up * r * 0.95); q.closePath(); q.fill(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / (1.2 * S), d / (1.2 * S)); t.anisotropy = 8; return t; })();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), toon({ map: T2, side: THREE.DoubleSide })); slab.position.set(cx, y + 0.09, cz); slab.castShadow = false; slab.receiveShadow = true;   // perforated: the sun still reaches the white box under it slab.name = 'canopy'; out.meshes.push(slab);
    const B2 = (bw, bh, bd, x, yy, z, c) => g.add(box(bw, bh, bd), M(x, yy, z), c);
    B2(w + 0.4, 0.9, 0.36, cx, y + 0.45, b.z, PAL.orangeDark); B2(0.36, 0.9, d + 0.4, a.x, y + 0.45, cz, PAL.orangeDark); B2(0.36, 0.9, d + 0.4, b.x, y + 0.45, cz, PAL.orangeDark);
    for (const u of [-6.2, 6.9, 19.3]) { const p = pu(u, 26.2, 0); B2(2.0, y - Y, 2.0, p.x, Y + (y - Y) / 2, p.z, PAL.orange); col.addBox(p.x, p.z, 1.0, 1.0, 0, Y - 1, y); }
    { const p = pu(-6.2, 26.2, 2.6), m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.2), new THREE.MeshBasicMaterial({ map: textTexture('6', { w: 128, h: 192, fg: '#ffffff', font: '700 150px Georgia, "Times New Roman", serif' }), transparent: true })); m.position.set(p.x, p.y, p.z + 1.02); out.meshes.push(m); } }

  const mesh = new THREE.Mesh(g.build(), MAT.vc); mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'studio'; out.meshes.push(mesh);

  // forecourt paving: its own crisp texture, laid just above the terrain
  { const p = LAY.plaza, pw = p.x1 - p.x0, pd = p.z1 - p.z0, cw = G.Q.map >= 2048 ? 2048 : 1024, ch = cw / 2, k = cw / pw, cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; const x = cv.getContext('2d');
    const hx = (h, a2 = 1) => `rgba(${h >> 16 & 255},${h >> 8 & 255},${h & 255},${a2})`, X = (wx) => (wx - p.x0) * k, Z = (wz) => (wz - p.z0) * k;
    x.fillStyle = hx(PAL.plaza); x.fillRect(0, 0, cw, ch);
    for (let i = 0; i < pw / 4; i++) for (let j = 0; j < pd / 4; j++) if ((i + j) % 2) { x.fillStyle = hx(0xdfd9cd, 0.55); x.fillRect(i * 4 * k, j * 4 * k, 4 * k, 4 * k); }
    x.strokeStyle = hx(PAL.plazaLine); x.lineWidth = Math.max(1.5, 0.09 * k);
    for (let u = 0; u <= pw; u += 4) { x.beginPath(); x.moveTo(u * k, 0); x.lineTo(u * k, ch); x.stroke(); }
    for (let v2 = 0; v2 <= pd; v2 += 4) { x.beginPath(); x.moveTo(0, v2 * k); x.lineTo(cw, v2 * k); x.stroke(); }
    x.strokeStyle = hx(0xbdb6a8); x.lineWidth = 1.0 * k; x.strokeRect(0.5 * k, 0.5 * k, cw - k, ch - k);
    x.fillStyle = hx(PAL.orange); x.fillRect(X(80) - 0.35 * k, Z(LAY.arena.z + 15), 0.7 * k, ch); x.fillRect(X(80) - 0.35 * k, 0, 0.7 * k, Z(LAY.arena.z - 15));
    x.strokeStyle = hx(PAL.orange); x.lineWidth = 0.6 * k; x.beginPath(); x.arc(X(LAY.arena.x), Z(LAY.arena.z), 15 * k, 0, 6.3); x.stroke();
    x.lineWidth = 0.18 * k; x.beginPath(); x.arc(X(LAY.arena.x), Z(LAY.arena.z), 16.3 * k, 0, 6.3); x.stroke(); x.beginPath(); x.arc(X(LAY.arena.x), Z(LAY.arena.z), 6 * k, 0, 6.3); x.stroke();
    x.fillStyle = hx(PAL.orange, 0.9); x.font = `italic 900 ${2.6 * k}px "Arial Black","Helvetica Neue",Arial,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('STORM', X(LAY.arena.x), Z(LAY.arena.z - 1.6)); x.fillText('BASE', X(LAY.arena.x), Z(LAY.arena.z + 1.6));
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), toon({ map: tex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); pm.rotation.x = -Math.PI / 2; pm.position.set((p.x0 + p.x1) / 2, Y + 0.03, (p.z0 + p.z1) / 2); pm.receiveShadow = true; pm.name = 'plaza'; out.meshes.push(pm); }
  // the big film reel in the forecourt, turning slowly
  { const r = new Geo(), o = PAL.orange;
    r.add(new THREE.TorusGeometry(2.7, 0.3, 8, 28), M(0, 0, 0.42), o); r.add(new THREE.TorusGeometry(2.7, 0.3, 8, 28), M(0, 0, -0.42), o);
    r.add(cyl(2.5, 2.5, 0.5, 28, true), M(0, 0, 0, Math.PI / 2, 0, 0), 0x343a4a);
    r.add(cyl(0.62, 0.62, 2.1, 12), M(0, 0, 0, Math.PI / 2, 0, 0), PAL.metal);
    for (let k = 0; k < 5; k++) for (const z of [-0.42, 0.42]) r.add(box(0.5, 2.3, 0.14), M(0, 0, z, 0, 0, k * 1.2566).multiply(M(0, 1.5, 0)), o);
    const RK = 1.8, reel = new THREE.Mesh(r.build(), MAT.vcDouble); reel.scale.setScalar(RK); reel.position.set(58, Y + 3.75 * RK, -101); reel.rotation.y = 0.5; reel.castShadow = true; out.meshes.push(reel); out.spin.push({ obj: reel, axis: 'z', speed: 0.22 });
    const b = new Geo(); b.add(cyl(2.3 * RK, 2.6 * RK, 0.7 * RK, 14), M(58, Y + 0.35 * RK, -101), PAL.stone); for (const s of [-1, 1]) b.add(box(0.3 * RK, 3.4 * RK, 0.3 * RK), M(58 + s * Math.sin(0.5) * 0.95 * RK, Y + 2.2 * RK, -101 + s * Math.cos(0.5) * 0.95 * RK), PAL.stDark);
    const base = new THREE.Mesh(b.build(), MAT.vc); base.castShadow = true; base.receiveShadow = true; out.meshes.push(base);
    // only the plinth and the two supports are solid: the wheel turns slowly and can be flown through between its spokes
    col.addCircle(58, -101, 2.6 * RK, Y + 0.7 * RK, false); for (const s of [-1, 1]) col.addCircle(58 + s * Math.sin(0.5) * 0.95 * RK, -101 + s * Math.cos(0.5) * 0.95 * RK, 0.4, Y + 3.9 * RK, true); }
  return out;
}
