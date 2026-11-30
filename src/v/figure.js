// Toon people and machines built from rigid parts: the pilot, the ride-on drone, the 李四维 crew,
// their camera drones, and Tim on his camera platform.
// Figures face local +Z. An arm or leg hangs along -Y; rotation.x = -PI/2 points it forward.
import * as THREE from 'three';
import { PAL } from './config.js';
import { part, MAT, toon } from './toon.js';
import { Geo, M, box, cyl, sph } from './util.js';
import { makeHeli } from './heli.js';

const HIP = 0.66;   // v6: cartoon proportions — shorter, sturdier legs under the bigger heads
const cache = {};
const once = (key, make) => cache[key] || (cache[key] = make());

function headGeo(hair, extra) {
  const g = new Geo();
  g.add(sph(0.265, 14, 10), M(0, 0.27, 0), PAL.skin);
  g.add(new THREE.SphereGeometry(0.285, 14, 8, 0, Math.PI * 2, 0, 1.72), M(0, 0.275, -0.012, -0.36, 0, 0), hair);
  for (const s of [-1, 1]) g.add(sph(0.032, 6, 5), M(s * 0.095, 0.25, 0.243, 0, 0, 0, 1, 1.25, 0.5), 0x3a2228);
  extra && extra(g);
  return g.build();
}
function limbGeo(len, r0, r1, c, endGeo, endM, endC) { const g = new Geo(); g.add(cyl(r0, r1, len, 8), M(0, -len / 2, 0), c); if (endGeo) g.add(endGeo, endM, endC); return g.build(); }
function blob(r = 0.48) { const m = new THREE.Mesh(once('blob', () => new THREE.CircleGeometry(1, 16)), once('blobM', () => new THREE.MeshBasicMaterial({ color: 0x1c2a3a, transparent: true, opacity: 0.3, depthWrite: false }))); m.rotation.x = -Math.PI / 2; m.position.y = 0.05; m.scale.setScalar(r); m.renderOrder = 2; return m; }
function skeleton() { const root = new THREE.Group(), body = new THREE.Group(); body.position.y = HIP; root.add(body); const shadow = blob(); root.add(shadow); return { root, body, shadow }; }
const pivot = (parent, x, y, z, mesh) => { const g = new THREE.Group(); g.position.set(x, y, z); if (mesh) g.add(mesh); parent.add(g); return g; };
// a spinning rotor: two blades and a faint disc
function rotor(r) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(once('blade', () => { const b = new Geo(); b.add(box(2, 0.02, 0.14), null, 0x2c2f3a); b.add(cyl(0.09, 0.09, 0.07, 8), null, 0x2c2f3a); return b.build(); }), MAT.vc));
  const d = new THREE.Mesh(once('disc', () => new THREE.CircleGeometry(1, 20)), once('discM', () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }))); d.rotation.x = -Math.PI / 2; d.renderOrder = 3; g.add(d);
  g.scale.set(r, 1, r); return g;
}


// ---- v6 cartoon heads (user: 我要的是卡通形象，不是真人形象贴上去). Big round toon heads that keep each person's tells:
//      Tim — black hair swept to one side, thick black rectangular glasses, a wide smile; 李四维 — a round, full face, a near-shaved
//      head with a high hairline, small smiling eyes. The head pivot sits on the neck; features sit on the skull's surface.
const INK = 0x231a1b;
// one smooth skull: an ellipsoid whose lower half swells by `jaw` (a round, full face) — no unioned lumps, no seams
function shapedSkull(rx, ry, rz, jaw = 0) {
  const g = new THREE.SphereGeometry(1, 40, 28), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = jaw * Math.max(0, -y) ** 1.35; p.setXYZ(i, x * rx * (1 + k), y * ry, z * rz * (1 + 0.6 * k)); }
  g.computeVertexNormals(); return g;
}
// hair grown from the same surface: the skull scaled by `s`, only the triangles above the hairline plane n·p > d
function capFrom(skull, s, n, d) {
  const g = skull.clone().toNonIndexed(); g.scale(s, s, s); const p = g.attributes.position, keep = [];
  for (let i = 0; i < p.count; i += 3) { const c = [0, 1, 2].map((a) => (p.getComponent(i, a) + p.getComponent(i + 1, a) + p.getComponent(i + 2, a)) / 3); if (n[0] * c[0] + n[1] * c[1] + n[2] * c[2] > d) keep.push(i); }
  const pos = new Float32Array(keep.length * 9); keep.forEach((i, j) => { for (let v = 0; v < 3; v++) for (let a = 0; a < 3; a++) pos[j * 9 + v * 3 + a] = p.getComponent(i + v, a); });
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.computeVertexNormals(); return out;
}
function toonHead(o) {
  const { rx, ry, rz, cy, skin, skinDark, hair } = o, g = new Geo();
  const jaw = o.jaw || 0, jk = (dy) => jaw * Math.max(0, -dy / ry) ** 1.35;
  const onS = (x, dy, lift = 0) => rz * (1 + 0.6 * jk(dy)) * Math.sqrt(Math.max(0.02, 1 - (x / (rx * (1 + jk(dy)))) ** 2 - (dy / ry) ** 2)) + lift;   // z of the face surface
  const skull = shapedSkull(rx, ry, rz, jaw); o._skull = skull; g.add(skull, M(0, cy, 0), skin);
  for (const s of [-1, 1]) g.add(sph(1, 10, 8), M(s * rx * 0.98, cy - 0.01, -0.005, 0, 0, 0, 0.03, 0.044, 0.02), skin);                    // ears
  g.add(sph(1, 12, 8), M(0, cy - 0.03, onS(0, -0.03, -0.012), 0, 0, 0, 0.019, 0.016, 0.014), skinDark);                                   // nose
  for (const s of [-1, 1]) { const ex = s * rx * 0.36, ey = cy + 0.012;
    if (o.squint) g.add(sph(1, 12, 8), M(ex, ey, onS(ex, 0.012, -0.003), 0, 0, s * 0.1, 0.026, 0.0105, 0.009), INK);
    else { g.add(sph(1, 12, 10), M(ex, ey, onS(ex, 0.012, -0.004), 0, 0, 0, 0.02, 0.029, 0.011), INK); g.add(sph(1, 8, 6), M(ex + 0.006, ey + 0.011, onS(ex, 0.02, 0.004), 0, 0, 0, 0.0065, 0.0065, 0.004), 0xffffff); }
    g.add(box(0.05, 0.011, 0.012), M(ex, ey + (o.squint ? 0.042 : 0.052), onS(ex, 0.05, -0.002), 0, 0, -s * (o.browTilt ?? 0.14)), 0x241b1c); }   // brows
  const my = cy - ry * 0.37, mz = onS(0, -ry * 0.37, -0.006);
  g.add(new THREE.TorusGeometry(o.smile || 0.03, 0.0062, 6, 18, Math.PI), M(0, my, mz, 0, 0, Math.PI), 0x6b2b27);                          // the smile
  if (o.teeth) g.add(new THREE.CircleGeometry((o.smile || 0.03) * 0.92, 18, Math.PI, Math.PI), M(0, my - 0.001, mz + 0.002), 0xfaf7f2);
  if (o.blush) for (const s of [-1, 1]) g.add(new THREE.CircleGeometry(0.022, 14), M(s * rx * 0.58, cy - 0.035, onS(rx * 0.58, -0.035, 0.003), 0, s * 0.55, 0), 0xe9a29a);
  hair && hair(g, { rx, ry, rz, cy, onS, skull });
  return g.build();
}
function glasses(g, { rx, rz, cy, onS }) {   // thick black rectangular frames, a bridge, temples to the ears
  const F = 0x111214, w = 0.082, h = 0.062, t = 0.013;
  for (const s of [-1, 1]) { const x = s * rx * 0.36, z = onS(x, 0.012, 0.022);
    g.add(box(w, t, t), M(x, cy + 0.012 + h / 2, z), F); g.add(box(w, t, t), M(x, cy + 0.012 - h / 2, z), F);
    g.add(box(t, h, t), M(x - w / 2, cy + 0.012, z), F); g.add(box(t, h, t), M(x + w / 2, cy + 0.012, z), F);
    g.add(box(t * 0.8, t * 0.8, rz * 0.95), M(s * rx * 0.97, cy + 0.03, z * 0.45 - 0.01, 0.06, 0, 0), F); }
  g.add(box(0.034, 0.01, 0.01), M(0, cy + 0.022, onS(0, 0.02, 0.022)), F);
}
const CARTOON = {
  tim: { rx: 0.158, ry: 0.182, rz: 0.152, cy: 0.19, skin: 0xe8b79c, skinDark: 0xd9a083, smile: 0.034, teeth: true, browTilt: 0.06,
    hair: (g, h) => { const C = 0x15151a;
      g.add(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, 1.42), M(0, h.cy + 0.012, -0.012, -0.32, 0, 0, h.rx * 1.08, h.ry * 1.05, h.rz * 1.1), C);
      g.add(sph(1, 16, 10), M(0.0, h.cy + 0.15, -0.01, 0, 0, 0, 0.15, 0.075, 0.145), C);                                                    // volume on top
      g.add(sph(1, 16, 10), M(-0.035, h.cy + 0.112, h.rz * 0.72, 0.42, 0, -0.32, 0.135, 0.042, 0.07), C);                                  // the fringe, swept to his right
      for (const s of [-1, 1]) g.add(box(0.03, 0.07, 0.05), M(s * h.rx * 0.93, h.cy + 0.03, 0.03), C);                                       // sideburns
      glasses(g, h); } },
  lee: { rx: 0.162, ry: 0.186, rz: 0.158, cy: 0.19, jaw: 0.24, skin: 0xedbfa6, skinDark: 0xdca48b, squint: true, smile: 0.026, blush: true, browTilt: 0.04,
    hair: (g, h) => { g.add(capFrom(h.skull, 1.026, [0, 0.8, -0.6], 0.034), M(0, h.cy, 0), 0x2b2626); } },   // near-shaved: a thin cap from the same skull, high hairline at the front, low at the back
  hero: { rx: 0.152, ry: 0.176, rz: 0.148, cy: 0.186, skin: 0xe8b79c, skinDark: 0xd9a083, smile: 0.026, browTilt: 0.1,
    hair: (g, h) => { const C = 0x2a2220;
      g.add(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, 1.45), M(0, h.cy + 0.01, -0.012, -0.3, 0, 0, h.rx * 1.07, h.ry * 1.05, h.rz * 1.08), C);
      g.add(sph(1, 14, 10), M(0.03, h.cy + 0.12, h.rz * 0.66, 0.5, 0, 0.3, 0.12, 0.045, 0.07), C);
      g.add(box(0.27, 0.07, 0.09), M(0, h.cy + 0.1, h.rz * 0.9, -0.35, 0, 0), 0x1f2228); g.add(box(0.23, 0.045, 0.02), M(0, h.cy + 0.102, h.rz * 0.9 + 0.047, -0.35, 0, 0), 0x3a8fb5);   // FPV goggles pushed up
      g.add(box(0.36, 0.03, 0.04), M(0, h.cy + 0.09, 0.0), 0x1f2228);
      for (const s of [-1, 1]) g.add(cyl(0.06, 0.06, 0.05, 14), M(s * (h.rx + 0.02), h.cy - 0.005, 0, 0, 0, Math.PI / 2), 0x1f2228);           // headphones
      g.add(new THREE.TorusGeometry(h.rx + 0.03, 0.016, 6, 20, Math.PI), M(0, h.cy, 0, 0, Math.PI / 2, 0), 0x1f2228); } },
};
const cartoonHead = (key) => part(once('cHead6_' + key, () => toonHead(CARTOON[key])));

// ---- v5 people: real proportions (about 7.4 heads), each head an ellipsoid wearing the person's own face, cut out of the
// official tours (assets/faces/*.png: tools in the video project). Front of the head = the photo, mapped straight on;
// the back = a strip of hair / scalp colour on the left of the same atlas. Seen from the side the texture fades to skin.
const FACE_MATS = {};
function faceMat(name) {
  if (FACE_MATS[name]) return FACE_MATS[name];
  const t = new THREE.TextureLoader().load(new URL(`../assets/faces/${name}.png`, import.meta.url).href);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (FACE_MATS[name] = toon({ map: t }));
}
function photoHeadGeo(rx, ry, rz) {
  const src = new THREE.SphereGeometry(1, 34, 24).toNonIndexed(), P = src.attributes.position, n = P.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), v = new THREE.Vector3();
  const shape = (x, y, z) => { const jaw = y < 0 ? 1 - 0.2 * Math.pow(-y, 1.7) : 1;                         // narrower jaw, flatter face
    return [x * rx * jaw, y * ry, z * rz * (z > 0 ? 0.93 : 1) * (y < 0 ? 1 - 0.08 * -y : 1)]; };
  for (let i = 0; i < n; i += 3) {
    const cz = (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3, front = cz > -0.28;          // a triangle is all front or all back: no smeared seam
    for (let k = 0; k < 3; k++) { const x = P.getX(i + k), y = P.getY(i + k), z = P.getZ(i + k), q = shape(x, y, z);
      pos.set(q, (i + k) * 3); v.set(q[0] / (rx * rx), q[1] / (ry * ry), q[2] / (rz * rz)).normalize(); nor.set([v.x, v.y, v.z], (i + k) * 3);
      const row = (85 + ((1 - y) / 2) * 343) / 512; uv.set([front ? 0.5 + x * 0.25 : 0.06 + x * 0.05, 1 - row], (i + k) * 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('onormal', new THREE.BufferAttribute(nor.slice(), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
function photoHead(name, rx = 0.088, ry = 0.118, rz = 0.102) {
  const geo = once('ph_' + name, () => photoHeadGeo(rx, ry, rz)), m = new THREE.Mesh(geo, faceMat(name)); m.castShadow = true;
  const o = new THREE.Mesh(geo, MAT.outlineThin); o.userData.outline = true; o.matrixAutoUpdate = false; m.add(o); return m;
}
// torso: a tapered body with shoulders, flatter front to back; `top` = shirt colour, `low` = trousers below the belt
function torsoGeo(g, { w = 1.15, d = 0.64, r0 = 0.205, r1 = 0.17, top, low, neck = PAL.skin }) {
  g.add(cyl(r0, r1, 0.5, 20), M(0, 0.31, 0, 0, 0, 0, w, 1, d), top);
  g.add(new THREE.SphereGeometry(r0, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(0, 0.555, 0, 0, 0, 0, w, 0.34, d), top);       // shoulders
  g.add(cyl(r1 * 1.02, r1 * 1.06, 0.16, 14), M(0, 0.0, 0, 0, 0, 0, w * 0.98, 1, d * 1.08), low);          // hips / belt line
  g.add(cyl(0.052, 0.058, 0.12, 10), M(0, 0.63, 0.005), neck);
}
// arm hanging from the shoulder pivot: short sleeve, bare forearm, hand
function armGeo(sleeve, skin = PAL.skin, long = false, stripes = 0) { const g = new Geo();
  g.add(cyl(0.063, 0.057, long ? 0.5 : 0.22, 12), M(0, long ? -0.25 : -0.11, 0), sleeve); g.add(sph(0.064, 12, 8), M(0, 0, 0), sleeve);
  if (!long) { g.add(cyl(0.05, 0.041, 0.36, 12), M(0, -0.38, 0), skin); g.add(sph(0.05, 10, 6), M(0, -0.22, 0), skin); }
  g.add(sph(1, 12, 10), M(0, -0.61, 0.006, 0, 0, 0, 0.058, 0.066, 0.05), skin); g.add(sph(1, 8, 6), M(0.045, -0.585, 0.022, 0, 0, 0, 0.024, 0.032, 0.022), skin);   // v6: a cartoon mitten and thumb
  for (let k = 0; k < stripes; k++) g.add(box(0.012, 0.215, 0.012), M(0.058, -0.11, -0.026 + k * 0.026), 0xf4f4f2);      // the three stripes
  return g.build(); }
function legGeo(trousers, shoe, sole = 0xf2f2f0) { const g = new Geo();
  g.add(cyl(0.104, 0.086, 0.56, 12), M(0, -0.28, 0), trousers); g.add(sph(1, 12, 8), M(0, -0.6, 0.045, 0, 0, 0, 0.075, 0.055, 0.15), shoe); g.add(box(0.13, 0.03, 0.29), M(0, -0.645, 0.05), sole); return g.build(); }

// ---- the pilot (v5: real proportions — dark hoodie with an orange hood lining, FPV goggles and headphones, a backpack,
//      the scarf that streams behind stays because it reads the speed) ----
export function makeHero() {
  const r = skeleton(); r.shadow.visible = false; const HOOD = 0x2b3340, PANTS = 0x23272f;
  const torso = part(once('hTorso5', () => { const g = new Geo();
    torsoGeo(g, { w: 1.16, d: 0.68, r0: 0.21, r1: 0.18, top: HOOD, low: PANTS });
    g.add(new THREE.TorusGeometry(0.14, 0.045, 8, 18), M(0, 0.6, -0.03, Math.PI / 2 - 0.25, 0, 0, 1.05, 1, 1), PAL.orange);      // hood rolled at the neck
    g.add(box(0.3, 0.36, 0.14), M(0, 0.33, -0.21), PAL.pack); g.add(box(0.22, 0.04, 0.02), M(0, 0.44, -0.285), 0xf4f4f2);
    g.add(box(0.2, 0.09, 0.02), M(0, 0.2, 0.15), 0x1c2029);                                                                         // hoodie pocket
    return g.build(); }));
  r.body.add(torso); r.torso = torso;
  r.head = pivot(r.body, 0, 0.66, 0, cartoonHead('hero'));                                                // v6: cartoon pilot
  const arm = () => once('hArm5', () => armGeo(HOOD, PAL.skin, true));
  r.armL = pivot(r.body, 0.245, 0.52, 0, part(arm())); r.armR = pivot(r.body, -0.245, 0.52, 0, part(arm()));
  const thigh = () => once('hThigh6', () => limbGeo(0.31, 0.104, 0.09, PANTS));
  const shin = () => once('hShin6', () => limbGeo(0.27, 0.086, 0.074, PANTS, box(0.125, 0.09, 0.28), M(0, -0.3, 0.05), (p) => (p.y < -0.03 ? 0xf2f2f0 : 0x2a2b30)));
  r.legL = pivot(r.body, 0.1, 0, 0, part(thigh())); r.legR = pivot(r.body, -0.1, 0, 0, part(thigh()));
  r.shinL = pivot(r.legL, 0, -0.31, 0, part(shin())); r.shinR = pivot(r.legR, 0, -0.31, 0, part(shin()));
  const strip = () => once('scarf5', () => { const g = new Geo(); g.add(box(0.1, 0.016, 0.26), M(0, 0, -0.13), PAL.orange); return g.build(); });
  r.scarf = []; let parent = pivot(r.body, 0.06, 0.6, -0.12);
  for (let i = 0; i < 3; i++) { const seg = pivot(parent, 0, 0, i ? -0.26 : 0, part(strip(), { thin: true })); r.scarf.push(seg); parent = seg; }
  return r;
}
export function makeRide() {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const body = part(once('ride', () => { const g = new Geo(), W = PAL.drone, D = PAL.droneDark, A = PAL.droneAccent;
    g.add(box(0.86, 0.26, 1.25), M(0, 0, 0), (p) => (p.y < -0.05 ? D : W));
    g.add(box(0.6, 0.2, 0.5), M(0, -0.01, 0.8), (p) => (p.y < -0.03 ? D : W)); g.add(box(0.4, 0.14, 0.2), M(0, -0.02, 1.1), D);
    g.add(box(0.5, 0.1, 0.62), M(0, 0.17, -0.08), 0x2c2f3a);                                                    // seat
    g.add(box(0.7, 0.16, 0.34), M(0, 0.18, -0.5), D); g.add(box(0.72, 0.04, 0.36), M(0, 0.27, -0.5), A);        // battery
    g.add(box(0.05, 0.3, 0.05), M(0, 0.25, 0.52), D); g.add(box(0.62, 0.05, 0.05), M(0, 0.4, 0.52), D);          // handlebar
    for (const s of [-1, 1]) { g.add(box(0.88, 0.05, 0.05), M(0, 0.02, s * 0.45), A);
      for (const f of [-1, 1]) { g.add(box(0.13, 0.09, 1.05), M(s * 0.82, 0.03, f * 0.78, 0, s * f * 0.82, 0), W); g.add(cyl(0.13, 0.15, 0.22, 10), M(s * 1.2, 0.05, f * 1.13), D); g.add(cyl(0.05, 0.05, 0.1, 6), M(s * 1.2, 0.2, f * 1.13), W); }
      g.add(box(0.06, 0.3, 0.06), M(s * 0.36, -0.26, 0.3), D); g.add(box(0.06, 0.3, 0.06), M(s * 0.36, -0.26, -0.35), D); g.add(box(0.07, 0.06, 1.1), M(s * 0.36, -0.42, 0), D); }  // skids
    g.add(sph(0.17, 10, 8), M(0, -0.23, 0.82), D); g.add(cyl(0.1, 0.11, 0.16, 12), M(0, -0.23, 0.96, Math.PI / 2, 0, 0), 0x596275); g.add(cyl(0.085, 0.085, 0.02, 12), M(0, -0.23, 1.045, Math.PI / 2, 0, 0), 0x9fe3f5);
    return g.build(); }));
  tilt.add(body);
  const rotors = [];
  for (const s of [-1, 1]) for (const f of [-1, 1]) { const ro = rotor(0.62); ro.position.set(s * 1.2, 0.27, f * 1.13); tilt.add(ro); rotors.push(ro); }
  const light = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.03), new THREE.MeshBasicMaterial({ color: 0xffffff })); light.position.set(0, 0.03, 1.21); tilt.add(light);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, -0.23, 1.12); tilt.add(muzzle);
  const seat = new THREE.Object3D(); seat.position.set(0, -0.2, -0.1); tilt.add(seat);
  const shadow = blob(1.5); root.add(shadow);
  return { root, tilt, body, rotors, muzzle, seat, shadow, light };
}

// ---- 李四维 (v5: the real one — shaved head, round face, black three-stripe tee, olive trousers, dark trainers, from the 2023 tour)
//      定焦 (prime) and 长焦 (tele) differ only in the camera they carry.
export function makeLee(type) {
  const tele = type === 'tele', r = skeleton(), TEE = 0x1c1d21, OLIVE = 0x5f6440, SHOE = 0x2a2b30, SKIN = 0xd9a08e;
  const torso = part(once('eTorso5', () => { const g = new Geo();
    torsoGeo(g, { w: 1.24, d: 0.74, r0: 0.215, r1: 0.2, top: TEE, low: OLIVE, neck: SKIN });
    g.add(box(0.07, 0.05, 0.012), M(0.0, 0.47, 0.17), 0xf4f4f2);                                     // trefoil on the chest
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) g.add(box(0.012, 0.012, 0.15), M(s * (0.2 + k * 0.012), 0.6 - k * 0.022, 0.0, 0, 0, s * 0.5), 0xf4f4f2);   // stripes over the shoulders
    return g.build(); }));
  r.body.add(torso); r.torso = torso;
  r.head = pivot(r.body, 0, 0.66, 0.0, cartoonHead('lee'));                                               // v6: cartoon 李四维
  const arm = () => once('eArm5', () => armGeo(TEE, SKIN, false, 3));
  r.armL = pivot(r.body, 0.255, 0.52, 0, part(arm())); r.armR = pivot(r.body, -0.255, 0.52, 0, part(arm()));
  const leg = () => once('eLeg5', () => legGeo(OLIVE, SHOE, 0xe6e6e2));
  r.legL = pivot(r.body, 0.105, 0, 0, part(leg())); r.legR = pivot(r.body, -0.105, 0, 0, part(leg()));
  r.cam = pivot(r.body, 0, 0.36, 0.34, part(once('eCam' + type, () => { const g = new Geo();
    g.add(box(0.3, 0.2, 0.14), M(0, 0, 0), PAL.cam); g.add(box(0.13, 0.07, 0.12), M(0, 0.13, 0), 0x3a3e4a); g.add(box(0.06, 0.045, 0.05), M(-0.1, 0.125, 0.02), PAL.orange);
    if (tele) { g.add(cyl(0.08, 0.095, 0.6, 12), M(0, -0.01, 0.37, Math.PI / 2, 0, 0), PAL.lensWhite); g.add(cyl(0.115, 0.115, 0.15, 12), M(0, -0.01, 0.73, Math.PI / 2, 0, 0), 0x2c2f3a); g.add(cyl(0.095, 0.095, 0.05, 12), M(0, -0.01, 0.29, Math.PI / 2, 0, 0), 0x2c2f3a); }
    else { g.add(cyl(0.095, 0.1, 0.19, 12), M(0, -0.01, 0.16, Math.PI / 2, 0, 0), PAL.lens); g.add(cyl(0.08, 0.08, 0.02, 12), M(0, -0.01, 0.26, Math.PI / 2, 0, 0), 0x86cdf5); }
    return g.build(); }), { thin: true }));
  r.flash = new THREE.Mesh(once('eFlashG5', () => new THREE.BoxGeometry(0.1, 0.06, 0.07)), new THREE.MeshBasicMaterial({ color: PAL.flash })); r.flash.position.set(0.02, 0.19, 0.0); r.cam.add(r.flash);
  r.lens = new THREE.Object3D(); r.lens.position.set(0, 0, tele ? 0.82 : 0.28); r.cam.add(r.lens);
  return r;
}

// ---- 航拍机: a small camera drone ----
export function makeCamDrone() {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const body = part(once('camDrone', () => { const g = new Geo(), D = 0x4a5263, W = 0xdfe4ec;
    g.add(box(0.5, 0.2, 0.72), M(0, 0, 0), (p) => (p.y < -0.02 ? D : W)); g.add(box(0.3, 0.12, 0.2), M(0, 0.0, 0.42), D);
    for (const s of [-1, 1]) for (const f of [-1, 1]) { g.add(box(0.09, 0.06, 0.62), M(s * 0.42, 0.03, f * 0.42, 0, s * f * 0.8, 0), D); g.add(cyl(0.08, 0.09, 0.14, 8), M(s * 0.64, 0.05, f * 0.62), D); }
    g.add(sph(0.14, 10, 8), M(0, -0.18, 0.2), 0x2c2f3a); g.add(cyl(0.08, 0.09, 0.12, 10), M(0, -0.18, 0.32, Math.PI / 2, 0, 0), 0x596275); g.add(cyl(0.065, 0.065, 0.02, 10), M(0, -0.18, 0.385, Math.PI / 2, 0, 0), 0x86cdf5);
    return g.build(); }));
  tilt.add(body);
  const rotors = []; for (const s of [-1, 1]) for (const f of [-1, 1]) { const ro = rotor(0.36); ro.position.set(s * 0.64, 0.14, f * 0.62); tilt.add(ro); rotors.push(ro); }
  const flash = new THREE.Mesh(once('dFlashG', () => new THREE.BoxGeometry(0.2, 0.07, 0.06)), new THREE.MeshBasicMaterial({ color: 0xff5a5a })); flash.position.set(0, 0.03, 0.53); tilt.add(flash);
  const lens = new THREE.Object3D(); lens.position.set(0, -0.18, 0.42); tilt.add(lens);
  const shadow = blob(0.7); root.add(shadow);
  return { root, tilt, body, rotors, flash, lens, shadow, air: true };
}

// ---- Tim (v5: his own face — black-framed glasses, short black hair — black tee, dark jeans, white trainers; the script's
//      "黑T恤 黑框眼镜"), a cinema camera on the shoulder, standing on a six-rotor camera platform ----
export function makeTim() {
  const r = skeleton(); r.shadow.visible = false; const TEE = 0x18191d, JEANS = 0x34415a, SKIN = 0xd4a291;
  const torso = part(once('tTorso5', () => { const g = new Geo(); torsoGeo(g, { w: 1.12, d: 0.62, r0: 0.2, r1: 0.165, top: TEE, low: JEANS, neck: SKIN }); return g.build(); }));
  r.body.add(torso); r.torso = torso;
  const hp = pivot(r.body, 0, 0.66, 0, cartoonHead('tim')); r.head = hp;                                  // v6: cartoon Tim
  const arm = () => once('tArm5', () => armGeo(TEE, SKIN));
  r.armL = pivot(r.body, 0.235, 0.52, 0, part(arm())); r.armR = pivot(r.body, -0.235, 0.52, 0, part(arm()));
  const leg = () => once('tLeg5', () => legGeo(JEANS, 0xf6f6f4, 0xdcdcd8));
  r.legL = pivot(r.body, 0.1, 0, 0, part(leg())); r.legR = pivot(r.body, -0.1, 0, 0, part(leg()));
  // shoulder-mounted cinema camera
  r.cam = pivot(r.body, -0.02, 0.34, 0.3, part(once('tCam', () => { const g = new Geo();
    g.add(box(0.26, 0.26, 0.5), M(0, 0, 0), 0x2c2f3a); g.add(box(0.28, 0.06, 0.3), M(0, 0.16, -0.02), PAL.orange); g.add(cyl(0.1, 0.11, 0.26, 12), M(0, 0, 0.36, Math.PI / 2, 0, 0), 0x3a3e4a);
    g.add(box(0.34, 0.26, 0.05), M(0, 0, 0.52), 0x1d1f26); g.add(box(0.34, 0.03, 0.2), M(0, 0.14, 0.6, 0.35, 0, 0), 0x1d1f26); g.add(cyl(0.085, 0.085, 0.02, 12), M(0, 0, 0.5, Math.PI / 2, 0, 0), 0x86cdf5);
    g.add(box(0.05, 0.12, 0.3), M(0.15, 0.1, -0.05), 0x596275);
    return g.build(); }), { thin: true }));
  r.flash = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.1), new THREE.MeshBasicMaterial({ color: PAL.flash })); r.flash.position.set(0, 0.24, 0.1); r.cam.add(r.flash);
  r.lens = new THREE.Object3D(); r.lens.position.set(0, 0, 0.56); r.cam.add(r.lens);
  // v10 (user: tim的无人机可以直接改为…直升机设计): the six-rotor platform is gone — he films from the starboard sponson of a rescue
  // helicopter (heli.js), strapped to the door frame. ?hex=1 brings the old platform back.
  if (!/[?&]hex=1\b/.test(typeof location === 'undefined' ? '' : location.search)) {
    const h = makeHeli(); r.root.add(h.group); r.heli = h; r.rotors = [h.rotor, h.tail]; r.spot = h.spot;
    r.root.add(part(once('tStrop', () => { const g = new Geo(); g.add(cyl(0.014, 0.014, 0.76, 5), M(-0.2, 1.5, -0.1, 0.1, 0, 0.27), 0xffc61e); g.add(box(0.05, 0.06, 0.04), M(-0.1, 1.14, -0.13), 0x596275); return g.build(); }), { outline: false }));
    r.air = true; return r;
  }
  const deck = part(once('tDeck', () => { const g = new Geo(), D = 0x3c4352, W = 0xeef1f5;
    g.add(cyl(0.95, 1.05, 0.2, 6), M(0, -0.1, 0), 0x23252b); g.add(cyl(0.97, 0.97, 0.05, 6), M(0, 0.01, 0), PAL.orange);
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.52; g.add(box(0.14, 0.09, 1.0), M(Math.sin(a) * 1.4, -0.08, Math.cos(a) * 1.4, 0, a, 0), 0x23252b); g.add(cyl(0.14, 0.16, 0.2, 8), M(Math.sin(a) * 1.9, -0.05, Math.cos(a) * 1.9), PAL.orange); }
    g.add(sph(0.2, 10, 8), M(0, -0.3, 0), 0x2c2f3a);
    return g.build(); }));
  r.root.add(deck); r.rotors = [];
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.52, ro = rotor(0.55); ro.position.set(Math.sin(a) * 1.9, 0.08, Math.cos(a) * 1.9); r.root.add(ro); r.rotors.push(ro); }
  r.air = true;
  return r;
}

// shared walk cycle: phase advances with distance, amt in 0..1 blends from standing
export function walkPose(r, phase, amt, run = 0) {
  const s = Math.sin(phase), A = (0.55 + run * 0.35) * amt;
  r.legL.rotation.x = -s * A; r.legR.rotation.x = s * A;
  if (r.shinL) { r.shinL.rotation.x = Math.max(0, Math.sin(phase - 1.2)) * (0.9 + run * 0.5) * amt; r.shinR.rotation.x = Math.max(0, Math.sin(phase - 1.2 + Math.PI)) * (0.9 + run * 0.5) * amt; }
  r.body.position.y = HIP + Math.abs(Math.cos(phase)) * 0.05 * amt - 0.02 * amt;
  return s;
}
export const HIP_Y = HIP;
