import * as THREE from "three";

/**
 * Merge an array of BufferGeometries (all sharing position + normal attributes,
 * converted to non-indexed) into a single BufferGeometry to minimize draw calls.
 */
export function mergeGeometries(geos) {
  if (!geos.length) return null;

  const nonIndexed = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  let hasColor = true;
  for (const g of nonIndexed) {
    totalVerts += g.attributes.position.count;
    if (!g.attributes.color) hasColor = false;
  }

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const col = hasColor ? new Float32Array(totalVerts * 3) : null;

  let offset = 0;
  for (const g of nonIndexed) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    pos.set(p.array, offset * 3);
    if (n) norm.set(n.array, offset * 3);
    if (col && g.attributes.color) {
      col.set(g.attributes.color.array, offset * 3);
    }
    offset += p.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
  if (col) merged.setAttribute("color", new THREE.BufferAttribute(col, 3));
  merged.computeBoundingSphere();
  return merged;
}

/** Paint a uniform RGB color attribute onto a geometry (for vertex-colored merges). */
export function tintGeometry(geo, hexColor) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const count = g.attributes.position.count;
  const c = new THREE.Color(hexColor);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return g;
}

/** Transform a geometry in-place with position, Y-rotation, and optional tint. */
export function placeGeo(geo, x, y, z, rotY = 0, hexTint = null) {
  const g = hexTint !== null ? tintGeometry(geo, hexTint) : geo;
  const mat = new THREE.Matrix4();
  const quat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  mat.compose(new THREE.Vector3(x, y, z), quat, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(mat);
  return g;
}

/** Create a triangular gable prism geometry (ridge running along Z axis). */
export function createGablePrism(width, height, length) {
  const hw = width / 2;
  const hl = length / 2;
  // 2 triangle ends + 2 sloped sides + bottom (6 triangles = 18 verts? 2+2+4+2 = 10 tris)
  const verts = [
    // Front gable (+Z)
    -hw, 0, hl,   hw, 0, hl,   0, height, hl,
    // Back gable (-Z)
    hw, 0, -hl,  -hw, 0, -hl,  0, height, -hl,
    // Left slope
    -hw, 0, -hl,  -hw, 0, hl,   0, height, hl,
    -hw, 0, -hl,   0, height, hl,  0, height, -hl,
    // Right slope
    hw, 0, hl,   hw, 0, -hl,   0, height, -hl,
    hw, 0, hl,   0, height, -hl,  0, height, hl,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Create a sloped snow-capped roof slab (two angled slabs meeting at the ridge). */
export function createGableRoofSlabs(width, roofHeight, length, overhang = 0.6, thickness = 0.35) {
  const hw = width / 2 + overhang;
  const len = length + overhang * 2;
  const slopeLen = Math.hypot(hw, roofHeight);
  const angle = Math.atan2(roofHeight, hw);

  const left = new THREE.BoxGeometry(slopeLen, thickness, len);
  left.rotateZ(angle);
  left.translate(-hw / 2, roofHeight / 2 + thickness * 0.35, 0);

  const right = new THREE.BoxGeometry(slopeLen, thickness, len);
  right.rotateZ(-angle);
  right.translate(hw / 2, roofHeight / 2 + thickness * 0.35, 0);

  return mergeGeometries([left, right]);
}
