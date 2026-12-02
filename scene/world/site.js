// The site: ground (painted from the calibrated orthophoto coordinates), river, trees, crane, footbridge, flagpoles,
// court, parking. All px coordinates are pixels of assets/00_satellite_and_map/storm_landing_ortho_z19_5x5.jpg
// (1280 px = 329.7 m, origin at pixel 672, 768) — the same calibration as models/campus_layout.json.
import * as THREE from 'three';
import { Kit } from '../eng/kit.js';
import { pbr, canvasTex, makeCanvas, concreteMaps } from '../eng/mat.js';
import { tree, shrub, car, w2, PX } from './parts.js';
import { RNG } from '../eng/rng.js';

export const RIVER = [[0, 48], [240, 96], [390, 128], [520, 118], [640, 166], [760, 134], [910, 48], [1010, 0], [1120, 0], [960, 108], [805, 198], [720, 260], [656, 360], [590, 456], [526, 560], [468, 668], [412, 772], [350, 892], [308, 1018], [274, 1140], [232, 1280], [170, 1280], [218, 1126], [258, 998], [298, 868], [356, 744], [420, 622], [484, 504], [546, 390], [602, 290], [540, 232], [376, 184], [212, 146], [0, 102]];
const ROADS = [
  [[420, 1280], [1280, 1138], [1280, 1255], [1095, 1280]],                       // Liangbo Rd (south frontage)
  [[392, 0], [416, 0], [64, 1280], [36, 1280]],                                  // west country road
  [[164, 836], [296, 846], [250, 1152], [144, 1144]],                            // west car park
  [[626, 1252], [668, 1246], [664, 892], [640, 892]], [[640, 906], [662, 916], [784, 804], [766, 788]],
  [[762, 804], [798, 804], [804, 366], [772, 366]], [[720, 344], [1076, 356], [1076, 392], [720, 380]],
  [[1060, 384], [1094, 384], [1072, 740], [1040, 740]], [[1040, 736], [1072, 742], [966, 1086], [936, 1078]], [[660, 1158], [944, 1094], [952, 1122], [664, 1188]],
  [[706, 320], [1084, 330], [1084, 356], [706, 346]],                            // north parking bays
];
const PLAZA = [
  [[292, 1052], [464, 1030], [620, 1056], [626, 1192], [550, 1250], [310, 1228]], // south plaza (3# / 4# / flag plaza)
  [[654, 1018], [748, 976], [826, 1130], [664, 1154]],                            // 8# entrance plaza
  [[984, 392], [1064, 396], [1052, 616], [984, 614]],                             // east apron of old 6#
  [[430, 806], [628, 806], [634, 1052], [428, 1046]],                             // apron around STORMBASE / STORMCREW
  [[540, 700], [760, 706], [762, 800], [628, 806], [540, 800]],                   // under the wedge canopy
  [[620, 440], [772, 446], [772, 706], [566, 700], [566, 590], [620, 590]],       // around old 5#
  [[800, 380], [840, 380], [836, 610], [800, 610]],                               // west of old 6#
  [[796, 660], [828, 660], [822, 870], [796, 870]],                               // 7# forecourt
  [[300, 990], [440, 1000], [440, 1052], [292, 1052]],                            // crane waterfront plaza
];
const LAWN = [
  [[888, 738], [1030, 742], [1000, 846], [886, 806]], [[678, 916], [768, 838], [772, 920], [682, 984]], [[704, 1188], [850, 1164], [888, 1196], [714, 1222]],
  [[910, 608], [1038, 612], [1036, 676], [910, 672]], [[568, 742], [696, 768], [668, 824], [582, 796]],
  [[404, 800], [432, 806], [430, 1000], [330, 992], [352, 900]],                   // STORMBASE west lawn (camp)
  [[330, 1178], [450, 1186], [450, 1230], [320, 1226]], [[470, 1196], [600, 1200], [560, 1244], [470, 1236]],
];
const FIELDS = [[[0, 330], [250, 330], [200, 790], [0, 790], '#7d8a5c', 7], [[0, 120], [330, 190], [270, 320], [0, 318], '#84905f', 9], [[410, 215], [545, 250], [440, 480], [300, 560], [215, 760], [200, 640], [330, 380], '#a39a72', 6],
  [[0, 812], [180, 812], [140, 1280], [0, 1280], '#6f7e56', 8], [[1100, 300], [1280, 300], [1280, 1100], [1110, 1080], '#86895f', 10], [[740, 150], [1150, 240], [1150, 310], [720, 300], '#8b8a63', 0]];

function poly(g, pts, fill, stroke = null, lw = 1) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } }
function hatch(g, pts, col, step, ang = 0) { g.save(); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.clip(); g.strokeStyle = col; g.lineWidth = 0.35; g.rotate(ang); for (let x = -2000; x < 2000; x += step) { g.beginPath(); g.moveTo(x, -2000); g.lineTo(x, 2000); g.stroke(); } g.restore(); }

/** Paint the ground. Returns a canvas in orthophoto pixel space scaled by k. */
export function paintGround(N = 4096) {
  const c = makeCanvas(N, N), g = c.getContext('2d'), k = N / 1280; g.scale(k, k);
  g.fillStyle = '#79835f'; g.fillRect(0, 0, 1280, 1280);
  const R = new RNG(7);
  for (let i = 0; i < 2600; i++) { const x = R.range(0, 1280), y = R.range(0, 1280), r = R.range(3, 16); g.fillStyle = `rgba(${R.int(70, 130)},${R.int(100, 140)},${R.int(60, 95)},0.10)`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  for (const f of FIELDS) { const col = f[f.length - 2], st = f[f.length - 1], pts = f.slice(0, -2); poly(g, pts, col); if (st) hatch(g, pts, 'rgba(60,70,40,0.25)', st / 2.4, 0.2); }
  poly(g, RIVER, '#2b4a45', '#566b50', 5);
  for (const p of LAWN) poly(g, p, '#6c8f4d', '#587a40', 1);
  for (const p of PLAZA) { poly(g, p, '#c9c6bd'); hatch(g, p, 'rgba(120,118,110,0.35)', 2.33, 0.03); hatch(g, p, 'rgba(120,118,110,0.22)', 4.66, Math.PI / 2 + 0.03); }
  // darker granite bands on the south plaza, like the built paving
  for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(95,98,100,0.25)'; g.save(); g.translate(330 + i * 34, 1040); g.rotate(0.06); g.fillRect(0, 0, 5, 200); g.restore(); }
  for (const p of ROADS) poly(g, p, '#484b50');
  // lane markings
  g.strokeStyle = 'rgba(235,235,225,0.85)'; g.lineWidth = 0.6; g.setLineDash([8, 10]);
  for (const [a, b] of [[[647, 1246], [652, 900]], [[780, 800], [788, 370]], [[1077, 392], [1056, 736]], [[1056, 740], [951, 1082]], [[430, 1262], [1280, 1196]], [[660, 1172], [948, 1108]]]) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  g.setLineDash([]);
  // zebra crossing at the south gate
  for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(240,240,232,0.9)'; g.save(); g.translate(628 + i * 4.6, 1240); g.rotate(-0.16); g.fillRect(0, 0, 2.2, 22); g.restore(); }
  // parking bays: north strip, west car park
  g.strokeStyle = 'rgba(235,235,225,0.8)'; g.lineWidth = 0.45;
  for (let i = 0; i < 34; i++) { const x = 716 + i * 10.6; g.beginPath(); g.moveTo(x, 321 + i * 0.28); g.lineTo(x, 343 + i * 0.28); g.stroke(); }
  for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) { const x = 176 + r * 28 - i * 1.6, y = 850 + i * 23; g.strokeRect(x, y, 20, 10.5); }
  for (let i = 0; i < 16; i++) { const t = i / 16, x = 1088 - t * 21, y = 400 + t * 330; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16, y + 1); g.stroke(); }
  // basketball court east of 7#
  g.save(); g.translate(1155, 717); g.rotate((2 * Math.PI) / 180); g.fillStyle = '#b87860'; g.fillRect(-49, -69, 98, 138); g.fillStyle = '#6fa3b0'; g.fillRect(-34, -56, 68, 112);
  g.strokeStyle = '#f2f2ec'; g.lineWidth = 0.5; g.strokeRect(-29, -54.4, 58, 108.8); g.beginPath(); g.moveTo(-29, 0); g.lineTo(29, 0); g.stroke(); g.beginPath(); g.arc(0, 0, 7, 0, 7); g.stroke();
  for (const s of [-1, 1]) { g.strokeRect(-9.5, s > 0 ? 32 : -54.4, 19, 22.4); g.beginPath(); g.arc(0, s * 32, 7, 0, 7); g.stroke(); g.beginPath(); g.arc(0, s * 48.3, 26.2, s > 0 ? Math.PI : 0, s > 0 ? 0 : Math.PI); g.stroke(); }
  g.restore();
  // reflecting pool bed + walkways in the alley (the mirror itself is a mesh)
  g.save(); g.translate(531, 926); g.rotate((1.8 * Math.PI) / 180); g.fillStyle = '#9a9b98'; g.fillRect(-12.2, -90, 24.4, 180); g.fillStyle = '#15191b'; g.fillRect(-7, -85.4, 14, 170.8); g.restore();
  return c;
}

/** The calibrated Z19 orthophoto itself as the ground map (positions are then true by construction); falls back to the drawn map. */
async function orthoGround(N = 4096) {
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = new URL('../../assets/00_satellite_and_map/storm_landing_ortho_z19_5x5.jpg', import.meta.url).href; });
    const c = makeCanvas(N, N), g = c.getContext('2d'), k = N / 1280; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.filter = 'saturate(0.82) brightness(1.1) contrast(0.92)'; g.drawImage(img, 0, 0, N, N); g.filter = 'none';
    const R = new RNG(3); g.globalAlpha = 0.07; for (let i = 0; i < 160000; i++) { g.fillStyle = R.chance(0.5) ? '#000' : '#fff'; g.fillRect(R.range(0, N), R.range(0, N), 2, 2); } g.globalAlpha = 1;      // grain, so the up-scaled photo does not look smeared at eye level
    g.scale(k, k); g.save(); g.translate(531, 926); g.rotate((1.8 * Math.PI) / 180); g.fillStyle = '#a3a39e'; g.fillRect(-23.2, -93.5, 46.4, 187); g.fillStyle = '#15191b'; g.fillRect(-7, -85.4, 14, 170.8); g.restore();   // alley paving + pool bed
    return c;
  } catch (e) { console.warn('[set] orthophoto not found, using the drawn ground', e); return paintGround(N); }
}
export async function buildSite(M) {
  const root = new THREE.Group(); root.name = 'site';
  // ---- ground: one tessellated plane carrying the painted map
  const canvas = await orthoGround(4096), tex = canvasTex(canvas, { srgb: true, wrap: false });
  const nm = concreteMaps('gnd', [0.5, 0.5, 0.5], { seed: 91 }).normalMap.clone(); nm.repeat.set(170, 170); nm.needsUpdate = true;      // crisp 2 m relief over the photo
  // v10: the orthophoto is 0.26 m a pixel, so at eye height the ground near the camera was a smear. Three octaves of value noise
  // in world space (3 cm–1 m) break it up near the camera only: grass (where the photo is green) gets a stronger, slightly
  // hue-shifting mottle, paving and roads a fine speckle. Beyond ~60 m the photo is left as it is.
  const GROUND_DETAIL = `
float gHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gHash(i), gHash(i + vec2(1, 0)), f.x), mix(gHash(i + vec2(0, 1)), gHash(i + vec2(1, 1)), f.x), f.y); }
void main() {`;
  const gm = pbr({ map: tex, roughness: 0.9, metalness: 0, normalMap: nm, normalScale: new THREE.Vector2(0.55, 0.55) }, { bake: { albedo: [0.2, 0.21, 0.17] }, key: 'ground', onCompile(shader) {
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', GROUND_DETAIL).replace('#include <map_fragment>', `#include <map_fragment>
	{ vec2 q = vGiW.xz; float near = 1.0 - smoothstep(18.0, 60.0, distance(vGiW, cameraPosition));
	  float n1 = gNoise(q * 1.1), n2 = gNoise(q * 5.3 + 7.0), n3 = gNoise(q * 23.0 + 3.0), n4 = gNoise(q * 0.23 + 11.0), n5 = gNoise(q * 61.0 + 5.0);
	  vec3 c = diffuseColor.rgb; float grass = smoothstep(0.004, 0.03, c.g - max(c.r, c.b));
	  float m = mix(0.16 * (n1 - 0.5) + 0.16 * (n2 - 0.5) + 0.22 * (n3 - 0.5) + 0.2 * (n5 - 0.5), 0.3 * (n1 - 0.5) + 0.26 * (n2 - 0.5) + 0.26 * (n3 - 0.5) + 0.16 * (n5 - 0.5), grass) * near;
	  c *= 1.0 + m + 0.10 * (n4 - 0.5) * grass;
	  c = mix(c, c * vec3(1.05, 0.97, 0.9), grass * smoothstep(0.55, 0.8, n1) * 0.6 * near);   // dry patches in the lawn
	  diffuseColor.rgb = c; }`);
  } });
  const G = new Kit('ground', { e: 2.6 });
  const x0 = -672 * PX, z0 = -768 * PX, x1 = (1280 - 672) * PX, z1 = (1280 - 768) * PX;
  G.quad(gm, [x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], { uv: [0, 0, 1, 1] });
  // surroundings: a wide apron so the horizon is never empty
  const far = pbr({ map: (() => { const N = 1024, c = makeCanvas(N, N), g = c.getContext('2d'), R = new RNG(5); g.fillStyle = '#79835f'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 46; i++) { const x = R.range(-80, N), y = R.range(-80, N), w = R.range(90, 300), h = R.range(70, 240); g.save(); g.translate(x, y); g.rotate(R.range(-0.25, 0.25)); g.fillStyle = ['#7d8a5c', '#84905f', '#a39a72', '#6f7e56', '#8b8a63', '#72865a', '#959a70'][R.int(0, 6)]; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(60,70,40,0.22)'; g.lineWidth = 1; const st = R.int(4, 9); for (let q = 0; q < w; q += st) { g.beginPath(); g.moveTo(q, 0); g.lineTo(q, h); g.stroke(); } g.restore(); }
    for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(52,78,44,0.5)'; g.beginPath(); g.arc(R.range(0, N), R.range(0, N), R.range(3, 9), 0, 7); g.fill(); }
    const t = canvasTex(c, { srgb: true }); t.repeat.set(1 / 520, 1 / 520); return t; })(), roughness: 0.95 }, { bake: { albedo: [0.2, 0.22, 0.14] } });
  const D = 3200; for (const [a, b, c, d] of [[x0 - D, z0 - D, x1 + D, z0], [x0 - D, z1, x1 + D, z1 + D], [x0 - D, z0, x0, z1], [x1, z0, x1 + D, z1]]) G.quad(far, [a, 0, d], [c, 0, d], [c, 0, b], [a, 0, b], { e: 250 });
  root.add(G.build());
  // (the river is in the orthophoto; it is almost entirely under the tree belt)
  // ---- trees
  const T = new Kit('trees', { collide: false });
  const spots = [[600, 390, 8.5, 3.4], [566, 448, 8, 3.2], [532, 514, 9, 3.6], [500, 582, 7.8, 3.1], [464, 650, 8.5, 3.5], [434, 712, 8, 3.2], [398, 774, 8.5, 3.4], [366, 836, 7.5, 3], [344, 906, 8.2, 3.3], [316, 976, 8, 3.2], [288, 1044, 7.5, 3],
    [760, 304, 8, 3.3], [824, 306, 8.5, 3.5], [904, 310, 7.8, 3.2], [986, 316, 8.2, 3.4], [1060, 330, 8, 3.1], [706, 792, 6.8, 2.7], [732, 886, 6.5, 2.5], [710, 938, 6.2, 2.4], [952, 792, 5.8, 2.3], [998, 646, 6.8, 2.7], [618, 780, 6.5, 2.6],
    [730, 890, 7, 3], [750, 915, 6.5, 2.8], [712, 930, 6.5, 2.6], [735, 870, 6, 2.5], [615, 770, 6.5, 2.8], [685, 780, 7, 3], [700, 802, 6, 2.5], [668, 812, 6, 2.6], [715, 425, 7, 3], [700, 442, 6.5, 2.8], [1010, 600, 6, 2.6], [1020, 632, 6.5, 2.8], [885, 1095, 7, 3], [940, 1030, 6.5, 2.8], [920, 1052, 6, 2.5],
    [348, 1196, 7.2, 2.9], [424, 1192, 6.8, 2.7], [530, 1218, 7, 2.8], [878, 1142, 7.5, 3], [960, 1126, 8.2, 3.3], [1040, 1106, 8.5, 3.4], [1126, 1086, 8, 3.2], [1014, 962, 7.8, 3.1], [1046, 868, 7.5, 3]];
  spots.forEach((s, i) => { const [x, z] = w2(s[0], s[1]); tree(T, M, x, z, s[2], s[3], { seed: i + 1 }); });
  const R = new RNG(2026);
  // both river banks: a dense green belt (7–9 m trees, as surveyed)
  for (let i = 0; i < RIVER.length; i++) { const a = RIVER[i], b = RIVER[(i + 1) % RIVER.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(L / 30);
    for (let j = 0; j < n; j++) { const t = (j + R.range(0.2, 0.8)) / n, px = a[0] + (b[0] - a[0]) * t, py = a[1] + (b[1] - a[1]) * t, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, off = R.range(8, 20);
      const qx = px + nx * off, qy = py + ny * off; if (qx < 8 || qx > 1272 || qy < 8 || qy > 1272) continue; if (qx > 426 && qx < 640 && qy > 800 && qy < 1160) continue;
      const [x, z] = w2(qx, qy); tree(T, M, x, z, R.range(6.5, 9.5), R.range(2.6, 3.8), { seed: 100 + i * 9 + j }); } }
  // perimeter + street trees
  for (let i = 0; i < 26; i++) { const [x, z] = w2(1104 + R.range(-6, 30), 300 + i * 30 + R.range(-8, 8)); tree(T, M, x, z, R.range(7, 10), R.range(2.8, 3.8), { seed: 300 + i }); }
  for (let i = 0; i < 18; i++) { const t = i / 17, [x, z] = w2(470 + t * 800, 1272 - t * 132 + R.range(8, 20)); tree(T, M, x, z, R.range(6.5, 8.5), R.range(2.4, 3.2), { seed: 400 + i }); }
  for (let i = 0; i < 16; i++) { const [x, z] = w2(700 + i * 26 + R.range(-6, 6), 286 + R.range(-18, 6)); tree(T, M, x, z, R.range(7, 10), R.range(3, 4), { seed: 500 + i }); }
  for (let i = 0; i < 40; i++) { const [x, z] = w2(R.range(20, 1260), R.range(10, 250)); if (x > -60 && z > -150) continue; tree(T, M, x, z, R.range(6, 10), R.range(2.6, 4), { seed: 600 + i }); }
  for (let i = 0; i < 30; i++) { const [x, z] = w2(R.range(1120, 1270), R.range(760, 1090)); tree(T, M, x, z, R.range(6, 9), R.range(2.6, 3.6), { seed: 700 + i }); }
  // cherry trees along the south and east windows of 3# (B3_15)
  for (let i = 0; i < 8; i++) { const [x, z] = w2(300 + i * 19, 1172 + (i % 2) * 5); tree(T, M, x, z, 5.2 + (i % 3) * 0.5, 2.5, { leaf: M.cherry, seed: 800 + i }); }
  for (const p of [[448, 1160], [462, 1100], [300, 1094], [318, 1060]]) { const [x, z] = w2(p[0], p[1]); tree(T, M, x, z, 5, 2.2, { leaf: M.cherry, seed: 820 + p[0] }); }
  // shrubs along lawns and plaza islands
  for (let i = 0; i < 70; i++) { const p = LAWN[i % LAWN.length], a = p[i % p.length], b = p[(i + 1) % p.length], t = R.next(), [x, z] = w2(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); shrub(T, M, x, z, R.range(0.8, 1.6), R.range(0.6, 1.0), i); }
  root.add(T.build());

  // ---- site furniture
  const S = new Kit('siteObjects', { e: 99 });
  // flagpoles: 7 on the east island, 5 on the west plaza, 11.5 m
  const flagCols = ['#C8372D', '#ECEEEB', '#2447B8', '#D94E1F', '#ECEEEB', '#C8372D', '#2447B8'];
  const flagM = flagCols.map((h) => { const m = pbr({ color: new THREE.Color(h), roughness: 0.8, side: THREE.DoubleSide }, { bake: { twoSided: true } }); m.userData.noCollide = true; return m; });
  const pole = (px, py, i) => { const [x, z] = w2(px, py); S.cyl(M.silver, x, 0, z, 0.09, 11.5, { seg: 8, rTop: 0.05 }); S.cyl(M.stone, x, 0, z, 0.35, 0.25, { seg: 10 }); S.quad(flagM[i % 7], [x, 9.3, z], [x + 1.6, 9.25, z + 0.5], [x + 1.6, 11.25, z + 0.5], [x, 11.3, z], { e: 0.6 }); };
  for (let i = 0; i < 7; i++) pole(734 + i * 14, 1198 - i * 3, i);
  for (let i = 0; i < 5; i++) pole(498 + i * 14, 1218 - i * 6, i + 2);
  // engraved boulder on the entrance island (41_40.jpg)
  { const [x, z] = w2(800, 1196); const g = new THREE.SphereGeometry(1.5, 9, 6); g.scale(1.8, 0.7, 0.8); g.translate(x, 0.8, z); S.geo(pbr({ color: new THREE.Color('#B89A62'), roughness: 0.9 }), g); }
  // basketball hoops
  { const [cx, cz] = w2(1155, 717); for (const dz of [-13.2, 13.2]) { S.cbox(M.silver, cx, 0, cz + dz, 0.2, 3.5, 0.2); S.box(M.silver, cx - 0.06, 3.3, cz + dz - (dz > 0 ? 1.2 : 0), cx + 0.06, 3.45, cz + dz + (dz > 0 ? 0 : 1.2)); S.box(M.white, cx - 0.9, 2.9, cz + dz + (dz > 0 ? -1.25 : 1.2), cx + 0.9, 3.95, cz + dz + (dz > 0 ? -1.2 : 1.25)); } }
  // orange footbridge over the river (SW), 26 x 3.6 m
  { const [cx, cz] = w2(222, 1210), a = (28 * Math.PI) / 180;
    S.at({ p: [cx, 0, cz], ry: -a }, () => { S.box(M.stone, -13, 0.9, -1.8, 13, 1.3, 1.8); for (const s of [-1.75, 1.75]) { S.box(M.orange, -13, 1.2, s - 0.12, 13, 1.42, s + 0.12); S.box(M.orange, -13, 2.25, s - 0.1, 13, 2.45, s + 0.1); for (let i = -12; i <= 12; i += 2) { S.beam(M.orange, [i, 1.4, s], [i + 2, 2.3, s], 0.08); S.beam(M.orange, [i, 1.4, s], [i, 2.3, s], 0.08); } } S.box(M.stone, -17, 0, -1.8, -13, 0.9, 1.8); S.box(M.stone, 13, 0, -1.8, 17, 0.9, 1.8); }); }
  // parked cars
  const cols = ['#ECEEEB', '#1c1e21', '#8a9097', '#b9bdc2', '#2a3f66', '#7a2a25'].map((h) => pbr({ color: new THREE.Color(h), roughness: 0.3, metalness: 0.5 }));
  const RC = new RNG(11);

  for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) { if (RC.chance(0.5)) continue; const [x, z] = w2(186 + r * 28 - i * 1.6, 855 + i * 23); car(S, M, x, z, Math.PI / 2 + 0.08, cols[RC.int(0, 5)]); }
  // black bollard lights along the boulevard (22_21.jpg)
  for (let i = 0; i < 14; i++) for (const sx of [766, 804]) { const [x, z] = w2(sx + (sx > 780 ? 0.04 : -0.04) * 0, 380 + i * 31); S.cbox(M.frameDark, x, 0, z, 0.14, 1.0, 0.14); S.cbox(M.warmExt, x, 0.72, z, 0.15, 0.2, 0.15); }
  root.add(S.build());

  // ---- the left-over gantry crane: 26 m span, 42 deg across the waterfront plaza, girder 10.2 .. 12.1 m
  const C = new Kit('crane', { e: 99 });
  { const [cx, cz] = w2(352, 1026), a = (42 * Math.PI) / 180, m = M.orange;
    C.at({ p: [cx, 0, cz], ry: -a }, () => {
      for (const z of [-0.6, 0.6]) { C.box(m, -15, 11.9, z - 0.09, 15, 12.1, z + 0.09); C.box(m, -15, 10.2, z - 0.09, 15, 10.4, z + 0.09);
        for (let i = -15; i < 15; i += 1.9) { C.beam(m, [i, 10.3, z], [i + 0.95, 12, z], 0.09); C.beam(m, [i + 0.95, 12, z], [i + 1.9, 10.3, z], 0.09); } }
      for (let i = -15; i <= 15; i += 1.9) { C.beam(m, [i, 12, -0.6], [i, 12, 0.6], 0.07); C.beam(m, [i, 10.3, -0.6], [i, 10.3, 0.6], 0.07); }
      for (const lx of [-9.5, 9.5]) {                           // A-frame legs (latticed)
        for (const sz of [-1, 1]) { C.beam(m, [lx - 0.5, 0.4, sz * 2.6], [lx - 0.2, 10.3, sz * 0.55], 0.2); C.beam(m, [lx + 0.5, 0.4, sz * 2.6], [lx + 0.2, 10.3, sz * 0.55], 0.2);
          for (let j = 0; j < 8; j++) { const y0 = 0.6 + j * 1.2, y1 = y0 + 1.2, f = (y) => sz * (2.6 - (2.05 * (y - 0.4)) / 9.9), g = (y, s) => lx + s * (0.5 - (0.3 * (y - 0.4)) / 9.9); C.beam(m, [g(y0, j % 2 ? 1 : -1), y0, f(y0)], [g(y1, j % 2 ? -1 : 1), y1, f(y1)], 0.07); } }
        C.box(m, lx - 0.55, 5.2, -1.75, lx + 0.55, 5.5, 1.75); C.box(m, lx - 0.6, 0, -3.1, lx + 0.6, 0.45, 3.1);
        for (const sz of [-2.9, 2.9]) C.cbox(M.frameDark, lx, 0, sz, 1.3, 0.3, 0.35);
      }
      C.box(m, -1.1, 9.2, -0.8, 1.1, 10.2, 0.8); C.box(M.frameDark, -0.5, 8.2, -0.3, 0.5, 9.2, 0.3);            // trolley + hoist
      C.box(M.frameDark, -14, 0.0, -3.0, 14, 0.06, -2.8); C.box(M.frameDark, -14, 0.0, 2.8, 14, 0.06, 3.0);       // rails
    }); }
  root.add(C.build());

  // ---- the white tents of the camp on the STORMBASE lawn (B6_01)
  const TN = new Kit('tents', { e: 1.2, collide: false });
  for (const [px, py, r, h] of [[414.8, 984.2, 5.5, 4.6], [408.6, 959.2, 4.6, 4.0]]) {      // v12: right outside the 1F hall's lawn window, 6-8 m off the facade (2023 02:01, 04:18)
    // v12: a star tent: one tall centre pole, corners alternately staked low and lifted on 2.2 m poles, each panel's free edge sagging in a curve
    const [x, z] = w2(px, py), n = 6, pts = [], K2 = 8;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.3; pts.push([x + Math.cos(a) * r, i % 2 ? 2.2 : 0.35, z + Math.sin(a) * r]); }
    for (let i = 0; i < n; i++) { const A = pts[i], B = pts[(i + 1) % n], E = [];
      for (let k = 0; k <= K2; k++) { const t = k / K2, sag = Math.sin(t * Math.PI) * 0.32; E.push([A[0] + (B[0] - A[0]) * t + (x - A[0] - (B[0] - A[0]) * t) * sag, A[1] + (B[1] - A[1]) * t + 0.25 * Math.sin(t * Math.PI), A[2] + (B[2] - A[2]) * t + (z - A[2] - (B[2] - A[2]) * t) * sag]); }
      for (let k = 0; k < K2; k++) { TN.tri(M.tent, E[k], E[k + 1], [x, h, z]); TN.tri(M.tent, E[k + 1], E[k], [x, h, z]); }
      if (i % 2) TN.rod(M.silver, [A[0], 0, A[2]], A, 0.03, 6); else TN.rod(M.silver, [A[0] + (A[0] - x) * 0.25, 0, A[2] + (A[2] - z) * 0.25], A, 0.006, 3); }
    TN.rod(M.silver, [x, 0, z], [x, h, z], 0.05, 6);
    for (let t = 0; t < 3; t++) { const a = t * 2.1 + 0.4, tx = x + Math.cos(a) * r * 0.38, tz = z + Math.sin(a) * r * 0.38;      // folding timber tables with chairs under the canopy (2023 02:01)
      TN.box(M.oak, tx - 0.6, 0.71, tz - 0.4, tx + 0.6, 0.75, tz + 0.4); for (const [dx, dz] of [[-0.55, -0.35], [0.55, -0.35], [-0.55, 0.35], [0.55, 0.35]]) TN.box(M.oak, tx + dx - 0.02, 0, tz + dz - 0.02, tx + dx + 0.02, 0.71, tz + dz + 0.02);
      for (const s2 of [-1, 1]) { const cz = tz + s2 * 0.65; TN.box(M.oak, tx - 0.22, 0.44, cz - 0.2, tx + 0.22, 0.47, cz + 0.2); TN.box(M.oak, tx - 0.22, 0.47, cz + s2 * 0.18 - 0.02, tx + 0.22, 0.85, cz + s2 * 0.18 + 0.02); for (const dx of [-0.2, 0.2]) TN.box(M.oak, tx + dx - 0.015, 0, cz - 0.015, tx + dx + 0.015, 0.44, cz + 0.015); } }
  }
  root.add(TN.build());
  return { root, canvas };
}
