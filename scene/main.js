import { unpack } from '../src/pack.js';
// STORM LANDING — walkable 1:1 campus. Light is path-traced once per vertex (eng/bake.js, after room-at-dawn) and
// stored in bake/campus.bin; the sun is a real light with a shadow map on top of it.
//   ?bake=1&spp=64&workers=8   path-trace the light and save bake/campus.bin (needs tools/serve.mjs)
//   ?wp=<n>&hud=0              start at waypoint n / without interface (used by tools/shot.mjs)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MeshBVH } from 'three-mesh-bvh';
import { GI, applyBake, placeholderGi, packBake, captureEnv } from './eng/gi.js';
import { mats, EMITTERS } from './world/mats.js';
import { buildSite } from './world/site.js';
import { buildShells } from './world/shells.js';
import { buildB5, plan as plan5 } from './world/b5.js';
import { buildB6, plan as plan6 } from './world/b6.js';
import { buildB3, plan as plan3 } from './world/b3.js';
import { ROOMS } from './world/rooms.js';
import { w2 } from './world/parts.js';

const Q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s);
const setLoad = (t, p) => { $('#loadText').textContent = t; $('#loadBar').style.width = p + '%'; return new Promise((r) => setTimeout(r, 30)); };
window.addEventListener('error', (e) => { window.__error = e.message; $('#loadText').textContent = '出错：' + e.message; });

// ---------------------------------------------------------------------------------------------------- renderer
const canvas = $('#view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('shot') });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.localClippingEnabled = false;
const DPR = Math.min(window.devicePixelRatio || 1, +(Q.get('dpr') || 1.5));
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.14, 1500);
scene.fog = new THREE.FogExp2(0xcfc3b4, 0.0017);

// ---------------------------------------------------------------------------------------------------- light
// One sun position (a low sun from the east-south-east: it rakes down the water alley and through the glass gable).
const SUN_TO = new THREE.Vector3(0.334, 0.454, 0.826).normalize();   // 22 deg east of south, 27 deg up: a low winter-morning sun
const SUN_E = [3.5, 2.8, 2.0], SKY = { zenith: [0.34, 0.48, 0.80], horizon: [1.0, 0.82, 0.66], ground: [0.12, 0.12, 0.10] };
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2.5;
scene.add(sun, sun.target);
const bakeCfg = { maxDepth: 5, probes: [], layers: [{ lights: [{ t: 2, d: SUN_TO.toArray(), E: SUN_E, ang: 0.012, rt: true }], sky: SKY }, { lights: [], sky: null }, { lights: [], sky: null }] };
const TOD = {
  dawn: { sun: [1, 1, 1], k0: [1, 1, 1], g1: 0.75, g2: 0.3, fog: [0.86, 0.74, 0.63], dens: 0.001, exp: 0.6, lo: 0.42, hi: 4.0, skyA: [0.20, 0.33, 0.62], skyB: [0.98, 0.76, 0.58], sunGlow: 1 },
  day: { sun: [1.5, 1.46, 1.36], k0: [1.72, 1.62, 1.5],      /* v12: neutral-warm daylight like the 2023 tour (it was strongly blue) */ g1: 0.6, g2: 0.0, fog: [0.74, 0.80, 0.87], dens: 0.0008, exp: 0.5, lo: 0.34, hi: 3.6, skyA: [0.22, 0.42, 0.80], skyB: [0.78, 0.86, 0.95], sunGlow: 0.5 },
  dusk: { sun: [0, 0, 0], k0: [0.045, 0.07, 0.15], g1: 1.0, g2: 2.0, fog: [0.10, 0.11, 0.19], dens: 0.0012, exp: 1.8, lo: 0.9, hi: 6.0, skyA: [0.015, 0.03, 0.10], skyB: [0.22, 0.20, 0.30], sunGlow: 0 },
};
let tod = Q.get('tod') || 'day'; /* v12: open on the tour's daylight */ const LG = [1, 1, 1];

// ---------------------------------------------------------------------------------------------------- sky dome
const skyU = { uF: { value: new THREE.Color() }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uSun: { value: SUN_TO.clone() }, uGlow: { value: 1 }, uT: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position, 0.0); gl_Position = (projectionMatrix * vec4(p.xyz, 1.0)).xyww; }',
  fragmentShader: `uniform vec3 uA, uB, uSun, uF; uniform float uGlow, uT; varying vec3 vD;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a*n(p); p = p*2.03 + 7.1; a *= 0.5; } return s; }
    void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.0); vec3 c = mix(uB, uA, pow(y, 0.45));
      float m = max(dot(d, uSun), 0.0); c += uGlow * (vec3(1.0, 0.62, 0.34) * pow(m, 6.0) * 0.55 + vec3(1.0, 0.8, 0.55) * pow(m, 90.0) * 1.6 + vec3(4.0, 3.2, 2.2) * smoothstep(0.9996, 0.99985, m));
      vec2 q = d.xz / (d.y + 0.18) * 1.3 + uT * 0.004; float cl = smoothstep(0.52, 0.86, fbm(q)) * smoothstep(0.0, 0.25, d.y);
      vec3 cc = mix(uB * 1.15, vec3(1.0, 0.86, 0.74) * (0.5 + uGlow), 0.5) * (0.55 + 0.6 * pow(m, 3.0) * uGlow) + uA * 0.25; c = mix(c, cc, cl * 0.62);
      c = mix(uF, c, smoothstep(-0.01, 0.10, d.y));
      gl_FragColor = vec4(c, 1.0); }` }));
sky.frustumCulled = false; sky.renderOrder = -10; sky.userData.gi = false; sky.userData.bakeOccluder = false; sky.userData.collide = false; scene.add(sky);

// ---------------------------------------------------------------------------------------------------- post
const fsGeo = new THREE.BufferGeometry(); fsGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsMesh = new THREE.Mesh(fsGeo, null); fsMesh.frustumCulled = false;
const pass = (mat, target) => { fsMesh.material = mat; renderer.setRenderTarget(target); renderer.render(fsMesh, fsCam); };
const VS = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const sm = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
let rtScene, mips = [], aoA = null, aoB = null;
// Screen-space ambient occlusion from the depth buffer alone (normals are rebuilt from depth): contact shadows under furniture,
// in corners and along skirtings, which the per-vertex bake is too coarse to hold.
const mAO = sm(`uniform sampler2D tD; uniform vec2 px, rs; uniform mat4 P, Pi; uniform float rad, tm; varying vec2 vUv;
  vec3 vp(vec2 uv){ uv = (floor(uv * rs + 0.25) + 0.5) / rs; float d = texture2D(tD, uv).r; vec4 c = Pi * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return c.xyz / c.w; }      // unproject at the centre of the depth texel that is actually read
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + tm) * 43758.5453); }
  void main(){ float d0 = texture2D(tD, (floor(vUv * rs + 0.25) + 0.5) / rs).r; if (d0 > 0.99995) { gl_FragColor = vec4(1.0); return; } vec2 fx = 1.0 / rs;
    vec3 p = vp(vUv), a = vp(vUv + vec2(fx.x, 0.0)), b = vp(vUv - vec2(fx.x, 0.0)), c = vp(vUv + vec2(0.0, fx.y)), d = vp(vUv - vec2(0.0, fx.y));
    vec3 dx = abs(a.z - p.z) < abs(p.z - b.z) ? a - p : p - b, dy = abs(c.z - p.z) < abs(p.z - d.z) ? c - p : p - d, n = normalize(cross(dx, dy));
    float R = rad * clamp(-p.z / 6.0, 0.35, 1.6), sr = R * P[1][1] / (2.0 * max(-p.z, 0.2)), asp = P[0][0] / P[1][1], ang = h(gl_FragCoord.xy) * 6.2832, occ = 0.0;
    for (int i = 0; i < 14; i++) { float fi = float(i) + 0.5, r = sqrt(fi / 14.0), t = fi * 2.39996 + ang; vec2 o = vec2(cos(t) * asp, sin(t)) * r * sr; vec3 v = vp(vUv + o) - p; float dd = dot(v, v);
      occ += max(dot(v, n) - 0.02 - 0.006 * -p.z, 0.0) / (dd + 0.015) * step(dd, R * R * 2.2); }
    float fade = 1.0 - smoothstep(45.0, 80.0, -p.z); gl_FragColor = vec4(vec3(1.0 - fade * clamp(occ * R * 0.4 / 14.0 * 6.0, 0.0, 0.72)), 1.0); }`, { tD: { value: null }, px: { value: new THREE.Vector2() }, rs: { value: new THREE.Vector2() }, P: { value: new THREE.Matrix4() }, Pi: { value: new THREE.Matrix4() }, rad: { value: 0.55 }, tm: { value: 0 } });
const mAOb = sm(`uniform sampler2D t, tD; uniform vec2 dir; varying vec2 vUv;
  void main(){ float d0 = texture2D(tD, vUv).r, s = 0.0, w = 0.0; for (int i = -3; i <= 3; i++) { vec2 uv = vUv + dir * float(i); float d = texture2D(tD, uv).r, k = (1.0 - abs(float(i)) * 0.2) / (1.0 + abs(d - d0) * 6000.0 * (1.0 - d0) * 400.0); s += texture2D(t, uv).r * k; w += k; } gl_FragColor = vec4(vec3(s / w), 1.0); }`, { t: { value: null }, tD: { value: null }, dir: { value: new THREE.Vector2() } });
const AO_ON = Q.get('ao') !== '0';
// Screen-space reflections (half resolution): surfaces whose material asks for it (alpha >= 2, see eng/gi.js) and that face up
// (floors, table tops, treads, water) reflect what is on screen, weighted by Fresnel — the white floor of 1F picks up the windows
// and the stretch ceilings as it does in the tours. Rays leaving the screen or going too far fade out instead of cutting off.
const SSR_ON = Q.get('ssr') !== '0';
const mSSR = sm(`uniform sampler2D tD, tC; uniform mat4 P, Pi; uniform vec3 upV; uniform vec2 rs; uniform float tm; varying vec2 vUv;
  vec3 vp(vec2 uv){ float d = texture2D(tD, uv).r; vec4 c = Pi * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return c.xyz / c.w; }
  vec2 proj(vec3 p){ vec4 c = P * vec4(p, 1.0); return c.xy / c.w * 0.5 + 0.5; }
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + tm) * 43758.5453); }
  void main(){ float a = texture2D(tC, vUv).a; float k = floor(a - 2.0) / 7.0; if (a < 2.0 || k <= 0.0) { gl_FragColor = vec4(0.0); return; }
    float rough = fract(a - 2.0); vec2 fx = 1.0 / rs;
    vec3 p = vp(vUv), a1 = vp(vUv + vec2(fx.x, 0.0)), b1 = vp(vUv - vec2(fx.x, 0.0)), c1 = vp(vUv + vec2(0.0, fx.y)), d1 = vp(vUv - vec2(0.0, fx.y));
    vec3 dx = abs(a1.z - p.z) < abs(p.z - b1.z) ? a1 - p : p - b1, dy = abs(c1.z - p.z) < abs(p.z - d1.z) ? c1 - p : p - d1, n = normalize(cross(dx, dy));
    if (dot(n, upV) < 0.85) { gl_FragColor = vec4(0.0); return; }
    n = upV; vec3 v = normalize(p), r = reflect(v, n); float cosT = max(dot(-v, n), 0.0), F = clamp(0.05 + 1.25 * pow(1.0 - cosT, 4.0), 0.0, 1.0);   // a glossy coat: stronger than bare Fresnel at mid angles
    float st = 0.05 + 0.01 * -p.z, t = st * (0.5 + h(gl_FragCoord.xy)), tp = 0.0; bool hit = false; vec2 uv;
    for (int i = 0; i < 40; i++) { vec3 q = p + r * t; if (q.z > -0.08) break; uv = proj(q); if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
      vec3 s = vp(uv); float df = s.z - q.z; if (df > 0.0 && df < st * 2.0 + 0.25 && dot(s - p, n) > 0.03) { hit = true; break; } tp = t; t += st; st *= 1.09; }   // a hit in the floor's own plane is the floor itself
    if (!hit) { gl_FragColor = vec4(0.0); return; }
    float lo = tp, hi = t; for (int i = 0; i < 5; i++) { float m = 0.5 * (lo + hi); vec3 q = p + r * m; if (vp(proj(q)).z - q.z > 0.0) hi = m; else lo = m; }
    uv = proj(p + r * hi); float br = rough * rough * 0.03 * (1.0 + hi * 0.15);
    vec3 col = texture2D(tC, uv).rgb * 0.4 + 0.15 * (texture2D(tC, uv + vec2(br, 0.0)).rgb + texture2D(tC, uv - vec2(br, 0.0)).rgb + texture2D(tC, uv + vec2(0.0, br)).rgb + texture2D(tC, uv - vec2(0.0, br)).rgb);
    float edge = smoothstep(0.0, 0.07, uv.x) * smoothstep(1.0, 0.93, uv.x) * smoothstep(0.0, 0.07, uv.y) * smoothstep(1.0, 0.93, uv.y);
    float w = k * F * edge * (1.0 - smoothstep(10.0, 28.0, hi)) * (1.0 - smoothstep(0.0, 0.35, r.z)) * mix(1.0, 0.5, rough);
    gl_FragColor = vec4(min(col, vec3(10.0)) * w, w); }`, { tD: { value: null }, tC: { value: null }, P: { value: new THREE.Matrix4() }, Pi: { value: new THREE.Matrix4() }, upV: { value: new THREE.Vector3() }, rs: { value: new THREE.Vector2() }, tm: { value: 0 } });
let ssrRT = null; const blackTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); blackTex.needsUpdate = true;
const mDown = sm('uniform sampler2D t; uniform vec2 px; uniform float thr; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv + px * vec2(-1, -1)).rgb + texture2D(t, vUv + px * vec2(1, -1)).rgb + texture2D(t, vUv + px * vec2(-1, 1)).rgb + texture2D(t, vUv + px * vec2(1, 1)).rgb; c *= 0.25; if (thr > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(thr, thr * 2.5, l); c = min(c, vec3(24.0)); } gl_FragColor = vec4(c, 1.0); }', { t: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: 0 } });
const mUp = sm('uniform sampler2D t, b; uniform vec2 px; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv + px * vec2(-1, -1)).rgb + texture2D(t, vUv + px * vec2(1, -1)).rgb + texture2D(t, vUv + px * vec2(-1, 1)).rgb + texture2D(t, vUv + px * vec2(1, 1)).rgb; gl_FragColor = vec4(c * 0.25 + texture2D(b, vUv).rgb, 1.0); }', { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } });
const mOut = sm(`uniform sampler2D t, bl, ao, ssr; uniform float ex, bk, tm, aoK, ssrK, dbg; uniform vec2 res; varying vec2 vUv;
  vec3 aces(vec3 v){ v = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * v; vec3 a = v * (v + 0.0245786) - 0.000090537, b = v * (0.983729 * v + 0.4329510) + 0.238081; v = a / b; return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * v, 0.0, 1.0); }
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + tm) * 43758.5453); }
  void main(){ vec4 R = texture2D(ssr, vUv) * ssrK; vec3 c = texture2D(t, vUv).rgb * mix(1.0, texture2D(ao, vUv).r, aoK) * (1.0 - 0.35 * R.a) + R.rgb + texture2D(bl, vUv).rgb * bk; c *= ex; vec2 q = vUv - 0.5; c *= 1.0 - 0.32 * dot(q, q) * 1.6;
    c = aces(c * 1.05); c = pow(c, vec3(1.0 / 2.2)); float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, 1.06); c = mix(c, c * c * (3.0 - 2.0 * c), 0.18);
    c += (h(gl_FragCoord.xy) - 0.5) * 0.022; gl_FragColor = vec4(c, 1.0);
    if (dbg > 0.5) { float a = texture2D(t, vUv).a; gl_FragColor = dbg < 1.5 ? vec4(a < 2.0 ? vec3(0.0) : vec3(floor(a - 2.0) / 7.0, fract(a - 2.0), 0.0), 1.0) : vec4(vec3(texture2D(ssr, vUv).a * 4.0), 1.0); } }`, { t: { value: null }, bl: { value: null }, ao: { value: null }, aoK: { value: 0 }, ssr: { value: null }, ssrK: { value: 0 }, dbg: { value: +(Q.get('ssrdbg') || 0) }, ex: { value: 1 }, bk: { value: 0.09 }, tm: { value: 0 }, res: { value: new THREE.Vector2() } });
function resize() {
  const w = Math.max(2, Math.floor((+Q.get('w') || window.innerWidth) * DPR)), h = Math.max(2, Math.floor((+Q.get('h') || window.innerHeight) * DPR));
  renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (rtScene) { rtScene.depthTexture?.dispose(); rtScene.dispose(); mips.forEach((m) => m.dispose()); aoA?.dispose(); aoB?.dispose(); }
  rtScene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  rtScene.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);      // 32-bit float depth: the AO needs it, and it keeps close surfaces apart rtScene.depthTexture.minFilter = rtScene.depthTexture.magFilter = THREE.NearestFilter;
  const ao = () => new THREE.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); aoA = ao(); aoB = ao(); ssrRT?.dispose(); ssrRT = new THREE.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  mips = []; let mw = w, mh = h; for (let i = 0; i < 6; i++) { mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1); mips.push(new THREE.WebGLRenderTarget(mw, mh, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })); }
}
window.addEventListener('resize', resize); resize();
let exposure = 0.6, meter = 0.6, snap = 0, viewCam = null;
const lumRT = new THREE.WebGLRenderTarget(32, 18, { depthBuffer: false }), lumBuf = new Uint8Array(32 * 18 * 4);
const mLum = sm('uniform sampler2D t; varying vec2 vUv; void main(){ vec3 s = vec3(0.0); for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) s += min(texture2D(t, vUv + (vec2(float(i), float(j)) - 1.5) * vec2(1.0 / 128.0, 1.0 / 72.0)).rgb, vec3(3.0)); float l = dot(s / 16.0, vec3(0.2126, 0.7152, 0.0722)); gl_FragColor = vec4(vec3(clamp((log2(l + 1e-4) + 10.0) / 16.0, 0.0, 1.0)), 1.0); }', { t: { value: null } });
// metering key (0.4 before v10): measured against the tour frames, the median grey matched already; 0.45 with the light sources
// clipped at 3 before averaging (so stretch ceilings and windows no longer pull a room down) lands each waypoint near its frame
const KEY = +(Q.get('key') || 0.45);
function measure() {     // centre-weighted log-average luminance of the last frame -> exposure that puts it at a mid grey
  mLum.uniforms.t.value = rtScene.texture; pass(mLum, lumRT); renderer.readRenderTargetPixels(lumRT, 0, 0, 32, 18, lumBuf);
  let s = 0, w = 0; for (let y = 0; y < 18; y++) for (let x = 0; x < 32; x++) { const k = 1.2 - Math.hypot((x - 15.5) / 16, (y - 8.5) / 9) * 0.6; s += (lumBuf[(y * 32 + x) * 4] / 255) * k; w += k; }
  const T = TOD[tod]; meter = THREE.MathUtils.clamp(KEY / Math.pow(2, (s / w) * 16 - 10), T.lo, T.hi);
}
function draw(time) {
  renderer.setRenderTarget(rtScene); renderer.render(scene, viewCam || camera);
  if (AO_ON && !viewCam) { const D = rtScene.depthTexture; mAO.uniforms.tD.value = D; mAO.uniforms.px.value.set(1 / aoA.width, 1 / aoA.height); mAO.uniforms.rs.value.set(rtScene.width, rtScene.height); mAO.uniforms.P.value.copy(camera.projectionMatrix); mAO.uniforms.Pi.value.copy(camera.projectionMatrixInverse); mAO.uniforms.tm.value = 0; pass(mAO, aoA);
    mAOb.uniforms.tD.value = D; mAOb.uniforms.t.value = aoA.texture; mAOb.uniforms.dir.value.set(1 / aoA.width, 0); pass(mAOb, aoB); mAOb.uniforms.t.value = aoB.texture; mAOb.uniforms.dir.value.set(0, 1 / aoA.height); pass(mAOb, aoA);
    mOut.uniforms.ao.value = aoA.texture; mOut.uniforms.aoK.value = 1; } else mOut.uniforms.aoK.value = 0;
  if (SSR_ON && !viewCam) { const U = mSSR.uniforms; U.tD.value = rtScene.depthTexture; U.tC.value = rtScene.texture; U.P.value.copy(camera.projectionMatrix); U.Pi.value.copy(camera.projectionMatrixInverse);
    U.upV.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse); U.rs.value.set(rtScene.width, rtScene.height); U.tm.value = 0; /* a fixed dither: there is no temporal accumulation, so a moving one would shimmer on a still floor */ pass(mSSR, ssrRT); mOut.uniforms.ssr.value = ssrRT.texture; mOut.uniforms.ssrK.value = 1; }
  else { mOut.uniforms.ssr.value = blackTex; mOut.uniforms.ssrK.value = 0; }
  let src = rtScene; mDown.uniforms.thr.value = 1.15;
  for (let i = 0; i < mips.length; i++) { mDown.uniforms.t.value = src.texture; mDown.uniforms.px.value.set(0.5 / src.width, 0.5 / src.height); pass(mDown, mips[i]); mDown.uniforms.thr.value = 0; src = mips[i]; }
  // up-sample back, adding each level (reuse the chain in place from small to large)
  for (let i = mips.length - 1; i > 0; i--) { mUp.uniforms.t.value = mips[i].texture; mUp.uniforms.b.value = null; }
  mOut.uniforms.t.value = rtScene.texture; mOut.uniforms.bl.value = bloomTex(); mOut.uniforms.ex.value = exposure; mOut.uniforms.tm.value = time % 10;
  pass(mOut, null);
}
let bloomRT = null;
function bloomTex() {      // sum of the mip chain at mip-1 resolution
  if (!bloomRT || bloomRT.width !== mips[0].width || bloomRT.height !== mips[0].height) { if (bloomRT) bloomRT.forEach?.((r) => r.dispose()); bloomRT = mips.map((m) => new THREE.WebGLRenderTarget(m.width, m.height, { type: THREE.HalfFloatType, depthBuffer: false })); bloomRT.width = mips[0].width; bloomRT.height = mips[0].height; }
  let prev = mips[mips.length - 1];
  for (let i = mips.length - 2; i >= 0; i--) { mUp.uniforms.t.value = prev.texture; mUp.uniforms.b.value = mips[i].texture; mUp.uniforms.px.value.set(0.5 / prev.width, 0.5 / prev.height); pass(mUp, bloomRT[i]); prev = bloomRT[i]; }
  return prev.texture;
}

// ---------------------------------------------------------------------------------------------------- world
await setLoad('生成材质与地面…', 12);
const M = mats(), world = new THREE.Group(); world.name = 'world'; scene.add(world);
const site = await buildSite(M); world.add(site.root);
await setLoad('外围建筑与橙色构筑物…', 28);
const shells = buildShells(M); world.add(shells);
await setLoad('5# STORMCREW…', 42); const B5 = buildB5(M); world.add(B5);
await setLoad('6# STORMBASE…', 56); const B6 = buildB6(M); world.add(B6);
await setLoad('3# 休闲娱乐楼…', 68); const B3 = buildB3(M); world.add(B3);
scene.updateMatrixWorld(true);
{ let v = 0, t = 0, n = 0; world.traverse((o) => { if (o.isMesh && o.geometry.attributes.position) { v += o.geometry.attributes.position.count; t += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; n++; } }); console.log(`[set] ${n} meshes, ${(v / 1000).toFixed(0)}k vertices, ${(t / 1000).toFixed(0)}k triangles`); }

// ---- baked light
await setLoad('载入全局光照…', 76);
if (Q.get('bake')) {
  placeholderGi(world);
  const { runBake } = await import('./eng/bake.js'), spp = +(Q.get('spp') || 64);
  const res = await runBake(world, bakeCfg, { spp, workers: +(Q.get('workers') || 8), smooth: 1 });
  const buf = packBake(res.list, { spp, secs: res.secs, samples: res.samples });
  await fetch('/api/save?path=' + encodeURIComponent('bake/campus.bin'), { method: 'POST', body: buf });
  window.__bakeDone = { secs: res.secs, samples: res.samples, bytes: buf.byteLength };
} else {
  let ok = false;
  try { const r = await fetch('bake/campus.bin', { cache: 'no-cache' }); if (r.ok) { const res = applyBake(world, await unpack(await r.arrayBuffer())); ok = res.ok && res.applied > 0; if (res.stale) console.warn(`[gi] ${res.stale} meshes changed since the bake`); } } catch (e) { console.warn(e); }
  if (!ok) { placeholderGi(world); GI.uniforms.giFallback.value.setRGB(0.16, 0.18, 0.22); console.warn('[gi] no bake: flat ambient'); }
}
GI.uniforms.giSpecOcc.value = 0.1;
// v10 roof-sign letters (white paint, real lights only): their sky light = the baked sky light on 6#'s roof, a little less for a vertical face
const signAmb = new THREE.Color(0.3, 0.33, 0.38);
{ let r = 0, g = 0, b = 0, n = 0; B6.traverse((o) => { const a = o.isMesh && o.material === M.zinc && o.geometry.attributes.gi; if (!a) return; for (let i = 0; i < a.array.length; i += 3) { r += a.array[i]; g += a.array[i + 1]; b += a.array[i + 2]; n++; } });
  if (n) signAmb.setRGB(0.75 * r / n, 0.75 * g / n, 0.75 * b / n); }

function applyTod(name) {
  tod = name; const T = TOD[name];
  GI.k[0].setRGB(...T.k0); GI.k[1].setRGB(T.g1, T.g1, T.g1); GI.k[2].setRGB(T.g2, T.g2, T.g2); LG[0] = (T.k0[0] + T.k0[1] + T.k0[2]) / 3; LG[1] = T.g1; LG[2] = T.g2;
  const s = [SUN_E[0] * T.sun[0], SUN_E[1] * T.sun[1], SUN_E[2] * T.sun[2]], mx = Math.max(...s, 1e-6); sun.color.setRGB(s[0] / mx, s[1] / mx, s[2] / mx); sun.intensity = mx > 1e-5 ? mx : 0; sun.visible = mx > 1e-5;
  for (const e of EMITTERS) { const f = e.floor ?? 0.1, k = f + (1 - f) * Math.min(1.4, LG[e.layer]); e.mat.color.copy(e.base).multiplyScalar(k); }
  M.signPaint.userData.amb.value.setRGB(signAmb.r * T.k0[0], signAmb.g * T.k0[1], signAmb.b * T.k0[2]);
  scene.fog.color.setRGB(...T.fog); scene.fog.density = T.dens; skyU.uA.value.setRGB(...T.skyA); skyU.uB.value.setRGB(...T.skyB); skyU.uGlow.value = T.sunGlow; skyU.uF.value.setRGB(...T.fog);
  document.querySelectorAll('#tod button').forEach((b) => b.classList.toggle('on', b.dataset.t === name));
  envDirty = 2; snap = 6;
}
let envDirty = 0;
function refreshEnv() { const p = sky.position.clone(); sky.position.set(0, 0, 0); captureEnv(renderer, scene, new THREE.Vector3(8, 14, 20), null, null, 128); sky.position.copy(p); }

// ---------------------------------------------------------------------------------------------------- collision
await setLoad('生成碰撞体…', 84);
let bvh = null;
{ const pos = [], idx = []; let base = 0; const v = new THREE.Vector3();
  world.traverse((o) => { if (!o.isMesh || o.userData.collide !== true) return; const p = o.geometry.attributes.position, ix = o.geometry.index;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); }
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(base + ix.getX(i)); else for (let i = 0; i < p.count; i++) idx.push(base + i); base += p.count; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); bvh = new MeshBVH(g); console.log(`[set] collider ${(idx.length / 3000).toFixed(0)}k triangles`); }

// ---------------------------------------------------------------------------------------------------- waypoints
const alley = shells.getObjectByName('alleyGroup'), aw = (x, y, z) => alley.localToWorld(new THREE.Vector3(x, y, z)), W3 = (px, py, y) => { const [x, z] = w2(px, py); return new THREE.Vector3(x, y, z); };
const A = '../assets/', VF = A + '11_video_key_frames/', B6A = A + '12_b6_stormbase_analysis/', P5 = A + '05_curated_interior_key_plates/', AR = A + '01_architecture_mengxi_north/', UM = A + '06_umor_building5_znzmo/umor_';
const WPS = [
  { n: '鸟瞰 · STORMBASE 与园区', tag: '总图', p: plan6(B6, -30, -46, 58), at: plan6(B6, 26, 10, 0), mode: 'fly', ref: B6A + 'aqara_3d_model_2F_overview.jpg', cap: '2023 探访里出现的 Aqara 三维楼层模型（二层）：下边橙色是东立面格栅' },
  { n: '西草坪 · STORMBASE 立面', tag: '室外', p: plan6(B6, -5, -27, 1.7), at: plan6(B6, 14, 0, 6.4), ref: VF + 'b6_west_facade_2023.jpg', cap: '2023 探访 00:03：深灰壁柱 + 两层大窗，檐口上 STORMBASE 立体字' },
  { n: '东南入口 · 影视飓风门头', tag: '室外', p: plan6(B6, -5.0, 26.0, 1.7), at: plan6(B6, 3.6, 21.0, 2.6), ref: VF + 'b6_entrance_2023.jpg', cap: '2023 探访 00:45：白色穿孔板盒子、发光标、凹进的无框玻璃门' },
  { n: '1F 门厅 · 进门正对楼梯，右手电梯', tag: '1F', p: plan6(B6, 4.4, 19.3, 1.7), at: plan6(B6, 2.6, 9.0, 2.2), ref: VF + 'b6_lobby_2024.jpg', cap: '2024 跟拍 01:26：进门正对木楼梯（三级宽木台、第一跑贴南墙往西上），右手边是黑框玻璃电梯' },
  { n: '1F 展厅 · STORM BASE 字墙', tag: '1F', p: plan6(B6, 8.4, 15.6, 1.78), at: plan6(B6, 12.75, 6.0, 2.4), ref: VF + 'b6_stormbase_wall_2023.jpg', cap: '2023 探访 04:21：发光顶棚，北墙立体字，字右侧是去 LED 展厅的门' },
  { n: '1F 展厅 · 回看楼梯和草坪窗', tag: '1F', p: plan6(B6, 11.4, 13.4, 1.4), at: plan6(B6, 3.0, 3.5, 2.3), ref: VF + 'b6_hall_stair_2023.jpg', cap: '2023 探访 04:15：木平台沿南侧，上面是折回二层的白色梯段' },
  { n: '1F 展厅 · 西南角休息区', tag: '1F', p: plan6(B6, 11.0, 9.6, 1.78), at: plan6(B6, 4.5, 3.0, 1.6), ref: VF + 'b6_hall_2024.jpg', cap: '2024 跟拍 01:42：木平台上的沙发区在二层楼板下，窗外能看到龙门吊（2023 年这里是健身区）' },
  { n: '1F LED 展厅', tag: '1F', p: plan6(B6, 14.0, 3.2, 1.78), at: plan6(B6, 20.5, 13, 1.9), ref: VF + 'b6_led_hall_2024.jpg', cap: '2024 跟拍 01:47：深灰地面、条形发光顶、东墙黑色 LED 大屏' },
  { n: '1F 东侧影棚（自行车）', tag: '1F', p: plan6(B6, 13.6, 14.2, 1.78), at: plan6(B6, 23, 17.8, 1.3), ref: VF + 'b6_bike_studio_2024.jpg', cap: '2024 跟拍 03:06：东面幕墙外是柱廊和橙色格栅' },
  { n: '楼梯平台 ·「無限進步」', tag: '1F–2F', p: plan6(B6, 3.4, 9.7, 4.31), at: plan6(B6, 1.6, 7.6, 4.45), ref: VF + 'b6_landing_2024.jpg', cap: '2024 跟拍 03:33：平台上的飞镖机和抓娃娃机，西墙上部是立体字' },
  { n: '2F 零食店', tag: '2F', p: plan6(B6, 6.6, 15.0, 5.92), at: plan6(B6, 1.0, 19.6, 5.3), ref: VF + 'b6_snack_2024.jpg', cap: '2024 跟拍 03:52：橡木墙嵌饮料柜，东窗外是格栅' },
  { n: '2F 咖啡吧', tag: '2F', p: plan6(B6, 13.4, 13.5, 5.92), at: plan6(B6, 8.3, 13.5, 5.5), ref: VF + 'b6_coffee_2023.jpg', cap: '2023 探访 07:30：橡木格栅岛台、三盏灰色吊灯、背后橡木搁架' },
  { n: '2F 中庭 · 向北', tag: '2F', p: plan6(B6, 13.87, 9.15, 5.69), at: plan6(B6, 25.54, 13.88, 5.19), ref: VF + 'b6_atrium_2023.jpg', cap: '2023 探访 09:36：木地板、滑梯、右侧 LED 大屏，上面一圈三层夹层（机位为视频反求的真实相机）' },
  { n: '2F 中庭 · 两条滑梯', tag: '2F', p: plan6(B6, 11.37, 8.6, 5.76), at: plan6(B6, 23.77, 10.81, 5.56), ref: VF + 'b6_atrium_slides_2023.jpg', cap: '2023 探访 24:15：一缓一陡两条不锈钢滑梯从三层下来，屋脊下通长灯带（2025 年还在）' },
  { n: '2F 中庭 · LED 大屏', tag: '2F', p: plan6(B6, 16.9, 9.2, 5.45), at: plan6(B6, 16.9, 14.0, 5.6), ref: VF + 'b6_led_2025.jpg', cap: '2025 探访 03:04：东墙上的 LED 大屏（数据监控屏）；左边是两条滑梯和白色台球桌' },
  { n: '2F 西侧工位', tag: '2F', p: plan6(B6, 16.8, 1.6, 5.92), at: plan6(B6, 34, 7.4, 5.2), ref: B6A + 'aqara_3d_model_2F_north_half.jpg', cap: 'Aqara 模型：草坪一侧六排工位' },
  { n: '2F 大会议室 2F-R1', tag: '2F', p: plan6(B6, 9.9, 8.1, 5.92), at: plan6(B6, 5.0, 2.0, 5.3), ref: B6A + 'aqara_3d_model_2F_south_half.jpg', cap: 'Aqara 模型西南角的深色区域；门牌“2F-R1（大会议室）(20)”' },
  { n: '3F 夹层 · 俯瞰中庭', tag: '3F', p: plan6(B6, 12.3, 10.3, 8.69), at: plan6(B6, 26, 10.6, 6.0), ref: VF + 'b6_3F_2023.jpg', cap: '2023 探访 13:33：西侧工位夹层、中庭边的黑框玻璃房（顶上白色空调盒）、滑梯入口、屋脊灯带' },
  { n: '3F 玻璃会议室', tag: '3F', p: plan6(B6, 21.6, 12.6, 8.79), at: plan6(B6, 15.0, 16.2, 8.17), ref: VF + 'b6_3F_meeting_2023.jpg', cap: '2023 探访 13:26：坡屋面下的玻璃会议室' },
  { n: '3F 相机圆龛墙', tag: '3F', p: plan6(B6, 43.9, 15.8, 8.79), at: plan6(B6, 45.6, 12.8, 8.27), ref: B6A + 'aqara_3d_model_2F_overview.jpg', cap: '北段走廊：白色模块 + 发光圆龛（位置为推断）' },
];

// ---------------------------------------------------------------------------------------------------- player
const player = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0, ground: false, mode: 'walk', h: 1.72, r: 0.3 };
const keys = new Set(); let locked = false, dragging = false;
const orbit = new OrbitControls(camera, canvas); orbit.enabled = false; orbit.maxPolarAngle = 1.5; orbit.minDistance = 12; orbit.maxDistance = 520; orbit.enableDamping = true;
function setMode(m) { player.mode = m; orbit.enabled = m === 'orbit'; if (m === 'orbit') { if (document.pointerLockElement) document.exitPointerLock(); const f = new THREE.Vector3(); camera.getWorldDirection(f); orbit.target.copy(camera.position).addScaledVector(f, 60).setY(2); if (camera.position.y < 30) camera.position.y = 70; } else { const f = new THREE.Vector3(); camera.getWorldDirection(f); player.yaw = Math.atan2(-f.x, -f.z); player.pitch = Math.asin(THREE.MathUtils.clamp(f.y, -1, 1)); player.pos.copy(camera.position).y -= player.h; player.vel.set(0, 0, 0); }
  document.querySelectorAll('#mode button').forEach((b) => b.classList.toggle('on', b.dataset.m === m)); canvas.style.cursor = m === 'orbit' ? 'grab' : 'crosshair'; }
function goto(i) { const w = WPS[i]; if (!w) return; safe.copy(w.p).y -= player.h; const d = w.at.clone().sub(w.p); camera.position.copy(w.p); camera.lookAt(w.at); setMode(w.mode || 'walk'); player.pos.copy(w.p).y -= player.h; player.yaw = Math.atan2(-d.x, -d.z); player.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); player.vel.set(0, 0, 0);
  document.querySelectorAll('#wps button').forEach((b, k) => b.classList.toggle('on', k === i)); showRef(w); snap = 4; }
function showRef(w) { const el = $('#ref'); if (!w || !w.ref || !$('#bRef').classList.contains('on')) { el.style.display = 'none'; return; } el.querySelector('img').src = w.ref; el.querySelector('div').textContent = '参考：' + w.cap; el.style.display = 'block'; }
canvas.addEventListener('click', () => { if (player.mode !== 'orbit' && !locked) canvas.requestPointerLock?.(); });
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; });
canvas.addEventListener('mousedown', () => { dragging = true; }); window.addEventListener('mouseup', () => { dragging = false; });
window.addEventListener('mousemove', (e) => { if (player.mode === 'orbit' || !(locked || dragging)) return; const k = locked ? 0.0022 : -0.004; player.yaw -= e.movementX * k; player.pitch = THREE.MathUtils.clamp(player.pitch - e.movementY * k, -1.5, 1.5); });
window.addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; keys.add(e.code);
  if (e.code === 'KeyF') setMode(player.mode === 'walk' ? 'fly' : 'walk'); if (e.code === 'KeyH') document.body.classList.toggle('hide'); if (e.code === 'KeyE') useLift();
  if (e.code === 'Space') e.preventDefault(); });
window.addEventListener('keyup', (e) => keys.delete(e.code)); window.addEventListener('blur', () => keys.clear());

// lifts: a platform that carries whoever stands on it
const lifts = []; for (const b of [B5, B6, B3]) for (const l of b.userData.lifts || []) lifts.push({ ...l, stops: l.stops || [l.y0, l.y1], dir: 1, g: b, y: l.y0, target: l.y0 });
const _lp = new THREE.Vector3();
const inLift = (l, margin = 0) => { _lp.copy(player.pos); l.g.worldToLocal(_lp); return Math.abs(_lp.x - l.x) < l.hx + margin && Math.abs(_lp.z - l.z) < l.hz + margin; };
const nearStop = (l, y) => l.stops.reduce((b, s) => (Math.abs(s - y) < Math.abs(b - y) ? s : b), l.stops[0]);
// E inside the car: next stop (up to the top, then back down). E near the shaft: call the car to this floor.
function useLift() { for (const l of lifts) {
  if (inLift(l) && Math.abs(player.pos.y - l.y) < 0.6) { const i = l.stops.indexOf(nearStop(l, l.target)); if (i >= l.stops.length - 1) l.dir = -1; else if (i <= 0) l.dir = 1; l.target = l.stops[i + l.dir]; return; }
  if (inLift(l, 3.5)) { l.target = nearStop(l, player.pos.y); return; } } }
// the car comes by itself when somebody walks up to the shaft on a floor where it is not waiting
function autoCall() { if (player.mode !== 'walk') return; for (const l of lifts) { if (inLift(l) || !inLift(l, 2.6) || Math.abs(l.target - l.y) > 1e-3) continue; const s = nearStop(l, player.pos.y); if (Math.abs(s - player.pos.y) < 0.6 && Math.abs(s - l.y) > 0.01) l.target = s; } }

const seg = new THREE.Line3(), box = new THREE.Box3(), tp = new THREE.Vector3(), cp = new THREE.Vector3(), fw = new THREE.Vector3(), rt = new THREE.Vector3(), mv = new THREE.Vector3();
const safe = new THREE.Vector3(); let safeT = 0;
function stepPlayer(dt) {
  const px = player.pos.x, pz = player.pos.z, wasIn = lifts.map((l) => inLift(l));
  fw.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)); rt.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  mv.set(0, 0, 0); if (keys.has('KeyW') || keys.has('ArrowUp')) mv.add(fw); if (keys.has('KeyS') || keys.has('ArrowDown')) mv.sub(fw); if (keys.has('KeyD') || keys.has('ArrowRight')) mv.add(rt); if (keys.has('KeyA') || keys.has('ArrowLeft')) mv.sub(rt);
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight');
  if (player.mode === 'fly') {
    if (mv.lengthSq()) { mv.normalize(); const c = Math.cos(player.pitch); mv.set(mv.x * (keys.has('KeyW') || keys.has('KeyS') ? c : 1), 0, mv.z * (keys.has('KeyW') || keys.has('KeyS') ? c : 1)); if (keys.has('KeyW')) mv.y += Math.sin(player.pitch); if (keys.has('KeyS')) mv.y -= Math.sin(player.pitch); }
    if (keys.has('Space')) mv.y += 1; if (keys.has('KeyC')) mv.y -= 1;
    player.pos.addScaledVector(mv, dt * (run ? 42 : 11)); player.pos.y = Math.max(-0.5, player.pos.y); return;
  }
  if (mv.lengthSq()) mv.normalize().multiplyScalar(run ? 6.5 : 2.9);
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
  // ground check a little below the feet keeps contact on stairs and slopes
  if (!player.ground && player.vel.y <= 0) { const hit = bvh.raycastFirst(new THREE.Ray(new THREE.Vector3(player.pos.x, player.pos.y + 0.35, player.pos.z), new THREE.Vector3(0, -1, 0)), THREE.DoubleSide); if (hit && hit.distance < 0.55) { player.pos.y += 0.35 - hit.distance; player.vel.y = 0; player.ground = true; } }
  // shaft doors: nobody steps into a shaft whose car is on another floor
  lifts.forEach((l, i) => { if (!wasIn[i] && inLift(l) && Math.abs(player.pos.y - l.y) > 0.6) { player.pos.x = px; player.pos.z = pz; player.vel.x = player.vel.z = 0; } });
  for (const l of lifts) if (inLift(l) && player.pos.y < l.y + 0.25 && player.pos.y > l.y - 1.2 && player.vel.y <= 0.1) { player.pos.y = l.y; player.vel.y = 0; player.ground = true; }
  // safety net: remember the last place the player stood on; anyone who ends up under the ground goes back there
  if (player.ground && player.pos.y > -0.3) { if ((safeT += dt) > 0.4) { safeT = 0; safe.copy(player.pos); } }
  if (player.pos.y < -2.5) { player.pos.copy(safe).y += 0.05; player.vel.set(0, 0, 0); }
}

// ---------------------------------------------------------------------------------------------------- where am I
const BLD = [{ g: B5, name: '5# STORMCREW', L: 62.3, W: 18, toUV: (x, z) => [31.15 - z, x + 9], floors: [[-1, '1F'], [4.0, '2F']], rooms: ROOMS.b5, ext: [18.69, 18, 43.61, 20.5] }, { g: B6, name: '6# STORMBASE', L: 51, W: 20.6, toUV: (x, z) => [25.5 - z, x + 10.3], floors: [[-1, '1F'], [4.0, '2F'], [7.3, '3F']], rooms: ROOMS.b6, ext: [5.5, 20.6, 12.3, 21.1] }, { g: B3, name: '3# 休闲娱乐楼', L: 34.75, W: 12.6, toUV: (x, z) => [17.375 - x, 6.3 - z], floors: [[-1, '1F'], [4.0, '2F']], rooms: ROOMS.b3, ext: [6.72, 12.6, 31.6, 19.9] }];
const OUT = [[W3(531, 926, 0), 26, '水景橙色格栅廊'], [W3(352, 1026, 0), 16, '龙门吊滨水广场'], [W3(690, 1040, 0), 22, '1# 入口广场 · 折板雨棚'], [W3(540, 1116, 0), 20, '2# 穿孔铝板楼'], [W3(664, 656, 0), 30, '8# 报告厅'], [W3(697, 510, 0), 22, '8# 北侧厂房'], [W3(915, 499, 0), 34, '7# 玉琮白楼'], [W3(930, 780, 0), 34, '4# U 形庭院楼'], [W3(800, 1034, 0), 26, '1# 入口白楼'], [W3(560, 1180, 0), 30, '南入口旗杆广场'], [W3(395, 900, 0), 16, 'STORMBASE 西草坪 · 天幕'], [W3(1155, 717, 0), 16, '室外篮球场'], [W3(780, 600, 0), 14, '中轴大道']];
let indoor = 0, zoneT = 0;
function locate() {
  const p = camera.position; let label = null; indoor = 0;
  for (const b of BLD) { _lp.copy(p); b.g.worldToLocal(_lp); const [u, v] = b.toUV(_lp.x, _lp.z), inMain = u > 0 && u < b.L && v > 0 && v < b.W, inExt = b.ext && u > b.ext[0] && u < b.ext[2] && v > b.ext[1] && v < b.ext[3];
    if ((inMain || inExt) && _lp.y < 12.5) { let f = b.floors[0][1]; for (const [y, n] of b.floors) if (_lp.y - 1.0 > y) f = n; let rn = ''; for (const r of b.rooms[f] || []) if (u >= r[0] && u < r[0] + r[2] && v >= r[1] && v < r[1] + r[3]) { rn = r[4]; break; }
      label = `${b.name} ${f}${rn ? ' · ' + rn : ''}`; indoor = 1; $('#coord').textContent = `平面 u ${u.toFixed(1)} m · v ${v.toFixed(1)} m · 标高 ${(_lp.y - player.h).toFixed(1)} m`; } }
  if (!label) { let best = 1e9; for (const [c, r, n] of OUT) { const d = Math.hypot(p.x - c.x, p.z - c.z); if (d < r && d < best) { best = d; label = n; } } label = label || (p.y > 30 ? '园区上空' : '园区室外'); $('#coord').textContent = `世界 X ${p.x.toFixed(1)}（东） · Z ${p.z.toFixed(1)}（南） · 高 ${p.y.toFixed(1)} m`; }
  $('#zone').textContent = label;
}

// ---------------------------------------------------------------------------------------------------- minimap
const mapC = $('#map canvas'), mctx = mapC.getContext('2d'), mapBg = document.createElement('canvas'); mapBg.width = mapBg.height = 460;
{ const g = mapBg.getContext('2d'); g.drawImage(site.canvas, 0, 0, 460, 460); g.fillStyle = 'rgba(10,12,14,0.25)'; g.fillRect(0, 0, 460, 460); const k = 460 / 329.7, ox = 672 * 0.2575781, oz = 768 * 0.2575781;
  const rect = (grp, hx, hz, col, txt) => { g.save(); g.translate((grp.position.x + ox) * k, (grp.position.z + oz) * k); g.rotate(-grp.rotation.y); g.fillStyle = col; g.fillRect(-hx * k, -hz * k, 2 * hx * k, 2 * hz * k); g.rotate(grp.rotation.y); g.fillStyle = '#fff'; g.font = '700 11px sans-serif'; g.textAlign = 'center'; g.fillText(txt, 0, 4); g.restore(); };
  for (const o of shells.children) { if (o.name === 'old4') rect(o, 17, 8, '#e4e6e2', ''); if (o.name === 'hall8') rect(o, 22.7, 14.4, '#4a5158', '8#'); if (o.name === 'old5N') rect(o, 16.2, 10.8, '#4a5158', ''); if (o.name === 'old6') rect(o, 19.6, 26, '#e4e6e2', ''); }
  const polyW = (px, col) => { g.fillStyle = col; g.beginPath(); px.forEach((p, i) => { const x = p[0] * (460 / 1280), y = p[1] * (460 / 1280); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.fill(); };
  polyW([[828, 674], [1046, 682], [1044, 738], [884, 732], [880, 808], [1004, 854], [986, 912], [822, 862]], '#e4e6e2'); polyW([[770, 940], [714, 986], [792, 1126], [888, 1070]], '#e4e6e2'); polyW([[722, 996], [666, 1012], [660, 1054], [732, 1024]], '#D94E1F');
  rect(B5, 9, 31.15, '#3f464c', '5#'); rect(B6, 10.3, 25.5, '#3f464c', '6#'); rect(B3, 19.05, 7.75, '#3f464c', '3#'); }
function drawMap() { mctx.drawImage(mapBg, 0, 0); const k = 460 / 329.7, x = (camera.position.x + 672 * 0.2575781) * k, y = (camera.position.z + 768 * 0.2575781) * k, f = new THREE.Vector3(); camera.getWorldDirection(f); const a = Math.atan2(f.z, f.x);
  mctx.save(); mctx.translate(x, y); mctx.rotate(a); mctx.fillStyle = 'rgba(217,78,31,0.28)'; mctx.beginPath(); mctx.moveTo(0, 0); mctx.arc(0, 0, 46, -0.5, 0.5); mctx.fill(); mctx.fillStyle = '#fff'; mctx.strokeStyle = '#D94E1F'; mctx.lineWidth = 3; mctx.beginPath(); mctx.arc(0, 0, 6, 0, 7); mctx.fill(); mctx.stroke(); mctx.restore(); }
mapC.addEventListener('click', (e) => { const r = mapC.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 329.7 - 672 * 0.2575781, z = ((e.clientY - r.top) / r.height) * 329.7 - 768 * 0.2575781; if (player.mode === 'orbit') { orbit.target.set(x, 2, z); return; } player.pos.set(x, player.mode === 'fly' ? Math.max(player.pos.y, 2) : 0.6, z); player.vel.set(0, 0, 0); });

// ---------------------------------------------------------------------------------------------------- interface
WPS.forEach((w, i) => { const b = document.createElement('button'); b.innerHTML = `${w.n}<span>${w.tag}</span>`; b.onclick = () => goto(i); $('#wps').appendChild(b); });
document.querySelectorAll('#tod button').forEach((b) => (b.onclick = () => applyTod(b.dataset.t)));
document.querySelectorAll('#mode button').forEach((b) => (b.onclick = () => setMode(b.dataset.m)));
$('#bRef').onclick = (e) => { e.target.classList.toggle('on'); const i = [...document.querySelectorAll('#wps button')].findIndex((b) => b.classList.contains('on')); showRef(WPS[i]); };
$('#bHud').onclick = () => document.body.classList.toggle('hide');
const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100), cuts = [null, 9.7, 6.95, 3.55], cutN = ['掀屋顶', '看 3F', '看 2F', '看 1F']; let cutI = 0;
$('#bRoof').onclick = (e) => { cutI = (cutI + 1) % cuts.length; const c = cuts[cutI]; renderer.clippingPlanes = c ? [clip] : []; if (c) clip.constant = c; e.target.textContent = cutN[cutI]; e.target.classList.toggle('on', !!c); };
if (Q.get('hud') === '0') document.body.classList.add('hide');

// ---------------------------------------------------------------------------------------------------- go
await setLoad('捕捉环境反射…', 94);
applyTod(tod); refreshEnv(); refreshEnv(); envDirty = 0;
goto(+(Q.get('wp') ?? 2));
if (Q.get('cut')) { clip.constant = +Q.get('cut'); renderer.clippingPlanes = [clip]; }
const pool = shells.userData.pool, clock = new THREE.Clock(); let frame = 0, hintT = 0;
function tick() {
  const dt = Math.min(0.05, clock.getDelta()), time = clock.elapsedTime; frame++;
  if (player.mode === 'orbit') orbit.update(); else { stepPlayer(dt); camera.position.set(player.pos.x, player.pos.y + player.h, player.pos.z); camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ'); }
  for (const l of lifts) { const d = l.target - l.y; if (Math.abs(d) > 1e-3) l.y += Math.sign(d) * Math.min(Math.abs(d), dt * 1.5); l.node.position.y = l.y; }
  // depth precision: indoors the near plane has to be 14 cm, but from the air that leaves too few depth steps at 300 m and the
  // PV panels start to fight the roofs under them (dark flicker). Nothing is close to the lens up there, so the near plane rises with height.
  { const nr = THREE.MathUtils.clamp(0.14 + Math.max(0, camera.position.y - 22) * 0.045, 0.14, 6); if (Math.abs(nr - camera.near) > 0.004) { camera.near = nr; camera.updateProjectionMatrix(); } }
  // the sun's shadow map follows the viewer; it widens when the camera is high
  const S = THREE.MathUtils.clamp(camera.position.y * 2.2, 60, 210), c = sun.shadow.camera;
  if (c.right !== S) { c.left = -S; c.right = S; c.top = S; c.bottom = -S; c.near = 1; c.far = 900; c.updateProjectionMatrix(); sun.shadow.bias = -0.00012 * (S / 60) - 0.0003; }
  const tx = (2 * S) / 4096 * 8, fx = new THREE.Vector3(); camera.getWorldDirection(fx); const cx = Math.round((camera.position.x + fx.x * S * 0.45) / tx) * tx, cz = Math.round((camera.position.z + fx.z * S * 0.45) / tx) * tx;
  sun.target.position.set(cx, 0, cz); sun.position.set(cx, 0, cz).addScaledVector(SUN_TO, 420); sun.target.updateMatrixWorld();
  sky.position.copy(camera.position); skyU.uT.value = time;
  if (pool) pool.visible = camera.position.y > 0.2 && camera.position.distanceTo(alley.position) < 160;
  if (frame % 6 === 0) { locate(); drawMap(); autoCall(); const near = lifts.some((l) => inLift(l, 3.5)) && player.mode === 'walk'; $('#hint').style.display = near ? 'block' : 'none'; if (near) $('#hint').textContent = '按 E 呼叫 / 乘坐电梯'; void hintT; }
  if (frame % 4 === 0 || snap) measure(); if (snap) { exposure = meter; snap--; } else exposure = THREE.MathUtils.damp(exposure, meter, 2.6, dt);
  if (envDirty && --envDirty === 0) refreshEnv();
  draw(time);
}
exposure = meter = TOD[tod].exp; snap = 4; locate();
renderer.setAnimationLoop(tick);
tick(); tick();
$('#load').style.opacity = 0; setTimeout(() => ($('#load').style.display = 'none'), 700);
window.READY = true;
window.__scene = scene; window.__api = { step: (n, k = []) => { const old = [...keys]; keys.clear(); k.forEach((c) => keys.add(c)); for (let i = 0; i < n; i++) stepPlayer(1 / 60); keys.clear(); old.forEach((c) => keys.add(c)); }, ortho: (cx, cz, size) => { if (!size) { viewCam = null; scene.fog.density = TOD[tod].dens; sky.visible = true; return; } const o = new THREE.OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 1, 900); o.position.set(cx, 400, cz); o.up.set(0, 0, -1); o.lookAt(cx, 0, cz); o.updateMatrixWorld(); viewCam = o; scene.fog.density = 0; sky.visible = false; if (pool) pool.visible = false; }, p5: (u, v, y) => plan5(B5, u, v, y), p6: (u, v, y) => plan6(B6, u, v, y), p3: (u, v, y) => plan3(B3, u, v, y), GI, sun, goto, applyTod, setMode, camera, player, WPS, setCam: (p, at) => { setMode('fly'); const d = new THREE.Vector3(...at).sub(new THREE.Vector3(...p)); player.pos.set(p[0], p[1] - player.h, p[2]); player.yaw = Math.atan2(-d.x, -d.z); player.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); } };
