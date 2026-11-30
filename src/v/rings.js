// 风环 — wind rings hung through the scene. Fly through one: the battery tops up and the drone gets a short
// free burst of speed; rings taken in quick succession chain, and the chime climbs. Two ways to use them:
// loose (a combat level's bonus rings, which come back after a while) and ordered (the weave course: one
// line through the whole campus, timed).
import * as THREE from 'three';
import { TUNE } from './config.js';

export function createRings(G) {
  const MAX = 64, P = TUNE.player, scene = G.scene;
  const rim = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.085, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), MAX); rim.material.color.setScalar(2.8);   // valley2: HDR rim
  const halo = new THREE.InstancedMesh(new THREE.RingGeometry(0.62, 0.97, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }), MAX);
  for (const m of [rim, halo]) { m.frustumCulled = false; m.count = 0; m.renderOrder = 4; scene.add(m); }
  const api = { list: [], ordered: false, next: 0, taken: 0, total: 0, chain: 0, lastT: -99, onDone: null };
  const dm = new THREE.Object3D(), c = new THREE.Color(), prev = new THREE.Vector3(), hit = new THREE.Vector3(); let havePrev = false;
  const COL = { live: 0xffa53a, soon: 0xfff2c4, loose: 0x7fe3ff, done: 0x9aa4b8 };

  api.set = (defs = [], ordered = false) => {
    api.list = defs.slice(0, MAX).map((d) => ({ ...d, nx: Math.sin(d.yaw) * Math.cos(d.pitch || 0), ny: Math.sin(d.pitch || 0), nz: Math.cos(d.yaw) * Math.cos(d.pitch || 0), taken: false, back: 0, pop: 0 }));
    api.ordered = ordered; api.next = 0; api.taken = 0; api.total = api.list.length; api.chain = 0; api.lastT = -99; havePrev = false;
  };
  api.clear = () => api.set([], false);
  api.target = () => (api.ordered && api.next < api.total ? api.list[api.next] : null);

  function pass(r, i) {
    const p = G.player; r.taken = true; r.pop = 0.35; r.back = api.ordered ? 0 : 16; api.taken++;
    api.chain = G.time - api.lastT < 5 ? api.chain + 1 : 1; api.lastT = G.time;
    p.stamina = Math.min(P.stamina, p.stamina + P.ringStamina); p.rushT = P.ringRush; p.stats.rings++;
    G.audio.sfx.ring(api.ordered ? i : api.chain - 1); G.fx.burst.levelUp(p.pos, api.ordered ? COL.live : COL.loose); G.input.rumble(0.35, 60);
    if (api.ordered) { api.next = i + 1; G.ui.ringPass(api.next, api.total); if (api.next === 1 && api.onStart) api.onStart(); if (api.next >= api.total && api.onDone) api.onDone(); }
    else G.ui.float(api.chain > 1 ? '风环 ×' + api.chain : '风环 · 电量 +' + P.ringStamina, p.pos, 'good');
  }

  api.update = (dt) => {
    const p = G.player, playing = G.state === 'play' && p.alive; let n = 0;
    for (let i = 0; i < api.list.length; i++) {
      const r = api.list[i];
      if (r.pop > 0) r.pop -= dt;
      if (r.taken && r.back > 0) { r.back -= dt; if (r.back <= 0) r.taken = false; }
      const live = api.ordered ? i === api.next : !r.taken;
      if (playing && live && havePrev) {
        // crossed the ring's plane inside its rim, in either direction — or is simply in the middle of it
        const d0 = (prev.x - r.x) * r.nx + (prev.y - r.y) * r.ny + (prev.z - r.z) * r.nz, d1 = (p.pos.x - r.x) * r.nx + (p.pos.y - r.y) * r.ny + (p.pos.z - r.z) * r.nz;
        let through = false;
        if (d0 * d1 <= 0 && d0 !== d1) { const t = d0 / (d0 - d1); hit.lerpVectors(prev, p.pos, t); through = Math.hypot(hit.x - r.x, hit.y - r.y, hit.z - r.z) < r.r + 0.3; }
        if (!through && Math.hypot(p.pos.x - r.x, p.pos.y - r.y, p.pos.z - r.z) < r.r * 0.5) through = true;
        if (through) pass(r, i);
      }
      // draw: the live ring bright and breathing, the two after it faint; loose rings all lit until taken
      const ahead = api.ordered ? i - api.next : (r.taken ? -1 : 0);
      if (api.ordered ? (ahead < 0 && r.pop <= 0) || ahead > 2 : (r.taken && r.pop <= 0)) continue;
      const k = r.pop > 0 ? 1 + (0.35 - r.pop) * 3.2 : 1 + (ahead === 0 ? Math.sin(G.time * 5 + i) * 0.045 : 0), s = r.r * k;
      dm.position.set(r.x, r.y, r.z); dm.rotation.set(-(r.pitch || 0), r.yaw, G.time * (ahead === 0 ? 0.9 : 0.3) + i, 'YXZ'); dm.scale.set(s, s, s * (ahead === 0 ? 1.6 : 1)); dm.updateMatrix();
      rim.setMatrixAt(n, dm.matrix); halo.setMatrixAt(n, dm.matrix);
      c.setHex(r.pop > 0 ? 0xffffff : api.ordered ? (ahead === 0 ? COL.live : COL.soon) : COL.loose); if (api.ordered && ahead > 0) c.multiplyScalar(ahead === 1 ? 0.8 : 0.55);
      rim.setColorAt(n, c); halo.setColorAt(n, c.multiplyScalar(ahead === 0 || !api.ordered ? 1 : 0.35)); n++;
    }
    rim.count = halo.count = n; rim.instanceMatrix.needsUpdate = halo.instanceMatrix.needsUpdate = true; if (rim.instanceColor) rim.instanceColor.needsUpdate = true; if (halo.instanceColor) halo.instanceColor.needsUpdate = true;
    prev.copy(p.pos); havePrev = playing;
  };
  api.prewarm = (on) => { if (on) { api.set([{ x: 80, y: G.world.LAY.plateau.y + 4, z: -100, yaw: 0, r: 2 }], true); api.update(0); } else api.clear(); };
  return api;
}
