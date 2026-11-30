// Boot, quality management and the frame loop. Systems live in their own modules:
// world/ (世界) · player.js (我们) · movement.js (移动) · enemies.js + boss.js (敌人) · audio.js (音频) · ui.js (用户界面)
// plus game.js / levels.js (flow, levels, story) and cine.js (cutscenes).
import * as THREE from '../vendor/three.module.js';
import { QUALITY } from './config.js';
import { initMaterials } from './toon.js';
import { createWorld, LAY } from './world/index.js';
import { createFx } from './fx.js';
import { createInput } from './input.js';
import { createPlayer } from './player.js';
import { createMovement } from './movement.js';
import { createEnemies } from './enemies.js';
import { createAudio } from './audio.js';
import { createUI } from './ui.js';
import { createGame } from './game.js';
import { createCine } from './cine.js';
import { createBot } from './bot.js';
import { createPost } from './post.js';
import { createRings } from './rings.js';
import { params, flag, deviceTier } from './device.js';

const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* optional */ } } };

const TIERS = ['high', 'med', 'low'];

async function boot() {
  const canvas = document.getElementById('view'), app = document.getElementById('app');
  const caps = QUALITY[deviceTier]; // what gets built; runtime quality can only go down from here
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: caps.aa, powerPreference: 'high-performance', alpha: false, stencil: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = caps.shadow > 0; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, 0.07, 2600);   // near plane for a camera a hand's width from a chair leg
  const G = { THREE, renderer, scene, camera, Q: caps, quality: caps, qualityName: deviceTier, qualityMode: 'auto', state: 'load', phase: 'explore', time: 0, dt: 0, frame: 0, hitStop: 0,
    sun: new THREE.Vector3(0.46, 0.7, 0.55).normalize(), uniforms: { uTime: { value: 0 } }, params, flag };
  window.__game = G;
  initMaterials();
  G.audio = createAudio(G);
  G.ui = createUI(G);
  if (flag('mute') || store.get('valley-sound') === '0') G.audio.setOn(false);

  let dyn = 1;
  function resize() {
    const w = app.clientWidth || innerWidth, h = app.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, G.quality.dpr) * dyn); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));
  resize();

  G.world = await createWorld(G, (k, t) => G.ui.loadProgress(k, t));
  if (/[?&]title3d=1/.test(location.search)) await (await import('./title3d.js')).addTitle3D(G);
  G.fx = createFx(G);
  G.input = createInput(G);
  G.player = createPlayer(G);
  G.move = createMovement(G);
  G.enemies = createEnemies(G);
  G.rings = createRings(G);
  G.game = createGame(G);
  G.cine = createCine(G);

  function applyQuality(name) {
    const q = QUALITY[name]; G.quality = q; G.qualityName = name;
    G.world.setQuality(q, caps); G.player.setQuality(q); G.enemies.setQuality(q); resize();
  }
  G.setQualityMode = (mode) => {
    G.qualityMode = mode; store.set('valley-quality', mode); dyn = 1; slow = 0;
    const want = mode === 'auto' ? deviceTier : mode;
    applyQuality(TIERS[Math.max(TIERS.indexOf(want), TIERS.indexOf(deviceTier))]); // never above what was built
    G.ui.refreshLabels();
  };

  // frame-time watchdog: trim resolution first, then drop a tier (auto mode only)
  let acc = 0, n = 0, slow = 0, fps = 60, worst = 0; const statsEl = document.getElementById('stats'); let showStats = !!flag('stats');
  G.perf = { fps: 60, ms: 16.7, dyn: 1, worst: 0, frames: 0, minFps: 999, slowFrames: 0 };
  function watch(raw) {
    if (raw > 0.25) return; acc += raw; n++; worst = Math.max(worst, raw); G.perf.frames++; if (raw > 0.034 && G.state === 'play') G.perf.slowFrames++;
    if (acc < 1) return;
    const ms = acc / n * 1000; fps = 1000 / ms; G.perf.fps = fps; G.perf.ms = ms; G.perf.worst = worst * 1000; acc = 0; n = 0; worst = 0; if (G.state === 'play') G.perf.minFps = Math.min(G.perf.minFps, fps);
    if (ms > 18.4 && G.state !== 'load') {
      if (dyn > 0.62) { dyn = Math.max(0.6, dyn - (ms > 24 ? 0.15 : 0.08)); resize(); }
      else if (G.qualityMode === 'auto' && ++slow >= 3) { const i = TIERS.indexOf(G.qualityName); if (i < TIERS.length - 1) { applyQuality(TIERS[i + 1]); dyn = 0.85; resize(); G.ui.refreshLabels(); } slow = 0; }
    } else if (ms < 16.95 && dyn < 1) { dyn = Math.min(1, dyn + 0.04); resize(); slow = 0; }
    G.perf.dyn = dyn;
    if (showStats) statsEl.textContent = `${fps.toFixed(0)} fps · ${ms.toFixed(1)} ms · ${G.qualityName} ×${dyn.toFixed(2)} · ${renderer.info.render.calls} calls · ${(renderer.info.render.triangles / 1000).toFixed(0)}k tris`;
  }
  addEventListener('keydown', (e) => { if (e.code === 'Backquote') { showStats = !showStats; statsEl.hidden = !showStats; } });
  statsEl.hidden = !showStats;

  const savedQ = flag('quality') || store.get('valley-quality');
  G.setQualityMode(['auto', 'high', 'med', 'low'].includes(savedQ) ? savedQ : 'auto');

  const bot = flag('bot') ? createBot(G, flag('bot'), flag('persona') || (flag('lazy') ? 'novice' : 'expert')) : null;
  const blank = { moveX: 0, moveY: 0, up: 0, lookX: 0, lookY: 0, fire: false, sprint: false, dodge: false, pause: false, confirm: false, view: false, device: 'kbm', assist: 0 };
  const focus = new THREE.Vector3(), look = new THREE.Vector3();

  const L0 = G.game.levels[0].start; G.player.reset(L0.x, L0.y, L0.z, L0.yaw + Math.PI, 0); G.move.snap(L0.yaw, 0.14);
  // warm-up frame behind the loading screen: every material, shadow pass included
  G.enemies.prewarm(true); G.rings.prewarm(true); camera.position.set(80, 20, -78); camera.lookAt(80, 13, -104);
  G.fx.fire(new THREE.Vector3(80, 14, -90), new THREE.Vector3(0, 0, -1), { speed: 1, dmg: 0, color: 0xffffff, core: 0xffffff }); G.fx.burst.poof(new THREE.Vector3(80, 13, -100)); G.fx.ring(new THREE.Vector3(80, 12, -100)); G.fx.arc(new THREE.Vector3(80, 14, -95), new THREE.Vector3(82, 15, -99), 0xffffff); G.fx.drop(new THREE.Vector3(84, 12, -100));
  G.world.update(0.016, 0, focus.set(80, 12, -100)); renderer.render(scene, camera);
  G.enemies.prewarm(false); G.rings.prewarm(false); G.enemies.reset(); G.fx.clear();
  G.state = 'title'; G.ui.show('title'); G.ui.setDevice(G.input.device); G.ui.refreshLabels(); G.ui.refreshTitle();
  G.ui.hideLoad();
  // links that start in the air: #level-2 opens one level, #play (or #skip) goes straight into the story's current level.
  // Nothing has been clicked yet in that case, so sound waits for the first key or tap.
  const quick = () => { if (G.state !== 'title' || bot) return; if (flag('level') !== null) G.game.pick(+flag('level') || 0); else G.game.quick(); for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => G.audio.resume(), { once: true });
    if (G.input.device === 'kbm') G.ui.toast('先点一下画面，鼠标和键盘才归游戏管', 6); };
  if (flag('level') !== null || flag('skip') || flag('play')) quick();
  addEventListener('hashchange', () => { if (/^#(play|skip)$/.test(location.hash)) quick(); });   // an Artifact may hand the #name over after the page is up

  addEventListener('blur', () => { if (G.state === 'play' && !bot) G.game.pause(); });   // clicked away: hold the fight
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.state === 'play' && !bot) G.game.pause(); G.audio.suspend(); } else if (G.audio.ready && G.state !== 'title') G.audio.resume(); });

  const post = createPost(G), postOn = flag('post') !== '0';   // the painted look; ?post=0 turns it off
  G.post = post;
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now; const dt = Math.min(Math.max(raw, 0), 0.05);
    watch(raw); G.dt = dt; G.frame++;
    if (bot) bot.update(dt);
    const it = G.input.frame(dt);
    G.game.update(dt, it);
    if (G.state !== 'pause') {
      // a few frames of near-stop when an enemy goes down: the knock-out has weight
      let sdt = dt; if (G.hitStop > 0) { G.hitStop -= dt; sdt = dt * 0.08; }
      G.time += sdt; G.uniforms.uTime.value = G.time;
      if (G.state === 'title' || G.state === 'select') {
        const t = G.time; camera.position.set(-22 + 30 * Math.sin(t * 0.05), 44 + 4 * Math.sin(t * 0.08), 44 + 14 * Math.cos(t * 0.05));
        camera.lookAt(look.set(70, 15, -104)); if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
        focus.set(LAY.arena.x, LAY.plateau.y, LAY.arena.z); G.player.rig.root.visible = false;
      } else if (G.state === 'cutscene') { G.cine.update(dt); focus.copy(G.player.pos); }
      else {
        G.player.rig.root.visible = !(G.move.hideRig && G.state === 'play');
        const frozen = G.state !== 'play' || (G.game.endT > 0 && G.game.endWin);
        if (frozen) { blank.lookX = G.state === 'play' ? 0 : -dt * 0.1; blank.device = it.device; G.move.update(sdt, blank); } else G.move.update(sdt, it);
        G.player.update(sdt); focus.copy(G.player.pos);
      }
      G.rings.update(sdt); G.enemies.update(sdt); G.player.animate(sdt); G.fx.update(sdt); G.world.update(sdt, G.time, focus);
    }
    G.ui.update(dt);
    G.audio.update(dt, { height: camera.position.y, speed: G.state === 'play' ? G.player.speed : 0, firing: G.state === 'play' && G.player.firing });
    if (G.debugCam) { const d = G.debugCam; camera.position.set(d[0], d[1], d[2]); camera.up.set(d[7] || 0, d[7] ? 0 : 1, d[7] ? -1 : 0); camera.lookAt(d[3], d[4], d[5]); camera.fov = d[6] || 50; camera.updateProjectionMatrix(); }   // test tools only
    const pq = postOn ? (G.quality.post | 0) : 0; if (pq) post.render(scene, camera, pq); else renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
  window.READY = true;
  // display face for titles; loaded late so a slow font host never holds up the game
  const font = document.createElement('link'); font.rel = 'stylesheet'; font.href = 'https://fonts.googleapis.com/css2?family=ZCOOL+QingKe+HuangYou&display=swap'; document.head.appendChild(font);
}
export const ready = boot();   // boot.js waits on this and reports a failure on the loading screen
