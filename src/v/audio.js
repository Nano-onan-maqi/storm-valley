// 音频 — everything is synthesised with the Web Audio API: no audio files.
// Effects (cannon, flame, hits, shutters, footsteps), a wind bed, and music written as code:
// a calm valley theme that hands over to a driving chase theme when the cameras come out.
import { clamp } from './util.js';

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

export function createAudio(G) {
  let ctx = null, master, comp, busSfx, busMusic, busAmb, noiseBuf, delay, delayGain;
  let on = true, started = false, mode = 'none', want = 'none';
  const music = { explore: null, combat: null }, seq = { step: 0, next: 0, dur: 0.2 };
  const flame = {}, wind = {};
  const api = { sfx: {}, get ready() { return !!ctx; }, get on() { return on; } };

  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { ctx = new AC(); } catch { return false; }
    master = ctx.createGain(); master.gain.value = on ? 0.9 : 0;
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
    master.connect(comp); comp.connect(ctx.destination);
    busSfx = ctx.createGain(); busSfx.gain.value = 0.9; busSfx.connect(master);
    busAmb = ctx.createGain(); busAmb.gain.value = 0.8; busAmb.connect(master);
    busMusic = ctx.createGain(); busMusic.gain.value = 0.6; busMusic.connect(master);
    for (const k of ['explore', 'combat']) { music[k] = ctx.createGain(); music[k].gain.value = 0; music[k].connect(busMusic); }
    delay = ctx.createDelay(1); delay.delayTime.value = 0.32; delayGain = ctx.createGain(); delayGain.gain.value = 0.3;
    const fb = ctx.createGain(); fb.gain.value = 0.34; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    delayGain.connect(delay); delay.connect(lp); lp.connect(fb); fb.connect(delay); lp.connect(busMusic);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    buildBeds();
    return true;
  }
  const noise = (loop = false) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = loop; return s; };
  const pan = (node, x) => { if (!ctx.createStereoPanner) return node; const p = ctx.createStereoPanner(); p.pan.value = clamp(x, -1, 1); node.connect(p); return p; };
  // where a sound sits: left/right of the camera, quieter with distance
  function place(pos) {
    if (!pos) return { g: 1, x: 0 };
    const c = G.camera.position, dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), y = G.move ? G.move.yaw : 0;
    return { g: 1 / (1 + d / 16), x: d < 0.5 ? 0 : (dx * Math.cos(y) - dz * Math.sin(y)) / d * 0.8 };
  }
  // one enveloped oscillator
  function tone(dest, type, f0, f1, t0, dur, vol, { attack = 0.004, curve = 'exp', detune = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.detune.value = detune;
    o.frequency.setValueAtTime(f0, t0); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + attack);
    if (curve === 'exp') g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); else g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + 0.03); return g;
  }
  // one enveloped, filtered burst of noise
  function hiss(dest, type, f0, f1, q, t0, dur, vol, attack = 0.003) {
    const s = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t0); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t0, Math.random() * 1.5); s.stop(t0 + dur + 0.03);
  }
  const at = (pos, vol = 1) => { const p = place(pos), g = ctx.createGain(); g.gain.value = p.g * vol; pan(g, p.x).connect(busSfx); return g; };
  const live = () => ctx && on && ctx.state === 'running';

  // ---- effects ----
  let lastShot = 0;
  // the flame's voice rises with the weapon level
  api.sfx.shoot = (lv = 0) => { if (!live()) return; const t = ctx.currentTime; if (t - lastShot < 0.05) return; lastShot = t; const d = (Math.random() - 0.5) * 120 + lv * 190;
    tone(busSfx, 'sawtooth', 920, 170, t, 0.11, 0.15, { detune: d }); tone(busSfx, lv >= 2 ? 'triangle' : 'square', 1500, 300, t, 0.06, 0.07, { detune: d }); hiss(busSfx, 'bandpass', 2600 + lv * 500, 700, 0.9, t, 0.1, 0.2); };
  // hit confirmation: a thump plus a tick whose pitch climbs with the combo, so a run of hits is audible
  let lastHitS = 0;
  api.sfx.hit = (pos, combo = 1) => { if (!live()) return; const t = ctx.currentTime; if (t - lastHitS < 0.035) return; lastHitS = t; const d = at(pos, 1.15), up = Math.min(12, combo - 1);
    tone(d, 'sine', 210, 62, t, 0.13, 0.5); hiss(d, 'highpass', 2400, 2400, 0.7, t, 0.05, 0.3); tone(busSfx, 'triangle', midi(76 + up), midi(76 + up), t, 0.08, 0.17); };
  api.sfx.levelUp = (lv) => { if (!live()) return; const t = ctx.currentTime; [0, 4, 7, 12, 16].forEach((n, i) => { tone(busSfx, 'triangle', midi(69 + lv * 2 + n), midi(69 + lv * 2 + n), t + i * 0.07, 0.4, 0.2); tone(busSfx, 'sawtooth', midi(57 + lv * 2 + n), midi(57 + lv * 2 + n), t + i * 0.07, 0.25, 0.05); }); hiss(busSfx, 'bandpass', 800, 6000, 1.5, t, 0.5, 0.25, 0.3); };
  api.sfx.thunder = (pos) => { if (!live()) return; const t = ctx.currentTime, d = at(pos, 1.3); hiss(d, 'highpass', 3000, 900, 0.5, t, 0.09, 0.7); hiss(d, 'lowpass', 900, 90, 0.6, t + 0.02, 0.55, 0.8); tone(d, 'sawtooth', 160, 40, t, 0.3, 0.3); };
  api.sfx.orb = (pos) => { if (!live()) return; const t = ctx.currentTime, d = at(pos); tone(d, 'sine', 900, 420, t, 0.16, 0.2); hiss(d, 'bandpass', 1800, 900, 2, t, 0.1, 0.15); };
  api.sfx.sweep = (pos, dur) => { if (!live()) return; const t = ctx.currentTime, d = at(pos, 1.2); tone(d, 'sawtooth', 110, 330, t, dur, 0.12, { attack: 0.2, curve: 'lin' }); hiss(d, 'bandpass', 500, 2400, 3, t, dur, 0.2, 0.3); };
  // through a wind ring: a rush of air and a note that climbs with every ring in the chain
  api.sfx.ring = (n = 0) => { if (!live()) return; const t = ctx.currentTime, k = [0, 2, 4, 7, 9][n % 5] + 12 * Math.min(2, Math.floor(n / 5)); hiss(busSfx, 'bandpass', 500, 3200, 1.2, t, 0.3, 0.45, 0.03); tone(busSfx, 'triangle', midi(72 + k), midi(72 + k), t, 0.22, 0.2); tone(busSfx, 'sine', midi(79 + k), midi(79 + k), t + 0.06, 0.3, 0.16); };
  api.sfx.pickup = () => { if (!live()) return; const t = ctx.currentTime; [76, 81, 88].forEach((n, i) => tone(busSfx, 'sine', midi(n), midi(n), t + i * 0.05, 0.16, 0.18)); };
  api.sfx.shutter = (pos) => { if (!live()) return; const t = ctx.currentTime, d = at(pos, 1.3); hiss(d, 'highpass', 3200, 3200, 0.8, t, 0.035, 0.6); hiss(d, 'highpass', 2100, 2100, 0.8, t + 0.06, 0.05, 0.5); tone(d, 'square', 2300, 2300, t, 0.03, 0.08); hiss(d, 'lowpass', 900, 200, 0.5, t, 0.22, 0.45); };
  api.sfx.charge = (pos, dur) => { if (!live()) return; const t = ctx.currentTime, d = at(pos, 0.9); tone(d, 'sine', 520, 2100, t, dur, 0.1, { attack: dur * 0.6, curve: 'lin' }); tone(d, 'triangle', 262, 1050, t, dur, 0.05, { attack: dur * 0.6, curve: 'lin' }); };
  api.sfx.spoil = (pos) => { if (!live()) return; const t = ctx.currentTime, d = at(pos); tone(d, 'square', 700, 180, t, 0.2, 0.12); hiss(d, 'bandpass', 1200, 400, 2, t, 0.16, 0.25); };
  api.sfx.dodge = () => { if (!live()) return; const t = ctx.currentTime; hiss(busSfx, 'bandpass', 320, 2600, 1.4, t, 0.28, 0.5, 0.05); };
  api.sfx.save = () => { if (!live()) return; const t = ctx.currentTime; tone(busSfx, 'triangle', midi(81), midi(81), t, 0.09, 0.2); tone(busSfx, 'triangle', midi(88), midi(88), t + 0.07, 0.16, 0.2); };
  api.sfx.step = (wet) => { if (!live()) return; const t = ctx.currentTime; if (wet) hiss(busSfx, 'bandpass', 1500, 600, 1.2, t, 0.14, 0.2, 0.01); else hiss(busSfx, 'lowpass', 520 + Math.random() * 200, 220, 0.6, t, 0.07, 0.22); };
  api.sfx.hurt = () => { if (!live()) return; const t = ctx.currentTime; tone(busSfx, 'square', 420, 110, t, 0.3, 0.2); hiss(busSfx, 'lowpass', 1800, 300, 0.7, t, 0.25, 0.4); };
  api.sfx.pop = (pos) => { if (!live()) return; const t = ctx.currentTime, d = at(pos); tone(d, 'sine', 300, 820, t, 0.09, 0.3); hiss(d, 'bandpass', 900, 1800, 1, t, 0.12, 0.2); };
  api.sfx.defeat = (pos) => { if (!live()) return; const t = ctx.currentTime, d = at(pos, 1.2); hiss(d, 'bandpass', 700, 2400, 0.8, t, 0.25, 0.4, 0.02); [74, 78, 81, 86].forEach((n, i) => tone(d, 'triangle', midi(n), midi(n), t + i * 0.055, 0.16, 0.2)); };
  api.sfx.ui = () => { if (!live()) return; const t = ctx.currentTime; tone(busSfx, 'triangle', 880, 1320, t, 0.07, 0.14); };
  api.sfx.win = () => { if (!live()) return; const t = ctx.currentTime + 0.05; [62, 66, 69, 74, 78, 81].forEach((n, i) => { tone(busSfx, 'triangle', midi(n), midi(n), t + i * 0.1, 0.5, 0.2); tone(busSfx, 'square', midi(n + 12), midi(n + 12), t + i * 0.1, 0.3, 0.05); }); [62, 69, 78].forEach((n) => tone(busSfx, 'sawtooth', midi(n), midi(n), t + 0.62, 1.4, 0.07, { attack: 0.05 })); };
  api.sfx.lose = () => { if (!live()) return; const t = ctx.currentTime + 0.05; [69, 65, 62, 57].forEach((n, i) => tone(busSfx, 'triangle', midi(n), midi(n), t + i * 0.22, 0.6, 0.2)); };
  const riser = () => { const t = ctx.currentTime; hiss(busSfx, 'bandpass', 300, 5200, 2.5, t, 0.55, 0.4, 0.4); tone(busSfx, 'sawtooth', 110, 440, t, 0.5, 0.12, { attack: 0.4, curve: 'lin' }); hiss(busSfx, 'highpass', 5000, 3000, 0.6, t + 0.5, 0.9, 0.35); tone(busSfx, 'sine', 120, 40, t + 0.5, 0.5, 0.6); };

  // ---- continuous beds: wind, and the flame of the cannon while the trigger is held ----
  function buildBeds() {
    const mk = (type, freq, q) => { const s = noise(true), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f); f.connect(g); s.start(0, Math.random()); return { s, f, g }; };
    wind.low = mk('lowpass', 380, 0.4); wind.low.g.connect(busAmb); wind.whistle = mk('bandpass', 900, 7); wind.whistle.g.connect(busAmb);
    flame.roar = mk('bandpass', 560, 0.8); flame.roar.g.connect(busSfx); flame.low = mk('lowpass', 150, 0.6); flame.low.g.connect(busSfx);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 17; lg.gain.value = 190; lfo.connect(lg); lg.connect(flame.roar.f.frequency); lfo.start();
  }
  let gust = 0, fireLevel = 0;
  api.update = (dt, st) => {
    if (!ctx) return;
    if (!live()) return;
    const t = ctx.currentTime;
    gust += dt; const sway = 0.5 + 0.5 * Math.sin(gust * 0.37) * Math.sin(gust * 0.13 + 1.3), w = clamp(0.1 + st.height * 0.006 + st.speed * 0.012, 0.08, 0.5) * (0.6 + 0.6 * sway);
    wind.low.g.gain.setTargetAtTime(w * 0.9, t, 0.4); wind.low.f.frequency.setTargetAtTime(280 + 320 * sway + st.speed * 26, t, 0.5);
    wind.whistle.g.gain.setTargetAtTime(w * 0.09 * sway, t, 0.6); wind.whistle.f.frequency.setTargetAtTime(700 + 500 * sway, t, 0.8);
    const f = st.firing ? 1 : 0; if (f !== fireLevel) { fireLevel = f; flame.roar.g.gain.setTargetAtTime(f * 0.2, t, f ? 0.04 : 0.1); flame.low.g.gain.setTargetAtTime(f * 0.3, t, f ? 0.04 : 0.12); }
    schedule();
  };

  // ---- music: two little sequencers ----
  // Valley theme, D major, 76 bpm: pad, plucked melody, soft bass. '.' is a rest.
  const EX = {
    bpm: 76, chords: [[50, 62, 66, 69, 76], [47, 59, 62, 66, 74], [43, 59, 62, 67, 74], [45, 57, 64, 69, 73]],
    mel: ['78 . 76 . 74 . 69 . 71 . 74 . . . . .', '74 . . 71 . . 69 . 66 . . . 69 . 71 .', '79 . 78 . 74 . 71 . 74 . . . 71 . . .', '73 . . 76 . . 81 . 78 . 76 . 73 . . .',
      '78 . . . 81 . 83 . 81 . 78 . 76 . . .', '74 . 76 . 78 . . . 74 . 71 . 69 . . .', '71 . 74 . 79 . 78 . 74 . . . 71 . 74 .', '76 . . . 73 . 69 . 76 . . . . . . .'],
  };
  // Chase theme, D minor, 138 bpm: kick/snare/hats, driving bass, stabs, an arpeggio lead that enters later.
  const CB = {
    bpm: 138, roots: [38, 38, 34, 36, 38, 38, 41, 36], chords: [[62, 65, 69], [62, 65, 69], [58, 62, 65], [60, 64, 67], [62, 65, 69], [62, 65, 69], [65, 69, 72], [60, 64, 67]],
    kick: 'x...x..x..x.x...', snare: '....x.......x..x', hat: 'x.xxx.xxx.xxx.xx', bass: 'x.xx.xx.x.xx.xxx', stab: 'x..x..x.....x...',
    lead: [0, 1, 2, 1, 3, 2, 1, 2, 0, 1, 2, 3, 2, 1, 2, 1],
  };
  for (const k of ['mel']) EX[k] = EX[k].map((b) => b.split(' ').map((x) => (x === '.' ? 0 : +x)));

  function pluck(dest, n, t, vol, dur = 0.9) { tone(dest, 'triangle', midi(n), midi(n), t, dur, vol, { attack: 0.006 }); tone(dest, 'sine', midi(n) * 2, midi(n) * 2, t, dur * 0.4, vol * 0.3, { attack: 0.004 }); }
  function pad(dest, notes, t, dur, vol) {
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1300; f.connect(dest);
    for (const n of notes) for (const det of [-6, 6]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = midi(n); o.detune.value = det;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.linearRampToValueAtTime(vol * 0.7, t + dur * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.6);
      o.connect(g); g.connect(f); o.start(t); o.stop(t + dur + 0.7); }
  }
  function stepExplore(i, t) {
    const out = music.explore, bar = Math.floor(i / 16) % 8, s = i % 16, ch = EX.chords[bar % 4], sd = seq.dur;
    if (s === 0) { pad(out, ch.slice(1), t, sd * 16, 0.035); tone(out, 'sine', midi(ch[0]), midi(ch[0]), t, sd * 7, 0.2, { attack: 0.03 }); }
    if (s === 8) tone(out, 'sine', midi(ch[0] + 7), midi(ch[0] + 7), t, sd * 5, 0.12, { attack: 0.03 });
    const n = EX.mel[bar][s]; if (n) { const g = ctx.createGain(); g.gain.value = 1; g.connect(out); g.connect(delayGain); pluck(g, n, t, 0.11); }
    if (s % 4 === 2) hiss(out, 'highpass', 6500, 6500, 0.7, t, 0.05, 0.035);
  }
  // tr transposes: the boss fight plays the chase theme a minor third up, with the lead in from the first bar
  function stepCombat(i, t, tr = 0) {
    const out = music.combat, bar = Math.floor(i / 16) + (tr ? 4 : 0), s = i % 16, b8 = bar % 8, root = CB.roots[b8] + tr, ch = CB.chords[b8].map((n) => n + tr), sd = seq.dur;
    if (CB.kick[s] === 'x') { tone(out, 'sine', 150, 42, t, 0.16, 0.62); hiss(out, 'lowpass', 1200, 300, 0.5, t, 0.03, 0.2); }
    if (CB.snare[s] === 'x') { hiss(out, 'bandpass', 1900, 1500, 0.8, t, 0.13, 0.4); tone(out, 'triangle', 240, 150, t, 0.08, 0.2); }
    if (CB.hat[s] === 'x') hiss(out, 'highpass', 7500, 7500, 0.6, t, s % 4 === 2 ? 0.08 : 0.03, s % 4 === 0 ? 0.1 : 0.06);
    if (CB.bass[s] === 'x') { const n = root + (s % 8 === 6 ? 12 : 0), f = ctx.createBiquadFilter(), g = tone(f, 'sawtooth', midi(n), midi(n), t, sd * 1.5, 0.3, { attack: 0.005 }); f.type = 'lowpass'; f.Q.value = 5; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(180, t + sd * 1.4); f.connect(out); void g; }
    if (CB.stab[s] === 'x' && bar >= 2) for (const n of ch) tone(out, 'square', midi(n), midi(n), t, sd * 1.2, 0.035, { attack: 0.004 });
    if (bar >= 4) { const n = ch[CB.lead[s] % 3] + (CB.lead[s] === 3 ? 12 : 0) + 12, g = ctx.createGain(); g.gain.value = 1; g.connect(out); g.connect(delayGain); tone(g, 'square', midi(n), midi(n), t, sd * 0.9, 0.045, { attack: 0.003 }); }
    if (s === 0 && bar % 4 === 0) hiss(out, 'highpass', 4000, 2500, 0.5, t, 0.9, 0.16);
  }
  function schedule() {
    if (mode !== want) {
      const t = ctx.currentTime;
      const fight = want === 'combat' || want === 'boss'; if (fight) riser();
      for (const k of ['explore', 'combat']) music[k].gain.setTargetAtTime((k === 'combat') === fight && want !== 'none' ? 1 : 0, t, 0.13);
      mode = want; seq.step = 0; seq.boss = want === 'boss'; seq.dur = fight ? 60 / (CB.bpm + (seq.boss ? 12 : 0)) / 4 : 60 / EX.bpm / 4; seq.next = t + (fight ? 0.52 : 0.35);
    }
    if (mode === 'none') return;
    const horizon = ctx.currentTime + 0.14;
    if (seq.next < ctx.currentTime - 0.3) seq.next = ctx.currentTime + 0.02; // tab was asleep: do not replay the backlog
    while (seq.next < horizon) { if (mode === 'explore') stepExplore(seq.step, seq.next); else stepCombat(seq.step, seq.next, seq.boss ? 3 : 0); seq.step++; seq.next += seq.dur; }
  }
  setInterval(() => { if (ctx && live()) schedule(); }, 60);

  api.setMode = (m) => { want = m; };
  api.resume = () => { if (!init()) return; if (ctx.state !== 'running') ctx.resume().catch(() => {}); started = true; };
  api.suspend = () => { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); };
  api.setOn = (v) => { on = v; if (ctx) master.gain.setTargetAtTime(v ? 0.9 : 0, ctx.currentTime, 0.05); };
  api.info = () => ({ state: ctx ? ctx.state : 'none', mode, step: seq.step, started });
  return api;
}
