// 敌人 — the 李四维 crew, their camera drones, and (in boss.js) Tim. They want one thing: a photo of us.
// They take turns: only a couple hold an "attack token" at once. A token holder raises the camera (the
// telegraph), then fires. Getting shot during the wind-up spoils the photo.
//   定焦 prime: runs in, flash cone.   长焦 tele: long focus line.   航拍机 drone: flies, fires slow flash orbs.
// This module also owns hit confirmation: every hit answers with a flash, a number, a sound and a marker.
import * as THREE from 'three';
import { TUNE, PAL } from './config.js';
import { MAT, setOutlines, scaleOutlines } from './toon.js';
import { makeLee, makeCamDrone, walkPose } from './figure.js';
import { clamp, damp, dampAngle, angDiff, lerp } from './util.js';
import { createBoss } from './boss.js';

const QUIPS = ['看镜头！', '别动别动', '就拍一张', '这条能火', '素材有了', '笑一个', '再来一条', '保持住'];
const DOWN = ['收工！', '没电了…', '过曝了', '卡满了', '我先撤', '镜头盖没开'];

export function createEnemies(G) {
  const E = TUNE.enemy, H = E.scale, PR = TUNE.player.radius, scene = G.scene, col = G.world.col, list = [];   // H: the crew are life-size, we are a small drone
  const v = new THREE.Vector3(), w = new THREE.Vector3(), lens = new THREE.Vector3(), chest = new THREE.Vector3(), tc = new THREE.Color();
  let grantWait = 0, serial = 0, lastDrop = -99;
  const api = { list, alive: 0, defeated: 0, total: 0, tokens: E.tokens, boss: null, lastHit: null };

  // ---- flash orbs: slow, bright, dodgeable ----
  const MAXO = 64, orbs = Array.from({ length: MAXO }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, dmg: 9, r: 0.34 }));
  const orbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vC; varying float vF; void main() { vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal); vF = abs(dot(n, normalize(-mv.xyz))); vC = vec3(1.0);\n#ifdef USE_INSTANCING_COLOR\n vC = instanceColor;\n#endif\n gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vC; varying float vF; void main() { gl_FragColor = vec4(vC * pow(clamp(vF, 0.001, 1.0), 1.7) * 3.4, 1.0); }' }), MAXO * 2); orbMesh.setColorAt(0, new THREE.Color(1, 1, 1)); orbMesh.renderOrder = 5; orbMesh.frustumCulled = false; orbMesh.count = 0; scene.add(orbMesh);
  const dm = new THREE.Object3D(), prev = new THREE.Vector3();
  api.orb = (from, dir, speed, dmg, r = 0.34) => { const o = orbs.find((x) => !x.on); if (!o) return; o.on = true; o.p.copy(from); o.v.copy(dir).multiplyScalar(speed); o.life = 5; o.dmg = dmg; o.r = r; };
  function updateOrbs(dt) {
    const P = G.player; let n = 0;
    for (const o of orbs) {
      if (!o.on) continue; prev.copy(o.p); o.p.addScaledVector(o.v, dt); o.life -= dt;
      let dead = o.life <= 0 || col.segment(prev.x, prev.y, prev.z, o.p.x, o.p.y, o.p.z) < 1;
      if (!dead && P.alive && G.state === 'play') { const d = Math.hypot(o.p.x - P.pos.x, o.p.y - (P.pos.y + P.chestY), o.p.z - P.pos.z); if (d < o.r + PR + 0.22) { if (P.damage(o.dmg, o.p)) G.ui.float('咔嚓！', P.pos, 'bad'); dead = true; } }
      if (dead) { o.on = false; G.fx.burst.orbPop(o.p); continue; }
      const pulse = 1 + Math.sin(G.time * 22 + n) * 0.12;
      dm.position.copy(o.p); dm.rotation.set(0, 0, 0); dm.scale.setScalar(o.r * 1.9 * pulse); dm.updateMatrix(); orbMesh.setMatrixAt(n, dm.matrix); orbMesh.setColorAt(n, tc.setHex(0xff7a9a)); n++;
      dm.scale.setScalar(o.r * 0.95); dm.updateMatrix(); orbMesh.setMatrixAt(n, dm.matrix); orbMesh.setColorAt(n, tc.setHex(0xffffff)); n++;
    }
    orbMesh.count = n; orbMesh.instanceMatrix.needsUpdate = true; if (orbMesh.instanceColor) orbMesh.instanceColor.needsUpdate = true;
  }

  function make(type) {
    const air = type === 'drone', rig = air ? makeCamDrone() : makeLee(type), cfg = E[type], sc = air ? 1 : H;
    const e = { type, cfg, rig, air, sc, pos: new THREE.Vector3(), vel: new THREE.Vector3(), facing: 0, hp: cfg.hp, hpMax: cfg.hp, alive: false, state: 'idle', t: 0, token: false, wait: 0, cool: 0,
      cy: air ? 0 : 1.12 * sc, hitR: air ? 0.8 : 0.62 * sc, hits: air ? [[0, 0.8]] : [[1.62 * sc, 0.34 * sc], [1.15 * sc, 0.5 * sc], [0.5 * sc, 0.5 * sc]], tagY: air ? 0.9 : 2.12 * sc,
      strafe: 1, strafeT: 0, ring: 10, alt: 3, phase: Math.random() * 6, raise: 0, windDamage: 0, aim: new THREE.Vector3(0, 0, 1), aimYaw: 0, flashT: 0, hitT: 0, attackId: 0, name: '', quipT: 2 + Math.random() * 6, parts: [], leash: null, dmgAcc: 0, dmgT: 0, shots: 0, windAt: 0 };
    rig.root.traverse((o) => { if (o.isMesh && o.material === MAT.vc) e.parts.push(o); });
    if (type === 'prime') {
      const g = new THREE.CircleGeometry(cfg.range, 20, Math.PI / 2 - cfg.cone, cfg.cone * 2); g.rotateX(Math.PI / 2);
      e.zone = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xd81e2c, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }));
      e.fill = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xff7a1f, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
      e.zone.renderOrder = 2; e.fill.renderOrder = 3;
    } else {
      const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0, 0.5);
      e.zone = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xff5a7a, transparent: true, opacity: 0.5, depthWrite: false, fog: false }));
      e.fill = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 24), new THREE.MeshBasicMaterial({ color: 0xff5a7a, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })); e.fill.rotation.x = -Math.PI / 2;
      e.zone.renderOrder = 3; e.fill.renderOrder = 3;
    }
    e.zone.visible = e.fill.visible = false; e.zone.frustumCulled = e.fill.frustumCulled = false; scene.add(e.zone, e.fill);
    rig.root.visible = false; scene.add(rig.root);
    if (sc !== 1) { scaleOutlines(rig.root, sc * 0.6); rig.shadow.scale.setScalar(0.48); }
    setOutlines(rig.root, G.quality.outline); e.blob = !G.quality.shadow;
    list.push(e); return e;
  }
  // def: [type, x, z, y?]  (y: foot height for the crew indoors, flying height for drones)
  function spawn(def, lv) {
    const [type, x, z, y] = def;
    let e = list.find((o) => !o.alive && o.state === 'idle' && o.type === type); if (!e) e = make(type);
    const k = lv && lv.hpScale || 1;
    if (e.air) e.pos.set(x, y ?? col.ground(x, z) + 7, z); else e.pos.set(x, col.ground(x, z, y === undefined ? 1e9 : y + 0.4), z);
    e.vel.set(0, 0, 0); e.hpMax = Math.round(e.cfg.hp * k); e.hp = e.hpMax; e.alive = true; e.state = 'spawn'; e.t = 0; e.token = false; e.wait = Math.random() * 1.5; e.cool = 0.5 + Math.random() * 1.2;
    e.ring = lerp(e.cfg.ring[0], e.cfg.ring[1], Math.random()); e.alt = 2 + Math.random() * 3.5; e.strafe = Math.random() < 0.5 ? -1 : 1; e.strafeT = 1 + Math.random() * 2; e.raise = 0; e.flashT = 0; e.hitT = 0; e.windDamage = 0; e.dmgAcc = 0;
    e.leash = def[4] === 0 ? null : def[4] || (lv && (e.air ? lv.air : lv.leash)) || null;   // def[4] = 0: free to follow anywhere
    e.name = (e.air ? '航拍机 ' : '李四维 ') + String(++serial).padStart(2, '0') + (type === 'tele' ? ' · 长焦' : '');
    e.facing = Math.atan2(G.player.pos.x - x, G.player.pos.z - z); e.rig.root.visible = true; e.rig.root.scale.setScalar(0.01 * e.sc); e.rig.root.rotation.set(0, e.facing, 0);
    api.alive++; api.total++;
    G.fx.burst.poof(e.air ? e.pos : v.set(x, e.pos.y, z), e.air ? 1 : 1.8); G.audio.sfx.pop(e.pos);
    return e;
  }
  api.spawnBatch = (defs, lv) => defs.forEach((d) => spawn(d, lv));
  const boss = createBoss(G, api);
  api.spawnBoss = (x, y, z, opt) => { const e = boss.spawn(x, y, z, opt); if (!list.includes(e)) list.push(e); api.boss = e; api.alive++; api.total++; return e; };
  api.clearOrbs = () => { for (const o of orbs) { if (o.on) G.fx.burst.orbPop(o.p); o.on = false; } orbMesh.count = 0; };
  api.reset = () => { for (const e of list) { e.alive = false; e.state = 'idle'; e.token = false; e.rig.root.visible = false; if (e.zone) e.zone.visible = e.fill.visible = false; } boss.hide(); for (const o of orbs) o.on = false; orbMesh.count = 0; api.alive = 0; api.defeated = 0; api.total = 0; api.boss = null; serial = 0; grantWait = 1.2; };
  api.prewarm = (on) => {
    if (on && !list.length) { for (let i = 0; i < 6; i++) make('prime'); for (let i = 0; i < 3; i++) make('tele'); for (let i = 0; i < 4; i++) make('drone'); list.push(boss.entity); }
    list.forEach((e, i) => { e.rig.root.visible = on; if (e.zone) e.zone.visible = e.fill.visible = on; if (on) { e.rig.root.position.set(50 + i * 5, G.world.LAY.plateau.y + (e.air ? 3 : 0), -100); if (e.zone) { e.zone.position.copy(e.rig.root.position); e.fill.position.copy(e.rig.root.position); } e.parts[0].material = MAT.flash; } else e.parts[0].material = MAT.vc; });
    boss.prewarm(on); if (on) { api.orb(v.set(80, 14, -100), w.set(0, 0, 1), 1, 1); updateOrbs(0); } else { for (const o of orbs) o.on = false; orbMesh.count = 0; }
  };
  api.setQuality = (q) => { for (const e of list) { setOutlines(e.rig.root, q.outline); e.blob = !q.shadow; } };

  // bolt vs. enemy: segment against each enemy's hit spheres
  api.hitSegment = (a, b) => {
    let best = null, bt = 2; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dy * dy + dz * dz || 1e-9;
    for (const e of list) {
      if (!e.alive || e.state === 'spawn' || e.untouchable) continue;
      for (const [hy, hr] of e.hits) {
        const cx = e.pos.x, cy = e.pos.y + hy, cz = e.pos.z, t = clamp(((cx - a.x) * dx + (cy - a.y) * dy + (cz - a.z) * dz) / l2, 0, 1), px = a.x + dx * t, py = a.y + dy * t, pz = a.z + dz * t;
        if ((px - cx) ** 2 + (py - cy) ** 2 + (pz - cz) ** 2 < hr * hr && t < bt) { bt = t; best = { enemy: e, point: new THREE.Vector3(px, py, pz) }; }
      }
    }
    return best;
  };

  // ---- damage and hit confirmation ----
  api.damage = (e, n, dir, point, viaLightning = false) => {
    if (!e.alive || e.untouchable) return;
    const P = G.player; if (e.weakT > 0) n *= 1.5; if (e.type === 'boss') n = boss.gate(n);
    e.hp -= n; e.hitT = 0.09; for (const m of e.parts) m.material = MAT.flash;
    if (dir && e.type !== 'boss') { const l = Math.hypot(dir.x, dir.z) || 1; e.vel.x += dir.x / l * 1.6; e.vel.z += dir.z / l * 1.6; }
    // confirmation, all in the frame the hit lands: sound (pitch climbs with the combo), marker, number, rumble
    if (!viaLightning) P.stats.hits++;
    P.combo++; P.comboT = 1.3; if (P.combo > P.stats.maxCombo) P.stats.maxCombo = P.combo;
    const at = point || v.set(e.pos.x, e.pos.y + e.cy, e.pos.z);
    G.audio.sfx.hit(at, P.combo); G.ui.hitMarker(e.hp <= 0, P.combo); G.input.rumble(0.25, 40);
    e.dmgAcc += n; if (G.time - e.dmgT > 0.16 || e.hp <= 0) { G.ui.float('-' + (Math.round(e.dmgAcc * 10) / 10), at, e.weakT > 0 ? 'dmg crit' : 'dmg'); e.dmgAcc = 0; e.dmgT = G.time; }
    api.lastHit = { t: G.time, frame: G.frame, type: e.type };
    if (e.type === 'boss') { boss.onDamage(e, n); if (e.hp <= 0) kill(e); return; }
    if (e.state === 'windup') { e.windDamage += n; if (e.windDamage >= e.cfg.interrupt && e.hp > 0) { release(e); e.state = 'stagger'; e.t = 0; e.cool = 1.4; G.ui.float('拍糊了', head(e), 'warn'); G.audio.sfx.spoil(e.pos); } }
    if (e.hp <= 0) kill(e);
  };
  function kill(e) {
    const P = G.player;
    release(e); e.alive = false; e.state = 'dead'; e.t = 0; api.alive--; api.defeated++;
    const at = v.set(e.pos.x, e.pos.y + (e.air ? 0 : 0.2 * e.sc), e.pos.z);
    G.fx.burst.poof(at, e.type === 'boss' ? 2.4 : e.air ? 1 : 2); G.fx.ring(at, e.type === 'boss' ? 9 : 3 * (e.sc || 1), 0.4, 0xfff0b8); G.audio.sfx.defeat(e.pos);
    G.ui.float(e.type === 'boss' ? '这条过了！' : e.air ? '信号丢失' : DOWN[Math.floor(Math.random() * DOWN.length)], e.air || e.type === 'boss' ? at : head(e), 'down');
    P.addKill(); P.heal(TUNE.player.healOnDefeat); G.move.shake(0.22); G.input.rumble(0.7, 140); G.hitStop = 0.07;
    // coffee: sometimes, and always when things look bad
    if (e.type !== 'boss' && (Math.random() < 0.3 || (P.hp < 40 && G.time - lastDrop > 6))) { lastDrop = G.time; G.fx.drop(at); }
    G.game.onEnemyDown(e);
  }
  api.kill = kill;
  // where a label over a figure's head goes (ui.float lifts text 2.25 m, right for a 1.8 m person)
  const hv = new THREE.Vector3(), head = (e) => hv.set(e.pos.x, e.pos.y + (e.tagY || 2.1) - 2.1, e.pos.z);
  function release(e) { if (e.token) { e.token = false; grantWait = Math.max(grantWait, E.grantGap); } if (e.zone) e.zone.visible = e.fill.visible = false; }
  api.release = release;

  // lightning: strike the target, then arc to the nearest others
  api.lightning = (from, target, cfg) => {
    const c = G.player.weapon().color; let prevP = from.clone(), cur = target, dmg = cfg.dmg; const done = new Set();
    for (let i = 0; i < cfg.chain && cur; i++) {
      done.add(cur); const to = new THREE.Vector3(cur.pos.x, cur.pos.y + cur.cy, cur.pos.z); G.fx.arc(prevP, to, c); api.damage(cur, dmg, null, to, true);
      prevP = to; dmg *= 0.6; let next = null, bd = cfg.reach;
      for (const e of list) { if (!e.alive || done.has(e) || e.untouchable || e.state === 'spawn') continue; const d = Math.hypot(e.pos.x - to.x, e.pos.y + e.cy - to.y, e.pos.z - to.z); if (d < bd) { bd = d; next = e; } }
      cur = next;
    }
    G.audio.sfx.thunder(target.pos);
  };

  const aimPoint = (out) => out.set(G.player.pos.x, G.player.pos.y + G.player.chestY, G.player.pos.z);
  function hasSight(e) { e.rig.lens.getWorldPosition(lens); aimPoint(chest); return col.segment(lens.x, lens.y, lens.z, chest.x, chest.y, chest.z, true) >= 0.999; }
  function steer(e, tx, tz, speed, dt, k = 8) {
    const dx = tx - e.pos.x, dz = tz - e.pos.z, l = Math.hypot(dx, dz) || 1, s = Math.min(speed, l * 4), a = 1 - Math.exp(-k * dt);
    e.vel.x += (dx / l * s - e.vel.x) * a; e.vel.z += (dz / l * s - e.vel.z) * a;
  }

  api.update = (dt) => {
    const P = G.player, playing = G.state === 'play' && P.alive;
    grantWait -= dt;
    let holders = 0; for (const e of list) if (e.alive && e.token) holders++;
    if (playing && holders < api.tokens && grantWait <= 0) {
      let pick = null;
      for (const e of list) {
        if (!e.alive || e.token || e.state !== 'circle' || e.cool > 0 || e.type === 'boss') continue;
        const d = Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z); if (d > e.cfg.engage) continue;
        if (!pick || e.wait > pick.wait) pick = e;
      }
      if (pick) { pick.token = true; pick.wait = 0; pick.state = pick.type === 'prime' ? 'advance' : 'windup'; pick.t = 0; pick.windDamage = 0; pick.attackId++; grantWait = E.grantGap * (0.8 + Math.random() * 0.5); if (pick.state === 'windup') startWindup(pick); }
    }
    for (const e of list) {
      if (e.state === 'idle') continue;
      e.t += dt; if (e.hitT > 0) { e.hitT -= dt; if (e.hitT <= 0) for (const m of e.parts) m.material = MAT.vc; }
      if (e.flashT > 0) e.flashT -= dt;
      if (e.type === 'boss') { boss.update(e, dt, playing); continue; }
      if (e.air) updateDrone(e, dt, playing); else updateCrew(e, dt, playing);
    }
    updateOrbs(dt);
  };

  function updateCrew(e, dt, playing) {
    const P = G.player, r = e.rig, cfg = e.cfg, dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, dist = Math.hypot(dx, dz) || 0.001, toYaw = Math.atan2(dx, dz);
    let wantRaise = 0;
    if (e.state === 'dead') {
      const k = e.t / 0.45; r.root.rotation.y += dt * 16; r.root.scale.setScalar(Math.max(0.01, 1 - k) * e.sc); r.root.position.y = e.pos.y + k * 1.1 * e.sc;
      if (k >= 1) { e.state = 'idle'; r.root.visible = false; r.root.scale.setScalar(e.sc); }
      return;
    }
    if (e.state === 'spawn') {
      const k = clamp(e.t / 0.5, 0, 1), s = k < 0.7 ? k / 0.7 * 1.15 : lerp(1.15, 1, (k - 0.7) / 0.3); r.root.scale.setScalar(s * e.sc); e.vel.set(0, 0, 0);
      if (k >= 1) { e.state = 'circle'; e.t = 0; }
    } else if (e.state === 'circle') {
      e.wait += dt; e.cool -= dt; e.strafeT -= dt; if (e.strafeT <= 0) { e.strafe *= -1; e.strafeT = 1.6 + Math.random() * 2.6; }
      if (!playing) steer(e, e.pos.x, e.pos.z, 0, dt);
      else {
        const far = dist > e.ring + 7 * H, radial = clamp((dist - e.ring) * 0.9, -cfg.run * 0.8, far ? cfg.run : cfg.run * 0.6), tan = far ? 0.4 : cfg.strafe * e.strafe;
        const nx = dx / dist, nz = dz / dist, a = 1 - Math.exp(-6 * dt);
        e.vel.x += (nx * radial - nz * tan - e.vel.x) * a; e.vel.z += (nz * radial + nx * tan - e.vel.z) * a;
      }
      e.facing = dampAngle(e.facing, toYaw, 8, dt);
      e.quipT -= dt; if (e.quipT <= 0 && dist < 50 && playing) { e.quipT = 7 + Math.random() * 9; G.ui.float(QUIPS[Math.floor(Math.random() * QUIPS.length)], head(e), 'quip'); }
    } else if (e.state === 'advance') {
      if (!playing) { release(e); e.state = 'circle'; }
      else {
        steer(e, P.pos.x, P.pos.z, cfg.charge, dt, 7); e.facing = dampAngle(e.facing, toYaw, 10, dt); wantRaise = 0.35;
        if (dist < cfg.close) { e.state = 'windup'; e.t = 0; startWindup(e); }
        else if (e.t > 3.6) { if (dist < cfg.range * 0.8) { e.state = 'windup'; e.t = 0; startWindup(e); } else { release(e); e.state = 'circle'; e.cool = 0.6; } }
      }
    } else if (e.state === 'windup') {
      steer(e, e.pos.x, e.pos.z, 0, dt, 12); wantRaise = 1;
      const left = cfg.windup - e.t, k = clamp(e.t / cfg.windup, 0, 1);
      if (left > cfg.lock) { e.aimYaw = dampAngle(e.aimYaw, toYaw, e.type === 'tele' ? 9 : 7, dt); e.aimPitchY = P.pos.y + P.chestY; e.aimHd = dist; }
      e.facing = e.aimYaw;
      showTelegraph(e, k, left <= cfg.lock);
      if (Math.random() < dt * 30) { r.lens.getWorldPosition(lens); G.fx.burst.charge(lens); }
      if (!playing) { release(e); e.state = 'circle'; }
      else if (left <= 0) { fireFlash(e, dist); e.state = 'recover'; e.t = 0; }
    } else if (e.state === 'recover') {
      steer(e, e.pos.x, e.pos.z, 0, dt, 10); wantRaise = e.t < 0.25 ? 1 : 0.5;
      if (e.t < 0.18) { e.zone.visible = e.fill.visible = true; e.zone.material.opacity = e.fill.material.opacity = 0.9 * (1 - e.t / 0.18); if (e.type === 'prime') e.fill.material.color.setHex(0xffffff); } else e.zone.visible = e.fill.visible = false;
      if (e.t >= E.recover) { release(e); e.state = 'circle'; e.t = 0; e.cool = 1.2 + Math.random() * 1.3; if (e.type === 'prime') e.fill.material.color.setHex(0xff7a1f); }
    } else if (e.state === 'stagger') {
      steer(e, e.pos.x, e.pos.z, 0, dt, 5); wantRaise = 0.2;
      if (e.t >= 0.55) { e.state = 'circle'; e.t = 0; }
    }
    for (const o of list) { if (o === e || !o.alive || o.air) continue; const ax = e.pos.x - o.pos.x, az = e.pos.z - o.pos.z, d2 = ax * ax + az * az; if (d2 < 3.2 * H * H && d2 > 1e-4) { const d = Math.sqrt(d2), f = (1.8 * H - d) * 3.5; e.vel.x += ax / d * f * dt * 6; e.vel.z += az / d * f * dt * 6; } }
    const ox = e.pos.x, oz = e.pos.z;
    e.pos.x += e.vel.x * dt; e.pos.z += e.vel.z * dt;
    if (col.resolve(e.pos, 0.4 * H, e.pos.y, 0.95 * H, 1.6 * H) && e.state === 'circle') e.strafeT -= dt * 3;
    if (e.leash) { const L = e.leash; if (e.pos.x < L.x0 || e.pos.x > L.x1 || e.pos.z < L.z0 || e.pos.z > L.z1) { e.pos.x = clamp(e.pos.x, L.x0, L.x1); e.pos.z = clamp(e.pos.z, L.z0, L.z1); e.strafeT -= dt * 3; } }
    const g = col.ground(e.pos.x, e.pos.z, e.pos.y + 0.3); e.pos.y = g - e.pos.y > 0.25 ? damp(e.pos.y, g, 20, dt) : Math.max(g, e.pos.y - 14 * H * dt);
    const spd = Math.hypot(e.pos.x - ox, e.pos.z - oz) / Math.max(dt, 1e-4);
    r.root.position.copy(e.pos); r.root.rotation.y = e.facing; if (e.state !== 'spawn') r.root.scale.setScalar(e.sc);
    r.shadow.visible = !!e.blob || G.player.indoor;
    const strides = spd / H; e.phase += strides * dt * 2.6; const amt = clamp(strides / 2, 0, 1); walkPose(r, e.phase, amt, clamp((strides - 3) / 3, 0, 1));   // a big figure covers ground with long, slow strides
    e.raise = damp(e.raise, wantRaise, 12, dt);
    // tilt the camera up at a flying target
    const elev = clamp(Math.atan2(P.pos.y + P.chestY - (e.pos.y + 1.4 * H), dist), -0.3, 1.1) * e.raise;
    const up = e.raise, shake = e.state === 'windup' ? Math.sin(e.t * 46) * 0.012 * clamp(e.t / cfg.windup, 0, 1) : 0;
    r.cam.position.set(shake, lerp(0.3, 0.76, up), lerp(0.36, 0.33, up)); r.cam.rotation.x = lerp(0.25, -elev, up);
    r.armL.rotation.set(lerp(-0.95, -1.75 - elev * 0.5, up), 0, -0.42); r.armR.rotation.set(lerp(-0.95, -1.75 - elev * 0.5, up), 0, 0.42);
    r.head.rotation.x = e.state === 'recover' && e.t > 0.25 ? 0.35 : -elev * 0.6; r.body.rotation.x = e.state === 'stagger' ? -0.3 * (1 - e.t / 0.55) : 0.05 * amt - elev * 0.15;
    r.body.rotation.z = e.state === 'stagger' ? Math.sin(e.t * 30) * 0.12 : 0;
    const glow = e.state === 'windup' ? 0.6 + clamp(e.t / cfg.windup, 0, 1) * 1.2 : e.flashT > 0 ? 2.4 : 0.5;
    r.flash.scale.setScalar(glow > 1 ? 1 + (glow - 1) * 0.9 : 1); r.flash.material.color.setHex(glow > 1.5 ? 0xffffff : PAL.flash);
  }

  function updateDrone(e, dt, playing) {
    const P = G.player, r = e.rig, cfg = e.cfg, dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, dy = P.pos.y + P.chestY - e.pos.y, dist = Math.hypot(dx, dz) || 0.001, toYaw = Math.atan2(dx, dz);
    for (const ro of r.rotors) ro.rotation.y += dt * 40;
    if (e.state === 'dead') {
      const k = e.t / 0.6; r.root.rotation.y += dt * 14; r.tilt.rotation.z += dt * 9; e.pos.y -= dt * (2 + k * 9); r.root.position.copy(e.pos); r.root.scale.setScalar(Math.max(0.01, 1 - k * k));
      if (k >= 1) { e.state = 'idle'; r.root.visible = false; r.root.scale.setScalar(1); r.tilt.rotation.set(0, 0, 0); }
      return;
    }
    const a = 1 - Math.exp(-4 * dt); let tx = 0, ty = 0, tz = 0, blink = 0;
    if (e.state === 'spawn') { const k = clamp(e.t / 0.5, 0, 1); r.root.scale.setScalar(k); if (k >= 1) { e.state = 'circle'; e.t = 0; } }
    else if (e.state === 'circle') {
      e.wait += dt; e.cool -= dt; e.strafeT -= dt; if (e.strafeT <= 0) { e.strafe *= -1; e.strafeT = 1.5 + Math.random() * 2.5; e.alt = 1.5 + Math.random() * 4; }
      if (playing) { const radial = clamp((dist - e.ring) * 0.8, -cfg.run, cfg.run), nx = dx / dist, nz = dz / dist; tx = nx * radial - nz * cfg.strafe * e.strafe; tz = nz * radial + nx * cfg.strafe * e.strafe; ty = clamp((P.pos.y + e.alt - e.pos.y) * 1.5, -5, 5); }
    } else if (e.state === 'windup') {
      const left = cfg.windup - e.t, k = clamp(e.t / cfg.windup, 0, 1); blink = 1;
      r.lens.getWorldPosition(lens); aimPoint(chest);
      if (left > 0.2) e.aim.copy(chest).sub(lens).normalize();
      e.zone.visible = true; e.zone.position.copy(lens); v.copy(lens).add(e.aim); e.zone.lookAt(v); const wd = 0.08 + 0.06 * k; e.zone.scale.set(wd, wd, Math.min(cfg.range, lens.distanceTo(chest) + 4)); e.zone.material.opacity = 0.5 + 0.35 * k; e.zone.material.color.setHex(left <= 0.2 ? 0xffffff : 0xff1f3a);
      if (!playing) { release(e); e.state = 'circle'; }
      else if (left <= 0) { e.state = 'burst'; e.t = 0; e.shots = 0; e.zone.visible = false; }
    } else if (e.state === 'burst') {
      blink = 2;
      while (e.shots < cfg.orbs && e.t >= e.shots * 0.17) {
        r.lens.getWorldPosition(lens); aimPoint(chest); const lead = lens.distanceTo(chest) / cfg.orbSpeed * 0.55; chest.addScaledVector(P.vel, lead);
        w.copy(chest).sub(lens).normalize(); api.orb(lens, w, cfg.orbSpeed, cfg.damage); G.fx.burst.flash(lens, 0.4); G.audio.sfx.orb(e.pos); e.shots++;
      }
      if (e.shots >= cfg.orbs && e.t > 0.6) { release(e); e.state = 'circle'; e.t = 0; e.cool = 1.6 + Math.random() * 1.6; }
    } else if (e.state === 'stagger') { r.tilt.rotation.z = Math.sin(e.t * 26) * 0.5 * (1 - e.t / 0.6); if (e.t >= 0.6) { e.state = 'circle'; e.t = 0; r.tilt.rotation.z = 0; } }
    e.vel.x += (tx - e.vel.x) * a; e.vel.y += (ty - e.vel.y) * a; e.vel.z += (tz - e.vel.z) * a;
    for (const o of list) { if (o === e || !o.alive || !o.air || o.type === 'boss') continue; const ax = e.pos.x - o.pos.x, ay = e.pos.y - o.pos.y, az = e.pos.z - o.pos.z, d2 = ax * ax + ay * ay + az * az; if (d2 < 9 && d2 > 1e-4) { const d = Math.sqrt(d2), f = (3 - d) * 4 * dt; e.vel.x += ax / d * f; e.vel.y += ay / d * f; e.vel.z += az / d * f; } }
    e.pos.addScaledVector(e.vel, dt);
    const gmin = G.world.heightAt(e.pos.x, e.pos.z) + 2.2; if (e.pos.y < gmin) e.pos.y = gmin;
    if (e.leash) { const L = e.leash; e.pos.x = clamp(e.pos.x, L.x0, L.x1); e.pos.z = clamp(e.pos.z, L.z0, L.z1); if (L.y1 !== undefined) e.pos.y = clamp(e.pos.y, L.y0, L.y1); }
    col.resolveSphere(e.pos, 0.65);
    e.facing = dampAngle(e.facing, toYaw, 8, dt);
    r.root.position.set(e.pos.x, e.pos.y + Math.sin(G.time * 3 + e.phase) * 0.08, e.pos.z); r.root.rotation.y = e.facing; if (e.state !== 'spawn') r.root.scale.setScalar(1);
    const cf = Math.cos(e.facing), sf = Math.sin(e.facing); r.tilt.rotation.x = clamp((e.vel.x * sf + e.vel.z * cf) * 0.05, -0.4, 0.4) + clamp(-Math.atan2(dy, dist) * 0.5, -0.5, 0.5) * (blink ? 1 : 0.3);
    if (e.state !== 'stagger') r.tilt.rotation.z = clamp(-(e.vel.x * cf - e.vel.z * sf) * 0.06, -0.5, 0.5);
    r.shadow.visible = !!e.blob || P.indoor; if (r.shadow.visible) { const g = col.ground(e.pos.x, e.pos.z, e.pos.y); r.shadow.position.y = g - e.pos.y + 0.06; }
    r.flash.material.color.setHex(blink === 2 ? 0xffffff : blink ? (Math.sin(e.t * 40) > 0 ? 0xffffff : 0xff3a4a) : 0xff5a5a); r.flash.scale.setScalar(blink ? 1.6 : 1);
  }

  function startWindup(e) {
    const P = G.player; e.aimYaw = e.facing = Math.atan2(P.pos.x - e.pos.x, P.pos.z - e.pos.z); e.aimHd = Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z); e.aimPitchY = P.pos.y + P.chestY; e.windDamage = 0; e.windAt = G.time;
    api.lastWindup = { t: G.time, id: e.attackId, type: e.type, dur: e.cfg.windup }; G.audio.sfx.charge(e.pos, e.cfg.windup);
  }

  function showTelegraph(e, k, lockedIn) {
    const sy = Math.sin(e.aimYaw), cy = Math.cos(e.aimYaw);
    if (e.type === 'prime') {
      const y = e.pos.y + 0.12;
      e.zone.visible = e.fill.visible = true; e.zone.position.set(e.pos.x, y, e.pos.z); e.fill.position.set(e.pos.x, y + 0.02, e.pos.z);
      e.zone.rotation.y = e.fill.rotation.y = e.aimYaw; e.fill.scale.setScalar(Math.max(0.02, k));
      e.zone.material.opacity = 0.3 + 0.15 * k; e.fill.material.opacity = lockedIn ? 0.9 : 0.62; e.fill.material.color.setHex(lockedIn ? 0xff2a1f : 0xff7a1f);
    } else {
      e.rig.lens.getWorldPosition(lens); const P = G.player.pos, ty = (e.aimPitchY ?? P.y + 0.5), hd = Math.max(1, e.aimHd || Math.hypot(P.x - lens.x, P.z - lens.z));
      e.aim.set(sy * hd, ty - lens.y, cy * hd).normalize();
      const wdt = lockedIn ? 0.5 : 0.18 + 0.14 * k;
      e.zone.visible = true; e.zone.position.copy(lens); v.copy(lens).add(e.aim); e.zone.lookAt(v); e.zone.scale.set(wdt, wdt, e.cfg.range);
      e.zone.material.opacity = lockedIn ? 0.95 : 0.55 + 0.3 * k; e.zone.material.color.setHex(lockedIn ? 0xffffff : 0xff1f3a);
      // a focus ring closes on the spot being framed: on the ground under a flyer
      e.fill.visible = true; const gx = lens.x + sy * hd, gz = lens.z + cy * hd; e.fill.position.set(gx, col.ground(gx, gz, ty) + 0.1, gz); e.fill.scale.setScalar(lerp(4.2, 1.5, k)); e.fill.material.opacity = 0.7 + 0.25 * k; e.fill.material.color.setHex(lockedIn ? 0xffffff : 0xff1f3a);
    }
  }

  function fireFlash(e, dist) {
    const P = G.player, cfg = e.cfg; e.flashT = 0.2; e.rig.lens.getWorldPosition(lens);
    G.fx.burst.flash(lens); G.audio.sfx.shutter(e.pos);
    let hit = false; aimPoint(chest);
    if (e.type === 'prime') {
      const off = Math.abs(angDiff(e.aimYaw, Math.atan2(P.pos.x - e.pos.x, P.pos.z - e.pos.z))), d3 = chest.distanceTo(lens), elev = Math.atan2(chest.y - lens.y, dist);
      hit = d3 < cfg.range + 0.4 && off < cfg.cone && elev > -0.75 && elev < 1.0;   // not straight overhead: climbing over a flash is a way out
    } else {
      chest.sub(lens); const along = chest.dot(e.aim);
      if (along > 0 && along < cfg.range) { w.copy(e.aim).multiplyScalar(along); hit = chest.distanceTo(w) < cfg.width; }
    }
    if (hit && !hasSight(e)) { hit = false; G.ui.float('被挡住了', head(e), 'warn'); }
    if (hit) { if (P.damage(cfg.damage, e.pos)) G.ui.float('咔嚓！', P.pos, 'bad'); } else if (!P.invuln) G.ui.float('拍空了', head(e), 'quip');
  }
  api.startWindupMark = (e, dur, type) => { api.lastWindup = { t: G.time, id: ++e.attackId, type, dur }; };
  return api;
}
