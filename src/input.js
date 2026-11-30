// Input: keyboard + mouse, gamepad and on-screen touch sticks, merged into one "intent" per frame.
import { clamp } from './util.js';

export function createInput(G) {
  const canvas = G.renderer.domElement, $ = (id) => document.getElementById(id);
  const intent = { moveX: 0, moveY: 0, up: 0, lookX: 0, lookY: 0, fire: false, sprint: false, dodge: false, pause: false, confirm: false, view: false, device: 'kbm', assist: 0 };
  const keys = new Set(); let mouseFire = false, mouseLook = false, locked = false, lookAX = 0, lookAY = 0, dodgeQ = false, pauseQ = false, confirmQ = false, viewQ = false;
  let lastTouch = -1e9, device = (window.matchMedia && matchMedia('(pointer: coarse)').matches) ? 'touch' : 'kbm';
  const opts = { sens: 1 };
  const setDevice = (d) => { if (d !== device) { device = d; G.ui && G.ui.setDevice(d); } };

  // ---------- keyboard ----------
  const GAME_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyJ', 'KeyF', 'KeyK', 'KeyQ', 'KeyE', 'KeyC', 'KeyV']);
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code); setDevice('kbm');
    if (e.code === 'Space' || e.code === 'KeyK') { if (G.state === 'play') dodgeQ = true; else confirmQ = true; }
    if (e.code === 'Escape' || e.code === 'KeyP') pauseQ = true;
    if (e.code === 'Enter') confirmQ = true;
    if (e.code === 'KeyV' && G.state === 'play') viewQ = true;   // chase view <-> FPV
    if (e.code === 'KeyM') G.ui && G.ui.toggleSound();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); mouseFire = mouseLook = false; });

  // ---------- mouse ----------
  const lockPointer = () => { if (device !== 'kbm' || locked || !canvas.requestPointerLock) return; try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* optional */ } };
  const onMouseDown = (e) => {
    if (performance.now() - lastTouch < 900) return;
    setDevice('kbm'); if (G.state === 'dialog' || G.state === 'cutscene') { confirmQ = true; return; }
    if (G.state === 'play') lockPointer();
    if (e.button === 0) mouseFire = true; else mouseLook = true;
    e.preventDefault();
  };
  canvas.addEventListener('mousedown', onMouseDown);
  addEventListener('mouseup', (e) => { if (e.button === 0) mouseFire = false; else mouseLook = false; });
  addEventListener('mousemove', (e) => {
    if (performance.now() - lastTouch < 900) return;
    if (locked || mouseFire || mouseLook || (e.buttons & 3)) { lookAX += (e.movementX || 0) * 0.0023 * opts.sens; lookAY += (e.movementY || 0) * 0.0023 * opts.sens; }
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('pointerlockchange', () => {
    const was = locked; locked = document.pointerLockElement === canvas;
    if (was && !locked && G.state === 'play') pauseQ = true; // Esc released the mouse
    if (!locked) mouseFire = mouseLook = false;
  });
  document.addEventListener('pointerlockerror', () => { locked = false; });

  // ---------- touch ----------
  const T = { stick: null, look: null, fire: null, sprintLatch: false, mx: 0, my: 0, up: null, down: null };
  const layer = $('touch'), knob = $('tKnob'), base = $('tBase'), bFire = $('tFire'), bDodge = $('tDodge'), bSprint = $('tSprint'), bUp = $('tUp'), bDown = $('tDown'), bView = $('tView');
  const RAD = 58;
  layer.addEventListener('mousedown', onMouseDown); layer.addEventListener('contextmenu', (e) => e.preventDefault());
  const isTouch = (e) => e.pointerType !== 'mouse';
  const cap = (el, e) => { try { el.setPointerCapture(e.pointerId); } catch { /* synthetic pointers cannot be captured */ } };
  const drawStick = () => {
    if (!T.stick) { base.style.opacity = ''; base.style.left = ''; base.style.top = ''; knob.style.transform = ''; return; }
    base.style.opacity = '1'; base.style.left = T.stick.ox + 'px'; base.style.top = T.stick.oy + 'px';
    knob.style.transform = `translate(${T.mx * RAD}px, ${-T.my * RAD}px)`;
  };
  layer.addEventListener('pointerdown', (e) => {
    if (!isTouch(e)) return; lastTouch = performance.now(); setDevice('touch'); e.preventDefault();
    if (G.state === 'dialog' || G.state === 'cutscene') { confirmQ = true; return; }
    if (e.clientX < innerWidth * 0.44 && !T.stick) { T.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY }; T.mx = T.my = 0; cap(layer, e); drawStick(); }
    else if (!T.look) { T.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; cap(layer, e); }
  });
  const press = (el, down) => el.classList.toggle('down', down);
  bFire.addEventListener('pointerdown', (e) => { if (!isTouch(e)) return; lastTouch = performance.now(); setDevice('touch'); e.preventDefault(); e.stopPropagation(); T.fire = { id: e.pointerId, x: e.clientX, y: e.clientY }; cap(bFire, e); press(bFire, true); });
  bDodge.addEventListener('pointerdown', (e) => { if (!isTouch(e)) return; lastTouch = performance.now(); setDevice('touch'); e.preventDefault(); e.stopPropagation(); dodgeQ = true; press(bDodge, true); setTimeout(() => press(bDodge, false), 140); });
  bSprint.addEventListener('pointerdown', (e) => { if (!isTouch(e)) return; lastTouch = performance.now(); setDevice('touch'); e.preventDefault(); e.stopPropagation(); T.sprintLatch = !T.sprintLatch; press(bSprint, T.sprintLatch); });
  bView.addEventListener('pointerdown', (e) => { if (!isTouch(e)) return; lastTouch = performance.now(); setDevice('touch'); e.preventDefault(); e.stopPropagation(); viewQ = true; press(bView, true); setTimeout(() => press(bView, false), 140); });
  for (const [el, key] of [[bUp, 'up'], [bDown, 'down']]) el.addEventListener('pointerdown', (e) => { if (!isTouch(e)) return; lastTouch = performance.now(); setDevice('touch'); e.preventDefault(); e.stopPropagation(); T[key] = e.pointerId; cap(el, e); press(el, true); });
  addEventListener('pointermove', (e) => {
    if (!isTouch(e)) return; lastTouch = performance.now();
    if (T.stick && e.pointerId === T.stick.id) {
      let dx = (e.clientX - T.stick.ox) / RAD, dy = (e.clientY - T.stick.oy) / RAD; const l = Math.hypot(dx, dy);
      if (l > 1) { dx /= l; dy /= l; // the base trails a thumb that drags past the rim
        T.stick.ox = e.clientX - dx * RAD; T.stick.oy = e.clientY - dy * RAD; }
      T.mx = dx; T.my = -dy; drawStick();
    } else {
      const s = T.look && e.pointerId === T.look.id ? T.look : T.fire && e.pointerId === T.fire.id ? T.fire : null;
      if (s) { lookAX += (e.clientX - s.x) * 0.0052 * opts.sens; lookAY += (e.clientY - s.y) * 0.0042 * opts.sens; s.x = e.clientX; s.y = e.clientY; }
    }
  }, { passive: true });
  const end = (e) => {
    if (!isTouch(e)) return;
    if (T.stick && e.pointerId === T.stick.id) { T.stick = null; T.mx = T.my = 0; drawStick(); }
    if (T.look && e.pointerId === T.look.id) T.look = null;
    if (T.fire && e.pointerId === T.fire.id) { T.fire = null; press(bFire, false); }
    if (T.up === e.pointerId) { T.up = null; press(bUp, false); }
    if (T.down === e.pointerId) { T.down = null; press(bDown, false); }
  };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);

  // ---------- gamepad ----------
  let padPrev = [], padOk = true, padRef = null;
  const dz = (v, d = 0.17) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d));
  function pollPad(dt, out) {
    // an embedding frame may forbid the Gamepad API: it then throws, once is enough to stop asking
    let pads = []; if (padOk && navigator.getGamepads) { try { pads = navigator.getGamepads() || []; } catch { padOk = false; } } let p = null;
    for (const g of pads) if (g && g.connected) { p = g; break; }
    padRef = p; if (!p) { padPrev = []; return false; }
    const ax = (i) => p.axes[i] || 0, bt = (i) => (p.buttons[i] ? (p.buttons[i].pressed ? 1 : p.buttons[i].value || 0) : 0), edge = (i) => bt(i) > 0.5 && !(padPrev[i] > 0.5);
    const mx = dz(ax(0)), my = -dz(ax(1)), lx = dz(ax(2)), ly = dz(ax(3));
    const fire = bt(7) > 0.3 || bt(2) > 0.5, sprint = bt(6) > 0.3 || bt(10) > 0.5, up = bt(5) - bt(4);
    const any = mx || my || lx || ly || fire || sprint || up || bt(0) || bt(1) || bt(9);
    if (any) setDevice('pad');
    if (device === 'pad') {
      out.moveX += mx; out.moveY += my; out.up += up;
      out.lookX += lx * Math.abs(lx) * 3.0 * dt * opts.sens; out.lookY += ly * Math.abs(ly) * 1.9 * dt * opts.sens;
      out.fire = out.fire || fire; out.sprint = out.sprint || sprint;
      if (edge(0) || edge(1)) { out.dodge = true; out.confirm = true; }
      if (edge(3) && G.state === 'play') out.view = true;
      if (edge(9)) { if (G.state === 'title' || G.state === 'win' || G.state === 'lose') out.confirm = true; else out.pause = true; }
    }
    padPrev = p.buttons.map((b, i) => bt(i));
    return true;
  }

  function frame(dt) {
    const k = (c) => (keys.has(c) ? 1 : 0), o = intent;
    o.moveX = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'); o.moveY = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown');
    o.up = k('KeyE') - k('KeyQ') - k('KeyC') + (T.up !== null ? 1 : 0) - (T.down !== null ? 1 : 0);
    o.fire = mouseFire || keys.has('KeyJ') || keys.has('KeyF'); o.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    o.lookX = lookAX; o.lookY = lookAY; lookAX = lookAY = 0;
    o.dodge = dodgeQ; o.pause = pauseQ; o.confirm = confirmQ; o.view = viewQ; dodgeQ = pauseQ = confirmQ = viewQ = false;
    if (T.stick) { o.moveX += T.mx; o.moveY += T.my; }
    if (T.fire) o.fire = true;
    if (T.sprintLatch) o.sprint = true;
    pollPad(dt, o);
    const l = Math.hypot(o.moveX, o.moveY); if (l > 1) { o.moveX /= l; o.moveY /= l; } o.up = clamp(o.up, -1, 1);
    o.device = device; o.assist = device === 'kbm' ? 0 : device === 'pad' ? 0.6 : 1;
    o.lookX = clamp(o.lookX, -0.6, 0.6); o.lookY = clamp(o.lookY, -0.6, 0.6);
    return o;
  }
  function release() { if (document.pointerLockElement === canvas && document.exitPointerLock) document.exitPointerLock(); mouseFire = mouseLook = false; }
  // feedback you can feel: gamepad rumble, and a short buzz on phones for the heavy moments
  function rumble(strength, ms) {
    try {
      if (device === 'pad' && padRef && padRef.vibrationActuator && padRef.vibrationActuator.playEffect) padRef.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: Math.min(1, strength * 1.4) }).catch(() => {});
      else if (device === 'touch' && strength >= 0.6 && navigator.vibrate) navigator.vibrate(Math.min(60, ms));
    } catch { /* optional */ }
  }
  function reset() { keys.clear(); mouseFire = mouseLook = false; T.sprintLatch = false; press(bSprint, false); dodgeQ = pauseQ = confirmQ = viewQ = false; lookAX = lookAY = 0; }
  return { frame, release, reset, lockPointer, rumble, opts, get device() { return device; }, get locked() { return locked; }, get sprintLatch() { return T.sprintLatch; } };
}
