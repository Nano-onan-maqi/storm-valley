// The weave course: an ordered line of wind rings through the campus and the building. Kept apart from the
// level table so the furnishings can leave its lanes clear (decor.js) and the levels can lay the rings out.
import { plan, SB } from './stormbase.js';
import { LAY } from './terrain.js';

const Y = LAY.plateau.y;
// a ring: where, which way it faces (yaw of its axis; pitch for a slanted one), and its radius in game metres
export const W = (x, y, z, yaw = 0, r = 2.0, pitch = 0) => ({ x, y: Y + y, z, yaw, pitch, r });
export const I = (u, v, y, yaw = 0, r = 1.7, pitch = 0) => { const p = plan(u, v, y); return { x: p.x, y: p.y, z: p.z, yaw, pitch, r, u, v, py: y }; };
// hoops of light hung in the atrium: [u, v, height of the centre, radius] in plan metres. The course threads them.
export const HOOPS = [[15.4, 10.1, 6.4, 0.95], [18.9, 11.3, 6.4, 0.95], [24.6, 11.0, 6.5, 1.0]];   // v12: two in void bay A (over the slides), one in bay B (scene/REBUILD_V12.md)
// things that move (movers.js) and the fixed pieces they belong to (decor.js)
export const TRACKS = { plaza: { x: 104, z: -122.6, len: 8.6 }, atrium: { u: 25, v: 15.25, len: 9.5 } };   // dolly tracks: centre and length in real metres, running along x / u
export const JIB = { x: 115, z: -93, yaw: Math.atan2(0.6, -0.8), reach: 6.2, swing: 0.5 };                 // the forecourt crane: where it stands, where the arm points, how far it swings
export const PAD = { x: 147, z: -90 };                                                                    // the test pad in the east lot: a heavy drone hovers over it
export const WIND = { door: { x: 136.15, z: -92.6 }, atrium: [27.6, 11.4] };   // v12: the atrium machine stands in bay B in front of the earth-TV wall; the 2F is roofed over north of it                              // wind machines: one blows through the set wall's door, one stands on its back in the atrium
// where the unit's people walk when nobody is filming (the weave course and the menus): closed loops, world metres
export const WALKS = [[[103.5, -99.5], [118.5, -99.5], [118.5, -110.5], [103.5, -110.5]], [[129, -96.5], [152, -96.5], [152, -110.5], [129, -110.5]], [[9.5, -105], [27, -105], [27, -109.6], [9.5, -109.6]]];
// where levels begin: nothing is scattered here [u0, v0, u1, v1, floor index]
export const START_CLEAR = [[12.6, 10.6, 17.0, 14.8, 1]];
const Q = Math.PI / 2;
// the line: gate -> through the turning reel -> under the van -> under the catering tables -> in at the front
// door -> up the switch-back stair -> along the 2F corridor -> the atrium's three hoops -> up past the bridges ->
// out through the open roof monitor -> off the eave -> down through the case tunnel -> home
export const COURSE = [
  W(80, 6.2, -81.5, 0, 2.8), W(64, 8.6, -90.2, 0.5, 2.2), W(58, 9.55, -101, 0.5, 1.5), W(50.5, 6, -113.5, 0.9, 2.2),
  W(25.2, 1.0, -99.5, Q, 1.15), W(5.2, 1.1, -99.5, Q, 1.15), W(4.6, 1.3, -116.5, Q, 1.2), W(25, 1.15, -116.5, Q, 1.1), W(27.5, 2.6, -121.5, 0.5, 1.7), W(14.2, 3.6, -123.0, 0.7, 1.8),   /* v11: in line with the new front door (plan u 3.57 -> x 14.2) */
  // v11: the front door now faces the stair (6# u 0.6-6.5, open middle u 2.6-4.5); the lift right of it; 2F goes through the coffee-bar door at v 15.9-17.4
  I(3.57, 20.6, 1.6, 0, 1.5), I(3.4, 17.4, 1.5, 0.3, 1.5), I(1.5, 14.6, 1.6, 0.3, 1.4), I(1.5, 12.0, 2.5, 0, 1.3), I(2.65, 9.35, 3.45, Q, 1.3), I(3.8, 11.0, 3.9, 0, 1.3), I(3.8, 13.6, 5.35, 0, 1.3),
  I(5.4, 15.2, 5.4, 0.9, 1.3), I(8.0, 16.65, 5.4, Q, 1.3), I(11.3, 16.5, 5.5, Q, 1.4), I(11.8, 14.6, 5.9, 0, 1.4), I(12.3, 12.2, 6.1, 0, 1.3),
  I(HOOPS[0][0], HOOPS[0][1], HOOPS[0][2], Q, 1.9), I(HOOPS[1][0], HOOPS[1][1], HOOPS[1][2], Q, 2.1), I(HOOPS[2][0], HOOPS[2][1], HOOPS[2][2], Q, 1.9),
  I(WIND.atrium[0], WIND.atrium[1], 9.0, 0, 2.0, Q), I(33.2, 10.4, 10.3, Q, 1.7), /* the level ring sits over the wind machine: its updraught carries the drone up through it */ I(27.56, 11.3, 11.3, 0, 1.5), I(27.56, 14.15, 12.4, 0, 1.4), I(30.2, 18.4, 12.0, 0.6, 2.0), I(31, 22.8, 9.6, 0, 2.4, -0.5),
  W(100, 2.3, -93, 0.3, 1.7), W(84, 4.2, -103, 2.2, 3.0),
];
// lanes the scattered props must keep out of: the straight legs between indoor rings, in plan metres
export function courseLanes() {
  const out = [];
  for (let i = 0; i < COURSE.length - 1; i++) { const a = COURSE[i], b = COURSE[i + 1]; if (a.u === undefined || b.u === undefined) continue; out.push({ a: [a.u, a.v], b: [b.u, b.v], y0: Math.min(a.py, b.py) - 0.7, y1: Math.max(a.py, b.py) + 0.7, r: 0.75 }); }
  return out;
}
export { SB };
