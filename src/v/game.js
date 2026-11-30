// Game flow: title, story mode, level select, levels, results. Level data lives in levels.js.
import { LEVELS, STORY, STORY_LEVELS } from './levels.js';
import { WEAPON } from './config.js';

const KEY = 'valley-save-v2';
export function createGame(G) {
  const g = { mode: 'story', li: 0, level: LEVELS[0], batch: 0, batchT: 0, endT: -1, endWin: false, autoT: 0, killsAtStart: 0, levels: LEVELS, save: { cleared: {}, story: 0, done: false } };
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.cleared) g.save = { ...g.save, ...s }; } catch { /* no saved progress */ }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(g.save)); } catch { /* optional */ } };
  g.totalEnemies = () => g.level.total;

  function setState(s) { G.state = s; G.ui.show(s === 'win' || s === 'lose' ? 'result' : s); }
  function begin(i, kills) {
    const L = LEVELS[i], c = L.start; g.li = i; g.level = L; g.killsAtStart = kills;
    G.enemies.reset(); G.fx.clear(); G.rings.set(L.rings || [], !!L.course); G.player.reset(c.x, c.y, c.z, c.yaw + Math.PI, kills); G.move.ceiling = L.ceiling; G.move.snap(c.yaw, c.pitch ?? 0.14);
    G.phase = 'explore'; g.batch = 0; g.batchT = 0; g.endT = -1; g.autoT = 0; g.bossIn = false; g.preSpawned = false; g.camp = 0; g.campCool = 0; G.world.beacon.visible = L.trigger !== 'auto' && !L.course; G.audio.setMode('explore'); G.input.reset();
    G.ui.setLevel(L);
    // valley2: each level opens on its own shot under the level card; ?intro=0 (or the capture bots' own flag) goes straight in
    const shot = 'intro_' + L.id, ready = () => { G.player.vel.set(0, 0, 0); G.player.pos.set(c.x, c.y, c.z); G.move.snap(c.yaw, c.pitch ?? 0.14); setState('play'); G.input.lockPointer(); };
    // v9: 开拍 — sweep of the set, roll-call, slate (entrance.js)
    if (G.flag('intro') !== '0' && G.entrance && G.entrance.has(L.id)) { setState('cutscene'); G.ui.cine(false); G.entrance.play(L, i, ready); }
    else if (G.flag('intro') !== '0' && G.cine && G.cine.has(shot)) {
      setState('cutscene'); G.ui.levelCard(L, i, G.cine.dur(shot));
      G.cine.play(shot, () => { G.player.vel.set(0, 0, 0); G.player.pos.set(c.x, c.y, c.z); G.move.snap(c.yaw, c.pitch ?? 0.14); setState('play'); G.input.lockPointer(); });
    } else { setState('play'); G.ui.banner(L.name, L.sub, 2.6); G.input.lockPointer(); }
  }
  // ---- menu actions ----
  g.story = (fresh) => {
    g.mode = 'story'; G.audio.resume();
    if (fresh || !g.save.story) { g.save.story = 0; persist(); setState('cutscene'); G.cine.play('opening', () => { setState('dialog'); G.ui.dialog(STORY.intro, () => begin(0, 0)); }); }
    else begin(g.save.story, LEVELS[g.save.story].startKills);
  };
  g.quick = () => { const i = g.save.story | 0; g.mode = 'story'; G.audio.resume(); begin(i, LEVELS[i].startKills); };   // #play: no opening film, straight to the story's current level
  g.select = () => { setState('select'); G.ui.buildSelect(); };
  g.pick = (i) => { g.mode = 'free'; G.audio.resume(); begin(i, LEVELS[i].startKills); };
  g.again = () => begin(g.li, g.killsAtStart);
  g.restart = g.again;
  g.menu = () => { G.input.release(); G.enemies.reset(); G.rings.clear(); G.fx.clear(); G.audio.setMode('none'); G.phase = 'explore'; setState('title'); G.ui.refreshTitle(); };
  g.next = () => {
    if (g.mode !== 'story') return g.select();
    const n = g.li + 1;
    if (n < STORY_LEVELS) { setState('dialog'); G.ui.dialog(STORY.after[g.li], () => begin(n, Math.max(G.player.kills, LEVELS[n].startKills))); }
    else { setState('dialog'); G.ui.dialog(STORY.ending, () => { setState('cutscene'); G.cine.play('ending', () => { g.menu(); G.ui.toast('入职成功 · 故事模式通关', 5); }); }); }
  };
  g.pause = () => { if (G.state !== 'play') return; G.input.release(); setState('pause'); };
  g.resume = () => { if (G.state !== 'pause') return; setState('play'); G.input.lockPointer(); };

  g.onPlayerDown = () => { g.endT = 1.5; g.endWin = false; G.audio.setMode('none'); G.audio.sfx.lose(); };
  g.onEnemyDown = (e) => {
    const L = g.level, bossDone = !L.boss || (g.bossIn && !G.enemies.boss.alive);
    if (e.type === 'boss') { for (const o of G.enemies.list) if (o.alive && o !== e) G.enemies.kill(o); }
    if (G.phase === 'combat' && g.batch >= L.batches.length && bossDone && G.enemies.alive === 0 && g.endT < 0) {
      G.phase = 'clear'; G.enemies.clearOrbs(); g.endT = L.boss ? 2.6 : 1.7; g.endWin = true; G.player.pose = 'win'; G.player.poseT = 0; G.world.beacon.visible = false;
      G.audio.setMode('explore'); G.audio.sfx.win(); G.ui.banner(L.boss ? '咔！这条过了' : '拍摄结束', L.boss ? 'Tim 收起了摄影机' : '这一关的机位全部收工', 2.4);
      const t = G.player.stats.time, best = g.save.cleared[L.id]; if (!best || t < best) g.save.cleared[L.id] = Math.round(t * 10) / 10;
      if (g.mode === 'story') { g.save.story = Math.min(g.li + 1, STORY_LEVELS - 1); if (g.li === STORY_LEVELS - 1) { g.save.done = true; g.save.story = 0; } }
      persist();
    }
  };

  // the weave course: the clock starts at the first ring and stops at the last
  G.rings.onStart = () => { if (!g.level.course || G.phase !== 'explore') return; G.phase = 'combat'; G.player.stats.time = 0; G.audio.setMode('combat'); G.ui.banner('计时开始', g.level.fight, 2.2, true); };
  G.rings.onDone = () => {
    if (!g.level.course || g.endT >= 0) return; const L = g.level, t = G.player.stats.time, best = g.save.cleared[L.id];
    G.phase = 'clear'; g.endT = 1.8; g.endWin = true; G.player.pose = 'win'; G.player.poseT = 0; G.audio.setMode('explore'); G.audio.sfx.win();
    g.newBest = !best || t < best; if (g.newBest) g.save.cleared[L.id] = Math.round(t * 10) / 10; g.prevBest = best || 0; persist();
    G.ui.banner('飞完了！', (g.newBest ? '新纪录 · ' : '') + t.toFixed(1) + ' 秒', 2.4);
  };

  g.update = (dt, it) => {
    if (G.state === 'cutscene') { if (it.confirm || it.pause) { if (G.entrance && G.entrance.active) G.entrance.skip(); else G.cine.skip(); } return; }
    if (G.state === 'dialog') { if (it.confirm || it.pause) G.ui.dialogNext(); return; }
    // menus work without a pointer: stick or arrows move the highlight, confirm picks, pause/Esc goes back
    if (G.state === 'title' || G.state === 'select') {
      const nav = Math.abs(it.moveX) > 0.6 ? Math.sign(it.moveX) : Math.abs(it.moveY) > 0.6 ? -Math.sign(it.moveY) : 0;
      if (nav && nav !== g.navPrev) G.ui.focusMove(nav); g.navPrev = nav;
      if (it.confirm) G.ui.focusClick(); else if (it.pause && G.state === 'select') g.menu();
      return;
    }
    if (it.pause) { if (G.state === 'play') g.pause(); else if (G.state === 'pause') g.resume(); }
    else if (it.confirm && G.state !== 'play') G.ui.primary();
    if (G.state !== 'play') return;
    const p = G.player.pos, L = g.level, T = L.trigger;
    if (G.phase === 'explore') {
      g.autoT += dt;
      if (T === 'course') { /* the first ring starts the clock (rings.onStart) */ }
      else if (T === 'auto' ? g.autoT > 1.1 : (p.x > T.x0 && p.x < T.x1 && p.z > T.z0 && p.z < T.z1)) {
        G.phase = 'combat'; g.batch = g.preSpawned ? 1 : 0; g.batchT = 0; G.world.beacon.visible = false; G.player.stats.time = 0;
        G.audio.setMode(L.boss ? 'boss' : 'combat');
        if (L.boss) { if (!g.bossIn) G.enemies.spawnBoss(L.boss.x, L.boss.y, L.boss.z); g.bossIn = true; G.ui.banner('BOSS · Tim', '一镜到底：撑过这一条', 3); }
        else G.ui.banner(g.li ? '摄影组在中庭等着' : '李四维们来了', L.fight, 3);
      }
    }
    if (G.phase === 'combat' && L.indoor && L.air) {
      // the roof monitor stands open: slipping out of the hall is fine, staying out is answered the same way
      const A = L.air, out = p.x < A.x0 - 6 || p.x > A.x1 + 6 || p.z < A.z0 - 6 || p.z > A.z1 + 6 || p.y > A.y1 + 9 || p.y < A.y0 - 6;
      g.camp = Math.max(0, (g.camp || 0) + (out ? dt : -dt * 2)); g.campCool = (g.campCool || 0) - dt;
      if (g.camp > 5 && g.campCool <= 0 && G.enemies.list.filter((e) => e.alive && e.type === 'drone').length < 4) { g.campCool = 7; G.enemies.spawnBatch([['drone', p.x + 6, p.z - 4, p.y + 2, 0]], L); G.ui.toast('躲出中庭了：航拍机跟了出来', 2.6); }
    }
    if (G.phase === 'combat' && !L.boss && !L.indoor && !L.course) {
      // sitting out of everyone's reach is answered with a camera drone sent up after you
      const K = L.leash, out = p.x < K.x0 - 14 || p.x > K.x1 + 14 || p.z < K.z0 - 14 || p.z > K.z1 + 14 || p.y - G.world.heightAt(p.x, p.z) > 13;
      g.camp = Math.max(0, (g.camp || 0) + (out ? dt : -dt * 2)); g.campCool = (g.campCool || 0) - dt;
      if (g.camp > 4 && g.campCool <= 0 && G.enemies.list.filter((e) => e.alive && e.type === 'drone').length < 4) { g.campCool = 6; G.enemies.spawnBatch([['drone', p.x + 9, p.z - 6, p.y + 3]], L); G.ui.toast('躲得太远：摄影组派航拍机追上来了', 2.6); }
    }
    if (G.phase === 'combat' && !L.course) {
      g.batchT += dt; const b = L.batches[g.batch];
      if (b && ((b.delay !== undefined && g.batchT >= b.delay) || (b.whenAlive !== undefined && (G.enemies.alive <= b.whenAlive || g.batchT >= b.orAfter)))) {
        G.enemies.spawnBatch(b.spawn, L); if (b.banner) G.ui.banner(b.banner[0], b.banner[1], 2.4, true); g.batch++; g.batchT = 0;
      }
    }
    if (g.endT > 0) { g.endT -= dt; if (g.endT <= 0) { g.endT = -1; G.input.release(); setState(g.endWin ? 'win' : 'lose'); G.ui.result(g.endWin, G.player.stats, g); } }
  };
  g.weaponName = () => WEAPON[G.player.wlevel].name;
  return g;
}
