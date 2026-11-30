// 用户界面 — HUD, menus, level select, dialogue, cutscene captions, touch controls, and the labels that float
// over the world. Plain DOM over the canvas.
import * as THREE from 'three';
import { TUNE, QUALITY, WEAPON } from './config.js';
import { SPEAKER } from './levels.js';
import { clamp } from './util.js';

export function createUI(G) {
  const $ = (id) => document.getElementById(id), app = $('app');
  const el = { hp: $('hpFill'), hpNum: $('hpNum'), st: $('stFill'), goal: $('goal'), count: $('count'), cross: $('cross'), hitm: $('hitm'), toast: $('toast'), banner: $('banner'), flash: $('flash'), vign: $('vign'), photo: $('photo'),
    hints: $('hints'), title: $('title'), pause: $('pause'), result: $('result'), select: $('select'), dialog: $('dialog'), cine: $('cine'), load: $('load'), tags: $('tags'), dist: $('dist'),
    speed: $('speedfx'), lvl: $('lvl'), lvlName: $('lvlName'), lvlFill: $('lvlFill'), combo: $('combo'), boss: $('boss'), bossFill: $('bossFill'), sun: $('sunfx'), gh1: $('gh1'), gh2: $('gh2') };
  const ui = { device: 'kbm' };
  const v = new THREE.Vector3();
  let W = 1, H = 1; const measure = () => { W = app.clientWidth || innerWidth; H = app.clientHeight || innerHeight; }; measure(); addEventListener('resize', measure);

  const mk = (cls, parent, n, html = '') => Array.from({ length: n }, () => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; d.hidden = true; parent.appendChild(d); return d; });
  const tags = mk('tag', el.tags, 12, '<b></b><i><u></u></i>'), arrows = mk('arrow', el.tags, 12, '<s></s>'), floats = mk('float', el.tags, 22).map((d) => ({ d, t: 9, life: 1, pos: new THREE.Vector3() }));
  let fi = 0;
  function project(x, y, z) { v.set(x, y, z).project(G.camera); if (v.z > 1 || v.z < -1) return false; v.x = (v.x * 0.5 + 0.5) * W; v.y = (-v.y * 0.5 + 0.5) * H; return true; }

  ui.float = (text, pos, cls = '') => { const f = floats[fi++ % floats.length], dmg = cls.startsWith('dmg'); f.d.textContent = text; f.d.className = 'float ' + cls; f.t = 0; f.life = cls === 'quip' ? 1.5 : dmg ? 0.7 : 1.0; f.pos.set(pos.x + (Math.random() - 0.5) * (dmg ? 1.2 : 0.5), pos.y + (dmg ? 0.5 : 2.25), pos.z + (dmg ? (Math.random() - 0.5) * 1.2 : 0)); f.d.hidden = false; };
  let toastT = 0, bannerT = 0;
  ui.toast = (text, secs = 3) => { el.toast.textContent = text; el.toast.classList.add('show'); toastT = secs; };
  ui.banner = (big, small = '', secs = 2.6, compact = false) => { el.banner.innerHTML = `<b>${big}</b>${small ? `<span>${small}</span>` : ''}`; el.banner.classList.toggle('compact', compact); el.banner.classList.remove('show'); void el.banner.offsetWidth; el.banner.classList.add('show'); bannerT = secs; };
  let flashT = 0, hitT = 0, killT = 0, photoT = 0, lastCombo = 0, tintT = 0, quietT = 0;
  ui.photoFlash = () => { el.flash.style.background = '#fff'; tintT = 0; flashT = 0.32; photoT = 1.1; el.photo.textContent = '被拍到 ×' + G.player.stats.photos; el.photo.classList.remove('show'); void el.photo.offsetWidth; el.photo.classList.add('show'); };
  // hit confirmation on the crosshair: a cross for a hit, a bigger glowing one for a knock-out, and the combo count
  ui.hitMarker = (kill = false, combo = 0) => { hitT = 0.12; if (kill) killT = 0.3; ui.lastHitShown = G.frame; if (combo >= 3 && combo !== lastCombo) { lastCombo = combo; el.combo.textContent = '×' + combo; el.combo.classList.remove('bump'); void el.combo.offsetWidth; el.combo.classList.add('bump'); } };
  ui.levelUp = (lv, w) => { ui.banner('飓风号 Lv.' + (lv + 1) + ' · ' + w.name, w.lightning ? '按住开火时会自动放出闪电链' : '火焰变色：伤害和射速提高', 2.2, true); el.flash.style.background = '#' + w.color.toString(16).padStart(6, '0'); flashT = 0.2; tintT = 0.25; el.lvl.classList.remove('up'); void el.lvl.offsetWidth; el.lvl.classList.add('up'); lastLv = -1; };

  const HELP = {
    kbm: [['WASD', '飞'], ['Q / E', '下降 / 上升'], ['鼠标', '瞄准'], ['按住左键', '喷火'], ['Shift', '加速'], ['空格', '翻滚闪避'], ['V', 'FPV 视角'], ['Esc', '暂停']],
    pad: [['左摇杆', '飞'], ['右摇杆', '瞄准'], ['LB / RB', '下降 / 上升'], ['按住 RT', '喷火'], ['LT', '加速'], ['A', '翻滚闪避'], ['Y', 'FPV 视角'], ['Start', '暂停']],
    touch: [['左侧摇杆', '飞'], ['右侧滑动', '瞄准'], ['▲ ▼', '升降'], ['按住「火」', '喷火'], ['「冲」', '加速'], ['「闪」', '翻滚'], ['「视」', 'FPV']],
  };
  const helpHtml = (d) => HELP[d].map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join('');
  ui.setDevice = (d) => { ui.device = d; app.dataset.device = d; el.hints.innerHTML = helpHtml(d); $('titleKeys').innerHTML = helpHtml(d); $('pauseKeys').innerHTML = helpHtml(d); $('dlgHint').textContent = d === 'touch' ? '点一下继续' : d === 'pad' ? '按 A 继续' : '点击或按回车继续'; };

  // wind rings and the view switch
  ui.ringPass = (n, total) => { if (n < total) ui.float(n + ' / ' + total, G.player.pos, 'good'); };
  ui.setView = (fpv) => { app.dataset.view = fpv ? 'fpv' : 'chase'; ui.toast(fpv ? 'FPV 第一视角 · 再按一次回到追尾' : '追尾视角', 1.8); };
  const rmark = document.createElement('div'); rmark.id = 'rmark'; rmark.hidden = true; rmark.innerHTML = '<s></s><b></b>'; el.tags.appendChild(rmark);

  // ---- screens ----
  const SCREENS = ['title', 'pause', 'result', 'select', 'dialog', 'cine'];
  ui.show = (name) => { ui.focusReset && ui.focusReset(); const n = name === 'cutscene' ? 'cine' : name; for (const k of SCREENS) if (k !== 'cine' || n !== 'dialog') el[k].hidden = k !== n; app.dataset.state = G.state; if (G.state !== 'play') { el.combo.classList.remove('on'); } };
  ui.hideLoad = () => { $('loadBar').dataset.phase = 'done'; el.load.classList.add('gone'); setTimeout(() => { el.load.hidden = true; }, 700); };
  // boot.js owns the bar while files are still arriving (the site build); from then on the build steps fill the last 30%.
  // The engine's first steps wait on the downloads, so until they are in the bar keeps showing megabytes.
  ui.loadProgress = (k, text) => { const b = $('loadBar'), site = !!document.getElementById('manifest'), dl = +(b.dataset.dl || 1);
    if (site && dl < 1) return; b.dataset.phase = 'build'; b.style.width = Math.round(site ? 70 + k * 30 : k * 100) + '%'; if (text) $('loadText').textContent = text + '…'; };
  // valley2: the level card (index.html #lvcard) — shown over a level's opening shot
  let lvT = -1, lvDur = 0; const lv = $('lvcard');
  ui.levelCard = (L, i, secs = 4.4) => { if (!lv) return; $('lvNum').textContent = L.course ? 'FF' : String(i + 1).padStart(2, '0'); $('lvKick').textContent = (L.course ? 'FREE FLIGHT' : 'LEVEL ' + String(i + 1).padStart(2, '0')) + (L.en ? '  ·  ' + L.en : '');
    $('lvName').textContent = L.name; $('lvSub').textContent = L.sub; lv.hidden = false; lv.classList.remove('on', 'out'); void lv.offsetWidth; lv.classList.add('on'); lvT = 0; lvDur = secs; };
  ui.levelCardOff = () => { if (lv) { lv.hidden = true; lv.classList.remove('on', 'out'); } lvT = -1; };
  const lvTick = (dt) => { if (lvT < 0) return; lvT += dt; const f = Math.floor(lvT * 25), z = (n) => String(n).padStart(2, '0'); $('lvTc').textContent = `00:00:${z(Math.floor(f / 25))}:${z(f % 25)}`;
    if (lvT > lvDur - 0.45 && !lv.classList.contains('out')) lv.classList.add('out'); if (lvT >= lvDur) ui.levelCardOff(); };
  ui.cine = (on) => { el.cine.hidden = !on; app.dataset.cine = on ? '1' : ''; };
  ui.caption = (t) => { $('caption').style.opacity = t ? '1' : '0'; if (t) $('caption').textContent = t; };
  ui.titleCard = (on) => $('titleCard').classList.toggle('on', on);
  const mmss = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  ui.refreshTitle = () => { const s = G.game.save, n = s.story | 0; $('btnStory').textContent = n > 0 ? '继续故事 · 第 ' + (n + 1) + ' 关' : '故事模式'; $('btnStoryNew').hidden = !(n > 0); };
  ui.buildSelect = () => {
    const s = G.game.save; $('levelCards').innerHTML = G.game.levels.map((l, i) => `<button class="lcard" data-i="${i}"><i>${l.sub}</i><b>${l.name}</b><span>${l.blurb}</span><u class="${s.cleared[l.id] ? 'ok' : ''}">${l.course ? (s.cleared[l.id] ? '最快 ' + s.cleared[l.id].toFixed(1) + ' 秒' : '还没飞过') + ' · ' + l.rings.length + ' 个风环' : (s.cleared[l.id] ? '已通过 · 最快 ' + mmss(s.cleared[l.id]) : '还没打过') + ' · 开局 Lv.' + WEAPON.reduce((a, w, k) => (l.startKills >= w.kills ? k + 1 : a), 1)}</u></button>`).join('');
    for (const b of $('levelCards').children) b.addEventListener('click', () => { G.audio.resume(); G.audio.sfx.ui(); G.game.pick(+b.dataset.i); });
  };
  ui.setLevel = (L) => { ui.level = L; };
  ui.result = (win, s, g) => {
    const acc = s.shots ? Math.round(s.hits / s.shots * 100) : 0, L = g.level, story = g.mode === 'story', last = L.id === 'roof';
    if (L.course) {
      $('resKicker').textContent = L.sub + ' · 完成'; $('resTitle').textContent = g.newBest ? '新纪录！' : '飞完了'; 
      $('resText').textContent = `${G.rings.total} 个风环一个不落。` + (g.prevBest && !g.newBest ? `你的最快纪录是 ${g.prevBest.toFixed(1)} 秒。` : g.prevBest ? `比上次快了 ${(g.prevBest - s.time).toFixed(1)} 秒。` : '再飞一次，试试全程不松加速。');
      $('resStats').innerHTML = [['用时', s.time.toFixed(1) + ' 秒'], ['风环', G.rings.taken + ' / ' + G.rings.total], ['飞行距离', Math.round(s.dist) + ' m'], ['平均速度', (s.dist / Math.max(1, s.time)).toFixed(1) + ' m/s'], ['擦碰', s.scrapes + ' 次'], ['翻滚', s.dodges + ' 次']].map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('');
      $('btnNext').hidden = false; $('btnNext').textContent = '选其他关'; $('btnAgain').textContent = '再飞一次'; $('btnAgain').className = 'ghost'; $('btnNext').className = 'big';
      el.result.dataset.win = '1'; ui.show('result'); return;
    }
    $('resKicker').textContent = L.sub + (win ? ' · 过关' : ' · 曝光');
    $('resTitle').textContent = win ? (L.boss ? '一镜到底，没拍到正脸' : '这一关，没让他们拍到正脸') : '被拍到了！';
    $('resText').textContent = win ? (s.photos === 0 ? '一张都没被拍到。' : `不过他们手里有 ${s.photos} 张你的照片。`) + ` 飓风号现在是 Lv.${G.player.wlevel + 1}「${g.weaponName()}」。` : '神秘感清零。记住两件事：举相机的那一下是破绽；白圈和光球，翻滚都能穿过去。';
    $('resStats').innerHTML = [['战斗用时', mmss(s.time)], ['击退', G.enemies.defeated + ' / ' + Math.max(g.totalEnemies(), G.enemies.total)], ['被拍到', s.photos + ' 张'], ['命中率', acc + '%'], ['最高连击', '×' + s.maxCombo], ['闪过快门', s.saves + ' 次']].map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('');
    $('btnNext').hidden = !win; $('btnNext').textContent = story ? (last ? '看结局' : '下一关') : '选其他关';
    $('btnAgain').textContent = win ? '再打一次' : '再试一次'; $('btnAgain').className = win ? 'ghost' : 'big'; $('btnNext').className = 'big';
    el.result.dataset.win = win ? '1' : '0'; ui.show('result');
  };

  // ---- dialogue ----
  let dlg = null;
  function dlgShow() { const [who, text] = dlg.lines[dlg.i]; el.dialog.dataset.who = who; $('dlgWho').textContent = SPEAKER[who]; dlg.full = text; dlg.n = 0; dlg.t = 0; $('dlgText').textContent = ''; }
  ui.dialog = (lines, done) => { dlg = { lines, i: 0, done, full: '', n: 0, t: 0 }; el.dialog.hidden = false; dlgShow(); };
  ui.dialogNext = () => { if (!dlg) return; if (dlg.n < dlg.full.length) { dlg.n = dlg.full.length; $('dlgText').textContent = dlg.full; return; } G.audio.sfx.ui(); if (++dlg.i >= dlg.lines.length) return ui.dialogSkip(); dlgShow(); };
  ui.dialogSkip = () => { if (!dlg) return; const d = dlg.done; dlg = null; el.dialog.hidden = true; if (d) d(); };
  $('dlgBox').addEventListener('click', (e) => { if (e.target.id === 'btnSkip') return; ui.dialogNext(); });

  // ---- buttons ----
  const click = (id, fn) => $(id).addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); G.audio.resume(); G.audio.sfx.ui(); fn(); $(id).blur(); });
  // starting over wipes the saved place in the story, so it asks once
  let fresh = 0; click('btnStory', () => G.game.story(false));
  click('btnStoryNew', () => { if (performance.now() - fresh < 4000) { fresh = 0; $('btnStoryNew').textContent = '从头讲起'; return G.game.story(true); } fresh = performance.now(); $('btnStoryNew').textContent = '进度会清空，再点一次确认'; setTimeout(() => { if (fresh) { fresh = 0; $('btnStoryNew').textContent = '从头讲起'; } }, 4000); }); click('btnSelect', () => G.game.select()); click('btnBack', () => G.game.menu());
  click('btnResume', () => G.game.resume()); click('btnRestart', () => G.game.restart()); click('btnMenu', () => G.game.menu()); click('btnMenu2', () => G.game.menu());
  click('btnAgain', () => G.game.again()); click('btnNext', () => G.game.next()); click('btnPause', () => G.game.pause());
  click('btnSkip', () => ui.dialogSkip()); click('btnSkipCine', () => G.cine.skip());
  const Q_ORDER = ['auto', 'high', 'med', 'low'], Q_NAME = { auto: '自动', high: '高', med: '中', low: '低' };
  const qLabel = () => { const t = '画质：' + Q_NAME[G.qualityMode] + (G.qualityMode === 'auto' ? `（${QUALITY[G.qualityName].name}）` : ''); $('btnQuality').textContent = t; $('btnQuality2').textContent = t; app.dataset.q = G.qualityName; };
  const nextQ = () => { G.setQualityMode(Q_ORDER[(Q_ORDER.indexOf(G.qualityMode) + 1) % Q_ORDER.length]); qLabel(); };
  click('btnQuality', nextQ); click('btnQuality2', nextQ);
  const sLabel = () => { const t = '声音：' + (G.audio.on ? '开' : '关'); $('btnSound').textContent = t; $('btnSound2').textContent = t; $('btnMute').classList.toggle('off', !G.audio.on); };
  ui.toggleSound = () => { G.audio.setOn(!G.audio.on); sLabel(); try { localStorage.setItem('valley-sound', G.audio.on ? '1' : '0'); } catch { /* optional */ } };
  click('btnSound', ui.toggleSound); click('btnSound2', ui.toggleSound); click('btnMute', ui.toggleSound);
  ui.refreshLabels = () => { qLabel(); sLabel(); };
  // keyboard / gamepad highlight for the title and level-select screens
  let focus = 0; const focusItems = () => (G.state === 'select' ? [...$('levelCards').children, $('btnBack')] : [$('btnStory'), $('btnSelect'), $('btnStoryNew')].filter((b) => !b.hidden));
  const paintFocus = () => { for (const b of document.querySelectorAll('.focus')) b.classList.remove('focus'); const it = focusItems(); focus = (focus + it.length) % it.length; it[focus].classList.add('focus'); };
  ui.focusMove = (d) => { focus += d; paintFocus(); G.audio.sfx.ui(); };
  ui.focusClick = () => { const it = focusItems(); it[(focus + it.length) % it.length].click(); focus = 0; };
  ui.focusReset = () => { focus = 0; for (const b of document.querySelectorAll('.focus')) b.classList.remove('focus'); };
  ui.primary = () => { const id = G.state === 'title' ? 'btnStory' : G.state === 'pause' ? 'btnResume' : G.state === 'win' ? 'btnNext' : G.state === 'lose' ? 'btnAgain' : null; if (id) $(id).click(); };

  let lastHp = -1, lastSt = -1, lastGoal = '', lastCount = '', lastDist = '', lastLv = -1, lastXp = -1, lastBoss = -2;
  const set = (node, key, val, prev) => { if (val !== prev) node[key] = val; return val; };
  ui.update = (dt) => {
    const p = G.player, P = TUNE.player, playing = G.state === 'play', L = G.game.level;
    const hp = Math.round(p.hp / P.hp * 100), st = Math.round(p.stamina / P.stamina * 100);
    if (hp !== lastHp) { lastHp = hp; el.hp.style.transform = `scaleX(${hp / 100})`; el.hpNum.textContent = Math.round(p.hp); el.hp.parentElement.classList.toggle('low', hp <= 30); }
    if (st !== lastSt) { lastSt = st; el.st.style.transform = `scaleX(${st / 100})`; el.st.parentElement.classList.toggle('low', st < 25); }
    // weapon level and progress to the next
    const w = WEAPON[p.wlevel], nx = WEAPON[p.wlevel + 1], xp = nx ? Math.round((p.kills - w.kills) / (nx.kills - w.kills) * 100) : 100;
    if (p.wlevel !== lastLv) { lastLv = p.wlevel; el.lvlName.textContent = `飓风号 Lv.${p.wlevel + 1} ${w.name}`; el.lvl.style.setProperty('--lv', '#' + w.color.toString(16).padStart(6, '0')); }
    if (xp !== lastXp) { lastXp = xp; el.lvlFill.style.transform = `scaleX(${xp / 100})`; }
    // objective
    let goal = '', count = '', dist = '';
    if (G.phase === 'explore') { goal = L.goal; if (L.trigger !== 'auto' && !L.course) dist = Math.round(Math.hypot(p.pos.x - G.world.LAY.arena.x, p.pos.z - G.world.LAY.arena.z)) + ' m'; }
    else if (G.phase === 'combat') { goal = L.fight; count = L.boss ? '' : L.course ? `${G.rings.next} / ${G.rings.total}` : `${G.enemies.defeated} / ${Math.max(L.total, G.enemies.total)}`; if (L.course) dist = p.stats.time.toFixed(1) + ' s'; }
    else goal = L.course ? '航线完成' : '拍摄结束';
    lastGoal = set(el.goal, 'textContent', goal, lastGoal); lastCount = set(el.count, 'textContent', count, lastCount); lastDist = set(el.dist, 'textContent', dist, lastDist);
    el.count.hidden = !count; el.dist.hidden = !dist;
    // boss bar
    const b = G.enemies.boss, bk = b && b.alive ? Math.round(clamp(b.hp / b.hpMax, 0, 1) * 200) : -1;
    if (bk !== lastBoss) { lastBoss = bk; el.boss.hidden = bk < 0; app.dataset.boss = bk < 0 ? '' : '1'; if (bk >= 0) el.bossFill.style.transform = `scaleX(${bk / 200})`; }
    if (b && b.alive) el.boss.classList.toggle('weak', b.weakT > 0);
    // timers
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) el.toast.classList.remove('show'); }
    lvTick(dt);
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) el.banner.classList.remove('show'); }
    if (flashT > 0) { flashT -= dt; el.flash.style.opacity = clamp(flashT / 0.32, 0, 1) * (tintT > 0 ? 0.5 : 0.92); if (tintT > 0) tintT -= dt; } else if (el.flash.style.opacity !== '0') el.flash.style.opacity = '0';
    el.vign.style.opacity = clamp(p.hurtT / 0.4, 0, 1) * 0.8 + (hp <= 30 && playing ? 0.25 + 0.12 * Math.sin(G.time * 6) : 0);
    if (hitT > 0) { hitT -= dt; el.hitm.classList.add('on'); } else el.hitm.classList.remove('on');
    if (killT > 0) { killT -= dt; el.hitm.classList.add('kill'); } else el.hitm.classList.remove('kill');
    el.combo.classList.toggle('on', p.combo >= 3 && playing); if (p.combo < 3) lastCombo = 0;
    if (photoT > 0) { photoT -= dt; if (photoT <= 0) el.photo.classList.remove('show'); }
    // speed streaks at the edge of the frame; the next ring of a course gets a marker, or an arrow when it is off screen
    const sp = playing ? clamp((p.speed - 16) / 13, 0, 1) * (G.move.fpv ? 0.6 : 0.42) : 0; if (Math.abs(sp - (el.speed._a || 0)) > 0.02) { el.speed._a = sp; el.speed.style.opacity = sp.toFixed(2); } if (sp > 0) el.speed.style.transform = `rotate(${(G.time * 40 % 11).toFixed(1)}deg)`;
    const rt = playing ? G.rings.target() : null;
    if (rt) { const on = project(rt.x, rt.y, rt.z) && v.x > 30 && v.x < W - 30 && v.y > 30 && v.y < H - 30, d = Math.round(Math.hypot(rt.x - p.pos.x, rt.y - p.pos.y, rt.z - p.pos.z)); rmark.hidden = false; rmark.classList.toggle('off', !on);
      if (on) rmark.style.transform = `translate3d(${v.x.toFixed(1)}px, ${v.y.toFixed(1)}px, 0)`; else { v.set(rt.x, rt.y, rt.z).applyMatrix4(G.camera.matrixWorldInverse); const l = Math.hypot(v.x, v.y) || 1, dx = v.x / l, dy = -v.y / l, R = Math.min(W, H) * 0.36; rmark.style.transform = `translate3d(${(W / 2 + dx * R).toFixed(1)}px, ${(H / 2 + dy * R).toFixed(1)}px, 0) rotate(${Math.atan2(dy, dx).toFixed(3)}rad)`; }
      if (rmark._d !== d) { rmark._d = d; rmark.lastChild.textContent = d + ' m'; } } else if (!rmark.hidden) rmark.hidden = true;
    quietT = playing ? quietT + dt : 0; el.hints.classList.toggle('quiet', quietT > 22);
    el.cross.classList.toggle('lock', !!G.move.target && playing); el.cross.classList.toggle('fire', p.firing);
    if (dlg && dlg.n < dlg.full.length) { dlg.t += dt; const n = Math.min(dlg.full.length, Math.floor(dlg.t * 34)); if (n !== dlg.n) { dlg.n = n; $('dlgText').textContent = dlg.full.slice(0, n); } }
    // sun glare: where the sun sits on screen; faded out indoors and when it is off to the side
    const cam = G.camera, sd = G.sun; let sunA = 0;
    if (!p.indoor && project(cam.position.x + sd.x * 900, cam.position.y + sd.y * 900, cam.position.z + sd.z * 900)) {
      const dx = v.x - W / 2, dy = v.y - H / 2, far = Math.hypot(dx / W, dy / H); sunA = clamp(1.25 - far * 1.3, 0, 1);
      if (sunA > 0) { el.sun.style.transform = `translate3d(${v.x.toFixed(0)}px, ${v.y.toFixed(0)}px, 0)`; el.gh1.style.transform = `translate3d(${(W / 2 - dx * 0.45).toFixed(0)}px, ${(H / 2 - dy * 0.45).toFixed(0)}px, 0)`; el.gh2.style.transform = `translate3d(${(W / 2 - dx * 0.9).toFixed(0)}px, ${(H / 2 - dy * 0.9).toFixed(0)}px, 0)`; }
    }
    const sa = sunA.toFixed(2); if (el.sun._a !== sa) { el.sun._a = sa; el.sun.style.opacity = sa; el.gh1.style.opacity = sa; el.gh2.style.opacity = (sunA * 0.8).toFixed(2); }
    // enemy name tags, and edge arrows for the ones out of view
    let ti = 0, ai = 0;
    if (playing || G.state === 'pause') for (const e of G.enemies.list) {
      if (!e.alive || e.state === 'intro') continue;
      const warn = e.state === 'windup' || e.state === 'tVolley' || e.state === 'tSweep' || e.state === 'tPano', onScreen = project(e.pos.x, e.pos.y + e.tagY, e.pos.z) && v.x > 20 && v.x < W - 20 && v.y > 10 && v.y < H - 10;
      if (onScreen && p.indoor && G.world.col.mesh.segment(cam.position.x, cam.position.y, cam.position.z, e.pos.x, e.pos.y + e.cy, e.pos.z) < 0.98) continue;
      if (onScreen && ti < tags.length) {
        const t = tags[ti++], d = cam.position.distanceTo(e.pos); t.hidden = d > 90;
        t.style.transform = `translate3d(${v.x.toFixed(1)}px, ${v.y.toFixed(1)}px, 0) translate(-50%, -100%) scale(${clamp(1.25 - d / 60, 0.62, 1).toFixed(2)})`;
        if (t._n !== e.name) { t._n = e.name; t.firstChild.textContent = e.name; }
        const hpk = Math.round(clamp(e.hp / e.hpMax, 0, 1) * 100); if (t._h !== hpk) { t._h = hpk; t.lastChild.firstChild.style.width = hpk + '%'; t.lastChild.style.visibility = e.type === 'boss' ? 'hidden' : ''; }
        if (t._w !== warn) { t._w = warn; t.classList.toggle('warn', warn); }
      } else if (!onScreen && ai < arrows.length) {
        v.set(e.pos.x, e.pos.y + e.cy, e.pos.z).applyMatrix4(cam.matrixWorldInverse); const l = Math.hypot(v.x, v.y) || 1, dx = v.x / l, dy = -v.y / l, R = Math.min(W, H) * 0.4;
        const a = arrows[ai++]; a.hidden = false; a.style.transform = `translate3d(${(W / 2 + dx * R).toFixed(1)}px, ${(H / 2 + dy * R).toFixed(1)}px, 0) rotate(${Math.atan2(dy, dx).toFixed(3)}rad)`; if (a._w !== warn) { a._w = warn; a.classList.toggle('warn', warn); }
      }
    }
    for (; ti < tags.length; ti++) if (!tags[ti].hidden) tags[ti].hidden = true;
    for (; ai < arrows.length; ai++) if (!arrows[ai].hidden) arrows[ai].hidden = true;
    for (const f of floats) {
      if (f.d.hidden) continue; f.t += dt; const k = f.t / f.life; if (k >= 1) { f.d.hidden = true; continue; }
      if (!project(f.pos.x, f.pos.y + k * 0.9, f.pos.z)) { f.d.style.opacity = '0'; continue; }
      f.d.style.opacity = k > 0.7 ? ((1 - k) / 0.3).toFixed(2) : '1'; f.d.style.transform = `translate3d(${v.x.toFixed(1)}px, ${v.y.toFixed(1)}px, 0) translate(-50%, -100%) scale(${(k < 0.12 ? 0.6 + k / 0.12 * 0.5 : 1.1 - Math.min(0.1, (k - 0.12) * 0.5)).toFixed(2)})`;
    }
  };
  if (document.documentElement.dataset.lite) for (const id of ['titleLite', 'pauseLite']) { const a = $(id); if (a) a.hidden = false; }   // the site build ships the lighter game beside this one
  ui.setDevice(G.input ? G.input.device : 'kbm');
  return ui;
}
