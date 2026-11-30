// The boss: Tim, filming from the door of a rescue helicopter above the roof (v10; a six-rotor camera platform until v9). He directs a one-take with us as the subject.
// Three acts by health: (1) orb volleys and a sweeping follow-spot, (2) faster, plus camera drones,
// (3) adds the panorama shutter — a flash that reaches everything in sight. After every attack he checks
// the footage for a moment: that is the opening, and hits then count for more.
import * as THREE from 'three';
import { TUNE } from './config.js';
import { MAT, setOutlines } from './toon.js';
import { makeTim } from './figure.js';
import { clamp, damp, dampAngle, angDiff, lerp } from './util.js';

const S = 3.1;
export function createBoss(G, api) {
  const cfg = TUNE.enemy.boss, scene = G.scene, col = G.world.col, rig = makeTim();
  rig.root.scale.setScalar(S); rig.root.visible = false; scene.add(rig.root);
  const e = { type: 'boss', cfg, rig, air: true, pos: new THREE.Vector3(), vel: new THREE.Vector3(), home: new THREE.Vector3(), facing: 0, hp: cfg.hp, hpMax: cfg.hp, alive: false, state: 'idle', t: 0, token: false,
    cy: 3.5, hitR: 2.1, hits: rig.heli ? [[3.4, 1.8], [5.05, 1.3], [2.4, 3.3]] : [[3.4, 1.8], [5.05, 1.3], [-0.3, 3.2]], tagY: rig.heli ? 10.6 : 7.1, name: 'Tim', parts: [], hitT: 0, flashT: 0, dmgAcc: 0, dmgT: 0, attackId: 0, untouchable: false, weakT: 0, act: 1, next: 0, restDur: 1.2, beamYaw: 0, beamPitch: 0, beamDir: 1, beamHit: false, shots: 0, lifeT: 0 };
  rig.root.traverse((o) => { if (o.isMesh && o.material === MAT.vc) e.parts.push(o); });
  // valley2: the follow spot is a soft cone of light (bright where you look through its middle, gone at its edges, thinning with
  // distance, dust drifting down it); the panorama shutter is a rim-lit shell with scan lines
  const bg = new THREE.CylinderGeometry(0.5, 0.1, 1, 40, 1, true); bg.rotateX(Math.PI / 2); bg.translate(0, 0, 0.5);
  const lightMat = (c, k, pw) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uC: { value: new THREE.Color(c).multiplyScalar(k) }, uA: { value: 1 }, uTime: G.uniforms.uTime, uP: { value: pw } },
    vertexShader: 'varying vec3 vN, vV; varying float vZ; void main() { vZ = position.z; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uC; uniform float uA, uTime, uP; varying vec3 vN, vV; varying float vZ; void main() { float f = abs(dot(normalize(vN), normalize(vV))); float fall = mix(1.0, 0.3, vZ) * smoothstep(0.0, 0.02, vZ) * (1.0 - smoothstep(0.9, 1.0, vZ)); float dust = 0.86 + 0.14 * sin(vZ * 46.0 - uTime * 7.0); gl_FragColor = vec4(uC * pow(clamp(f, 0.001, 1.0), uP) * fall * dust * uA, 1.0); }' });
  const beam = new THREE.Mesh(bg, lightMat(0xff5a1c, 4.2, 2.4)), halo = new THREE.Mesh(bg, lightMat(0xffa24a, 0.7, 1.3));
  const pano = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 28), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uC: { value: new THREE.Color(0xff6a24).multiplyScalar(2.6) }, uA: { value: 1 }, uTime: G.uniforms.uTime },
    vertexShader: 'varying vec3 vN, vV; varying float vY; void main() { vY = position.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uC; uniform float uA, uTime; varying vec3 vN, vV; varying float vY; void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); float line = smoothstep(0.9, 1.0, fract(vY * 7.0 - uTime * 0.9)) * 0.35; gl_FragColor = vec4(uC * (pow(f, 2.6) * 1.6 + 0.05 + line * f) * uA, 1.0); }' }));
  for (const m of [beam, halo, pano]) { m.visible = false; m.frustumCulled = false; m.renderOrder = 4; scene.add(m); }
  const lens = new THREE.Vector3(), chest = new THREE.Vector3(), d = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3();
  const aimPoint = (out) => out.set(G.player.pos.x, G.player.pos.y + G.player.chestY, G.player.pos.z);
  const say = (t, cls = 'boss') => G.ui.float(t, v.set(e.pos.x, e.pos.y + 4.8, e.pos.z), cls);

  function spawn(x, y, z, opt = {}) {
    e.introH = opt.introH ?? 22; e.introDur = opt.introDur ?? 2.6;   // v9: the entrance brings him down out of the storm cloud
    e.home.set(x, y, z); e.pos.set(x, y + e.introH, z); e.vel.set(0, 0, 0); e.hp = e.hpMax = Math.round(cfg.hp * (G.game.level.hpScale || 1)); e.alive = true; e.state = 'intro'; e.t = 0; e.lifeT = 0; e.untouchable = true; e.weakT = 0; e.act = 1; e.next = 0; e.done = 0; e.gateSaid = -9;
    rig.root.visible = true; rig.root.scale.setScalar(S); rig.root.rotation.set(0, 0, 0); setOutlines(rig.root, G.quality.outline);
    return e;
  }
  function hide() { rig.root.visible = false; beam.visible = halo.visible = pano.visible = false; e.alive = false; e.state = 'idle'; }
  function prewarm(on) { rig.root.visible = on; beam.visible = halo.visible = pano.visible = on; if (on) { rig.root.position.set(80, G.world.LAY.plateau.y + 6, -108); beam.position.copy(rig.root.position); halo.position.copy(rig.root.position); pano.position.copy(rig.root.position); } }
  function onDamage(en, n) { if (en.weakT > 0 && Math.random() < 0.25) say('破绽！', 'warn'); }
  // each act has to play out: he cannot be pushed into the next one before finishing two attacks in this one
  function gate(n) { const thr = e.act === 1 ? e.hpMax * 0.66 : e.act === 2 ? e.hpMax * 0.33 : 0; if (e.done >= 2 || e.hp - n >= thr) return n; if (G.time - e.gateSaid > 1.6) { e.gateSaid = G.time; say('这条还没拍完！', 'warn'); } return Math.max(0, e.hp - thr - 1); }
  const begin = (state, dur, mark) => { e.state = state; e.t = 0; e.shots = 0; if (mark) api.startWindupMark(e, dur, mark); };
  const rest = () => { e.done++; e.state = 'rest'; e.t = 0; e.weakT = 1.7; e.restDur = 2.5 - 0.35 * e.act; beam.visible = halo.visible = pano.visible = false; say('回看素材…', 'quip'); };

  function update(en, dt, playing) {
    const P = G.player, r = rig; e.lifeT += dt;
    for (const ro of r.rotors) ro.rotation.y += dt * (ro.userData.w || 30);
    if (r.heli) r.heli.update(e.lifeT);
    if (e.weakT > 0) e.weakT -= dt;
    if (e.state === 'dead') {
      const k = e.t / 1.8; r.root.rotation.y += dt * (3 + k * 10); e.pos.y -= dt * (1 + k * 6); r.root.position.copy(e.pos); r.root.scale.setScalar(S * Math.max(0.01, 1 - k * k));
      if (Math.random() < dt * 14) G.fx.burst.poof(v.set(e.pos.x + (Math.random() - 0.5) * 5, e.pos.y + Math.random() * 5, e.pos.z + (Math.random() - 0.5) * 5));
      beam.visible = halo.visible = pano.visible = false;
      if (k >= 1) { e.state = 'idle'; r.root.visible = false; }
      return;
    }
    const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, dist = Math.hypot(dx, dz) || 0.001, toYaw = Math.atan2(dx, dz);
    const act = e.hp > e.hpMax * 0.66 ? 1 : e.hp > e.hpMax * 0.33 ? 2 : 3;
    if (act !== e.act) { e.act = act; e.done = 0; for (let i = 0; i < 2; i++) G.fx.drop(v.set(P.pos.x + (Math.random() - 0.5) * 12, P.pos.y, P.pos.z + (Math.random() - 0.5) * 12)); /* coffee between takes */  G.ui.banner(act === 2 ? '第二条：加机位' : '第三条：全景快门', act === 2 ? 'Tim 叫来了航拍机' : '橙色光球收拢时翻滚，或者躲到屋顶后面', 2.2, true); G.audio.sfx.levelUp(1); }
    // drift round the home point
    // he keeps the subject in frame: backing off does not help, the platform follows to about 28 m
    let bx = e.home.x, bz = e.home.z; { const ox = P.pos.x - bx, oz = P.pos.z - bz, od = Math.hypot(ox, oz); if (playing && od > 28) { const sh = Math.min(od - 28, 70); bx += ox / od * sh; bz += oz / od * sh; } }
    const hx = bx + Math.sin(e.lifeT * 0.31) * 13, hy = Math.max(e.home.y, Math.min(P.pos.y + 7, e.home.y + 26)) + Math.sin(e.lifeT * 0.53) * 2.5, hz = bz + Math.cos(e.lifeT * 0.23) * 5;
    let face = toYaw, armUp = 0, glow = 0.5;
    if (e.state === 'intro') {
      const k = clamp(e.t / e.introDur, 0, 1), s = k * k * (3 - 2 * k); e.pos.set(e.home.x, e.home.y + e.introH * (1 - s), e.home.z);
      if (k >= 1) { e.untouchable = false; e.state = 'rest'; e.t = 0; e.restDur = 1.0; }
    } else {
      const a = 1 - Math.exp(-1.4 * dt); e.vel.set((hx - e.pos.x) * 0.9, (hy - e.pos.y) * 0.9, (hz - e.pos.z) * 0.9); e.pos.x += (hx - e.pos.x) * a; e.pos.y += (hy - e.pos.y) * a; e.pos.z += (hz - e.pos.z) * a;
    }
    r.lens.getWorldPosition(lens); aimPoint(chest);
    if (!playing && e.state !== 'intro') { beam.visible = halo.visible = pano.visible = false; if (e.state !== 'rest') rest(); e.weakT = 0; }
    else if (e.state === 'rest') {
      if (e.t >= e.restDur) {
        const menu = e.act === 1 ? ['volley', 'sweep'] : e.act === 2 ? ['volley', 'sweep', 'summon'] : ['pano', 'volley', 'sweep', 'summon'];
        let pick = menu[e.next++ % menu.length]; if (pick === 'summon' && api.list.filter((o) => o.alive && o.type === 'drone').length >= 3) pick = 'volley';
        if (pick === 'volley') begin('tVolley', 0.8, 'volley'); else if (pick === 'sweep') { begin('tSweep', 0.9, 'sweep'); e.beamDir = Math.random() < 0.5 ? -1 : 1; e.beamHit = false; } else if (pick === 'summon') begin('summon', 0.9); else { begin('tPano', 1.9, 'pano'); G.ui.toast('全景快门！翻滚，或躲到遮挡后面', 2.0); G.audio.sfx.charge(e.pos, 1.9); }
      }
    } else if (e.state === 'tVolley') {
      glow = 1 + e.t; if (Math.random() < dt * 40) G.fx.burst.charge(lens, 0xfff6c8, 2);
      if (e.t >= 0.8) begin('volley');
    } else if (e.state === 'volley') {
      const bursts = 2 + e.act, gap = 0.6 - e.act * 0.05; glow = 2;
      while (e.shots < bursts && e.t >= e.shots * gap) {
        const n = 5 + e.act * 2, lead = lens.distanceTo(chest) / (13 + e.act) * 0.4; w.copy(chest).addScaledVector(P.vel, lead).sub(lens).normalize();
        const by = Math.atan2(w.x, w.z), bp = Math.asin(clamp(w.y, -1, 1)), off = (e.shots % 2) * 0.5;
        for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2 + off) * (1.1 / n), pp = bp + [0, 0.06, -0.06][Math.abs(i - (n - 1) / 2) % 3 | 0]; /* the middle orb of every other burst is dead on */ d.set(Math.sin(by + a) * Math.cos(pp), Math.sin(pp), Math.cos(by + a) * Math.cos(pp)); api.orb(lens, d, 13 + e.act, cfg.damageOrb, 0.42); }
        G.fx.burst.flash(lens, 1.2); G.audio.sfx.shutter(e.pos); e.shots++;
      }
      if (e.shots >= bursts && e.t > bursts * gap + 0.2) rest();
    } else if (e.state === 'tSweep' || e.state === 'sweep') {
      // a follow-spot swung across the sky: lock the bearing and height during the telegraph, then sweep past them
      const tele = e.state === 'tSweep', span = 1.25, dur = 2.5 - e.act * 0.25;
      if (tele) { e.beamYaw = Math.atan2(chest.x - lens.x, chest.z - lens.z); e.beamPitch = Math.atan2(chest.y - lens.y, Math.hypot(chest.x - lens.x, chest.z - lens.z)); if (e.t >= 0.9) { begin('sweep'); G.audio.sfx.sweep(e.pos, dur); } }
      const k = tele ? 0 : clamp(e.t / dur, 0, 1), s = k * k * (3 - 2 * k), yaw = e.beamYaw + e.beamDir * span * (s * 2 - 1);
      d.set(Math.sin(yaw) * Math.cos(e.beamPitch), Math.sin(e.beamPitch), Math.cos(yaw) * Math.cos(e.beamPitch));
      const L = 70 * col.segment(lens.x, lens.y, lens.z, lens.x + d.x * 70, lens.y + d.y * 70, lens.z + d.z * 70), wd = tele ? 0.12 + e.t * 0.2 : 1.5;
      for (const [m, k2] of [[beam, 1], [halo, 2.4]]) { m.visible = true; m.position.copy(lens); m.lookAt(v.copy(lens).add(d)); m.scale.set(wd * k2, wd * k2, L); }
      beam.material.uniforms.uA.value = tele ? 0.55 : 1; halo.material.uniforms.uA.value = tele ? 0.25 : 1; face = yaw; armUp = 1; glow = 2;
      if (!tele) {
        w.copy(chest).sub(lens); const along = clamp(w.dot(d), 0, L); v.copy(d).multiplyScalar(along);
        if (!e.beamHit && w.distanceTo(v) < 0.95 + TUNE.player.radius) { e.beamHit = true; if (P.damage(cfg.damageSweep, lens)) G.ui.float('入镜了！', P.pos, 'bad'); }
        if (k >= 1) rest();
      }
    } else if (e.state === 'summon') {
      armUp = 1; if (e.t >= 0.9) { for (const s of [-1, 1]) api.spawnBatch([['drone', e.pos.x + s * 7, e.pos.z + 4, e.pos.y + 1]], G.game.level); say('加两个机位！'); rest(); e.weakT = 1.0; }
    } else if (e.state === 'tPano') {
      const k = clamp(e.t / 1.9, 0, 1); glow = 1 + k * 2; pano.visible = true; pano.position.set(e.pos.x, e.pos.y + 3.4, e.pos.z); pano.scale.setScalar(lerp(cfg.panoRange, 2.5, k * k)); pano.material.uniforms.uA.value = 0.3 + 0.9 * k;
      if (Math.random() < dt * 60) G.fx.burst.charge(lens, 0xffffff, 3);
      if (e.t >= 1.9) {
        pano.visible = false; G.fx.burst.flash(lens, 5); G.audio.sfx.shutter(e.pos); G.move.shake(0.35);
        const d3 = lens.distanceTo(chest), clear = col.segment(lens.x, lens.y, lens.z, chest.x, chest.y, chest.z, true) >= 0.999;
        if (d3 < cfg.panoRange && clear) { if (P.damage(cfg.damagePano, lens)) G.ui.float('全景入镜！', P.pos, 'bad'); } else if (!clear) G.ui.float('挡住了！', P.pos, 'good');
        rest();
      }
    }
    e.facing = dampAngle(e.facing, face, 6, dt);
    r.root.position.set(e.pos.x, e.pos.y + Math.sin(e.lifeT * 2.1) * 0.15, e.pos.z); r.root.rotation.y = e.facing;
    if (r.heli) { r.root.rotation.x = Math.sin(e.lifeT * 0.83) * 0.022 + Math.sin(e.lifeT * 2.3) * 0.006; r.root.rotation.z = Math.sin(e.lifeT * 1.21 + 1) * 0.03; }   // held in the hover against the gusts
    r.body.rotation.x = e.weakT > 0 ? 0.25 : 0; r.head.rotation.x = e.weakT > 0 ? 0.45 : clamp(-Math.atan2(chest.y - lens.y, dist) * 0.5, -0.4, 0.5);
    r.armL.rotation.set(lerp(-0.2, -2.6, damp(0, armUp, 30, 1)), 0, -0.25); r.armR.rotation.set(-1.9, 0, 0.5);
    r.cam.rotation.x = e.weakT > 0 ? 0.6 : clamp(-Math.atan2(chest.y - lens.y, dist), -0.6, 0.9);
    r.flash.scale.setScalar(glow > 1 ? 1 + (glow - 1) * 0.8 : 1); r.flash.material.color.setHex(glow > 1.5 ? 0xffffff : 0xfff6c8);
  }
  return { entity: e, spawn, hide, prewarm, update, onDamage, gate };
}
