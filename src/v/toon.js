// Cel shading: stepped light ramp, shared vertex-colour material, inverted-hull outlines.
import * as THREE from 'three';
import { PAL } from './config.js';
import { addOutlineNormals } from './util.js';

// MeshToonMaterial looks the ramp up with dot(N,L) * 0.5 + 0.5: the left half is the shadow side.
let _ramp = null;
export function ramp() {
  if (_ramp) return _ramp;
  // three painted tones with soft joins: shade, half-light, light (a hard step would read as vector art)
  const n = 64, d = new Uint8Array(n * 4), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < n; i++) { const dot = (i + 0.5) / n * 2 - 1, v = 0.58 * sm(-0.06, 0.05, dot) + 0.42 * sm(0.3, 0.42, dot); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.round(v * 255); d[i * 4 + 3] = 255; }
  _ramp = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat);
  _ramp.minFilter = _ramp.magFilter = THREE.LinearFilter; _ramp.generateMipmaps = false; _ramp.needsUpdate = true;
  return _ramp;
}
export const toon = (o = {}) => new THREE.MeshToonMaterial({ gradientMap: ramp(), ...o });

export const MAT = {};
export function initMaterials() {
  MAT.vc = toon({ vertexColors: true });
  MAT.vcDouble = toon({ vertexColors: true, side: THREE.DoubleSide });
  // valley2: a hit lights the figure up from inside (it stays itself, and blooms) instead of turning it into a white cut-out
  MAT.flash = toon({ vertexColors: true, emissive: 0xffc890, emissiveIntensity: 0.42 });   // valley2: a warm kick of light — the figure keeps its colours
  MAT.outline = outlineMat(0.022);
  MAT.outlineThin = outlineMat(0.014);
  return MAT;
}

export function outlineMat(thick = 0.022, color = PAL.outline) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: thick }, uC: { value: new THREE.Color(color) } }]),
    vertexShader: `attribute vec3 onormal; uniform float uT;
      #include <common>
      #include <fog_pars_vertex>
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * onormal);
        mvPosition.xyz += n * uT * clamp(-mvPosition.z * 0.085, 0.75, 3.2);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 uC;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        gl_FragColor = vec4(uC, 1.0);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// a rigid body part: toon mesh + its outline shell (the shell is a child, so it follows the part)
export function part(geo, { outline = true, thin = false, shadow = true } = {}) {
  const m = new THREE.Mesh(geo, MAT.vc);
  m.castShadow = shadow; m.receiveShadow = false;
  if (outline) {
    if (!geo.attributes.onormal) addOutlineNormals(geo);
    const o = new THREE.Mesh(geo, thin ? MAT.outlineThin : MAT.outline);
    o.userData.outline = true; o.matrixAutoUpdate = false; m.add(o);
  }
  return m;
}
// outline width is in view-space metres: a figure scaled down (the pilot) or up (the crew) gets its own shells
const _scaled = new Map();
export function scaleOutlines(root, k) {
  root.traverse((o) => { if (!o.userData.outline) return; const thin = o.material === MAT.outlineThin || o.material.userData.thin, key = (thin ? 't' : 'n') + k.toFixed(3); let m = _scaled.get(key);
    if (!m) { m = outlineMat((thin ? 0.014 : 0.022) * k); m.userData.thin = thin; _scaled.set(key, m); } o.material = m; });
}
export function setOutlines(root, on) { root.traverse((o) => { if (o.userData.outline) o.visible = on; }); }

// text on a canvas -> texture (signs, name tags)
export function textTexture(lines, { w = 512, h = 128, bg = null, fg = '#ffffff', font = '900 84px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif', pad = 0, stroke = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = fg;
  const L = Array.isArray(lines) ? lines : [lines];
  L.forEach((t, i) => { const y = h * (i + 0.5) / L.length + pad; if (stroke) { x.lineWidth = 10; x.strokeStyle = stroke; x.lineJoin = 'round'; x.strokeText(t, w / 2, y); } x.fillText(t, w / 2, y); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
