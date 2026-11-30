// 飓风谷 2 (v9) — 开拍: how every level begins. A film crew's game opens the way a take does:
//   1. the camera sweeps the set (letterbox in, REC running);
//   2. roll-call — the frame snaps like a shutter, time all but stops, and each opponent gets a name plate
//      (number, name, what they shoot with, what they shout);
//   3. the slate comes up — SCENE / TAKE — and claps;
//   4. 开拍！ and the controls are yours.
// The roof adds the weather: the storm rolls in, Tim comes down out of the cloud behind a searchlight, lightning
// behind him, his plate and his health bar; the clap of the slate breaks the cloud.
// Camera moves are splines through hand-placed points; the overlay is plain DOM driven from the same clock (no CSS
// timers), so a capture is frame-exact and the whole thing can be skipped at any moment.
import * as THREE from 'three';
import { LAY, plan, SB } from './world/index.js';
import { ROOF } from './levels.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k;
const eo = (x, p = 3) => 1 - Math.pow(1 - clamp(x), p), eio = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const expo = (x) => { x = clamp(x); return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x); };
const back = (x, s = 1.7) => { x = clamp(x) - 1; return 1 + x * x * ((s + 1) * x + s); };
const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const curve = (pts) => (pts.length < 2 ? { getPoint: (u, o) => o.copy(V3(pts[0])) } : new THREE.CatmullRomCurve3(pts.map(V3), false, 'centripetal'));

const HTML = `<i class="bar t"></i><i class="bar b"></i>
<div class="rec"><s></s><b>REC</b><em></em><u></u></div>
<div class="shut"></div>
<div class="rc"><i class="slab"></i><i class="edge"></i><div class="tx"><div class="idx"></div><div class="nm"></div><div class="role"></div><div class="quote"></div></div></div>
<div class="plate"><div class="kick">FINAL BOSS · 终极面试官</div><div class="nm">Tim</div><div class="sub">影视飓风 · 创始人 · 一镜到底</div><div class="hp"><i></i></div><div class="hpn"><b>0</b> / <span></span></div></div>
<div class="slate"><div class="stick"><i></i></div><div class="hinge"></div><div class="body">
  <div class="r1"><span>PROD.</span><b>飓风谷 STORM VALLEY</b></div>
  <div class="r2"><div><span>SCENE</span><b class="sc"></b></div><div><span>TAKE</span><b class="tk"></b></div><div><span>ROLL</span><b class="rl"></b></div></div>
  <div class="r3"><b class="ti"></b></div>
  <div class="r4"><div><span>DIRECTOR</span><b class="di"></b></div><div><span>CAMERA</span><b class="ca"></b></div><div><span>FPS</span><b>60</b></div></div></div></div>
<div class="act"><b>开拍！</b><span>ACTION</span></div>`;
const CSS = `
#ent { position: absolute; inset: 0; pointer-events: none; z-index: 7; color: #fff; --o: #ff5b14; overflow: hidden; font-family: "ALSH", var(--font-b); }
#ent[hidden] { display: none; }
#ent .bar { position: absolute; left: 0; right: 0; height: 7.2%; background: #000; } #ent .bar.t { top: 0; transform-origin: top; } #ent .bar.b { bottom: 0; transform-origin: bottom; }
#ent .rec { position: absolute; left: 4.2%; top: calc(7.2% + 2.4vmin); display: flex; align-items: center; gap: 1.1vmin; font: 700 1.9vmin/1 "ALSH", var(--font-b); letter-spacing: .16em; text-shadow: 0 1px 6px rgba(0,0,0,.6); }
#ent .rec s { width: 1.5vmin; height: 1.5vmin; border-radius: 50%; background: #ff3b30; box-shadow: 0 0 1.4vmin #ff3b30; }
#ent .rec em { font-style: normal; font-variant-numeric: tabular-nums; opacity: .85; margin-left: 1.2vmin; } #ent .rec u { text-decoration: none; margin-left: 2vmin; opacity: .7; letter-spacing: .22em; }
#ent .shut { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 46%, #fff 0%, rgba(255,250,240,.82) 55%, rgba(255,244,228,.5) 100%); opacity: 0; }
#ent .rc { position: absolute; top: 0; bottom: 0; width: 56%; opacity: 0; } #ent .rc.L { left: 0; } #ent .rc.R { right: 0; }
#ent .rc .slab { position: absolute; top: -10%; bottom: -10%; left: -30%; right: 12%; background: linear-gradient(100deg, rgba(8,8,10,.94) 0%, rgba(14,14,18,.9) 70%, rgba(14,14,18,.0) 100%); transform: skewX(-11deg); }
#ent .rc.R .slab { left: 12%; right: -30%; background: linear-gradient(260deg, rgba(8,8,10,.94) 0%, rgba(14,14,18,.9) 70%, rgba(14,14,18,0) 100%); }
#ent .rc .edge { position: absolute; top: -10%; bottom: -10%; width: 1.3vmin; right: 26%; background: var(--o); transform: skewX(-11deg); box-shadow: 0 0 3vmin rgba(255,91,20,.7); } #ent .rc.R .edge { right: auto; left: 26%; }
#ent .rc .tx { position: absolute; left: 9%; bottom: 20%; } #ent .rc.R .tx { left: auto; right: 9%; text-align: right; }
#ent .rc .idx { font: 30vmin/0.78 "YSBT", var(--font-d); color: transparent; -webkit-text-stroke: 0.34vmin var(--o); letter-spacing: -.02em; transform-origin: left bottom; }
#ent .rc.R .idx { transform-origin: right bottom; }
#ent .rc .nm { font: 12.5vmin/1.05 "YSBT", var(--font-d); letter-spacing: .02em; white-space: nowrap; margin-top: -6vmin; text-shadow: 0.4vmin 0.5vmin 0 rgba(0,0,0,.5); }
#ent .rc .role { display: inline-block; margin-top: 1.6vmin; font: 700 2.5vmin/1 "ALSH", var(--font-b); letter-spacing: .3em; color: #111; background: #fff; padding: 0.9vmin 1.6vmin 0.9vmin 1.9vmin; }
#ent .rc .quote { display: table; margin-top: 2.2vmin; font: 700 4.4vmin/1 "ALSH", var(--font-b); letter-spacing: .04em; background: var(--o); color: #fff; padding: 1.3vmin 2.2vmin; transform: rotate(-3deg); box-shadow: 0.5vmin 0.6vmin 0 rgba(0,0,0,.45); }
#ent .rc.R .quote { margin-left: auto; transform: rotate(3deg); }
#ent .plate { position: absolute; left: 0; right: 0; bottom: 13%; text-align: center; opacity: 0; }
#ent .plate .kick { font: 700 2.2vmin/1 "ALSH", var(--font-b); letter-spacing: .6em; color: var(--o); text-shadow: 0 0 2vmin rgba(255,91,20,.6); }
#ent .plate .nm { font: 27vmin/0.95 "YSBT", var(--font-d); letter-spacing: .04em; text-shadow: 0 0 6vmin rgba(160,180,255,.5), 0.6vmin 0.8vmin 0 rgba(0,0,0,.55); margin-top: 0.6vmin; }
#ent .plate .sub { font: 700 2.6vmin/1 "ALSH", var(--font-b); letter-spacing: .42em; opacity: .92; margin-top: 0.4vmin; }
#ent .plate .hp { position: relative; width: 62%; height: 1.7vmin; margin: 3.2vmin auto 0; background: rgba(0,0,0,.55); outline: 0.22vmin solid rgba(255,255,255,.85); outline-offset: 0.35vmin; }
#ent .plate .hp i { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; transform-origin: left; background: linear-gradient(90deg, #ff3b1f, #ff7a1f 60%, #ffd08a); box-shadow: 0 0 2.4vmin rgba(255,110,30,.8); }
#ent .plate .hpn { font: 700 2.3vmin/1 "ALSH", var(--font-b); letter-spacing: .18em; margin-top: 1.7vmin; font-variant-numeric: tabular-nums; }
#ent .slate { position: absolute; left: 50%; top: 50%; width: 66vmin; height: 50vmin; margin: -21vmin 0 0 -33vmin; opacity: 0; transform-origin: 50% 120%; filter: drop-shadow(0 3vmin 4vmin rgba(0,0,0,.55)); }
#ent .slate .stick { position: absolute; left: 0; top: 0; width: 100%; height: 7.4vmin; transform-origin: 3.2vmin 6.6vmin; background: repeating-linear-gradient(-58deg, #f4f2ee 0 6.2vmin, #141416 6.2vmin 12.4vmin); border: 0.5vmin solid #0c0c0e; box-sizing: border-box; border-radius: 0.5vmin; }
#ent .slate .hinge { position: absolute; left: 0; top: 7.6vmin; width: 100%; height: 6.4vmin; background: repeating-linear-gradient(58deg, #f4f2ee 0 6.2vmin, #141416 6.2vmin 12.4vmin); border: 0.5vmin solid #0c0c0e; box-sizing: border-box; border-radius: 0.5vmin 0.5vmin 0 0; }
#ent .slate .body { position: absolute; left: 0; right: 0; top: 13.8vmin; bottom: 0; background: #131315; border: 0.5vmin solid #0c0c0e; border-top: 0; box-sizing: border-box; padding: 1.4vmin 2.2vmin; border-radius: 0 0 0.9vmin 0.9vmin; background-image: linear-gradient(160deg, rgba(255,255,255,.07), rgba(255,255,255,0) 40%); }
#ent .slate span { display: block; font: 700 1.45vmin/1 "ALSH", var(--font-b); letter-spacing: .3em; color: #9a9a9e; margin-bottom: 0.7vmin; }
#ent .slate b { font-weight: 400; } #ent .slate .r1 { border-bottom: 0.25vmin solid #e9e6df; padding-bottom: 1.1vmin; } #ent .slate .r1 b { font: 3.1vmin/1 "YSBT", var(--font-d); letter-spacing: .08em; }
#ent .slate .r2, #ent .slate .r4 { display: flex; border-bottom: 0.25vmin solid #e9e6df; } #ent .slate .r4 { border-bottom: 0; }
#ent .slate .r2 > div, #ent .slate .r4 > div { flex: 1; padding: 1.1vmin 0 1.0vmin 1.4vmin; border-left: 0.25vmin solid #e9e6df; } #ent .slate .r2 > div:first-child, #ent .slate .r4 > div:first-child { border-left: 0; padding-left: 0; }
#ent .slate .r2 b { font: 6.6vmin/1 "YSBT", var(--font-d); color: #fff; } #ent .slate .r2 .sc { color: var(--o); }
#ent .slate .r3 { border-bottom: 0.25vmin solid #e9e6df; padding: 1.3vmin 0 1.2vmin; } #ent .slate .r3 b { font: 6.4vmin/1 "YSBT", var(--font-d); letter-spacing: .06em; white-space: nowrap; }
#ent .slate .r4 b { font: 700 2.5vmin/1 "ALSH", var(--font-b); letter-spacing: .08em; }
#ent .act { position: absolute; left: 0; right: 0; top: 34%; text-align: center; opacity: 0; }
#ent .act b { display: block; font: 30vmin/1 "YSBT", var(--font-d); font-weight: 400; letter-spacing: .04em; text-shadow: 0.8vmin 1vmin 0 var(--o), 0 0 8vmin rgba(0,0,0,.4); }
#ent .act span { display: inline-block; font: 700 3vmin/1 "ALSH", var(--font-b); letter-spacing: 1.2em; margin-top: 1vmin; padding-left: 1.2em; }
`;

export function createEntrance(G) {
  const Y = LAY.plateau.y, app = document.getElementById('app'), R = ROOF;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const root = document.createElement('div'); root.id = 'ent'; root.hidden = true; root.innerHTML = HTML; app.appendChild(root);
  const q = (s) => root.querySelector(s), E = { barT: q('.bar.t'), barB: q('.bar.b'), rec: q('.rec'), tc: q('.rec em'), recU: q('.rec u'), shut: q('.shut'), rc: q('.rc'), rcTx: q('.rc .tx'), idx: q('.idx'), nm: q('.rc .nm'), role: q('.role'), quote: q('.quote'), slab: q('.slab'), edge: q('.edge'),
    plate: q('.plate'), pNm: q('.plate .nm'), pKick: q('.plate .kick'), pSub: q('.plate .sub'), hp: q('.plate .hp i'), hpBox: q('.plate .hp'), hpN: q('.plate .hpn b'), hpMax: q('.plate .hpn span'), hpn: q('.plate .hpn'),
    slate: q('.slate'), stick: q('.stick'), act: q('.act'), actB: q('.act b'), actS: q('.act span') };
  const en = { active: false, t: 0, seq: null, done: null, root };
  const P = (u, v, h) => { const w = plan(u, v, h); return [w.x, w.y, w.z]; };
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), cp = new THREE.Vector3(), cl = new THREE.Vector3();

  // a hero shot of one opponent: low, a little to one side, pushing in
  function heroShot(e, side = 1, k = 1) {
    const sc = e.air ? 1.5 : e.sc || 1, f = e.facing + side * 0.42, d = (e.air ? 5.2 : 3.3 * sc) * k, hy = e.air ? 0.1 : 1.36 * sc;
    const a = [e.pos.x + Math.sin(f) * d, e.pos.y + (e.air ? -1.0 : 0.62 * sc), e.pos.z + Math.cos(f) * d], b = [e.pos.x + Math.sin(f) * d * 0.9, a[1], e.pos.z + Math.cos(f) * d * 0.9];
    return { cam: curve([a, b]), look: curve([[e.pos.x - Math.sin(e.facing + Math.PI / 2) * side * 0.7 * sc, e.pos.y + hy, e.pos.z - Math.cos(e.facing + Math.PI / 2) * side * 0.7 * sc]]), fov: [36, 33] };
  }
  const behind = (L, d = 3.6, up = 1.3) => { const s = L.start, pt = s.pitch ?? 0.14, c = Math.cos(pt); return [s.x + Math.sin(s.yaw) * c * d, s.y + up + Math.sin(pt) * d, s.z + Math.cos(s.yaw) * c * d]; };
  const ahead = (L, d = 14) => { const s = L.start, pt = s.pitch ?? 0.14; return [s.x - Math.sin(s.yaw) * d, s.y + 0.6 - Math.sin(pt) * d, s.z - Math.cos(s.yaw) * d]; };
  const face = (list, x, z) => { for (const e of list) { e.facing = Math.atan2(x - e.pos.x, z - e.pos.z); e.rig.root.rotation.y = e.facing; } };

  // ---- the three takes. Each returns { dur, shots: [{ t, d, cam, look, fov, ease, whip }], calls, slate, action, plate, cues: [[t, fn]] }
  const SEQ = {
    gate(L) {
      const crew = () => G.enemies.list.filter((e) => e.alive && !e.air), S = { dur: 7.5, shots: [], calls: [], cues: [] };
      S.cues.push([0.25, () => { G.enemies.spawnBatch(L.batches[0].spawn, L); G.game.preSpawned = true; face(crew(), 80, -64); }]);
      S.shots.push({ t: 0, d: 2.1, cam: curve([[150, Y + 44, -22], [118, Y + 27, -42], [96, Y + 11, -58], [86, Y + 5.2, -70]]), look: curve([[80, Y + 9, -130], [80, Y + 8, -122], [80, Y + 6, -114], [80, Y + 5.4, -112]]), fov: [58, 50], ease: 'out' });
      const who = [[2, 1, '01', '李四维', '主机位 · 定焦', '“就拍一张！”', 'L'], [3, -1, '02', '李四维', '长焦 · 远处蹲守', '“这条能火！”', 'R'], [0, 1, '03', '李四维', '副机位 · 闪光灯', '“别动，对焦呢”', 'L']];
      who.forEach(([i, side, idx, nm, role, quote, sd], k) => { const t = 2.1 + k * 1.02;
        S.shots.push({ t, d: 1.02, lazy: () => { const c = crew(); return heroShot(c[i % c.length], side); }, ease: 'out', whip: 0.16 });
        S.calls.push({ t: t + 0.1, d: 0.88, idx, nm, role, quote, side: sd }); });
      S.shots.push({ t: 5.16, d: 2.4, cam: curve([[84.5, Y + 6.4, -55.5], behind(L, 4.4, 1.5), behind(L)]), look: curve([[80, Y + 5.6, -100], ahead(L)]), fov: [50, 52], ease: 'out', whip: 0.2 });
      S.slate = { t: 5.3, clap: 6.25, off: 6.5, scene: '01', take: '1', roll: 'A001', title: '前场 · 门口的镜头', dir: 'Tim', cam: '李四维 ×3' };
      S.action = { t: 6.5, d: 0.95 };
      return S;
    },
    atrium(L) {
      const S = { dur: 7.7, shots: [], calls: [], cues: [] }, s0 = L.start;
      S.cues.push([0.2, () => { G.enemies.spawnBatch(L.batches[0].spawn, L); G.game.preSpawned = true; face(G.enemies.list.filter((e) => e.alive), s0.x, s0.z); }]);
      // down from under the skylight at the far end, along the slides, to our shoulder
      S.shots.push({ t: 0, d: 2.2, cam: curve([P(36.5, 12.7, 11.4), P(31, 13.6, 10.2), P(24, 12.2, 8.2), P(18.4, 12.9, 6.9)]), look: curve([P(26, 12.7, 6.2), P(20, 12.7, 6.0), P(15, 12.7, 5.9), P(13.6, 12.7, 5.8)]), fov: [64, 54], ease: 'out' });
      const pick = (f) => () => { const c = G.enemies.list.filter((e) => e.alive && f(e)); return c[0] || G.enemies.list.find((e) => e.alive); };
      const who = [[pick((e) => !e.air && e.type === 'prime'), 1, '01', '中庭分队', '木地板 · 三机位', '“中庭见！”', 'L'], [pick((e) => e.air), -1, '02', '航拍机', '采光顶下 · 吐光球', '“信号满格”', 'R'], [(() => { const c = G.enemies.list.filter((e) => e.alive && !e.air); return c[c.length - 1]; }), 1, '03', '李四维', '滑梯口 · 加班组', '“拍不到不下班”', 'R']];
      who.forEach(([get, side, idx, nm, role, quote, sd], k) => { const t = 2.2 + k * 1.02;
        S.shots.push({ t, d: 1.02, lazy: () => heroShot(get(), side, get().air ? 1 : 1.25), ease: 'out', whip: 0.16 });
        S.calls.push({ t: t + 0.1, d: 0.88, idx, nm, role, quote, side: sd }); });
      S.shots.push({ t: 5.26, d: 2.5, cam: curve([[s0.x - 7.5, s0.y + 2.6, s0.z + 1.2], behind(L, 4.6, 1.6), behind(L)]), look: curve([[s0.x + 30, s0.y - 1, s0.z], ahead(L)]), fov: [52, 54], ease: 'out', whip: 0.2 });
      S.slate = { t: 5.4, clap: 6.35, off: 6.6, scene: '02', take: '1', roll: 'A002', title: '中庭 · 追拍', dir: 'Tim', cam: '中庭分队' };
      S.action = { t: 6.6, d: 1.0 };
      return S;
    },
    roof(L) {
      const S = { dur: 12.4, shots: [], calls: [], cues: [] }, s0 = L.start, B = L.boss, storm = G.storm, lens = new THREE.Vector3(), aim = new THREE.Vector3();
      // the weather turns
      S.cues.push([0.0, () => { storm.set(1, 2.3); }], [0.7, () => storm.setRain(1)]);
      S.shots.push({ t: 0, d: 3.1, cam: curve([[s0.x + 9, s0.y - 1.5, s0.z + 20], [s0.x + 5, s0.y - 0.2, s0.z + 13], [s0.x + 2.6, s0.y + 0.9, s0.z + 6.5]]), look: curve([[80, R + 6, -122], [80, R + 22, -124], [80, R + 44, -126]]), fov: [56, 62], ease: 'io' });
      S.cues.push([1.55, () => storm.strike([20, Y + 150, -330], [34, Y + 8, -300], { seed: 11, power: 0.75 })]);
      // he comes down out of the cloud behind his own light
      S.cues.push([2.5, () => { const e = G.enemies.spawnBoss(B.x, B.y, B.z, { introH: 88, introDur: 3.5 }); G.game.bossIn = true; e.facing = 0; }]);
      S.tick = (t) => { const e = G.enemies.boss; if (!e || !e.alive) { storm.spot.on = 0; return; }
        (e.rig.spot || e.rig.lens).getWorldPosition(lens); const sw = Math.sin(t * 1.7) * 7 * clamp((6.4 - t) / 2), on = clamp((t - 2.7) / 0.5) * (1 - clamp((t - 10.9) / 0.6));
        aim.set(G.player.pos.x + sw, G.player.pos.y - 1.5, G.player.pos.z - 2 + Math.cos(t * 1.1) * 3 * clamp((6.4 - t) / 2)); storm.searchlight(lens, aim, on, 78, 0.085); };
      S.shots.push({ t: 3.1, d: 3.0, cam: curve([[s0.x - 3.2, s0.y + 0.2, s0.z + 5.4], [s0.x - 2.4, s0.y + 0.5, s0.z + 4.2]]), look: () => { const e = G.enemies.boss; return e && e.alive ? tmp2.set(e.pos.x, e.pos.y + 2.6, e.pos.z) : tmp2.set(80, R + 30, -120); }, fov: [58, 44], ease: 'io' });
      S.cues.push([5.55, () => { storm.strike([B.x - 16, Y + 135, B.z - 46], [B.x - 30, Y + 26, B.z - 30], { seed: 5, power: 1 }); G.move.shake && G.move.shake(0.5); }]);
      S.slow = [[5.6, 7.3, 0.22]];
      // the plate: low under the platform, the bolt still in the sky
      S.shots.push({ t: 6.1, d: 2.9, cam: curve([[B.x + 13.5, R - 7.5, B.z + 17], [B.x + 11, R - 6.6, B.z + 15.5]]), look: () => { const e = G.enemies.boss; return tmp2.set(e.pos.x, e.pos.y + 4.2, e.pos.z); }, fov: [40, 36], ease: 'out', whip: 0.14 });
      S.plate = { t: 6.25, d: 2.6, hp: () => (G.enemies.boss ? G.enemies.boss.hpMax : 2600) };
      S.cues.push([7.35, () => storm.strike([B.x + 34, Y + 140, B.z - 70], [B.x + 48, Y + 30, B.z - 52], { seed: 31, power: 0.8 })]);
      S.shots.push({ t: 9.0, d: 3.4, cam: curve([[s0.x + 5.5, s0.y + 3.2, s0.z + 8.5], behind(L, 5, 1.6), behind(L)]), look: curve([[B.x, R + 2, B.z], ahead(L)]), fov: [50, 52], ease: 'out', whip: 0.2 });
      S.slate = { t: 9.2, clap: 10.35, off: 10.6, scene: '03', take: '1', roll: 'A003', title: '屋顶 · 一镜到底', dir: 'Tim（亲自掌机）', cam: 'Tim' };
      // the clap breaks the cloud
      S.cues.push([10.35, () => { storm.strike([B.x + 6, Y + 140, B.z - 30], [B.x + 9, R + 9, B.z - 6], { seed: 77, power: 0.9 }); storm.set(0, 3.6); storm.setRain(0); }]);
      S.action = { t: 10.6, d: 1.2 };
      S.end = () => { storm.spot.on = 0; };
      return S;
    },
  };
  en.has = (id) => !!SEQ[id] && G.flag('entrance') !== '0';

  en.play = (L, i, done) => {
    const S = SEQ[L.id](L); en.seq = S; en.L = L; en.t = 0; en.done = done; en.active = true; en.cueI = 0; S.cues.sort((a, b) => a[0] - b[0]); en.prev = null; en.shotI = -1;
    root.hidden = false; root.dataset.level = L.id; E.recU.textContent = 'SCENE ' + String(i + 1).padStart(2, '0') + ' · ' + (L.en || '');
    const pl = G.player, s = L.start; pl.rig.root.visible = true; pl.pose = 'play'; pl.pos.set(s.x, s.y, s.z); pl.vel.set(0, 0, 0); pl.speed = 0; pl.thrust = 0.35; pl.facing = s.yaw + Math.PI; pl.firing = false;
    if (S.slate) { const z = S.slate; q('.sc').textContent = z.scene; q('.tk').textContent = z.take; q('.rl').textContent = z.roll; q('.ti').textContent = z.title; q('.di').textContent = z.dir; q('.ca').textContent = z.cam; }
    G.rings.set([], false);   // the wind rings come back when the take begins
    G.audio.setMode('explore'); en.update(0);
  };
  function finish() { for (const e of G.enemies.list) if (e.__entHid) { e.rig.root.visible = true; e.__entHid = false; } en.active = false; root.hidden = true; G.timeScale = 1; G.rings.set(en.L.rings || [], !!en.L.course); const S = en.seq; if (S && S.end) S.end(); if (G.camera.fov !== 58) { G.camera.fov = 58; G.camera.updateProjectionMatrix(); } const d = en.done; en.done = null; if (d) d(); }
  en.skip = () => { if (!en.active || en.t < 0.5) return; const S = en.seq; while (en.cueI < S.cues.length) S.cues[en.cueI++][1](); if (en.L.id === 'roof') { G.storm.set(0, 1.2); G.storm.setRain(0); const e = G.enemies.boss; if (e && e.state === 'intro') e.t = 99; } finish(); };

  const evalShot = (sh, u, outP, outL) => { if (sh.lazy && !sh.cam) Object.assign(sh, sh.lazy()); sh.cam.getPoint(u, outP); if (typeof sh.look === 'function') outL.copy(sh.look(u)); else sh.look.getPoint(u, outL); return lerp(sh.fov[0], sh.fov[1], u); };
  const EASE = { out: (x) => eo(x, 3), io: eio, lin: (x) => x };
  en.update = (dt) => {
    if (!en.active) return; const S = en.seq, cam = G.camera; en.t += dt; const t = en.t;
    while (en.cueI < S.cues.length && S.cues[en.cueI][0] <= t) S.cues[en.cueI++][1]();
    if (S.tick) S.tick(t);
    // time: almost still during a roll-call, slow under the bolt
    let ts = 1; for (const c of S.calls) if (t > c.t + 0.04 && t < c.t + c.d - 0.08) ts = 0.05; if (S.slow) for (const [a, b, k] of S.slow) if (t >= a && t < b) ts = k; G.timeScale = ts;
    // camera
    let i = 0; while (i < S.shots.length - 1 && t >= S.shots[i + 1].t) i++; const sh = S.shots[i];
    // v9.1: every change of shot is a clean cut. The old whip flew the camera in a straight line between two marks — through walls and
    // people, which left single white or olive frames — and the motion blur smeared the first frame of every cut across the old view.
    if (i !== en.shotI) { en.prev = null; en.shotI = i; if (G.E && G.E.pipeline) G.E.pipeline.hasPrev = false; }
    const u = (EASE[sh.ease || 'io'])(clamp((t - sh.t) / sh.d)); let fov = evalShot(sh, u, cp, cl);
    if (sh.whip && en.prev && en.prev.l) { const w = expo(clamp((t - sh.t) / sh.whip)); if (w < 1) { cp.lerpVectors(en.prev.p, cp, w); cl.lerpVectors(en.prev.l, cl, w); fov = lerp(en.prev.f, fov, w); } }
    cam.position.copy(cp); cam.up.set(0, 1, 0); cam.lookAt(cl); en.lookNow = (en.lookNow || new THREE.Vector3()).copy(cl);
    for (const e of G.enemies.list) { if (!e.alive || !e.rig || e === G.enemies.boss) continue; const hx = cp.x - e.pos.x, hz = cp.z - e.pos.z, hy = cp.y - e.pos.y, sc = e.sc || 1, R = e.air ? 1.5 : 0.62 * sc;
      const inside = hx * hx + hz * hz < R * R && hy > (e.air ? -1.5 : -0.3) && hy < (e.air ? 1.5 : 1.95 * sc); if (inside) { e.rig.root.visible = false; e.__entHid = true; } else if (e.__entHid) { e.rig.root.visible = true; e.__entHid = false; } }
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    // the pilot hovers on the mark
    const pl = G.player, s = en.L.start; pl.pos.set(s.x, s.y + Math.sin(t * 2.2) * 0.06, s.z); pl.vel.set(0, 0, 0); pl.speed = 0; pl.facing = s.yaw + Math.PI;
    // ---- overlay
    const bars = eo(clamp(t / 0.45), 3) * (1 - eio(clamp((t - (S.dur - 0.5)) / 0.45))); E.barT.style.transform = E.barB.style.transform = `scaleY(${bars.toFixed(4)})`;
    E.rec.style.opacity = (clamp((t - 0.3) / 0.3) * (1 - clamp((t - (S.dur - 0.7)) / 0.3))).toFixed(3); q('.rec s').style.opacity = (t * 2) % 1 < 0.6 ? 1 : 0.15;
    const fr = Math.floor(t * 30); E.tc.textContent = '00:00:' + String(Math.floor(t)).padStart(2, '0') + ':' + String(fr % 30).padStart(2, '0');
    let shut = 0;
    // roll-call
    const c = S.calls.find((k) => t >= k.t && t < k.t + k.d);
    if (c) { const l = t - c.t, out = clamp((l - (c.d - 0.13)) / 0.13), sgn = c.side === 'L' ? -1 : 1;
      if (en.call !== c) { en.call = c; E.rc.className = 'rc ' + c.side; E.idx.textContent = c.idx; E.nm.textContent = c.nm; E.role.textContent = c.role; E.quote.textContent = c.quote; }
      E.rc.style.opacity = 1; const k = expo(l / 0.2) * (1 - out * out); E.rc.style.transform = `translateX(${(sgn * (1 - k) * 105).toFixed(2)}%)`;
      const rise = (el, d0, amt = 5) => { const a = expo((l - d0) / 0.22) * (1 - out); el.style.opacity = a.toFixed(3); el.style.transform = `translateY(${((1 - a) * amt).toFixed(2)}vmin)` + (el === E.quote ? ` rotate(${c.side === 'L' ? -3 : 3}deg) scale(${(0.7 + 0.3 * back(clamp((l - d0) / 0.24))).toFixed(3)})` : ''); };
      rise(E.idx, 0.03, 8); rise(E.nm, 0.07); rise(E.role, 0.12, 3); rise(E.quote, 0.2, 2);
      shut = Math.max(shut, (1 - clamp(l / 0.3)) ** 2.2 * 0.3);
    } else if (en.call) { en.call = null; E.rc.style.opacity = 0; }
    // the boss's plate
    if (S.plate) { const p = S.plate, l = t - p.t, on = l >= 0 && l < p.d;
      if (on) { const out = clamp((l - (p.d - 0.25)) / 0.25), a = clamp(l / 0.1) * (1 - out); E.plate.style.opacity = a.toFixed(3);
        const z = 1 + 1.5 * (1 - expo(l / 0.28)); E.pNm.style.transform = `scale(${z.toFixed(3)})`; E.pNm.style.filter = l < 0.3 ? `blur(${((1 - l / 0.3) * 1.2).toFixed(2)}vmin)` : 'none';
        const r2 = (el, d0) => { const b = expo((l - d0) / 0.3); el.style.opacity = b.toFixed(3); el.style.transform = `translateY(${((1 - b) * 2.5).toFixed(2)}vmin)`; }; r2(E.pKick, 0.16); r2(E.pSub, 0.26); r2(E.hpBox, 0.36); r2(E.hpn, 0.42);
        const f = eo(clamp((l - 0.5) / 1.15), 2.4), mx = p.hp(); E.hp.style.transform = `scaleX(${f.toFixed(4)})`; E.hpN.textContent = Math.round(mx * f); E.hpMax.textContent = mx;
        shut = Math.max(shut, (1 - clamp(l / 0.4)) ** 2.2 * 0.34);
      } else E.plate.style.opacity = 0; }
    // the slate
    if (S.slate) { const z = S.slate, l = t - z.t;
      if (l >= 0 && t < z.off + 0.3) { const inn = back(clamp(l / 0.34), 1.4), off = eio(clamp((t - z.off) / 0.26));
        E.slate.style.opacity = (clamp(l / 0.08) * (1 - off)).toFixed(3); E.slate.style.transform = `translateY(${((1 - inn) * 70 + off * 80).toFixed(2)}vmin) rotate(${((1 - inn) * -16 + off * 9 - 3).toFixed(2)}deg) scale(${(0.86 + 0.14 * inn).toFixed(3)})`;
        const cl2 = clamp((t - (z.clap - 0.085)) / 0.085), open = t < z.clap - 0.085 ? 24 * eo(clamp((l - 0.2) / 0.3), 2) : 24 * (1 - cl2 * cl2); E.stick.style.transform = `rotate(${(-open).toFixed(2)}deg)`;
        if (t >= z.clap) shut = Math.max(shut, (1 - clamp((t - z.clap) / 0.42)) ** 2.2 * 0.42);
        if (!en.clapped && t >= z.clap) { en.clapped = true; G.audio.sfx.shutter && G.audio.sfx.shutter(G.player.pos); if (G.move.shake) G.move.shake(0.25); }
      } else { E.slate.style.opacity = 0; if (l < 0) en.clapped = false; } }
    // 开拍！
    if (S.action) { const a = S.action, l = t - a.t;
      if (l >= 0 && l < a.d) { const out = clamp((l - (a.d - 0.22)) / 0.22); E.act.style.opacity = (clamp(l / 0.05) * (1 - out)).toFixed(3); const z = 2.2 - 1.2 * expo(l / 0.22) + 0.05 * l; E.actB.style.transform = `scale(${z.toFixed(3)}) skewX(-6deg)`; E.actS.style.opacity = expo((l - 0.14) / 0.3).toFixed(3); E.actS.style.letterSpacing = (1.2 + 0.5 * l).toFixed(2) + 'em'; }
      else E.act.style.opacity = 0; }
    E.shut.style.opacity = shut.toFixed(3);
    if (t >= S.dur) finish();
  };
  return en;
}
