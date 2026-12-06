// Tactical Bot AI Controller for Defuse (C4 Plant/Defuse), TDM, and Arms Race
import { Vec3, clamp, lerpAngle, wrapAngle, hasLineOfSight, anglesToDir } from '../engine/math3d.js';
import { WEAPONS, WEAPON_SLOTS } from '../config/weapons.js';
import { BOT_DIFFICULTIES } from '../config/modes.js';

const BOT_SKIN_POOL = [
  'carbon', 'tiger', 'necromancer', 'genesis', 'dragon_glass', 'treasure_hunter', 'crimson_web', 'sand_storm'
];

export class BotBrain {
  constructor(fighter, difficultyId = 'medium') {
    this.fighter = fighter;
    this.setDifficulty(difficultyId);

    this.path = [];
    this.repathTimer = 0;
    this.goalSite = Math.random() < 0.5 ? 'A' : 'B';

    this.targetEnemy = null;
    this.reactionTimer = 0;
    this.burstShotsLeft = 0;
    this.burstPauseTimer = 0;
    this.aimHead = false;

    this.strafeDir = Math.random() < 0.5 ? -1 : 1;
    this.strafeTimer = 1.0 + Math.random();
    this.stuckTimer = 0;
    this.lastProgressPos = { x: 0, y: 0, z: 0 };

    // Assign fun random weapon skins to bots so dropped guns look awesome!
    for (const wId of Object.keys(WEAPONS)) {
      this.fighter.equippedSkins[wId] = BOT_SKIN_POOL[Math.floor(Math.random() * BOT_SKIN_POOL.length)];
    }
  }

  setDifficulty(id) {
    this.diff = BOT_DIFFICULTIES[id] || BOT_DIFFICULTIES.medium;
  }

  onRoundStart(mode, teamPlanSite = 'A') {
    this.path = [];
    this.repathTimer = 0.1 + Math.random() * 0.4;
    this.targetEnemy = null;
    this.goalSite = teamPlanSite;
    this.stuckTimer = 0;
    this.lastProgressPos = Vec3.clone(this.fighter.pos);
    this.autoBuy(mode);
  }

  autoBuy(mode) {
    const f = this.fighter;
    if (mode === 'arms_race') return;

    const free = mode === 'tdm';
    const spend = (cost) => {
      if (free) return true;
      if (f.money >= cost) {
        f.money -= cost;
        return true;
      }
      return false;
    };

    // Armor
    if (f.armor < 50) {
      if (free || f.money >= 2400) {
        if (spend(1000)) {
          f.armor = 100;
          f.hasHelmet = true;
        }
      } else if (f.money >= 1400 && spend(650)) {
        f.armor = 100;
      }
    }

    // CT Defuse kit
    if (mode === 'defuse' && f.team === 'CT' && !f.hasDefuseKit && f.money >= 1200) {
      if (spend(400)) f.hasDefuseKit = true;
    }

    // Primary weapon selection
    if (!f.slots[WEAPON_SLOTS.PRIMARY] || free) {
      const candidates = f.team === 'T'
        ? (Math.random() < 0.18 ? ['awm', 'akr12', 'akr', 'mp7'] : ['akr', 'akr12', 'p90', 'mp7', 'sm1014'])
        : (Math.random() < 0.18 ? ['awm', 'm4a1', 'famas', 'mp7'] : ['m4a1', 'famas', 'p90', 'mp7', 'sm1014']);

      for (const wId of candidates) {
        const w = WEAPONS[wId];
        if (free || f.money >= w.price) {
          if (spend(w.price)) {
            f.giveWeapon(wId);
            break;
          }
        }
      }
    }

    // Eco pistol upgrade
    if (!f.slots[WEAPON_SLOTS.PRIMARY] && f.money >= 700 && Math.random() < 0.65) {
      if (spend(700)) f.giveWeapon('deagle');
    }

    // Grenades
    if ((free || f.money >= 300) && Math.random() < 0.45) {
      const gChoices = ['he_grenade', 'flashbang', 'smoke_grenade'];
      const gId = gChoices[Math.floor(Math.random() * gChoices.length)];
      if (spend(WEAPONS[gId].price)) f.giveWeapon(gId);
    }

    if (f.slots[WEAPON_SLOTS.PRIMARY]) {
      f.switchSlot(WEAPON_SLOTS.PRIMARY);
    } else {
      f.switchSlot(WEAPON_SLOTS.SECONDARY);
    }
  }

  /**
   * Compute bot movement + combat actions for one tick
   * Returns { forward, right, jump, crouch, fire, plantHold, defuseHold }
   */
  update(dt, ctx) {
    const f = this.fighter;
    const out = {
      forward: 0,
      right: 0,
      jump: false,
      crouch: false,
      fire: false,
      plantHold: false,
      defuseHold: false
    };

    if (!f.alive) return out;
    if (ctx.freezeActive) return out;

    const map = ctx.map;
    const fx = ctx.fx;

    // 1. Blinded by Flashbang!
    if (f.flashBlindTimer > 0.65) {
      f.yaw += Math.sin(ctx.time * 4 + f.animSeed) * dt * 1.8;
      out.forward = -0.35;
      out.fire = Math.random() < 0.04;
      return out;
    }

    // 2. Scan for visible enemies
    this.scanForEnemies(dt, ctx);

    // 3. Reload if magazine empty (or low when safe)
    const wState = f.activeWeaponState;
    const wDef = f.activeWeaponDef;
    if (wState && wDef.magSize > 0 && f.reloadTimer <= 0) {
      if (wState.mag === 0) {
        if (wState.reserve > 0) {
          f.startReload();
        } else if (f.activeSlot === WEAPON_SLOTS.PRIMARY && f.slots[WEAPON_SLOTS.SECONDARY]) {
          f.switchSlot(WEAPON_SLOTS.SECONDARY);
        } else {
          f.switchSlot(WEAPON_SLOTS.KNIFE);
        }
      } else if (!this.targetEnemy && wState.mag < wDef.magSize * 0.35 && wState.reserve > 0) {
        f.startReload();
      }
    }

    // 4. Objective Priority: Plant C4 (Terrorist) or Defuse C4 (Counter-Terrorist)
    if (ctx.mode === 'defuse') {
      // T planting C4 inside Bomb Site
      if (f.team === 'T' && f.slots[WEAPON_SLOTS.C4] && !fx.plantedC4) {
        const inSite = map.getBombSiteAt(f.pos);
        if (inSite && (!this.targetEnemy || f.plantingProgress > 0.35)) {
          out.crouch = true;
          out.plantHold = true;
          return out;
        }
      }

      // CT defusing planted C4
      if (f.team === 'CT' && fx.plantedC4 && !fx.plantedC4.defused && !fx.plantedC4.exploded) {
        const distC4 = Vec3.dist(f.pos, fx.plantedC4.pos);
        const urgent = fx.plantedC4.timer < 11.0;
        if (distC4 < 2.35 && (!this.targetEnemy || urgent || f.defusingProgress > 0.4)) {
          // Look down toward C4
          const dx = fx.plantedC4.pos.x - f.pos.x;
          const dz = fx.plantedC4.pos.z - f.pos.z;
          f.yaw = lerpAngle(f.yaw, Math.atan2(-dx, -dz), Math.min(1, dt * 8));
          f.pitch = -0.55;
          out.crouch = true;
          out.defuseHold = true;
          return out;
        }
      }
    }

    // Ensure combat weapon is drawn when not planting
    if (f.activeSlot === WEAPON_SLOTS.C4 || f.activeSlot === WEAPON_SLOTS.GRENADE) {
      if (f.slots[WEAPON_SLOTS.PRIMARY]) f.switchSlot(WEAPON_SLOTS.PRIMARY);
      else f.switchSlot(WEAPON_SLOTS.SECONDARY);
    }

    // 5. Navigation Goal & Path Following
    this.repathTimer -= dt;
    if (this.repathTimer <= 0 || this.path.length === 0) {
      this.repathTimer = 1.4 + Math.random() * 0.9;
      const goal = this.chooseTacticalGoal(ctx);
      this.path = map.findPath(f.pos, goal);
    }

    // Advance along waypoints
    while (this.path.length > 0 && Vec3.distXZ(f.pos, this.path[0]) < 1.35) {
      this.path.shift();
    }

    let moveYaw = f.yaw;
    if (this.path.length > 0) {
      const nextPt = this.path[0];
      moveYaw = Math.atan2(-(nextPt.x - f.pos.x), -(nextPt.z - f.pos.z));
    }

    // 6. Combat Engagement vs Navigation Steering
    if (this.targetEnemy && this.targetEnemy.alive) {
      const enemy = this.targetEnemy;
      const eye = f.getEyePos();
      const targetY = enemy.pos.y + (this.aimHead ? 1.54 : 1.16) - enemy.crouchAmount * 0.35;
      const aimPt = { x: enemy.pos.x, y: targetY, z: enemy.pos.z };
      const delta = Vec3.sub(aimPt, eye);
      const dist = Vec3.len(delta);

      // Add subtle aim jitter scaled by bot difficulty
      const jitter = this.diff.aimJitter;
      const desiredYaw = Math.atan2(-delta.x, -delta.z) + Math.sin(ctx.time * 7.3 + f.animSeed) * jitter;
      const desiredPitch = clamp(
        Math.asin(clamp(delta.y / Math.max(dist, 0.1), -0.98, 0.98)) + Math.cos(ctx.time * 6.1 + f.animSeed) * jitter * 0.7,
        -1.35,
        1.35
      );

      f.yaw = lerpAngle(f.yaw, desiredYaw, Math.min(1, dt * this.diff.turnSpeed));
      f.pitch = f.pitch + (desiredPitch - f.pitch) * Math.min(1, dt * this.diff.turnSpeed);

      // Scope in with AWM at medium/long range
      if (f.activeWeaponId === 'awm' && dist > 9 && f.scopeIndex < 0) {
        f.toggleScope();
      }

      // Strafe / crouch during gunfight
      this.strafeTimer -= dt;
      if (this.strafeTimer <= 0) {
        this.strafeTimer = 0.65 + Math.random() * 0.9;
        this.strafeDir = Math.random() < 0.5 ? -1 : 1;
      }

      if (f.activeWeaponDef.category === 'knife') {
        // Rush into melee range!
        const relMove = wrapAngle(moveYaw - f.yaw);
        out.forward = Math.cos(relMove);
        out.right = -Math.sin(relMove);
        if (dist < 2.6) out.fire = true;
      } else {
        if (Math.random() < this.diff.strafeChance) {
          out.right = this.strafeDir * 0.78;
        }
        out.forward = dist > 18 ? 0.6 : dist < 5 ? -0.4 : 0.0;
        out.crouch = dist > 14 && this.diff.strafeChance > 0.45 && Math.sin(ctx.time * 2 + f.animSeed) > 0.45;

        // Fire burst once reaction time elapsed and aim is aligned
        const yawErr = Math.abs(wrapAngle(desiredYaw - f.yaw));
        if (this.reactionTimer <= 0 && yawErr < 0.24 && f.reloadTimer <= 0) {
          if (this.burstPauseTimer > 0) {
            this.burstPauseTimer -= dt;
          } else {
            if (this.burstShotsLeft <= 0) {
              const [minB, maxB] = this.diff.burstLength;
              this.burstShotsLeft = minB + Math.floor(Math.random() * (maxB - minB + 1));
            }
            out.fire = true;
            if (f.fireCooldown <= 0.01) {
              this.burstShotsLeft--;
              if (this.burstShotsLeft <= 0) {
                this.burstPauseTimer = this.diff.burstPause;
              }
            }
          }
        }
      }
    } else {
      // Smoothly look along movement path
      if (f.scopeIndex >= 0) f.scopeIndex = -1;
      f.yaw = lerpAngle(f.yaw, moveYaw, Math.min(1, dt * 6.5));
      f.pitch = f.pitch + (0 - f.pitch) * Math.min(1, dt * 5.0);

      if (this.path.length > 0) {
        const rel = wrapAngle(moveYaw - f.yaw);
        out.forward = Math.cos(rel);
        out.right = -Math.sin(rel);
      }
    }

    // 7. Unstuck detector
    if (Math.abs(out.forward) > 0.3 || Math.abs(out.right) > 0.3) {
      if (Vec3.distXZ(f.pos, this.lastProgressPos) < 0.25) {
        this.stuckTimer += dt;
        if (this.stuckTimer > 0.75) {
          out.jump = true;
          out.right = this.strafeDir;
          this.repathTimer = 0;
          this.stuckTimer = 0;
        }
      } else {
        this.lastProgressPos = Vec3.clone(f.pos);
        this.stuckTimer = 0;
      }
    }

    return out;
  }

  scanForEnemies(dt, ctx) {
    const f = this.fighter;
    const eye = f.getEyePos();
    const look = anglesToDir(f.yaw, f.pitch);

    let bestEnemy = null;
    let bestScore = Infinity;

    for (const other of ctx.fighters) {
      if (!other.alive || other.id === f.id) continue;
      if (ctx.mode !== 'free_for_all' && other.team === f.team) continue;

      const otherEye = other.getEyePos();
      const delta = Vec3.sub(otherEye, eye);
      const dist = Vec3.len(delta);
      if (dist > 68) continue;

      const dir = Vec3.scale(delta, 1 / Math.max(dist, 0.01));
      const dot = Vec3.dot(look, dir);

      // Wide 150-deg vision cone, or 360 awareness if close (<6m) or recently damaged by them
      const damagedMe = Boolean(f.damageContributors[other.id]);
      if (dot < -0.26 && dist > 6.0 && !damagedMe) continue;

      if (!hasLineOfSight(eye, otherEye, ctx.map.colliders, ctx.fx.smokeClouds)) continue;

      const score = dist - dot * 6.0;
      if (score < bestScore) {
        bestScore = score;
        bestEnemy = other;
      }
    }

    if (bestEnemy !== this.targetEnemy) {
      this.targetEnemy = bestEnemy;
      if (bestEnemy) {
        this.reactionTimer = this.diff.reactionTime * (0.75 + Math.random() * 0.5);
        this.aimHead = Math.random() < this.diff.headshotChance;
      }
    } else if (this.reactionTimer > 0) {
      this.reactionTimer -= dt;
    }
  }

  chooseTacticalGoal(ctx) {
    const f = this.fighter;
    const map = ctx.map;
    const fx = ctx.fx;

    if (ctx.mode === 'defuse') {
      // If C4 is planted, everyone converges on the planted bomb site!
      if (fx.plantedC4 && !fx.plantedC4.defused && !fx.plantedC4.exploded) {
        if (f.team === 'CT') {
          return fx.plantedC4.pos;
        }
        // T guards near planted C4
        const angle = f.animSeed;
        return {
          x: fx.plantedC4.pos.x + Math.cos(angle) * 3.5,
          y: fx.plantedC4.pos.y,
          z: fx.plantedC4.pos.z + Math.sin(angle) * 3.5
        };
      }

      // If C4 is dropped on ground, T bots go pick it up!
      if (f.team === 'T') {
        const droppedC4 = fx.droppedItems.find(i => i.type === 'c4');
        if (droppedC4) return droppedC4.pos;

        const targetSite = map.bombSites[this.goalSite] || map.bombSites.A;
        if (f.slots[WEAPON_SLOTS.C4]) {
          return targetSite.center;
        }
        // Escort around target site
        return {
          x: targetSite.center.x + Math.cos(f.animSeed) * 2.5,
          y: targetSite.center.y,
          z: targetSite.center.z + Math.sin(f.animSeed) * 2.5
        };
      }

      // CT patrols A, B, and Mid before plant
      const patrolSpots = [
        map.bombSites.A.center,
        map.bombSites.B.center,
        { x: 0, y: 0, z: -8 },
        { x: 16, y: 0, z: -2 },
        { x: -16, y: 0, z: -2 }
      ];
      return patrolSpots[Math.floor((ctx.time * 0.08 + f.animSeed) % patrolSpots.length)];
    }

    // TDM & Arms Race: dynamic roaming across active hotspots
    const roam = map.waypoints[Math.floor(Math.random() * map.waypoints.length)];
    return { x: roam.x, y: roam.y, z: roam.z };
  }
}
