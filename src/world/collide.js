// Hand-written collision: a height function for the ground, upright cylinders and oriented boxes for
// everything standing on it. Boxes flagged `platform` can be walked onto (bridge deck, steps).
// Two triangle meshes sit on top of that: `mesh` is the building (with its furniture), `props` the kit outdoors.
export const STEP = 0.62;

export class Colliders {
  constructor(heightAt) { this.h = heightAt; this.circles = []; this.boxes = []; this.losCircles = []; this.grid = new Map(); this.cell = 14; this.mesh = null; this.props = null; this._s = { x: 0, y: 0, z: 0 }; }
  addCircle(x, z, r, top = 99, los = false) { const c = { x, z, r, top, los }; this.circles.push(c); if (los) this.losCircles.push(c); return c; }
  addBox(cx, cz, hx, hz, rot = 0, y0 = -99, y1 = 99, { platform = false, los = true } = {}) {
    const b = { x: cx, z: cz, hx, hz, c: Math.cos(rot), s: Math.sin(rot), y0, y1, platform, los, rad: Math.hypot(hx, hz) };
    this.boxes.push(b); return b;
  }
  finalize() {
    this.grid.clear();
    for (const c of this.circles) {
      const a = Math.floor((c.x - c.r - 1) / this.cell), b = Math.floor((c.x + c.r + 1) / this.cell), d = Math.floor((c.z - c.r - 1) / this.cell), e = Math.floor((c.z + c.r + 1) / this.cell);
      for (let i = a; i <= b; i++) for (let j = d; j <= e; j++) { const k = i + ':' + j; let l = this.grid.get(k); if (!l) this.grid.set(k, l = []); l.push(c); }
    }
  }
  // highest walkable surface under (x, z) for feet currently at yFeet
  ground(x, z, yFeet = 1e9) {
    let g = this.h(x, z);
    for (const b of this.boxes) {
      if (!b.platform || b.y1 <= g || yFeet < b.y1 - STEP) continue;
      const dx = x - b.x, dz = z - b.z; if (Math.abs(dx) > b.rad || Math.abs(dz) > b.rad) continue;
      const lx = dx * b.c + dz * b.s, lz = -dx * b.s + dz * b.c;
      if (Math.abs(lx) <= b.hx && Math.abs(lz) <= b.hz) g = b.y1;
    }
    // floors of the building: the first surface under the feet (callers pass a real foot height indoors)
    if (this.mesh && yFeet < 1e8 && this.mesh.inside(x, yFeet + 0.3, z, 0.5)) { const h = this.mesh.down(x, yFeet + STEP, z, 14); if (h > g) g = h; }
    return g;
  }
  // push a circle of radius r at p (x, z fields) out of everything solid at foot height yFeet
  // (cy: height of the body's middle above the feet; tall: how high the body reaches — both grow with the figure)
  resolve(p, r, yFeet, cy = 0.95, tall = 1.6) {
    let hit = false;
    for (let it = 0; it < 2; it++) {
      const l = this.grid.get(Math.floor(p.x / this.cell) + ':' + Math.floor(p.z / this.cell));
      if (l) for (const c of l) {
        if (c.top <= yFeet + 0.25) continue;
        const dx = p.x - c.x, dz = p.z - c.z, rr = r + c.r, d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2); hit = true;
        if (d < 1e-4) { p.x += rr; continue; }
        p.x = c.x + dx / d * rr; p.z = c.z + dz / d * rr;
      }
      for (const b of this.boxes) {
        if (b.y1 <= yFeet + 0.05 || b.y0 > yFeet + tall) continue;
        if (b.platform && yFeet >= b.y1 - STEP) continue;
        const dx = p.x - b.x, dz = p.z - b.z; if (Math.abs(dx) > b.rad + r || Math.abs(dz) > b.rad + r) continue;
        let lx = dx * b.c + dz * b.s, lz = -dx * b.s + dz * b.c;
        const qx = Math.max(-b.hx, Math.min(b.hx, lx)), qz = Math.max(-b.hz, Math.min(b.hz, lz));
        let ex = lx - qx, ez = lz - qz; const d2 = ex * ex + ez * ez;
        if (d2 > r * r) continue;
        hit = true;
        if (d2 < 1e-8) { // centre is inside: leave through the nearest face
          const px = b.hx - Math.abs(lx), pz = b.hz - Math.abs(lz);
          if (px < pz) lx = (lx < 0 ? -1 : 1) * (b.hx + r); else lz = (lz < 0 ? -1 : 1) * (b.hz + r);
        } else { const d = Math.sqrt(d2); lx = qx + ex / d * r; lz = qz + ez / d * r; }
        p.x = b.x + lx * b.c - lz * b.s; p.z = b.z + lx * b.s + lz * b.c;
      }
    }
    for (const m of [this.mesh, this.props]) if (m) { const q = this._s; q.x = p.x; q.y = yFeet + cy; q.z = p.z; if (m.sphere(q, r + 0.12)) { p.x = q.x; p.z = q.z; hit = true; } }
    return hit;
  }
  // a flying sphere: keeps it above the ground and out of trees, props and the building. p has x, y, z.
  resolveSphere(p, r) {
    let hit = false; const g = this.h(p.x, p.z) + r; if (p.y < g) { p.y = g; hit = true; }
    const l = this.grid.get(Math.floor(p.x / this.cell) + ':' + Math.floor(p.z / this.cell));
    if (l) for (const c of l) { if (p.y - r > c.top) continue; const dx = p.x - c.x, dz = p.z - c.z, rr = r + c.r, d2 = dx * dx + dz * dz; if (d2 >= rr * rr || d2 < 1e-8) continue;
      const d = Math.sqrt(d2); if (c.top - (p.y - r) < 0.5 && c.top - (p.y - r) < rr - d) p.y = c.top + r; else { p.x = c.x + dx / d * rr; p.z = c.z + dz / d * rr; } hit = true; }
    for (const b of this.boxes) {
      if (p.y - r > b.y1 || p.y + r < b.y0) continue; const dx = p.x - b.x, dz = p.z - b.z; if (Math.abs(dx) > b.rad + r || Math.abs(dz) > b.rad + r) continue;
      let lx = dx * b.c + dz * b.s, lz = -dx * b.s + dz * b.c; const ox = b.hx + r - Math.abs(lx), oz = b.hz + r - Math.abs(lz); if (ox <= 0 || oz <= 0) continue;
      // a moving slab (the lift's floor and roof) only ever lifts or presses down what is over or under it: never sideways through its shaft
      if (b.slab) { if (Math.abs(lx) > b.hx || Math.abs(lz) > b.hz) continue; p.y = p.y > (b.y0 + b.y1) / 2 ? b.y1 + r : b.y0 - r; hit = true; continue; }
      const oy = b.y1 - (p.y - r), ou = p.y + r - b.y0; hit = true;
      if (ou < oy && ou < ox && ou < oz && b.y0 - r > g) p.y = b.y0 - r;   // came up under a raised box (a gate beam): back down
      else if (oy < ox && oy < oz) p.y = b.y1 + r; else { if (ox < oz) lx = (lx < 0 ? -1 : 1) * (b.hx + r); else lz = (lz < 0 ? -1 : 1) * (b.hz + r); p.x = b.x + lx * b.c - lz * b.s; p.z = b.z + lx * b.s + lz * b.c; }
    }
    if (this.mesh && this.mesh.sphere(p, r)) hit = true;
    if (this.props && this.props.sphere(p, r)) hit = true;
    if (hit) { const g2 = this.h(p.x, p.z) + r; if (p.y < g2) p.y = g2; }   // pinched between a prop and the ground: the ground wins
    return hit;
  }
  // push a small sphere (the camera) out of the triangle meshes only
  pushOut(p, r) { let hit = false; if (this.mesh && this.mesh.sphere(p, r)) hit = true; if (this.props && this.props.sphere(p, r)) hit = true; return hit; }
  // first hit along a segment against sight-blocking solids and the terrain; returns t in [0, 1] (1 = clear)
  segment(ax, ay, az, bx, by, bz, terrain = true) {
    let best = 1;
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    for (const b of this.boxes) {
      if (!b.los) continue;
      const ox = (ax - b.x) * b.c + (az - b.z) * b.s, oz = -(ax - b.x) * b.s + (az - b.z) * b.c;
      const vx = dx * b.c + dz * b.s, vz = -dx * b.s + dz * b.c;
      let t0 = 0, t1 = best, ok = true;
      const slab = (o, v, lo, hi) => {
        if (Math.abs(v) < 1e-9) { if (o < lo || o > hi) ok = false; return; }
        let a = (lo - o) / v, c = (hi - o) / v; if (a > c) { const t = a; a = c; c = t; }
        if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) ok = false;
      };
      slab(ox, vx, -b.hx, b.hx); if (!ok) continue;
      slab(oz, vz, -b.hz, b.hz); if (!ok) continue;
      slab(ay, dy, b.y0, b.y1); if (!ok) continue;
      if (t0 < best) best = t0;
    }
    for (const c of this.losCircles) {
      const ox = ax - c.x, oz = az - c.z, A = dx * dx + dz * dz; if (A < 1e-9) continue;
      const B = 2 * (ox * dx + oz * dz), C = ox * ox + oz * oz - c.r * c.r, D = B * B - 4 * A * C; if (D < 0) continue;
      let t = (-B - Math.sqrt(D)) / (2 * A); if (t < 0) { if (C < 0) t = 0; else continue; }
      if (t < best && ay + dy * t < c.top) best = t;
    }
    for (const m of [this.mesh, this.props]) if (m && best > 0) { const t = m.segment(ax, ay, az, ax + dx * best, ay + dy * best, az + dz * best); if (t < 1) best *= t; }
    if (terrain) {
      const len = Math.hypot(dx, dy, dz) * best, n = Math.max(4, Math.min(40, Math.ceil(len / 2.2)));
      let prev = 0;
      for (let i = 1; i <= n; i++) {
        const t = best * i / n;
        if (ay + dy * t < this.h(ax + dx * t, az + dz * t) + 0.04) {
          let lo = prev, hi = t;
          for (let k = 0; k < 4; k++) { const m = (lo + hi) / 2; if (ay + dy * m < this.h(ax + dx * m, az + dz * m) + 0.04) hi = m; else lo = m; }
          return lo;
        }
        prev = t;
      }
    }
    return best;
  }
}
