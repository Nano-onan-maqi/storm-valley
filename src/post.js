// The painted look. The scene is drawn to an off-screen buffer, then one full-screen pass turns it into
// something closer to hand-painted animation background art, after the style reference:
//   1. brush: a Kuwahara filter — each pixel takes the mean of whichever neighbouring patch is most uniform,
//      which flattens surfaces into dabs of colour while keeping edges crisp (and it follows the picture, so
//      nothing swims when the camera moves);
//   2. ink: thin brown lines where depth breaks (silhouettes, ridgelines, roof edges), as in cel line art;
//   3. grade: warmer lights, cooler shade, a little more saturation;
//   4. paper: a faint grain so flat areas are not digitally clean.
import * as THREE from '../vendor/three.module.js';

export function createPost(G) {
  const r = G.renderer, size = new THREE.Vector2(); let rt = null, level = -1;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { tColor: { value: null }, tDepth: { value: null }, res: { value: new THREE.Vector2(1, 1) }, nearFar: { value: new THREE.Vector2(0.3, 2600) }, px: { value: 1 }, ink: { value: 1 }, indoor: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `precision highp float;
      uniform sampler2D tColor, tDepth; uniform vec2 res, nearFar; uniform float px, ink, indoor; varying vec2 vUv;
      float lin(vec2 uv) { float z = texture2D(tDepth, uv).x * 2.0 - 1.0; return 2.0 * nearFar.x * nearFar.y / (nearFar.y + nearFar.x - z * (nearFar.y - nearFar.x)); }
      float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 t = px / res;
        vec3 src = texture2D(tColor, vUv).rgb, col = src;
        #if BRUSH > 0
        // Kuwahara: four overlapping quadrants around the pixel
        vec3 m[4]; float s[4];
        for (int q = 0; q < 4; q++) {
          vec2 sg = vec2(q == 0 || q == 3 ? -1.0 : 1.0, q < 2 ? -1.0 : 1.0); vec3 sum = vec3(0.0); float sq = 0.0;
          for (int i = 0; i <= BRUSH; i++) for (int j = 0; j <= BRUSH; j++) { vec3 c = texture2D(tColor, vUv + vec2(float(i), float(j)) * sg * t * 1.35).rgb; sum += c; float l = dot(c, vec3(0.299, 0.587, 0.114)); sq += l * l; }
          float n = float((BRUSH + 1) * (BRUSH + 1)); m[q] = sum / n; float ml = dot(m[q], vec3(0.299, 0.587, 0.114)); s[q] = sq / n - ml * ml;
        }
        vec3 k = m[0]; float best = s[0];
        for (int q = 1; q < 4; q++) if (s[q] < best) { best = s[q]; k = m[q]; }
        col = mix(src, k, 0.9);
        #endif
        // ink where depth breaks; thinner and fainter with distance, absent on the sky
        float d = lin(vUv), w = 1.15;
        float e = abs(lin(vUv + vec2(t.x, 0.0) * w) - lin(vUv - vec2(t.x, 0.0) * w)) + abs(lin(vUv + vec2(0.0, t.y) * w) - lin(vUv - vec2(0.0, t.y) * w));
        float line = smoothstep(0.05, 0.13, e / max(d, 0.5)) * (1.0 - smoothstep(260.0, 900.0, d)) * ink;
        // the line wobbles a touch in weight, like a brush pen
        line *= 0.72 + 0.28 * vn(vUv * res / px * 0.07);
        col = mix(col, col * vec3(0.36, 0.22, 0.24) + vec3(0.05, 0.02, 0.03), line * 0.82);
        // the buffer is read back as linear light; grade and grain are done in display space
        col = sRGBTransferOETF(vec4(max(col, 0.0), 1.0)).rgb;
        // grade: lift saturation, warm the lights, cool the shade
        float l = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(l), col, 1.12);
        col += vec3(0.035, 0.018, -0.02) * smoothstep(0.55, 1.0, l) + vec3(-0.012, 0.0, 0.03) * (1.0 - smoothstep(0.0, 0.4, l));
        col = mix(col, col * 1.06 + 0.02, indoor * 0.6);
        // paper tooth and a soft mottling of the wash
        vec2 pp = vUv * res / px;
        float grain = (vn(pp * 0.9) - 0.5) * 0.035 + (vn(pp * 0.045 + 7.0) - 0.5) * 0.03;
        col += grain;
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; scene.add(quad);
  function ensure(q) {
    r.getDrawingBufferSize(size);
    if (rt && rt.width === size.x && rt.height === size.y && level === q) return;
    if (rt) { rt.depthTexture.dispose(); rt.dispose(); }
    rt = new THREE.WebGLRenderTarget(size.x, size.y, { samples: q >= 2 ? 4 : 0, depthBuffer: true });
    rt.texture.colorSpace = THREE.SRGBColorSpace; rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter; rt.texture.generateMipmaps = false;
    rt.depthTexture = new THREE.DepthTexture(size.x, size.y); rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
    if (level !== q) { mat.defines = { BRUSH: q >= 2 ? 2 : 1 }; mat.needsUpdate = true; }
    level = q; mat.uniforms.tColor.value = rt.texture; mat.uniforms.tDepth.value = rt.depthTexture; mat.uniforms.res.value.copy(size);
    mat.uniforms.px.value = Math.max(1, size.y / 900);   // brush and line width follow the picture height, not the device pixel
  }
  return {
    render(sc, camera, q) {
      ensure(q); mat.uniforms.nearFar.value.set(camera.near, camera.far); mat.uniforms.indoor.value += ((G.player.indoor && G.state !== 'title' ? 1 : 0) - mat.uniforms.indoor.value) * 0.08;
      r.setRenderTarget(rt); r.render(sc, camera); r.setRenderTarget(null); r.render(scene, cam);
    },
    mat,
  };
}
