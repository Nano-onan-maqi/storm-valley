// The real 影视飓风 mark and wordmark as solid raised letters (v8): outlines traced from the brand PNG (tools/trace_logo.py).
import * as THREE from 'three';
/** Extruded logo, centred on the origin in the XY plane (x right, y up), `depth` thick toward +z. */
export function logoGeo(data, width, depth) {
  const s = width / data.aspect, V = ([x, y]) => new THREE.Vector2(x * s - width / 2, y * s - s / 2);
  const shapes = data.shapes.map((q) => { const sh = new THREE.Shape(q.outer.map(V)); sh.holes = q.holes.map((h) => new THREE.Path(h.map(V))); return sh; });
  return new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false, curveSegments: 1 });
}
