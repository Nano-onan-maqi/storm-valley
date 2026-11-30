// In-engine cutscenes: the camera and the pilot's drone ride splines, captions appear on cue.
// "opening" is the fly-in from above the cloud sea to the campus gate; "ending" circles the roof.
import * as THREE from 'three';
import { LAY } from './world/index.js';
import { ROOF, LEVELS } from './levels.js';
import { plan, SB } from './world/index.js';
import { lerp, smooth } from './util.js';

const V = (a) => a.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
export function createCine(G) {
  const Y = LAY.plateau.y, R = ROOF, c = { active: false, t: 0, shot: null, done: null, cap: -1 };
  const curve = (pts) => new THREE.CatmullRomCurve3(V(pts), false, 'centripetal');
  const SHOTS = {
    opening: {
      dur: 19,
      cam: curve([[-70, 205, 450], [-36, 130, 340], [6, 66, 236], [28, 28, 150], [33, 13.5, 72], [40, 12, 26], [72, 21, -22], [97, 23, -50], [80, 16.9, -56.4]]),
      look: curve([[10, 60, 150], [26, 24, 80], [30, 9, 50], [31, 6, 20], [42, 6, -22], [62, 10, -62], [78, 14, -100], [80, 16, -118], [80, 14.6, -92]]),
      hero: curve([[18, 150, 300], [24, 78, 210], [30, 20, 120], [31, 6.5, 50], [36, 5, 8], [58, 9, -18], [74, 13.6, -44], [80, 14.4, -64]]),
      heroDelay: 0.08,
      caps: [[0.7, '山谷的尽头，云海下面，有一家拍视频的公司。'], [6.3, '今天，是你入职的第一天。'], [11.4, '听说，园区门口已经有人架好了机位……'], [15.6, '']],
      title: 15.4,
    },
    ending: {
      dur: 8,
      cam: curve([[140, R + 18, -92], [108, R + 24, -70], [56, R + 20, -72], [30, R + 12, -104]]),
      look: curve([[80, R - 4, -132], [80, R - 2, -130], [80, R - 1, -128], [80, R, -126]]),
      hero: curve([[80, R - 14, -100], [84, R - 6, -112], [82, R + 1, -122], [80, R + 4, -126]]),
      heroDelay: 0, caps: [[0.5, '入职成功。'], [4.2, '明天，还会有新的镜头等着你。']], fireworks: true,
    },
  };
  // ---- valley2: the old shots were drawn for a terrace at y = 12 on the old valley; carry them to the island's terrace
  { const dy = Y - 12, lift = (cv) => cv.points.forEach((pt) => { pt.y += dy; }); for (const k of ['opening']) for (const c2 of ['cam', 'look', 'hero']) lift(SHOTS[k][c2]); }
  // ---- valley2: every level opens on its own shot — a crane down to the drone's shoulder — under the level card (ui.levelCard)
  { const P = (u, v, h) => { const w = plan(u, v, h); return [w.x, w.y, w.z]; }, F2 = SB.F2;
    const behind = (L, d = 3.5, up = 1.25) => { const s0 = L.start, yaw = s0.yaw, pt = s0.pitch ?? 0.14, cp = Math.cos(pt); return [s0.x + Math.sin(yaw) * cp * d, s0.y + up + Math.sin(pt) * d, s0.z + Math.cos(yaw) * cp * d]; };
    const ahead = (L, d = 14) => { const s0 = L.start, yaw = s0.yaw, pt = s0.pitch ?? 0.14; return [s0.x - Math.sin(yaw) * d, s0.y + 0.6 - Math.sin(pt) * d, s0.z - Math.cos(yaw) * d]; };
    const st = (L) => [L.start.x, L.start.y, L.start.z], by = Object.fromEntries(LEVELS.map((L) => [L.id, L]));
    const add = (id, dur, cam, look, hero) => { const L = by[id]; if (!L) return; SHOTS['intro_' + id] = { dur, raw: true, cam: curve([...cam, behind(L)]), look: curve([...look, ahead(L)]), hero: curve([...hero, st(L)]), heroDelay: 0.15, caps: [] }; };
    add('gate', 4.8, [[152, Y + 46, -20], [120, Y + 30, -40], [94, Y + 12, -51]], [[80, Y + 9, -130], [80, Y + 8, -122], [80, Y + 5, -106]], [[80, Y + 3.4, -40], [80, Y + 2.9, -52]]);
    { const s0 = by.atrium.start; add('atrium', 4.8, [P(14.3, 12.7, 11.5), P(14.1, 12.7, 9.7), P(13.85, 12.7, 7.7)], [P(31, 12.6, 5.2), P(31, 12.6, 5.8), P(31, 12.6, 6.3)], [[s0.x - 5, s0.y + 0.6, s0.z], [s0.x - 2.4, s0.y + 0.2, s0.z]]); }
    add('roof', 5.2, [[126, R - 34, -58], [108, R - 24, -62], [90, R - 15, -72]], [[80, R - 10, -128], [80, R - 5, -124], [80, R - 1, -121]], [[80, R - 24, -70], [80, R - 18, -78]]);
    add('weave', 4.2, [[112, Y + 18, -38], [94, Y + 10, -49]], [[80, Y + 6, -84], [80, Y + 6, -92]], [[80, Y + 6.6, -46], [80, Y + 6.1, -54]]);
  }
  const p = new THREE.Vector3(), q = new THREE.Vector3(), tan = new THREE.Vector3();
  const ease = (x) => x * x * (3 - 2 * x);
  c.play = (name, done) => { c.shot = SHOTS[name]; c.name = name; c.t = 0; c.done = done; c.active = true; c.cap = -1; G.ui.cine(true); G.audio.setMode('explore'); G.player.rig.root.visible = true; G.player.pose = name === 'ending' ? 'win' : 'play'; };
  // valley2 (film): a shot flown from data — dense samples at D.rate Hz of where the drone is, where the camera is and what it looks at,
  // its roll and field of view; D.indoor marks samples inside the building; D.tick(t, G) may animate the set
  const crA = (A, x, out) => { const n = A.length, i = Math.max(0, Math.min(n - 2, Math.floor(x))), f = Math.max(0, Math.min(1, x - i)), a = A[Math.max(0, i - 1)], b = A[i], d = A[i + 1], e2 = A[Math.min(n - 1, i + 2)], f2 = f * f, f3 = f2 * f;
    const h = (k) => 0.5 * (2 * b[k] + (-a[k] + d[k]) * f + (2 * a[k] - 5 * b[k] + 4 * d[k] - e2[k]) * f2 + (-a[k] + 3 * b[k] - 3 * d[k] + e2[k]) * f3); return out.set(h(0), h(1), h(2)); };
  c.playData = (D, done) => { c.shot = { dur: D.dur, data: D, caps: [], heroDelay: 0 }; c.name = 'data'; c.t = 0; c.done = done; c.active = true; c.cap = -1; G.player.rig.root.visible = true; G.player.pose = 'play'; G.audio.setMode('explore'); c.update(0); };
  c.skip = () => { if (!c.active || c.t < 0.4) return; finish(); };
  function finish() { c.active = false; if (G.ui.levelCardOff && c.name && c.name.startsWith('intro_')) G.ui.levelCardOff(); G.ui.cine(false); G.ui.caption(''); G.ui.titleCard(false); const d = c.done; c.done = null; G.player.pose = 'play'; if (d) d(); }
  c.update = (dt) => {
    if (!c.active) return; const s = c.shot, cam = G.camera, pl = G.player; c.t += dt;
    if (s.data) { const D = s.data, x = Math.min(c.t, D.dur) * D.rate, n = D.cam.length, i = Math.min(n - 1, Math.floor(x)), f = x - i, i1 = Math.min(n - 1, i + 1);
      crA(D.hero, x, pl.pos); crA(D.hero, x + 0.5, tan).sub(pl.pos); const sp = tan.length() * D.rate / 0.5; if (sp > 1e-3) tan.normalize(); pl.vel.copy(tan).multiplyScalar(sp); pl.speed = sp; pl.thrust = 1; if (sp > 0.5) { const fa = Math.atan2(tan.x, tan.z); let dd = fa - (c._fa ?? fa); dd = Math.atan2(Math.sin(dd), Math.cos(dd)); c._fa = fa; if (G.move && dt > 0) G.move.yawRate = (G.move.yawRate || 0) * 0.8 + 0.2 * dd / dt; pl.facing = fa; } pl.firing = false; pl.indoor = !!(D.indoor && D.indoor[i]);
      crA(D.cam, x, p); cam.position.copy(p); cam.up.set(0, 1, 0); crA(D.look, x, q); cam.lookAt(q); const roll = D.roll ? D.roll[i] + (D.roll[i1] - D.roll[i]) * f : 0; if (roll) cam.rotateZ(roll);
      const fov = D.fov ? D.fov[i] + (D.fov[i1] - D.fov[i]) * f : 60; if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
      if (D.tick) D.tick(c.t, G);
      if (c.t >= D.dur) { c.active = false; const d = c.done; c.done = null; if (d) d(); } return; }
    const k = Math.min(1, c.t / s.dur), e = ease(k);
    const hk = ease(Math.min(1, Math.max(0, (k - s.heroDelay) / (1 - s.heroDelay))));
    s.hero.getPoint(hk, pl.pos); s.hero.getTangent(Math.min(0.999, hk), tan);
    // the drone is small now: whenever the camera path comes near it, close the distance so it still reads on screen
    s.cam.getPoint(e, p); if (!s.raw) { const L = p.distanceTo(pl.pos); if (L < 60) p.sub(pl.pos).multiplyScalar(lerp(0.42, 1, smooth(10, 60, L))).add(pl.pos); } cam.position.copy(p); cam.up.set(0, 1, 0); s.look.getPoint(e, q); cam.lookAt(q);
    if (Math.abs(cam.fov - 52) > 0.01) { cam.fov = 52; cam.updateProjectionMatrix(); }
    const sp = hk > 0 && hk < 1 ? 16 : 0; pl.vel.copy(tan).multiplyScalar(sp); pl.speed = sp; pl.thrust = sp ? 1 : 0.2; pl.facing = Math.atan2(tan.x, tan.z); pl.firing = false;
    let ci = -1; for (let i = 0; i < s.caps.length; i++) if (c.t >= s.caps[i][0]) ci = i;
    if (ci !== c.cap) { c.cap = ci; G.ui.caption(ci >= 0 ? s.caps[ci][1] : ''); }
    if (s.title) G.ui.titleCard(c.t >= s.title);
    if (s.fireworks && Math.random() < dt * 5) G.fx.burst.poof(p.set(80 + (Math.random() - 0.5) * 70, R + Math.random() * 22, -126 + (Math.random() - 0.5) * 40), 1.4);
    if (c.t >= s.dur) finish();
  };
  c.dur = (name) => SHOTS[name].dur;
  c.has = (name) => !!SHOTS[name];
  return c;
}
