// Thrown Grenades, Smoke Clouds, Planted/Dropped C4, Dropped Guns, Bullet Tracers & Particles
import { Vec3, Mat4, raycastWorld, hasLineOfSight, anglesToDir } from '../engine/math3d.js';
import { WEAPONS } from '../config/weapons.js';

export class WorldEffectsManager {
  constructor() {
    this.grenades = [];
    this.smokeClouds = [];
    this.droppedItems = []; // { type: 'weapon'|'c4', weaponId, mag, reserve, skinId, pos, vel, ttl }
    this.tracers = [];
    this.particles = [];
    this.decals = [];
    this.plantedC4 = null; // { pos, site, timer, totalTime, beepTimer, defuserId, defused, exploded }
  }

  resetForRound() {
    this.grenades = [];
    this.smokeClouds = [];
    this.droppedItems = [];
    this.tracers = [];
    this.particles = [];
    // Keep decals capped or clear fresh each round
    this.decals = [];
    this.plantedC4 = null;
  }

  spawnGrenade(owner, grenadeId, origin, dir) {
    const def = WEAPONS[grenadeId];
    if (!def) return;
    this.grenades.push({
      ownerId: owner.id,
      ownerTeam: owner.team,
      grenadeId,
      grenadeType: def.grenadeType,
      pos: Vec3.clone(origin),
      vel: {
        x: dir.x * 16.5 + owner.vel.x * 0.35,
        y: dir.y * 16.5 + 2.6,
        z: dir.z * 16.5 + owner.vel.z * 0.35
      },
      rot: { x: 0, y: 0, z: 0 },
      fuse: def.fuseTime || 1.6,
      active: true
    });
  }

  spawnDroppedWeapon(fighter, slot) {
    const st = fighter.slots[slot];
    if (!st) return null;
    const dir = anglesToDir(fighter.yaw, fighter.pitch);
    const item = {
      type: 'weapon',
      weaponId: st.id,
      slot,
      mag: st.mag,
      reserve: st.reserve,
      skinId: fighter.getSkinForWeapon(st.id),
      pos: { x: fighter.pos.x + dir.x * 0.6, y: fighter.pos.y + 1.0, z: fighter.pos.z + dir.z * 0.6 },
      vel: { x: dir.x * 4.2, y: 2.0, z: dir.z * 4.2 },
      yaw: fighter.yaw,
      ttl: 45.0
    };
    fighter.slots[slot] = null;
    this.droppedItems.push(item);
    return item;
  }

  spawnDroppedC4(pos, yaw = 0) {
    this.droppedItems.push({
      type: 'c4',
      weaponId: 'c4',
      pos: { x: pos.x, y: pos.y + 0.6, z: pos.z },
      vel: { x: 0, y: 1.5, z: 0 },
      yaw,
      ttl: 999
    });
  }

  plantC4(pos, site) {
    const def = WEAPONS.c4;
    this.plantedC4 = {
      pos: { x: pos.x, y: pos.y + 0.02, z: pos.z },
      site,
      timer: def.detonateTime,
      totalTime: def.detonateTime,
      beepTimer: 0.2,
      ledOn: true,
      defuserId: null,
      defused: false,
      exploded: false
    };
    return this.plantedC4;
  }

  addTracer(from, to, color = [1.0, 0.88, 0.45]) {
    this.tracers.push({
      from: Vec3.clone(from),
      to: Vec3.clone(to),
      color,
      ttl: 0.065,
      maxTtl: 0.065
    });
  }

  addDecal(point, normal) {
    if (this.decals.length >= 65) this.decals.shift();
    this.decals.push({
      pos: Vec3.addScaled(point, normal, 0.015),
      normal: Vec3.clone(normal),
      size: 0.14 + Math.random() * 0.05
    });
  }

  spawnHitSparks(pos, isBlood = false, count = 7) {
    for (let i = 0; i < count; i++) {
      const speed = isBlood ? 2.4 + Math.random() * 2.5 : 3.5 + Math.random() * 4.5;
      this.particles.push({
        pos: Vec3.clone(pos),
        vel: {
          x: (Math.random() - 0.5) * speed,
          y: Math.random() * speed * 0.8 + 0.5,
          z: (Math.random() - 0.5) * speed
        },
        size: isBlood ? 0.16 : 0.11,
        color: isBlood ? [0.82, 0.08, 0.08] : [1.0, 0.82, 0.36],
        gravity: 9.5,
        ttl: isBlood ? 0.34 : 0.26,
        maxTtl: isBlood ? 0.34 : 0.26,
        emissive: isBlood ? 0.1 : 1.1
      });
    }
  }

  spawnExplosionFX(pos, scale = 1.0) {
    for (let i = 0; i < 24; i++) {
      const sp = (4 + Math.random() * 9) * scale;
      const fire = i < 14;
      this.particles.push({
        pos: { x: pos.x, y: pos.y + 0.25, z: pos.z },
        vel: {
          x: (Math.random() - 0.5) * sp,
          y: Math.random() * sp * 0.85 + 1.2,
          z: (Math.random() - 0.5) * sp
        },
        size: (fire ? 0.75 : 1.1) * scale,
        color: fire ? [1.0, 0.55 + Math.random() * 0.35, 0.12] : [0.32, 0.30, 0.28],
        gravity: fire ? 4.0 : -1.2,
        ttl: fire ? 0.45 : 0.95,
        maxTtl: fire ? 0.45 : 0.95,
        emissive: fire ? 1.4 : 0.0
      });
    }
  }

  update(dt, colliders, fighters, callbacks = {}) {
    // 1. Update Grenades
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.vel.y -= 16.5 * dt;
      const speed = Vec3.len(g.vel);
      if (speed > 0.001) {
        const dir = Vec3.scale(g.vel, 1 / speed);
        const stepDist = speed * dt;
        const hit = raycastWorld(g.pos, dir, colliders, stepDist + 0.08);
        if (hit) {
          g.pos = Vec3.addScaled(hit.point, hit.normal, 0.08);
          const vn = Vec3.dot(g.vel, hit.normal);
          g.vel.x = (g.vel.x - 2 * vn * hit.normal.x) * 0.52;
          g.vel.y = (g.vel.y - 2 * vn * hit.normal.y) * 0.48;
          g.vel.z = (g.vel.z - 2 * vn * hit.normal.z) * 0.52;
        } else {
          g.pos = Vec3.addScaled(g.pos, g.vel, dt);
        }
      }
      if (g.pos.y < 0.08) {
        g.pos.y = 0.08;
        g.vel.y = Math.abs(g.vel.y) * 0.4;
        g.vel.x *= 0.75;
        g.vel.z *= 0.75;
      }
      g.rot.x += dt * 7;
      g.rot.z += dt * 5;
      g.fuse -= dt;

      if (g.fuse <= 0) {
        this.detonateGrenade(g, colliders, fighters, callbacks);
        this.grenades.splice(i, 1);
      }
    }

    // 2. Update Smoke Clouds
    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      const s = this.smokeClouds[i];
      s.age += dt;
      if (s.age >= s.duration) {
        this.smokeClouds.splice(i, 1);
      }
    }

    // 3. Update Dropped Items & Pickup checks
    for (let i = this.droppedItems.length - 1; i >= 0; i--) {
      const item = this.droppedItems[i];
      item.ttl -= dt;
      if (item.ttl <= 0) {
        this.droppedItems.splice(i, 1);
        continue;
      }

      if (item.pos.y > 0.12 || Math.abs(item.vel.y) > 0.05) {
        item.vel.y -= 15.0 * dt;
        const hit = raycastWorld(item.pos, { x: 0, y: -1, z: 0 }, colliders, Math.max(0.2, -item.vel.y * dt + 0.15));
        if (hit && item.vel.y <= 0) {
          item.pos.y = hit.point.y + 0.12;
          item.vel = { x: 0, y: 0, z: 0 };
        } else {
          item.pos = Vec3.addScaled(item.pos, item.vel, dt);
          if (item.pos.y < 0.12) {
            item.pos.y = 0.12;
            item.vel = { x: 0, y: 0, z: 0 };
          }
        }
      }

      // Auto-pickup check
      for (const f of fighters) {
        if (!f.alive) continue;
        if (Vec3.dist(f.pos, item.pos) > 1.55) continue;

        if (item.type === 'c4' && f.team === 'T' && !f.slots[5]) {
          f.slots[5] = true;
          callbacks.onPickupC4?.(f);
          this.droppedItems.splice(i, 1);
          break;
        } else if (item.type === 'weapon' && item.slot && !f.slots[item.slot] && item.ttl < 44.2) {
          f.slots[item.slot] = {
            id: item.weaponId,
            mag: item.mag,
            reserve: item.reserve
          };
          callbacks.onPickupWeapon?.(f, item.weaponId);
          this.droppedItems.splice(i, 1);
          break;
        }
      }
    }

    // 4. Update Planted C4 Countdown
    if (this.plantedC4 && !this.plantedC4.defused && !this.plantedC4.exploded) {
      const c4 = this.plantedC4;
      c4.timer -= dt;
      c4.beepTimer -= dt;
      const urgency = Math.max(0, Math.min(1, 1 - c4.timer / c4.totalTime));
      if (c4.beepTimer <= 0) {
        c4.beepTimer = Math.max(0.11, 0.95 - urgency * 0.84);
        c4.ledOn = true;
        callbacks.onC4Beep?.(c4.pos, urgency);
      } else if (c4.beepTimer < 0.08) {
        c4.ledOn = false;
      }

      if (c4.timer <= 0) {
        c4.exploded = true;
        this.spawnExplosionFX(c4.pos, 2.5);
        callbacks.onC4Explode?.(c4);
      }
    }

    // 5. Update Tracers & Particles
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].ttl -= dt;
      if (this.tracers[i].ttl <= 0) this.tracers.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.ttl -= dt;
      if (p.ttl <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.pos = Vec3.addScaled(p.pos, p.vel, dt);
      if (p.pos.y < 0.04) {
        p.pos.y = 0.04;
        p.vel.y = 0;
      }
    }
  }

  detonateGrenade(g, colliders, fighters, callbacks) {
    const def = WEAPONS[g.grenadeId];
    if (g.grenadeType === 'he') {
      this.spawnExplosionFX(g.pos, 1.0);
      callbacks.onExplosionSound?.(g.pos, false);

      const radius = def.blastRadius || 6.8;
      for (const f of fighters) {
        if (!f.alive) continue;
        const eye = f.getEyePos();
        const d = Vec3.dist(g.pos, eye);
        if (d > radius) continue;
        const los = hasLineOfSight({ x: g.pos.x, y: g.pos.y + 0.2, z: g.pos.z }, eye, colliders);
        const coverMult = los ? 1.0 : 0.32;
        const rawDmg = Math.round(def.damage * (1 - d / radius) * coverMult);
        if (rawDmg > 1) {
          callbacks.onGrenadeDamage?.(g.ownerId, f, rawDmg, 'he_grenade');
        }
      }
    } else if (g.grenadeType === 'flash') {
      this.particles.push({
        pos: Vec3.clone(g.pos),
        vel: { x: 0, y: 0, z: 0 },
        size: 3.5,
        color: [1, 1, 0.92],
        gravity: 0,
        ttl: 0.16,
        maxTtl: 0.16,
        emissive: 2.5
      });
      callbacks.onExplosionSound?.(g.pos, false);

      const maxR = def.blastRadius || 24.0;
      for (const f of fighters) {
        if (!f.alive) continue;
        const eye = f.getEyePos();
        const delta = Vec3.sub(g.pos, eye);
        const d = Vec3.len(delta);
        if (d > maxR) continue;
        if (!hasLineOfSight(eye, { x: g.pos.x, y: g.pos.y + 0.15, z: g.pos.z }, colliders)) continue;

        const lookDir = anglesToDir(f.yaw, f.pitch);
        const toFlash = Vec3.scale(delta, 1 / Math.max(d, 0.01));
        const facing = Vec3.dot(lookDir, toFlash); // 1 = staring right at flashbang, -1 = turned away
        const angleFactor = facing > 0.2 ? 1.0 : facing > -0.25 ? 0.55 : 0.18;
        const distFactor = Math.max(0.25, 1 - d / maxR);
        const blindDuration = 3.3 * angleFactor * distFactor;

        if (blindDuration > 0.35) {
          f.flashBlindTimer = Math.max(f.flashBlindTimer, blindDuration);
          f.flashBlindPeak = Math.max(f.flashBlindPeak, Math.min(1, angleFactor * distFactor * 1.35));
          callbacks.onFighterFlashed?.(f, blindDuration);
        }
      }
    } else if (g.grenadeType === 'smoke') {
      const puffs = [];
      for (let k = 0; k < 14; k++) {
        const ang = (k / 14) * Math.PI * 2;
        const r = (k % 3) * 1.15;
        puffs.push({
          ox: Math.cos(ang) * r,
          oy: 0.85 + (k % 3) * 0.58,
          oz: Math.sin(ang) * r,
          size: 3.2 + (k % 2) * 0.8,
          spin: (k % 2 === 0 ? 1 : -1) * 0.25
        });
      }
      this.smokeClouds.push({
        pos: { x: g.pos.x, y: g.pos.y + 1.1, z: g.pos.z },
        radius: def.smokeRadius || 4.4,
        duration: def.smokeDuration || 15.0,
        age: 0,
        active: true,
        puffs
      });
      callbacks.onSmokePop?.(g.pos);
    }
  }

  /**
   * Append renderable SceneNodes & Transparent Billboards to frame scene
   */
  collectRenderables(renderer, weaponFactory, time, opaqueNodes, transparentItems) {
    // Grenades in flight
    for (const g of this.grenades) {
      const m = Mat4.create();
      Mat4.composeTRS(m, g.pos, g.rot, { x: 1.25, y: 1.25, z: 1.25 });
      transparentItems.push({
        visible: true,
        mesh: weaponFactory.getGrenadeMesh(g.grenadeId),
        matrix: m,
        material: {
          texture: renderer.texLib.textures.white,
          color: [1, 1, 1],
          metallic: 0.4,
          alpha: 1.0
        }
      });
    }

    // Planted C4
    if (this.plantedC4 && !this.plantedC4.exploded) {
      const { packMesh, ledMesh } = weaponFactory.getC4Mesh();
      const m = Mat4.create();
      Mat4.composeTRS(m, this.plantedC4.pos, { x: 0, y: 0.4, z: 0 }, { x: 1.35, y: 1.35, z: 1.35 });
      transparentItems.push({
        visible: true,
        mesh: packMesh,
        matrix: m,
        material: { texture: renderer.texLib.textures.white, color: [1, 1, 1], alpha: 1.0 }
      });
      if (this.plantedC4.ledOn && !this.plantedC4.defused) {
        transparentItems.push({
          visible: true,
          billboard: true,
          pos: { x: this.plantedC4.pos.x, y: this.plantedC4.pos.y + 0.18, z: this.plantedC4.pos.z },
          size: 0.36,
          material: {
            texture: renderer.texLib.textures.soft_puff,
            color: [1.0, 0.14, 0.14],
            alpha: 0.9,
            emissive: 1.8,
            unlit: true
          }
        });
      }
    }

    // Dropped Weapons & C4
    for (const item of this.droppedItems) {
      const m = Mat4.create();
      if (item.type === 'c4') {
        const { packMesh } = weaponFactory.getC4Mesh();
        Mat4.composeTRS(m, item.pos, { x: 0, y: time * 1.4, z: 0 }, { x: 1.25, y: 1.25, z: 1.25 });
        transparentItems.push({
          visible: true,
          mesh: packMesh,
          matrix: m,
          material: { texture: renderer.texLib.textures.white, color: [1, 0.95, 0.85], emissive: 0.15, alpha: 1 }
        });
      } else {
        const parts = weaponFactory.getWeaponMeshes(item.weaponId);
        if (parts.bodyMesh) {
          Mat4.composeTRS(m, item.pos, { x: 0, y: item.yaw, z: Math.PI * 0.46 }, { x: 1.15, y: 1.15, z: 1.15 });
          transparentItems.push({
            visible: true,
            mesh: parts.bodyMesh,
            matrix: m,
            material: {
              texture: renderer.texLib.getSkinTexture(item.skinId || 'default'),
              color: [1, 1, 1],
              metallic: 0.5,
              alpha: 1
            }
          });
        }
      }
    }

    // Wall Bullet Decals
    for (const d of this.decals) {
      const m = Mat4.create();
      Mat4.identity(m);
      Mat4.translate(m, m, d.pos);
      if (Math.abs(d.normal.y) > 0.8) {
        Mat4.rotateX(m, m, d.normal.y > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
      } else {
        const yaw = Math.atan2(d.normal.x, d.normal.z);
        Mat4.rotateY(m, m, yaw);
      }
      Mat4.scale(m, m, { x: d.size, y: d.size, z: d.size });
      transparentItems.push({
        visible: true,
        mesh: renderer.unitQuadXY,
        matrix: m,
        material: {
          texture: renderer.texLib.textures.bullet_hole,
          color: [1, 1, 1],
          alpha: 0.85,
          unlit: true
        }
      });
    }

    // Bullet Tracers
    for (const tr of this.tracers) {
      const mid = Vec3.lerp(tr.from, tr.to, 0.5);
      const diff = Vec3.sub(tr.to, tr.from);
      const len = Vec3.len(diff);
      if (len < 0.2) continue;
      const yaw = Math.atan2(-diff.x, -diff.z);
      const pitch = Math.asin(Math.max(-1, Math.min(1, diff.y / len)));

      const m = Mat4.create();
      Mat4.identity(m);
      Mat4.translate(m, m, mid);
      Mat4.rotateY(m, m, yaw);
      Mat4.rotateX(m, m, pitch);
      Mat4.scale(m, m, { x: 0.028, y: 0.028, z: Math.min(len * 0.85, 16.0) });

      transparentItems.push({
        visible: true,
        mesh: renderer.unitBox,
        matrix: m,
        material: {
          texture: renderer.texLib.textures.white,
          color: tr.color,
          alpha: (tr.ttl / tr.maxTtl) * 0.85,
          emissive: 1.8,
          unlit: true
        }
      });
    }

    // Particles
    for (const p of this.particles) {
      transparentItems.push({
        visible: true,
        billboard: true,
        pos: p.pos,
        size: p.size,
        material: {
          texture: renderer.texLib.textures.soft_puff,
          color: p.color,
          alpha: Math.min(1, (p.ttl / p.maxTtl) * 1.2),
          emissive: p.emissive || 0,
          unlit: true
        }
      });
    }

    // Smoke Clouds (thick multi-puff billboards)
    for (const s of this.smokeClouds) {
      const grow = Math.min(1, s.age / 0.65);
      const fade = s.age > s.duration - 2.0 ? Math.max(0, (s.duration - s.age) / 2.0) : 1.0;
      for (const pf of s.puffs) {
        transparentItems.push({
          visible: true,
          billboard: true,
          pos: {
            x: s.pos.x + pf.ox * grow,
            y: s.pos.y - 0.9 + pf.oy * grow,
            z: s.pos.z + pf.oz * grow
          },
          size: pf.size * grow,
          spin: time * pf.spin,
          material: {
            texture: renderer.texLib.textures.soft_puff,
            color: [0.84, 0.85, 0.86],
            alpha: 0.86 * fade,
            unlit: true
          }
        });
      }
    }
  }
}
