// The weave course: an ordered line of wind rings through the campus and the building. Kept apart from the
// level table so the furnishings can leave its lanes clear (decor.js) and the levels can lay the rings out.
import { plan, SB } from './stormbase.js';
import { LAY } from './terrain.js';

const Y = LAY.plateau.y;
// a ring: where, which way it faces (yaw of its axis; pitch for a slanted one), and its radius in game metres
export const W = (x, y, z, yaw = 0, r = 2.0, pitch = 0) => ({ x, y: Y + y, z, yaw, pitch, r });
export const I = (u, v, y, yaw = 0, r = 1.7, pitch = 0) => { const p = plan(u, v, y); return { x: p.x, y: p.y, z: p.z, yaw, pitch, r, u, v, py: y }; };
// hoops of light hung in the atrium: [u, v, height of the centre, radius] in plan metres. The course threads them.
export const HOOPS = [[14.6, 12.6, 6.5, 1.0], [26.6, 12.6, 6.7, 1.1], [35.2, 12.6, 6.5, 1.0]];
// things that move (movers.js) and the fixed pieces they belong to (decor.js)
export const TRACKS = { plaza: { x: 104, z: -122.6, len: 8.6 }, atrium: { u: 25, v: 15.25, len: 9.5 } };   // dolly tracks: centre and length in real metres, running along x / u
export const JIB = { x: 115, z: -93, yaw: Math.atan2(0.6, -0.8), reach: 6.2, swing: 0.5 };                 // the forecourt crane: where it stands, where the arm points, how far it swings
export const PAD = { x: 147, z: -90 };                                                                    // the test pad in the east lot: a heavy drone hovers over it
export const WIND = { door: { x: 136.15, z: -92.6 }, atrium: [37.0, 11.0] };                              // wind machines: one blows through the set wall's door, one stands on its back in the atrium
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
  W(25.2, 1.0, -99.5, Q, 1.15), W(5.2, 1.1, -99.5, Q, 1.15), W(4.6, 1.3, -116.5, Q, 1.2), W(25, 1.15, -116.5, Q, 1.1), W(30.35, 3.6, -122.5, 0, 1.8),
  I(8.95, 20.2, 1.3, 0, 1.5), I(8.95, 18.0, 1.3, 0.6, 1.5), I(1.6, 16.1, 1.2, 0.3, 1.4), I(1.35, 12.6, 2.6, 0, 1.3), I(2.3, 9.3, 3.15, Q, 1.3), I(3.25, 12.3, 4.1, 0, 1.3), I(3.25, 14.9, 5.3, 0, 1.3),
  I(2.4, 17.0, 5.4, 0.5, 1.3), I(5.0, 18.1, 5.4, Q, 1.4), I(11.3, 18.0, 5.5, Q, 1.4), I(11.8, 14.6, 5.9, 0, 1.4),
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
