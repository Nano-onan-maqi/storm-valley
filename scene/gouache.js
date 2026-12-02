import { unpack } from '../src/pack.js';
// 飓风之地 · 水粉速写 — a playable gouache study of the STORM LANDING campus.
// The set is the same 1:1 model as the walkable scene (world/*.js, light baked per vertex in bake/campus.bin); here it is
// simplified to matte colour, populated, and re-painted every frame by paint/painter.js.
//   ?wp=<n>&hud=0&shot=1     start at waypoint n / no interface / keep the drawing buffer (tools)
//   ?paint=0                 show the graded frame without brush strokes (for comparison)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MeshBVH } from 'three-mesh-bvh';
import { GI, applyBake, placeholderGi } from './eng/gi.js';
import { mats, EMITTERS } from './world/mats.js';
import { buildSite } from './world/site.js';
import { buildShells } from './world/shells.js';
import { buildB5, plan as plan5 } from './world/b5.js';
import { buildB6, plan as plan6 } from './world/b6.js';
import { buildB3, plan as plan3 } from './world/b3.js';
import { ROOMS } from './world/rooms.js';
import { w2 } from './world/parts.js';
import { Painter } from './paint/painter.js';
import { staticFigure, rigFigure, Walker } from './paint/people.js';
import { buildGrass, swayMaterial, swayDepth, WIND } from './paint/flora.js';

const Q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s);
const setLoad = (t, p) => { $('#loadText').textContent = t; $('#loadBar').style.width = p + '%'; return new Promise((r) => setTimeout(r, 30)); };
window.addEventListener('error', (e) => { window.__error = e.message; $('#loadText').textContent = '出错：' + e.message; });
const TEST = Q.get('hud') === '0' || Q.has('shot');

// ---------------------------------------------------------------------------------------------------- renderer
const canvas = $('#view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('shot') });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.14, 1500);
scene.fog = new THREE.FogExp2(0xcfc3b4, 0.0017);
const painter = new Painter(renderer); painter.paintOn = Q.get('paint') !== '0';
function resize() {
  const cw = +Q.get('w') || window.innerWidth, ch = +Q.get('h') || window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, +(Q.get('dpr') || 2), Math.sqrt(2.4e6 / (cw * ch)));      // a painting does not need more than ~2.4 megapixels
  const w = Math.max(2, Math.floor(cw * dpr)), h = Math.max(2, Math.floor(ch * dpr));
  renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); painter.resize(w, h);
}
window.addEventListener('resize', resize); resize();

// ---------------------------------------------------------------------------------------------------- light
const SUN_TO = new THREE.Vector3(0.334, 0.454, 0.826).normalize();   // the sun the light was baked with: low, from the south-south-east
const SUN_E = [3.5, 2.8, 2.0];
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 1.4;
scene.add(sun, sun.target);
const TOD = {
  dawn: { sun: [1, 1, 1], k0: [1, 1, 1], g1: 0.75, g2: 0.3, fog: [0.90, 0.76, 0.62], dens: 0.0011, lo: 0.42, hi: 4.0, skyA: [0.16, 0.36, 0.74], skyB: [1.0, 0.72, 0.48], glow: 1, warm: [1.07, 1.0, 0.88], cool: [0.83, 0.92, 1.16], mood: 1.0, ambO: [0.30, 0.34, 0.46], ambI: [0.34, 0.33, 0.31] },
  day: { sun: [1.15, 1.3, 1.75], k0: [1.25, 1.45, 1.9], g1: 0.6, g2: 0.0, fog: [0.74, 0.82, 0.90], dens: 0.0008, lo: 0.34, hi: 3.6, skyA: [0.20, 0.44, 0.84], skyB: [0.78, 0.88, 0.96], glow: 0.5, warm: [1.04, 1.0, 0.93], cool: [0.86, 0.94, 1.12], mood: 0.8, ambO: [0.42, 0.52, 0.72], ambI: [0.36, 0.37, 0.38] },
  dusk: { sun: [0, 0, 0], k0: [0.045, 0.07, 0.15], g1: 1.0, g2: 2.0, fog: [0.11, 0.12, 0.22], dens: 0.0012, lo: 0.9, hi: 6.0, skyA: [0.02, 0.04, 0.14], skyB: [0.30, 0.22, 0.34], glow: 0, warm: [1.09, 0.99, 0.84], cool: [0.76, 0.86, 1.22], mood: 1.7, ambO: [0.016, 0.024, 0.05], ambI: [0.36, 0.33, 0.28] },
};
let tod = Q.get('tod') || 'dawn'; const LG = [1, 1, 1];

// ---------------------------------------------------------------------------------------------------- sky: big soft cloud shapes for the brush to break up
const skyU = { uF: { value: new THREE.Color() }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uSun: { value: SUN_TO.clone() }, uGlow: { value: 1 }, uT: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position, 0.0); gl_Position = (projectionMatrix * vec4(p.xyz, 1.0)).xyww; }',
  fragmentShader: `uniform vec3 uA, uB, uSun, uF; uniform float uGlow, uT; varying vec3 vD;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a*n(p); p = p*2.07 + 7.1; a *= 0.5; } return s; }
    void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.0); vec3 c = mix(uB, uA, pow(y, 0.5));
      float m = max(dot(d, uSun), 0.0); c += uGlow * (vec3(1.0, 0.58, 0.30) * pow(m, 5.0) * 0.6 + vec3(1.0, 0.8, 0.5) * pow(m, 60.0) * 1.5 + vec3(3.5, 2.9, 2.0) * smoothstep(0.9993, 0.9998, m));
      vec2 q = d.xz / (d.y + 0.22) * 0.85 + uT * 0.003; float cl = smoothstep(0.50, 0.72, fbm(q)) * smoothstep(0.02, 0.22, d.y), sh = smoothstep(0.45, 0.8, fbm(q + uSun.xz * 0.12));
      vec3 lit = mix(uB * 1.25, vec3(1.0, 0.9, 0.78) * (0.55 + uGlow), 0.55) * (0.6 + 0.7 * pow(m, 2.0) * uGlow), shade = mix(uA, uB, 0.35) * 0.9; c = mix(c, mix(lit, shade, sh * 0.7), cl * 0.8);
      c = mix(uF, c, smoothstep(-0.01, 0.09, d.y));
      gl_FragColor = vec4(c, 1.0); }` }));
sky.frustumCulled = false; sky.renderOrder = -10; sky.userData.gi = false; sky.userData.collide = false; scene.add(sky);

// ---------------------------------------------------------------------------------------------------- world (the same builders as the walkable scene)
await setLoad('调色：搭园区…', 12);
const M = mats(), world = new THREE.Group(); world.name = 'world'; scene.add(world);
const site = await buildSite(M); world.add(site.root);
await setLoad('外围建筑与橙色构筑物…', 26);
const shells = buildShells(M); world.add(shells);
await setLoad('5# STORMCREW…', 38); const B5 = buildB5(M); world.add(B5);
await setLoad('6# STORMBASE…', 50); const B6 = buildB6(M); world.add(B6);
await setLoad('3# 休闲娱乐楼…', 60); const B3 = buildB3(M); world.add(B3);
scene.updateMatrixWorld(true);

// ---- baked light (must be applied before anything is added that is not in the bake)
await setLoad('上光：载入全局光照…', 68);
{ let ok = false;
  try { const r = await fetch('bake/campus.bin', { cache: 'no-cache' }); if (r.ok) { const res = applyBake(world, await unpack(await r.arrayBuffer())); ok = res.ok && res.applied > 0; if (res.stale) console.warn(`[gi] ${res.stale} meshes changed since the bake`); } } catch (e) { console.warn(e); }
  if (!ok) { placeholderGi(world); GI.uniforms.giFallback.value.setRGB(0.16, 0.18, 0.22); console.warn('[gi] no bake: flat ambient'); } }

// ---- gouache is matte and opaque: no gloss, no relief maps, no mirror reflections; glass becomes a pale veil of sky
const glassP = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); glassP.userData.bake = { ignore: true };
const LEAVES = new Set(['leaf', 'leaf2', 'leaf3', 'cherry', 'olive', 'hedge'].map((k) => M[k]));
M.curtain.color.set('#5F8CA8'); M.roofL.color.set('#8C97A3'); M.leaf.color.set('#4F7A38'); M.leaf2.color.set('#6E9442'); M.leaf3.color.set('#3A6238'); M.hedge.color.set('#36583A');
for (const m of LEAVES) swayMaterial(m);
{ const seen = new Set(), dep = swayDepth();
  world.traverse((o) => { if (!o.isMesh) return; const m = o.material;
    if (m === M.glass || m === M.glassGreen) { o.material = glassP; return; }
    if (LEAVES.has(m)) o.customDepthMaterial = dep;
    if (!m || seen.has(m) || !m.isMeshStandardMaterial) return; seen.add(m);
    m.roughness = Math.max(m.roughness, 0.9); m.metalness = 0; m.normalMap = null; m.roughnessMap = null; m.envMapIntensity = 0; m.needsUpdate = true; }); }

// ---------------------------------------------------------------------------------------------------- collision
await setLoad('量尺寸：生成碰撞体…', 76);
let bvh = null;
{ const pos = [], idx = []; let base = 0; const v = new THREE.Vector3();
  world.traverse((o) => { if (!o.isMesh || o.userData.collide !== true) return; const p = o.geometry.attributes.position, ix = o.geometry.index;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); }
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(base + ix.getX(i)); else for (let i = 0; i < p.count; i++) idx.push(base + i); base += p.count; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); bvh = new MeshBVH(g); console.log(`[set] collider ${(idx.length / 3000).toFixed(0)}k triangles`); }

// ---------------------------------------------------------------------------------------------------- people, grass
await setLoad('添人物、种草…', 84);
const P6 = (u, v, y = 0) => plan6(B6, u, v, y), L6 = (u, v, y = 0) => new THREE.Vector3(v - 10.3, y, 25.5 - u);      // B6 plan (u north, v east) -> world / -> B6 local
const FACE = { N: Math.PI, S: 0, E: Math.PI / 2, W: -Math.PI / 2 }, F2 = 4.2, F3 = 7.07, YP = 0.504;   // v11: the plinth is 3 risers of 14.8 cm now
const figs = [], walkers = [], ambO = new THREE.Color(), ambI = new THREE.Color();
const LINES = {
  desk: ['这条时间线今天一定剪完。', '导出还要二十分钟，先去接杯咖啡。', '你看这个镜头的调色，是不是暖了一点？', '中庭的滑梯？下楼最快的路。'],
  cafe: ['拿铁还是美式？', '咖啡吧在二层楼梯口北边，认橡木格栅岛台就行。', '零食店就在东南角，饮料柜嵌在橡木墙里。'],
  lobby: ['木台阶上去就是二层。', '「無限進步」在楼梯平台的西墙上，抬头看。', 'STORM BASE 字墙右边那扇门通向 LED 展厅。'],
  look: ['每次路过都想再拍一张。', '这面墙的灯光真的很好出片。', '听说三层北头有一面摆满相机的圆龛墙。'],
  out: ['今天光线不错，适合在草坪上拍。', '天幕底下凉快。', '那台橙色龙门吊是园区原来就有的。', '水景廊两边的橙色格栅，傍晚最好看。'],
  walk: ['借过一下～', '电梯在北边，玻璃井的那部。', '三层围着中庭一圈都是夹层。'],
};
function person(seed, u, v, y, pose, face, lines = 'desk', indoor = true) {
  const m = staticFigure(seed, pose, indoor ? ambI : ambO); m.position.copy(L6(u, v, y)); m.rotation.y = typeof face === 'number' ? face : FACE[face]; B6.add(m);
  figs.push({ node: m, mat: m.material, indoor, lines: LINES[lines], li: seed % LINES[lines].length, eye: m.userData.eye }); return m;
}
function walker(seed, pts, lines = 'walk', indoor = true, opt = {}) {
  const f = rigFigure(seed, indoor ? ambI : ambO); B6.add(f); const w = new Walker(f, pts.map((p) => { const q = L6(p[0], p[1], p[2]); return [q.x, q.y, q.z, p[3]]; }), opt); walkers.push(w);
  figs.push({ node: f, mat: f.userData.mat, indoor, lines: LINES[lines], li: seed % LINES[lines].length, eye: f.userData.eye, walker: w }); return w;
}
// 2F bench desks (chairs stand 1.08 m either side of each bench spine) and the mezzanine desks above
{ let s = 3; const seat = (u, v, y, side) => person(s++, u + side * 1.08, v, y, 'sit', side < 0 ? 'N' : 'S');
  for (const [u, v, sd] of [[18.6, 4.5, -1], [18.6, 7.6, 1], [22.0, 6.05, -1], [22.0, 4.5, 1], [25.2, 7.6, -1], [28.3, 4.5, 1], [28.3, 6.05, -1], [31.4, 7.6, 1], [34.6, 4.5, -1], [34.6, 6.05, 1], [14.6, 17.3, 1], [18.0, 18.85, -1], [21.4, 17.3, 1], [33.2, 18.85, -1]]) seat(u, v, F2, sd);
  for (const [u, v, sd] of [[19.5, 5.75, -1], [23.0, 4.2, 1], [26.5, 7.3, -1], [30.0, 5.75, 1], [33.5, 4.2, -1], [36.8, 7.3, -1]]) seat(u, v, F3, sd); }
person(41, 9.35, 13.0, F2, 'hold', 'N', 'cafe'); person(42, 11.95, 12.7, F2, 'talk', 'S', 'cafe'); person(43, 11.9, 14.3, F2, 'stand', 'S', 'cafe');          // coffee bar: barista and two waiting
person(44, 1.7, 17.0, F2, 'talk', 'S', 'cafe'); person(45, 5.8, 18.6, F2, 'hold', 'E', 'cafe');                                                               // snack shop
person(46, 26.25, 10.2, F2 + 0.02, 'lounge', 'N', 'desk'); person(47, 26.55, 12.6, F2 + 0.02, 'lounge', 'N', 'desk');      // v12: on the cloud sofas facing the earth TV                                           // sofas on the timber floor
person(48, 3.45, 4.4, YP + 0.02, 'lounge', 'S', 'lobby');      // v12: on the 2024 lounge sofa                                                                                                     // lounge on the plinth, 1F
person(49, 11.2, 16.2, 0.06, 'talk', 'E', 'lobby'); person(50, 11.3, 17.35, 0.06, 'stand', 'W', 'lobby');                                                        // two talking in the lobby
person(51, 10.7, 7.4, 0.06, 'hold', 'N', 'look'); person(52, 18.6, 10.4, 0.06, 'stand', 'E', 'look');                                                          // photographing the STORM BASE wall; watching the LED wall
person(53, 21.0, 10.6, F3, 'stand', 'E', 'look'); person(54, 21.05, 11.5, F3, 'talk', 'W', 'look');      // v12: on the slab band between the two openings                                                             // leaning over the void on 3F
person(55, 44.2, 12.2, F3, 'hold', 'N', 'look');                                                                                                               // at the camera wall
person(56, 14.0, -9.0, 0, 'hold', 'E', 'out', false); person(57, 39.2, -12.0, 0, 'talk', 'N', 'out', false); person(58, 40.3, -12.6, 0, 'stand', 'S', 'out', false); person(59, 7.4, 23.0, 0.19, 'stand', 'N', 'out', false);
walker(71, [[16.8, 11.0, F2 + 0.02], [24.0, 11.0, F2 + 0.02, 0], [24.0, 12.4, F2 + 0.02], [18.4, 12.4, F2 + 0.02, 0]], 'walk', true, { offset: 0.2 });
walker(72, [[16.9, 7.05, F2 + 0.02], [36.4, 7.05, F2 + 0.02, 0], [36.4, 7.6, F2 + 0.02], [16.9, 7.6, F2 + 0.02, 0]], 'walk', true, { offset: 0.55, speed: 1.05 });
walker(73, [[5.0, 18.8, 0.06], [10.2, 12.4, 0.06, 0], [9.6, 4.4, 0.06]], 'lobby', true, { loop: false, offset: 0.1, pause: 3 });
walker(74, [[13.6, 19.0, 0.08], [49.4, 19.0, 0.08]], 'out', false, { loop: false, offset: 0.4, speed: 1.25, pause: 2.5 });
walker(75, [[5, -6, 0], [45, -5, 0, 0], [46.5, -21, 0], [8, -22.3, 0, 0]], 'out', false, { offset: 0.7, speed: 1.2, pause: 4 });
walker(76, [[20.85, 2.0, F3], [20.85, 18.0, F3]], 'walk', true, { loop: false, offset: 0.3, speed: 1.0, pause: 3.5 });

{ const inv = [B6, B5, B3].map((b) => ({ m: b.matrixWorld.clone().invert(), hx: b === B6 ? 12.4 : b === B5 ? 13 : 21, hz: b === B6 ? 27.5 : b === B5 ? 33 : 10 })), v = new THREE.Vector3(), tents = [[384, 866, 5.9], [372, 932, 5.0]].map((t) => [...w2(t[0], t[1]), t[2]]);
  const grass = buildGrass(ambO, { density: +(Q.get('grass') || 5.5), blocked: (x, z) => { for (const b of inv) { v.set(x, 0, z).applyMatrix4(b.m); if (Math.abs(v.x) < b.hx && Math.abs(v.z) < b.hz) return true; } for (const t of tents) if (Math.hypot(x - t[0], z - t[1]) < t[2]) return true; return false; } });
  scene.add(grass); figs.push({ mat: grass.userData.mat, indoor: false, grass: true }); console.log(`[set] ${grass.count} tufts of grass, ${figs.length - 1} people`); }

// the player's own body (third person)
const avatar = rigFigure(7, ambO); avatar.visible = false; scene.add(avatar); figs.push({ mat: avatar.userData.mat, indoor: false, self: true });

function applyTod(name) {
  tod = name; const T = TOD[name];
  GI.k[0].setRGB(...T.k0); GI.k[1].setRGB(T.g1, T.g1, T.g1); GI.k[2].setRGB(T.g2, T.g2, T.g2); LG[0] = (T.k0[0] + T.k0[1] + T.k0[2]) / 3; LG[1] = T.g1; LG[2] = T.g2;
  if (M.signPaint) M.signPaint.userData.amb.value.setRGB(0.3 * T.k0[0], 0.33 * T.k0[1], 0.38 * T.k0[2]);   // v10 roof-sign letters: white paint under this sky
  const s = [SUN_E[0] * T.sun[0], SUN_E[1] * T.sun[1], SUN_E[2] * T.sun[2]], mx = Math.max(...s, 1e-6); sun.color.setRGB(s[0] / mx, s[1] / mx, s[2] / mx); sun.intensity = mx > 1e-5 ? mx : 0; sun.visible = mx > 1e-5;
  for (const e of EMITTERS) { const f = e.floor ?? 0.1, k = f + (1 - f) * Math.min(1.4, LG[e.layer]); e.mat.color.copy(e.base).multiplyScalar(k); }
  scene.fog.color.setRGB(...T.fog); scene.fog.density = T.dens; skyU.uA.value.setRGB(...T.skyA); skyU.uB.value.setRGB(...T.skyB); skyU.uGlow.value = T.glow; skyU.uF.value.setRGB(...T.fog);
  glassP.color.setRGB(...T.skyB).lerp(new THREE.Color(...T.skyA), 0.35).multiplyScalar(name === 'dusk' ? 1.6 : 0.95);
  ambO.setRGB(...T.ambO); ambI.setRGB(...T.ambI).multiplyScalar(T.g1 + 0.25 * LG[0]); for (const f of figs) f.mat.userData.amb.value.copy(f.indoor ? ambI : ambO);
  const u = painter.mGrade.uniforms; u.warm.value.set(...T.warm); u.cool.value.set(...T.cool); u.mood.value = T.mood;
  document.querySelectorAll('#tod button').forEach((b) => b.classList.toggle('on', b.dataset.t === name)); snap = 6;
}

// ---------------------------------------------------------------------------------------------------- film reels to find
const REELS = [
  { n: '入口门头', f: '室外', at: [3.57, 22.3, 1.3], t: '白色星形穿孔板的入口盒子，门头是发光的「影视飓风」。' },
  { n: '门厅木台阶', f: '1F', at: [4.6, 16.7, 1.35], t: '进门正对三级宽木台和木楼梯（第一跑贴着南墙往西上），右手边是黑框玻璃电梯。' },
  { n: 'STORM BASE 字墙', f: '1F', at: [11.0, 8.2, 1.4], t: '发光顶棚下的灰蓝色字墙，字的右边是去 LED 展厅的门。' },
  { n: 'LED 展厅', f: '1F', at: [19.0, 6.4, 1.4], t: '深灰地面、条形发光顶，东墙是一整面黑色 LED 大屏。' },
  { n: '东侧影棚', f: '1F', at: [19.0, 14.6, 1.4], t: '2024 年这里停满了同事们的自行车。' },
  { n: '楼梯平台「無限進步」', f: '1F–2F', at: [2.3, 9.9, 3.63], t: '平台上放着飞镖机和抓娃娃机，西墙高处是「無限進步」。' },
  { n: '零食店', f: '2F', at: [4.2, 18.3, 5.5], t: '橡木墙里嵌着饮料柜，东窗外就是橙色格栅。' },
  { n: '咖啡吧', f: '2F', at: [12.0, 12.9, 5.5], t: '橡木格栅岛台、白台面，头顶三盏灰色褶皱吊灯。' },
  { n: '中庭 · 滑梯落点', f: '2F', at: [17.0, 11.3, 5.5], t: '带木地板的“中庭”其实在二层，两条滑梯从三层落到这里，中间还摆了一张白色台球桌。' },
  { n: '大会议室 2F-R1', f: '2F', at: [9.7, 7.9, 5.5], t: '门牌写着 2F-R1（大会议室），二十个座位。' },
  { n: '西侧工位', f: '2F', at: [26.7, 2.2, 5.5], t: '草坪一侧的六排工位，窗外是西草坪和天幕。' },
  { n: '三层滑梯口', f: '3F', at: [21.1, 10.4, 8.4], t: '一条封闭的管滑梯、一条敞口滑道，两条不锈钢滑梯从这里通向二层。' },
  { n: '玻璃会议室', f: '3F', at: [7.3, 13.2, 8.8], t: '坡屋面下的玻璃会议室。' },
  { n: '相机圆龛墙', f: '3F', at: [44.4, 13.6, 8.8], t: '白色模块上一格一格发光的圆龛，里面摆着相机。' },
  { n: '西草坪 · 天幕', f: '室外', at: [38.6, -12.4, 1.4], t: 'STORMBASE 西草坪上的白色天幕。' },
  { n: '龙门吊', f: '室外', at: [-0.8, -21.9, 1.6], t: '园区留下来的橙色龙门吊，跨度二十六米。' },
];
const reelMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), reelDark = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), reelGeo = (() => {
  const parts = [], disc = (z) => { const g = new THREE.CylinderGeometry(0.21, 0.21, 0.022, 20); g.rotateX(Math.PI / 2); g.translate(0, 0, z); return g; };
  return { rim: [disc(0.04), disc(-0.04)], hub: (() => { const g = new THREE.CylinderGeometry(0.075, 0.075, 0.1, 12); g.rotateX(Math.PI / 2); const hs = [g]; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, h = new THREE.CylinderGeometry(0.045, 0.045, 0.108, 10); h.rotateX(Math.PI / 2); h.translate(Math.cos(a) * 0.135, Math.sin(a) * 0.135, 0); hs.push(h); } return hs; })(), parts };
})();
REELS.forEach((r, i) => { const g = new THREE.Group(); for (const q of reelGeo.rim) g.add(new THREE.Mesh(q, reelMat)); for (const q of reelGeo.hub) g.add(new THREE.Mesh(q, reelDark)); g.traverse((o) => { o.userData.collide = false; o.userData.gi = false; });
  r.pos = P6(...r.at); g.position.copy(r.pos); scene.add(g); r.node = g; r.found = false; r.k = 1; r.i = i; });
let found = 0, t0 = performance.now(); const extra = { slide: false, lift: false, photo: false };
const SAVE = 'ysjf-gouache-v1';
function save() { try { localStorage.setItem(SAVE, JSON.stringify({ f: REELS.map((r) => (r.found ? 1 : 0)), x: extra })); } catch { /* private window: play without saving */ } }
function load() { try { const s = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (!s || !s.f || s.f.length !== REELS.length) return; s.f.forEach((v, i) => { if (v) { REELS[i].found = true; REELS[i].node.visible = false; found++; } }); Object.assign(extra, s.x || {}); } catch { /* nothing saved */ } }
let toastT = 0;
function toast(tag, title, text, secs = 4.2) { const el = $('#toast'); el.innerHTML = `<i>${tag}</i><b class="serif">${title}</b><span>${text}</span>`; el.classList.add('show'); toastT = secs; }
function questUI() {
  $('#qcount').innerHTML = `${found}<small> / ${REELS.length}</small>`; $('#qbar u').style.width = (100 * found) / REELS.length + '%';
  document.querySelectorAll('#qlist li').forEach((li, i) => li.classList.toggle('done', REELS[i].found));
  $('#xSlide').classList.toggle('done', extra.slide); $('#xLift').classList.toggle('done', extra.lift); $('#xPhoto').classList.toggle('done', extra.photo);
}
function collect(r) {
  r.found = true; found++; r.k = 0.999; save(); questUI(); toast(`胶片盘 ${found} / ${REELS.length}`, r.n, r.t);
  if (found === REELS.length) setTimeout(() => { const s = Math.round((performance.now() - t0) / 1000); $('#doneText').innerHTML = `${REELS.length} 个胶片盘都收齐了，这一趟用了 ${Math.floor(s / 60)} 分 ${s % 60} 秒。<br>换个光线、换支画笔，再逛一圈？按 P 可以把眼前的画存下来。`; $('#done').style.display = 'flex'; if (document.pointerLockElement) document.exitPointerLock(); }, 1800);
}

// ---------------------------------------------------------------------------------------------------- waypoints (tools + the opening view)
const WPS = [
  { n: '鸟瞰', p: P6(-30, -46, 58), at: P6(26, 10, 0), mode: 'fly' }, { n: '西草坪', p: P6(-5, -27, 1.7), at: P6(14, 0, 6.4) }, { n: '东南入口', p: P6(-5.0, 26.0, 1.7), at: P6(3.6, 21.0, 2.6) },
  { n: '门厅', p: P6(4.4, 19.3, 1.7), at: P6(2.6, 9.0, 2.2) }, { n: '字墙', p: P6(8.4, 15.6, 1.78), at: P6(12.75, 6.0, 2.4) }, { n: '回看楼梯', p: P6(11.4, 13.4, 1.4), at: P6(3.0, 3.5, 2.3) },
  { n: '休息区', p: P6(11.0, 9.6, 1.78), at: P6(4.5, 3.0, 1.6) }, { n: 'LED 展厅', p: P6(14.0, 3.2, 1.78), at: P6(20.5, 13, 1.9) }, { n: '东侧影棚', p: P6(13.6, 14.2, 1.78), at: P6(23, 17.8, 1.3) },
  { n: '楼梯平台', p: P6(3.4, 9.7, 4.31), at: P6(1.6, 7.6, 4.45) }, { n: '零食店', p: P6(6.6, 15.0, 5.92), at: P6(1.0, 19.6, 5.3) }, { n: '咖啡吧', p: P6(13.4, 13.5, 5.92), at: P6(8.3, 13.5, 5.5) },
  { n: '中庭向北', p: P6(13.87, 9.15, 5.69), at: P6(25.54, 13.88, 5.19) }, { n: '两条滑梯', p: P6(11.37, 8.6, 5.76), at: P6(23.77, 10.81, 5.56) }, { n: 'LED 大屏', p: P6(16.9, 9.2, 5.45), at: P6(16.9, 14.0, 5.6) },
  { n: '西侧工位', p: P6(16.8, 1.6, 5.92), at: P6(34, 7.4, 5.2) }, { n: '大会议室', p: P6(9.9, 8.1, 5.92), at: P6(5.0, 2.0, 5.3) }, { n: '3F 俯瞰', p: P6(12.3, 10.3, 8.69), at: P6(26, 10.6, 6.0) },
  { n: '玻璃会议室', p: P6(21.6, 12.6, 8.79), at: P6(15.0, 16.2, 8.17) }, { n: '圆龛墙', p: P6(43.9, 15.8, 8.79), at: P6(45.6, 12.8, 8.27) },
  { n: '草坪低机位', p: P6(30, -30, 1.2), at: P6(24, 0, 5.5) }, { n: '水景廊', p: P6(-2, 24.2, 1.7), at: P6(40, 24.0, 4.0) },
];

// ---------------------------------------------------------------------------------------------------- player
const player = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0, ground: false, mode: 'walk', h: 1.72, r: 0.3, third: false, face: 0, ph: 0, k: 0 };
const lockPointer = () => { try { const p = canvas.requestPointerLock?.(); if (p && p.catch) p.catch(() => {}); } catch { /* no pointer lock here: dragging the picture looks around instead */ } };
const keys = new Set(); let locked = false, dragging = false, started = TEST, ride = null;
const orbit = new OrbitControls(camera, canvas); orbit.enabled = false; orbit.maxPolarAngle = 1.5; orbit.minDistance = 12; orbit.maxDistance = 520; orbit.enableDamping = true;
function setMode(m) { if (ride) return; player.mode = m; orbit.enabled = m === 'orbit'; const f = new THREE.Vector3(); camera.getWorldDirection(f);
  if (m === 'orbit') { if (document.pointerLockElement) document.exitPointerLock(); orbit.target.copy(camera.position).addScaledVector(f, 60).setY(2); if (camera.position.y < 30) camera.position.y = 70; }
  else if (lastMode === 'orbit') { player.yaw = Math.atan2(-f.x, -f.z); player.pitch = Math.asin(THREE.MathUtils.clamp(f.y, -1, 1)); player.pos.copy(camera.position).y -= player.h; player.vel.set(0, 0, 0); }      // walk <-> fly keeps the body where it is
  lastMode = m; document.querySelectorAll('#mode button').forEach((b) => b.classList.toggle('on', b.dataset.m === m)); canvas.style.cursor = m === 'orbit' ? 'grab' : 'crosshair'; }
let lastMode = 'walk';
function goto(i) { const w = WPS[i]; if (!w) return; ride = null; safe.copy(w.p).y -= player.h; const d = w.at.clone().sub(w.p); camera.position.copy(w.p); camera.lookAt(w.at); setMode(w.mode || 'walk');
  player.pos.copy(w.p).y -= player.h; player.yaw = Math.atan2(-d.x, -d.z); player.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); player.vel.set(0, 0, 0); snap = 4; }
canvas.addEventListener('click', () => { if (started && player.mode !== 'orbit' && !locked) lockPointer(); });
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; $('#dot').style.display = locked ? 'block' : 'none'; });
canvas.addEventListener('mousedown', () => { dragging = true; }); window.addEventListener('mouseup', () => { dragging = false; });
window.addEventListener('mousemove', (e) => { if (player.mode === 'orbit' || ride || !(locked || dragging)) return; const k = locked ? 0.0022 : -0.004; player.yaw -= e.movementX * k; player.pitch = THREE.MathUtils.clamp(player.pitch - e.movementY * k, -1.5, 1.5); });
window.addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey) return; keys.add(e.code);
  if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; }
  if (e.code === 'KeyF') setMode(player.mode === 'walk' ? 'fly' : 'walk'); if (e.code === 'KeyH') document.body.classList.toggle('hide'); if (e.code === 'KeyE') interact(); if (e.code === 'KeyV') setThird(!player.third); if (e.code === 'KeyP') wantPhoto = true;
  if (e.code === 'Space') e.preventDefault(); });
window.addEventListener('keyup', (e) => keys.delete(e.code)); window.addEventListener('blur', () => keys.clear());
function setThird(on) { player.third = on; if (on) player.face = player.yaw + Math.PI; $('#bBody').classList.toggle('on', on); }

// lifts: a platform that carries whoever stands on it
const lifts = []; for (const b of [B5, B6, B3]) for (const l of b.userData.lifts || []) lifts.push({ ...l, stops: l.stops || [l.y0, l.y1], dir: 1, g: b, y: l.y0, target: l.y0 });
const _lp = new THREE.Vector3();
const inLift = (l, margin = 0) => { _lp.copy(player.pos); l.g.worldToLocal(_lp); return Math.abs(_lp.x - l.x) < l.hx + margin && Math.abs(_lp.z - l.z) < l.hz + margin; };
const nearStop = (l, y) => l.stops.reduce((b, s) => (Math.abs(s - y) < Math.abs(b - y) ? s : b), l.stops[0]);
function useLift() { for (const l of lifts) {
  if (inLift(l) && Math.abs(player.pos.y - l.y) < 0.6) { const i = l.stops.indexOf(nearStop(l, l.target)); if (i >= l.stops.length - 1) l.dir = -1; else if (i <= 0) l.dir = 1; l.target = l.stops[i + l.dir]; if (!extra.lift) { extra.lift = true; save(); questUI(); } return true; }
  if (inLift(l, 3.5)) { l.target = nearStop(l, player.pos.y); return true; } } return false; }
function autoCall() { if (player.mode !== 'walk') return; for (const l of lifts) { if (inLift(l) || !inLift(l, 2.6) || Math.abs(l.target - l.y) > 1e-3) continue; const s = nearStop(l, player.pos.y); if (Math.abs(s - player.pos.y) < 0.6 && Math.abs(s - l.y) > 0.01) l.target = s; } }

// the two slides from the mezzanine down to the timber floor: stand at the mouth, press E, ride the curve
const SLIDES = [{ n: '管滑梯', pts: [[21.65, 8.95, 7.52], [20.85, 8.95, 7.52], [20.25, 8.93, 7.49], [19.85, 8.85, 6.82], [19.4, 8.6, 5.95], [18.95, 8.25, 5.05], [18.45, 8.02, 4.6]], mouth: [21.7, 9.75], out: [17.6, 8.0] },      // v12: SfM-measured paths (b6.js); still there in the 2025 visit (4284_raw)
  { n: '敞口滑道', pts: [[12.75, 12.98, 7.39], [13.3, 12.82, 7.28], [13.6, 12.68, 6.92], [15.9, 11.65, 4.7], [16.35, 11.47, 4.6]], mouth: [12.55, 13.05], out: [17.0, 11.9] }];
for (const s of SLIDES) { s.curve = new THREE.CatmullRomCurve3(s.pts.map((p) => P6(...p)), false, 'centripetal'); s.len = s.curve.getLength(); s.m = P6(s.mouth[0], s.mouth[1], F3); s.o = P6(s.out[0], s.out[1], F2 + 0.03); }
const slideNear = () => (player.mode === 'walk' && !ride ? SLIDES.find((s) => Math.hypot(player.pos.x - s.m.x, player.pos.z - s.m.z) < 1.15 && Math.abs(player.pos.y - F3) < 0.6) : null);
let talk = null, talkT = 0;
function interact() {
  if (ride || player.mode === 'orbit') return;
  const s = slideNear(); if (s) { ride = { s, t: 0, v: 0.9 }; player.vel.set(0, 0, 0); return; }
  if (player.mode === 'walk' && useLift()) return;
  if (nearFig) { const f = nearFig; talk = f; talkT = 4.5; f.li = (f.li + 1) % f.lines.length; $('#say').textContent = f.lines[f.li]; if (f.walker) f.walker.hold = true; }
}

const seg = new THREE.Line3(), box = new THREE.Box3(), tp = new THREE.Vector3(), cp = new THREE.Vector3(), fw = new THREE.Vector3(), rt = new THREE.Vector3(), mv = new THREE.Vector3();
const safe = new THREE.Vector3(); let safeT = 0;
function stepPlayer(dt) {
  if (ride) { const R = ride, c = R.s.curve; R.v = Math.min(5.4, R.v + 3.0 * dt); R.t += (R.v * dt) / R.s.len;
    if (R.t >= 1) { player.pos.copy(R.s.o); player.vel.set(0, 0, 0); ride = null; if (!extra.slide) { extra.slide = true; save(); questUI(); toast('完成', '滑下来了', `三层到二层，走的是${R.s.n}。`); } return; }
    c.getPointAt(R.t, tp); c.getTangentAt(Math.min(1, R.t + 0.03), cp); player.pos.set(tp.x, tp.y + 0.72 - player.h, tp.z);
    const wy = Math.atan2(-cp.x, -cp.z); let d = wy - player.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; player.yaw += d * Math.min(1, dt * 6); player.pitch += (Math.asin(cp.y) * 0.75 - player.pitch) * Math.min(1, dt * 5); return; }
  const px = player.pos.x, pz = player.pos.z, wasIn = lifts.map((l) => inLift(l));
  fw.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)); rt.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  mv.set(0, 0, 0); if (keys.has('KeyW') || keys.has('ArrowUp')) mv.add(fw); if (keys.has('KeyS') || keys.has('ArrowDown')) mv.sub(fw); if (keys.has('KeyD') || keys.has('ArrowRight')) mv.add(rt); if (keys.has('KeyA') || keys.has('ArrowLeft')) mv.sub(rt);
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight');
  if (player.mode === 'fly') {
    if (mv.lengthSq()) { mv.normalize(); const c = Math.cos(player.pitch), fb = keys.has('KeyW') || keys.has('KeyS') || keys.has('ArrowUp') || keys.has('ArrowDown'); mv.set(mv.x * (fb ? c : 1), 0, mv.z * (fb ? c : 1)); if (keys.has('KeyW') || keys.has('ArrowUp')) mv.y += Math.sin(player.pitch); if (keys.has('KeyS') || keys.has('ArrowDown')) mv.y -= Math.sin(player.pitch); }
    if (keys.has('Space')) mv.y += 1; if (keys.has('KeyC')) mv.y -= 1;
    player.pos.addScaledVector(mv, dt * (run ? 42 : 11)); player.pos.y = Math.max(-0.5, player.pos.y); return;
  }
  if (mv.lengthSq()) mv.normalize().multiplyScalar(run ? 6.2 : 2.9);
  player.vel.x = THREE.MathUtils.damp(player.vel.x, mv.x, 14, dt); player.vel.z = THREE.MathUtils.damp(player.vel.z, mv.z, 14, dt);
  if (player.ground && keys.has('Space')) { player.vel.y = 4.6; player.ground = false; }
  const n = Math.max(1, Math.ceil((dt * Math.max(3, player.vel.length())) / 0.12)), h = dt / n;
  for (let s = 0; s < n; s++) {
    player.vel.y = Math.max(player.vel.y - 22 * h, -30);
    player.pos.addScaledVector(player.vel, h);
    seg.start.set(player.pos.x, player.pos.y + player.r, player.pos.z); seg.end.set(player.pos.x, player.pos.y + player.h - player.r + 0.08, player.pos.z);
    box.makeEmpty(); box.expandByPoint(seg.start); box.expandByPoint(seg.end); box.min.addScalar(-player.r); box.max.addScalar(player.r);
    bvh.shapecast({ intersectsBounds: (b) => b.intersectsBox(box), intersectsTriangle: (tri) => { const d = tri.closestPointToSegment(seg, tp, cp); if (d < player.r) { const dir = cp.sub(tp); const l = dir.length(); if (l > 1e-7) { dir.multiplyScalar((player.r - d) / l); seg.start.add(dir); seg.end.add(dir); } } } });
    const ny = seg.start.y - player.r, dy = ny - player.pos.y;
    player.ground = dy > Math.abs(h * player.vel.y * 0.25);
    player.pos.set(seg.start.x, ny, seg.start.z);
    if (player.ground) player.vel.y = Math.max(0, player.vel.y); else if (dy > 0 && player.vel.y > 0) player.vel.y = 0;
  }
  if (!player.ground && player.vel.y <= 0) { const hit = bvh.raycastFirst(new THREE.Ray(new THREE.Vector3(player.pos.x, player.pos.y + 0.35, player.pos.z), new THREE.Vector3(0, -1, 0)), THREE.DoubleSide); if (hit && hit.distance < 0.55) { player.pos.y += 0.35 - hit.distance; player.vel.y = 0; player.ground = true; } }
  lifts.forEach((l, i) => { if (!wasIn[i] && inLift(l) && Math.abs(player.pos.y - l.y) > 0.6) { player.pos.x = px; player.pos.z = pz; player.vel.x = player.vel.z = 0; } });
  for (const l of lifts) if (inLift(l) && player.pos.y < l.y + 0.25 && player.pos.y > l.y - 1.2 && player.vel.y <= 0.1) { player.pos.y = l.y; player.vel.y = 0; player.ground = true; }
  if (player.ground && player.pos.y > -0.3) { if ((safeT += dt) > 0.4) { safeT = 0; safe.copy(player.pos); } }
  if (player.pos.y < -2.5) { player.pos.copy(safe).y += 0.05; player.vel.set(0, 0, 0); }
}
// camera: the eye, or a boom behind the body that shortens when a wall is in the way
const _ray = new THREE.Ray(), _head = new THREE.Vector3(), _back = new THREE.Vector3(); let boom = 3.2;
function placeCamera(dt) {
  const tps = player.third && !ride && player.mode !== 'orbit';
  if (!tps) { camera.position.set(player.pos.x, player.pos.y + player.h, player.pos.z); camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ'); avatar.visible = false; return; }
  const sp = Math.hypot(player.vel.x, player.vel.z), fly = player.mode === 'fly';
  if (fly) { const a = (keys.has('KeyW') ? 1 : 0) + (keys.has('KeyA') || keys.has('KeyD') ? 1 : 0); if (a) player.face = player.yaw + Math.PI; player.k += (0 - player.k) * Math.min(1, dt * 6); }
  else { if (sp > 0.3) { const want = Math.atan2(player.vel.x, player.vel.z); let d = want - player.face; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; player.face += d * Math.min(1, dt * 10); }
    player.k += ((sp > 0.3 ? Math.min(1.25, sp / 2.9) : 0) - player.k) * Math.min(1, dt * 8); player.ph += dt * sp * 1.35; }
  avatar.visible = true; avatar.position.copy(player.pos); avatar.rotation.y = player.face; avatar.userData.pose(player.ph, Math.min(1, player.k));
  _head.set(player.pos.x, player.pos.y + 1.52, player.pos.z); _back.set(Math.sin(player.yaw) * Math.cos(player.pitch), -Math.sin(player.pitch), Math.cos(player.yaw) * Math.cos(player.pitch)).normalize();
  let want = 3.3; _ray.origin.copy(_head); _ray.direction.copy(_back); const hit = bvh.raycastFirst(_ray, THREE.DoubleSide); if (hit && hit.distance < want + 0.3) want = Math.max(0.25, hit.distance - 0.3);
  boom = want < boom ? want : boom + (want - boom) * Math.min(1, dt * 4);
  camera.position.copy(_head).addScaledVector(_back, boom); camera.position.y += 0.12 * Math.min(1, boom); camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ'); if (boom < 0.7) avatar.visible = false;
}

// ---------------------------------------------------------------------------------------------------- where am I
const W3 = (px, py, y) => { const [x, z] = w2(px, py); return new THREE.Vector3(x, y, z); };
const BLD = [{ g: B5, name: '5# STORMCREW', L: 62.3, W: 18, toUV: (x, z) => [31.15 - z, x + 9], floors: [[-1, '1F'], [4.0, '2F']], rooms: ROOMS.b5, ext: [18.69, 18, 43.61, 20.5] }, { g: B6, name: '6# STORMBASE', L: 51, W: 20.6, toUV: (x, z) => [25.5 - z, x + 10.3], floors: [[-1, '1F'], [4.0, '2F'], [7.3, '3F']], rooms: ROOMS.b6, ext: [5.5, 20.6, 12.3, 21.1] }, { g: B3, name: '3# 休闲娱乐楼', L: 34.75, W: 12.6, toUV: (x, z) => [17.375 - x, 6.3 - z], floors: [[-1, '1F'], [4.0, '2F']], rooms: ROOMS.b3, ext: [6.72, 12.6, 31.6, 19.9] }];
const OUT = [[W3(531, 926, 0), 26, '水景橙色格栅廊'], [W3(352, 1026, 0), 16, '龙门吊滨水广场'], [W3(690, 1040, 0), 22, '1# 入口广场 · 折板雨棚'], [W3(540, 1116, 0), 20, '2# 穿孔铝板楼'], [W3(664, 656, 0), 30, '8# 报告厅'], [W3(697, 510, 0), 22, '8# 北侧厂房'], [W3(915, 499, 0), 34, '7# 玉琮白楼'], [W3(930, 780, 0), 34, '4# U 形庭院楼'], [W3(800, 1034, 0), 26, '1# 入口白楼'], [W3(560, 1180, 0), 30, '南入口旗杆广场'], [W3(395, 900, 0), 16, 'STORMBASE 西草坪 · 天幕'], [W3(1155, 717, 0), 16, '室外篮球场'], [W3(780, 600, 0), 14, '中轴大道']];
let indoor = 0;
function locate() {
  const p = player.mode === 'orbit' ? camera.position : _head.set(player.pos.x, player.pos.y + player.h, player.pos.z); let label = null; indoor = 0;
  for (const b of BLD) { _lp.copy(p); b.g.worldToLocal(_lp); const [u, v] = b.toUV(_lp.x, _lp.z), inMain = u > 0 && u < b.L && v > 0 && v < b.W, inExt = b.ext && u > b.ext[0] && u < b.ext[2] && v > b.ext[1] && v < b.ext[3];
    if ((inMain || inExt) && _lp.y < 12.5) { let f = b.floors[0][1]; for (const [y, n] of b.floors) if (_lp.y - 1.0 > y) f = n; let rn = ''; for (const r of b.rooms[f] || []) if (u >= r[0] && u < r[0] + r[2] && v >= r[1] && v < r[1] + r[3]) { rn = r[4]; break; }
      label = `${b.name} ${f}${rn ? ' · ' + rn : ''}`; indoor = 1; $('#coord').textContent = `距南山墙 ${u.toFixed(1)} m · 距西墙 ${v.toFixed(1)} m`; } }
  if (!label) { let best = 1e9; for (const [c, r, n] of OUT) { const d = Math.hypot(p.x - c.x, p.z - c.z); if (d < r && d < best) { best = d; label = n; } } label = label || (p.y > 30 ? '园区上空' : '园区室外'); $('#coord').textContent = p.y > 30 ? `高度 ${p.y.toFixed(0)} m` : '影视飓风 · 杭州 · 梦栖小镇'; }
  $('#zone').textContent = label;
}

// ---------------------------------------------------------------------------------------------------- minimap: a 90 m window round the player, north up
const mapC = $('#map canvas'), mctx = mapC.getContext('2d'), mapBg = document.createElement('canvas'); mapBg.width = mapBg.height = 1536;
{ const g = mapBg.getContext('2d'); g.filter = 'saturate(0.7) sepia(0.25) brightness(1.08)'; g.drawImage(site.canvas, 0, 0, 1536, 1536); g.filter = 'none'; const k = 1536 / 329.7, ox = 672 * 0.2575781, oz = 768 * 0.2575781;
  const rect = (grp, hx, hz, col, txt) => { g.save(); g.translate((grp.position.x + ox) * k, (grp.position.z + oz) * k); g.rotate(-grp.rotation.y); g.fillStyle = col; g.fillRect(-hx * k, -hz * k, 2 * hx * k, 2 * hz * k); g.strokeStyle = 'rgba(47,42,38,.55)'; g.lineWidth = 2; g.strokeRect(-hx * k, -hz * k, 2 * hx * k, 2 * hz * k); g.rotate(grp.rotation.y); g.fillStyle = '#2f2a26'; g.font = '700 30px sans-serif'; g.textAlign = 'center'; g.fillText(txt, 0, 10); g.restore(); };
  rect(B5, 9, 31.15, 'rgba(226,217,198,.86)', '5#'); rect(B6, 10.3, 25.5, 'rgba(239,231,214,.92)', '6#'); rect(B3, 19.05, 7.75, 'rgba(226,217,198,.86)', '3#'); }
function drawMap() {
  const S = 380, R = 46, k = 1536 / 329.7, ox = 672 * 0.2575781, oz = 768 * 0.2575781, px = player.mode === 'orbit' ? orbit.target.x : player.pos.x, pz = player.mode === 'orbit' ? orbit.target.z : player.pos.z, sc = S / (2 * R);
  mctx.fillStyle = '#d9cfba'; mctx.fillRect(0, 0, S, S); mctx.drawImage(mapBg, (px - R + ox) * k, (pz - R + oz) * k, 2 * R * k, 2 * R * k, 0, 0, S, S);
  const py = player.pos.y;
  for (const r of REELS) { if (r.found) continue; let x = (r.pos.x - px) * sc + S / 2, y = (r.pos.z - pz) * sc + S / 2; const off = x < 10 || x > S - 10 || y < 10 || y > S - 10; x = Math.min(S - 10, Math.max(10, x)); y = Math.min(S - 10, Math.max(10, y)); const same = Math.abs(r.pos.y - 1.3 - py) < 2.2;
    mctx.beginPath(); mctx.arc(x, y, off ? 4 : 6.5, 0, 7); if (same && !off) { mctx.fillStyle = '#d94e1f'; mctx.fill(); mctx.strokeStyle = '#fff7ee'; mctx.lineWidth = 2; mctx.stroke(); } else { mctx.strokeStyle = '#d94e1f'; mctx.lineWidth = 2.5; mctx.stroke(); } }
  const f = new THREE.Vector3(); camera.getWorldDirection(f); const a = Math.atan2(f.z, f.x);
  mctx.save(); mctx.translate(S / 2, S / 2); mctx.rotate(a); mctx.fillStyle = 'rgba(63,111,143,0.25)'; mctx.beginPath(); mctx.moveTo(0, 0); mctx.arc(0, 0, 60, -0.5, 0.5); mctx.fill(); mctx.fillStyle = '#3f6f8f'; mctx.strokeStyle = '#fff7ee'; mctx.lineWidth = 3; mctx.beginPath(); mctx.moveTo(11, 0); mctx.lineTo(-7, 7); mctx.lineTo(-3, 0); mctx.lineTo(-7, -7); mctx.closePath(); mctx.fill(); mctx.stroke(); mctx.restore();
}

// ---------------------------------------------------------------------------------------------------- interface
REELS.forEach((r) => { const li = document.createElement('li'); li.innerHTML = `${r.n}<span>${r.f}</span>`; li.onclick = () => toast(r.found ? '已找到' : '提示', r.n, r.found ? r.t : `在 ${r.f}。地图上实心的橙点和你在同一层，空心的在别的楼层。`); $('#qlist').appendChild(li); });
$('#nReel').textContent = REELS.length;
document.querySelectorAll('#tod button').forEach((b) => (b.onclick = () => applyTod(b.dataset.t)));
document.querySelectorAll('#mode button').forEach((b) => (b.onclick = () => setMode(b.dataset.m)));
document.querySelectorAll('#stroke button').forEach((b) => (b.onclick = () => { painter.stroke = +b.dataset.s; document.querySelectorAll('#stroke button').forEach((q) => q.classList.toggle('on', q === b)); }));
$('#bBoil').onclick = (e) => { painter.boilOn = !painter.boilOn; e.target.classList.toggle('on', painter.boilOn); };
$('#bBody').onclick = () => setThird(!player.third);
$('#bHud').onclick = () => document.body.classList.toggle('hide');
$('#bStart').onclick = () => { $('#start').style.display = 'none'; started = true; canvas.focus(); lockPointer(); };
$('#bDone').onclick = () => { $('#done').style.display = 'none'; };
$('#bReset').onclick = () => { for (const r of REELS) { r.found = false; r.k = 1; r.node.visible = true; r.node.scale.setScalar(1); } found = 0; extra.slide = extra.lift = extra.photo = false; t0 = performance.now(); save(); questUI(); toast('重新开始', '胶片盘都放回去了', `${REELS.length} 个，楼里楼外。`, 2.8); };
if (Q.get('hud') === '0') document.body.classList.add('hide');
if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { painter.boilOn = false; $('#bBoil').classList.remove('on'); }
if (Q.has('stroke')) painter.stroke = +Q.get('stroke'); if (Q.get('boil') === '0') painter.boilOn = false;
let wantPhoto = false;
function photo() { canvas.toBlob((b) => { if (!b) return; const a = document.createElement('a'), d = new Date(), z = (n) => String(n).padStart(2, '0'); a.href = URL.createObjectURL(b); a.download = `飓风之地_水粉_${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  if (!extra.photo) { extra.photo = true; save(); questUI(); } toast('存好了', '这一张画', '已保存到下载文件夹。', 2.6); }, 'image/png'); }

// ---------------------------------------------------------------------------------------------------- go
await setLoad('落笔…', 94);
let exposure = 0.6, meterV = 0.6, snap = 0, nearFig = null;
load(); applyTod(tod); questUI();
goto(+(Q.get('wp') ?? 2));
const pool = shells.userData.pool, alley = shells.getObjectByName('alleyGroup'), clock = new THREE.Clock(), _v = new THREE.Vector3(), _f = new THREE.Vector3(), _h = new THREE.Vector3(); let frame = 0, simT = 0;
function tick() {
  const dt = Math.min(0.05, clock.getDelta()); simT += dt; const time = simT; frame++;
  if (player.mode === 'orbit') { orbit.update(); avatar.visible = false; } else { if (started) stepPlayer(dt); placeCamera(dt); }
  for (const l of lifts) { const d = l.target - l.y; if (Math.abs(d) > 1e-3) l.y += Math.sign(d) * Math.min(Math.abs(d), dt * 1.5); l.node.position.y = l.y; }
  for (const w of walkers) w.update(dt);
  WIND.uWind.value = time; WIND.uGust.value = 0.75 + 0.25 * Math.sin(time * 0.21);
  // reels: turn, bob, and jump into the pocket of whoever walks into them
  const k = 0.95 / Math.max(exposure, 0.05); reelMat.color.setRGB(1.0 * k, 0.36 * k, 0.12 * k); reelDark.color.setRGB(0.16 * k, 0.10 * k, 0.09 * k);
  _v.set(player.pos.x, player.pos.y + 1.0, player.pos.z);
  for (const r of REELS) { if (!r.node.visible) continue; r.node.rotation.y = time * 1.3 + r.i; r.node.position.y = r.pos.y + Math.sin(time * 1.9 + r.i * 1.7) * 0.07;
    if (r.found) { r.k -= dt * 2.6; r.node.position.y += (1 - r.k) * 0.9; r.node.scale.setScalar(Math.max(0.001, r.k * (1 + (1 - r.k) * 1.5))); r.node.rotation.y += (1 - r.k) * 9; if (r.k <= 0) r.node.visible = false; }
    else if (started && player.mode !== 'orbit' && Math.hypot(r.pos.x - _v.x, r.pos.z - _v.z) < 0.95 && Math.abs(r.pos.y - _v.y) < 1.5) collect(r); }
  // depth precision from the air (see main.js): the near plane rises with height
  { const nr = THREE.MathUtils.clamp(0.14 + Math.max(0, camera.position.y - 22) * 0.045, 0.14, 6); if (Math.abs(nr - camera.near) > 0.004) { camera.near = nr; camera.updateProjectionMatrix(); } }
  // the sun's shadow map follows the viewer; it widens when the camera is high
  const S = THREE.MathUtils.clamp(camera.position.y * 2.2, 60, 210), c = sun.shadow.camera;
  if (c.right !== S) { c.left = -S; c.right = S; c.top = S; c.bottom = -S; c.near = 1; c.far = 900; c.updateProjectionMatrix(); sun.shadow.bias = -0.00012 * (S / 60) - 0.0003; }
  const tx = ((2 * S) / 4096) * 8; camera.getWorldDirection(_f); const cx = Math.round((camera.position.x + _f.x * S * 0.45) / tx) * tx, cz = Math.round((camera.position.z + _f.z * S * 0.45) / tx) * tx;
  sun.target.position.set(cx, 0, cz); sun.position.set(cx, 0, cz).addScaledVector(SUN_TO, 420); sun.target.updateMatrixWorld();
  sky.position.copy(camera.position); skyU.uT.value = time;
  if (pool) pool.visible = camera.position.y > 0.2 && camera.position.distanceTo(alley.position) < 160;
  if (frame % 6 === 0) { locate(); drawMap(); autoCall();
    // who is close enough to talk to
    nearFig = null; if (player.mode === 'walk' && !ride) { let best = 2.3; for (const f of figs) { if (!f.node) continue; f.node.getWorldPosition(_v); const d = Math.hypot(_v.x - player.pos.x, _v.z - player.pos.z); if (d < best && Math.abs(_v.y - player.pos.y) < 1.6) { best = d; nearFig = f; } } }
    const sl = slideNear(), lf = player.mode === 'walk' && lifts.some((l) => inLift(l, 3.5)), el = $('#hint');
    if (sl) el.innerHTML = '按 <b>E</b> 从滑梯滑下去'; else if (lf) el.innerHTML = '按 <b>E</b> 呼叫 / 乘坐电梯'; else if (nearFig && !talk) el.innerHTML = '按 <b>E</b> 聊两句';
    el.style.display = started && (sl || lf || (nearFig && !talk)) ? 'block' : 'none'; }
  if (talk) { talkT -= dt; talk.node.getWorldPosition(_v); _v.y += talk.eye + 0.32; const far = Math.hypot(_v.x - player.pos.x, _v.z - player.pos.z) > 4.5, el = $('#say');
    if (talkT <= 0 || far) { el.style.display = 'none'; if (talk.walker) talk.walker.hold = false; talk = null; }
    else { const behind = _f.copy(_v).sub(camera.position).dot(camera.getWorldDirection(_h)) < 0.2; _v.project(camera); const W = window.innerWidth, H = window.innerHeight;      // somebody beside or behind you still answers: the line then sits at the foot of the picture
      el.style.display = 'block'; el.style.left = (behind ? W / 2 : Math.min(W - (document.body.classList.contains('hide') ? 150 : 420), Math.max(150, (_v.x * 0.5 + 0.5) * W))) + 'px'; el.style.top = (behind ? H * 0.8 : Math.min(H * 0.85, Math.max(90, (-_v.y * 0.5 + 0.5) * H - 8))) + 'px'; } }
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('#toast').classList.remove('show'); }
  if (frame % 4 === 0 || snap) meterV = painter.meter(TOD[tod].lo, TOD[tod].hi); if (snap) { exposure = meterV; snap--; } else exposure = THREE.MathUtils.damp(exposure, meterV, 2.6, dt);
  painter.render(scene, camera, { time, exposure });
  if (wantPhoto) { wantPhoto = false; photo(); }
}
exposure = meterV = 0.6; snap = 4; locate();
renderer.setAnimationLoop(tick);
tick(); tick();
$('#load').style.opacity = 0; setTimeout(() => ($('#load').style.display = 'none'), 800);
if (!TEST) $('#start').style.display = 'flex';
window.READY = true;
window.__scene = scene; window.__api = { step: (n, k = []) => { const old = [...keys], st = started; started = true; keys.clear(); k.forEach((c) => keys.add(c)); for (let i = 0; i < n; i++) stepPlayer(1 / 60); keys.clear(); old.forEach((c) => keys.add(c)); started = st; },
  p5: (u, v, y) => plan5(B5, u, v, y), p6: (u, v, y) => plan6(B6, u, v, y), p3: (u, v, y) => plan3(B3, u, v, y), GI, sun, painter, goto, applyTod, setMode, setThird, interact, camera, player, WPS, REELS, SLIDES, figs, walkers, bvh, extra, lifts, THREE, get ride() { return ride; }, get found() { return found; },
  setCam: (p, at) => { setMode('fly'); const d = new THREE.Vector3(...at).sub(new THREE.Vector3(...p)); player.pos.set(p[0], p[1] - player.h, p[2]); player.yaw = Math.atan2(-d.x, -d.z); player.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); } };
