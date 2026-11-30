// The first module to run. It imports nothing heavy, so it starts within one round trip of the page opening:
// it starts every big download at once (the site build lists them, with sizes, in the page), keeps the loading bar
// honest — bytes arrived over bytes expected — and only then starts the game. The engine asks pack.js for the same
// files later and is handed the downloads already under way.
// In the working tree the page carries no list: nothing is fetched early and the bar only shows the build steps.
import { raw, expect, downloads } from './pack.js';

const $ = (id) => document.getElementById(id), bar = $('loadBar'), text = $('loadText'), retry = $('loadRetry'), lite = document.documentElement.dataset.lite ? $('loadLite') : null;   // the lighter game exists beside the site build only
let over = false;
function fail(msg) { over = true; window.__error = window.__error || msg; text.textContent = msg; bar.parentElement.hidden = true; if (retry) retry.hidden = false; }
if (retry) retry.addEventListener('click', () => location.reload());

let manifest = null; try { manifest = JSON.parse($('manifest').textContent); } catch { /* working tree */ }
if (manifest) { expect(manifest.assets); for (const u of Object.keys(manifest.assets)) raw(u).catch(() => {}); }   // a failed download is reported by whoever needs the file

// code: every module with its size, reported by the browser as each one lands
const mods = new Map();
for (const l of document.querySelectorAll('link[rel="modulepreload"][data-b]')) mods.set(l.href, { total: +l.dataset.b || 0, done: false });
const seen = (list) => { for (const e of list) { const m = mods.get(e.name); if (m) m.done = true; } };
try { new PerformanceObserver((l) => seen(l.getEntries())).observe({ type: 'resource', buffered: true }); } catch { /* the bar then follows the data only */ }

const t0 = performance.now();
function paint() {
  if (over || bar.dataset.phase === 'done') return;
  let got = 0, all = 0;
  for (const m of mods.values()) { all += m.total; if (m.done) got += m.total; }
  for (const d of downloads) { all += Math.max(d.total, d.loaded); got += d.loaded; }
  const k = all > 0 ? Math.min(1, got / all) : 1; bar.dataset.dl = k.toFixed(3);
  if (!bar.dataset.phase && manifest) {   // until the world starts being built the bar is the download alone
    bar.style.width = (4 + 66 * k).toFixed(1) + '%';
    text.textContent = k < 1 ? `下载中 ${(got / 1e6).toFixed(1)} / ${(all / 1e6).toFixed(1)} MB` : '下载完成，正在搭场景…';
  }
  if (lite && k < 0.6 && performance.now() - t0 > 12000) lite.hidden = false;   // a slow line: offer the 2 MB version
  setTimeout(paint, 100);
}
paint();
import('./main.js').then((m) => m.ready).catch((e) => {
  console.error(e); window.__error = String((e && e.stack) || e);
  const why = String((e && e.message) || e), net = /fetch|import|network|load|^\d{3} /i.test(why) || !navigator.onLine;
  fail(net ? '没加载完成，多半是网络断了一下。再试一次通常就好。' : '这台设备启动不了完整版：' + why);
  if (lite) lite.hidden = false;
});
