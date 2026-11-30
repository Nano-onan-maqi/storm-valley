// In-engine cutscenes: the camera and the pilot's drone ride splines, captions appear on cue.
// "opening" is the fly-in from above the cloud sea to the campus gate; "ending" circles the roof.
import * as THREE from '../vendor/three.module.js';
import { LAY } from './world/index.js';
import { ROOF } from './levels.js';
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
  const p = new THREE.Vector3(), q = new THREE.Vector3(), tan = new THREE.Vector3();
  const ease = (x) => x * x * (3 - 2 * x);
  c.play = (name, done) => { c.shot = SHOTS[name]; c.name = name; c.t = 0; c.done = done; c.active = true; c.cap = -1; G.ui.cine(true); G.audio.setMode('explore'); G.player.rig.root.visible = true; G.player.pose = name === 'ending' ? 'win' : 'play'; };
  c.skip = () => { if (!c.active || c.t < 0.4) return; finish(); };
  function finish() { c.active = false; G.ui.cine(false); G.ui.caption(''); G.ui.titleCard(false); const d = c.done; c.done = null; G.player.pose = 'play'; if (d) d(); }
  c.update = (dt) => {
    if (!c.active) return; const s = c.shot, cam = G.camera, pl = G.player; c.t += dt;
    const k = Math.min(1, c.t / s.dur), e = ease(k);
    const hk = ease(Math.min(1, Math.max(0, (k - s.heroDelay) / (1 - s.heroDelay))));
    s.hero.getPoint(hk, pl.pos); s.hero.getTangent(Math.min(0.999, hk), tan);
    // the drone is small now: whenever the camera path comes near it, close the distance so it still reads on screen
    s.cam.getPoint(e, p); { const L = p.distanceTo(pl.pos); if (L < 60) p.sub(pl.pos).multiplyScalar(lerp(0.42, 1, smooth(10, 60, L))).add(pl.pos); } cam.position.copy(p); s.look.getPoint(e, q); cam.lookAt(q);
    if (Math.abs(cam.fov - 52) > 0.01) { cam.fov = 52; cam.updateProjectionMatrix(); }
    const sp = hk > 0 && hk < 1 ? 16 : 0; pl.vel.copy(tan).multiplyScalar(sp); pl.speed = sp; pl.thrust = sp ? 1 : 0.2; pl.facing = Math.atan2(tan.x, tan.z); pl.firing = false;
    let ci = -1; for (let i = 0; i < s.caps.length; i++) if (c.t >= s.caps[i][0]) ci = i;
    if (ci !== c.cap) { c.cap = ci; G.ui.caption(ci >= 0 ? s.caps[ci][1] : ''); }
    if (s.title) G.ui.titleCard(c.t >= s.title);
    if (s.fireworks && Math.random() < dt * 5) G.fx.burst.poof(p.set(80 + (Math.random() - 0.5) * 70, R + Math.random() * 22, -126 + (Math.random() - 0.5) * 40), 1.4);
    if (c.t >= s.dur) finish();
  };
  c.dur = (name) => SHOTS[name].dur;
  return c;
}
