// 世界 (valley2) — the campus on the island: the real STORMBASE, its furnishings, what moves, the forecourt and gate.
// The ground, meadow, river, sea, sky and clouds are the engine's (src/world); this module only adds what the game owns
// and answers the questions gameplay asks (collision, heights, wind).
import * as THREE from 'three';
import { PAL } from '../config.js';
import { U } from '../../core/ctx.js';
import { Colliders } from './collide.js';
import { LAY, heightAt, waterY, riverX, ellR, bindTerrain, seaAt } from './terrain.js';
import { buildStudio } from './studio.js';
import { loadBase, loadLit, buildStormbase, plan, SB, LIT } from './stormbase.js';
import { buildDecor } from './decor.js';
import { buildMovers } from './movers.js';
import { MeshCollider } from './meshcol.js';
import { courseLanes } from './course.js';

export { LAY, heightAt, waterY, riverX, ellR, plan, SB };

/** HDR light levels for the toon / Lambert materials, in the engine's units (its sun is ~3.3, its sky fill ~0.5). */
export const LIGHT = { sun: 0.5, sky: 0.8, gi: 2.6, amb: 0.1 };

export async function createWorld(G, progress = () => {}, terrain) {
  bindTerrain(terrain);
  const scene = G.scene, Q = G.Q, col = new Colliders(heightAt), tick = () => new Promise((r) => setTimeout(r, 0));

  // one warm sun, cool sky fill — the same sun the terrain was baked with (U.uSunDir), in the engine's HDR units
  const sc = U.uSunColor.value, as = U.uAmbSky.value, ag = U.uAmbGround.value;
  const hemi = new THREE.HemisphereLight(new THREE.Color(as.x, as.y, as.z), new THREE.Color(ag.x * 1.6, ag.y * 1.5, ag.z * 1.4), Math.PI * LIGHT.sky);
  const sun = new THREE.DirectionalLight(new THREE.Color(sc.x, sc.y, sc.z), Math.PI * LIGHT.sun);
  sun.position.copy(G.sun).multiplyScalar(150); scene.add(hemi, sun, sun.target);
  if (Q.shadow) {
    sun.castShadow = true; sun.shadow.mapSize.set(Q.shadow, Q.shadow);
    const c = sun.shadow.camera; c.left = c.bottom = -62; c.right = c.top = 62; c.near = 10; c.far = 420; c.updateProjectionMatrix();
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.06;
  }

  progress(0.72, '盖 STORMBASE'); await tick();
  const studio = buildStudio(G, col); studio.meshes.forEach((m) => scene.add(m));
  const [baseBuf, litBuf] = await Promise.all([loadBase(), Q.shadow && !/[?&#]flat\b/.test(location.search + location.hash) ? loadLit() : null]);
  LIT.gi = LIGHT.gi; LIT.amb = LIGHT.amb;
  const base = buildStormbase(G, col, baseBuf, litBuf); base.meshes.forEach((m) => scene.add(m));
  progress(0.8, '搬道具'); await tick();
  const decor = buildDecor(G, col, base.mesh, courseLanes()); decor.meshes.forEach((m) => { if (base.lit) m.receiveShadow = true; scene.add(m); });
  const movers = buildMovers(G, col, decor); movers.meshes.forEach((m) => scene.add(m));
  base.extend(decor.indoor.pos, decor.indoor.idx); col.props = new MeshCollider(decor.outdoor.pos, decor.outdoor.idx, 2.4);
  col.finalize();
  const spin = [...studio.spin];

  // a beam of light over the forecourt: the waypoint
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 60, 20, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: G.uniforms.uTime, uC: { value: new THREE.Color(PAL.orange) }, uA: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uTime, uA; uniform vec3 uC; varying vec2 vUv; void main() { float a = pow(1.0 - vUv.y, 1.6) * (0.34 + 0.1 * sin(uTime * 3.0 + vUv.y * 20.0)) * uA; gl_FragColor = vec4(uC * a * 3.0, a); }',
  }));
  beacon.position.set(LAY.arena.x, LAY.plateau.y + 30, LAY.arena.z); beacon.renderOrder = 3; scene.add(beacon);

  // what stands still and throws a shadow on the ground (the engine bakes one sun shadow map for it, see main.js)
  const casters = [...base.meshes.filter((m) => m.visible && m.name !== 'stormbaseGlass'), ...studio.meshes, ...decor.meshes];

  const world = {
    col, heightAt, LAY, sunLight: sun, hemi, beacon, decor: decor.stats, movers, wind: movers.wind, casters, base,
    inWater(x, z, y) { return seaAt(x, z) && y < -0.12; },
    overWater(x, z, y) { return seaAt(x, z) && y < 2.4; }, waterY,
    setQuality(q, cap) { sun.castShadow = !!q.shadow && !!cap.shadow; movers.setQuality(q); },
    update(dt, t, focus) {
      for (const s of spin) s.obj.rotation[s.axis] += dt * s.speed;
      const lv = G.game && G.game.level; movers.update(dt, t, G.state === 'title' || G.state === 'select' || !!(lv && lv.course && G.state !== 'cutscene' && G.state !== 'dialog'));
      if (sun.castShadow) { sun.target.position.set(focus.x, focus.y, focus.z); sun.position.copy(G.sun).multiplyScalar(180).add(sun.target.position); }
    },
  };
  return world;
}
