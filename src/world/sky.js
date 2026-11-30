// Sky dome and clouds, after the style reference: a cobalt-to-cyan gradient, a hot sun with a wide glow, and
// cumulus built from lumpy puffs shaded in four painted tones (white, sunlit cream, pale blue, blue shade).
import * as THREE from '../../vendor/three.module.js';
import { PAL } from '../config.js';
import { mulberry, noise2, TAU } from '../util.js';
import { riverX } from './terrain.js';

export function buildSky(G) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { cTop: { value: new THREE.Color(PAL.skyTop) }, cMid: { value: new THREE.Color(PAL.skyMid) }, cHor: { value: new THREE.Color(PAL.skyHorizon) }, cSun: { value: new THREE.Color(PAL.sunGlow) }, sunDir: { value: G.sun } },
    vertexShader: `varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 cTop, cMid, cHor, cSun, sunDir; varying vec3 vDir;
      float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 d = normalize(vDir); float h = d.y;
        vec3 c = mix(cHor, cMid, smoothstep(-0.02, 0.3, h)); c = mix(c, cTop, smoothstep(0.22, 0.85, h));
        // thin brushed cirrus high up
        float ci = vn(vec2(atan(d.z, d.x) * 5.0 + h * 3.0, h * 26.0)) * vn(vec2(atan(d.z, d.x) * 13.0, h * 9.0 + 4.0));
        c = mix(c, vec3(1.0), smoothstep(0.42, 0.75, ci) * smoothstep(0.25, 0.6, h) * 0.32);
        float s = max(dot(d, sunDir), 0.0);
        c += cSun * (pow(s, 4.0) * 0.2 + pow(s, 28.0) * 0.32 + pow(s, 220.0) * 0.8);
        c = mix(c, vec3(1.0, 0.99, 0.94), smoothstep(0.9986, 0.9992, s));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), mat);
  mesh.scale.setScalar(1500); mesh.renderOrder = -10; mesh.frustumCulled = false; mesh.name = 'sky';
  return mesh;
}

function cloudMaterial(G) {
  return new THREE.ShaderMaterial({
    uniforms: { cLit: { value: new THREE.Color(PAL.cloudLit) }, cWarm: { value: new THREE.Color(PAL.cloudWarm) }, cMid: { value: new THREE.Color(PAL.cloudMid) }, cSh: { value: new THREE.Color(PAL.cloudShade) }, cFog: { value: new THREE.Color(PAL.skyHorizon) }, sunDir: { value: G.sun } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vD; varying float vB; varying vec3 vO;
      float h3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      void main() {
        mat4 im = instanceMatrix; vec3 seed = im[3].xyz * 0.013;
        // lumps: push the sphere in and out so the silhouette billows; flatten the underside
        float b = n3(position * 2.6 + seed) * 0.6 + n3(position * 5.3 + seed * 2.0) * 0.4;
        vec3 p = position * (0.8 + 0.4 * b); if (p.y < 0.0) p.y *= 0.72;
        vec3 sc = vec3(dot(im[0].xyz, im[0].xyz), dot(im[1].xyz, im[1].xyz), dot(im[2].xyz, im[2].xyz));
        vN = normalize(mat3(modelMatrix) * (mat3(im) * (normalize(position + (b - 0.5) * position * 0.6) / sc)));
        vec4 wp = modelMatrix * im * vec4(p, 1.0); vV = normalize(cameraPosition - wp.xyz); vB = b; vO = position * 6.0 + seed * 3.0;
        vec4 mv = viewMatrix * wp; vD = -mv.z; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 cLit, cWarm, cMid, cSh, cFog, sunDir; varying vec3 vN; varying vec3 vV; varying float vD; varying float vB; varying vec3 vO;
      float h3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      void main() {
        // brush-like breakup of the tone edges: two octaves of noise in the puff's own space
        float br = n3(vO) * 0.6 + n3(vO * 2.3) * 0.4;
        vec3 n = normalize(vN); float l = dot(n, sunDir) * 0.72 + n.y * 0.28 + (vB - 0.5) * 0.25 + (br - 0.5) * 0.4;
        vec3 c = mix(cSh, cMid, smoothstep(-0.26, -0.16, l)); c = mix(c, cLit, smoothstep(0.02, 0.12, l)); c = mix(c, cWarm, smoothstep(0.62, 0.74, l) * 0.55);
        // sunlit rim, as when the sun sits behind the edge of a cloud
        float rim = pow(1.0 - max(dot(n, vV), 0.0), 2.5) * max(dot(-vV, sunDir) * 0.5 + 0.5, 0.0);
        c = mix(c, cWarm * 1.05, smoothstep(0.35, 0.6, rim) * 0.6);
        c = mix(c, cFog, smoothstep(600.0, 1600.0, vD) * 0.5);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

export function buildClouds(G) {
  const Q = G.Q, rnd = mulberry(2024), geo = new THREE.IcosahedronGeometry(1, Q.cloudDetail);
  geo.setAttribute('normal', geo.attributes.position.clone());
  const mat = cloudMaterial(G), sea = [], high = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const puff = (list, x, y, z, sx, sy, sz) => { e.set(0, rnd() * TAU, 0); list.push(m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e), new THREE.Vector3(sx, sy, sz)).clone()); };
  // the sea: billows around the rim, thicker and higher further out
  const nSea = Math.round(Q.clouds * 0.62);
  for (let i = 0; sea.length < nSea - 32; i++) {
    const a = rnd() * TAU, r = 255 + Math.pow(rnd(), 0.85) * 560, x = Math.cos(a) * r, z = Math.sin(a) * r * 1.3;
    const y = 62 + noise2(x * 0.004, z * 0.004) * 22 + (r - 255) * 0.012, s = 34 + rnd() * 40;
    puff(sea, x, y, z, s, s * (0.62 + rnd() * 0.16), s * (0.85 + rnd() * 0.3));
    // smaller billows heaped on top and round the sides: the cauliflower outline of cumulus
    const n = 3 + (rnd() < 0.5 ? 1 : 0);
    for (let k = 0; k < n; k++) { const t = s * (0.34 + rnd() * 0.26), b = rnd() * TAU, d = s * (0.3 + rnd() * 0.55); puff(sea, x + Math.cos(b) * d, y + s * (0.12 + rnd() * 0.3), z + Math.sin(b) * d, t, t * (0.85 + rnd() * 0.15), t); }
  }
  for (const sgn of [-1, 1]) for (let i = 0; i < 16; i++) {
    const z = sgn * (330 + rnd() * 300), s = 22 + rnd() * 30;
    puff(sea, riverX(z) + (rnd() - 0.5) * 120, 6 + rnd() * 34 + (Math.abs(z) - 330) * 0.05, z, s, s * 0.55, s);
  }
  // thunderheads: tall towers of cumulus standing behind the mountains, the big shapes of the sky
  const nHigh = Q.clouds - sea.length, towers = [[-0.5, 640, 1.0], [0.55, 700, 1.25], [1.9, 620, 0.9], [2.9, 680, 1.15], [4.1, 650, 1.0], [5.2, 700, 0.85]];
  const per = Math.floor(nHigh * 0.7 / towers.length);
  for (const [a, r, k] of towers) {
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    for (let i = 0; i < per; i++) {
      const t = i / per, lvl = Math.pow(t, 0.8), spread = (150 - 95 * lvl) * k, s = (62 - 30 * lvl) * k * (0.75 + rnd() * 0.5), b = rnd() * TAU, d = Math.sqrt(rnd()) * spread;
      puff(high, cx + Math.cos(b) * d, 120 + lvl * 330 * k + (rnd() - 0.5) * 24, cz + Math.sin(b) * d, s, s * (0.8 + rnd() * 0.2), s);
    }
  }
  // and a few small fair-weather puffs drifting over the valley
  while (high.length < nHigh) { const a = rnd() * TAU, r = 120 + rnd() * 420, cx = Math.cos(a) * r, cz = Math.sin(a) * r, cy = 190 + rnd() * 90, S = 14 + rnd() * 16; for (let k = 0; k < 4 && high.length < nHigh; k++) puff(high, cx + (k - 1.5) * S * 0.9, cy + (rnd() - 0.5) * 5, cz + (rnd() - 0.5) * S, S * (0.7 + rnd() * 0.5), S * 0.6, S * 0.8); }
  const mk = (list, name) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((x, i) => im.setMatrixAt(i, x)); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.name = name; im.userData.full = list.length; return im; };
  const seaMesh = mk(sea, 'cloudSea'), highMesh = mk(high, 'cumulus');
  return { seaMesh, highMesh, update(dt) { seaMesh.rotation.y += dt * 0.0035; highMesh.rotation.y -= dt * 0.0022; } };
}
