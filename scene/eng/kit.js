// Kit: architectural geometry builder. Everything is collected per material and emitted as one merged mesh per
// material. Surfaces are tessellated to a maximum edge `e` (metres) because the light is baked per vertex.
// Coordinates: three.js local space of the kit's group (x = east, y = up, z = south). A kit can carry a plan mapping
// `uv(u, v) -> [x, z]` so that rooms can be written in the same plan coordinates as the floor-plan sheets.
import * as THREE from 'three';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3(), _p = new THREE.Vector3();

export class Kit {
  /** opts: e (default max edge), uv (plan mapping), collide (walkable / solid for the player) */
  constructor(name, { e = 0.6, uv = null, collide = true, mirror = false } = {}) {
    this.name = name; this.e = e; this.uv = uv || ((u, v) => [u, v]); this.collide = collide;
    this.mirror = mirror; this._raw = 0;       // mirror: the plan mapping is a reflection, so quads given in plan order are re-wound (text then still reads correctly)
    this.parts = new Map(); this.extra = []; this.M = null; this.stack = [];
  }
  _part(mat) { let p = this.parts.get(mat); if (!p) { p = { pos: [], nor: [], uv: [], idx: [] }; this.parts.set(mat, p); } return p; }
  /** everything added inside fn is transformed: p = position, ry = rotation about Y (radians), s = scale */
  at({ p = [0, 0, 0], ry = 0, rx = 0, rz = 0, s = 1 }, fn) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(p[0], p[1], p[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(s[0], s[1], s[2]));
    this.stack.push(this.M); this.M = this.M ? this.M.clone().multiply(m) : m; this._raw++; fn(); this._raw--; this.M = this.stack.pop(); return this;
  }
  /** Flat quad a-b-c-d (counter-clockwise seen from its front). o: e, uv:[u0,v0,u1,v1] (else metres), flip */
  quad(mat, a, b, c, d, o = {}) {
    if (this.mirror && !this._raw) { const t = a; a = b; b = t; const q = c; c = d; d = q; }
    const P = this._part(mat), e = o.e ?? this.e;
    _a.fromArray(a); _b.fromArray(b); _c.fromArray(c); _d.fromArray(d);
    if (this.M) { _a.applyMatrix4(this.M); _b.applyMatrix4(this.M); _c.applyMatrix4(this.M); _d.applyMatrix4(this.M); }
    if (o.flip) { const t = _b.clone(); _b.copy(_d); _d.copy(t); }
    const lu = Math.max(_a.distanceTo(_b), _d.distanceTo(_c)), lv = Math.max(_a.distanceTo(_d), _b.distanceTo(_c));
    const nu = Math.max(1, Math.min(400, Math.ceil(lu / e))), nv = Math.max(1, Math.min(400, Math.ceil(lv / e)));
    _n.crossVectors(_p.subVectors(_b, _a), new THREE.Vector3().subVectors(_d, _a));
    if (_n.lengthSq() < 1e-12) _n.crossVectors(_p.subVectors(_c, _b), new THREE.Vector3().subVectors(_a, _b));
    _n.normalize();
    const base = P.pos.length / 3, uvr = o.uv, us = o.us ?? 1;
    for (let j = 0; j <= nv; j++) { const t = j / nv;
      for (let i = 0; i <= nu; i++) { const s = i / nu;
        const x = (1 - s) * (1 - t) * _a.x + s * (1 - t) * _b.x + s * t * _c.x + (1 - s) * t * _d.x;
        const y = (1 - s) * (1 - t) * _a.y + s * (1 - t) * _b.y + s * t * _c.y + (1 - s) * t * _d.y;
        const z = (1 - s) * (1 - t) * _a.z + s * (1 - t) * _b.z + s * t * _c.z + (1 - s) * t * _d.z;
        P.pos.push(x, y, z); P.nor.push(_n.x, _n.y, _n.z);
        if (uvr) P.uv.push(uvr[0] + (uvr[2] - uvr[0]) * s, uvr[1] + (uvr[3] - uvr[1]) * t); else P.uv.push(s * lu * us, t * lv * us);
      } }
    const W = nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = base + j * W + i; P.idx.push(q, q + 1, q + W + 1, q, q + W + 1, q + W); }
    return this;
  }
  /** Triangle a-b-c, subdivided. */
  tri(mat, a, b, c, o = {}) {
    if (this.mirror && !this._raw) { const t = b; b = c; c = t; }
    const P = this._part(mat), e = o.e ?? this.e;
    _a.fromArray(a); _b.fromArray(b); _c.fromArray(c);
    if (this.M) { _a.applyMatrix4(this.M); _b.applyMatrix4(this.M); _c.applyMatrix4(this.M); }
    const L = Math.max(_a.distanceTo(_b), _b.distanceTo(_c), _c.distanceTo(_a)), n = Math.max(1, Math.min(200, Math.ceil(L / e)));
    _n.crossVectors(_p.subVectors(_b, _a), new THREE.Vector3().subVectors(_c, _a)).normalize();
    const base = P.pos.length / 3, id = (i, j) => base + (i * (2 * n - i + 3)) / 2 + j;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      const s = i / n, t = j / n, w = 1 - s - t;
      P.pos.push(w * _a.x + s * _b.x + t * _c.x, w * _a.y + s * _b.y + t * _c.y, w * _a.z + s * _b.z + t * _c.z); P.nor.push(_n.x, _n.y, _n.z); P.uv.push(s * L, t * L);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
      P.idx.push(id(i, j), id(i + 1, j), id(i, j + 1));
      if (j < n - i - 1) P.idx.push(id(i + 1, j), id(i + 1, j + 1), id(i, j + 1));
    }
    return this;
  }
  /** Axis-aligned box from min corner (x0,y0,z0) to max corner. o: e, skip: 'px nx py ny pz nz' */
  box(mat, x0, y0, z0, x1, y1, z1, o = {}) {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0]; if (z0 > z1) [z0, z1] = [z1, z0];
    const s = o.skip || ''; this._raw++;
    if (!s.includes('px')) this.quad(mat, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], o);
    if (!s.includes('nx')) this.quad(mat, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], o);
    if (!s.includes('py')) this.quad(mat, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], o);
    if (!s.includes('ny')) this.quad(mat, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], o);
    if (!s.includes('pz')) this.quad(mat, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], o);
    if (!s.includes('nz')) this.quad(mat, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], o);
    this._raw--; return this;
  }
  /** box centred at (x, z), standing on y0 */
  cbox(mat, x, y0, z, w, h, d, o) { return this.box(mat, x - w / 2, y0, z - d / 2, x + w / 2, y0 + h, z + d / 2, o); }
  /** box in plan coordinates (u0,v0)-(u1,v1), y0..y1 */
  bx(mat, u0, v0, y0, u1, v1, y1, o) { const A = this.uv(u0, v0), B = this.uv(u1, v1); return this.box(mat, A[0], y0, A[1], B[0], y1, B[1], o); }
  /** plan point -> [x, y, z] */
  P(u, v, y = 0) { const A = this.uv(u, v); return [A[0], y, A[1]]; }
  /** horizontal slab facing up (and optionally down) in plan coordinates */
  floor(mat, u0, v0, u1, v1, y, o = {}) { const A = this.uv(u0, v0), B = this.uv(u1, v1); const x0 = Math.min(A[0], B[0]), x1 = Math.max(A[0], B[0]), z0 = Math.min(A[1], B[1]), z1 = Math.max(A[1], B[1]); this._raw++; this.quad(mat, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], o); this._raw--; return this; }
  ceil(mat, u0, v0, u1, v1, y, o = {}) { const A = this.uv(u0, v0), B = this.uv(u1, v1); const x0 = Math.min(A[0], B[0]), x1 = Math.max(A[0], B[0]), z0 = Math.min(A[1], B[1]), z1 = Math.max(A[1], B[1]); this._raw++; this.quad(mat, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], o); this._raw--; return this; }
  /** Wall along a plan axis with rectangular openings. axis 'u': runs u0..u1 at v = w (thickness t centred);
   *  axis 'v': runs v0..v1 at u = w. ops: [{a, b, y0, y1}] in the running coordinate. */
  wall(mat, axis, w, s0, s1, y0, y1, t = 0.2, ops = [], o = {}) {
    const put = (a, b, ya, yb) => { if (b - a < 1e-4 || yb - ya < 1e-4) return; if (axis === 'u') this.bx(mat, a, w - t / 2, ya, b, w + t / 2, yb, o); else this.bx(mat, w - t / 2, a, ya, w + t / 2, b, yb, o); };
    const L = ops.filter((q) => q.b > s0 && q.a < s1).map((q) => ({ a: Math.max(s0, q.a), b: Math.min(s1, q.b), y0: Math.max(y0, q.y0 ?? y0), y1: Math.min(y1, q.y1 ?? y1) }));
    const cuts = [...new Set([s0, s1, ...L.flatMap((q) => [q.a, q.b])])].sort((p, q) => p - q);
    let run = null;                                   // merge neighbouring solid pieces
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i], b = cuts[i + 1], mid = (a + b) / 2, hs = L.filter((q) => q.a <= mid && q.b >= mid).sort((p, q) => p.y0 - q.y0);
      if (!hs.length) { if (run) run[1] = b; else run = [a, b]; continue; }
      if (run) { put(run[0], run[1], y0, y1); run = null; }
      let y = y0; for (const q of hs) { put(a, b, y, q.y0); y = Math.max(y, q.y1); } put(a, b, y, y1);
    }
    if (run) put(run[0], run[1], y0, y1);
    return this;
  }
  /** Glazing in a wall plane: one pane + a grid of mullions. axis as in wall(). nx, ny = number of lights. */
  glaze(glass, frame, axis, w, s0, s1, y0, y1, { nx = 1, ny = 1, fw = 0.05, fd = 0.1, pane = true, edge = true, inner = null, os = 1 } = {}) {
    const fo = { e: 99 };
    const one = (m, a, b, ya, yb, w0, w1) => { if (axis === 'u') this.bx(m, a, w0, ya, b, w1, yb, fo); else this.bx(m, w0, a, ya, w1, b, yb, fo); };
    // inner: a second material for the room side of each bar (os = +1 when the outside is towards larger w)
    const bar = (a, b, ya, yb) => { if (!inner) return one(frame, a, b, ya, yb, w - fd / 2, w + fd / 2); one(frame, a, b, ya, yb, os > 0 ? w : w - fd / 2, os > 0 ? w + fd / 2 : w); one(inner, a, b, ya, yb, os > 0 ? w - fd / 2 : w, os > 0 ? w : w + fd / 2); };
    for (let i = edge ? 0 : 1; i <= (edge ? nx : nx - 1); i++) { const s = s0 + ((s1 - s0) * i) / nx; bar(s - fw / 2, s + fw / 2, y0, y1); }
    for (let j = edge ? 0 : 1; j <= (edge ? ny : ny - 1); j++) { const y = y0 + ((y1 - y0) * j) / ny; bar(s0, s1, y - fw / 2, y + fw / 2); }
    if (pane && glass) { const A = axis === 'u' ? this.uv(s0, w) : this.uv(w, s0), B = axis === 'u' ? this.uv(s1, w) : this.uv(w, s1); this.quad(glass, [A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]], { e: 99, uv: [0, 0, 1, 1] }); }
    return this;
  }
  /** vertical cylinder */
  cyl(mat, x, y0, z, r, y1, { seg = 16, rTop = r, cap = true } = {}) {
    const g = new THREE.CylinderGeometry(rTop, r, y1 - y0, seg, 1, !cap); g.translate(x, (y0 + y1) / 2, z); return this.geo(mat, g);
  }
  /** rod between two points */
  rod(mat, a, b, r, seg = 8) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
    const g = new THREE.CylinderGeometry(r, r, L, seg, 1); g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(A.x, A.y, A.z); return this.geo(mat, g);
  }
  /** square-section bar between two points (w x h), cheap */
  beam(mat, a, b, w, h = w, o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); d.normalize();
    const up = Math.abs(d.y) > 0.99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), sx = new THREE.Vector3().crossVectors(up, d).normalize(), sy = new THREE.Vector3().crossVectors(d, sx);
    const m = new THREE.Matrix4().makeBasis(sx, sy, d).setPosition(A);
    this.stack.push(this.M); this.M = this.M ? this.M.clone().multiply(m) : m; this._raw++; this.box(mat, -w / 2, -h / 2, 0, w / 2, h / 2, L, { e: o.e ?? 2.5, skip: o.skip }); this._raw--; this.M = this.stack.pop(); return this;
  }
  sphere(mat, x, y, z, r, { ws = 14, hs = 10, s = null } = {}) { const g = new THREE.SphereGeometry(r, ws, hs); if (s) g.scale(s[0], s[1], s[2]); g.translate(x, y, z); return this.geo(mat, g); }
  /** any BufferGeometry (position, normal, uv) */
  geo(mat, g) {
    if (this.M) g.applyMatrix4(this.M);
    const P = this._part(mat), base = P.pos.length / 3, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { P.pos.push(p.getX(i), p.getY(i), p.getZ(i)); P.nor.push(n.getX(i), n.getY(i), n.getZ(i)); if (u) P.uv.push(u.getX(i), u.getY(i)); else P.uv.push(0, 0); }
    if (g.index) for (let i = 0; i < g.index.count; i++) P.idx.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) P.idx.push(base + i);
    g.dispose(); return this;
  }
  mesh(m) { this.extra.push(m); return m; }
  build() {
    const g = new THREE.Group(); g.name = this.name; let i = 0;
    for (const [mat, P] of this.parts) {
      if (!P.idx.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(P.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(P.nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(P.uv, 2));
      geo.setIndex(P.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(P.idx, 1) : new THREE.Uint16BufferAttribute(P.idx, 1));
      const m = new THREE.Mesh(geo, mat); m.name = this.name + '_' + i++;
      m.castShadow = !mat.userData.noShadow && !mat.transparent; m.receiveShadow = !mat.userData.noReceive;
      m.userData.collide = this.collide && !mat.userData.noCollide;
      if (mat.userData.renderOrder) m.renderOrder = mat.userData.renderOrder;
      g.add(m);
    }
    for (const m of this.extra) g.add(m);
    this.parts.clear(); return g;
  }
}
