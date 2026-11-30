// 飓风谷 2 (v9) — the storm Tim arrives in. One dial (0 = the island's afternoon, 1 = storm) drives the whole look:
//   * the sky's palette goes slate, the sun drops to a dim glow, the painted clouds dim, fog thickens;
//   * a low ceiling of dark cumulus rolls in over the campus (a second cloud deck, see cloudsea.js);
//   * wind-driven rain round the camera, brighter where it crosses a searchlight beam;
//   * lightning: a fractal main channel from the cloud base with thinner forks peeling off downward, a white-hot core in
//     a violet corona, a different shape every strike, two or three flickers, the cloud lit from inside round it, the whole
//     scene lifted for an instant without blowing out;
//   * a searchlight: a soft cone of light from wherever it is mounted.
import * as THREE from 'three';
import { U, ENV } from '../core/ctx.js';
import { LAY } from './world/index.js';
import { LIT } from './world/stormbase.js';
import { createCloudSea } from './cloudsea.js';

const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const STORM = { sunColor: [0.5, 0.56, 0.72], zenith: [0.010, 0.013, 0.024], mid: [0.026, 0.034, 0.055], horizon: [0.085, 0.105, 0.14], halo: [0.2, 0.22, 0.27], ambSky: [0.20, 0.25, 0.36], ambGround: [0.07, 0.075, 0.085], fog: [5.2e-4, 1 / 420] };
// v10 (user: 结尾参考2 — the real drone flies at low sun): golden hour as a second dial on top of the weather. The sun drops to the
// west-south-west and goes amber, the horizon warms, the zenith deepens, shadows run long (the static ground shadow is re-baked).
const DUSK = { sunColor: [3.7, 2.1, 0.98], zenith: [0.035, 0.085, 0.30], mid: [0.20, 0.27, 0.50], horizon: [0.98, 0.62, 0.34], halo: [1.55, 0.78, 0.30], ambSky: [0.34, 0.40, 0.62], ambGround: [0.22, 0.17, 0.11], fog: [2.1e-4, 1 / 420] };
const DUSK_SUN = new THREE.Vector3(-0.42, 0.25, -0.87).normalize();   // from the west (−z) and a little south (−x), 14° up
const KEYS = [['sunColor', 'uSunColor'], ['zenith', 'uSkyZenith'], ['mid', 'uSkyMid'], ['horizon', 'uSkyHorizon'], ['halo', 'uSunHalo'], ['ambSky', 'uAmbSky'], ['ambGround', 'uAmbGround']];

export function createStorm(G) {
  const Y = LAY.plateau.y, A = ENV.afternoon, scene = G.scene, W = G.world;
  const st = { k: 0, target: 0, rate: 0.6, rain: 0, rainTarget: 0, flash: 0, bolts: [], t: 0, spot: { on: 0, apex: new THREE.Vector3(), dir: new THREE.Vector3(0, -1, 0), len: 90, cos: Math.cos(0.11), col: new THREE.Vector3(9, 8.2, 6.4) } };
  const base = { sun: W.sunLight.intensity, hemi: W.hemi.intensity, sunC: W.sunLight.color.clone(), skyC: W.hemi.color.clone(), gndC: W.hemi.groundColor.clone(), gi: LIT.gi, amb: LIT.amb, exposure: G.E.pipeline.params.exposure, rays: G.E.pipeline.params.rays };
  // ---- the ceiling: dark cumulus over the whole campus, low enough to come down out of
  const ceil = createCloudSea(G, { center: [80, -150], radius: 760, hole: { x: 80, z: -150, r: 0 }, base: 118, thick: 70, step: 120, cover: 0.9, dark: 1, whiteout: 0.9 });
  ceil.mat.uniforms.uA.value = 0;

  // ---- rain: streaks in a box that travels with the camera
  const NR = 7000, BOX = new THREE.Vector3(70, 46, 70);
  const rg = new THREE.InstancedBufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); rg.setIndex([0, 1, 2, 0, 2, 3]);
  const seed = new Float32Array(NR * 4); for (let i = 0; i < NR * 4; i++) seed[i] = Math.random(); rg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); rg.instanceCount = NR;
  const rainMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uBox: { value: BOX }, uVel: { value: new THREE.Vector3(7, -34, 3) }, uA: { value: 0 }, uAmb: U.uAmbSky, uFlash: { value: 0 },
      uSpot: { value: st.spot.apex }, uSpotDir: { value: st.spot.dir }, uSpotP: { value: new THREE.Vector4(st.spot.cos, 0, st.spot.len, 0) }, uSpotCol: { value: st.spot.col } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float uTime; uniform vec3 uCam, uBox, uVel; varying float vA; varying vec3 vP; varying vec2 vQ;
      void main(){
        vec3 b = aSeed.xyz * uBox + uVel * (uTime * (0.82 + 0.36 * aSeed.w));
        vec3 p = uCam + mod(b - uCam, uBox) - uBox * 0.5;
        vec3 v = normalize(uVel), toC = normalize(p - uCam), side = normalize(cross(v, toC));
        float d = length(p - uCam), len = 0.9 + 1.5 * aSeed.w, wd = 0.006 + d * 0.00065;
        vec3 w = p + side * position.x * wd - v * position.y * len; vP = w; vQ = position.xy;
        vA = smoothstep(1.2, 5.0, d) * (1.0 - smoothstep(uBox.x * 0.36, uBox.x * 0.5, d));
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */`
      precision highp float; uniform float uA, uFlash; uniform vec3 uAmb, uSpot, uSpotDir, uSpotCol; uniform vec4 uSpotP; varying float vA; varying vec3 vP; varying vec2 vQ;
      void main(){
        float edge = (1.0 - abs(vQ.x)) * smoothstep(0.0, 0.25, vQ.y) * smoothstep(1.0, 0.6, vQ.y);
        vec3 col = uAmb * 1.4 + vec3(0.7, 0.8, 1.0) * uFlash * 0.7;
        if (uSpotP.y > 0.0) { vec3 r = vP - uSpot; float l = length(r), c = dot(r / max(l, 1e-3), uSpotDir); float cone = smoothstep(uSpotP.x - 0.004, uSpotP.x + 0.006, c) * (1.0 - smoothstep(uSpotP.z * 0.75, uSpotP.z, l)); col += min(uSpotCol * cone * uSpotP.y * (1.5 / (1.0 + l * 0.04)) * smoothstep(3.0, 16.0, l), vec3(5.0)); }   // lit where it crosses the beam; capped — hundreds of streaks pile up near the lamp and the bloom would turn them into a white disc
        gl_FragColor = vec4(col * edge * vA * uA * 0.5, 1.0);
      }` });
  const rain = new THREE.Mesh(rg, rainMat); rain.frustumCulled = false; rain.renderOrder = 890; rain.visible = false; scene.add(rain);

  // ---- the searchlight: a soft cone (seen through its middle it is bright, at its edges it is gone), dust and rain drifting down it
  const cg = new THREE.CylinderGeometry(1, 0.03, 1, 48, 1, true); cg.rotateX(Math.PI / 2); cg.translate(0, 0, 0.5);   // apex at the origin, opening along +z
  const coneMat = (k, pw) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uC: { value: new THREE.Vector3(1, 0.93, 0.76).multiplyScalar(k) }, uA: { value: 0 }, uTime: U.uTime, uP: { value: pw } },
    vertexShader: 'varying vec3 vN, vV; varying float vZ; void main() { vZ = position.z; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uC; uniform float uA, uTime, uP; varying vec3 vN, vV; varying float vZ; void main() { float f = abs(dot(normalize(vN), normalize(vV))); float fall = mix(1.0, 0.16, vZ) * smoothstep(0.0, 0.015, vZ) * (1.0 - smoothstep(0.82, 1.0, vZ)); float dust = 0.82 + 0.18 * sin(vZ * 70.0 - uTime * 9.0) * sin(vZ * 23.0 + uTime * 3.1); gl_FragColor = vec4(uC * pow(f, uP) * fall * dust * uA, 1.0); }' });
  const coneA = new THREE.Mesh(cg, coneMat(3.0, 2.6)), coneB = new THREE.Mesh(cg, coneMat(0.32, 1.5));
  for (const m of [coneA, coneB]) { m.frustumCulled = false; m.renderOrder = 892; m.visible = false; scene.add(m); }
  // the lamp itself: a hot core, a halo and a four-point star, sized with distance (the bloom pass does the rest)
  const lampMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, fog: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 }, uC: { value: new THREE.Vector3(1, 0.94, 0.8) } },
    vertexShader: 'varying vec2 vQ; uniform float uS; void main(){ vQ = position.xy; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); float s = length(vec3(modelMatrix[0])); mv.xy += position.xy * s; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec2 vQ; uniform float uA; uniform vec3 uC; void main(){ float r = length(vQ); float core = exp(-r * r * 160.0) * 8.0, halo = exp(-r * 7.0) * 0.3; float star = (exp(-abs(vQ.x) * 60.0) * exp(-abs(vQ.y) * 4.0) + exp(-abs(vQ.y) * 60.0) * exp(-abs(vQ.x) * 4.0)) * 2.2; gl_FragColor = vec4(uC * (core + halo + star) * uA * (1.0 - smoothstep(0.8, 1.0, r)), 1.0); }' });
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lampMat); lamp.frustumCulled = false; lamp.renderOrder = 893; lamp.visible = false; scene.add(lamp);

  // ---- lightning
  const boltMat = (k, corona) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uA: { value: 0 }, uC: { value: corona ? new THREE.Vector3(0.5, 0.36, 1.0).multiplyScalar(k) : new THREE.Vector3(1.0, 0.97, 1.0).multiplyScalar(k) }, uCam: U.uCamPos, uSoft: { value: corona ? 1 : 0 } },
    vertexShader: 'attribute vec3 aDir; attribute vec2 aSide; uniform vec3 uCam; varying float vS, vW; void main(){ vec3 toC = normalize(uCam - position); vec3 n = normalize(cross(aDir, toC)); float d = distance(uCam, position); float w = aSide.y * (1.0 + d * 0.004); vS = aSide.x; vW = aSide.y; gl_Position = projectionMatrix * viewMatrix * vec4(position + n * aSide.x * w, 1.0); }',
    fragmentShader: 'uniform float uA, uSoft; uniform vec3 uC; varying float vS; void main(){ float a = 1.0 - abs(vS); a = mix(smoothstep(0.0, 0.5, a), a * a * a, uSoft); gl_FragColor = vec4(uC * a * uA, 1.0); }' });
  // midpoint displacement: a different shape every strike
  function channel(a, b, gens, sway, rnd) { let pts = [a.clone(), b.clone()]; const up = new THREE.Vector3(0, 1, 0), ax = new THREE.Vector3(), o = new THREE.Vector3();
    for (let g = 0; g < gens; g++) { const out = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1], m = p.clone().add(q).multiplyScalar(0.5), len = p.distanceTo(q);
        ax.copy(q).sub(p).normalize(); o.set(rnd() - 0.5, (rnd() - 0.5) * 0.35, rnd() - 0.5); o.addScaledVector(ax, -o.dot(ax)).normalize(); m.addScaledVector(o, len * sway * (0.45 + rnd() * 0.75)); out.push(m, q); } pts = out; }
    return pts; }
  function ribbon(lines, width) { const pos = [], dir = [], side = [], idx = []; let n = 0;
    for (const { pts, w } of lines) { for (let i = 0; i < pts.length; i++) { const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = b.clone().sub(a).normalize(), taper = w * (1 - 0.55 * i / (pts.length - 1));
        for (const s of [-1, 1]) { pos.push(p.x, p.y, p.z); dir.push(d.x, d.y, d.z); side.push(s, width * taper); } if (i < pts.length - 1) { const k = n + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } n += pts.length * 2; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 3)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 2)); g.setIndex(idx); return g; }
  let rs = 1; const rnd = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
  /** A strike from `from` (in the cloud) to `to`. opt: seed, power (1), forks (4) */
  st.strike = (from, to, opt = {}) => {
    rs = (opt.seed ?? Math.floor(Math.random() * 1e9)) >>> 0 || 1;
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), main = channel(a, b, 7, 0.2, rnd), lines = [{ pts: main, w: 1 }], L = a.distanceTo(b);
    const nf = opt.forks ?? 4; for (let f = 0; f < nf; f++) { const i = Math.floor((0.12 + 0.6 * rnd()) * main.length), p = main[i], out = new THREE.Vector3(rnd() - 0.5, -0.55 - rnd() * 0.5, rnd() - 0.5).normalize(), e = p.clone().addScaledVector(out, L * (0.16 + 0.24 * rnd()));
      const br = channel(p, e, 5, 0.24, rnd); lines.push({ pts: br, w: 0.42 }); if (rnd() < 0.5) { const j = Math.floor(br.length * 0.5), e2 = br[j].clone().addScaledVector(new THREE.Vector3(rnd() - 0.5, -0.7, rnd() - 0.5).normalize(), L * 0.1); lines.push({ pts: channel(br[j], e2, 4, 0.26, rnd), w: 0.22 }); } }
    const core = new THREE.Mesh(ribbon(lines, 0.3), boltMat(16, false)), corona = new THREE.Mesh(ribbon(lines, 2.6), boltMat(1.1, true));
    for (const m of [corona, core]) { m.frustumCulled = false; m.renderOrder = 895; scene.add(m); }
    // two or three flickers: [start, length, level]
    const pulses = [[0, 0.07, 1], [0.11, 0.05, 0.55], [0.2, 0.16, 0.85]]; if (rnd() < 0.5) pulses.push([0.42, 0.07, 0.4]);
    st.bolts.push({ core, corona, t: 0, pulses, power: opt.power ?? 1, top: a.clone(), mid: a.clone().lerp(b, 0.35), end: b.clone() });
    return st;
  };
  const env = (bolt) => { let e = 0; for (const [t0, len, lv] of bolt.pulses) { const x = (bolt.t - t0) / len; if (x >= 0 && x < 1) e = Math.max(e, lv * (x < 0.15 ? x / 0.15 : Math.pow(1 - (x - 0.15) / 0.85, 1.6))); } return e * bolt.power; };

  st.set = (k, secs = 2.2) => { st.target = clamp(k); st.rate = 1 / Math.max(0.01, secs); };
  st.setRain = (k) => { st.rainTarget = clamp(k); };
  const sun0 = U.uSunDir.value.clone(); st.dusk = 0;
  st.setDusk = (k, dir = null) => { st.dusk = clamp(k); if (dir) U.uSunDir.value.set(dir[0], dir[1], dir[2]).normalize(); else U.uSunDir.value.copy(sun0).lerp(DUSK_SUN, st.dusk).normalize(); /* dir: a sun direction of your own (the roof run flies into it, like the real drone) */ if (G.E.ground && W.casters) G.E.ground.bakeShadow(W.casters); st.update(0); };
  /** searchlight: apex and aim point in the world, strength 0..1 */
  st.searchlight = (apex, aim, on = 1, len = 90, half = 0.11) => { st.spot.apex.copy(apex); st.spot.dir.copy(aim).sub(apex).normalize(); st.spot.on = on; st.spot.len = len; st.spot.cos = Math.cos(half); st.spot.half = half; };
  const tmp = new THREE.Vector3();
  /** simulation: call every step */
  st.update = (dt, raw = dt) => {   // raw: unscaled time — a bolt does not hang in the sky because the game went into slow motion
    st.t += dt; if (st.k !== st.target) st.k = st.k < st.target ? Math.min(st.target, st.k + dt * st.rate) : Math.max(st.target, st.k - dt * st.rate);
    st.rain += (st.rainTarget - st.rain) * Math.min(1, dt * 1.6);
    let fl = 0, top = null;
    for (const b of st.bolts) { b.t += raw; const e = env(b); b.core.material.uniforms.uA.value = e; b.corona.material.uniforms.uA.value = e; if (e > fl) { fl = e; top = b; } }
    for (let i = st.bolts.length - 1; i >= 0; i--) { const b = st.bolts[i]; if (b.t > 0.7) { for (const m of [b.core, b.corona]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } st.bolts.splice(i, 1); } }
    st.flash = fl; st.flashAt = top;
    const k = st.k, e = k * k * (3 - 2 * k), f = fl;
    for (const [a, u] of KEYS) { const v = U[u].value, A0 = A[a], S0 = STORM[a]; v.set(lerp(A0[0], S0[0], e), lerp(A0[1], S0[1], e), lerp(A0[2], S0[2], e)); }
    U.uFog.value.x = lerp(A.fog[0], STORM.fog[0], e);
    const dk = st.dusk * (1 - e); if (dk > 0) { for (const [a, u] of KEYS) { const v = U[u].value, D0 = DUSK[a]; v.set(lerp(v.x, D0[0], dk), lerp(v.y, D0[1], dk), lerp(v.z, D0[2], dk)); } U.uFog.value.x = lerp(U.uFog.value.x, DUSK.fog[0], dk); }
    // the flash lifts the whole scene for an instant, cold and never to white
    U.uAmbSky.value.x += 0.2 * f; U.uAmbSky.value.y += 0.23 * f; U.uAmbSky.value.z += 0.32 * f;
    U.uCloudDim.value = lerp(1, 0.2, e) + f * 0.12;
    W.sunLight.intensity = base.sun * lerp(1, 0.2, e); W.sunLight.color.copy(base.sunC).lerp(tmpC.setRGB(0.6, 0.7, 1.0), e);
    W.hemi.intensity = base.hemi * (lerp(1, 0.5, e) + f * 0.4); W.hemi.color.copy(base.skyC).lerp(tmpC.setRGB(0.5, 0.62, 0.9), e * 0.8); W.hemi.groundColor.copy(base.gndC).lerp(tmpC.setRGB(0.2, 0.22, 0.26), e * 0.8);
    if (dk > 0) { W.sunLight.color.lerp(tmpC.setRGB(1.0, 0.63, 0.34), dk); W.sunLight.intensity *= lerp(1, 1.25, dk); W.hemi.color.lerp(tmpC.setRGB(0.6, 0.62, 0.92), dk * 0.7); W.hemi.groundColor.lerp(tmpC.setRGB(0.44, 0.31, 0.2), dk * 0.7); W.hemi.intensity *= lerp(1, 0.7, dk); }
    if (LIT.uniform) LIT.uniform.value = base.gi * (lerp(1, 0.62, e) + f * 0.16) * lerp(1, 0.8, dk);
    G.E.pipeline.params.rays = base.rays * (1 - e); G.E.pipeline.params.exposure = base.exposure * lerp(1, 1.5, e);
    ceil.mat.uniforms.uA.value = e; if (e > 0.002 !== ceil.on) ceil.show(e > 0.002);
  };
  const tmpC = new THREE.Color();
  /** per drawn frame, with the camera that draws it */
  st.frame = (cam, dt) => {
    ceil.update(cam, dt);
    const fa = st.flashAt; if (fa && st.flash > 0) { tmp.copy(fa.mid).sub(cam.position).normalize(); U.uBolt.value.set(tmp.x, tmp.y, tmp.z, st.flash * 0.4); ceil.mat.uniforms.uFlash.value.set(fa.mid.x, fa.top.y, fa.mid.z, st.flash * 0.42); } else { U.uBolt.value.w = 0; ceil.mat.uniforms.uFlash.value.w = 0; }
    const ra = st.rain; rain.visible = ra > 0.004; if (rain.visible) { const u = rainMat.uniforms; u.uTime.value = st.t; u.uCam.value.copy(cam.position); u.uA.value = ra; u.uFlash.value = st.flash; u.uSpotP.value.set(st.spot.cos, st.spot.on, st.spot.len, 0); }
    const so = st.spot.on; coneA.visible = coneB.visible = lamp.visible = so > 0.004;
    if (so > 0.004) { const r = Math.tan(st.spot.half || 0.11) * st.spot.len; for (const [m, kk] of [[coneA, 1], [coneB, 1.7]]) { m.position.copy(st.spot.apex); m.lookAt(tmp.copy(st.spot.apex).add(st.spot.dir)); m.scale.set(r * kk, r * kk, st.spot.len); m.material.uniforms.uA.value = so * (0.55 + 0.45 * st.k); }
      // looking into it dazzles
      lamp.position.copy(st.spot.apex); tmp.copy(cam.position).sub(st.spot.apex); const d = tmp.length(), into = Math.max(0, tmp.normalize().dot(st.spot.dir)); lamp.scale.setScalar(Math.max(1.0, d * 0.07) * (1 + 1.5 * Math.pow(into, 24))); lampMat.uniforms.uA.value = so * (0.3 + 1.1 * Math.pow(into, 10));
      // seen from inside (or straight down its axis) the cone would be a flat disc of fog: it thins out and the lamp's glare takes over
      const halo = Math.atan(Math.tan(st.spot.half || 0.11) * 1.7), ang = Math.acos(Math.min(1, into)), thin = 0.05 + 0.95 * clamp((ang - halo * 0.95) / (halo * 0.7)); coneA.material.uniforms.uA.value *= thin; coneB.material.uniforms.uA.value *= thin; }
  };
  st.ceil = ceil; st.rainMesh = rain;
  return st;
}
