// Material library. Every texture is synthesised at load time from noise (no image files) — the approach of
// room-at-dawn's scene/materials.js, with a smaller, more general set: plaster, wood, planks, tiles, cloth, concrete,
// lacquer, paper, brushed metal; plus emitters, screens and glass.
import * as THREE from 'three';
import { giPatch, dynPatch } from './gi.js';
import { field, normalTex, packTex, dataTex, normalData, canvasTex, makeCanvas } from './tex.js';
import { fbm2, vnoise2, hash2, clamp, RNG } from './rng.js';

export const sc = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
export const hex = (h) => new THREE.Color(h);
const lin = (c) => Math.pow(c, 2.2);
const cache = new Map();
const once = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };
const rep = (t, rx, ry = rx) => { const c = t.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; };
const V2 = (a, b = a) => new THREE.Vector2(a, b);

/** Standard PBR material wired to the baked light. extra: {phys, box, gain, onCompile, key, bake} */
export function pbr(params, extra = {}) {
  const m = extra.phys ? new THREE.MeshPhysicalMaterial(params) : new THREE.MeshStandardMaterial(params);
  giPatch(m, extra);
  if (extra.bake) m.userData.bake = extra.bake;
  return m;
}
/** For things that move: lit by the real lights (+ shadows) and a flat ambient colour you set (mat.userData.amb). */
export function dyn(params, extra = {}) {
  const m = extra.phys ? new THREE.MeshPhysicalMaterial(params) : new THREE.MeshStandardMaterial(params);
  const amb = { value: new THREE.Color(extra.amb ?? 0x000000) }; m.userData.amb = amb;
  dynPatch(m, { key: 'amb' + (extra.key || ''), onCompile(shader) {
    shader.uniforms.dynAmb = amb;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 dynAmb;')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n\tirradiance += dynAmb * PI;');
    if (extra.onCompile) extra.onCompile(shader);
  } });
  m.userData.bake = { ignore: true };
  return m;
}
/** Pure emitter (HDR). k = radiance scale. For a baked light source give bake: {emit:[r,g,b], layer}. */
export function emis(color, k = 1, opts = {}) {
  const c = color.isColor ? color.clone() : new THREE.Color(color);
  const m = new THREE.MeshBasicMaterial({ color: c.multiplyScalar(k), toneMapped: false, map: opts.map || null, side: opts.side ?? THREE.FrontSide, transparent: !!opts.transparent, opacity: opts.opacity ?? 1 });
  m.userData.bake = opts.bake || { ignore: true };
  return m;
}
/** Clear glass: reflections only. */
export function glass(tint = 0xffffff, opacity = 0.12, rough = 0.04) {
  const m = new THREE.MeshPhysicalMaterial({ color: tint, roughness: rough, metalness: 0, transparent: true, opacity, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide, specularIntensity: 1 });
  dynPatch(m, { key: 'glass' }); m.userData.bake = { ignore: true };
  return m;
}

// ---------------------------------------------------------------- tiling noise helpers
function pnoise(x, y, seed, px, py) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  let x0 = ix % px, y0 = iy % py; if (x0 < 0) x0 += px; if (y0 < 0) y0 += py;
  const x1 = x0 + 1 === px ? 0 : x0 + 1, y1 = y0 + 1 === py ? 0 : y0 + 1;
  const a = hash2(x0, y0, seed), b = hash2(x1, y0, seed), c = hash2(x0, y1, seed), d = hash2(x1, y1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function pfbm(x, y, oct, seed, px, py) {
  let a = 0.5, s = 0, n = 0, f = 1;
  for (let i = 0; i < oct; i++) { s += a * pnoise(x * f, y * f, seed + i * 17, px * f, py * f); n += a; a *= 0.5; f *= 2; }
  return s / n;
}

// ---------------------------------------------------------------- detail maps
/** Painted plaster: roller stipple + slow unevenness. Tile ~1 m. */
export const plasterN = () => once('plasterN', () => { const N = 512; return normalTex(field(N, N, (u, v) => pfbm(u * 128, v * 128, 2, 11, 128, 128) * 0.35 + pfbm(u * 6, v * 6, 3, 13, 6, 6) * 1.6), N, N, 1.0); });
/** Fine orange-peel for lacquer / plastic. */
export const lacquerN = () => once('lacN', () => { const N = 256; return normalTex(field(N, N, (u, v) => pfbm(u * 48, v * 48, 3, 21, 48, 48)), N, N, 1.2); });
/** Smudges and wear as roughness variation. */
export const smudgeR = (base = 0.4, amp = 0.12) => once('smudge' + base + amp, () => { const N = 512; return packTex(N, N, null, field(N, N, (u, v) => clamp(base + (pfbm(u * 6, v * 6, 5, 33, 6, 6) - 0.5) * 2 * amp + (pfbm(u * 90, v * 90, 2, 35, 90, 90) - 0.5) * amp * 0.5)), null); });
/** Plain weave. */
export const weaveN = (threads = 96, slub = 0.3) => once(`weave${threads}|${slub}`, () => {
  const N = 512, T = threads;
  return normalTex(field(N, N, (u, v) => {
    const x = u * T, y = v * T, ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, over = (ix + iy) & 1;
    const wx = 0.75 + slub * (hash2(ix, 7, 1) - 0.5) * 1.6, wy = 0.75 + slub * (hash2(3, iy, 2) - 0.5) * 1.6;
    const tx = Math.max(0, 1 - Math.abs(fx - 0.5) * 2 / wx), ty = Math.max(0, 1 - Math.abs(fy - 0.5) * 2 / wy);
    return Math.max(Math.sqrt(tx) * (over ? 1 : 0.55) * (0.6 + 0.4 * Math.sin(fy * Math.PI)), Math.sqrt(ty) * (over ? 0.55 : 1) * (0.6 + 0.4 * Math.sin(fx * Math.PI)));
  }), N, N, 2.0);
});
/** Knit jersey (T-shirt cloth): fine vertical wales. */
export const jerseyN = () => once('jersey', () => { const N = 256, T = 64; return normalTex(field(N, N, (u, v) => { const x = u * T, fx = x - Math.floor(x); return Math.sin(fx * Math.PI) * (0.7 + 0.3 * Math.sin(v * T * 2 * Math.PI + Math.floor(x) * 3.1)); }), N, N, 1.6); });
/** Paper fibre. */
export const paperN = () => once('paperN', () => { const N = 256; return normalTex(field(N, N, (u, v) => pfbm(u * 64, v * 20, 3, 51, 64, 20) * 0.7 + pfbm(u * 20, v * 64, 3, 53, 20, 64) * 0.7), N, N, 0.9); });
/** Brushed metal (anisotropic scratches along u). */
export const brushedN = () => once('brushN', () => { const N = 512; return normalTex(field(N, N, (u, v) => pnoise(u * 4, v * 400, 61, 4, 400) + pnoise(u * 9, v * 170, 62, 9, 170) * 0.6), N, N, 0.8); });

/** Wood: tone = [r,g,b] sRGB. One tile = 1 m along the grain (u). */
export function woodMaps(name, tone, { scale = 1, contrast = 1, seed = 5, N = 512 } = {}) {
  return once('wood' + name, () => {
    const H = new Float32Array(N * N), R = new Float32Array(N * N), col = new Uint8Array(N * N * 4);
    const fr = Math.max(1, Math.round(22 * scale)), fs = Math.max(1, Math.round(140 * scale)), fp = Math.max(1, Math.round(500 * scale));
    for (let y = 0; y < N; y++) { const v = y / N;
      for (let x = 0; x < N; x++) {
        const u = x / N, warp = pfbm(u * 3, v * 5, 3, seed, 3, 5);
        const rings = Math.sin((v * fr + warp * 5) * Math.PI * 2), streak = pfbm(u * 4, v * fs, 3, seed + 3, 4, fs), pores = pnoise(u * 90, v * fp, seed + 7, 90, fp);
        const g = clamp(0.5 + (0.22 * rings * warp + (streak - 0.5) * 0.6) * contrast), dark = pores > 0.82 ? (pores - 0.82) * 2 : 0, k = 0.8 + g * 0.3 - dark * 0.45, i = y * N + x;
        H[i] = (g - 0.5) * 0.2 - dark * 0.4; R[i] = clamp(0.5 + (0.5 - g) * 0.14 + dark * 0.3);
        col[i * 4] = clamp(tone[0] * k) * 255; col[i * 4 + 1] = clamp(tone[1] * k) * 255; col[i * 4 + 2] = clamp(tone[2] * k) * 255; col[i * 4 + 3] = 255;
      } }
    return { map: dataTex(col, N, N, { srgb: true }), normalMap: dataTex(normalData(H, N, N, 1.6, true), N, N, {}), roughnessMap: packTex(N, N, null, R, null), avg: tone.map((c) => lin(c) * 0.9) };
  });
}
/** Strip floor (planks or parquet blocks). Tile = nu planks wide (pw each) x 2 lengths (pl each). */
export function plankMaps(name, tone, { pw = 0.12, pl = 0.9, rows = 8, seed = 9, N = 1024, vary = 0.1 } = {}) {
  return once('plank' + name, () => {
    const H = new Float32Array(N * N), R = new Float32Array(N * N), col = new Uint8Array(N * N * 4), acc = [0, 0, 0];
    const TW = rows * pw, TL = 2 * pl;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, row = Math.floor(u * rows), t = u * rows - row;
      const off = hash2(row, 3, seed), vv = v * 2 + off, pi = Math.floor(vv), s = vv - pi, id = hash2(row, pi & 1, seed + 5);
      const gx = t * pw, gy = s * pl, ex = Math.min(gx, pw - gx), ey = Math.min(gy, pl - gy), gap = Math.min(ex, ey);
      const bev = gap < 0.0025 ? 1 - gap / 0.0025 : 0;
      const gr = pnoise(u * rows * 3 + id * 40, v * 160, seed + row * 7 + (pi & 1) * 3, rows * 3, 160), st = pfbm(u * rows + id * 9, v * 14, 3, seed + 11, rows, 14);
      const g = clamp(0.5 + (gr - 0.5) * 0.35 + (st - 0.5) * 0.7), L = (1 + (id - 0.5) * 2 * vary) * (0.82 + g * 0.3) * (1 - 0.5 * bev), i = y * N + x;
      H[i] = (g - 0.5) * 0.15 - bev * 0.9; R[i] = clamp(0.36 + (0.5 - g) * 0.12 + bev * 0.4 + (pfbm(u * 5, v * 5, 3, seed + 21, 5, 5) - 0.5) * 0.22);
      const c0 = clamp(tone[0] * L), c1 = clamp(tone[1] * L * (1 - 0.04 * (1 - g))), c2 = clamp(tone[2] * L * (1 - 0.1 * (1 - g)));
      col[i * 4] = c0 * 255; col[i * 4 + 1] = c1 * 255; col[i * 4 + 2] = c2 * 255; col[i * 4 + 3] = 255;
      if (!(x & 7) && !(y & 7)) { acc[0] += lin(c0); acc[1] += lin(c1); acc[2] += lin(c2); }
    }
    const k = 64 / (N * N), r2 = [1 / TW, 1 / TL];
    return { map: dataTex(col, N, N, { srgb: true, repeat: r2 }), normalMap: dataTex(normalData(H, N, N, 2.2, true), N, N, { repeat: r2 }), roughnessMap: packTex(N, N, null, R, null, { repeat: r2 }), avg: acc.map((a) => a * k) };
  });
}
/** Glazed tiles. tw x th metres each, n x n per texture tile, grout colour; slight tone drift per tile. */
export function tileMaps(name, tone, { tw = 0.15, th = 0.15, n = 4, grout = [0.55, 0.55, 0.53], gw = 0.003, seed = 3, N = 512, vary = 0.05, brick = false } = {}) {
  return once('tile' + name, () => {
    const H = new Float32Array(N * N), R = new Float32Array(N * N), col = new Uint8Array(N * N * 4), acc = [0, 0, 0];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = y / N; let u = x / N; const row = Math.floor(v * n);
      if (brick && (row & 1)) u = (u + 0.5 / n) % 1;
      const cx = Math.floor(u * n), fx = (u * n - cx) * tw, fy = (v * n - row) * th;
      const e = Math.min(fx, tw - fx, fy, th - fy), g = e < gw ? 1 : 0, bev = e < gw + 0.004 ? 1 - (e - gw) / 0.004 : 0, id = hash2(cx, row, seed), i = y * N + x;
      const L = 1 + (id - 0.5) * 2 * vary + (pfbm(x / N * 24, v * 24, 2, seed + 4, 24, 24) - 0.5) * 0.04;
      H[i] = g ? -1.2 : -Math.max(0, bev) * Math.max(0, bev) * 1.0 + (pfbm(x / N * 16, v * 16, 2, seed + 9, 16, 16) - 0.5) * 0.12; R[i] = g ? 0.9 : clamp(0.14 + (pfbm(x / N * 7, v * 7, 3, seed + 2, 7, 7) - 0.5) * 0.14);
      const c = g ? grout : [clamp(tone[0] * L), clamp(tone[1] * L), clamp(tone[2] * L)];
      col[i * 4] = c[0] * 255; col[i * 4 + 1] = c[1] * 255; col[i * 4 + 2] = c[2] * 255; col[i * 4 + 3] = 255;
      if (!(x & 7) && !(y & 7)) { acc[0] += lin(c[0]); acc[1] += lin(c[1]); acc[2] += lin(c[2]); }
    }
    const k = 64 / (N * N), r2 = [1 / (n * tw), 1 / (n * th)];
    return { map: dataTex(col, N, N, { srgb: true, repeat: r2 }), normalMap: dataTex(normalData(H, N, N, 1.4, true), N, N, { repeat: r2 }), roughnessMap: packTex(N, N, null, R, null, { repeat: r2 }), avg: acc.map((a) => a * k) };
  });
}
/** Concrete / asphalt / stone ground. Tile 2 m. */
export function concreteMaps(name, tone, { seed = 71, N = 512, rough = 0.8, speck = 0.5 } = {}) {
  return once('conc' + name, () => {
    const H = new Float32Array(N * N), R = new Float32Array(N * N), col = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, i = y * N + x, a = pfbm(u * 4, v * 4, 5, seed, 4, 4), b = pfbm(u * 60, v * 60, 2, seed + 5, 60, 60), sp = pnoise(u * 200, v * 200, seed + 9, 200, 200);
      const L = 0.82 + (a - 0.5) * 0.5 + (b - 0.5) * 0.14 - (sp > 0.86 ? (sp - 0.86) * 3 * speck : 0);
      H[i] = a * 1.5 + b * 0.5 - (sp > 0.86 ? 0.6 : 0); R[i] = clamp(rough + (a - 0.5) * 0.3 - (b - 0.5) * 0.1);
      col[i * 4] = clamp(tone[0] * L) * 255; col[i * 4 + 1] = clamp(tone[1] * L) * 255; col[i * 4 + 2] = clamp(tone[2] * L) * 255; col[i * 4 + 3] = 255;
    }
    return { map: dataTex(col, N, N, { srgb: true, repeat: [0.5, 0.5] }), normalMap: dataTex(normalData(H, N, N, 1.8, true), N, N, { repeat: [0.5, 0.5] }), roughnessMap: packTex(N, N, null, R, null, { repeat: [0.5, 0.5] }), avg: tone.map((c) => lin(c) * 0.8) };
  });
}

// ---------------------------------------------------------------- ready-made materials
export function wall(color = [0.86, 0.85, 0.82], { rough = 0.93, ns = 0.14, r = 0.8 } = {}) { return pbr({ color: sc(...color), roughness: rough, normalMap: rep(plasterN(), r), normalScale: V2(ns) }); }
export function wood(name, tone, { r = 1, rough = 1, ns = 0.7, scale = 1, contrast = 1, seed = 5, metal = 0, env = 1 } = {}) {
  const w = woodMaps(name, tone, { scale, contrast, seed });
  return pbr({ map: rep(w.map, r), normalMap: rep(w.normalMap, r), roughnessMap: rep(w.roughnessMap, r), roughness: rough, normalScale: V2(ns), metalness: metal, envMapIntensity: env }, { bake: { albedo: w.avg } });
}
export function planks(name, tone, o = {}) { const w = plankMaps(name, tone, o); return pbr({ map: w.map, normalMap: w.normalMap, roughnessMap: w.roughnessMap, roughness: o.rough ?? 1, normalScale: V2(o.ns ?? 1), envMapIntensity: o.env ?? 1 }, { bake: { albedo: w.avg }, box: o.box }); }
export function tiles(name, tone, o = {}) { const w = tileMaps(name, tone, o); return pbr({ map: w.map, normalMap: w.normalMap, roughnessMap: w.roughnessMap, roughness: 1, normalScale: V2(o.ns ?? 1), envMapIntensity: o.env ?? 1 }, { bake: { albedo: w.avg }, box: o.box }); }
export function concrete(name, tone, o = {}) { const w = concreteMaps(name, tone, o); return pbr({ map: w.map, normalMap: w.normalMap, roughnessMap: w.roughnessMap, roughness: 1, normalScale: V2(o.ns ?? 0.8), envMapIntensity: o.env ?? 0.6 }, { bake: { albedo: w.avg }, box: o.box }); }
export function lacquer(color, { rough = 0.4, ns = 0.12, r = 14, metal = 0, smudge = true } = {}) {
  return pbr({ color: color.isColor ? color : sc(...color), roughness: smudge ? 1 : rough, roughnessMap: smudge ? rep(smudgeR(rough, 0.1), 1.3) : null, normalMap: rep(lacquerN(), r), normalScale: V2(ns), metalness: metal });
}
export function plastic(color, rough = 0.42) { return pbr({ color: color.isColor ? color : sc(...color), roughness: rough, normalMap: rep(lacquerN(), 20), normalScale: V2(0.08) }); }
export function metal(color = [0.78, 0.78, 0.79], rough = 0.32, brushed = false) { return pbr({ color: sc(...color), roughness: rough, metalness: 1, normalMap: brushed ? rep(brushedN(), 2) : null, normalScale: V2(0.35) }, { bake: { albedo: [0.3, 0.3, 0.3] } }); }
export function cloth(color, { r = 6, threads = 96, slub = 0.3, rough = 0.95, ns = 0.8, sheen = 0.3, side = THREE.FrontSide, jersey = false, thru = 0, trans = 0 } = {}) {
  const c = color.isColor ? color : sc(...color), n = rep(jersey ? jerseyN() : weaveN(threads, slub), r);
  const m = pbr({ color: c, roughness: rough, normalMap: n, normalScale: V2(ns), sheen, sheenRoughness: 0.6, sheenColor: c.clone().lerp(new THREE.Color(1, 1, 1), 0.4), side }, { phys: true, key: 'cloth' });
  m.userData.bake = { albedo: [c.r, c.g, c.b], twoSided: true, thru, trans, transColor: [c.r, c.g, c.b] };
  return m;
}
export function paper(color = [0.93, 0.92, 0.88], { side = THREE.DoubleSide, map = null, rough = 0.9 } = {}) {
  const m = pbr({ color: map ? 0xffffff : sc(...color), map, roughness: rough, normalMap: rep(paperN(), 8), normalScale: V2(0.35), side });
  m.userData.bake = { albedo: color.map(lin), twoSided: true, trans: 0.12 };
  return m;
}
/** A lit screen showing a canvas / texture. What you see (material colour, set it per frame to ~0.9 / exposure so the
 *  picture never clips) is separate from what it throws into the room: baked as layer `layer` with white = 1, scaled live
 *  by the picture's mean colour times a gain the set chooses. */
export function screen(tex, layer = 1) {
  const m = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1, 1, 1), toneMapped: false });
  m.userData.bake = { emit: [1, 1, 1], layer, albedo: [0, 0, 0] };
  return m;
}
export { canvasTex, makeCanvas, rep, V2 };
