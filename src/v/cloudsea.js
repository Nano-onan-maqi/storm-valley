// 飓风谷 2 (v9) — a cloud deck you can fly through. The sky's own clouds are painted on the dome (world/clouds.js) and can only
// be looked at; this is a field of real cumulus between the camera and the island: heaps of soft, lit billboards, sorted back
// to front every frame, and a white-out that rises as the camera goes inside one. Off unless asked for (?clouds3d=1 or
// G.cloudsea.show(true)): the film's dive out of the sky opens the one-take with it.
import * as THREE from 'three';
import { U } from '../core/ctx.js';
import { LAY } from './world/index.js';

const hash = (n) => { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); n ^= n >>> 16; return (n >>> 0) / 4294967296; };

// four lumpy puffs in a 2 x 2 atlas: alpha only (the shader lights them)
function puffAtlas(S = 256) {
  const c = document.createElement('canvas'); c.width = c.height = S * 2; const g = c.getContext('2d');
  for (let v = 0; v < 4; v++) {
    const ox = (v % 2) * S, oy = (v >> 1) * S; g.save(); g.beginPath(); g.rect(ox, oy, S, S); g.clip();
    const blob = (x, y, r, a) => { const gr = g.createRadialGradient(ox + x, oy + y, 0, ox + x, oy + y, r); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.55, `rgba(255,255,255,${a * 0.62})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(ox + x - r, oy + y - r, 2 * r, 2 * r); };
    blob(S / 2, S * 0.54, S * 0.36, 0.9);
    for (let i = 0; i < 26; i++) { const a = hash(v * 977 + i * 13) * 6.283, d = (0.1 + 0.26 * hash(v * 31 + i * 7)) * S, r = (0.1 + 0.15 * hash(v * 57 + i * 3)) * S; blob(S / 2 + Math.cos(a) * d * 1.08, S * 0.54 + Math.sin(a) * d * 0.8, r, 0.34 + 0.4 * hash(i * 5 + v)); }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; return t;
}

export function createCloudSea(G, opt = {}) {
  const Y = LAY.plateau.y, base = Y + (opt.base ?? 205), thick = opt.thick ?? 95;
  const C = opt.center ?? [-150, -820], R = opt.radius ?? 1150, hole = opt.hole ?? { x: 80, z: -150, r: 360 };
  // ---- where the puffs are: cumulus heaps on a jittered grid, thinned to nothing over the campus
  const P = []; const step = opt.step ?? 150; let id = 0;
  for (let gx = -R; gx <= R; gx += step) for (let gz = -R; gz <= R; gz += step) {
    id++; const cx = C[0] + gx + (hash(id * 3) - 0.5) * step * 0.9, cz = C[1] + gz + (hash(id * 5) - 0.5) * step * 0.9;
    const dc = Math.hypot(cx - C[0], cz - C[1]); if (dc > R) continue;
    const dh = Math.hypot(cx - hole.x, cz - hole.z); if (dh < hole.r) continue;
    const keep = Math.min(1, (dh - hole.r) / 260) * (0.55 + 0.45 * hash(id * 11)); if (hash(id * 17) > keep + (opt.cover ?? 0.34)) continue;
    const rc = 70 + 95 * hash(id * 7), hc = thick * (0.45 + 0.55 * hash(id * 9)), n = 9 + Math.floor(13 * hash(id * 13));
    for (let k = 0; k < n; k++) {
      const a = hash(id * 101 + k * 7) * 6.283, d = Math.sqrt(hash(id * 103 + k * 11)) * rc, q = d / rc, h = hc * (1 - q * q) * (0.25 + 0.75 * hash(id * 107 + k * 3));
      const s = (46 + 52 * hash(id * 109 + k * 5)) * (1.08 - 0.42 * (h / thick));
      P.push({ x: cx + Math.cos(a) * d, y: base + h + s * 0.18, z: cz + Math.sin(a) * d * 0.9, s, shade: Math.min(1, h / (thick * 0.8)), seed: hash(id * 113 + k) });
      if (hash(id * 127 + k * 3) < 0.6) { const a2 = a + 1.3, s2 = s * 0.5; P.push({ x: cx + Math.cos(a2) * d * 0.8, y: base + h + s * 0.62, z: cz + Math.sin(a2) * d * 0.72, s: s2, shade: Math.min(1, (h + s * 0.5) / (thick * 0.8)), seed: hash(id * 131 + k) }); }
    }
  }
  const N = P.length;
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const aC = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), aS = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2);
  aC.setUsage(THREE.DynamicDrawUsage); aS.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aC', aC); geo.setAttribute('aS', aS); geo.instanceCount = N;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true, fog: false,
    uniforms: { uMap: { value: puffAtlas() }, uNoise: U.uNoiseTex, uSunDir: U.uSunDir, uSunColor: U.uSunColor, uAmbSky: U.uAmbSky, uHorizon: U.uSkyHorizon, uCamPos: U.uCamPos, uA: { value: 1 }, uDark: { value: opt.dark ?? 0 }, uFlash: { value: new THREE.Vector4(0, 0, 0, 0) } },
    vertexShader: /* glsl */`
      attribute vec4 aC; attribute vec2 aS; uniform vec3 uCamPos;
      varying vec2 vUv; varying float vShade, vSeed, vDist, vSize; varying vec3 vView, vR, vU, vC;
      void main(){
        vec3 c = aC.xyz; vC = c; float s = aC.w; vShade = aS.x; vSeed = aS.y; vSize = s;
        vec3 toC = c - uCamPos; vDist = length(toC); vView = toC / max(vDist, 1e-3);
        vec3 r = normalize(cross(vView, vec3(0.0, 1.0, 0.0))), u = cross(r, vView);
        vec2 p = position.xy; vR = r; vU = u;
        vUv = position.xy * 0.5 + 0.5;
        gl_Position = projectionMatrix * viewMatrix * vec4(c + (r * p.x + u * p.y) * s, 1.0);
      }`,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform sampler2D uMap, uNoise; uniform vec3 uSunDir, uSunColor, uAmbSky, uHorizon; uniform float uA, uDark; uniform vec4 uFlash;
      varying vec2 vUv; varying float vShade, vSeed, vDist, vSize; varying vec3 vView, vR, vU, vC;
      void main(){
        float v = floor(vSeed * 3.999); vec2 uv = (vUv + vec2(mod(v, 2.0), floor(v * 0.5))) * 0.5;
        float a0 = texture2D(uMap, uv).a;
        // billowy edge: two octaves of noise eat into the soft blob
        float n = texture2D(uNoise, vUv * 0.9 + vSeed * 7.3).r * 0.65 + texture2D(uNoise, vUv * 2.6 + vSeed * 3.1).r * 0.35;
        float a = smoothstep(0.16, 0.62, a0 * (0.62 + 0.8 * n)); if (a < 0.004) discard;
        // light it as a ball: the sun side is white, the far side and the belly hold the sky's blue
        vec2 q = vUv * 2.0 - 1.0; float rr = min(dot(q, q), 1.0); vec3 nrm = normalize(vR * q.x + vU * q.y - vView * sqrt(1.0 - rr) * 0.9 + vec3(0.0, 0.35, 0.0));
        float lam = dot(nrm, uSunDir) * 0.5 + 0.5; float h = clamp(lam * 0.72 + vShade * 0.34 + (n - 0.5) * 0.22, 0.0, 1.0);
        vec3 lit = uSunColor * 0.7 + uAmbSky * 0.62, under = uAmbSky * 0.78 + uSunColor * 0.17 + vec3(0.2);   // the shaded side stays a soft grey-white, lighter than the sky behind it
        vec3 col = mix(under, lit, smoothstep(0.3, 0.82, h));
        float mu = max(dot(vView, uSunDir), 0.0); float near = smoothstep(vSize * 0.22, vSize * 1.15, vDist);   // no hard disc in the face as the camera goes through one: the white-out takes over
        col += uSunColor * pow(mu, 6.0) * (1.0 - a) * 0.45 * near;
        col = mix(col, (under * 0.34 + lit * 0.05) * (0.55 + 0.9 * smoothstep(0.25, 0.8, h) + (n - 0.5) * 0.5), uDark);   // storm: slate bellies, paler shoulders
        if (uFlash.w > 0.0) col += vec3(0.66, 0.74, 1.0) * uFlash.w * exp(-distance(vC, uFlash.xyz) / 95.0) * (0.12 + 1.5 * n * n * n) * (0.35 + 0.65 * smoothstep(0.2, 0.75, h));   // lit from inside by the bolt
        float haze = 1.0 - exp(-vDist * mix(1.6e-4, 5.0e-4, uDark)); col = mix(col, uHorizon * 1.9, haze * 0.7);
        gl_FragColor = vec4(col, a * near * uA * (1.0 - haze * 0.35));
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 880; mesh.visible = false; G.scene.add(mesh);
  // the white-out: one triangle over the frame
  const fogMat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, uniforms: { uA: { value: 0 }, uCol: { value: new THREE.Vector3(2, 2, 2) } },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform float uA; uniform vec3 uCol; void main(){ gl_FragColor = vec4(uCol, uA); }' });
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const fog = new THREE.Mesh(fg, fogMat); fog.frustumCulled = false; fog.renderOrder = 9990; fog.visible = false; G.scene.add(fog);

  const order = P.map((_, i) => i), key = new Float32Array(N), fwd = new THREE.Vector3(); let dens = 0;
  const api = { mesh, mat, fogMat, puffs: P, base, top: base + thick, on: false, density: 0, whiteout: opt.whiteout ?? 1,
    show(v) { api.on = !!v; mesh.visible = fog.visible = api.on; },
    /** call once per drawn frame with the camera that draws it */
    update(cam, dt = 1 / 60) {
      if (!api.on) return; const cp = cam.position; cam.getWorldDirection(fwd);
      let d0 = 0;
      for (let i = 0; i < N; i++) { const p = P[i], dx = p.x - cp.x, dy = p.y - cp.y, dz = p.z - cp.z; key[i] = dx * fwd.x + dy * fwd.y + dz * fwd.z;
        const q = Math.sqrt(dx * dx + dy * dy * 1.6 + dz * dz) / (p.s * 0.92); if (q < 1) d0 += (1 - q) * (1 - q) * 1.9; }
      order.sort((a, b) => key[b] - key[a]);
      const c = aC.array, s = aS.array; for (let k = 0; k < N; k++) { const p = P[order[k]]; c[k * 4] = p.x; c[k * 4 + 1] = p.y; c[k * 4 + 2] = p.z; c[k * 4 + 3] = p.s; s[k * 2] = p.shade; s[k * 2 + 1] = p.seed; }
      aC.needsUpdate = true; aS.needsUpdate = true;
      d0 = Math.min(1, d0); dens += (d0 - dens) * Math.min(1, dt * 14); api.density = dens;
      const sc = U.uSunColor.value, as = U.uAmbSky.value, k = 0.5; fogMat.uniforms.uCol.value.set((sc.x * 0.66 + as.x * 0.7) * k + as.x * 1.25 * (1 - k), (sc.y * 0.66 + as.y * 0.7) * k + as.y * 1.25 * (1 - k), (sc.z * 0.66 + as.z * 0.7) * k + as.z * 1.25 * (1 - k));
      const dk = 1 - mat.uniforms.uDark.value * 0.7; fogMat.uniforms.uCol.value.multiplyScalar(dk);
      fogMat.uniforms.uA.value = Math.min(0.985, dens * 1.05) * api.whiteout * mat.uniforms.uA.value;
    } };
  return api;
}
