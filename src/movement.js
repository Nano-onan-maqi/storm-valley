// 移动 — flight. The drone flies where you look: the stick moves it along the camera's view (so pointing
// the view up or down climbs or dives), with separate climb and descend controls, a boost and a rolling dodge.
// Also the camera — a close chase view that banks with the machine, or the first-person view from its nose —
// and where the crosshair is really pointing.
import * as THREE from '../vendor/three.module.js';
import { TUNE } from './config.js';
import { clamp, damp, dampAngle, angDiff } from './util.js';
import { LAY, ellR } from './world/index.js';

export function createMovement(G) {
  const P = TUNE.player, C = TUNE.camera, cam = G.camera, p = G.player, col = G.world.col;
  const m = { yaw: 0, pitch: 0.2, dist: C.dist, shoulder: 0, fov: C.fov, aim: new THREE.Vector3(), target: null, lookIdle: 0, ceiling: 60, floorY: -1e9, fpv: false, roll: 0, yawRate: 0 };
  try { m.fpv = localStorage.getItem('valley-view') === 'fpv'; } catch { /* optional */ }
  m.setView = (fpv) => { m.fpv = !!fpv; try { localStorage.setItem('valley-view', m.fpv ? 'fpv' : 'chase'); } catch { /* optional */ } G.ui.setView && G.ui.setView(m.fpv); };
  const T = new THREE.Vector3(), look = new THREE.Vector3(), right = new THREE.Vector3(), want = new THREE.Vector3(), v = new THREE.Vector3(), from = new THREE.Vector3(), des = new THREE.Vector3(), old = new THREE.Vector3();
  let shakeAmp = 0, toldEdge = -99, wasBumped = false, windSaid = -99;
  m.shake = (a) => { shakeAmp = Math.max(shakeAmp, a); };
  m.snap = (yaw, pitch = 0.16) => { m.yaw = yaw; m.pitch = pitch; T.set(p.pos.x, p.pos.y + C.height, p.pos.z); m.dist = C.dist; m.roll = 0; m.yawRate = 0; basis(); place(0, true); };
  function basis() { const cp = Math.cos(m.pitch), sp = Math.sin(m.pitch); look.set(-Math.sin(m.yaw) * cp, -sp, -Math.cos(m.yaw) * cp); right.set(Math.cos(m.yaw), 0, -Math.sin(m.yaw)); }

  function step(dt, it) {
    basis();
    // desired velocity: forward along the view, sideways level, plus the climb control
    des.set(0, 0, 0).addScaledVector(look, it.moveY).addScaledVector(right, it.moveX); const mag = Math.min(1, des.length()); if (mag > 1e-3) des.normalize();
    p.dodgeCool -= dt;
    if (it.dodge && p.dodgeT < 0 && p.dodgeCool <= 0 && p.stamina >= P.dodgeCost * 0.6) {
      // roll toward the stick; with no stick, sideways (alternating), which is what gets you off a focus line
      if (mag > 0.25) p.dodgeDir.copy(des); else { p.dodgeSide = -p.dodgeSide; p.dodgeDir.copy(right).multiplyScalar(p.dodgeSide); }
      const sd = p.dodgeDir.dot(right); if (Math.abs(sd) > 0.2) p.dodgeSide = Math.sign(sd);
      p.dodgeT = 0; p.dodgeDur = P.dodgeTime; p.stamina = Math.max(0, p.stamina - P.dodgeCost); p.regenWait = P.regenDelay; p.stats.dodges++;
      G.audio.sfx.dodge(); G.fx.ring(p.pos, 1.3, 0.3);
    }
    const firing = it.fire && p.dodgeT < 0; p.firing = firing; p.boosting = false;
    if (p.dodgeT >= 0) {
      const k = p.dodgeT / p.dodgeDur, v0 = P.dodgeDist * (p.indoor ? 0.85 : 1) / (0.7 * p.dodgeDur) * (1 - 0.6 * k);
      p.vel.copy(p.dodgeDir).multiplyScalar(v0);
      p.invuln = p.dodgeT < P.dodgeIFrames; p.dodgeT += dt;
      if (p.dodgeT >= p.dodgeDur) { p.dodgeT = -1; p.dodgeCool = P.dodgeCooldown - P.dodgeTime; p.invuln = false; p.vel.multiplyScalar(0.3); }
    } else {
      p.invuln = false;
      let speed = firing ? P.fireSpeed : P.cruise;
      if (p.rushT > 0) { p.rushT -= dt; if (mag > 0.3) { speed = Math.max(speed, P.rushSpeed * (firing ? 0.6 : 1)); p.boosting = !firing; } }   // the push from a wind ring costs nothing
      else if (it.sprint && mag > 0.4 && p.stamina > 0.5 && !firing) { speed = P.boost; p.boosting = true; p.stamina = Math.max(0, p.stamina - P.boostCost * dt); p.regenWait = P.regenDelay; p.stats.boost += dt; }
      des.multiplyScalar(mag * speed); des.y += it.up * P.climb;
      G.world.wind(p.pos, v); const inWind = v.lengthSq() > 1; if (inWind) des.add(v);   // moving air carries the drone with it
      if (inWind && !p.wind && G.time - windSaid > 5) { windSaid = G.time; G.ui.float(v.y > 4 ? '上升气流' : '顺风', p.pos, 'good'); G.audio.sfx.dodge(); } p.wind = inWind;
      const moving = mag > 0.05 || Math.abs(it.up) > 0.05, k = 1 - Math.exp(-(moving ? P.accel : P.coast) * dt);
      p.vel.x += (des.x - p.vel.x) * k; p.vel.y += (des.y - p.vel.y) * k; p.vel.z += (des.z - p.vel.z) * k;
      p.thrust = damp(p.thrust, Math.min(1.5, mag * speed / P.cruise + Math.abs(it.up)), 6, dt);
      p.facing = dampAngle(p.facing, m.yaw + Math.PI, 11, dt);   // the nose follows the view
    }
    if (p.regenWait > 0) p.regenWait -= dt; else p.stamina = Math.min(P.stamina, p.stamina + P.staminaRegen * dt);

    // move in sub-steps no longer than half the collision radius, so a fast roll on a slow frame cannot pass a wall
    old.copy(p.pos); const nSub = Math.max(1, Math.min(28, Math.ceil(p.vel.length() * dt / (P.radius * 0.45)))); let bumped = false;
    for (let i = 0; i < nSub; i++) { p.pos.addScaledVector(p.vel, dt / nSub); if (col.resolveSphere(p.pos, P.radius)) bumped = true; }
    if (bumped && !wasBumped && p.speed > 5) p.stats.scrapes++; wasBumped = bumped;
    // limits: the playable ellipse and a ceiling per level
    const r = ellR(p.pos.x, p.pos.z);
    if (r > LAY.bound) { const k = LAY.bound / r; p.pos.x *= k; p.pos.z *= k; if (G.time - toldEdge > 12) { toldEdge = G.time; G.ui.toast('云海太浓，再往外就看不见路了'); } }
    const top = G.world.heightAt(p.pos.x, p.pos.z) + m.ceiling; if (p.pos.y > top) { p.pos.y = damp(p.pos.y, top, 6, dt); if (p.vel.y > 0) p.vel.y *= 0.8; }
    if (col.resolveSphere(p.pos, P.radius) || bumped) { // slide: keep only the motion that actually happened
      v.copy(p.pos).sub(old).divideScalar(Math.max(dt, 1e-4)); p.vel.lerp(v, 0.7);
    }
    p.indoor = !!(col.mesh && col.mesh.inside(p.pos.x, p.pos.y, p.pos.z, -1.5));
    m.yawRate = damp(m.yawRate, dt > 1e-5 ? -it.lookX / dt : 0, 9, dt);   // how hard the view is turning: the machine banks into it
    const moved = p.pos.distanceTo(old); p.stats.dist += moved; p.speed = moved / Math.max(dt, 1e-4);
    // skim the river: spray
    if (G.world.overWater(p.pos.x, p.pos.z, p.pos.y) && p.speed > 4 && Math.random() < dt * 30) G.fx.burst.splash(v.set(p.pos.x, G.world.waterY(p.pos.z) + 0.05, p.pos.z));
  }

  // chase camera: close behind and just above, tighter indoors, a little over the shoulder when shooting.
  // In FPV the camera sits in the nose and rolls with the machine.
  function place(dt, hard = false) {
    basis();
    const k = hard ? 1 : 1 - Math.exp(-16 * dt);
    T.x += (p.pos.x - T.x) * k; T.y += (p.pos.y + C.height - T.y) * k; T.z += (p.pos.z - T.z) * k;
    m.roll = hard ? 0 : damp(m.roll, -p.bank * (m.fpv ? C.fpvRoll : C.roll), 7, dt);
    let base = (m.fpv ? C.fpvFov : C.fov) * (cam.aspect < 1.25 ? clamp(1.25 / cam.aspect, 1, 1.3) : 1);
    if (m.fpv) {
      cam.position.set(p.pos.x + look.x * 0.16, p.pos.y + 0.07 + look.y * 0.16, p.pos.z + look.z * 0.16); col.pushOut(cam.position, 0.14);
      m.hideRig = true; m.dist = 0.3;
    } else {
      // the pivot sits above and to the right of the pilot, so the crosshair (screen centre) is never on their head
      m.shoulder = hard ? C.shoulder : damp(m.shoulder, C.shoulder * (p.firing ? 1.35 : 1), 6, dt);
      const wantD = (p.firing ? C.fireDist : p.boosting ? C.boostDist : C.dist) * (p.indoor ? 0.92 : 1);
      from.copy(T).addScaledVector(right, m.shoulder); from.y += C.lift;
      // near a wall the pivot itself can poke through: pull it back toward the pilot first
      const t0 = col.segment(T.x, T.y, T.z, from.x, from.y, from.z, false); if (t0 < 1) from.lerpVectors(T, from, Math.max(0, t0 - 0.2));
      want.copy(from).addScaledVector(look, -wantD);
      const t = col.segment(from.x, from.y, from.z, want.x, want.y, want.z);
      const free = Math.max(0.3, wantD * t - 0.2);
      m.dist = hard || free < m.dist ? free : damp(m.dist, free, 4.5, dt);
      cam.position.copy(from).addScaledVector(look, -m.dist);
      // keep the lens a hand's width off any surface, so the near plane never cuts into a wall
      col.pushOut(cam.position, 0.17);
      // squeezed right up against the pilot: stop drawing them rather than fill the screen with a helmet
      const near = cam.position.distanceTo(p.pos); m.hideRig = m.hideRig ? near < 0.95 : near < 0.75;
    }
    const gy = G.world.heightAt(cam.position.x, cam.position.z) + 0.16; if (cam.position.y < gy) cam.position.y = gy;
    if (shakeAmp > 0.001) { cam.position.x += (Math.random() - 0.5) * shakeAmp * 0.16; cam.position.y += (Math.random() - 0.5) * shakeAmp * 0.16; shakeAmp *= Math.exp(-9 * dt); }
    cam.rotation.set(-m.pitch, m.yaw, m.roll, 'YXZ');
    // speed opens the lens: the faster, the wider
    const fov = base + clamp((p.speed - 12) * 0.85, 0, m.fpv ? 12 : 16) + (p.dodgeT >= 0 ? 3 : 0);
    m.fov = hard ? base : damp(m.fov, fov, 5, dt);
    if (Math.abs(cam.fov - m.fov) > 0.02) { cam.fov = m.fov; cam.updateProjectionMatrix(); }
  }

  // what the crosshair points at; with assist it leans toward a nearby enemy
  function solveAim(it) {
    let best = null, bestA = it.device === 'kbm' ? 0.055 : it.device === 'pad' ? 0.17 : 0.3;
    for (const e of G.enemies.list) {
      if (!e.alive || e.state === 'spawn' || e.untouchable) continue;
      v.set(e.pos.x - cam.position.x, e.pos.y + e.cy - cam.position.y, e.pos.z - cam.position.z); const d = v.length(); if (d > 90 || d < 0.5) continue;
      const a = Math.acos(clamp(v.dot(look) / d, -1, 1)), slack = Math.atan2(e.hitR + 0.15, d);
      if (a - slack < bestA) { bestA = a - slack; best = e; }
    }
    m.target = best;
    if (best) { const d = cam.position.distanceTo(best.pos), lead = d / p.weapon().speed; m.aim.set(best.pos.x + best.vel.x * lead, best.pos.y + best.cy + best.vel.y * lead, best.pos.z + best.vel.z * lead); }
    else { const t = col.segment(cam.position.x, cam.position.y, cam.position.z, cam.position.x + look.x * 80, cam.position.y + look.y * 80, cam.position.z + look.z * 80); m.aim.copy(cam.position).addScaledVector(look, Math.max(6, 80 * t)); }
    return best;
  }

  m.update = (dt, it) => {
    if (it.view) m.setView(!m.fpv);
    m.yaw -= it.lookX; m.pitch = clamp(m.pitch + it.lookY, -1.2, 1.25);
    m.lookIdle = Math.abs(it.lookX) + Math.abs(it.lookY) > 1e-4 ? 0 : m.lookIdle + dt;
    if (p.alive) step(dt, it); else { p.vel.x *= Math.exp(-2 * dt); p.vel.z *= Math.exp(-2 * dt); p.vel.y -= 12 * dt; for (let i = 0; i < 3; i++) { p.pos.addScaledVector(p.vel, dt / 3); col.resolveSphere(p.pos, P.radius); } p.firing = false; p.thrust = 0; }
    place(dt);
    const tgt = solveAim(it);
    // stick and touch players get a gentle pull toward the target they are already near
    if (it.assist > 0 && tgt && p.firing) {
      v.set(tgt.pos.x - cam.position.x, tgt.pos.y + tgt.cy - cam.position.y, tgt.pos.z - cam.position.z);
      const wy = Math.atan2(-v.x, -v.z), wp = Math.atan2(-v.y, Math.hypot(v.x, v.z)), k = (1 - Math.exp(-3.4 * it.assist * dt)) * clamp(m.lookIdle * 6 + 0.35, 0, 1);
      m.yaw += angDiff(m.yaw, wy) * k; m.pitch += (wp - m.pitch) * k;
    }
    if (p.alive && p.firing) p.tryFire(dt, m.aim, tgt); else { p.fireCool = Math.max(0, p.fireCool - dt); p.boltCool = Math.max(0, p.boltCool - dt); }
  };
  m.look = look; m.focus = T;
  return m;
}
