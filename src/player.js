// 我们 — the pilot and the drone they ride: state, the flame that grows with every enemy sent home,
// damage, and the procedural animation (banking, rotor speed, the roll of a dodge, the scarf in the wind).
import * as THREE from '../vendor/three.module.js';
import { TUNE, WEAPON } from './config.js';
import { setOutlines, scaleOutlines } from './toon.js';
import { makeHero, makeRide } from './figure.js';
import { clamp, damp, lerp } from './util.js';

export function createPlayer(G) {
  const P = TUNE.player, ride = makeRide(), hero = makeHero();
  ride.seat.add(hero.root); ride.root.scale.setScalar(P.scale); scaleOutlines(ride.root, P.scale * 1.5); G.scene.add(ride.root);
  const p = {
    rig: ride, hero, pos: new THREE.Vector3(), vel: new THREE.Vector3(), facing: 0, chestY: 0.55 * P.scale, indoor: false,
    hp: P.hp, stamina: P.stamina, regenWait: 0, alive: true,
    dodgeT: -1, dodgeDur: P.dodgeTime, dodgeDir: new THREE.Vector3(), dodgeCool: 0, dodgeSide: 1, invuln: false, lastDodgeSaved: -9,
    firing: false, fireCool: 0, boltCool: 0, hurtT: 0, boosting: false, speed: 0, thrust: 0, bank: 0, pitchTilt: 0, spin: 0,
    kills: 0, wlevel: 0, pose: 'play', poseT: 0, stats: null, kick: 0, combo: 0, comboT: 0, rushT: 0, rings: 0,
  };
  const muzzle = new THREE.Vector3(), dir = new THREE.Vector3(), tmp = new THREE.Vector3(), side = new THREE.Vector3();
  const freshStats = () => ({ shots: 0, hits: 0, dodges: 0, saves: 0, photos: 0, damage: 0, dist: 0, boost: 0, time: 0, strikes: 0, maxCombo: 0, pickups: 0, rings: 0, scrapes: 0 });
  p.weapon = () => WEAPON[p.wlevel];
  p.setKills = (n) => { p.kills = n; let l = 0; for (let i = 0; i < WEAPON.length; i++) if (n >= WEAPON[i].kills) l = i; p.wlevel = l; };

  p.reset = (x, y, z, facing = 0, kills = p.kills) => {
    p.pos.set(x, y, z); p.vel.set(0, 0, 0); p.facing = facing; p.hp = P.hp; p.stamina = P.stamina; p.alive = true; p.setKills(kills);
    p.dodgeT = -1; p.dodgeCool = 0; p.invuln = false; p.firing = false; p.fireCool = 0; p.boltCool = 0; p.hurtT = 0; p.pose = 'play'; p.poseT = 0; p.combo = 0; p.rushT = 0; p.bank = 0; p.stats = freshStats();
    ride.root.position.copy(p.pos); ride.root.rotation.set(0, facing, 0); ride.root.visible = true; ride.tilt.rotation.set(0, 0, 0);
  };
  p.setQuality = (q) => { setOutlines(ride.root, q.outline); p.blob = !q.shadow; };

  // every enemy sent home feeds the mount; crossing a threshold changes the flame
  p.addKill = () => {
    const before = p.wlevel; p.setKills(p.kills + 1);
    if (p.wlevel > before) { const w = p.weapon(); G.ui.levelUp(p.wlevel, w); G.audio.sfx.levelUp(p.wlevel); G.fx.ring(p.pos, 2.6, 0.6, w.color); G.fx.burst.levelUp(p.pos, w.color); }
  };

  // fire toward the aim point (already nudged by aim assist); the top stage also calls lightning
  p.tryFire = (dt, aim, target) => {
    const w = p.weapon(); p.fireCool -= dt; p.boltCool -= dt;
    if (w.lightning && target && p.boltCool <= 0) { p.boltCool = w.lightning.every; ride.muzzle.getWorldPosition(muzzle); G.enemies.lightning(muzzle, target, w.lightning); p.stats.strikes++; }
    if (p.fireCool > 0) return;
    p.fireCool = 1 / w.rate;
    ride.root.updateWorldMatrix(true, true); ride.muzzle.getWorldPosition(muzzle);
    dir.copy(aim).sub(muzzle); if (dir.lengthSq() < 0.6) dir.set(Math.sin(p.facing), 0, Math.cos(p.facing)); dir.normalize();
    const shots = w.twin ? 2 : 1; side.set(Math.cos(p.facing), 0, -Math.sin(p.facing));
    for (let i = 0; i < shots; i++) {
      tmp.copy(dir); tmp.x += (Math.random() - 0.5) * 0.016; tmp.y += (Math.random() - 0.5) * 0.012; tmp.z += (Math.random() - 0.5) * 0.016; tmp.normalize();
      G.fx.fire(shots > 1 ? side.clone().multiplyScalar((i ? 1 : -1) * 0.28 * P.scale).add(muzzle) : muzzle, tmp, w);
      p.stats.shots++;
    }
    G.audio.sfx.shoot(p.wlevel); p.kick = 1;
  };

  // being photographed. Returns true if the shot landed.
  p.damage = (n, from) => {
    if (!p.alive || G.state !== 'play' || G.phase === 'clear') return false;
    if (p.invuln) { if (G.time - p.lastDodgeSaved > 0.3) { p.lastDodgeSaved = G.time; p.stats.saves++; p.stamina = Math.min(P.stamina, p.stamina + 8); G.ui.float('闪过！', p.pos, 'good'); G.audio.sfx.save(); } return false; }
    p.hp = Math.max(0, p.hp - n); p.hurtT = 0.4; p.stats.photos++; p.stats.damage += n; p.combo = 0;
    if (from) { tmp.copy(p.pos).sub(from).setY(0).normalize(); p.vel.addScaledVector(tmp, 5); }
    G.move.shake(0.45); G.ui.photoFlash(); G.audio.sfx.hurt(); G.input.rumble(0.8, 180);
    if (p.hp <= 0) { p.alive = false; p.pose = 'lose'; p.poseT = 0; G.game.onPlayerDown(); }
    return true;
  };
  p.heal = (n) => { if (!p.alive) return; p.hp = Math.min(P.hp, p.hp + n); G.fx.burst.heal(p.pos); };

  p.animate = (dt) => {
    const r = ride, h = hero, t = G.time;
    r.root.position.copy(p.pos); r.root.rotation.y = p.facing; p.poseT += dt; p.kick = damp(p.kick, 0, 20, dt);
    // hover bob, bank into turns and strafes, nose down under thrust
    const lv = tmp.copy(p.vel), cf = Math.cos(p.facing), sf = Math.sin(p.facing), vF = lv.x * sf + lv.z * cf, vR = lv.x * cf - lv.z * sf;
    const turn = G.move ? G.move.yawRate : 0;   // bank = sideways speed + how hard the view is turning (a co-ordinated turn, as an FPV pilot flies it)
    p.bank = damp(p.bank, clamp(-vR * 0.04 - turn * 0.2 * clamp(p.speed / 9, 0.25, 1.3), -0.85, 0.85), 7, dt); p.pitchTilt = damp(p.pitchTilt, clamp(vF * 0.024, -0.3, 0.46) - p.kick * 0.03, 7, dt);
    let rx = p.pitchTilt, rz = p.bank, bob = Math.sin(t * 2.3) * 0.03;
    if (p.pose === 'lose') { const k = clamp(p.poseT / 0.9, 0, 1); rz += k * 1.1; rx += k * 0.5; bob -= k * 0.4; p.spin = damp(p.spin, 4, 3, dt); }
    else p.spin = damp(p.spin, 34 + p.thrust * 30, 6, dt);
    if (p.dodgeT >= 0) { const k = p.dodgeT / p.dodgeDur, e = k * k * (3 - 2 * k); rz += -p.dodgeSide * e * Math.PI * 2; }
    r.tilt.rotation.set(rx, 0, rz); r.tilt.position.y = bob;
    for (let i = 0; i < 4; i++) r.rotors[i].rotation.y += dt * p.spin * (i % 2 ? 1 : -1);
    r.shadow.visible = !!p.blob || p.indoor; if (r.shadow.visible) { const g = G.world.col.ground(p.pos.x, p.pos.z, p.pos.y); r.shadow.position.y = (g - p.pos.y + 0.06) / P.scale; r.shadow.material.opacity = clamp(0.34 - (p.pos.y - g) * 0.03, 0.05, 0.34); }
    // the pilot: seated, hands on the bar, leaning with the machine
    h.body.position.y = 0.62; h.body.rotation.set(0.12 + p.pitchTilt * 0.3, 0, -p.bank * 0.25); h.head.rotation.set(-0.1 - p.pitchTilt * 0.4, clamp(-vR * 0.03, -0.5, 0.5), 0);
    h.legL.rotation.set(-1.42, 0, 0.3); h.legR.rotation.set(-1.42, 0, -0.3); h.shinL.rotation.x = h.shinR.rotation.x = 1.15;
    h.armL.rotation.set(-1.05, 0, -0.32); h.armR.rotation.set(-1.05, 0, 0.32);
    if (p.pose === 'win') { h.armL.rotation.set(-2.9, 0, 0.35); h.armR.rotation.set(-2.9 + Math.sin(p.poseT * 12) * 0.2, 0, -0.35); }
    if (p.hurtT > 0) { const k = p.hurtT / 0.4; h.body.rotation.x -= 0.4 * k; h.head.rotation.x -= 0.4 * k; }
    const sp = clamp(p.speed / 17, 0, 1.4);
    h.scarf.forEach((s, i) => { s.rotation.x = (0.5 - sp * 0.45) + Math.sin(t * (9 + sp * 6) - i * 1.1) * (0.12 + sp * 0.16); s.rotation.y = Math.sin(t * 7 - i * 0.9) * 0.18 + clamp(vR * 0.05, -0.5, 0.5); });
    r.light.material.color.setHex(p.firing ? p.weapon().core : 0xffffff);
  };
  p.update = (dt) => { p.hurtT = Math.max(0, p.hurtT - dt); p.stats.time += G.phase === 'combat' ? dt : 0; if (p.comboT > 0) { p.comboT -= dt; if (p.comboT <= 0) p.combo = 0; } };
  p.reset(0, 0, 0, 0, 0);
  return p;
}
