// Downloads of the game's big files (height map, baked light, building, models, textures), with byte progress,
// and the unpacking of the ones the site build stores packed.
//
// The working tree holds every file raw. The site build (tools/web.mjs → site/) stores the big binaries packed under
// the same name: gzip around a small container that says how to undo the filter that made the data compressible —
//   VPZ1  sections regrouped into byte planes, each plane stored as running differences (the building's vertices and
//         indices; with a single unfiltered section it is simply "gzip this file", used for the models)
//   VPH1  a 16-bit height grid stored as the error of predicting each sample from its left, upper and upper-left
//         neighbours (33.5 MB of heights become 6.9 MB, exactly)
// A file is recognised by its first bytes, so the same code runs both trees and nothing downstream knows the difference.
const VPZ1 = 0x315a5056, VPH1 = 0x31485056;
const page = typeof document !== 'undefined' ? document.baseURI : 'file:///';   // tools/web.mjs imports the decoders under node
const key = (url) => new URL(url, page).href;

export const downloads = [];   // { url, loaded, total, done } — what the loading bar adds up
const hints = new Map(), raws = new Map(), decoded = new Map();
/** Sizes from the build's manifest ({ 'assets/terrain/height.u16': bytes, … }), so the bar knows the total before the headers arrive. */
export function expect(sizes) { for (const [u, n] of Object.entries(sizes || {})) hints.set(key(u), n); }

async function get(url, st) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`);
  const len = +r.headers.get('content-length') || 0; if (len && !r.headers.get('content-encoding')) st.total = len;
  if (!r.body || !r.body.getReader) { const b = await r.arrayBuffer(); st.loaded = st.total = b.byteLength; return b; }
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; st.loaded = n; }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out.buffer;
}
/** The file as served. One download per URL however many callers ask; boot.js asks first, the engine picks the same promise up. */
export function raw(url) {
  const k = key(url); if (raws.has(k)) return raws.get(k);
  const st = { url: k, loaded: 0, total: hints.get(k) || 0, done: false }; downloads.push(st);
  const job = get(k, st).finally(() => { st.total = Math.max(st.loaded, st.total ? Math.min(st.total, st.loaded || st.total) : 1); st.loaded = st.total; st.done = true; });
  raws.set(k, job); return job;
}
const MIME = { png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
export const blob = (url) => raw(url).then((b) => new Blob([b], { type: MIME[String(url).split(/[?#]/)[0].split('.').pop().toLowerCase()] || '' }));   // for createImageBitmap

const gunzip = (buf) => new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();

// VPZ1: magic, raw length, section count, then (offset, length, stride) per section; the sections tile the raw file.
export function unfilter(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  const out = new Uint8Array(dv.getUint32(4, true)), n = dv.getUint32(8, true); let p = 12 + n * 12;
  for (let k = 0; k < n; k++) {
    const off = dv.getUint32(12 + k * 12, true), len = dv.getUint32(16 + k * 12, true), s = dv.getUint32(20 + k * 12, true);
    if (!s) out.set(u8.subarray(p, p + len), off);
    else {
      const m = Math.floor(len / s);
      for (let q = 0; q < s; q++) { let v = 0; const b = p + q * m; for (let i = 0; i < m; i++) { v = (v + u8[b + i]) & 255; out[off + i * s + q] = v; } }
      out.set(u8.subarray(p + m * s, p + len), off + m * s);
    }
    p += len;
  }
  return out.buffer;
}
// VPH1: magic, width, rows, then the low bytes of every residual, then the high bytes. A residual is the sample minus
// (left + up − upper-left), wrapped to 16 bits and folded so small errors of either sign are small numbers.
export function unheight(buf) {
  const dv = new DataView(buf), W = dv.getUint32(4, true), H = dv.getUint32(8, true), n = W * H;
  const lo = new Uint8Array(buf, 12, n), hi = new Uint8Array(buf, 12 + n, n), out = new Uint16Array(n);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const z = lo[i] | (hi[i] << 8), r = (z >>> 1) ^ -(z & 1);
    const pred = y ? (x ? out[i - 1] + out[i - W] - out[i - W - 1] : out[i - W]) : (x ? out[i - 1] : 0);
    out[i] = (pred + r) & 0xffff;
  }
  return out.buffer;
}
export async function unpack(buf) {
  const u = new Uint8Array(buf);
  if (u.length > 18 && u[0] === 0x1f && u[1] === 0x8b && u[2] === 8) { try { buf = await gunzip(buf); } catch { return buf; } }   // a raw file may happen to start like gzip
  if (buf.byteLength < 12) return buf;
  const magic = new DataView(buf).getUint32(0, true);
  return magic === VPZ1 ? unfilter(buf) : magic === VPH1 ? unheight(buf) : buf;
}
/** The file's real contents, unpacked if it was packed. */
export function bytes(url) {
  const k = key(url); if (!decoded.has(k)) decoded.set(k, raw(k).then(unpack));
  return decoded.get(k);
}
