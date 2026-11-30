// valley2 — how the campus sits in the engine's world:
//   CampusGround  paints the ground mask the terrain and meadow read (paving, where nothing grows) and bakes one sun shadow
//                 map of everything that stands still, so the building shades the forecourt, the lawn and the grass
//                 (the engine's "town" slots 0: uTownMask0 / uTownSh0);
//   ActorShadow   draws the people and machines near the drone from the sun every frame (the engine's "rider shadow"),
//                 so they throw shadows on the ground and the grass too.
import * as THREE from 'three';
import { U } from './core/ctx.js';

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class CampusGround {
  constructor(renderer) { this.renderer = renderer; }

  /** r cobbles · g flagstones · b bare earth · a nothing grows — 4 px per metre over the terrace. */
  paint(LAY) {
    const st = LAY.studio, x0 = -44, z0 = -236, w = 248, h = 192, S = 4, W = w * S, H = h * S, d = new Uint8Array(W * H * 4);
    // signed distance to a rectangle (negative inside)
    const rect = (x, z, ax, az, bx, bz) => { const dx = Math.max(ax - x, x - bx), dz = Math.max(az - z, z - bz); return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0); };
    const bx0 = st.x - st.w / 2, bx1 = st.x + st.w / 2, bz0 = st.z - st.d / 2, bz1 = st.z + st.d / 2, P = LAY.plaza;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = x0 + (i + 0.5) / S, z = z0 + (j + 0.5) / S, o = (j * W + i) * 4;
      const dB = rect(x, z, bx0, bz0, bx1, bz1), dF = rect(x, z, bx0 - 2, bz1 - 1, bx1 + 2, -74), dP = rect(x, z, P.x0 - 6, P.z0 - 2, P.x1 + 6, P.z1 + 6);
      const dWay = rect(x, z, 80 - 9, -82, 80 + 9, -58);                    // the way out through the gate
      let dL = 1e9; for (const l of LAY.lots) dL = Math.min(dL, rect(x, z, l.x0, l.z0, l.x1, l.z1));
      const bare = Math.max(1 - sm(-0.5, 5.5, dB), 1 - sm(-1, 3, dF), 1 - sm(-1, 2.5, dWay));     // building + apron, forecourt, gate path
      const flag = Math.max(1 - sm(-0.5, 4.5, dB), 1 - sm(-1.5, 1.5, dP), 1 - sm(-1, 1.5, dWay));
      const cob = (1 - sm(-1.5, 1.5, dL)) * (1 - flag);
      d[o] = cob * 255; d[o + 1] = Math.min(1, flag) * (1 - cob) * 255; d[o + 2] = 0; d[o + 3] = Math.min(1, Math.max(bare, flag, cob)) * 255;
    }
    const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
    U.uTownMask0.value = t; U.uTownRect0.value.set(x0, z0, 1 / w, 1 / h);
  }

  /** One depth map from the sun of everything static (after the engine's Town.bakeShadows): the sun stands still. */
  bakeShadow(casters, size = 4096) {
    const r = this.renderer, sun = U.uSunDir.value, reversed = r.capabilities.reversedDepthBuffer === true;
    const box = new THREE.Box3(); for (const m of casters) { m.updateMatrixWorld(true); box.expandByObject(m); }
    const depth = new THREE.DepthTexture(size, size, THREE.FloatType); depth.minFilter = depth.magFilter = THREE.NearestFilter;
    const rt = new THREE.WebGLRenderTarget(size, size, { depthTexture: depth, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const c = box.getCenter(new THREE.Vector3()), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2);
    cam.position.copy(c).addScaledVector(sun, 600); cam.up.set(0, 1, 0); cam.lookAt(c); cam.updateMatrixWorld();
    const inv = cam.matrixWorld.clone().invert(), lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity), v = new THREE.Vector3();
    for (let k = 0; k < 8; k++) { v.set(k & 1 ? box.max.x + 6 : box.min.x - 6, k & 2 ? box.max.y + 2 : box.min.y - 30, k & 4 ? box.max.z + 6 : box.min.z - 6).applyMatrix4(inv); lo.min(v); hi.max(v); }
    cam.left = lo.x; cam.right = hi.x; cam.bottom = lo.y; cam.top = hi.y; cam.near = -hi.z - 5; cam.far = -lo.z + 5; cam.updateProjectionMatrix();
    const scene = new THREE.Scene(); scene.overrideMaterial = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }', side: THREE.DoubleSide });
    const parents = casters.map((m) => m.parent), vis = casters.map((m) => m.visible); casters.forEach((m) => scene.add(m));
    const keep = r.shadowMap.enabled; r.shadowMap.enabled = false;
    r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.setRenderTarget(null); r.shadowMap.enabled = keep;
    casters.forEach((m, k) => { if (parents[k]) parents[k].add(m); m.visible = vis[k]; });
    const n = cam.near, f = cam.far;
    const proj = new THREE.Matrix4().set(1 / (hi.x - lo.x), 0, 0, -lo.x / (hi.x - lo.x), 0, 1 / (hi.y - lo.y), 0, -lo.y / (hi.y - lo.y), 0, 0, -1 / (f - n), -n / (f - n), 0, 0, 0, 1);
    U.uTownShM0.value.multiplyMatrices(proj, cam.matrixWorldInverse); U.uTownSh0.value = depth;
    const P = U.uTownShP.value; P.x = reversed ? 2 : 1; P.z = f - n;
    this.shadow = { rt, cam, texel: (hi.x - lo.x) / size };
  }
}

const EXT = 24, SIZE = 2048;   // half-width of the moving shadow box (m), map size
export class ActorShadow {
  constructor(renderer) {
    this.renderer = renderer;
    const depth = new THREE.DepthTexture(SIZE, SIZE, THREE.FloatType); depth.minFilter = depth.magFilter = THREE.NearestFilter;
    this.rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthTexture: depth, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.cam = new THREE.OrthographicCamera(-EXT, EXT, EXT, -EXT, 1, 60);
    this.mat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
    this.scene = new THREE.Scene(); this._m = new THREE.Matrix4(); this._p = new THREE.Vector3();
    U.uShadowTex.value = depth;
  }
  /** The drone, the crew, the boss: whoever is out of doors near the player. */
  render(G, reversed) {
    const pl = G.player, list = [];
    if (pl && pl.rig.root.visible && !pl.indoor) list.push(pl.rig.root);
    if (G.enemies) for (const e of G.enemies.list) if (e.alive && e.rig && e.rig.root.visible) list.push(e.rig.root);
    if (!list.length || G.state === 'title' || G.state === 'select') { U.uShadowOn.value = 0; return; }
    const cam = this.cam, s = U.uSunDir.value, p = this._p.copy(pl.pos);
    cam.position.copy(p).addScaledVector(s, 30); cam.up.set(0, 1, 0); cam.lookAt(p); cam.updateMatrixWorld();
    const r = this.renderer, parents = list.map((o) => o.parent);
    for (const o of list) this.scene.add(o);
    this.scene.overrideMaterial = this.mat;
    const prev = r.shadowMap.enabled; r.shadowMap.enabled = false;
    r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, cam); r.setRenderTarget(null); r.shadowMap.enabled = prev;
    this.scene.overrideMaterial = null;
    list.forEach((o, k) => { if (parents[k]) parents[k].add(o); });
    const n = cam.near, f = cam.far;
    this._m.set(0.5 / EXT, 0, 0, 0.5, 0, 0.5 / EXT, 0, 0.5, 0, 0, -1 / (f - n), -n / (f - n), 0, 0, 0, 1);
    U.uShadowMat.value.multiplyMatrices(this._m, cam.matrixWorldInverse); U.uShadowOn.value = reversed ? 2 : 1;
  }
}
