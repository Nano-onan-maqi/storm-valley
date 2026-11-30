// Tim's ride, v10 (user: tim的无人机可以直接改为…直升机设计): a medium twin-engine search-and-rescue helicopter flown as a
// camera ship — orange-red with a white belly, a navy cheat line, white-and-navy diagonal stripes on the tail cone, a black
// anti-glare panel and radome, a yellow tail band; five-blade main rotor with yellow and red tips, four-blade tail rotor;
// sponsons with float packs, wheels, a hoist over the starboard door, a FLIR ball and a searchlight under the nose; every lamp a
// glow with a hot core, a halo and a four-point star. An original design: no real livery, logo or registration.
//
// Rig space (the boss rig's own, see figure.js): Tim stands at the origin facing +Z, on the starboard sponson in front of the
// open door, so the aircraft lies broadside to whoever he is filming: nose to +X, centreline at z = CZ, cabin floor at y = 0.
import * as THREE from 'three';
import { part, MAT, toon } from './toon.js';
import { Geo, M, box, cyl, sph, addOutlineNormals } from './util.js';

export const CZ = -1.0;
const ORANGE = 0xf0481c, WHITE = 0xf4f5f2, NAVY = 0x1b2c58, BLACK = 0x1b1d23, YELLOW = 0xffc61e, STEEL = 0x596275, DARK = 0x2c2f3a, GREY = 0xcfd3d8;
const X1 = 3.62, X0 = -6.05;   // nose tip, tail end
// [x, centre y, half height, half width, superellipse power]
const ST = [[3.62, 0.3, 0.03, 0.03, 2], [3.5, 0.31, 0.2, 0.22, 2], [3.25, 0.36, 0.42, 0.46, 2.1], [2.85, 0.48, 0.7, 0.7, 2.3], [2.3, 0.66, 0.98, 0.86, 2.6], [1.6, 0.78, 1.14, 0.94, 3],
  [0.9, 0.8, 1.18, 0.96, 3.2], [-0.95, 0.8, 1.18, 0.96, 3.2], [-1.7, 0.9, 1.04, 0.88, 2.8], [-2.4, 1.16, 0.64, 0.56, 2.3], [-3.2, 1.32, 0.38, 0.32, 2], [-4.6, 1.44, 0.27, 0.21, 2], [-5.7, 1.52, 0.2, 0.15, 2], [-6.05, 1.54, 0.05, 0.04, 2]];
// the section at any x: cubic Hermite through the stations (finite-difference tangents), so the skin has no creases
function section(x) {
  let i = 0; while (i < ST.length - 2 && x < ST[i + 1][0]) i++;
  const a = ST[i], b = ST[i + 1], h = b[0] - a[0], t = (x - a[0]) / h, out = [x];
  for (let k = 1; k < 5; k++) {
    const p = ST[Math.max(0, i - 1)], n = ST[Math.min(ST.length - 1, i + 2)];
    const m0 = i > 0 ? (b[k] - p[k]) / (b[0] - p[0]) : (b[k] - a[k]) / h, m1 = i + 2 < ST.length ? (n[k] - a[k]) / (n[0] - a[0]) : (b[k] - a[k]) / h;
    const t2 = t * t, t3 = t2 * t; let v = (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * h * m1;
    if (k > 1) v = Math.max(k === 4 ? 2 : 0.02, Math.min(v, Math.max(a[k], b[k]) * 1.04)); out.push(v);
  }
  return out;
}
const sgnpow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
// angle a runs from the keel (0) up the starboard side (π/2) over the spine (π) and down the port side
const skin = (s, a) => [s[0], s[1] - s[2] * sgnpow(Math.cos(a), 2 / s[4]), CZ + s[3] * sgnpow(Math.sin(a), 2 / s[4])];
// where a height y sits on the skin at x, as the texture's v (starboard half 0..0.5; the port side is 1 − v)
const vAt = (x, y) => { const s = section(x), c = Math.max(-1, Math.min(1, (s[1] - y) / s[2])); return Math.acos(sgnpow(c, s[4] / 2)) / (Math.PI * 2); };
const uAt = (x) => (x - X0) / (X1 - X0);

function livery() {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const hex = (h) => '#' + h.toString(16).padStart(6, '0'), px = (x) => uAt(x) * W, py = (v) => (1 - v) * H;
  // a band between two heights that follows the body from x0 to x1, on both sides
  const band = (x0, x1, y0, y1, col, n = 40) => { g.fillStyle = col; for (const side of [0, 1]) { g.beginPath();
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, v = vAt(x, typeof y0 === 'function' ? y0(x) : y0); g[i ? 'lineTo' : 'moveTo'](px(x), py(side ? 1 - v : v)); }
    for (let i = n; i >= 0; i--) { const x = x0 + (x1 - x0) * i / n, v = vAt(x, typeof y1 === 'function' ? y1(x) : y1); g.lineTo(px(x), py(side ? 1 - v : v)); }
    g.closePath(); g.fill(); } };
  const ax = (x) => section(x);   // [x, cy, ry, rz]
  const rel = (k) => (x) => { const s = ax(x); return s[1] + s[2] * k; };          // a height as a fraction of the section
  g.fillStyle = hex(ORANGE); g.fillRect(0, 0, W, H);
  band(X0, X1, rel(-1.05), rel(-0.4), hex(WHITE));                                 // white belly
  band(X0 + 0.2, 3.3, rel(-0.4), rel(-0.27), hex(NAVY));                           // navy cheat line
  band(X0 + 0.2, 3.3, rel(-0.27), rel(-0.235), hex(WHITE));                        // its pinstripe
  band(-5.2, -4.84, rel(-0.27), rel(1.05), hex(YELLOW));                           // yellow tail band
  // diagonal stripes on the tail cone, white and navy
  for (let k = 0; k < 4; k++) { const x0 = -3.95 + k * 0.3, lean = 0.42, w = 0.3;
    for (const side of [0, 1]) { g.fillStyle = hex(k % 2 ? NAVY : WHITE); g.beginPath(); const n = 12;
      for (let i = 0; i <= n; i++) { const f = i / n, x = x0 + lean * f, v = vAt(x, ax(x)[1] + ax(x)[2] * (-0.235 + 1.2 * f)); g[i ? 'lineTo' : 'moveTo'](px(x), py(side ? 1 - v : v)); }
      for (let i = n; i >= 0; i--) { const f = i / n, x = x0 + w + lean * f, v = vAt(x, ax(x)[1] + ax(x)[2] * (-0.235 + 1.2 * f)); g.lineTo(px(x), py(side ? 1 - v : v)); }
      g.closePath(); g.fill(); } }
  // black anti-glare panel in front of the windscreen, black radome
  g.fillStyle = hex(BLACK); g.beginPath(); g.moveTo(px(2.99), py(0.425)); g.lineTo(px(3.34), py(0.3)); g.lineTo(px(3.34), py(0.7)); g.lineTo(px(2.99), py(0.575)); g.closePath(); g.fill();   // a bib that widens into the radome
  g.fillRect(px(3.32), 0, W - px(3.32), H);
  // glazing: dark glass with a lighter sky band and two slanted glints, framed
  const glass = (pts, frame = hex(BLACK)) => { for (const side of [0, 1]) { const P = pts.map(([x, y]) => [px(x), py(side ? 1 - (typeof y === 'number' && y <= 0.5 && pts.raw ? y : vAt(x, y)) : (pts.raw ? y : vAt(x, y)))]);
    const ys = P.map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), gr = g.createLinearGradient(0, side ? y0 : y1, 0, side ? y1 : y0); gr.addColorStop(0, '#0f2236'); gr.addColorStop(0.55, '#1d4466'); gr.addColorStop(1, '#3f7ea8');
    g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.fillStyle = gr; g.fill();
    g.save(); g.clip(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 9; const xs = P.map((p) => p[0]), xa = Math.min(...xs), xb = Math.max(...xs);
    for (const f of [0.3, 0.44]) { g.beginPath(); g.moveTo(xa + (xb - xa) * f, side ? y0 : y1); g.lineTo(xa + (xb - xa) * (f + 0.22), side ? y1 : y0); g.stroke(); } g.restore();
    g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.strokeStyle = frame; g.lineWidth = 7; g.lineJoin = 'round'; g.stroke(); } };
  const yr = (x, k) => ax(x)[1] + ax(x)[2] * k;
  // windscreen (one pane each side of the centre post, raked), with corner posts left in body colour
  { g.fillStyle = '#12283c'; const a0 = 0.415, a1 = 0.494;
    for (const [v0, v1] of [[a0, a1], [1 - a1, 1 - a0]]) { const gr = g.createLinearGradient(px(1.95), 0, px(3.0), 0); gr.addColorStop(0, '#3f7ea8'); gr.addColorStop(0.6, '#1d4466'); gr.addColorStop(1, '#0f2236');
      g.beginPath(); g.moveTo(px(1.98), py(v0 - 0.035)); g.lineTo(px(2.96), py(v0 + 0.012)); g.lineTo(px(2.96), py(v1)); g.lineTo(px(1.98), py(v1)); g.closePath(); g.fillStyle = gr; g.fill();
      g.save(); g.clip(); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 12; g.beginPath(); g.moveTo(px(2.2), py(v0 - 0.04)); g.lineTo(px(2.5), py(v1 + 0.01)); g.stroke(); g.restore();
      g.strokeStyle = hex(BLACK); g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath(); g.moveTo(px(1.98), py(v0 - 0.035)); g.lineTo(px(2.96), py(v0 + 0.012)); g.lineTo(px(2.96), py(v1)); g.lineTo(px(1.98), py(v1)); g.closePath(); g.stroke();
      g.strokeStyle = '#0b0d11'; g.lineWidth = 4; g.beginPath(); g.moveTo(px(2.9), py((v0 + v1) / 2 + 0.02)); g.lineTo(px(2.35), py((v0 + v1) / 2 - 0.012)); g.stroke(); } }   // a wiper
  glass([[1.2, yr(1.2, 0.02)], [2.0, yr(2.0, 0.05)], [2.02, yr(2.02, 0.62)], [1.2, yr(1.2, 0.72)]]);          // cockpit doors
  glass([[2.42, yr(2.42, -0.72)], [3.02, yr(3.02, -0.5)], [3.0, yr(3.0, -0.12)], [2.42, yr(2.42, -0.5)]]);    // chin windows
  // cabin: the starboard side has the open door (cut out of the mesh) and one window aft; port has three
  for (const side of [0, 1]) for (const [x0, x1] of side ? [[-1.5, -0.98], [-0.72, -0.1], [0.12, 0.74]] : [[-1.55, -0.98]]) {
    const pts = [[x0, yr(x0, 0.05)], [x1, yr(x1, 0.05)], [x1, yr(x1, 0.62)], [x0, yr(x0, 0.62)]], P = pts.map(([x, y]) => [px(x), py(side ? 1 - vAt(x, y) : vAt(x, y))]);
    const gr = g.createLinearGradient(0, P[0][1], 0, P[2][1]); gr.addColorStop(0, '#0f2236'); gr.addColorStop(1, '#3f7ea8'); g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.fillStyle = gr; g.fill();
    g.strokeStyle = hex(WHITE); g.lineWidth = 7; g.lineJoin = 'round'; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 8; g.beginPath(); g.moveTo(P[0][0] + 12, P[0][1]); g.lineTo(P[0][0] + 40, P[3][1]); g.stroke(); }
  // panel seams and rivet lines
  g.strokeStyle = 'rgba(20,14,12,.34)'; g.lineWidth = 2.5;
  for (const x of [3.0, 2.05, 1.1, -0.9, -1.75, -2.5, -3.3, -4.1, -4.75, -5.3]) { g.beginPath(); g.moveTo(px(x), 0); g.lineTo(px(x), H); g.stroke(); }
  for (const k of [0.82, -0.75]) for (const side of [0, 1]) { g.beginPath(); for (let i = 0; i <= 50; i++) { const x = X0 + 0.3 + (3.2 - X0 - 0.3) * i / 50, v = vAt(x, yr(x, k)); g[i ? 'lineTo' : 'moveTo'](px(x), py(side ? 1 - v : v)); } g.stroke(); }
  g.fillStyle = 'rgba(20,14,12,.3)'; for (const x of [2.05, 1.1, -0.9, -1.75, -2.5, -3.3, -4.1]) for (let y = 8; y < H; y += 15) g.fillRect(px(x) + 6, y, 3, 3);
  // markings (invented): the unit, on the tail cone and the nose
  const text = (s, x, k, size, col, side) => { const v = vAt(x, yr(x, k)); g.save(); g.translate(px(x), py(side ? 1 - v : v)); if (side) g.rotate(Math.PI); g.font = `900 ${size}px "DIN Condensed","Arial Narrow",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, 0, 0); g.restore(); };
  for (const side of [0, 1]) { text('FILM UNIT', -2.15, 0.36, 46, hex(WHITE), side); text('01', 2.72, -0.02, 54, hex(WHITE), side); text('摄制组', -4.45, 0.05, 30, hex(WHITE), side); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function fuselage() {
  const NS = 96, NR = 56, pos = [], uv = [], idx = [];
  // stations bunch up where the nose closes
  const xs = []; for (let i = 0; i <= NS; i++) { const f = i / NS, e = 1 - (1 - f) ** 1.5; xs.push(X0 + (X1 - X0) * (f < 0.5 ? f : 0.5 + (e - (1 - 0.5 ** 1.5)) / (0.5 ** 1.5) * 0.5)); }
  for (let i = 0; i <= NS; i++) { const s = section(xs[i]); for (let j = 0; j <= NR; j++) { const p = skin(s, j / NR * Math.PI * 2); pos.push(p[0], p[1], p[2]); uv.push(uAt(xs[i]), j / NR); } }
  const R = NR + 1, inDoor = (i, j) => { const x = (xs[i] + xs[i + 1]) / 2, a = (j + 0.5) / NR * Math.PI * 2, p = skin(section(x), a); return Math.abs(x) < 0.8 && Math.sin(a) > 0 && p[1] > 0.02 && p[1] < 1.84; };
  for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) { if (inDoor(i, j)) continue; const a = i * R + j, b = a + 1, c = a + R, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // the seam at the keel: average the two copies of each ring's first/last vertex so the light does not break there
  const n = g.attributes.normal; for (let i = 0; i <= NS; i++) { const a = i * R, b = a + NR, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
  return g;
}

// a lamp: hot core, soft halo, four-point star; drawn as a billboard that grows with distance so it still reads from far away
function lampMaterial() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { uC: { value: new THREE.Color(1, 1, 1) }, uA: { value: 1 }, uS: { value: 0.5 } },
    vertexShader: 'uniform float uS; varying vec2 vQ; void main() { vQ = position.xy; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xy += position.xy * uS * max(1.0, -mv.z * 0.035); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uC; uniform float uA; varying vec2 vQ; void main() { float r = length(vQ); float core = exp(-r * r * 150.0) * 7.0, halo = exp(-r * 6.5) * 0.34; float star = (exp(-abs(vQ.x) * 55.0) * exp(-abs(vQ.y) * 4.5) + exp(-abs(vQ.y) * 55.0) * exp(-abs(vQ.x) * 4.5)) * 1.7; float e = (core + halo + star) * uA * smoothstep(1.0, 0.7, r); gl_FragColor = vec4(mix(uC, vec3(1.0), clamp(core * 0.12, 0.0, 0.85)) * e, 1.0); }' });
}

export function makeHeli() {
  const group = new THREE.Group(), LAMP = new THREE.PlaneGeometry(2, 2);
  // ---- skin
  const fg = fuselage(); addOutlineNormals(fg);
  const body = new THREE.Mesh(fg, toon({ map: livery() })); body.castShadow = true;
  { const o = new THREE.Mesh(fg, MAT.outline); o.userData.outline = true; o.matrixAutoUpdate = false; body.add(o); }
  group.add(body);
  // ---- everything bolted on, in vertex colour
  const g = new Geo();
  // cabin seen through the door: floor, far wall with a window, bulkheads, ceiling, a bench, the frame of the opening
  g.add(box(2.5, 0.06, 1.8), M(-0.35, -0.03, CZ), 0x3a3f4b); g.add(box(2.5, 1.9, 0.05), M(-0.35, 0.95, CZ - 0.86), GREY); g.add(box(0.7, 0.55, 0.03), M(-0.3, 1.05, CZ - 0.82), 0x9bdcff);
  g.add(box(0.05, 1.9, 1.75), M(0.86, 0.95, CZ), GREY); g.add(box(0.05, 1.9, 1.75), M(-1.58, 0.95, CZ), GREY); g.add(box(2.5, 0.05, 1.8), M(-0.35, 1.9, CZ), DARK);
  g.add(box(1.3, 0.34, 0.4), M(-0.6, 0.2, CZ - 0.58), NAVY); g.add(box(1.3, 0.5, 0.08), M(-0.6, 0.6, CZ - 0.78), ORANGE);
  for (const x of [-0.82, 0.82]) g.add(box(0.07, 1.9, 0.1), M(x, 0.93, CZ + 0.95), NAVY); g.add(box(1.7, 0.07, 0.1), M(0, 1.87, CZ + 0.95), NAVY); g.add(box(1.7, 0.06, 0.14), M(0, 0.0, CZ + 0.97), STEEL);
  // the sliding door, run back on its rails, with a window and a handle
  g.add(box(1.5, 1.72, 0.05), M(-1.72, 0.96, CZ + 1.0), ORANGE); g.add(box(0.72, 0.5, 0.06), M(-1.72, 1.18, CZ + 1.0), 0x1d4466); g.add(box(0.07, 0.2, 0.08), M(-1.1, 0.9, CZ + 1.02), STEEL);
  for (const y of [1.86, 0.08]) g.add(box(3.3, 0.035, 0.04), M(-0.85, y, CZ + 0.985), STEEL);
  // two engines on the roof: intakes with spinners, angled exhausts with dark throats, gearbox fairing, mast
  g.add(box(2.7, 0.34, 1.25), M(-0.55, 2.02, CZ), ORANGE); g.add(box(1.2, 0.3, 0.7), M(-0.2, 2.3, CZ), ORANGE);
  for (const s of [-1, 1]) { const z = CZ + s * 0.42;
    g.add(cyl(0.3, 0.3, 1.9, 14), M(-1.0, 2.2, z, 0, 0, Math.PI / 2), ORANGE); g.add(cyl(0.3, 0.26, 0.12, 14), M(-0.0, 2.2, z, 0, 0, Math.PI / 2), STEEL); g.add(cyl(0.22, 0.22, 0.04, 14), M(0.05, 2.2, z, 0, 0, Math.PI / 2), BLACK);
    g.add(sph(0.1, 8, 6), M(0.07, 2.2, z, 0, 0, 0, 1.3, 1, 1), STEEL);
    g.add(cyl(0.2, 0.24, 0.5, 12), M(-2.12, 2.26, z + s * 0.16, 0, s * 0.5, Math.PI / 2 - 0.25), STEEL); g.add(cyl(0.16, 0.16, 0.03, 12), M(-2.36, 2.33, z + s * 0.29, 0, s * 0.5, Math.PI / 2 - 0.25), BLACK);
    for (let k = 0; k < 4; k++) g.add(box(0.5, 0.012, 0.03), M(-1.2 + k * 0.001, 2.51, z - 0.12 + k * 0.08), BLACK); }                                                       // cooling grille
  g.add(cyl(0.11, 0.14, 0.52, 10), M(-0.25, 2.66, CZ), STEEL); for (const s of [-1, 1]) g.add(box(0.5, 0.05, 0.05), M(-0.25 + s * 0.2, 2.52, CZ, 0, 0, s * 0.6), STEEL);
  // tail: swept fin, one-sided stabiliser with an end plate, bumper
  {
    // cut into three bands along its height so the colours meet on edges instead of blending across one big face
    const at = (y) => { const f = (y - 1.56) / (3.3 - 1.56); return [-5.15 + (-6.12 + 5.15) * Math.min(1, (y - 1.56) / (3.36 - 1.56)), -5.8 + (-6.62 + 5.8) * Math.min(1, (y - 1.5) / (3.3 - 1.5))]; };
    for (const [y0, y1, col] of [[1.5, 2.86, ORANGE], [2.86, 3.02, WHITE], [3.02, 3.36, NAVY]]) { const a = at(Math.max(y0, 1.56)), b = at(y1), q = new THREE.Shape(); q.moveTo(a[0], Math.max(y0, 1.56)); q.lineTo(a[1], y0); q.lineTo(b[1], Math.min(y1, 3.3)); q.lineTo(b[0], y1); q.closePath();
      g.add(new THREE.ExtrudeGeometry(q, { depth: 0.12, bevelEnabled: false }), M(0, 0, CZ - 0.06), col); } }
  g.add(box(0.62, 0.05, 1.25), M(-5.42, 1.78, CZ - 0.72), ORANGE); g.add(box(0.7, 0.42, 0.04), M(-5.42, 1.84, CZ - 1.35), NAVY);
  g.add(cyl(0.035, 0.035, 0.5, 6), M(-5.85, 1.24, CZ, 0, 0, 0.5), STEEL);
  g.add(cyl(0.09, 0.09, 0.3, 8), M(-6.3, 2.78, CZ + 0.12, Math.PI / 2, 0, 0), STEEL);                                                                                     // tail-rotor gearbox
  // sponsons with float packs; Tim stands on the starboard one
  for (const s of [-1, 1]) { const z = CZ + s * 1.4;
    g.add(box(2.3, 0.4, 0.95), M(-0.2, -0.2, z), (p, n) => (n.y > 0.5 ? 0x3a3f4b : WHITE)); g.add(sph(0.5, 12, 8), M(0.95, -0.2, z, 0, 0, 0, 0.7, 0.4, 0.95), WHITE); g.add(sph(0.5, 12, 8), M(-1.35, -0.2, z, 0, 0, 0, 0.7, 0.4, 0.95), WHITE);
    g.add(cyl(0.2, 0.2, 2.0, 10), M(-0.2, -0.24, z + s * 0.52, 0, 0, Math.PI / 2), GREY); for (const x of [-0.9, -0.2, 0.5]) g.add(cyl(0.21, 0.21, 0.07, 10), M(x, -0.24, z + s * 0.52, 0, 0, Math.PI / 2), YELLOW);
    // main gear: oleo strut, torque links, wheel with a hub
    g.add(cyl(0.05, 0.05, 0.5, 8), M(-0.45, -0.6, z), STEEL); g.add(box(0.04, 0.3, 0.04), M(-0.36, -0.62, z, 0, 0, 0.5), STEEL); g.add(cyl(0.26, 0.26, 0.16, 14), M(-0.45, -0.86, z, Math.PI / 2, 0, 0), BLACK); g.add(cyl(0.11, 0.11, 0.18, 10), M(-0.45, -0.86, z, Math.PI / 2, 0, 0), GREY); }
  g.add(cyl(0.045, 0.045, 0.5, 8), M(2.25, -0.55, CZ), STEEL); for (const s of [-1, 1]) { g.add(cyl(0.19, 0.19, 0.1, 12), M(2.25, -0.84, CZ + s * 0.09, Math.PI / 2, 0, 0), BLACK); g.add(cyl(0.08, 0.08, 0.11, 8), M(2.25, -0.84, CZ + s * 0.09, Math.PI / 2, 0, 0), GREY); }
  // rescue hoist on a boom over the door: drum, cable, hook
  g.add(box(0.1, 0.1, 0.75), M(0.5, 2.0, CZ + 1.2, 0.2, 0, 0), STEEL); g.add(cyl(0.13, 0.13, 0.22, 10), M(0.5, 1.93, CZ + 1.5, 0, 0, Math.PI / 2), YELLOW); g.add(cyl(0.012, 0.012, 0.42, 5), M(0.5, 1.66, CZ + 1.52), BLACK); g.add(box(0.06, 0.1, 0.03), M(0.5, 1.42, CZ + 1.52), YELLOW);
  // nose: FLIR ball, the searchlight on its gimbal, pitot tubes, wire cutters, antennas
  g.add(sph(0.2, 12, 10), M(3.0, -0.2, CZ), BLACK); g.add(cyl(0.09, 0.09, 0.04, 10), M(3.19, -0.22, CZ, 0, 0, Math.PI / 2), 0x86cdf5); g.add(cyl(0.08, 0.1, 0.1, 8), M(3.0, -0.02, CZ), STEEL);
  g.add(cyl(0.05, 0.05, 0.16, 8), M(2.2, -0.36, CZ + 0.5), STEEL); g.add(cyl(0.15, 0.13, 0.32, 12), M(2.3, -0.52, CZ + 0.5, 0, 0, Math.PI / 2 + 0.2), DARK); for (let k = 0; k < 3; k++) g.add(cyl(0.165, 0.165, 0.03, 12), M(2.22 + k * 0.07, -0.535 + k * 0.014, CZ + 0.5, 0, 0, Math.PI / 2 + 0.2), STEEL);
  for (const s of [-1, 1]) g.add(cyl(0.012, 0.012, 0.3, 5), M(3.42, 0.3, CZ + s * 0.26, 0, 0, Math.PI / 2), STEEL);
  g.add(box(0.5, 0.02, 0.03), M(2.3, 1.84, CZ, 0, 0, 0.75), STEEL); g.add(box(0.4, 0.02, 0.03), M(2.9, -0.22, CZ + 0.001, 0, 0, -0.9), STEEL);
  for (const [x, y, h] of [[-2.2, 1.9, 0.3], [-3.4, 1.72, 0.26], [1.3, 2.0, 0.22]]) g.add(box(0.16, h, 0.02), M(x, y, CZ, 0, 0, -0.3), WHITE); g.add(box(0.18, 0.2, 0.02), M(-0.6, -0.5, CZ, 0, 0, 0.3), WHITE);
  // steps and handholds by the door
  g.add(box(0.5, 0.04, 0.2), M(1.3, -0.3, CZ + 1.0), STEEL); g.add(cyl(0.018, 0.018, 0.5, 5), M(0.98, 1.2, CZ + 1.0), YELLOW);
  group.add(part(g.build()));
  // exhaust heat and the red cabin light: they glow (HDR, the bloom pass does the rest)
  const hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff6a1e).multiplyScalar(2.2) });
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), hot); m.position.set(-2.375, 2.335, CZ + s * 0.42 + s * 0.3); m.rotation.set(0, -Math.PI / 2 - s * 0.5, 0); group.add(m); }
  const red = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2a1e).multiplyScalar(1.8) })); red.position.set(-0.3, 1.86, CZ); group.add(red);
  // ---- main rotor: hub, swashplate, five blades with yellow and red tips. Up to speed it reads as a faint disc with soft ghost blades
  // the blades are drawn after the storm's cloud deck (880, no depth written) and before the rain (890): at 3 the deck painted over them
  const RO = 885;
  const rotor = new THREE.Group(); rotor.position.set(-0.25, 2.92, CZ); const RR = 4.5;
  { const h = new Geo(); h.add(cyl(0.2, 0.24, 0.18, 12), M(0, 0, 0), STEEL); h.add(cyl(0.3, 0.3, 0.04, 14), M(0, -0.14, 0), DARK); h.add(sph(0.14, 10, 8), M(0, 0.1, 0, 0, 0, 0, 1, 0.6, 1), YELLOW);
    for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5; h.add(box(0.5, 0.07, 0.12), M(Math.cos(a) * 0.38, 0, -Math.sin(a) * 0.38, 0, a, 0), STEEL); h.add(cyl(0.02, 0.02, 0.2, 5), M(Math.cos(a + 0.4) * 0.26, -0.08, -Math.sin(a + 0.4) * 0.26), BLACK); }
    rotor.add(part(h.build(), { thin: true }));
    const bl = new Geo(), tip = (r) => (r > RR - 0.18 ? 0xd8281e : r > RR - 0.46 ? YELLOW : 0x30333c);
    for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5; bl.add(new THREE.BoxGeometry(RR - 0.55, 0.035, 0.3, 24, 1, 1), new THREE.Matrix4().makeRotationY(a).multiply(M(0.55 + (RR - 0.55) / 2, 0, 0, 0.06, 0, 0)), (p) => tip(p.x + 0.55 + (RR - 0.55) / 2)); }
    const blades = new THREE.Mesh(bl.build(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide })); blades.renderOrder = RO; rotor.add(blades);
    // the smear each blade leaves behind it, and the disc
    const sm = new THREE.BufferGeometry(), sp = [], sc = [];
    for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5; for (let j = 0; j < 8; j++) { const a0 = a + j * 0.045, a1 = a0 + 0.045, f0 = 1 - j / 8, f1 = 1 - (j + 1) / 8;
      const q = (ang, r) => [Math.cos(ang) * r, 0, -Math.sin(ang) * r]; sp.push(...q(a0, 0.6), ...q(a0, RR), ...q(a1, RR), ...q(a0, 0.6), ...q(a1, RR), ...q(a1, 0.6)); sc.push(f0, f0, f1, f0, f1, f1); } }
    sm.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sm.setAttribute('k', new THREE.Float32BufferAttribute(sc, 1));
    const smear = new THREE.Mesh(sm, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, vertexShader: 'attribute float k; varying float vK; void main() { vK = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float vK; void main() { gl_FragColor = vec4(vec3(0.16, 0.17, 0.2), vK * vK * 0.3); }' })); smear.renderOrder = RO; rotor.add(smear);
    const disc = new THREE.Mesh(new THREE.RingGeometry(0.5, RR, 48), new THREE.MeshBasicMaterial({ color: 0xdfe6f0, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide })); disc.rotation.x = -Math.PI / 2; disc.renderOrder = RO; rotor.add(disc); }
  rotor.userData.w = 2.7 * Math.PI * 2;   // at 30 fps: 81° a frame against 72° between blades — the ghosts creep forward, they do not strobe
  group.add(rotor);
  // ---- tail rotor: four blades on the starboard side of the fin (its own Y is the aircraft's Z)
  const tail = new THREE.Group(); tail.position.set(-6.3, 2.78, CZ + 0.3); tail.rotation.x = Math.PI / 2; const TR = 0.86;
  { const h = new Geo(); h.add(cyl(0.07, 0.07, 0.12, 8), M(0, 0, 0), STEEL); for (let k = 0; k < 4; k++) h.add(box(TR, 0.02, 0.13), M(Math.cos(k * Math.PI / 2) * TR / 2, 0, -Math.sin(k * Math.PI / 2) * TR / 2, 0, k * Math.PI / 2, 0), (p) => (p.x > TR / 2 - 0.12 ? YELLOW : 0x30333c));
    const m = new THREE.Mesh(h.build(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = RO; tail.add(m);
    const d = new THREE.Mesh(new THREE.CircleGeometry(TR, 28), new THREE.MeshBasicMaterial({ color: 0xdfe6f0, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide })); d.rotation.x = -Math.PI / 2; d.renderOrder = RO; tail.add(d); }
  tail.userData.w = 9.1 * Math.PI * 2; group.add(tail);
  // ---- lamps. [x, y, z, colour, size, pattern]: steady, a double flash (anti-collision), a single strobe
  const lamps = [], L = (x, y, z, col, size, mode, k = 1) => { const m = new THREE.Mesh(LAMP, lampMaterial()); m.material.uniforms.uC.value.set(col); m.material.uniforms.uS.value = size; m.position.set(x, y, z); m.frustumCulled = false; m.renderOrder = 6; m.userData = { mode, k }; group.add(m); lamps.push(m); return m; };
  L(0.3, -0.12, CZ + 2.42, 0x2bff7a, 0.34, 'steady', 0.9); L(0.3, -0.12, CZ - 2.42, 0xff3a2a, 0.34, 'steady', 0.9);                    // green to starboard, red to port
  L(-6.12, 1.55, CZ, 0xffffff, 0.3, 'steady', 0.7);                                                                                   // tail light
  L(-6.38, 3.42, CZ, 0xff2a1e, 0.46, 'beacon', 1.5); L(0.2, -0.46, CZ, 0xff2a1e, 0.42, 'beacon2', 1.4);                                // anti-collision beacons
  L(-5.42, 1.84, CZ - 1.4, 0xffffff, 0.5, 'strobe', 1.8);                                                                             // strobe on the stabiliser
  for (const s of [-1, 1]) L(3.3, 0.02, CZ + s * 0.24, 0xfff1d6, 0.3, 'steady', 0.75);                                                // landing lights
  const spot = new THREE.Object3D(); spot.position.set(2.48, -0.56, CZ + 0.5); group.add(spot);                                       // where the searchlight's beam starts
  const spotLamp = L(2.48, -0.56, CZ + 0.5, 0xfff4dc, 0.42, 'steady', 0.9);
  const update = (t) => { for (const m of lamps) { const u = m.userData, c = (t + (u.mode === 'beacon2' ? 0.55 : 0)) % 1.15;
      const on = u.mode === 'steady' ? 1 : u.mode === 'strobe' ? ((t % 1.3) < 0.05 ? 1 : 0) : (c < 0.07 || (c > 0.15 && c < 0.22) ? 1 : 0.03); m.material.uniforms.uA.value = on * u.k; } };
  update(0);
  return { group, body, rotor, tail, spot, spotLamp, lamps, update };
}
