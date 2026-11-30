// 世界 — assembles the valley: terrain, river, sky, sea of clouds, forest, grass, village, the studio.
import * as THREE from '../../vendor/three.module.js';
import { PAL } from '../config.js';
import { Colliders } from './collide.js';
import { LAY, heightAt, waterY, riverX, ellR, buildTerrain, buildWater } from './terrain.js';
import { buildSky, buildClouds } from './sky.js';
import { buildForest, buildRocks, buildGrass } from './flora.js';
import { buildStructures } from './structures.js';
import { buildStudio } from './studio.js';
import { buildStormbase, plan, SB } from './stormbase.js';
import { load } from '../pack.js';
import { wantLit } from '../device.js';
import { buildDecor } from './decor.js';
import { buildMovers } from './movers.js';
import { MeshCollider } from './meshcol.js';
import { courseLanes } from './course.js';

export { LAY, heightAt, waterY, riverX, ellR, plan, SB };

export async function createWorld(G, progress = () => {}) {
  const scene = G.scene, Q = G.Q, col = new Colliders(heightAt), tick = () => new Promise((r) => setTimeout(r, 0));
  scene.fog = new THREE.Fog(PAL.fog, 160, 1250);
  scene.background = new THREE.Color(PAL.skyHorizon);

  // light: one warm sun, cool sky fill — the cool fill is what colours the cel shadows
  const hemi = new THREE.HemisphereLight(0xb9d2ff, 0xd8cfb4, 1.75);
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.75);
  sun.position.copy(G.sun).multiplyScalar(150); scene.add(hemi, sun, sun.target);
  if (Q.shadow) {
    sun.castShadow = true; sun.shadow.mapSize.set(Q.shadow, Q.shadow);
    const c = sun.shadow.camera; c.left = c.bottom = -62; c.right = c.top = 62; c.near = 10; c.far = 420; c.updateProjectionMatrix();
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.06;
  }

  progress(0.1, '堆山'); await tick();
  const terrain = buildTerrain(Q); scene.add(terrain.mesh);
  progress(0.3, '引水'); await tick();
  const water = buildWater(G); scene.add(water.mesh);
  const sky = buildSky(G); scene.add(sky);
  progress(0.4, '铺云海'); await tick();
  const clouds = buildClouds(G); scene.add(clouds.seaMesh, clouds.highMesh);
  progress(0.5, '种树'); await tick();
  const trees = buildForest(G, col); trees.forEach((t) => scene.add(t));
  scene.add(buildRocks(G, col));
  progress(0.65, '盖村子'); await tick();
  const vil = buildStructures(G, col); vil.meshes.forEach((m) => scene.add(m));
  progress(0.75, '盖 STORMBASE'); await tick();
  const studio = buildStudio(G, col); studio.meshes.forEach((m) => scene.add(m));
  // both downloads were started by boot.js before this module even arrived; here we only wait for them
  const [baseBuf, litBuf] = await Promise.all([load('stormbase'), Q.shadow && wantLit ? load('stormbase.lit') : null]);
  if (!baseBuf) throw new Error('主楼的数据没有下载下来');
  const base = buildStormbase(G, col, baseBuf, litBuf); base.meshes.forEach((m) => scene.add(m));
  progress(0.8, '搬道具'); await tick();
  // furnishings: placed by asking the bare building where there is room, then added to the collision
  const decor = buildDecor(G, col, base.mesh, courseLanes()); decor.meshes.forEach((m) => { if (base.lit) m.receiveShadow = true; scene.add(m); });
  // what moves — carts, crane, lift, vacuums, people, wind — is built against the bare building too, then the collision is closed
  const movers = buildMovers(G, col, decor); movers.meshes.forEach((m) => scene.add(m));
  base.extend(decor.indoor.pos, decor.indoor.idx); col.props = new MeshCollider(decor.outdoor.pos, decor.outdoor.idx, 2.4);
  progress(0.88, '长草'); await tick();
  const grass = buildGrass(G); scene.add(grass.mesh);
  col.finalize();
  const spin = [...vil.spin, ...studio.spin];

  // a beam of light over the forecourt: the waypoint
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 60, 20, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: G.uniforms.uTime, uC: { value: new THREE.Color(PAL.orange) }, uA: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uTime, uA; uniform vec3 uC; varying vec2 vUv; void main() { float a = pow(1.0 - vUv.y, 1.6) * (0.34 + 0.1 * sin(uTime * 3.0 + vUv.y * 20.0)) * uA; gl_FragColor = vec4(uC * a, a); }',
  }));
  beacon.position.set(LAY.arena.x, LAY.plateau.y + 30, LAY.arena.z); beacon.renderOrder = 3; scene.add(beacon);

  const world = {
    col, heightAt, LAY, sunLight: sun, hemi, terrain, water, grass, clouds, trees, beacon, decor: decor.stats, movers, wind: movers.wind,
    inWater(x, z, y) { return y < waterY(z) - 0.12 && Math.abs(x - riverX(z)) < 12; },
    overWater(x, z, y) { return Math.abs(x - riverX(z)) < 8 && y - waterY(z) < 2.4; }, waterY,
    setQuality(q, base) {
      grass.geo.instanceCount = Math.min(grass.full, q.grass);
      clouds.seaMesh.count = Math.min(clouds.seaMesh.userData.full, Math.round(clouds.seaMesh.userData.full * q.clouds / base.clouds));
      sun.castShadow = !!q.shadow && !!base.shadow; movers.setQuality(q);
    },
    update(dt, t, focus) {
      water.mat.uniforms.uTime.value = t; grass.mat.uniforms.uTime.value = t; grass.mat.uniforms.uCenter.value.set(focus.x, focus.z);
      clouds.update(dt); sky.position.copy(G.camera.position);
      for (const s of spin) s.obj.rotation[s.axis] += dt * s.speed;
      // the unit's people only walk about when nobody is filming: on the weave course and behind the menus
      const lv = G.game && G.game.level; movers.update(dt, t, G.state === 'title' || G.state === 'select' || !!(lv && lv.course && G.state !== 'cutscene' && G.state !== 'dialog'));
      if (sun.castShadow) { sun.target.position.set(focus.x, focus.y, focus.z); sun.position.copy(G.sun).multiplyScalar(180).add(sun.target.position); }
    },
  };
  return world;
}
