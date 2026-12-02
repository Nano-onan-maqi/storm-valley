// Gouache painter: turns the rendered frame into brush strokes.
//
// The picture is not filtered, it is re-painted every frame the way a painter blocks in a study (after Hertzmann's
// "painterly rendering with brush strokes of multiple sizes"):
//   1. the frame is graded into poster-like light / shadow masses (warm lights, cool shadows) and blurred into a pyramid;
//   2. a structure tensor gives the direction strokes should follow (along edges and along the light on a wall);
//   3. three layers of opaque dabs are laid, large to small. Each dab is ONE colour, picked at its centre, with a ragged,
//      bristly footprint and a dry-brushed tail. Smaller dabs are only painted where the layer below still differs from
//      the subject, so flat walls stay as a few big strokes and detail collects where there is something to describe;
//   4. paper: tooth, the thickness of the paint catching light, and the unpainted margin of the sheet.
// The dab grid is locked to the camera's rotation, so looking around does not drag the strokes over the picture; the
// strokes "boil" between two alternate drawings a few times a second, like an animated painting shot on twos.
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const NOISE = `
  float h11(float n){ return fract(sin(n) * 43758.5453123); }
  float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec4 h42(vec2 p){ vec4 q = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
  float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + 11.7; a *= 0.5; } return s / 0.9375; }
  // cold-pressed paper: soft hills + fine fibre, 0..1 (px = pixel position scaled so the tooth is the same size on every screen)
  float paper(vec2 px){ return 0.62 * fbm(px * 0.30) + 0.38 * vn(px * 1.25 + 7.0); }
`;
const sm = (fs, u, defines) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, defines: defines || {} });

// ---- 1. grade: HDR scene -> opaque paint colours (display space)
const FS_GRADE = `uniform sampler2D t; uniform vec2 px; uniform float ex, bands, sat, mood; uniform vec3 warm, cool; varying vec2 vUv;
  void main(){
    vec3 c = max(texture2D(t, vUv).rgb * ex, 0.0);
    float L = max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-5), Lt = 1.0 - exp(-L * 1.25);               // soft shoulder on luminance, hue kept
    c *= Lt / L; c = mix(c, vec3(Lt), smoothstep(0.85, 1.7, max(c.r, max(c.g, c.b))) * 0.8); c = clamp(c, 0.0, 1.0);
    c = pow(c, vec3(1.0 / 2.2));
    float v = dot(c, vec3(0.299, 0.587, 0.114));
    // poster-like value steps with soft joins: light and shadow read as shapes
    float x = v * bands, q = (floor(x) + smoothstep(0.3, 0.7, fract(x))) / bands; c *= mix(1.0, q / max(v, 1e-3), 0.62);
    v = dot(c, vec3(0.299, 0.587, 0.114));
    // gouache keeps its chroma in the shadows: cool, slightly violet darks against warm lights
    float tl = smoothstep(0.22, 0.72, v); c *= mix(cool, warm, tl); c += (1.0 - tl) * vec3(0.012, 0.014, 0.05) * mood;
    v = dot(c, vec3(0.299, 0.587, 0.114)); float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), ch = mx - mn;
    c = mix(vec3(v), c, 1.0 + (sat - 1.0) * (1.0 - 0.55 * ch));                                        // vibrance: lift quiet colours more than loud ones
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.35);                                                          // firm mid contrast
    gl_FragColor = vec4(clamp(c, 0.0, 1.0), v); }`;
const FS_DOWN = 'uniform sampler2D t; uniform vec2 px; varying vec2 vUv; void main(){ gl_FragColor = 0.25 * (texture2D(t, vUv + px * vec2(-1.0, -1.0)) + texture2D(t, vUv + px * vec2(1.0, -1.0)) + texture2D(t, vUv + px * vec2(-1.0, 1.0)) + texture2D(t, vUv + px * vec2(1.0, 1.0))); }';
// ---- 2. structure tensor (Sobel on value) and its blur
const FS_TENSOR = `uniform sampler2D t; uniform vec2 px; varying vec2 vUv; float L(vec2 o){ return dot(texture2D(t, vUv + o * px).rgb, vec3(0.299, 0.587, 0.114)); }
  void main(){ float a = L(vec2(-1, -1)), b = L(vec2(0, -1)), c = L(vec2(1, -1)), d = L(vec2(-1, 0)), f = L(vec2(1, 0)), g = L(vec2(-1, 1)), h = L(vec2(0, 1)), i = L(vec2(1, 1));
    float gx = (c + 2.0 * f + i) - (a + 2.0 * d + g), gy = (g + 2.0 * h + i) - (a + 2.0 * b + c); gl_FragColor = vec4(gx * gx, gy * gy, gx * gy, 1.0); }`;
// ---- 3. one layer of dabs
const FS_DAB = `uniform sampler2D tSrc, tUnder, tTen, tRef; uniform vec2 res, pan; uniform float cell, seed, boil, boilAmt, thr, cut, len, wid, vary, accent, lift, dryK, ps, hBase, hVar; varying vec2 vUv;
  ${NOISE}
  void main(){
    vec2 p = gl_FragCoord.xy, g = (p + pan) / cell, ci = floor(g);
    vec3 ref = texture2D(tRef, vUv).rgb;                                                                 // what is really at this pixel
    #ifdef BASE
      vec3 src0 = texture2D(tSrc, vUv).rgb;                                                              // thin wash of the subject over a warm toned ground
      vec4 under = vec4(mix(mix(src0, ref, 0.5), vec3(0.80, 0.66, 0.50), 0.16) * (0.94 + 0.06 * paper(p * ps)), 0.10);
    #else
      vec4 under = texture2D(tUnder, vUv);
    #endif
    float bestPr = -1.0, bestA = 0.0, bestH = 0.0; vec3 bestC = vec3(0.0);
    float tooth = paper(p * ps);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 id = ci + vec2(float(i), float(j)); vec4 h = h42(id + seed), hb = h42(id + seed + 57.3 + boil * 19.7);
      if (h.z <= bestPr) continue;                                                                      // a dab under the one already found cannot show
      vec2 cpos = (id + 0.5 + (h.xy - 0.5) * 0.7 + (hb.xy - 0.5) * boilAmt) * cell - pan, cuv = cpos / res;
      vec3 src = texture2D(tSrc, cuv).rgb;
      #ifndef BASE
        vec3 und = texture2D(tUnder, cuv).rgb, df = src - und; float dist = sqrt(dot(df * df, vec3(0.30, 0.50, 0.20)));
        if (dist < thr * (0.75 + 0.5 * h.w)) continue;                                                  // the layer below already says it
      #endif
      vec3 T = texture2D(tTen, cuv).xyz; float E = T.x, G = T.y, F = T.z, mag = E + G, an = sqrt((E - G) * (E - G) + 4.0 * F * F) / (mag + 1e-5);
      float conf = an * smoothstep(0.0006, 0.012, mag);
      float a0 = -0.5 + 0.7 * (vn(cuv * vec2(res.x / res.y, 1.0) * 1.6 + seed) - 0.5);                // the painter's own slant where the subject gives no direction
      float a1 = 0.5 * atan(2.0 * F, E - G) + 1.5707963;                                                // along the edge
      vec2 d2 = mix(vec2(cos(2.0 * a0), sin(2.0 * a0)), vec2(cos(2.0 * a1), sin(2.0 * a1)), clamp(conf * 1.8, 0.0, 1.0));
      float ang = 0.5 * atan(d2.y, d2.x) + (h.w - 0.5) * 0.26 + (hb.z - 0.5) * boilAmt * 1.3;
      vec2 dir = vec2(cos(ang), sin(ang)), d = p - cpos;
      float u = dot(d, dir) / (cell * len), v = dot(d, vec2(-dir.y, dir.x)) / (cell * wid);
      if (abs(u) > 1.0 || abs(v) > 1.0) continue;
      float br = vn(vec2(v * 5.0 + h.x * 40.0 + hb.w * 2.0, u * 0.8 + h.y * 20.0)), fine = vn(vec2(v * 15.0 + h.y * 60.0, u * 2.0 + h.x * 9.0));        // bristle tracks run the length of the stroke
      float hu = clamp((-u - 0.62) / 0.38, 0.0, 1.0), wv = (1.0 - 0.28 * smoothstep(0.0, 1.0, u)) * sqrt(1.0 - hu * hu * 0.96);   // rounded where the brush lands, narrowing as it lifts
      float side = 1.0 - smoothstep(0.80, 0.99, abs(v) / max(wv, 0.05) + (br - 0.5) * 0.30);           // slightly ragged long edges
      float dry = smoothstep(0.45, 1.0, u) * dryK, tail = smoothstep(dry - 0.10, dry + 0.05, 0.55 * fine + 0.25 * br + 0.30 * tooth + 0.04);   // the tail runs out of paint and skips over the tooth of the paper
      float a = side * tail; if (a < 0.03) continue;
      vec3 dr = ref - src; a *= 1.0 - smoothstep(cut * 0.75, cut * 1.25, sqrt(dot(dr * dr, vec3(0.30, 0.50, 0.20))));        // the brush cuts in round a strong shape; a weak edge is simply painted across and lost
      if (a < 0.03) continue;
      float tw = (h.y - 0.5) * vary * 0.7; vec3 col = src * (1.0 + (h.x - 0.5) * vary) * vec3(1.0 + tw, 1.0, 1.0 - tw);        // broken colour: every stroke is mixed a little lighter / darker, warmer / cooler
      float lum = dot(col, vec3(0.299, 0.587, 0.114)); col = mix(vec3(lum), col, accent) * lift; col *= 0.975 + 0.05 * br;
      bestPr = h.z; bestA = a; bestC = col; bestH = hBase + hVar * br;
    }
    gl_FragColor = vec4(mix(under.rgb, clamp(bestC, 0.0, 1.0), bestA), mix(under.a, bestH, bestA)); }`;
// ---- 4. the sheet: paint relief, paper tooth, the unpainted margin
const FS_OUT = `uniform sampler2D t; uniform vec2 res; uniform float margin, relief, tm, ps; uniform vec3 sheet; varying vec2 vUv;
  ${NOISE}
  void main(){
    vec2 p = gl_FragCoord.xy, px = 1.0 / res; vec4 c = texture2D(t, vUv);
    float hx = texture2D(t, vUv + vec2(px.x, 0.0)).a - texture2D(t, vUv - vec2(px.x, 0.0)).a, hy = texture2D(t, vUv + vec2(0.0, px.y)).a - texture2D(t, vUv - vec2(0.0, px.y)).a;
    float tooth = paper(p * ps);
    vec3 col = c.rgb * (1.0 + clamp((hy * 0.75 - hx * 0.65) * relief, -0.05, 0.05));                 // paint ridges catch a light from the upper left
    col *= 0.955 + 0.09 * tooth; col = mix(col, col * vec3(0.99, 0.975, 0.95), 0.5);                   // matte, slightly warm like gouache on board
    // the painted area stops short of the sheet: brushy, uneven edge, a little pigment gathered along it
    vec2 q = min(p, res - p); float m = margin * res.y;
    float rag = (fbm(vec2(p.x * 0.011 * ps, p.y * 0.05 * ps) + 3.0) - 0.5) * 0.9 + (fbm(vec2(p.x * 0.06 * ps, p.y * 0.013 * ps) + 9.0) - 0.5) * 0.9 + (tooth - 0.5) * 0.5;
    float dEdge = min(q.x, q.y) - m - rag * m * 0.75, cov = smoothstep(-1.5, 1.5, dEdge);
    float pool = (1.0 - smoothstep(0.0, m * 0.22, dEdge)) * cov;
    vec3 sh = sheet * (0.94 + 0.08 * tooth) * (0.985 + 0.03 * vn(p * 0.02 * ps));
    col = mix(sh, col * (1.0 - 0.10 * pool), cov);
    gl_FragColor = vec4(col, 1.0); }`;
const FS_LUM = 'uniform sampler2D t; varying vec2 vUv; void main(){ vec3 s = vec3(0.0); for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) s += min(texture2D(t, vUv + (vec2(float(i), float(j)) - 1.5) * vec2(1.0 / 128.0, 1.0 / 72.0)).rgb, vec3(8.0)); float l = dot(s / 16.0, vec3(0.2126, 0.7152, 0.0722)); gl_FragColor = vec4(vec3(clamp((log2(l + 1e-4) + 10.0) / 16.0, 0.0, 1.0)), 1.0); }';

export class Painter {
  constructor(renderer, { samples = 0 } = {}) {
    this.r = renderer; this.samples = samples;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(g, null); this.quad.frustumCulled = false;
    this.mGrade = sm(FS_GRADE, { t: { value: null }, px: { value: new THREE.Vector2() }, ex: { value: 1 }, bands: { value: 7 }, sat: { value: 1.32 }, mood: { value: 1 }, warm: { value: new THREE.Vector3(1.06, 1.0, 0.9) }, cool: { value: new THREE.Vector3(0.84, 0.93, 1.14) } });
    this.mDown = sm(FS_DOWN, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.mTen = sm(FS_TENSOR, { t: { value: null }, px: { value: new THREE.Vector2() } });
    const dab = (base) => sm(FS_DAB, { tSrc: { value: null }, tUnder: { value: null }, tTen: { value: null }, tRef: { value: null }, res: { value: new THREE.Vector2() }, pan: { value: new THREE.Vector2() }, cell: { value: 40 }, seed: { value: 0 }, boil: { value: 0 }, boilAmt: { value: 0.12 },
      thr: { value: 0.08 }, cut: { value: 0.2 }, len: { value: 1.1 }, wid: { value: 0.55 }, vary: { value: 0.1 }, accent: { value: 1 }, lift: { value: 1 }, dryK: { value: 1 }, ps: { value: 1 }, hBase: { value: 0.4 }, hVar: { value: 0.6 } }, base ? { BASE: '' } : {});
    this.mBase = dab(true); this.mDetail = dab(false);
    this.mOut = sm(FS_OUT, { t: { value: null }, res: { value: new THREE.Vector2() }, margin: { value: 0.034 }, relief: { value: 1.0 }, tm: { value: 0 }, ps: { value: 1 }, sheet: { value: new THREE.Vector3(0.925, 0.895, 0.835) } });
    this.mLum = sm(FS_LUM, { t: { value: null } }); this.lumRT = new THREE.WebGLRenderTarget(32, 18, { depthBuffer: false }); this.lumBuf = new Uint8Array(32 * 18 * 4);
    // look
    this.stroke = 1;            // overall stroke size
    this.boilOn = true; this.boilFps = 8; this.paintOn = true; this.relief = 0.3; this.boilForce = null;
    this.layers = [      // cell = stroke spacing as a fraction of the picture height; thr = how wrong the layer below must be before a stroke is added; cut = how strong an edge must be for the brush to stop at it
      { cell: 1 / 19, len: 1.1, wid: 0.58, cut: 0.30, vary: 0.055, accent: 1.0, lift: 1.0, dry: 0.75, src: 'g3' },
      { cell: 1 / 42, len: 1.1, wid: 0.52, thr: 0.045, cut: 0.22, vary: 0.05, accent: 1.03, lift: 1.0, dry: 0.9, src: 'g2' },
      { cell: 1 / 88, len: 1.1, wid: 0.48, thr: 0.055, cut: 0.17, vary: 0.045, accent: 1.08, lift: 1.01, dry: 1.0, src: 'g1' },
      { cell: 1 / 180, len: 1.08, wid: 0.5, thr: 0.075, cut: 0.15, vary: 0.04, accent: 1.14, lift: 1.03, dry: 0.8, src: 'g0' }];
    this.panX = 0; this.panY = 0; this.pitch = 0; this._lastYaw = null; this.w = this.h = 0;
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.quad, this.cam); }
  resize(w, h) {
    if (w === this.w && h === this.h) return; this.w = w; this.h = h;
    for (const k of ['scene', 'gF', 'g0', 'g1', 'g2', 'g3', 'tA', 'tB', 'tC', 'pA', 'pB']) if (this[k]) { this[k].depthTexture?.dispose(); this[k].dispose(); }
    const rt = (W, H, type = THREE.UnsignedByteType, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, W), Math.max(2, H), { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.scene = rt(w, h, THREE.HalfFloatType, { depthBuffer: true, samples: this.samples });
    this.gF = rt(w, h); this.g0 = rt(w >> 1, h >> 1); this.g1 = rt(w >> 2, h >> 2); this.g2 = rt(w >> 3, h >> 3); this.g3 = rt(w >> 4, h >> 4);
    this.tA = rt(w >> 3, h >> 3, THREE.HalfFloatType); this.tB = rt(w >> 4, h >> 4, THREE.HalfFloatType); this.tC = rt(w >> 4, h >> 4, THREE.HalfFloatType);
    this.pA = rt(w, h); this.pB = rt(w, h);
  }
  /** centre-weighted log-average luminance of the last scene frame -> exposure that puts it at a mid value */
  meter(lo, hi) {
    this.mLum.uniforms.t.value = this.scene.texture; this.pass(this.mLum, this.lumRT); this.r.readRenderTargetPixels(this.lumRT, 0, 0, 32, 18, this.lumBuf);
    let s = 0, w = 0; for (let y = 0; y < 18; y++) for (let x = 0; x < 32; x++) { const k = 1.2 - Math.hypot((x - 15.5) / 16, (y - 8.5) / 9) * 0.6; s += (this.lumBuf[(y * 32 + x) * 4] / 255) * k; w += k; }
    return THREE.MathUtils.clamp(0.42 / Math.pow(2, (s / w) * 16 - 10), lo, hi);
  }
  render(scene, camera, { time = 0, exposure = 1, target = null } = {}) {
    const r = this.r, w = this.w, h = this.h;
    r.setRenderTarget(this.scene); r.render(scene, camera);
    const down = (src, dst, k = 1) => { this.mDown.uniforms.t.value = src.texture; this.mDown.uniforms.px.value.set(k * 0.5 / src.width, k * 0.5 / src.height); this.pass(this.mDown, dst); };
    this.mGrade.uniforms.t.value = this.scene.texture; this.mGrade.uniforms.ex.value = exposure; this.pass(this.mGrade, this.gF);
    if (!this.paintOn) { this.mOut.uniforms.t.value = this.gF.texture; this.mOut.uniforms.res.value.set(w, h); this.mOut.uniforms.relief.value = 0; this.mOut.uniforms.ps.value = 1080 / h; this.pass(this.mOut, target); return; }
    down(this.gF, this.g0); down(this.g0, this.g1); down(this.g1, this.g2); down(this.g2, this.g3);
    this.mTen.uniforms.t.value = this.g2.texture; this.mTen.uniforms.px.value.set(1 / this.g2.width, 1 / this.g2.height); this.pass(this.mTen, this.tA);
    down(this.tA, this.tB, 2); down(this.tB, this.tC, 3);
    // lock the stroke grid to the view direction (pure rotation then carries the strokes with the picture)
    const d = camera.getWorldDirection(new THREE.Vector3()), yaw = Math.atan2(-d.x, -d.z), pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
    const f = (h / 2) / Math.tan(THREE.MathUtils.degToRad((camera.fov || 50) / 2));
    if (this._lastYaw !== null) { let dy = yaw - this._lastYaw; if (dy > Math.PI) dy -= 2 * Math.PI; if (dy < -Math.PI) dy += 2 * Math.PI; this.panX -= dy * f * Math.cos(pitch); this.panY += (pitch - this.pitch) * f; } this._lastYaw = yaw; this.pitch = pitch;
    if (Math.abs(this.panX) > 60000) this.panX = 0; const panX = this.panX, panY = this.panY;
    const boil = this.boilForce !== null ? this.boilForce : this.boilOn ? Math.floor(time * this.boilFps) % 2 : 0, ps = 1080 / h;
    const lay = (i, under, dst) => { const L = this.layers[i], mat = i ? this.mDetail : this.mBase, u = mat.uniforms; u.tSrc.value = this[L.src].texture; u.tUnder.value = under ? under.texture : null; u.tTen.value = this.tC.texture; u.tRef.value = this.g0.texture; u.res.value.set(w, h); u.pan.value.set(panX, panY);
      u.cell.value = Math.max(3, L.cell * h * this.stroke); u.seed.value = 13.7 + i * 101.3; u.boil.value = boil; u.boilAmt.value = this.boilOn ? 0.13 : 0; u.thr.value = L.thr || 0; u.cut.value = L.cut; u.len.value = L.len; u.wid.value = L.wid; u.vary.value = L.vary; u.accent.value = L.accent; u.lift.value = L.lift; u.dryK.value = L.dry; u.ps.value = ps; u.hBase.value = i ? 0.4 : 0.47; u.hVar.value = i ? 0.6 : 0.16; this.pass(mat, dst); };
    lay(0, null, this.pA); lay(1, this.pA, this.pB); lay(2, this.pB, this.pA); lay(3, this.pA, this.pB);
    const o = this.mOut.uniforms; o.t.value = this.pB.texture; o.res.value.set(w, h); o.relief.value = this.relief; o.tm.value = time; o.ps.value = ps; this.pass(this.mOut, target);
  }
}
