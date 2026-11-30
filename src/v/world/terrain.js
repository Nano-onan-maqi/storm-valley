// valley2 — the old game's layout, standing on the island's terrain (the heightfield, meadow, river and sea are the engine's:
// src/world/*). World coordinates are unchanged from the round-4 game, so levels, decor and camera scripts carry over;
// only the terrace height moved (LAY.plateau.y is set from assets/terrain/meta.json → campus.y at boot, see bindTerrain).
import { SCALE } from '../config.js';

// The main building is the real STORMBASE (51 x 20.6 m) at SCALE.human times life size; its entrance face stays on the forecourt line.
const SB_S = SCALE.human, SB_FRONT = -127.5, SB_W = 51 * SB_S, SB_D = 20.6 * SB_S, SHELF_BACK = SB_FRONT - SB_D - 9, SHELF_FRONT = -76;

export const LAY = {
  half: 640, mapHalf: 400,
  bound: 760,         // playable limit (elliptical radius about the origin, z squashed by 1.35): the meadows round the campus are open
  plateau: { x: 80, z: (SHELF_BACK + SHELF_FRONT) / 2, hx: Math.max(58, SB_W / 2 + 7), hz: (SHELF_FRONT - SHELF_BACK) / 2, y: 12 },
  studio: { x: 80, z: SB_FRONT - SB_D / 2, w: SB_W, d: SB_D, s: SB_S },
  plaza: { x0: 36, x1: 124, z0: -126, z1: -82 },
  lots: [{ x0: 6, x1: 34, z0: -126, z1: -84 }, { x0: 126, x1: 156, z0: -126, z1: -84 }],
  arena: { x: 80, z: -104 },
  village: { x: -72, z: 74, r: 44 },
  bridge: { x: 25, z: 10, hx: 17, hz: 2.6 },
  start: { x: 54, z: 4, yaw: -0.35 },
  path: [[-72, 74], [-52, 60], [-30, 40], [-8, 20], [8, 10], [42, 10], [54, 2], [64, -14], [72, -40], [79, -62], [80, -84]],
  fields: [],
};

// The terrace height is needed while the level tables are still being built (levels.js, course.js read LAY.plateau.y at
// import time), so it is read here, before anything that imports this module runs.
try { const meta = await (await fetch(new URL('../../../assets/terrain/meta.json', import.meta.url))).json(); if (meta.campus) LAY.plateau.y = meta.campus.y; } catch { /* the engine reports a missing terrain itself */ }

let T = null;
/** Bind the engine's terrain (src/world/terrain.js) and take the terrace height from its bake. */
export function bindTerrain(terrain) { T = terrain; const c = terrain.meta && terrain.meta.campus; if (c) LAY.plateau.y = c.y; }
export const heightAt = (x, z) => (T ? T.heightAt(x, z) : LAY.plateau.y);
export const seaAt = (x, z) => !!T && T.heightAt(x, z) < 0.25;
export const riverX = () => 1e9;
export const bankY = () => LAY.plateau.y;
export const waterY = () => 0;
export const ellR = (x, z) => Math.hypot(x, z / 1.35);
