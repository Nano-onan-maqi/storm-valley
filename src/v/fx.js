// Effects: pooled particles (one draw call), the player's flame bolts (instanced, coloured by weapon level),
// lightning arcs, ground rings, and the coffee pickups enemies drop.
import * as THREE from 'three';
import { PAL, TUNE } from './config.js';
import { MAT } from './toon.js';
import { Geo, M, cyl } from './util.js';

export function createFx(G) {
  const MAXP = G.Q.particles, scene = G.scene;
  const pos = new Float32Array(MAXP * 3), col = new Float32Array(MAXP * 4), size = new Float32Array(MAXP);
  const P = Array.from({ length: MAXP }, () => ({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, s0: 1, s1: 1, r: 1, gr: 1, b: 1, a: 1 }));
  let head = 0;
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  pg.setAttribute('pcol', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  pg.setAttribute('psize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  pg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const pm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uScale: { value: 600 } },
    vertexShader: 'attribute vec4 pcol; attribute float psize; uniform float uScale; varying vec4 vC; void main() { vC = pcol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = psize * uScale / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec4 vC; void main() { vec2 d = gl_PointCoord - 0.5; float r = dot(d, d); if (r > 0.25 || vC.a <= 0.0) discard; vec3 c = vC.rgb * (r > 0.16 ? 0.82 : 1.0) * 2.4; gl_FragColor = vec4(c, vC.a);   // valley2: HDR — sparks and flashes carry light and bloom
      #include <colorspace_fragment>
    }`,
  });
  const points = new THREE.Points(pg, pm); points.frustumCulled = false; points.renderOrder = 5; scene.add(points);
  const tc = new THREE.Color();
  function spawn(x, y, z, vx, vy, vz, life, s0, s1, hex, a = 1, g = 0, drag = 0) {
    const i = head; head = (head + 1) % MAXP; const p = P[i]; tc.setHex(hex);
    p.life = p.max = life; p.vx = vx; p.vy = vy; p.vz = vz; p.g = g; p.drag = drag; p.s0 = s0; p.s1 = s1; p.r = tc.r; p.gr = tc.g; p.b = tc.b; p.a = a;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
  }
  const R = () => Math.random() * 2 - 1;
  const burst = {
    spark(p, c = PAL.bolt, n = 7) { for (let i = 0; i < n; i++) spawn(p.x, p.y, p.z, R() * 5, Math.random() * 5 + 1, R() * 5, 0.22 + Math.random() * 0.2, 0.2, 0.02, i % 2 ? c : 0xffffff, 1, 14, 2); },
    hit(p, c = PAL.bolt) { for (let i = 0; i < 9; i++) spawn(p.x, p.y, p.z, R() * 6, R() * 4 + 2, R() * 6, 0.25 + Math.random() * 0.15, 0.26, 0.03, i % 3 ? c : 0xffffff, 1, 10, 3); spawn(p.x, p.y, p.z, 0, 0, 0, 0.12, 0.9, 1.6, 0xffffff, 0.9); },
    poof(p, big = 1) {
      for (let i = 0; i < 20 * big; i++) { const a = Math.random() * 6.28, s = (2 + Math.random() * 3.5) * big; spawn(p.x + R() * 0.3, p.y + 0.4 + Math.random() * 1.3, p.z + R() * 0.3, Math.cos(a) * s, Math.random() * 2.5, Math.sin(a) * s, 0.5 + Math.random() * 0.35, (0.7 + Math.random() * 0.5) * big, 0.05, i % 4 === 0 ? 0xfff0b8 : 0xffffff, 1, -1.5, 3.2); }
      for (let i = 0; i < 16 * big; i++) spawn(p.x, p.y + 1.2, p.z, R() * 5 * big, 3 + Math.random() * 6, R() * 5 * big, 0.8 + Math.random() * 0.5, 0.2, 0.14, [PAL.orange, 0x4a78c8, 0xffd23f, 0xff5470, 0x7ccf4a][i % 5], 1, 16, 1.2);
    },
    dust(p, n = 3, c = 0xf3ead0) { for (let i = 0; i < n; i++) spawn(p.x + R() * 0.25, p.y + 0.1, p.z + R() * 0.25, R() * 1.2, 0.5 + Math.random() * 0.9, R() * 1.2, 0.35 + Math.random() * 0.25, 0.22, 0.55, c, 0.7, -0.5, 2.5); },
    splash(p) { for (let i = 0; i < 3; i++) spawn(p.x + R() * 0.5, p.y, p.z + R() * 0.5, R() * 2.4, 2 + Math.random() * 2.6, R() * 2.4, 0.45, 0.2, 0.05, i % 2 ? 0xffffff : 0xb8ecf5, 0.95, 12, 0.5); },
    muzzle(p, d, c) { for (let i = 0; i < 3; i++) spawn(p.x, p.y, p.z, d.x * 9 + R() * 2.4, d.y * 9 + R() * 2.4, d.z * 9 + R() * 2.4, 0.09 + Math.random() * 0.06, 0.36, 0.05, i ? c : 0xffffff, 1, 0, 6); },
    flash(p, s = 1) { spawn(p.x, p.y, p.z, 0, 0, 0, 0.16, 2.6 * s, 5.5 * s, 0xffffff, 0.95); spawn(p.x, p.y, p.z, 0, 0, 0, 0.28, 1.2 * s, 3.4 * s, 0xfff6c8, 0.7); },
    charge(p, c = 0xfff6c8, r = 0.9) { const a = Math.random() * 6.28; spawn(p.x + Math.cos(a) * r, p.y + R() * 0.6 * r, p.z + Math.sin(a) * r, -Math.cos(a) * 3.2 * r, 0, -Math.sin(a) * 3.2 * r, 0.26, 0.1 * r, 0.2 * r, c, 0.9); },
    heal(p) { for (let i = 0; i < 6; i++) spawn(p.x + R() * 0.5, p.y + 0.3 + Math.random(), p.z + R() * 0.5, 0, 1.6 + Math.random(), 0, 0.6, 0.18, 0.04, 0x8ff0a0, 0.95); },
    levelUp(p, c) { for (let i = 0; i < 28; i++) { const a = i / 28 * 6.28; spawn(p.x + Math.cos(a) * 1.2, p.y, p.z + Math.sin(a) * 1.2, Math.cos(a) * 2, 3 + Math.random() * 4, Math.sin(a) * 2, 0.7 + Math.random() * 0.3, 0.3, 0.04, i % 3 ? c : 0xffffff, 1, 3, 1); } },
    zap(p, c) { for (let i = 0; i < 8; i++) spawn(p.x, p.y, p.z, R() * 8, R() * 8, R() * 8, 0.16 + Math.random() * 0.1, 0.22, 0.02, i % 2 ? c : 0xffffff, 1, 0, 5); spawn(p.x, p.y, p.z, 0, 0, 0, 0.1, 1.4, 2.6, 0xffffff, 0.9); },
    orbPop(p) { for (let i = 0; i < 5; i++) spawn(p.x, p.y, p.z, R() * 3, R() * 3, R() * 3, 0.2, 0.2, 0.03, i % 2 ? 0xff8fa3 : 0xffffff, 1, 0, 3); },
    trail(p, c) { spawn(p.x, p.y, p.z, 0, 0, 0, 0.14, 0.22, 0.02, c, 0.8); },
  };

  // ---- flame bolts ----
  const MAXB = 56, bg = new THREE.SphereGeometry(0.17, 8, 6); bg.scale(1, 1, 4.4);
  const bolts = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), MAXB);
  const cores = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), MAXB);
  bolts.material.color.setScalar(3.2); cores.material.color.setScalar(7.0);   // valley2: HDR flame — the core burns out to white in the bloom
  bolts.frustumCulled = cores.frustumCulled = false; bolts.count = cores.count = 0; scene.add(bolts, cores);
  for (let i = 0; i < MAXB; i++) { bolts.setColorAt(i, tc.setHex(PAL.bolt)); cores.setColorAt(i, tc.setHex(PAL.boltCore)); }
  const B = Array.from({ length: MAXB }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, dmg: 1, c: PAL.bolt, core: PAL.boltCore }));
  const dm = new THREE.Object3D(), tmp = new THREE.Vector3(), prev = new THREE.Vector3();
  function fire(origin, dir, w) {
    const b = B.find((x) => !x.on); if (!b) return;
    b.on = true; b.p.copy(origin); b.v.copy(dir).multiplyScalar(w.speed); b.life = TUNE.player.boltLife; b.dmg = w.dmg; b.c = w.color; b.core = w.core; b.s = 0.85 + w.dmg * 0.3;
    burst.muzzle(origin, dir, w.color);
  }

  // ---- lightning: jagged segments that live for a few frames ----
  const MAXZ = 260, zg = new THREE.BoxGeometry(1, 1, 1); zg.translate(0, 0, 0.5);
  const zaps = new THREE.InstancedMesh(zg, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), MAXZ); zaps.frustumCulled = false; zaps.count = 0; zaps.renderOrder = 5; scene.add(zaps); zaps.material.color.setScalar(7.0);   // valley2: HDR lightning
  const Z = []; // { a, b, w, c, t }
  // valley2: a thin white-hot core inside a violet sheath (the bloom does the glow), kinked more in the middle, with a few
  // short forks that taper off — drawn additive so it never reads as a solid ribbon
  function arc(a, b, color) {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length(), n = Math.max(6, Math.min(14, Math.round(len / 1.5))), pts = [a.clone()];
    const up = Math.abs(d.y) > 0.9 * len ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), s1 = new THREE.Vector3().crossVectors(d, up).normalize(), s2 = new THREE.Vector3().crossVectors(d, s1).normalize();
    for (let i = 1; i < n; i++) { const k = Math.sin(Math.PI * i / n) * len * 0.075 + 0.12; pts.push(a.clone().addScaledVector(d, i / n + R() * 0.25 / n).addScaledVector(s1, R() * k).addScaledVector(s2, R() * k)); }
    pts.push(b.clone());
    const seg = (p, q, w, t) => { Z.push({ a: p, b: q, w: w * 2.6, c: 0x6a3cff, t }); Z.push({ a: p, b: q, w, c: 0xffffff, t }); };
    for (let i = 0; i < n; i++) seg(pts[i], pts[i + 1], 0.075, 0.2 + Math.random() * 0.08);
    for (let f = 0; f < 3; f++) { let p = pts[1 + Math.floor(Math.random() * (n - 1))]; const dir = d.clone().normalize().addScaledVector(s1, R() * 1.6).addScaledVector(s2, R() * 1.6).normalize(), fl = len * (0.1 + Math.random() * 0.16) / 3;
      for (let j = 0; j < 3; j++) { const q = p.clone().addScaledVector(dir, fl).addScaledVector(s1, R() * fl * 0.5).addScaledVector(s2, R() * fl * 0.5); seg(p, q, 0.05 - j * 0.012, 0.13 + Math.random() * 0.06); p = q; } }
    burst.zap(b, color);
  }

  // ---- ground rings ----
  const rings = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.visible = false; m.userData = { t: 0, d: 1, s: 1 }; m.renderOrder = 4; scene.add(m); return m; });
  let ri = 0;
  function ring(p, s = 2.5, d = 0.35, color = 0xffffff) { const m = rings[ri++ % rings.length]; m.position.set(p.x, p.y + 0.08, p.z); m.material.color.setHex(color); m.userData.t = 0; m.userData.d = d; m.userData.s = s; m.visible = true; }

  // ---- pickups: a cup of coffee restores some 神秘感 ----
  const cupGeo = (() => { const g = new Geo(); g.add(cyl(0.2, 0.15, 0.4, 10), M(0, 0, 0), (p) => (Math.abs(p.y) < 0.09 ? PAL.orange : 0xffffff)); g.add(cyl(0.215, 0.215, 0.05, 10), M(0, 0.22, 0), 0x6a4a3a); return g.build(); })();
  const cups = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(cupGeo, MAT.vc); m.visible = false; m.userData = { t: 0 }; m.scale.setScalar(1.6); scene.add(m); return m; });
  function drop(p) { const m = cups.find((c) => !c.visible); if (!m) return; m.position.set(p.x, Math.max(p.y + 1.2, G.world.heightAt(p.x, p.z) + 1.4), p.z); m.userData.t = 0; m.visible = true; }

  let trail = 0;
  function update(dt) {
    let n = 0; trail += dt; const doTrail = trail > 0.03; if (doTrail) trail = 0;
    for (const b of B) {
      if (!b.on) continue;
      prev.copy(b.p); b.p.addScaledVector(b.v, dt); b.life -= dt;
      let dead = b.life <= 0;
      const e = G.enemies.hitSegment(prev, b.p);
      if (e) { const far = (TUNE.player.boltLife - b.life) * b.v.length() > 36; G.enemies.damage(e.enemy, far ? b.dmg * 0.4 : b.dmg, b.v, e.point); burst.hit(e.point, b.c); dead = true; }   // the flame thins out past ~36 m
      else {
        const t = G.world.col.segment(prev.x, prev.y, prev.z, b.p.x, b.p.y, b.p.z);
        if (t < 1) { tmp.copy(prev).lerp(b.p, t); burst.spark(tmp, b.c); dead = true; }
      }
      if (dead) { b.on = false; continue; }
      if (doTrail) burst.trail(b.p, b.c);
      dm.position.copy(b.p); tmp.copy(b.p).add(b.v); dm.lookAt(tmp); dm.scale.setScalar(b.s); dm.updateMatrix(); bolts.setMatrixAt(n, dm.matrix); bolts.setColorAt(n, tc.setHex(b.c));
      dm.scale.setScalar(0.55 * b.s); dm.updateMatrix(); cores.setMatrixAt(n, dm.matrix); cores.setColorAt(n, tc.setHex(b.core)); n++;
    }
    bolts.count = cores.count = n; bolts.instanceMatrix.needsUpdate = cores.instanceMatrix.needsUpdate = true; bolts.instanceColor.needsUpdate = cores.instanceColor.needsUpdate = true;
    // lightning
    let zn = 0;
    for (let i = Z.length - 1; i >= 0; i--) { const z = Z[i]; z.t -= dt; if (z.t <= 0) { Z.splice(i, 1); continue; } if (zn >= MAXZ) continue;
      dm.position.copy(z.a); dm.lookAt(z.b); const k = Math.min(1, z.t / 0.12) * (0.75 + 0.5 * Math.random()); dm.scale.set(z.w * k, z.w * k, z.a.distanceTo(z.b)); dm.updateMatrix(); zaps.setMatrixAt(zn, dm.matrix); zaps.setColorAt(zn, tc.setHex(z.c)); zn++; }
    zaps.count = zn; zaps.instanceMatrix.needsUpdate = true; if (zaps.instanceColor) zaps.instanceColor.needsUpdate = true;
    // particles
    for (let i = 0; i < MAXP; i++) {
      const p = P[i]; if (p.life <= 0) { if (size[i] !== 0) { size[i] = 0; col[i * 4 + 3] = 0; } continue; }
      p.life -= dt; const k = 1 - Math.max(0, p.life) / p.max, dr = Math.max(0, 1 - p.drag * dt);
      p.vx *= dr; p.vz *= dr; p.vy = p.vy * dr - p.g * dt;
      pos[i * 3] += p.vx * dt; pos[i * 3 + 1] += p.vy * dt; pos[i * 3 + 2] += p.vz * dt;
      size[i] = p.s0 + (p.s1 - p.s0) * k; col[i * 4] = p.r; col[i * 4 + 1] = p.gr; col[i * 4 + 2] = p.b; col[i * 4 + 3] = p.a * (k > 0.6 ? (1 - k) / 0.4 : 1);
      if (p.life <= 0) { size[i] = 0; col[i * 4 + 3] = 0; }
    }
    pg.attributes.position.needsUpdate = pg.attributes.pcol.needsUpdate = pg.attributes.psize.needsUpdate = true;
    pm.uniforms.uScale.value = G.renderer.domElement.height / (2 * Math.tan(G.camera.fov * Math.PI / 360));
    for (const m of rings) { if (!m.visible) continue; const u = m.userData; u.t += dt; const k = u.t / u.d; if (k >= 1) { m.visible = false; continue; } m.scale.setScalar(0.3 + u.s * (1 - (1 - k) * (1 - k))); m.material.opacity = 0.85 * (1 - k); }
    // pickups: bob, spin, drift to the player when close
    const pl = G.player;
    for (const m of cups) { if (!m.visible) continue; const u = m.userData; u.t += dt; m.rotation.y += dt * 2.4; m.position.y += Math.sin(u.t * 3) * dt * 0.3;
      const d = m.position.distanceTo(pl.pos);
      if (d < 7 && pl.alive) m.position.lerp(pl.pos, Math.min(1, dt * (d < 3 ? 9 : 2.5)));
      if (d < 1.7 && pl.alive && G.state === 'play') { m.visible = false; pl.heal(TUNE.player.pickupHeal); pl.stats.pickups++; G.ui.float('咖啡 +' + TUNE.player.pickupHeal, pl.pos, 'good'); G.audio.sfx.pickup(); }
      else if (u.t > 30) m.visible = false; }
  }
  function clear() { for (const b of B) b.on = false; bolts.count = cores.count = 0; Z.length = 0; zaps.count = 0; for (const m of cups) m.visible = false; }
  return { burst, fire, arc, ring, drop, update, clear, spawn };
}
