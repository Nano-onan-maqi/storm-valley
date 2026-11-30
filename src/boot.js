// The first module to run. It imports nothing heavy, so it starts within one round trip of the page opening:
// checks that this browser can draw the game at all, starts the building downloads alongside the code,
// keeps the loading bar honest (bytes arrived / bytes expected), and only then starts the game.
import { wantLit } from './device.js';
import { load, downloads } from './pack.js';

const $ = (id) => document.getElementById(id), bar = $('loadBar'), text = $('loadText'), retry = $('loadRetry');
let over = false;
function fail(msg, canRetry = true) { over = true; window.__error = window.__error || msg; text.textContent = msg; bar.parentElement.hidden = true; retry.hidden = !canRetry; }
retry.addEventListener('click', () => location.reload());

function canDraw() {
  try { const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return false; const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return true; }
  catch { return false; }
}

// Code: the published page lists every module with its size (tools/web.mjs), and the browser reports each as it lands.
// The working tree has no such list; there the bar only follows the building data.
const mods = new Map();
for (const l of document.querySelectorAll('link[rel="modulepreload"][data-b]')) mods.set(l.href, { total: +l.dataset.b || 0, done: false });
const seen = (list) => { for (const e of list) { const m = mods.get(e.name); if (m) m.done = true; } };
try { new PerformanceObserver((l) => seen(l.getEntries())).observe({ type: 'resource', buffered: true }); } catch { /* the bar then waits for the data only */ }

function paint() {
  if (over || bar.dataset.phase) return;   // ui.js takes the bar over once the world is being built
  let got = 0, all = 0;
  for (const m of mods.values()) { all += m.total; if (m.done) got += m.total; }
  for (const d of downloads) { all += Math.max(d.total, d.loaded); got += d.loaded; }
  if (all > 0) { const k = Math.min(1, got / all); bar.style.width = (4 + 56 * k).toFixed(1) + '%'; text.textContent = k < 1 ? '下载中 ' + Math.round(k * 100) + '%' : '就绪，正在搭场景…'; }
  setTimeout(paint, 100);
}

if (!canDraw()) fail('这个浏览器没有开启 WebGL 2，游戏画面出不来。换成新版的 Chrome、Edge 或 Safari 再打开这个链接。', false);
else {
  load('stormbase'); if (wantLit) load('stormbase.lit');
  paint();
  import('./main.js').then((m) => m.ready).catch((e) => {
    console.error(e); window.__error = String((e && e.stack) || e);
    const why = String((e && e.message) || e), net = /fetch|import|network|load/i.test(why) || !navigator.onLine;   // a file that did not arrive, as opposed to a bug
    fail(net ? '没加载完成，多半是网络断了一下。再试一次通常就好。' : '启动时出了问题：' + why);
  });
}
