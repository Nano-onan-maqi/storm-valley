// Downloads of the building data (src/world/*.bin), with byte progress.
// In the working tree the files are raw binaries. The Artifact host only serves a fixed list of file types and a raw
// binary is not one of them, so the published build (tools/web.mjs → dist/) carries each file as base64 text, twice:
//   <name>.z.txt  packed — every section delta-filtered byte plane by byte plane, then gzip: 11.6 MB becomes about 1 MB of text
//   <name>.txt    the raw file, for a browser without DecompressionStream or a packed file that fails to arrive or decode
// Unpacking gives back the raw file byte for byte, so nothing downstream knows the difference.
const app = typeof document !== 'undefined' ? document.getElementById('app') : null;   // tools/web.mjs imports the decoders under node
const PUBLISHED = !!app && app.dataset.pack === 'z', PACKED = PUBLISHED && typeof DecompressionStream === 'function';
let hint = {}; try { hint = JSON.parse((app && app.dataset.sizes) || '{}'); } catch { /* sizes are only for the progress bar */ }
const MAGIC = 0x315a5056;   // 'VPZ1'

export const downloads = [];   // { name, loaded, total } for the loading bar
const jobs = new Map();

async function get(url, st) {
  const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url);
  const len = +r.headers.get('content-length') || 0; if (len) st.total = len;
  if (!r.body || !r.body.getReader) { const b = await r.arrayBuffer(); st.loaded = st.total = b.byteLength; return b; }
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; st.loaded = n; }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  st.total = n; return out.buffer;
}
// base64 text (as downloaded bytes) -> binary; trailing padding and line ends are ignored
const B64 = new Uint8Array(128); for (let i = 0; i < 64; i++) B64['ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.charCodeAt(i)] = i;
export function b64(buf) {
  const s = new Uint8Array(buf); let n = s.length; while (n && (s[n - 1] === 61 || s[n - 1] === 10 || s[n - 1] === 13)) n--;
  const out = new Uint8Array(Math.floor(n * 3 / 4)); let o = 0, i = 0;
  for (; i + 3 < n; i += 4) { const v = (B64[s[i]] << 18) | (B64[s[i + 1]] << 12) | (B64[s[i + 2]] << 6) | B64[s[i + 3]]; out[o++] = v >> 16; out[o++] = (v >> 8) & 255; out[o++] = v & 255; }
  if (n - i >= 2) { const v = (B64[s[i]] << 18) | (B64[s[i + 1]] << 12) | (n - i === 3 ? B64[s[i + 2]] << 6 : 0); out[o++] = v >> 16; if (n - i === 3) out[o++] = (v >> 8) & 255; }
  return out.buffer;
}
const gunzip = (buf) => new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();

// header: magic, raw length, section count, then (offset, length, stride) per section; the sections tile the raw file.
// stride 0 = stored as is; otherwise the bytes are regrouped into `stride` planes, each plane a running difference.
export function unfilter(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  if (u8.length < 12 || dv.getUint32(0, true) !== MAGIC) return buf;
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

// name = file under src/world without its extension: 'stormbase', 'stormbase.lit'. Resolves to an ArrayBuffer, or null.
export function load(name) {
  if (jobs.has(name)) return jobs.get(name);
  const st = { name, loaded: 0, total: hint[name] || 0 }; downloads.push(st);
  const url = (ext) => new URL('./world/' + name + ext, import.meta.url);
  const raw = () => { st.loaded = 0; st.total = 0; return PUBLISHED ? get(url('.txt'), st).then(b64) : get(url('.bin'), st); };
  const job = (PACKED ? get(url('.z.txt'), st).then(b64).then(gunzip).then(unfilter).catch(raw) : raw())
    .catch((e) => { console.warn('[valley] ' + name + ' did not load: ' + (e && e.message || e)); return null; })
    .finally(() => { st.total = st.total || 1; st.loaded = st.total; });
  jobs.set(name, job); return job;
}
