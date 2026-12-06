// 3D Geometry Builders, Mesh Batching, and Hierarchical SceneNode System
import { Mat4 } from './math3d.js';

/**
 * Create a Box geometry data object centered at (0,0,0) with dimensions (w, h, d).
 * Interleaved-ready arrays: positions (3), normals (3), uvs (2), colors (3), indices.
 */
export function buildBoxData(w = 1, h = 1, d = 1, uvScale = null, color = [1, 1, 1]) {
  const hx = w * 0.5;
  const hy = h * 0.5;
  const hz = d * 0.5;

  // Auto-tile UVs by world dimensions if uvScale is a number (texels per meter)
  const tile = typeof uvScale === 'number' ? uvScale : null;
  const uxX = tile ? w * tile : (uvScale?.x ?? 1);
  const uxY = tile ? h * tile : (uvScale?.y ?? 1);
  const uxZ = tile ? d * tile : (uvScale?.z ?? 1);

  const faces = [
    // +Z front
    { n: [0, 0, 1], v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]], uv: [uxX, uxY] },
    // -Z back
    { n: [0, 0, -1], v: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]], uv: [uxX, uxY] },
    // +X right
    { n: [1, 0, 0], v: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]], uv: [uxZ, uxY] },
    // -X left
    { n: [-1, 0, 0], v: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]], uv: [uxZ, uxY] },
    // +Y top
    { n: [0, 1, 0], v: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]], uv: [uxX, uxZ] },
    // -Y bottom
    { n: [0, -1, 0], v: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]], uv: [uxX, uxZ] }
  ];

  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  let vertOffset = 0;
  for (const f of faces) {
    const [uMax, vMax] = f.uv;
    const faceUVs = [
      [0, vMax],
      [uMax, vMax],
      [uMax, 0],
      [0, 0]
    ];
    for (let i = 0; i < 4; i++) {
      positions.push(f.v[i][0], f.v[i][1], f.v[i][2]);
      normals.push(f.n[0], f.n[1], f.n[2]);
      uvs.push(faceUVs[i][0], faceUVs[i][1]);
      colors.push(color[0], color[1], color[2]);
    }
    indices.push(
      vertOffset, vertOffset + 1, vertOffset + 2,
      vertOffset, vertOffset + 2, vertOffset + 3
    );
    vertOffset += 4;
  }

  return { positions, normals, uvs, colors, indices };
}

/**
 * Cylinder along Y axis centered at (0,0,0)
 */
export function buildCylinderData(rTop = 0.5, rBottom = 0.5, height = 1, segments = 12, color = [1, 1, 1]) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  const hy = height * 0.5;

  // Side ring
  const slope = (rBottom - rTop) / Math.max(height, 1e-4);
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const theta = u * Math.PI * 2;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);

    let nx = cos;
    let ny = slope;
    let nz = sin;
    const nLen = Math.hypot(nx, ny, nz) || 1;
    nx /= nLen; ny /= nLen; nz /= nLen;

    // Top vertex
    positions.push(cos * rTop, hy, sin * rTop);
    normals.push(nx, ny, nz);
    uvs.push(u, 0);
    colors.push(color[0], color[1], color[2]);

    // Bottom vertex
    positions.push(cos * rBottom, -hy, sin * rBottom);
    normals.push(nx, ny, nz);
    uvs.push(u, 1);
    colors.push(color[0], color[1], color[2]);
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, d, a, d, c);
  }

  // Top cap
  if (rTop > 1e-4) {
    const centerIdx = positions.length / 3;
    positions.push(0, hy, 0);
    normals.push(0, 1, 0);
    uvs.push(0.5, 0.5);
    colors.push(color[0], color[1], color[2]);

    for (let i = 0; i <= segments; i++) {
      const theta = (i / segments) * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      positions.push(cos * rTop, hy, sin * rTop);
      normals.push(0, 1, 0);
      uvs.push(0.5 + cos * 0.5, 0.5 + sin * 0.5);
      colors.push(color[0], color[1], color[2]);
    }
    for (let i = 0; i < segments; i++) {
      indices.push(centerIdx, centerIdx + i + 2, centerIdx + i + 1);
    }
  }

  // Bottom cap
  if (rBottom > 1e-4) {
    const centerIdx = positions.length / 3;
    positions.push(0, -hy, 0);
    normals.push(0, -1, 0);
    uvs.push(0.5, 0.5);
    colors.push(color[0], color[1], color[2]);

    for (let i = 0; i <= segments; i++) {
      const theta = (i / segments) * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      positions.push(cos * rBottom, -hy, sin * rBottom);
      normals.push(0, -1, 0);
      uvs.push(0.5 + cos * 0.5, 0.5 + sin * 0.5);
      colors.push(color[0], color[1], color[2]);
    }
    for (let i = 0; i < segments; i++) {
      indices.push(centerIdx, centerIdx + i + 1, centerIdx + i + 2);
    }
  }

  return { positions, normals, uvs, colors, indices };
}

/**
 * UV Sphere centered at (0,0,0)
 */
export function buildSphereData(radius = 0.5, latBands = 10, lonBands = 14, color = [1, 1, 1]) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  for (let lat = 0; lat <= latBands; lat++) {
    const theta = (lat * Math.PI) / latBands;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    for (let lon = 0; lon <= lonBands; lon++) {
      const phi = (lon * 2 * Math.PI) / lonBands;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      const nx = cosP * sinT;
      const ny = cosT;
      const nz = sinP * sinT;
      positions.push(radius * nx, radius * ny, radius * nz);
      normals.push(nx, ny, nz);
      uvs.push(1 - lon / lonBands, lat / latBands);
      colors.push(color[0], color[1], color[2]);
    }
  }

  for (let lat = 0; lat < latBands; lat++) {
    for (let lon = 0; lon < lonBands; lon++) {
      const first = lat * (lonBands + 1) + lon;
      const second = first + lonBands + 1;
      indices.push(first, second, first + 1);
      indices.push(second, second + 1, first + 1);
    }
  }

  return { positions, normals, uvs, colors, indices };
}

/**
 * Quad / Plane on XZ or XY plane
 */
export function buildQuadData(w = 1, h = 1, axis = 'xy', uvRepeat = [1, 1], color = [1, 1, 1]) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  let positions, normals;

  if (axis === 'xz') {
    positions = [
      -hw, 0, hh,
      hw, 0, hh,
      hw, 0, -hh,
      -hw, 0, -hh
    ];
    normals = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
  } else {
    positions = [
      -hw, -hh, 0,
      hw, -hh, 0,
      hw, hh, 0,
      -hw, hh, 0
    ];
    normals = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1];
  }

  const uvs = [
    0, uvRepeat[1],
    uvRepeat[0], uvRepeat[1],
    uvRepeat[0], 0,
    0, 0
  ];
  const colors = [
    color[0], color[1], color[2],
    color[0], color[1], color[2],
    color[0], color[1], color[2],
    color[0], color[1], color[2]
  ];
  const indices = [0, 1, 2, 0, 2, 3];
  return { positions, normals, uvs, colors, indices };
}

/**
 * Transform geometry data in-place by a Mat4 (useful for merging multi-part meshes!)
 */
export function transformGeometryData(geo, mat) {
  const p = geo.positions;
  const n = geo.normals;
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2];
    p[i] = mat[0] * x + mat[4] * y + mat[8] * z + mat[12];
    p[i + 1] = mat[1] * x + mat[5] * y + mat[9] * z + mat[13];
    p[i + 2] = mat[2] * x + mat[6] * y + mat[10] * z + mat[14];

    const nx = n[i], ny = n[i + 1], nz = n[i + 2];
    let rnx = mat[0] * nx + mat[4] * ny + mat[8] * nz;
    let rny = mat[1] * nx + mat[5] * ny + mat[9] * nz;
    let rnz = mat[2] * nx + mat[6] * ny + mat[10] * nz;
    const len = Math.hypot(rnx, rny, rnz) || 1;
    n[i] = rnx / len;
    n[i + 1] = rny / len;
    n[i + 2] = rnz / len;
  }
  return geo;
}

/**
 * Merge multiple geometry data objects into a single batch
 */
export function mergeGeometryData(list) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  let vertexOffset = 0;
  for (const g of list) {
    for (let i = 0; i < g.positions.length; i++) positions.push(g.positions[i]);
    for (let i = 0; i < g.normals.length; i++) normals.push(g.normals[i]);
    for (let i = 0; i < g.uvs.length; i++) uvs.push(g.uvs[i]);
    for (let i = 0; i < g.colors.length; i++) colors.push(g.colors[i]);
    for (let i = 0; i < g.indices.length; i++) indices.push(g.indices[i] + vertexOffset);
    vertexOffset += g.positions.length / 3;
  }

  return { positions, normals, uvs, colors, indices };
}

/**
 * Helper to create a positioned/rotated/scaled part for merging into weapon or prop models
 */
export function makeTransformedPart(geo, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
  const m = Mat4.create();
  Mat4.composeTRS(
    m,
    { x: pos[0], y: pos[1], z: pos[2] },
    { x: rot[0], y: rot[1], z: rot[2] },
    { x: scl[0], y: scl[1], z: scl[2] }
  );
  return transformGeometryData(geo, m);
}

/**
 * Hierarchical 3D Scene Node
 */
export class SceneNode {
  constructor(name = 'node') {
    this.name = name;
    this.pos = { x: 0, y: 0, z: 0 };
    this.rot = { x: 0, y: 0, z: 0 };
    this.scale = { x: 1, y: 1, z: 1 };
    this.visible = true;
    this.mesh = null; // GPU mesh buffer reference
    this.material = null; // { texture, color, metallic, emissive, alpha, unlit }
    this.children = [];
    this.localMatrix = Mat4.create();
    this.worldMatrix = Mat4.create();
  }

  add(child) {
    this.children.push(child);
    return child;
  }

  updateWorldMatrix(parentWorld = null) {
    Mat4.composeTRS(this.localMatrix, this.pos, this.rot, this.scale);
    if (parentWorld) {
      Mat4.multiply(this.worldMatrix, parentWorld, this.localMatrix);
    } else {
      Mat4.copy(this.worldMatrix, this.localMatrix);
    }
    for (let i = 0; i < this.children.length; i++) {
      this.children[i].updateWorldMatrix(this.worldMatrix);
    }
  }
}
