// Forest, rocks and grass. Trees and rocks are instanced; grass is one instanced patch that travels
// with the player and reads ground height and the field mask from textures.
import * as THREE from '../../vendor/three.module.js';
import { PAL, SCALE } from '../config.js';
import { toon } from '../toon.js';
import { Geo, M, cyl, ico, cone, flat, mulberry, fbm, noise2, smooth, TAU } from '../util.js';
import { LAY, heightAt, isOpen, ellR, bankY, riverX, buildGrassMask, buildHeightTexture } from './terrain.js';

function swayMat(G) {
  const mat = toon({ vertexColors: true });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = G.uniforms.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 0.21 + instanceMatrix[3].z * 0.17;
      #else
        float ph = 0.0;
      #endif
      float sw = smoothstep(1.4, 6.0, position.y);
      transformed.x += (sin(uTime * 0.9 + ph) + 0.5 * sin(uTime * 2.1 + ph * 1.7)) * 0.11 * sw;
      transformed.z += cos(uTime * 0.8 + ph * 1.3) * 0.09 * sw;`);
  };
  return mat;
}

function broadleaf() {
  const g = new Geo();
  g.add(cyl(0.2, 0.34, 2.6, 6), M(0, 1.3, 0), PAL.trunk);
  const leaf = (p, n) => (n.y > 0.35 ? PAL.leafB : n.y > -0.3 ? PAL.leafA : PAL.leafDark);
  g.add(ico(1.9, 1), M(0, 4.1, 0, 0, 0.3, 0, 1, 0.82, 1), leaf);
  g.add(ico(1.4, 1), M(1.2, 3.5, 0.4, 0, 1.1, 0, 1, 0.8, 1), leaf);
  g.add(ico(1.3, 1), M(-1.1, 3.4, -0.5, 0, 2.0, 0, 1, 0.8, 1), leaf);
  g.add(ico(1.1, 1), M(0.1, 5.3, -0.2, 0, 0.7, 0, 1, 0.8, 1), leaf);
  return g.build();
}
function conifer() {
  const g = new Geo();
  g.add(cyl(0.16, 0.26, 1.6, 6), M(0, 0.8, 0), PAL.trunk);
  const leaf = (p, n) => (n.y > 0.15 ? PAL.pine : PAL.pineDark);
  g.add(cone(1.9, 2.6, 8), M(0, 2.4, 0), leaf);
  g.add(cone(1.5, 2.3, 8), M(0, 3.9, 0, 0, 0.4, 0), leaf);
  g.add(cone(1.05, 2.1, 8), M(0, 5.3, 0, 0, 0.8, 0), leaf);
  return g.build();
}

export function buildForest(G, col) {
  const Q = G.Q, rnd = mulberry(99), mat = swayMat(G), spots = [[], []];
  const groves = [[-96, -92, 54], [128, 34, 46], [-14, 186, 52], [-150, 10, 44], [150, 120, 48], [-40, -190, 46], [-24, -66, 30], [158, -70, 34], [0, -150, 30], [150, -176, 30], [-60, 150, 34], [104, 170, 38]];
  let tries = 0;
  while (spots[0].length + spots[1].length < Q.trees && tries++ < Q.trees * 40) {
    let x, z;
    if (rnd() < 0.55) { const g = groves[Math.floor(rnd() * groves.length)], a = rnd() * TAU, r = Math.sqrt(rnd()) * g[2]; x = g[0] + Math.cos(a) * r; z = g[1] + Math.sin(a) * r; }
    else { const a = rnd() * TAU, r = 118 + rnd() * 190; x = Math.cos(a) * r; z = Math.sin(a) * r * 1.35; }
    if (!isOpen(x, z, 2 * SCALE.tree)) continue;
    const h = heightAt(x, z), rel = h - bankY(z); if (rel > 105) continue;
    const slope = Math.abs(heightAt(x + 2, z) - heightAt(x - 2, z)) + Math.abs(heightAt(x, z + 2) - heightAt(x, z - 2)); if (slope > 4.4) continue;
    if (fbm(x * 0.02, z * 0.02, 2) < 0.4 && rnd() < 0.7) continue;
    const kind = rel > 34 || rnd() < 0.3 ? 1 : 0, s = (0.85 + rnd() * 0.75) * SCALE.tree;   // trees stand to the crew as trees do to people
    spots[kind].push({ x, y: h - 0.15, z, s, r: rnd() * TAU, tint: rnd() });
    if (ellR(x, z) < LAY.bound + 12) col.addCircle(x, z, 0.3 * s, h + 2.4 * s);   // the trunk only: the crown can be flown through
  }
  const out = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  [broadleaf(), conifer()].forEach((geo, k) => {
    const im = new THREE.InstancedMesh(geo, mat, spots[k].length);
    spots[k].forEach((t, i) => {
      im.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, t.y, t.z), q.setFromAxisAngle(up, t.r), new THREE.Vector3(t.s, t.s * (0.9 + t.tint * 0.3), t.s)));
      im.setColorAt(i, c.setHSL(0.24 + t.tint * 0.1, 0.25, 0.8 + t.tint * 0.2));
    });
    im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.castShadow = true; im.receiveShadow = false; im.frustumCulled = false; im.name = k ? 'conifers' : 'broadleaf';
    out.push(im);
  });
  return out;
}

export function buildRocks(G, col) {
  const rnd = mulberry(5), base = ico(1, 1), p = base.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.72 + noise2(x * 2.1 + 5, y * 2.1 + z * 2.7) * 0.6; p.setXYZ(i, x * k, y * k * 0.72, z * k); }
  const fb = base.index ? flat(base) : (base.computeVertexNormals(), base); const g = new Geo().add(fb, null, (v, n) => (n.y > 0.45 ? PAL.rock : PAL.rockDark)).build();
  const list = [];
  for (let i = 0; i < 400 && list.length < 70; i++) {
    let x, z;
    if (rnd() < 0.45) { z = (rnd() * 2 - 1) * 300; x = riverX(z) + (rnd() < 0.5 ? -1 : 1) * (9 + rnd() * 9); }
    else { const a = rnd() * TAU, r = 60 + rnd() * 200; x = Math.cos(a) * r; z = Math.sin(a) * r * 1.3; if (!isOpen(x, z, 1)) continue; }
    if (Math.abs(z - LAY.bridge.z) < 9 && Math.abs(x - LAY.bridge.x) < 26) continue;
    const s = 0.7 + rnd() * rnd() * 2.6; list.push({ x, z, s, r: rnd() * TAU });
    col.addCircle(x, z, s * 0.82, heightAt(x, z) + s * 0.55, s > 2.2);
  }
  const im = new THREE.InstancedMesh(g, toon({ vertexColors: true }), list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  list.forEach((t, i) => im.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, heightAt(t.x, t.z) - t.s * 0.12, t.z), q.setFromEuler(e.set(0, t.r, 0)), new THREE.Vector3(t.s, t.s, t.s))));
  im.instanceMatrix.needsUpdate = true; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.name = 'rocks';
  return im;
}

export function buildGrass(G) {
  const Q = G.Q, N = Q.grass, L = 96, rnd = mulberry(31);
  // one tuft: three tapered blades fanned out
  const pos = [], uvy = [], idx = [];
  for (let b = 0; b < 5; b++) {
    const a = b * 1.257 + 0.3, ca = Math.cos(a), sa = Math.sin(a), lean = 0.2 + (b % 2) * 0.14, hgt = b % 2 ? 0.72 : 1, o = pos.length / 3;
    const P = [[-0.5, 0], [0.5, 0], [-0.34, 0.55], [0.34, 0.55], [0, 1]];
    for (const [u, v] of P) { const w = u * 0.2, out = v * lean + 0.05; pos.push(w * ca + out * -sa, v * hgt, w * sa + out * ca); uvy.push(v); }
    idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('ht', new THREE.Float32BufferAttribute(uvy, 1)); g.setIndex(idx);
  const off = new Float32Array(N * 2), rn = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { off[i * 2] = rnd() * L; off[i * 2 + 1] = rnd() * L; rn[i * 4] = rnd(); rn[i * 4 + 1] = rnd(); rn[i * 4 + 2] = rnd(); rn[i * 4 + 3] = rnd(); }
  g.setAttribute('off', new THREE.InstancedBufferAttribute(off, 2)); g.setAttribute('rnd', new THREE.InstancedBufferAttribute(rn, 4));
  g.instanceCount = N; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const C = (h) => ({ value: new THREE.Color(h) });
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uCenter: { value: new THREE.Vector2() }, uL: { value: L }, uHalf: { value: LAY.mapHalf }, tH: { value: null }, tMask: { value: null },
      cBase: C(PAL.grassB), cTip: C(PAL.grassTip), cDark: C(PAL.grassDark), cWheat: C(PAL.wheat), cWheatTip: C(PAL.wheatTip), cLav: C(PAL.lavender), cVeg: C(PAL.veg),
    }]),
    vertexShader: `attribute vec2 off; attribute vec4 rnd; attribute float ht;
      uniform float uTime, uL, uHalf; uniform vec2 uCenter; uniform sampler2D tH, tMask;
      uniform vec3 cBase, cTip, cDark, cWheat, cWheatTip, cLav, cVeg;
      varying vec3 vCol;
      #include <common>
      #include <fog_pars_vertex>
      void main() {
        vec2 rel = mod(off - uCenter + uL * 0.5, uL) - uL * 0.5, wp = uCenter + rel, muv = wp / (2.0 * uHalf) + 0.5;
        float gy = texture2D(tH, muv).r; vec4 mk = texture2D(tMask, muv);
        float kind = mk.g, show = step(rnd.w, mk.r * 1.02) * (1.0 - smoothstep(0.36, 0.49, length(rel) / uL));
        float tall = 0.34 + rnd.x * 0.3, wide = 1.0; vec3 base = mix(cBase, cDark, rnd.y * 0.7), tip = cTip;
        if (kind > 0.83) { tall = 0.42 + rnd.x * 0.14; wide = 1.5; base = cDark; tip = cVeg; }
        else if (kind > 0.5) { tall = 0.62 + rnd.x * 0.2; base = cVeg; tip = cLav; }
        else if (kind > 0.17) { tall = 0.95 + rnd.x * 0.3; wide = 0.8; base = cWheat; tip = cWheatTip; }
        float flower = (kind < 0.17 && rnd.z > 0.95) ? smoothstep(0.62, 0.9, ht) : 0.0;
        float a = rnd.z * 6.283, ca = cos(a), sa = sin(a);
        vec3 p = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca) * vec3(wide, tall, wide) * show;
        float gust = sin(uTime * 1.6 + wp.x * 0.31 + wp.y * 0.23) + 0.6 * sin(uTime * 2.7 + wp.x * 0.13 - wp.y * 0.41);
        float bend = ht * ht * tall * (0.16 + 0.1 * gust);
        vec3 w = vec3(wp.x + p.x + bend, gy + p.y - 0.03, wp.y + p.z + bend * 0.5);
        vCol = mix(base, tip, ht * ht) * (1.2 + 0.1 * gust * ht);
        vCol = mix(vCol, rnd.y > 0.66 ? vec3(1.0, 0.8, 0.12) : rnd.y > 0.33 ? vec3(1.0, 0.36, 0.5) : vec3(1.0), flower);
        vec4 mvPosition = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 vCol;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        gl_FragColor = vec4(vCol, 1.0);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  });
  mat.uniforms.tH.value = buildHeightTexture(); mat.uniforms.tMask.value = buildGrassMask();
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.name = 'grass';
  return { mesh, mat, geo: g, full: N };
}
