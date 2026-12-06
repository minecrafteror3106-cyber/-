// 3D Math, Matrix4, Raycasting, and FPS Collision Physics

export const EPSILON = 1e-6;
export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function damp(a, b, lambda, dt) {
  return lerp(a, b, 1 - Math.exp(-lambda * dt));
}

export function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

export function lerpAngle(a, b, t) {
  const diff = wrapAngle(b - a);
  return a + diff * t;
}

export const Vec3 = {
  create(x = 0, y = 0, z = 0) {
    return { x, y, z };
  },
  clone(v) {
    return { x: v.x, y: v.y, z: v.z };
  },
  set(out, x, y, z) {
    out.x = x;
    out.y = y;
    out.z = z;
    return out;
  },
  copy(out, a) {
    out.x = a.x;
    out.y = a.y;
    out.z = a.z;
    return out;
  },
  add(a, b) {
    return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
  },
  sub(a, b) {
    return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
  },
  scale(a, s) {
    return { x: a.x * s, y: a.y * s, z: a.z * s };
  },
  addScaled(a, b, s) {
    return { x: a.x + b.x * s, y: a.y + b.y * s, z: a.z + b.z * s };
  },
  dot(a, b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
  },
  cross(a, b) {
    return {
      x: a.y * b.z - a.z * b.y,
      y: a.z * b.x - a.x * b.z,
      z: a.x * b.y - a.y * b.x
    };
  },
  lenSq(a) {
    return a.x * a.x + a.y * a.y + a.z * a.z;
  },
  len(a) {
    return Math.hypot(a.x, a.y, a.z);
  },
  dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  },
  distXZ(a, b) {
    return Math.hypot(a.x - b.x, a.z - b.z);
  },
  normalize(a) {
    const l = Math.hypot(a.x, a.y, a.z);
    if (l < EPSILON) return { x: 0, y: 0, z: 0 };
    return { x: a.x / l, y: a.y / l, z: a.z / l };
  },
  lerp(a, b, t) {
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t
    };
  }
};

// Column-major Float32Array(16) Matrix4 for WebGL
export const Mat4 = {
  create() {
    const m = new Float32Array(16);
    m[0] = 1;
    m[5] = 1;
    m[10] = 1;
    m[15] = 1;
    return m;
  },

  identity(out) {
    out.fill(0);
    out[0] = 1;
    out[5] = 1;
    out[10] = 1;
    out[15] = 1;
    return out;
  },

  copy(out, a) {
    out.set(a);
    return out;
  },

  multiply(out, a, b) {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

    let b0 = b[0], b1 = b[1], b2 = b[2], b3 = b[3];
    out[0] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
    out[1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
    out[2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
    out[3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

    b0 = b[4]; b1 = b[5]; b2 = b[6]; b3 = b[7];
    out[4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
    out[5] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
    out[6] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
    out[7] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

    b0 = b[8]; b1 = b[9]; b2 = b[10]; b3 = b[11];
    out[8] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
    out[9] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
    out[10] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
    out[11] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

    b0 = b[12]; b1 = b[13]; b2 = b[14]; b3 = b[15];
    out[12] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
    out[13] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
    out[14] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
    out[15] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
    return out;
  },

  perspective(out, fovyRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovyRad * 0.5);
    out.fill(0);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) / (near - far);
    out[11] = -1;
    out[14] = (2 * far * near) / (near - far);
    return out;
  },

  lookAt(out, eye, center, up) {
    let zx = eye.x - center.x;
    let zy = eye.y - center.y;
    let zz = eye.z - center.z;
    let len = Math.hypot(zx, zy, zz);
    if (len < EPSILON) {
      return Mat4.identity(out);
    }
    zx /= len; zy /= len; zz /= len;

    let xx = up.y * zz - up.z * zy;
    let xy = up.z * zx - up.x * zz;
    let xz = up.x * zy - up.y * zx;
    len = Math.hypot(xx, xy, xz);
    if (len < EPSILON) {
      xx = 1; xy = 0; xz = 0;
    } else {
      xx /= len; xy /= len; xz /= len;
    }

    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;

    out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
    out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
    out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
    out[12] = -(xx * eye.x + xy * eye.y + xz * eye.z);
    out[13] = -(yx * eye.x + yy * eye.y + yz * eye.z);
    out[14] = -(zx * eye.x + zy * eye.y + zz * eye.z);
    out[15] = 1;
    return out;
  },

  translate(out, a, v) {
    const x = v.x, y = v.y, z = v.z;
    if (a === out) {
      out[12] = a[0] * x + a[4] * y + a[8] * z + a[12];
      out[13] = a[1] * x + a[5] * y + a[9] * z + a[13];
      out[14] = a[2] * x + a[6] * y + a[10] * z + a[14];
      out[15] = a[3] * x + a[7] * y + a[11] * z + a[15];
    } else {
      out.set(a);
      out[12] = a[0] * x + a[4] * y + a[8] * z + a[12];
      out[13] = a[1] * x + a[5] * y + a[9] * z + a[13];
      out[14] = a[2] * x + a[6] * y + a[10] * z + a[14];
      out[15] = a[3] * x + a[7] * y + a[11] * z + a[15];
    }
    return out;
  },

  rotateX(out, a, rad) {
    const s = Math.sin(rad);
    const c = Math.cos(rad);
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    if (a !== out) {
      out[0] = a[0]; out[1] = a[1]; out[2] = a[2]; out[3] = a[3];
      out[12] = a[12]; out[13] = a[13]; out[14] = a[14]; out[15] = a[15];
    }
    out[4] = a10 * c + a20 * s;
    out[5] = a11 * c + a21 * s;
    out[6] = a12 * c + a22 * s;
    out[7] = a13 * c + a23 * s;
    out[8] = a20 * c - a10 * s;
    out[9] = a21 * c - a11 * s;
    out[10] = a22 * c - a12 * s;
    out[11] = a23 * c - a13 * s;
    return out;
  },

  rotateY(out, a, rad) {
    const s = Math.sin(rad);
    const c = Math.cos(rad);
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    if (a !== out) {
      out[4] = a[4]; out[5] = a[5]; out[6] = a[6]; out[7] = a[7];
      out[12] = a[12]; out[13] = a[13]; out[14] = a[14]; out[15] = a[15];
    }
    out[0] = a00 * c - a20 * s;
    out[1] = a01 * c - a21 * s;
    out[2] = a02 * c - a22 * s;
    out[3] = a03 * c - a23 * s;
    out[8] = a00 * s + a20 * c;
    out[9] = a01 * s + a21 * c;
    out[10] = a02 * s + a22 * c;
    out[11] = a03 * s + a23 * c;
    return out;
  },

  rotateZ(out, a, rad) {
    const s = Math.sin(rad);
    const c = Math.cos(rad);
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    if (a !== out) {
      out[8] = a[8]; out[9] = a[9]; out[10] = a[10]; out[11] = a[11];
      out[12] = a[12]; out[13] = a[13]; out[14] = a[14]; out[15] = a[15];
    }
    out[0] = a00 * c + a10 * s;
    out[1] = a01 * c + a11 * s;
    out[2] = a02 * c + a12 * s;
    out[3] = a03 * c + a13 * s;
    out[4] = a10 * c - a00 * s;
    out[5] = a11 * c - a01 * s;
    out[6] = a12 * c - a02 * s;
    out[7] = a13 * c - a03 * s;
    return out;
  },

  scale(out, a, v) {
    const x = v.x, y = v.y, z = v.z;
    out[0] = a[0] * x; out[1] = a[1] * x; out[2] = a[2] * x; out[3] = a[3] * x;
    out[4] = a[4] * y; out[5] = a[5] * y; out[6] = a[6] * y; out[7] = a[7] * y;
    out[8] = a[8] * z; out[9] = a[9] * z; out[10] = a[10] * z; out[11] = a[11] * z;
    out[12] = a[12]; out[13] = a[13]; out[14] = a[14]; out[15] = a[15];
    return out;
  },

  composeTRS(out, pos, rot, scl) {
    Mat4.identity(out);
    Mat4.translate(out, out, pos);
    if (rot.y) Mat4.rotateY(out, out, rot.y);
    if (rot.x) Mat4.rotateX(out, out, rot.x);
    if (rot.z) Mat4.rotateZ(out, out, rot.z);
    if (scl.x !== 1 || scl.y !== 1 || scl.z !== 1) {
      Mat4.scale(out, out, scl);
    }
    return out;
  },

  transformPoint(m, p) {
    const w = m[3] * p.x + m[7] * p.y + m[11] * p.z + m[15] || 1;
    return {
      x: (m[0] * p.x + m[4] * p.y + m[8] * p.z + m[12]) / w,
      y: (m[1] * p.x + m[5] * p.y + m[9] * p.z + m[13]) / w,
      z: (m[2] * p.x + m[6] * p.y + m[10] * p.z + m[14]) / w
    };
  },

  // Project 3D world point to normalized screen space (-1..1, w > 0 in front)
  projectToNDC(vpMatrix, p) {
    const x = vpMatrix[0] * p.x + vpMatrix[4] * p.y + vpMatrix[8] * p.z + vpMatrix[12];
    const y = vpMatrix[1] * p.x + vpMatrix[5] * p.y + vpMatrix[9] * p.z + vpMatrix[13];
    const z = vpMatrix[2] * p.x + vpMatrix[6] * p.y + vpMatrix[10] * p.z + vpMatrix[14];
    const w = vpMatrix[3] * p.x + vpMatrix[7] * p.y + vpMatrix[11] * p.z + vpMatrix[15];
    if (w <= 0.001) return null;
    return { x: x / w, y: y / w, z: z / w, w };
  }
};

/**
 * Forward direction from yaw (around Y, 0 = -Z) and pitch (up/down)
 */
export function anglesToDir(yaw, pitch) {
  const cp = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cp,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cp
  };
}

/**
 * Ray vs Axis-Aligned Bounding Box (slab method)
 * box: { min: {x,y,z}, max: {x,y,z} }
 */
export function rayIntersectAABB(origin, dir, box, maxDist = Infinity) {
  let tmin = -Infinity;
  let tmax = maxDist;
  let hitAxis = -1;
  let hitSign = 0;

  const axes = ['x', 'y', 'z'];
  for (let i = 0; i < 3; i++) {
    const a = axes[i];
    const o = origin[a];
    const d = dir[a];
    const bmin = box.min[a];
    const bmax = box.max[a];

    if (Math.abs(d) < 1e-8) {
      if (o < bmin || o > bmax) return null;
    } else {
      const invD = 1.0 / d;
      let t1 = (bmin - o) * invD;
      let t2 = (bmax - o) * invD;
      let sign = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        sign = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        hitAxis = i;
        hitSign = sign;
      }
      if (t2 < tmax) {
        tmax = t2;
      }
      if (tmin > tmax) return null;
    }
  }

  if (tmax < 0) return null;
  const t = tmin >= 0 ? tmin : 0;
  if (t > maxDist) return null;

  const normal = { x: 0, y: 0, z: 0 };
  if (hitAxis === 0) normal.x = hitSign;
  else if (hitAxis === 1) normal.y = hitSign;
  else if (hitAxis === 2) normal.z = hitSign;

  return {
    t,
    point: Vec3.addScaled(origin, dir, t),
    normal
  };
}

/**
 * Ray vs Sphere
 */
export function rayIntersectSphere(origin, dir, center, radius, maxDist = Infinity) {
  const ocX = origin.x - center.x;
  const ocY = origin.y - center.y;
  const ocZ = origin.z - center.z;
  const b = ocX * dir.x + ocY * dir.y + ocZ * dir.z;
  const c = ocX * ocX + ocY * ocY + ocZ * ocZ - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const sqrtD = Math.sqrt(disc);
  let t = -b - sqrtD;
  if (t < 0) t = -b + sqrtD;
  if (t < 0 || t > maxDist) return null;
  const point = Vec3.addScaled(origin, dir, t);
  const normal = Vec3.normalize(Vec3.sub(point, center));
  return { t, point, normal };
}

/**
 * Raycast against an array of solid AABBs. Returns nearest hit or null.
 */
export function raycastWorld(origin, dir, colliders, maxDist = Infinity) {
  let best = null;
  let bestDist = maxDist;
  for (let i = 0; i < colliders.length; i++) {
    const col = colliders[i];
    if (col.noBulletBlock) continue;
    const hit = rayIntersectAABB(origin, dir, col, bestDist);
    if (hit && hit.t < bestDist) {
      bestDist = hit.t;
      best = { ...hit, collider: col };
    }
  }
  return best;
}

/**
 * Check clear line of sight between two 3D points (accounting for walls and active smoke spheres)
 */
export function hasLineOfSight(from, to, colliders, smokeClouds = []) {
  const delta = Vec3.sub(to, from);
  const dist = Vec3.len(delta);
  if (dist < 0.05) return true;
  const dir = Vec3.scale(delta, 1 / dist);

  const wallHit = raycastWorld(from, dir, colliders, dist - 0.05);
  if (wallHit) return false;

  for (let i = 0; i < smokeClouds.length; i++) {
    const s = smokeClouds[i];
    if (!s.active) continue;
    const sHit = rayIntersectSphere(from, dir, s.pos, s.radius * 0.88, dist);
    if (sHit) return false;
  }
  return true;
}

/**
 * Resolve cylinder/AABB character movement with smooth wall sliding, step-up on stairs/curbs,
 * gravity, and ground detection.
 * pos is feet position {x, y, z}.
 */
export function moveCharacter(pos, vel, dt, radius, height, colliders, stepHeight = 0.48) {
  let onGround = false;

  // Helper: check if character AABB at testPos overlaps any solid collider
  function overlapsAny(px, py, pz) {
    const minX = px - radius;
    const maxX = px + radius;
    const minY = py;
    const maxY = py + height;
    const minZ = pz - radius;
    const maxZ = pz + radius;

    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (b.triggerOnly) continue;
      if (
        maxX > b.min.x + 1e-4 &&
        minX < b.max.x - 1e-4 &&
        maxY > b.min.y + 1e-4 &&
        minY < b.max.y - 1e-4 &&
        maxZ > b.min.z + 1e-4 &&
        minZ < b.max.z - 1e-4
      ) {
        return b;
      }
    }
    return null;
  }

  // 1. Move along X with step-up support
  const dx = vel.x * dt;
  if (Math.abs(dx) > 1e-7) {
    const targetX = pos.x + dx;
    if (!overlapsAny(targetX, pos.y, pos.z)) {
      pos.x = targetX;
    } else {
      // Try stepping up onto stairs/curb
      let stepped = false;
      for (let h = 0.12; h <= stepHeight; h += 0.12) {
        if (!overlapsAny(targetX, pos.y + h, pos.z)) {
          pos.x = targetX;
          pos.y += h;
          stepped = true;
          break;
        }
      }
      if (!stepped) {
        // Binary push close to wall
        let lo = 0, hi = 1;
        for (let k = 0; k < 5; k++) {
          const mid = (lo + hi) * 0.5;
          if (!overlapsAny(pos.x + dx * mid, pos.y, pos.z)) lo = mid;
          else hi = mid;
        }
        pos.x += dx * lo;
        vel.x = 0;
      }
    }
  }

  // 2. Move along Z with step-up support
  const dz = vel.z * dt;
  if (Math.abs(dz) > 1e-7) {
    const targetZ = pos.z + dz;
    if (!overlapsAny(pos.x, pos.y, targetZ)) {
      pos.z = targetZ;
    } else {
      let stepped = false;
      for (let h = 0.12; h <= stepHeight; h += 0.12) {
        if (!overlapsAny(pos.x, pos.y + h, targetZ)) {
          pos.z = targetZ;
          pos.y += h;
          stepped = true;
          break;
        }
      }
      if (!stepped) {
        let lo = 0, hi = 1;
        for (let k = 0; k < 5; k++) {
          const mid = (lo + hi) * 0.5;
          if (!overlapsAny(pos.x, pos.y, pos.z + dz * mid)) lo = mid;
          else hi = mid;
        }
        pos.z += dz * lo;
        vel.z = 0;
      }
    }
  }

  // 3. Move along Y (gravity / jump)
  const dy = vel.y * dt;
  const targetY = pos.y + dy;
  if (!overlapsAny(pos.x, targetY, pos.z)) {
    pos.y = targetY;
  } else {
    let lo = 0, hi = 1;
    for (let k = 0; k < 6; k++) {
      const mid = (lo + hi) * 0.5;
      if (!overlapsAny(pos.x, pos.y + dy * mid, pos.z)) lo = mid;
      else hi = mid;
    }
    pos.y += dy * lo;
    if (dy <= 0) {
      onGround = true;
    }
    vel.y = 0;
  }

  // Ground probe slightly beneath feet
  if (!onGround && vel.y <= 0 && overlapsAny(pos.x, pos.y - 0.05, pos.z)) {
    onGround = true;
  }

  // Floor safety clamp
  if (pos.y < 0) {
    pos.y = 0;
    if (vel.y < 0) vel.y = 0;
    onGround = true;
  }

  return { onGround };
}
