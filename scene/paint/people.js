// People, painted the same way as everything else: no outlines, only shapes of colour and value. Faces are an oval of
// skin tone with two soft dots; hair, top, trousers and shoes are single flat colours that the brush pass breaks up.
// A figure stands on its local origin and faces local +Z. 1 unit = 1 m.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dyn } from '../eng/mat.js';

const SKIN = ['#E8B796', '#DDA683', '#F0C4A4', '#C98F6B', '#E2AE8C'], HAIR = ['#1F1A18', '#2B211C', '#3A2A20', '#15181C', '#5A4634'];
const TOPS = ['#E9E4D8', '#2E3A4E', '#D94E1F', '#7FA6B8', '#E8C46A', '#3F5E4A', '#B8452F', '#8C7BB8', '#F2F0EA', '#44464D', '#C9D6C0', '#E6A48E'];
const LEGS = ['#2B3038', '#3D4A63', '#6D7480', '#22262B', '#8A7A62', '#4C5A52'], SHOES = ['#F1EFEA', '#26282C', '#D8D2C4', '#B8452F'];
const col = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const prep = (g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; };
const ball = (r, hex, p, s = [1, 1, 1], ws = 10, hs = 7) => { const g = new THREE.SphereGeometry(r, ws, hs); g.scale(s[0], s[1], s[2]); g.translate(p[0], p[1], p[2]); return col(prep(g), hex); };
/** capsule from a (top) hanging down by length l along -Y, radius r0 at the top, r1 at the bottom */
const limb = (l, r0, r1, hex) => { const g = new THREE.CylinderGeometry(r0, r1, l, 7, 1); g.translate(0, -l / 2, 0); const parts = [prep(g), prep(new THREE.SphereGeometry(r0, 7, 5)), prep(new THREE.SphereGeometry(r1, 7, 5).translate(0, -l, 0))]; return col(mergeGeometries(parts), hex); };
const merge = (list) => { const g = mergeGeometries(list.filter(Boolean)); g.computeVertexNormals(); return g; };

/** The look of one person, from a seed. */
export function lookOf(seed) {
  const r = (k) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }, pick = (a, k) => a[Math.floor(r(k) * a.length) % a.length];
  return { skin: pick(SKIN, 1), hair: pick(HAIR, 2), top: pick(TOPS, 3), leg: pick(LEGS, 4), shoe: pick(SHOES, 5), h: 0.94 + r(6) * 0.12, hairStyle: Math.floor(r(7) * 4), sleeve: r(8) > 0.45, build: 0.94 + r(9) * 0.14 };
}
// ---- body parts in their own joint frames
function partsOf(L) {
  const b = L.build, P = {};
  const torso = new THREE.CylinderGeometry(0.168 * b, 0.142 * b, 0.47, 9, 1); torso.scale(1, 1, 0.64); torso.translate(0, 1.155, 0);
  const body = [col(prep(torso), L.top), ball(0.172 * b, L.top, [0, 1.385, 0], [1, 0.32, 0.64]), ball(0.15 * b, L.leg, [0, 0.9, 0], [1.05, 0.72, 0.72]),
    col(prep(new THREE.CylinderGeometry(0.043, 0.048, 0.1, 7).translate(0, 1.44, 0)), L.skin), ball(0.105, L.skin, [0, 1.565, 0.004], [0.9, 1.08, 0.96], 12, 9),
    ball(0.112, L.hair, [0, 1.6, -0.028], [0.96, 0.98, 1.0], 12, 8),                                                    // hair: a cap sitting up and back, the face stays clear
    ball(0.0085, '#4A342B', [0.036, 1.57, 0.099], [1, 1.2, 0.5], 6, 4), ball(0.0085, '#4A342B', [-0.036, 1.57, 0.099], [1, 1.2, 0.5], 6, 4),   // eyes: two soft dots, nothing else
    ball(0.02, L.skin, [0.094, 1.56, 0], [0.5, 1, 0.8], 6, 4), ball(0.02, L.skin, [-0.094, 1.56, 0], [0.5, 1, 0.8], 6, 4)];
  if (L.hairStyle === 1) body.push(ball(0.05, L.hair, [0, 1.69, -0.07]));                                              // bun
  if (L.hairStyle === 2) body.push(ball(0.1, L.hair, [0, 1.46, -0.075], [0.95, 1.6, 0.55]));                           // long, down the back
  if (L.hairStyle === 3) body.push(ball(0.108, L.hair, [0, 1.62, 0.02], [0.98, 0.5, 0.95]));                           // fringe
  P.body = merge(body);
  P.thigh = limb(0.4, 0.078 * b, 0.062 * b, L.leg);
  P.shin = merge([limb(0.4, 0.06 * b, 0.048 * b, L.leg), ball(0.06, L.shoe, [0, -0.44, 0.045], [0.85, 0.62, 1.9], 8, 5)]);
  P.upper = limb(0.27, 0.05 * b, 0.043 * b, L.top);
  P.fore = merge([limb(0.25, 0.042 * b, 0.036 * b, L.sleeve ? L.top : L.skin), ball(0.043, L.skin, [0, -0.29, 0.005], [0.85, 1.1, 0.95], 7, 5)]);
  return P;
}
const HIP = [0.085, 0.88, 0], SHO = [0.205, 1.35, 0];
const POSES = {
  stand: { hip: [0.03, -0.02], knee: [0, 0.02], sho: [0.06, -0.04], elb: [-0.18, -0.1], dy: 0 },
  talk: { hip: [0.04, -0.03], knee: [0, 0.03], sho: [-0.5, 0.05], elb: [-1.25, -0.15], dy: 0 },
  hold: { hip: [0.02, -0.02], knee: [0, 0], sho: [-0.75, -0.75], elb: [-1.2, -1.2], dy: 0 },                    // holding a camera / a cup at chest height
  sit: { hip: [-1.5, -1.5], knee: [1.5, 1.5], sho: [-0.35, -0.3], elb: [-0.9, -1.0], dy: -0.325, splay: 0.07 },      // on a task chair, hands to the keyboard
  lounge: { hip: [-1.42, -1.5], knee: [1.25, 1.55], sho: [-0.15, -0.5], elb: [-0.5, -1.4], dy: -0.305, lean: -0.16, splay: 0.1 },   // on a sofa
};
let _mat = null;
/** One shared material: vertex colours, matte, lit by the sun (with its shadow) + an ambient set per figure. */
function figMat(amb) {
  const m = dyn({ vertexColors: true, roughness: 1, metalness: 0 }, { key: 'fig', onCompile(sh) {      // form shadow: light from above and one side, a cooler underside, so a figure is two or three values and never flat
    sh.fragmentShader = sh.fragmentShader.replace('irradiance += dynAmb * PI;', 'vec3 nW = inverseTransformDirection( normal, viewMatrix ); irradiance += dynAmb * PI * mix( vec3( 0.50, 0.56, 0.74 ), vec3( 1.16, 1.10, 1.0 ), smoothstep( -0.25, 0.75, dot( nW, vec3( 0.31, 0.86, 0.40 ) ) ) );'); } });
  m.userData.amb.value.copy(amb); return m;
}
const put = (g, m, p, rx = 0, rz = 0) => { const q = g.clone(); if (rx || rz) q.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz))); q.translate(p[0], p[1], p[2]); m.push(q); };
/** A figure frozen in a pose: one merged mesh (one draw call). */
export function staticFigure(seed, pose = 'stand', amb = new THREE.Color(0.3, 0.3, 0.3)) {
  const L = lookOf(seed), P = partsOf(L), Q = POSES[pose], out = [], lean = Q.lean || 0, sp = Q.splay || 0;
  const body = P.body.clone(); if (lean) { body.translate(0, -0.9, 0); body.rotateX(lean); body.translate(0, 0.9, 0); } out.push(body);
  for (const s of [0, 1]) { const sg = s ? -1 : 1, hx = Q.hip[s], kx = Q.knee[s], hp = [sg * HIP[0], HIP[1], HIP[2]];
    put(P.thigh, out, hp, hx, sg * sp);
    const knee = new THREE.Vector3(0, -0.4, 0).applyEuler(new THREE.Euler(hx, 0, sg * sp)).add(new THREE.Vector3(...hp)); put(P.shin, out, knee.toArray(), hx + kx, 0);
    const sp0 = new THREE.Vector3(sg * SHO[0], SHO[1] - 0.9, 0).applyEuler(new THREE.Euler(lean, 0, 0)).add(new THREE.Vector3(0, 0.9, 0)), sx = Q.sho[s] + lean;
    put(P.upper, out, sp0.toArray(), sx, sg * 0.1);
    const elb = new THREE.Vector3(0, -0.27, 0).applyEuler(new THREE.Euler(sx, 0, sg * 0.1)).add(sp0); put(P.fore, out, elb.toArray(), sx + Q.elb[s], -sg * 0.12); }
  const g = merge(out); g.translate(0, Q.dy, 0); g.scale(L.h, L.h, L.h); for (const k in P) P[k].dispose();
  const m = new THREE.Mesh(g, figMat(amb)); m.castShadow = true; m.receiveShadow = true; m.userData.collide = false; m.userData.gi = false; m.userData.look = L; m.userData.eye = (1.565 + Q.dy) * L.h;
  return m;
}
/** A figure with joints (walkers and the player's own body). update(t, speed) swings the limbs. */
export function rigFigure(seed, amb = new THREE.Color(0.3, 0.3, 0.3)) {
  const L = lookOf(seed), P = partsOf(L), mat = figMat(amb), root = new THREE.Group(), fig = new THREE.Group(); root.add(fig); fig.scale.setScalar(L.h);
  const mk = (g) => { const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.userData.collide = false; m.userData.gi = false; return m; };
  const body = mk(P.body); fig.add(body); const J = { thigh: [], shin: [], upper: [], fore: [] };
  for (const s of [0, 1]) { const sg = s ? -1 : 1;
    const th = mk(P.thigh); th.position.set(sg * HIP[0], HIP[1], HIP[2]); fig.add(th); const sh = mk(P.shin); sh.position.set(0, -0.4, 0); th.add(sh);
    const up = mk(P.upper); up.position.set(sg * SHO[0], SHO[1], 0); up.rotation.z = sg * 0.1; fig.add(up); const fo = mk(P.fore); fo.position.set(0, -0.27, 0); up.add(fo);
    J.thigh.push(th); J.shin.push(sh); J.upper.push(up); J.fore.push(fo); }
  root.userData = { look: L, mat, phase: seed * 1.7 };
  /** ph = walk phase (radians), k = 0 (standing) .. 1 (full stride) */
  root.userData.pose = (ph, k) => { for (const s of [0, 1]) { const a = Math.sin(ph + (s ? Math.PI : 0));
      J.thigh[s].rotation.x = -a * 0.52 * k; J.shin[s].rotation.x = Math.max(0, Math.sin(ph + (s ? Math.PI : 0) - 1.1)) * 0.95 * k + 0.03;
      J.upper[s].rotation.x = a * 0.42 * k + 0.04; J.fore[s].rotation.x = -0.22 - Math.max(0, a) * 0.35 * k; }
    fig.position.y = Math.abs(Math.cos(ph)) * 0.028 * k - 0.014 * k; body.rotation.y = Math.sin(ph) * 0.07 * k; body.rotation.z = Math.sin(ph) * 0.018 * k; };
  root.userData.pose(0, 0); root.userData.eye = 1.565 * L.h;
  return root;
}
/** A walker following a closed list of points [x, y, z] (local to its parent) at `speed` m/s, pausing at corners. */
export class Walker {
  constructor(fig, pts, { speed = 1.15, pause = 1.2, loop = true, offset = 0 } = {}) {
    this.fig = fig; this.pts = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])); this.stop = pts.map((p) => p[3] !== 0); this.speed = speed; this.pause = pause; this.loop = loop; this.i = 0; this.t = 0; this.wait = 0; this.ph = offset * 3; this.k = 0; this.dirn = 1; this.hold = false;
    fig.position.copy(this.pts[0]); const d = this.pts[1].clone().sub(this.pts[0]); fig.rotation.y = Math.atan2(d.x, d.z);
    for (let s = offset * 97; s > 0; s -= 0.25) this.update(0.25);
  }
  update(dt) {
    const n = this.pts.length; let moving = false;
    if (this.hold) { /* somebody is talking to them */ } else if (this.wait > 0) this.wait -= dt; else {
      let j = this.i + this.dirn; if (this.loop) j = (j + n) % n; else if (j < 0 || j >= n) { this.dirn = -this.dirn; j = this.i + this.dirn; }
      const a = this.pts[this.i], b = this.pts[j], len = a.distanceTo(b); this.t += (this.speed * dt) / Math.max(len, 1e-3); moving = true;
      if (this.t >= 1) { this.t = 0; this.i = j; this.fig.position.copy(b); if (this.stop[j]) this.wait = this.pause * (0.4 + ((this.i * 37) % 10) / 8); }
      else { this.fig.position.lerpVectors(a, b, this.t); const want = Math.atan2(b.x - a.x, b.z - a.z); let d = want - this.fig.rotation.y; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; this.fig.rotation.y += d * Math.min(1, dt * 7); }
    }
    this.k += ((moving ? 1 : 0) - this.k) * Math.min(1, dt * 6); if (moving) this.ph += dt * this.speed * 3.9; this.fig.userData.pose(this.ph, this.k);
  }
}
