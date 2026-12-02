// Test bot / play-tester. It plays through the same input layer a person uses — synthetic key and mouse
// events, a fake gamepad, or pointer events on the touch controls — as one of three personas, and records
// what happened: which controls worked, how long each fight took, how often a telegraphed attack landed.
//   ?bot=kbm|pad|touch  &persona=expert|regular|novice  &run=story|level  &level=0..2  &watch=1 (sit through the cutscene)
import { angDiff, clamp } from './util.js';
import { LAY } from './world/index.js';
import { TUNE } from './config.js';

const PERSONA = {
  // react: seconds before a telegraph registers; aim: tracking gain; wobble: aim error (rad); dodge: share of threats answered;
  // jitter: timing error on the roll (s); focus: goes for whoever is winding up (to spoil the shot)
  expert: { name: '高手', react: 0.15, aim: 11, wobble: 0, dodge: 1, jitter: 0.02, focus: true, fireCone: 0.14 },
  regular: { name: '普通玩家', react: 0.28, aim: 6, wobble: 0.03, dodge: 0.7, jitter: 0.1, focus: true, fireCone: 0.2 },
  novice: { name: '新手', react: 0.5, aim: 3, wobble: 0.07, dodge: 0.3, jitter: 0.22, focus: false, fireCone: 0.3 },
};

function kbmDevice(G) {
  const canvas = G.renderer.domElement, held = new Set(); let fire = false, lookBtn = false;
  const key = (code, down) => { if (held.has(code) === down) return; down ? held.add(code) : held.delete(code); window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true })); };
  const mouse = (type, button, extra = {}) => (type === 'mousedown' ? canvas : window).dispatchEvent(new MouseEvent(type, { button, buttons: (fire ? 1 : 0) | (lookBtn ? 2 : 0), bubbles: true, cancelable: true, ...extra }));
  return {
    name: 'kbm',
    move(x, y) { key('KeyD', x > 0.35); key('KeyA', x < -0.35); key('KeyW', y > 0.35); key('KeyS', y < -0.35); },
    up(v) { key('KeyE', v > 0.3); key('KeyQ', v < -0.3); },
    look(dyaw, dpitch) { if (!fire && !lookBtn) { lookBtn = true; mouse('mousedown', 2); } mouse('mousemove', 0, { movementX: -dyaw / 0.0023, movementY: dpitch / 0.0023 }); },
    fire(on) { if (on === fire) return; fire = on; mouse(on ? 'mousedown' : 'mouseup', 0); },
    sprint(on) { key('ShiftLeft', on); },
    dodge() { key('Space', true); setTimeout(() => key('Space', false), 60); },
    pause() { key('Escape', true); key('Escape', false); },
    confirm() { key('Enter', true); key('Enter', false); },
    release() { for (const k of [...held]) key(k, false); this.fire(false); },
  };
}
function padDevice() {
  const pad = { connected: true, id: 'Test Bot Pad (STANDARD GAMEPAD)', index: 0, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
  navigator.getGamepads = () => [pad];
  const btn = (i, on) => { pad.buttons[i].pressed = on; pad.buttons[i].value = on ? 1 : 0; pad.timestamp = performance.now(); };
  const tap = (i) => { btn(i, true); setTimeout(() => btn(i, false), 80); };
  return {
    name: 'pad', pad,
    move(x, y) { pad.axes[0] = x; pad.axes[1] = -y; },
    up(v) { btn(5, v > 0.3); btn(4, v < -0.3); },
    look(dyaw, dpitch, dt) { const rx = clamp(-dyaw / (3.0 * dt), -1, 1), ry = clamp(dpitch / (1.9 * dt), -1, 1); pad.axes[2] = Math.abs(rx) < 0.004 ? 0 : Math.sign(rx) * (0.17 + 0.83 * Math.sqrt(Math.abs(rx))); pad.axes[3] = Math.abs(ry) < 0.004 ? 0 : Math.sign(ry) * (0.17 + 0.83 * Math.sqrt(Math.abs(ry))); },
    fire(on) { btn(7, on); }, sprint(on) { btn(6, on); }, dodge() { tap(0); }, pause() { tap(9); }, confirm() { tap(0); },
    release() { pad.axes.fill(0); for (let i = 0; i < 17; i++) btn(i, false); },
  };
}
function touchDevice(G) {
  const $ = (id) => document.getElementById(id), layer = $('touch'); let stick = null, look = null, fire = null, upv = 0;
  const ev = (target, type, id, x, y) => target.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 11, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  const centre = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const tap = (el, id) => { const [x, y] = centre(el); ev(el, 'pointerdown', id, x, y); setTimeout(() => ev(window, 'pointerup', id, x, y), 70); };
  return {
    name: 'touch',
    move(x, y) {
      const l = Math.hypot(x, y);
      if (l < 0.05) { if (stick) { ev(window, 'pointerup', 11, stick.x, stick.y); stick = null; } return; }
      if (!stick) { stick = { ox: 110, oy: innerHeight - 150, x: 110, y: innerHeight - 150 }; ev(layer, 'pointerdown', 11, stick.ox, stick.oy); }
      stick.x = stick.ox + x * 58; stick.y = stick.oy - y * 58; ev(window, 'pointermove', 11, stick.x, stick.y);
    },
    up(v) { const s = v > 0.3 ? 1 : v < -0.3 ? -1 : 0; if (s === upv) return; if (upv) ev(window, 'pointerup', 16, 0, 0); upv = s; if (s) { const el = $(s > 0 ? 'tUp' : 'tDown'), [x, y] = centre(el); ev(el, 'pointerdown', 16, x, y); } },
    look(dyaw, dpitch) {
      const s = fire || look || (look = (() => { const o = { x: innerWidth * 0.7, y: innerHeight * 0.4, id: 12 }; ev(layer, 'pointerdown', 12, o.x, o.y); return o; })());
      s.x += -dyaw / 0.0052; s.y += dpitch / 0.0042; ev(window, 'pointermove', s.id, s.x, s.y);
      if (s === look && (s.x < innerWidth * 0.5 || s.x > innerWidth - 10 || s.y < 10 || s.y > innerHeight - 10)) { ev(window, 'pointerup', 12, s.x, s.y); look = null; }
    },
    fire(on) {
      if (on && !fire) { if (look) { ev(window, 'pointerup', 12, look.x, look.y); look = null; } const [x, y] = centre($('tFire')); fire = { x, y, id: 13 }; ev($('tFire'), 'pointerdown', 13, x, y); }
      else if (!on && fire) { ev(window, 'pointerup', 13, fire.x, fire.y); fire = null; }
    },
    sprint(on) { if (G.input.sprintLatch !== on) tap($('tSprint'), 14); },
    dodge() { tap($('tDodge'), 15); },
    pause() { $('btnPause').click(); },
    confirm() { const id = G.state === 'title' ? 'btnStory' : G.state === 'pause' ? 'btnResume' : G.state === 'win' ? 'btnNext' : G.state === 'lose' ? 'btnAgain' : G.state === 'dialog' ? 'dlgBox' : G.state === 'cutscene' ? 'btnSkipCine' : null; if (id) $(id).click(); },
    release() { this.move(0, 0); this.fire(false); this.up(0); if (look) { ev(window, 'pointerup', 12, look.x, look.y); look = null; } },
  };
}

export function createBot(G, mode, personaKey = 'expert') {
  const dev = mode === 'pad' ? padDevice() : mode === 'touch' ? touchDevice(G) : kbmDevice(G), per = PERSONA[personaKey] || PERSONA.expert;
  const run = G.flag('run') || 'story', pickLevel = +(G.flag('level') || 0), watch = !!G.flag('watch');
  const R = { mode, persona: personaKey, personaName: per.name, run, done: false, ok: false, why: '', time: 0, deaths: 0, levels: [], cutscene: null, dialogLines: 0, feedbackLagFrames: 0, hitsChecked: 0,
    checks: { move: false, look: false, boost: false, dodge: false, fire: false, hit: false, updown: false, pause: false, device: false, music: false }, log: [] };
  window.__bot = R;
  const Y = LAY.plateau.y;
  let t = 0, stateT = 0, prevState = '', strafe = 1, strafeT = 0, yaw0 = null, p0 = null, y0 = null, pausedAt = -1, lastConfirm = -9, inLose = false, cur = null, script = 0, scriptT = 0, upHold = 0, seenTitle = false, finished = false, lastHitSeen = null;
  const handled = new Map(), plans = [];
  const log = (s) => { R.log.push(t.toFixed(1) + ' ' + s); };
  const finish = (ok, why) => { if (R.done) return; R.done = true; R.ok = ok; R.why = why; dev.release(); log('finish ' + ok + ' ' + why); };
  const confirm = (gap = 0.6) => { if (t - lastConfirm > gap) { lastConfirm = t; dev.confirm(); return true; } return false; };

  function aimAt(wy, wp2, dt, gain) { const dy = angDiff(G.move.yaw, wy), dp = wp2 - G.move.pitch, k = 1 - Math.exp(-gain * dt); dev.look(clamp(dy * k, -0.2, 0.2), clamp(dp * k, -0.14, 0.14), dt); return Math.hypot(dy, dp); }
  // world-space direction -> stick, relative to the camera's level heading
  function go(wx, wz, mag = 1) { const y = G.move.yaw, fx = -Math.sin(y), fz = -Math.cos(y), rx = Math.cos(y), rz = -Math.sin(y), l = Math.hypot(wx, wz) || 1; dev.move((wx * rx + wz * rz) / l * mag, (wx * fx + wz * fz) / l * mag); }
  const holdAlt = (want) => { const d = want - G.player.pos.y; dev.up(Math.abs(d) < 0.7 ? 0 : Math.sign(d)); };

  function startLevel() {
    stuckT = 0; nudge = 0; lastRing = -1; ringT = 0;
    const L = G.game.level; cur = { id: L.id, name: L.name, tries: (cur && cur.id === L.id ? cur.tries : 0) + 1, threats: 0, evaded: 0, landed: 0, reacts: [], lvStart: G.player.wlevel + 1, orbDodges: 0 };
    yaw0 = G.move.yaw; p0 = G.player.pos.clone(); y0 = G.player.pos.y; script = 0; scriptT = 0; handled.clear(); plans.length = 0; log('level ' + L.id + ' try ' + cur.tries);
  }
  function endLevel(win) {
    const s = G.player.stats, e = { ...cur, win, combat: +s.time.toFixed(1), hpLeft: Math.round(G.player.hp), photos: s.photos, accuracy: s.shots ? Math.round(s.hits / s.shots * 100) : 0, shots: s.shots, dodges: s.dodges, saves: s.saves, maxCombo: s.maxCombo, strikes: s.strikes, pickups: s.pickups, rings: s.rings, scrapes: s.scrapes, dist: Math.round(s.dist), defeated: G.enemies.defeated, of: G.game.level.total, lvEnd: G.player.wlevel + 1, react: cur.reacts.length ? +(cur.reacts.reduce((a, b) => a + b, 0) / cur.reacts.length).toFixed(2) : null, minFps: Math.round(G.perf.minFps) };
    delete e.reacts; R.levels.push(e); G.perf.minFps = 999; log((win ? 'won ' : 'lost ') + cur.id + ' in ' + e.combat + ' s, hp ' + e.hpLeft);
  }

  // the weave course: point the view through the next ring and fly. Boost on the straights, ease off in the turns.
  let stuckT = 0, nudge = 0, nudgeDir = 1, lastRing = -1, ringT = 0;
  function flyCourse(dt, p, m) {
    const r = G.rings.target(); scriptT += dt;
    if (script === 0 && scriptT > 0.5) { script = 1; dev.dodge(); } dev.fire(scriptT > 0.9 && scriptT < 1.2);
    R.checks.hit = R.checks.pause = true; if (Math.abs(p.pos.y - y0) > 1.5) R.checks.updown = true; if (p.boosting && p.speed > 15) R.checks.boost = true;
    if (!r) { dev.move(0, 0); dev.sprint(false); dev.up(0); return; }
    if (G.rings.next !== lastRing) { lastRing = G.rings.next; ringT = 0; log('ring ' + lastRing + ' at ' + p.stats.time.toFixed(1) + ' s'); } ringT += dt;
    const dx = r.x - p.pos.x, dy = r.y - p.pos.y, dz = r.z - p.pos.z, d = Math.hypot(dx, dy, dz);
    const off = aimAt(Math.atan2(-dx, -dz), Math.atan2(-dy, Math.hypot(dx, dz)), dt, personaKey === 'novice' ? 6 : 13);
    let fwd = off < 0.45 ? 1 : off < 1.0 ? 0.4 : 0; if (d < 9 && off > 0.2) fwd = Math.min(fwd, 0.3);   // close and not lined up: ease off rather than circle the ring
    stuckT = fwd > 0 && p.speed < 1.2 ? stuckT + dt : 0; if (stuckT > 0.9) { stuckT = 0; nudge = 0.5; nudgeDir = -nudgeDir; log('stuck near ring ' + G.rings.next + ', nudging'); }
    if (nudge > 0) { nudge -= dt; dev.move(nudgeDir, -0.6); dev.up(1); dev.sprint(false); return; }
    dev.move(0, fwd); dev.up(0);
    dev.sprint(personaKey !== 'novice' && off < 0.1 && d > (personaKey === 'expert' ? 12 : 22));
    if (ringT > 40) { finish(false, 'could not reach ring ' + G.rings.next); }
  }

  function update(dt) {
    if (R.done) return; t += dt; R.time = t;
    if (G.state !== prevState) { // state transitions
      if (G.state === 'play' && prevState !== 'pause') startLevel();
      if (prevState === 'cutscene' && R.cutscene && R.cutscene.dur === undefined) R.cutscene.dur = +stateT.toFixed(1);
      if (G.state === 'win') endLevel(true);
      if (G.state === 'lose') { endLevel(false); R.deaths++; }
      if (G.state === 'title' && seenTitle && R.levels.some((l) => l.win)) finished = true;
      prevState = G.state; stateT = 0; dev.release();
    }
    stateT += dt;
    if (t > 600) return finish(false, 'timeout in ' + G.state);
    if (R.deaths > 4) return finish(false, 'lost five times');
    const p = G.player, m = G.move;
    if (G.state === 'title') {
      if (finished) { const miss = Object.entries(R.checks).filter((e) => !e[1]).map((e) => e[0]); return finish(miss.length === 0, miss.join(',') || 'story complete'); }
      seenTitle = true; if (stateT > 0.8 && t - lastConfirm > 1.5) { lastConfirm = t; if (run === 'story') { const b = document.getElementById('btnStoryNew'); (b.hidden ? document.getElementById('btnStory') : b).click(); } else document.getElementById('btnSelect').click(); log('menu: ' + run); }
      return;
    }
    if (G.state === 'select') { if (stateT > 0.6 && t - lastConfirm > 1.5) { lastConfirm = t; document.querySelector(`.lcard[data-i="${pickLevel}"]`).click(); log('picked level ' + pickLevel); } return; }
    if (G.state === 'cutscene') { if (!R.cutscene) R.cutscene = { name: G.entrance && G.entrance.active ? 'entrance' : G.cine.name, watched: watch, length: G.cine.has(G.cine.name) ? G.cine.dur(G.cine.name) : null }; /* v11: level entrances (entrance.js) are not cine shots */ if (!watch && stateT > 1.2) confirm(1); return; }
    if (G.state === 'dialog') { if (stateT > 0.5 && confirm(0.45)) R.dialogLines++; return; }
    if (G.state === 'pause') { if (pausedAt < 0) { pausedAt = t; R.checks.pause = true; log('paused'); } if (t - pausedAt > 0.5 && t - lastConfirm > 1) { lastConfirm = t; dev.pause(); if (mode === 'touch') dev.confirm(); } return; }
    if (G.state === 'win') { if (run !== 'story') { if (pickLevel !== 0) { R.checks.boost = R.checks.pause = true; } const miss = Object.entries(R.checks).filter((e) => !e[1]).map((e) => e[0]); return finish(miss.length === 0, miss.join(',') || 'level cleared'); } if (stateT > 0.8) confirm(1.2); return; }
    if (G.state === 'lose') { if (stateT > 0.8) confirm(1.2); return; }
    if (G.state !== 'play') return;

    // ---- which controls have taken effect ----
    R.checks.device = G.input.device === mode;
    if (p.pos.distanceTo(p0) > 4) R.checks.move = true;
    if (Math.abs(angDiff(yaw0, m.yaw)) > 0.4) R.checks.look = true;
    if (p.boosting && p.speed > 17) R.checks.boost = true;
    if (p.stats.dodges > 0) R.checks.dodge = true;
    if (p.stats.shots > 0) R.checks.fire = true;
    if (p.stats.hits > 0) R.checks.hit = true;
    if (/combat|boss/.test(G.audio.info().mode)) R.checks.music = true;
    // hit confirmation: the marker must come up in the very frame the hit registers
    const lh = G.enemies.lastHit; if (lh && lh !== lastHitSeen) { lastHitSeen = lh; R.hitsChecked++; R.feedbackLagFrames = Math.max(R.feedbackLagFrames, Math.abs((G.ui.lastHitShown || 0) - lh.frame)); }

    const L = G.game.level;
    if (L.course) return flyCourse(dt, p, m);
    if (G.phase === 'explore') {
      // on the way in, try each control once: boost, roll, climb and dive, a burst of fire, pause
      scriptT += dt; const tx = L.trigger === 'auto' ? p.pos.x : LAY.arena.x, tz = L.trigger === 'auto' ? p.pos.z : LAY.arena.z + 8, dx = tx - p.pos.x, dz = tz - p.pos.z;
      aimAt(L.trigger === 'auto' ? m.yaw + 0.02 : Math.atan2(-dx, -dz), 0.08, dt, 5);
      // the control checks are flown sideways along the gate, so the fight does not start half-way through them
      if (L.id === 'gate' && scriptT < 3.9) { if (scriptT < 1.3) go(1, 0, 1); else dev.move(0, 0); } else if (L.trigger !== 'auto') go(dx, dz, 1); else dev.move(0, 0);
      if (L.id !== 'gate' && script === 0 && scriptT > 0.3) { script = 1; dev.dodge(); }
      if (L.id === 'gate') {
        dev.sprint(scriptT > 0.3 && scriptT < 1.2);
        if (script === 0 && scriptT > 1.5) { script = 1; dev.dodge(); }
        dev.up(scriptT > 1.9 && scriptT < 2.6 ? 1 : scriptT > 2.6 && scriptT < 3.0 ? -1 : 0);
        if (p.pos.y - y0 > 1.5) R.checks.updown = true;
        dev.fire(scriptT > 1.6 && scriptT < 2.0);
        if (script === 1 && scriptT > 3.1 && pausedAt < 0) { script = 2; dev.pause(); }
      }
      return;
    }
    if (G.phase !== 'combat') { dev.move(0, 0); dev.fire(false); dev.up(0); return; }
    dev.sprint(false);
    if (p.pos.y - y0 > 1.5 || y0 - p.pos.y > 1.5) R.checks.updown = true;
    const list = G.enemies.list;

    // ---- threats: telegraphed attacks aimed at us. Each is noticed after the persona's reaction time. ----
    for (const e of list) {
      if (!e.alive) continue; const tele = e.state === 'windup' || e.state === 'tVolley' || e.state === 'tSweep' || e.state === 'tPano'; if (!tele) continue;
      const key = e.name + ':' + e.attackId + ':' + e.state; if (handled.has(key)) continue;
      const dur = e.state === 'windup' ? e.cfg.windup : e.state === 'tVolley' ? 0.8 : e.state === 'tSweep' ? 0.9 : 1.9, d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
      const relevant = e.type === 'prime' ? d < e.cfg.range + 2 : true; if (!relevant || e.t < per.react) continue;
      handled.set(key, true); cur.threats++; cur.reacts.push(e.t);
      if (Math.random() > per.dodge) continue;                                   // did not react to this one
      const err = (Math.random() * 2 - 1) * per.jitter;
      if (e.type === 'prime' || e.type === 'tele' || e.state === 'tPano') plans.push({ at: t + Math.max(0.02, dur - e.t - 0.16 + err), kind: 'roll' });
      else if (e.state === 'tSweep') plans.push({ at: t + Math.max(0, dur - e.t), kind: 'climb', until: t + dur - e.t + 1.1 });
      else plans.push({ at: t, kind: 'strafe', until: t + 2.2 });               // orbs: keep moving sideways
    }
    let strafing = false;
    for (let i = plans.length - 1; i >= 0; i--) { const pl = plans[i];
      if (pl.kind === 'roll') { if (t >= pl.at) { if (p.dodgeT < 0) dev.dodge(); plans.splice(i, 1); } }
      else if (pl.kind === 'climb') { if (t >= pl.at) { upHold = pl.until; plans.splice(i, 1); } }
      else { if (t > pl.until) plans.splice(i, 1); else strafing = true; } }
    const before = cur.landed; cur.landed = p.stats.photos; if (cur.landed > before) log('photographed (' + cur.landed + ')');
    cur.evaded = p.stats.saves;

    // ---- target: whoever is winding up (if this persona thinks that way), else the nearest; drones first indoors ----
    let tgt = null, best = 1e9;
    for (const e of list) { if (!e.alive || e.state === 'spawn' || e.untouchable) continue; let d = Math.hypot(e.pos.x - p.pos.x, e.pos.y - p.pos.y, e.pos.z - p.pos.z); if (per.focus && e.state === 'windup') d -= 14; if (e.type === 'drone') d -= 4; if (e.type === 'tele') d -= 3; if (e.type === 'boss') d += e.weakT > 0 ? -30 : 6; if (d < best) { best = d; tgt = e; } }
    const centre = L.boss ? [80, -98] : L.indoor ? [(L.leash.x0 + L.leash.x1) / 2, (L.leash.z0 + L.leash.z1) / 2] : [LAY.arena.x, LAY.arena.z + 2];
    if (!tgt) { const dx = centre[0] - p.pos.x, dz = centre[1] - p.pos.z; go(dx, dz, Math.hypot(dx, dz) > 6 ? 0.7 : 0); dev.fire(false); dev.up(0); aimAt(m.yaw, 0.1, dt, 4); return; }
    const cam = G.camera.position, ex = tgt.pos.x - cam.x, ey = tgt.pos.y + tgt.cy - cam.y, ez = tgt.pos.z - cam.z, d = Math.hypot(tgt.pos.x - p.pos.x, tgt.pos.z - p.pos.z);
    const wob = per.wobble ? Math.sin(t * 2.3) * per.wobble + Math.sin(t * 5.1) * per.wobble * 0.6 : 0;
    const off = aimAt(Math.atan2(-ex, -ez) + wob, Math.atan2(-ey, Math.hypot(ex, ez)) + wob * 0.6, dt, per.aim);
    dev.fire(off < per.fireCone && d < 60 && p.dodgeT < 0);
    strafeT -= dt; if (strafeT <= 0) { strafe *= -1; strafeT = (strafing ? 2.2 : 1.1) + Math.random() * 1.2; }
    // circle the target at a working range and height; stay inside the arena
    const nx = (tgt.pos.x - p.pos.x) / (d || 1), nz = (tgt.pos.z - p.pos.z) / (d || 1), want = tgt.type === 'boss' ? 26 : tgt.type === 'tele' ? 26 : tgt.type === 'drone' ? 12 : L.indoor ? 15 : 18, rad = clamp((d - want) * 0.25, -1, 1);
    let wx = nx * rad - nz * strafe, wz = nz * rad + nx * strafe; const cx = centre[0] - p.pos.x, cz = centre[1] - p.pos.z, cd = Math.hypot(cx, cz), lim = L.boss ? 26 : 22;
    if (L.indoor) { const b = L.air || L.leash, ox = Math.max(b.x0 + 2.5 - p.pos.x, 0) + Math.min(b.x1 - 2.5 - p.pos.x, 0), oz = Math.max(b.z0 + 2.5 - p.pos.z, 0) + Math.min(b.z1 - 2.5 - p.pos.z, 0); wx += ox * 0.4; wz += oz * 0.4; }   // indoors: stay inside the hall, anywhere along it
    else if (cd > lim) { wx += cx / cd * (cd - lim) * 0.25; wz += cz / cd * (cd - lim) * 0.25; }
    go(wx, wz, strafing || personaKey !== 'novice' ? 1 : 0.6);
    const g = G.world.col.ground(p.pos.x, p.pos.z, p.pos.y), alt = tgt.type === 'boss' ? clamp(tgt.pos.y - 6, Y + 8, tgt.home.y + 4) : (tgt.air ? Math.max(g + 3, tgt.pos.y - 1.5) : g + (L.indoor ? 1.5 * LAY.studio.s : 1.25 * LAY.studio.s));   // about the crew's shoulder height, clear of the furniture   // indoors: above the sofas and racks, which grow with the building
    if (t < upHold) dev.up(1); else holdAlt(alt);
  }
  return { update, result: R };
}
