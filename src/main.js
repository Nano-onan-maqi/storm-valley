// 飓风谷 2 — boot, frame loop, capture hooks.
// The island, meadow, water, sky and the HDR frame pipeline are the engine's (a fork of petalwake, MIT — see README);
// the campus, the game and its people are the round-4 《飓风谷》 modules in src/v/, running in the engine's world scene.
import * as THREE from 'three';
import { U, applyEnv } from './core/ctx.js';
import { Pipeline } from './core/pipeline.js';
import { Terrain, makeNoiseTexture, dataTex } from './world/terrain.js';
import { Sky } from './world/sky.js';
import { Water } from './world/water.js';
import { CloudBaker } from './world/clouds.js';
import { Meadow } from './world/meadow.js';
import { Wake } from './fx/wake.js';
import { VortexWake } from './fx/vortex.js';
import { Strip } from './fx/strip.js';
import { WindFX } from './fx/windfx.js';
import { River } from './world/river.js';
import { Props } from './world/props.js';

import { QUALITY } from './v/config.js';
import { initMaterials } from './v/toon.js';
import { createWorld, LAY } from './v/world/index.js';
import { createFx } from './v/fx.js';
import { createInput } from './v/input.js';
import { createPlayer } from './v/player.js';
import { createMovement } from './v/movement.js';
import { createEnemies } from './v/enemies.js';
import { createAudio } from './v/audio.js';
import { createUI } from './v/ui.js';
import { createGame } from './v/game.js';
import { createCine } from './v/cine.js';
import { createBot } from './v/bot.js';
import { createRings } from './v/rings.js';
import { CampusGround, ActorShadow } from './campus.js';
import { createCloudSea } from './v/cloudsea.js';
import { createStorm } from './v/storm.js';
import { createEntrance } from './v/entrance.js';

const params = new URLSearchParams(location.search), hash = location.hash.replace('#', '');
const flag = (k) => params.get(k) ?? (hash.startsWith(k + '-') ? hash.slice(k.length + 1) : hash === k ? '1' : null);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* optional */ } } };

async function boot() {
  const canvas = document.getElementById('view'), app = document.getElementById('app');
  const caps = QUALITY.high;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
  renderer.autoClear = true; renderer.setClearColor(0x000000, 1); renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
  renderer.shadowMap.enabled = caps.shadow > 0; renderer.shadowMap.type = THREE.PCFShadowMap;
  const camera = new THREE.PerspectiveCamera(58, 1, 0.07, 60000);
  const world = new THREE.Scene(), pipeline = new Pipeline(renderer);
  if (!pipeline.reversed) { camera.near = 0.3; camera.far = 40000; camera.updateProjectionMatrix(); }
  const E = { renderer, camera, world, pipeline, U, time: 0 };   // the engine side
  window.PW = E;
  const G = { THREE, renderer, scene: world, camera, Q: caps, quality: caps, qualityName: 'high', qualityMode: 'high', state: 'load', phase: 'explore', time: 0, dt: 0, frame: 0, hitStop: 0,
    sun: U.uSunDir.value, uniforms: { uTime: { value: 0 } }, params, flag, E };
  window.__game = G;
  initMaterials();
  G.audio = createAudio(G);
  G.ui = createUI(G);
  if (flag('mute') || store.get('valley-sound') === '0') G.audio.setOn(false);

  let maxDpr = Number(params.get('dpr')) || 1.5, dyn = 1;   // dyn: the frame-time watchdog's share of the resolution (below)
  function resize() {
    const w = app.clientWidth || innerWidth, h = app.clientHeight || innerHeight; if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, maxDpr) * dyn;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); pipeline.setSize(w, h, dpr);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  E.resize = resize; addEventListener('resize', resize);
  const tick = () => new Promise((r) => setTimeout(r, 0)), load = (k, t) => G.ui.loadProgress(k, t);

  // ---------------------------------------------------------------- the island
  applyEnv('afternoon');
  const noise = makeNoiseTexture(); U.uNoiseTex.value = noise.texture;
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); blank.needsUpdate = true;
  for (const k of ['uWakeTex', 'uStripTex', 'uShadowTex', 'uTownSh0', 'uTownSh1', 'uTownMask0', 'uTownMask1']) U[k].value = blank;
  load(0.06, '升起山谷');
  const propsLoad = Props.load();
  const terrain = (E.terrain = await Terrain.load(renderer));
  terrain.mainView.mesh.renderOrder = 500; world.add(terrain.mainView.mesh); await tick();
  load(0.3, '种花');
  const meadow = (E.meadow = new Meadow(terrain, params.get('q') || 'high')); world.add(meadow.group);
  const sky = (E.sky = new Sky()); world.add(sky.mesh);
  const clouds = (E.clouds = new CloudBaker(renderer)); clouds.begin();
  while (!clouds.done) { load(0.34 + 0.3 * clouds.step(2), '画天'); await tick(); }
  sky.cloudTex.value = clouds.texture; sky.cloudOn.value = 1;
  const water = (E.water = new Water(sky)); water.setupReflection(renderer, terrain); world.add(water.mesh);
  const river = (E.river = new River(terrain, terrain.meta, sky)); world.add(river.group);
  water.material.uniforms.uFallBase.value.set(river.fall.base.x, river.fall.base.z, river.fall.hw * 1.6);
  const props = (E.props = await propsLoad); world.add(props.group); if (props.overlay) pipeline.overlay.add(props.overlay);
  pipeline.overlay.environment = sky.bakeEnvironment(renderer);
  const vortex = (E.vortex = new VortexWake(terrain)); vortex.river = river;
  E.wake = new Wake(renderer, vortex); E.strip = new Strip(renderer, vortex);
  const wfx = (E.fx = new WindFX(terrain, noise, pipeline.uDepth)); wfx.vortex = vortex; wfx.strip = E.strip; wfx.river = river; pipeline.overlay.add(wfx.group);

  // ---------------------------------------------------------------- the campus and the game
  resize();
  G.world = await createWorld(G, load, terrain);
  const ground = (E.ground = new CampusGround(renderer, dataTex)); ground.paint(LAY); ground.bakeShadow(G.world.casters);
  const actorShadow = (E.actorShadow = new ActorShadow(renderer));
  if (/[?&]title3d=1/.test(location.search)) G.title3d = await (await import('./v/title3d.js')).addTitle3D(G);
  if (/[?&]title10=1/.test(location.search)) G.title10 = await (await import('./v/title10.js')).addTitle10(G);   // v10: the outlined title of the ending
  G.fx = createFx(G);
  G.input = createInput(G);
  G.player = createPlayer(G);
  G.move = createMovement(G);
  G.enemies = createEnemies(G);
  G.rings = createRings(G);
  G.game = createGame(G);
  G.cine = createCine(G);
  G.cloudsea = createCloudSea(G); if (flag('clouds3d')) G.cloudsea.show(true);   // v9: a cloud deck to dive through
  G.entrance = createEntrance(G);   // v9: 开拍 — every level's entrance
  G.storm = createStorm(G); if (flag('storm')) { G.storm.set(1, 0.01); G.storm.setRain(1); } if (flag('dusk')) G.storm.setDusk(1);   // v9: the weather Tim arrives in
  G.setQualityMode = () => { G.ui.refreshLabels(); };
  G.post = { __wrapped: true };   // the capture scripts' spectator camera is honoured in render() below
  G.perf = { fps: 60, ms: 16.7, dyn: 1, worst: 0, frames: 0, minFps: 999, slowFrames: 0 };
  G.world.setQuality(caps, caps); G.player.setQuality(caps); G.enemies.setQuality(caps);

  const bot = flag('bot') ? createBot(G, flag('bot'), flag('persona') || (flag('lazy') ? 'novice' : 'expert')) : null;
  const blankIn = { moveX: 0, moveY: 0, up: 0, lookX: 0, lookY: 0, fire: false, sprint: false, dodge: false, pause: false, confirm: false, view: false, device: 'kbm', assist: 0 };
  const focus = new THREE.Vector3(), look = new THREE.Vector3(), Y0 = LAY.plateau.y - 12;   // the old game's terrace stood at y = 12

  const L0 = G.game.levels[0].start; G.player.reset(L0.x, L0.y, L0.z, L0.yaw + Math.PI, 0); G.move.snap(L0.yaw, 0.14);
  load(0.94, '就位');
  G.enemies.prewarm(true); G.rings.prewarm(true); camera.position.set(80, Y0 + 20, -78); camera.lookAt(80, Y0 + 13, -104);
  G.world.update(0.016, 0, focus.set(80, Y0 + 12, -100));
  G.enemies.prewarm(false); G.rings.prewarm(false); G.enemies.reset(); G.fx.clear();
  G.state = 'title'; G.ui.show('title'); G.ui.setDevice(G.input.device); G.ui.refreshLabels(); G.ui.refreshTitle();
  G.ui.hideLoad();
  // links that start in the air: #level-2 opens one level, #play (or #skip) the story's current one. Nothing has been
  // clicked yet in that case, so sound waits for the first key or tap.
  const quick = () => { if (G.state !== 'title' || bot) return; if (flag('level') !== null) G.game.pick(+flag('level') || 0); else if (flag('skip')) G.game.pick(0); else G.game.quick();
    for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => G.audio.resume(), { once: true }); };
  if (flag('level') !== null || flag('skip') || flag('play')) quick();
  addEventListener('hashchange', () => { if (location.hash === '#play') quick(); });
  addEventListener('blur', () => { if (G.state === 'play' && !bot) G.game.pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.state === 'play' && !bot) G.game.pause(); G.audio.suspend(); } else if (G.audio.ready && G.state !== 'title') G.audio.resume(); });

  // the drone as the wind sees it: what the wake, the petals and the grass read (the engine's "flight")
  const FA = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), fwd: new THREE.Vector3(0, 0, -1), speed: 0, yaw: 0, pitch: 0, roll: 0, turnRate: 0, agl: 100, surfaceY: 0, overWater: false, boosting: 0, touchdown: 0, gust: 0,
    surfaceAt(x, z) { return Math.max(terrain.heightAt(x, z), 0); } };
  let lastYaw = 0;
  function syncWind(dt) {
    const p = G.player, show = G.state === 'play' || G.state === 'cutscene' || G.state === 'dialog';
    FA.pos.copy(p.pos); FA.vel.copy(p.vel); const sp = p.vel.length();
    // the wake is tuned for a broom at 30–55 m/s; the drone is slower and smaller, so its speed is scaled up for the air's sake
    FA.speed = show && !p.indoor ? sp * 1.9 : 0;
    if (sp > 0.5) FA.fwd.copy(p.vel).multiplyScalar(1 / sp); FA.yaw = Math.atan2(FA.fwd.x, -FA.fwd.z); FA.pitch = Math.asin(THREE.MathUtils.clamp(FA.fwd.y, -1, 1));
    let dy = FA.yaw - lastYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); lastYaw = FA.yaw; FA.turnRate += (THREE.MathUtils.clamp(dy / Math.max(dt, 1e-3), -3, 3) - FA.turnRate) * Math.min(1, 9 * dt);
    const gy = terrain.heightAt(p.pos.x, p.pos.z); FA.overWater = gy < 0.25; FA.surfaceY = Math.max(gy, 0); FA.agl = p.indoor ? 100 : p.pos.y - FA.surfaceY;
    FA.boosting += ((p.boosting ? 1 : 0) - FA.boosting) * Math.min(1, 3 * dt);
  }
  E.FA = FA;

  function stepWorld(dt, raw = dt) {
    G.dt = dt; G.frame++;
    if (bot) bot.update(dt);
    const it = G.input.frame(dt);
    G.game.update(dt, it);
    if (G.state !== 'pause') {
      let sdt = dt * (G.timeScale ?? 1); if (G.hitStop > 0) { G.hitStop -= dt; sdt = dt * 0.08; }
      G.time += sdt; G.uniforms.uTime.value = G.time;
      if (G.state === 'title' || G.state === 'select') {
        const t = G.time; camera.position.set(-22 + 30 * Math.sin(t * 0.05), Y0 + 44 + 4 * Math.sin(t * 0.08), 44 + 14 * Math.cos(t * 0.05));
        camera.up.set(0, 1, 0); camera.lookAt(look.set(70, Y0 + 15, -104)); if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
        focus.set(LAY.arena.x, LAY.plateau.y, LAY.arena.z); G.player.rig.root.visible = false;
      } else if (G.state === 'cutscene') { if (G.entrance.active) G.entrance.update(dt); else G.cine.update(dt); focus.copy(G.player.pos); }
      else {
        G.player.rig.root.visible = !(G.move.hideRig && G.state === 'play');
        const frozen = G.state !== 'play' || (G.game.endT > 0 && G.game.endWin);
        if (frozen) { blankIn.lookX = G.state === 'play' ? 0 : -dt * 0.1; blankIn.device = it.device; G.move.update(sdt, blankIn); } else G.move.update(sdt, it);
        G.player.update(sdt); focus.copy(G.player.pos);
      }
      G.rings.update(sdt); G.enemies.update(sdt); G.player.animate(sdt); G.fx.update(sdt); G.world.update(sdt, G.time, focus); G.storm.update(sdt, dt);
      // the island's air
      E.time += sdt; U.uTime.value = E.time;
      syncWind(sdt);
      vortex.update(sdt, FA, E.time, wfx.env.wind); E.wake.update(sdt, FA); if (G.state === 'play') E.strip.update(sdt);
      wfx.update(sdt, E.time, FA, camera, 1, pipeline.size, pipeline.reversed);
      river.update(sdt, wfx.sprites, camera.position, wfx.sunTint(1));
      U.uRider.value.set(FA.pos.x, FA.pos.y, FA.pos.z, FA.speed); U.uRiderVel.value.copy(FA.vel);
      pipeline.params.speed = THREE.MathUtils.clamp((G.player.speed - 14) / 22, 0, 1) * (G.state === 'play' ? 1 : 0);
    }
    G.ui.update(dt);
    G.audio.update(dt, { height: camera.position.y - Y0, speed: G.state === 'play' ? G.player.speed : 0, firing: G.state === 'play' && G.player.firing });
    if (G.debugCam) { const d = G.debugCam; camera.position.set(d[0], d[1], d[2]); camera.up.set(d[7] || 0, d[7] ? 0 : 1, d[7] ? -1 : 0); camera.lookAt(d[3], d[4], d[5]); camera.fov = d[6] || 50; camera.updateProjectionMatrix(); }
    E.onStep?.(dt);
  }
  function render(dt) {
    if (!pipeline.sceneRT) { resize(); if (!pipeline.sceneRT) return; }
    // a spectator camera (the film's capture scripts: window.__specCam) is used only to draw the frame — the game keeps its own
    const cam = window.__specOn && window.__specCam ? window.__specCam : camera;
    cam.updateMatrixWorld(); U.uCamPos.value.copy(cam.position);
    G.cloudsea.update(cam, dt); if (G.storm) G.storm.frame(cam, dt);
    actorShadow.render(G, pipeline.reversed);
    water.renderReflection(cam, pipeline.size);
    terrain.select(terrain.mainView, cam);
    meadow.update(cam); water.update(cam);
    renderer.info.reset();
    pipeline.render(world, cam, dt);
  }
  // capture hooks: fixed-step simulation and exact-size frames, no clocks involved
  E.step = (dt = 1 / 60) => stepWorld(dt); E.renderOnce = (dt = 1 / 60) => render(dt); E.capturing = false;
  E.setSize = (w, h) => { renderer.setPixelRatio(1); renderer.setSize(w, h, false); pipeline.setSize(w, h, 1); camera.aspect = w / h; camera.updateProjectionMatrix(); };

  // Frame-time watchdog. The engine was tuned on one fast machine; on a visitor's laptop the resolution gives way
  // first (down to 55%), then the meadow thins out, and if it is still a slideshow the lighter game is offered.
  // It measures real frames only, so the film's capture harness (E.capturing, fixed steps) never sees it act.
  const MEADOW = ['high', 'medium', 'low']; let acc = 0, n = 0, worst = 0, slow = 0, mq = Math.max(0, MEADOW.indexOf(meadow.quality)), told = false;
  const fixed = params.get('dpr') !== null || flag('nowatch');
  function watch(raw) {
    if (raw > 0.25) return; acc += raw; n++; worst = Math.max(worst, raw); G.perf.frames++; if (raw > 0.034 && G.state === 'play') G.perf.slowFrames++;
    if (acc < 1) return;
    const ms = acc / n * 1000, fps = 1000 / ms; G.perf.fps = fps; G.perf.ms = ms; G.perf.worst = worst * 1000; acc = 0; n = 0; worst = 0; if (G.state === 'play') G.perf.minFps = Math.min(G.perf.minFps, fps);
    if (fixed || G.state === 'load') return;
    if (ms > 19.5) {
      if (dyn > 0.56) { dyn = Math.max(0.55, dyn - (ms > 28 ? 0.15 : 0.08)); resize(); slow = 0; }
      else if (++slow >= 3) { slow = 0; if (mq < MEADOW.length - 1) meadow.setQuality(MEADOW[++mq]); else if (ms > 40 && !told && document.documentElement.dataset.lite) { told = true; G.ui.toast('这台设备带不动完整版：暂停菜单里可以换成轻量版', 8); } }
    } else if (ms < 16.95 && dyn < 1) { dyn = Math.min(1, dyn + 0.04); resize(); slow = 0; }
    G.perf.dyn = dyn; G.perf.meadow = MEADOW[mq];
  }

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (E.capturing) return;
    const raw = (now - last) / 1000; last = now; const dt = Math.min(Math.max(raw, 0), 0.05);
    watch(raw); stepWorld(dt, raw); render(dt);
  }
  requestAnimationFrame(frame);
  window.READY = true;
}
export const ready = boot();   // boot.js waits on this and reports a failure on the loading screen
