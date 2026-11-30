// Triangle-mesh collision for the real building: a uniform 3D grid over the triangles, with the three
// queries the game needs — push a sphere out, first hit along a segment, and the floor below a point.
export class MeshCollider {
  // coreVerts: how many leading vertices make up the building proper — `inside` means inside that box, however
  // far the furnishings added after them reach
  constructor(pos, idx, cell = 2.4, coreVerts = 0) {
    this.p = pos; this.i = idx; this.cell = cell; const nt = idx.length / 3;
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let k = 0; k < pos.length; k += 3) { x0 = Math.min(x0, pos[k]); x1 = Math.max(x1, pos[k]); y0 = Math.min(y0, pos[k + 1]); y1 = Math.max(y1, pos[k + 1]); z0 = Math.min(z0, pos[k + 2]); z1 = Math.max(z1, pos[k + 2]); }
    this.min = [x0 - 0.01, y0 - 0.01, z0 - 0.01]; this.max = [x1 + 0.01, y1 + 0.01, z1 + 0.01];
    this.cmin = this.min; this.cmax = this.max;
    if (coreVerts) { let a0 = 1e9, b0 = 1e9, c0 = 1e9, a1 = -1e9, b1 = -1e9, c1 = -1e9; for (let k = 0; k < coreVerts * 3; k += 3) { a0 = Math.min(a0, pos[k]); a1 = Math.max(a1, pos[k]); b0 = Math.min(b0, pos[k + 1]); b1 = Math.max(b1, pos[k + 1]); c0 = Math.min(c0, pos[k + 2]); c1 = Math.max(c1, pos[k + 2]); } this.cmin = [a0, b0, c0]; this.cmax = [a1, b1, c1]; }
    this.n = [0, 1, 2].map((a) => Math.max(1, Math.ceil((this.max[a] - this.min[a]) / cell)));
    const nc = this.n[0] * this.n[1] * this.n[2], count = new Uint32Array(nc + 1), range = (t, out) => {
      for (let a = 0; a < 3; a++) { let lo = 1e9, hi = -1e9; for (let c = 0; c < 3; c++) { const v = pos[idx[t * 3 + c] * 3 + a]; if (v < lo) lo = v; if (v > hi) hi = v; }
        out[a] = Math.max(0, Math.floor((lo - this.min[a]) / cell)); out[a + 3] = Math.min(this.n[a] - 1, Math.floor((hi - this.min[a]) / cell)); }
    }, r = new Int32Array(6);
    for (let t = 0; t < nt; t++) { range(t, r); for (let x = r[0]; x <= r[3]; x++) for (let y = r[1]; y <= r[4]; y++) for (let z = r[2]; z <= r[5]; z++) count[(x * this.n[1] + y) * this.n[2] + z + 1]++; }
    for (let c = 0; c < nc; c++) count[c + 1] += count[c];
    this.start = count; this.list = new Uint32Array(count[nc]); const fill = new Uint32Array(nc);
    for (let t = 0; t < nt; t++) { range(t, r); for (let x = r[0]; x <= r[3]; x++) for (let y = r[1]; y <= r[4]; y++) for (let z = r[2]; z <= r[5]; z++) { const c = (x * this.n[1] + y) * this.n[2] + z; this.list[count[c] + fill[c]++] = t; } }
    this.stamp = new Uint32Array(nt); this.tick = 0;
  }
  inside(x, y, z, pad = 0) { const a = this.cmin, b = this.cmax; return x > a[0] - pad && x < b[0] + pad && y > a[1] - pad && y < b[1] + pad && z > a[2] - pad && z < b[2] + pad; }
  near(x, y, z, pad = 0) { return x > this.min[0] - pad && x < this.max[0] + pad && y > this.min[1] - pad && y < this.max[1] + pad && z > this.min[2] - pad && z < this.max[2] + pad; }
  // closest point on triangle t to (px,py,pz) -> this.q (Ericson, Real-Time Collision Detection 5.1.5)
  _closest(t, px, py, pz) {
    const P = this.p, I = this.i, a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
    const ax = P[a], ay = P[a + 1], az = P[a + 2], abx = P[b] - ax, aby = P[b + 1] - ay, abz = P[b + 2] - az, acx = P[c] - ax, acy = P[c + 1] - ay, acz = P[c + 2] - az;
    const apx = px - ax, apy = py - ay, apz = pz - az, d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
    let v, w;
    if (d1 <= 0 && d2 <= 0) { v = 0; w = 0; }
    else {
      const bpx = px - P[b], bpy = py - P[b + 1], bpz = pz - P[b + 2], d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
      if (d3 >= 0 && d4 <= d3) { v = 1; w = 0; }
      else {
        const vc = d1 * d4 - d3 * d2;
        if (vc <= 0 && d1 >= 0 && d3 <= 0) { v = d1 / (d1 - d3); w = 0; }
        else {
          const cpx = px - P[c], cpy = py - P[c + 1], cpz = pz - P[c + 2], d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
          if (d6 >= 0 && d5 <= d6) { v = 0; w = 1; }
          else {
            const vb = d5 * d2 - d1 * d6;
            if (vb <= 0 && d2 >= 0 && d6 <= 0) { v = 0; w = d2 / (d2 - d6); }
            else {
              const va = d3 * d6 - d5 * d4;
              if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / (d4 - d3 + d5 - d6); v = 1 - w; }
              else { const den = 1 / (va + vb + vc); v = vb * den; w = vc * den; }
            }
          }
        }
      }
    }
    this.qx = ax + abx * v + acx * w; this.qy = ay + aby * v + acy * w; this.qz = az + abz * v + acz * w;
  }
  // push the sphere at p (x, y, z fields) out of the mesh; returns true if it touched
  sphere(p, r) {
    if (!this.near(p.x, p.y, p.z, r)) return false;
    let hit = false; const c = this.cell, n = this.n, m = this.min;
    for (let it = 0; it < 3; it++) {
      let moved = false; const tick = ++this.tick;
      const x0 = Math.max(0, Math.floor((p.x - r - m[0]) / c)), x1 = Math.min(n[0] - 1, Math.floor((p.x + r - m[0]) / c)), y0 = Math.max(0, Math.floor((p.y - r - m[1]) / c)), y1 = Math.min(n[1] - 1, Math.floor((p.y + r - m[1]) / c)), z0 = Math.max(0, Math.floor((p.z - r - m[2]) / c)), z1 = Math.min(n[2] - 1, Math.floor((p.z + r - m[2]) / c));
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
        const ci = (x * n[1] + y) * n[2] + z;
        for (let k = this.start[ci]; k < this.start[ci + 1]; k++) {
          const t = this.list[k]; if (this.stamp[t] === tick) continue; this.stamp[t] = tick;
          this._closest(t, p.x, p.y, p.z); const dx = p.x - this.qx, dy = p.y - this.qy, dz = p.z - this.qz, d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= r * r || d2 < 1e-10) continue;
          const d = Math.sqrt(d2), k2 = (r - d) / d; p.x += dx * k2; p.y += dy * k2; p.z += dz * k2; hit = moved = true;
        }
      }
      if (!moved) break;
    }
    return hit;
  }
  // first hit along a -> b, as t in [0, 1] (1 = clear). Grid walk after Amanatides & Woo.
  segment(ax, ay, az, bx, by, bz) {
    const m = this.min, M = this.max, c = this.cell, n = this.n, dx = bx - ax, dy = by - ay, dz = bz - az;
    // clip to the grid box
    let t0 = 0, t1 = 1; const o = [ax, ay, az], d = [dx, dy, dz];
    for (let a = 0; a < 3; a++) { if (Math.abs(d[a]) < 1e-9) { if (o[a] < m[a] || o[a] > M[a]) return 1; } else { let u = (m[a] - o[a]) / d[a], v = (M[a] - o[a]) / d[a]; if (u > v) { const s = u; u = v; v = s; } if (u > t0) t0 = u; if (v < t1) t1 = v; if (t0 > t1) return 1; } }
    const cell = [0, 0, 0], step = [0, 0, 0], tMax = [0, 0, 0], tDelta = [0, 0, 0];
    for (let a = 0; a < 3; a++) { const p = o[a] + d[a] * (t0 + 1e-6); cell[a] = Math.min(n[a] - 1, Math.max(0, Math.floor((p - m[a]) / c))); step[a] = d[a] > 0 ? 1 : -1; if (Math.abs(d[a]) < 1e-9) { tMax[a] = 1e9; tDelta[a] = 1e9; } else { const edge = m[a] + (cell[a] + (d[a] > 0 ? 1 : 0)) * c; tMax[a] = (edge - o[a]) / d[a]; tDelta[a] = c / Math.abs(d[a]); } }
    const P = this.p, I = this.i, tick = ++this.tick; let best = 1;
    for (let guard = 0; guard < 900; guard++) {
      const ci = (cell[0] * n[1] + cell[1]) * n[2] + cell[2];
      for (let k = this.start[ci]; k < this.start[ci + 1]; k++) {
        const t = this.list[k]; if (this.stamp[t] === tick) continue; this.stamp[t] = tick;
        const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, cc = I[t * 3 + 2] * 3;
        const e1x = P[b] - P[a], e1y = P[b + 1] - P[a + 1], e1z = P[b + 2] - P[a + 2], e2x = P[cc] - P[a], e2y = P[cc + 1] - P[a + 1], e2z = P[cc + 2] - P[a + 2];
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue;
        const inv = 1 / det, tx = ax - P[a], ty = ay - P[a + 1], tz = az - P[a + 2], u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
        const tt = (e2x * qx + e2y * qy + e2z * qz) * inv; if (tt >= 0 && tt < best) best = tt;
      }
      const a = tMax[0] < tMax[1] ? (tMax[0] < tMax[2] ? 0 : 2) : (tMax[1] < tMax[2] ? 1 : 2);
      if (best <= tMax[a] || tMax[a] > t1) break;
      cell[a] += step[a]; if (cell[a] < 0 || cell[a] >= n[a]) break; tMax[a] += tDelta[a];
    }
    return best;
  }
  // height of the first surface below (x, y, z) within `max` metres, or -Infinity
  down(x, y, z, max = 12) { const t = this.segment(x, y, z, x, y - max, z); return t < 1 ? y - t * max : -Infinity; }
}
