// Unified Tactical Fighter State & Physics (used by both Human Player and AI Bots)
import { WEAPONS, WEAPON_SLOTS, ARMS_RACE_LADDER } from '../config/weapons.js';
import { clamp, lerp, moveCharacter } from '../engine/math3d.js';

export class Fighter {
  constructor({
    id,
    name,
    team = 'CT',
    isBot = false,
    knifeId = 'karambit',
    equippedSkins = {}
  }) {
    this.id = id;
    this.name = name;
    this.team = team; // 'CT' | 'T'
    this.isBot = isBot;
    this.knifeId = knifeId;
    this.equippedSkins = equippedSkins;

    // Spatial & physics
    this.pos = { x: 0, y: 0, z: 0 };
    this.vel = { x: 0, y: 0, z: 0 };
    this.yaw = 0;
    this.pitch = 0;
    this.onGround = true;
    this.crouching = false;
    this.crouchAmount = 0; // 0..1 smooth

    // Vitals & Economy
    this.alive = true;
    this.health = 100;
    this.armor = 0;
    this.hasHelmet = false;
    this.hasDefuseKit = false;
    this.money = 800;

    // Scoreboard stats
    this.kills = 0;
    this.deaths = 0;
    this.assists = 0;
    this.headshots = 0;
    this.mvps = 0;
    this.armsRaceLevel = 0;
    this.armsRaceKillsOnLevel = 0;
    this.damageContributors = {}; // attackerId -> dmg

    // Inventory slots
    this.slots = {
      [WEAPON_SLOTS.PRIMARY]: null,   // { id, mag, reserve }
      [WEAPON_SLOTS.SECONDARY]: null, // { id, mag, reserve }
      [WEAPON_SLOTS.KNIFE]: { id: knifeId, mag: 0, reserve: 0 },
      [WEAPON_SLOTS.GRENADE]: [],     // array of grenade ids: ['he_grenade', 'flashbang', 'smoke_grenade']
      [WEAPON_SLOTS.C4]: false
    };
    this.selectedGrenadeIdx = 0;
    this.activeSlot = WEAPON_SLOTS.SECONDARY;

    // Weapon Timers & Animations
    this.fireCooldown = 0;
    this.reloadTimer = 0;
    this.reloadTotal = 0;
    this.equipTimer = 0;
    this.inspectTimer = 0;
    this.recoilAccum = 0;
    this.recoilKickVisual = 0;
    this.knifeSwingTimer = 0;
    this.scopeIndex = -1; // -1 = unscoped, 0 = zoom 1, 1 = zoom 2
    this.triggerHeldLast = false;

    // Status timers
    this.flashBlindTimer = 0;
    this.flashBlindPeak = 0;
    this.hitFlashTimer = 0;
    this.spawnShieldTimer = 0;
    this.respawnTimer = 0;
    this.deadTimer = 0;
    this.footstepDist = 0;
    this.animSeed = Math.random() * 10;

    // Plant / Defuse action progress
    this.plantingProgress = 0;
    this.defusingProgress = 0;

    this.giveStarterLoadout();
  }

  get activeWeaponId() {
    if (this.activeSlot === WEAPON_SLOTS.PRIMARY && this.slots[WEAPON_SLOTS.PRIMARY]) {
      return this.slots[WEAPON_SLOTS.PRIMARY].id;
    }
    if (this.activeSlot === WEAPON_SLOTS.SECONDARY && this.slots[WEAPON_SLOTS.SECONDARY]) {
      return this.slots[WEAPON_SLOTS.SECONDARY].id;
    }
    if (this.activeSlot === WEAPON_SLOTS.GRENADE) {
      const gList = this.slots[WEAPON_SLOTS.GRENADE];
      if (gList.length > 0) {
        return gList[this.selectedGrenadeIdx % gList.length];
      }
    }
    if (this.activeSlot === WEAPON_SLOTS.C4 && this.slots[WEAPON_SLOTS.C4]) {
      return 'c4';
    }
    return this.slots[WEAPON_SLOTS.KNIFE].id;
  }

  get activeWeaponDef() {
    return WEAPONS[this.activeWeaponId] || WEAPONS.karambit;
  }

  get activeWeaponState() {
    if (this.activeSlot === WEAPON_SLOTS.PRIMARY) return this.slots[WEAPON_SLOTS.PRIMARY];
    if (this.activeSlot === WEAPON_SLOTS.SECONDARY) return this.slots[WEAPON_SLOTS.SECONDARY];
    return null;
  }

  getSkinForWeapon(weaponId) {
    // Golden Karambit on final Arms Race level!
    if (weaponId === 'karambit' && this.armsRaceFinalKnife) {
      return 'gold';
    }
    return this.equippedSkins[weaponId] || 'default';
  }

  getEyePos() {
    const eyeHeight = 1.56 - this.crouchAmount * 0.44;
    return {
      x: this.pos.x,
      y: this.pos.y + eyeHeight,
      z: this.pos.z
    };
  }

  giveStarterLoadout(mode = 'defuse') {
    this.slots[WEAPON_SLOTS.KNIFE] = { id: this.knifeId, mag: 0, reserve: 0 };
    this.armsRaceFinalKnife = false;

    if (mode === 'arms_race') {
      this.applyArmsRaceWeapon();
      return;
    }

    const pistolId = this.team === 'CT' ? 'usp' : 'g22';
    const pDef = WEAPONS[pistolId];
    if (!this.slots[WEAPON_SLOTS.SECONDARY]) {
      this.slots[WEAPON_SLOTS.SECONDARY] = {
        id: pistolId,
        mag: pDef.magSize,
        reserve: pDef.reserveAmmo
      };
    } else {
      const curDef = WEAPONS[this.slots[WEAPON_SLOTS.SECONDARY].id];
      this.slots[WEAPON_SLOTS.SECONDARY].mag = curDef.magSize;
      this.slots[WEAPON_SLOTS.SECONDARY].reserve = curDef.reserveAmmo;
    }

    if (this.slots[WEAPON_SLOTS.PRIMARY]) {
      const primDef = WEAPONS[this.slots[WEAPON_SLOTS.PRIMARY].id];
      this.slots[WEAPON_SLOTS.PRIMARY].mag = primDef.magSize;
      this.slots[WEAPON_SLOTS.PRIMARY].reserve = primDef.reserveAmmo;
      this.activeSlot = WEAPON_SLOTS.PRIMARY;
    } else {
      this.activeSlot = WEAPON_SLOTS.SECONDARY;
    }
  }

  applyArmsRaceWeapon() {
    const lvl = clamp(this.armsRaceLevel, 0, ARMS_RACE_LADDER.length - 1);
    const wId = ARMS_RACE_LADDER[lvl];
    const wDef = WEAPONS[wId];

    this.slots[WEAPON_SLOTS.PRIMARY] = null;
    this.slots[WEAPON_SLOTS.SECONDARY] = null;
    this.slots[WEAPON_SLOTS.GRENADE] = [];
    this.slots[WEAPON_SLOTS.C4] = false;
    this.armor = 100;
    this.hasHelmet = true;

    if (wDef.category === 'knife') {
      this.slots[WEAPON_SLOTS.KNIFE] = { id: 'karambit', mag: 0, reserve: 0 };
      this.armsRaceFinalKnife = true;
      this.activeSlot = WEAPON_SLOTS.KNIFE;
    } else if (wDef.slot === WEAPON_SLOTS.PRIMARY) {
      this.slots[WEAPON_SLOTS.PRIMARY] = { id: wId, mag: wDef.magSize, reserve: wDef.reserveAmmo };
      this.activeSlot = WEAPON_SLOTS.PRIMARY;
    } else {
      this.slots[WEAPON_SLOTS.SECONDARY] = { id: wId, mag: wDef.magSize, reserve: wDef.reserveAmmo };
      this.activeSlot = WEAPON_SLOTS.SECONDARY;
    }
    this.reloadTimer = 0;
    this.scopeIndex = -1;
    this.equipTimer = 0.25;
  }

  spawnAt(spawnPt, mode = 'defuse') {
    this.pos.x = spawnPt.x;
    this.pos.y = spawnPt.y ?? 0.05;
    this.pos.z = spawnPt.z;
    this.vel = { x: 0, y: 0, z: 0 };
    this.yaw = spawnPt.yaw ?? 0;
    this.pitch = 0;
    this.alive = true;
    this.health = 100;
    this.crouching = false;
    this.crouchAmount = 0;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.inspectTimer = 0;
    this.scopeIndex = -1;
    this.flashBlindTimer = 0;
    this.deadTimer = 0;
    this.plantingProgress = 0;
    this.defusingProgress = 0;
    this.damageContributors = {};
    this.equipTimer = 0.3;

    if (mode === 'tdm') {
      this.armor = 100;
      this.hasHelmet = true;
    }
    this.giveStarterLoadout(mode);
  }

  switchSlot(slot) {
    if (!this.alive) return false;
    if (slot === WEAPON_SLOTS.PRIMARY && !this.slots[WEAPON_SLOTS.PRIMARY]) return false;
    if (slot === WEAPON_SLOTS.SECONDARY && !this.slots[WEAPON_SLOTS.SECONDARY]) return false;
    if (slot === WEAPON_SLOTS.C4 && !this.slots[WEAPON_SLOTS.C4]) return false;

    if (slot === WEAPON_SLOTS.GRENADE) {
      const gList = this.slots[WEAPON_SLOTS.GRENADE];
      if (gList.length === 0) return false;
      if (this.activeSlot === WEAPON_SLOTS.GRENADE) {
        this.selectedGrenadeIdx = (this.selectedGrenadeIdx + 1) % gList.length;
      } else {
        this.selectedGrenadeIdx = 0;
      }
    }

    if (this.activeSlot !== slot || slot === WEAPON_SLOTS.GRENADE) {
      this.activeSlot = slot;
      this.reloadTimer = 0;
      this.scopeIndex = -1;
      this.inspectTimer = 0;
      this.equipTimer = 0.28;
      this.plantingProgress = 0;
      return true;
    }
    return false;
  }

  giveWeapon(weaponId) {
    const def = WEAPONS[weaponId];
    if (!def) return false;

    if (def.category === 'knife') {
      this.knifeId = weaponId;
      this.slots[WEAPON_SLOTS.KNIFE] = { id: weaponId, mag: 0, reserve: 0 };
      this.switchSlot(WEAPON_SLOTS.KNIFE);
      return true;
    }

    if (def.category === 'grenade') {
      const list = this.slots[WEAPON_SLOTS.GRENADE];
      if (list.length >= 3) return false;
      // Max 1 HE, 1 Smoke, 2 Flash or 1 of each
      if (list.includes(weaponId)) return false;
      list.push(weaponId);
      return true;
    }

    if (def.slot === WEAPON_SLOTS.PRIMARY || def.slot === WEAPON_SLOTS.SECONDARY) {
      this.slots[def.slot] = {
        id: weaponId,
        mag: def.magSize,
        reserve: def.reserveAmmo
      };
      this.switchSlot(def.slot);
      return true;
    }
    return false;
  }

  startReload() {
    if (!this.alive || this.reloadTimer > 0) return false;
    const state = this.activeWeaponState;
    const def = this.activeWeaponDef;
    if (!state || !def.magSize) return false;
    if (state.mag >= def.magSize || state.reserve <= 0) return false;

    this.scopeIndex = -1;
    this.inspectTimer = 0;
    this.reloadTotal = def.reloadTime;
    this.reloadTimer = def.reloadTime;
    return true;
  }

  toggleScope() {
    const def = this.activeWeaponDef;
    if (!this.alive || this.reloadTimer > 0 || !def.scopeLevels || def.scopeLevels.length === 0) {
      return false;
    }
    this.scopeIndex++;
    if (this.scopeIndex >= def.scopeLevels.length) {
      this.scopeIndex = -1;
    }
    return true;
  }

  getCurrentZoom() {
    const def = this.activeWeaponDef;
    if (this.scopeIndex >= 0 && def.scopeLevels && def.scopeLevels[this.scopeIndex]) {
      return def.scopeLevels[this.scopeIndex];
    }
    return 1.0;
  }

  startInspect() {
    if (!this.alive || this.reloadTimer > 0 || this.fireCooldown > 0) return false;
    this.inspectTimer = 2.4;
    return true;
  }

  /**
   * Update movement, gravity, crouch, reload completion, and cooldowns
   * moveInput: { forward: -1..1, right: -1..1, jump: bool, crouch: bool, freeze: bool }
   */
  updatePhysics(dt, moveInput, colliders) {
    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    if (this.spawnShieldTimer > 0) this.spawnShieldTimer = Math.max(0, this.spawnShieldTimer - dt);
    if (this.flashBlindTimer > 0) this.flashBlindTimer = Math.max(0, this.flashBlindTimer - dt);

    if (!this.alive) {
      this.deadTimer += dt;
      return { footstep: false };
    }

    // Timers
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.equipTimer > 0) this.equipTimer = Math.max(0, this.equipTimer - dt);
    if (this.inspectTimer > 0) this.inspectTimer = Math.max(0, this.inspectTimer - dt);
    if (this.knifeSwingTimer > 0) this.knifeSwingTimer = Math.max(0, this.knifeSwingTimer - dt);

    this.recoilAccum = Math.max(0, this.recoilAccum - dt * 2.8);
    this.recoilKickVisual = lerp(this.recoilKickVisual, 0, Math.min(1, dt * 16));

    // Reload completion
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        const st = this.activeWeaponState;
        const def = this.activeWeaponDef;
        if (st && def.magSize) {
          const needed = def.magSize - st.mag;
          const add = Math.min(needed, st.reserve);
          st.mag += add;
          st.reserve -= add;
        }
      }
    }

    // Smooth crouch
    this.crouching = Boolean(moveInput.crouch);
    const targetCrouch = this.crouching ? 1 : 0;
    this.crouchAmount = lerp(this.crouchAmount, targetCrouch, Math.min(1, dt * 12));

    // Movement velocity
    const def = this.activeWeaponDef;
    let baseSpeed = 5.6 * (def.moveSpeed || 1.0);
    if (this.crouching) baseSpeed *= 0.52;
    if (this.scopeIndex >= 0) baseSpeed *= 0.65;
    if (this.plantingProgress > 0 || this.defusingProgress > 0) baseSpeed *= 0.1;

    let wishX = 0;
    let wishZ = 0;
    if (!moveInput.freeze) {
      const fwdX = -Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);

      wishX = fwdX * (moveInput.forward || 0) + rightX * (moveInput.right || 0);
      wishZ = fwdZ * (moveInput.forward || 0) + rightZ * (moveInput.right || 0);
      const mag = Math.hypot(wishX, wishZ);
      if (mag > 1) {
        wishX /= mag;
        wishZ /= mag;
      }
    }

    const accel = this.onGround ? 18.0 : 5.0;
    this.vel.x = lerp(this.vel.x, wishX * baseSpeed, Math.min(1, dt * accel));
    this.vel.z = lerp(this.vel.z, wishZ * baseSpeed, Math.min(1, dt * accel));

    // Jump & Gravity
    if (!moveInput.freeze && moveInput.jump && this.onGround) {
      this.vel.y = 6.9;
      this.onGround = false;
    }
    this.vel.y -= 18.5 * dt;

    const charHeight = 1.72 - this.crouchAmount * 0.42;
    const colRes = moveCharacter(this.pos, this.vel, dt, 0.35, charHeight, colliders);
    this.onGround = colRes.onGround;

    // Footstep cadence
    let footstep = false;
    const horizSpeed = Math.hypot(this.vel.x, this.vel.z);
    if (this.onGround && horizSpeed > 1.8 && !this.crouching) {
      this.footstepDist += horizSpeed * dt;
      if (this.footstepDist >= 2.35) {
        this.footstepDist = 0;
        footstep = true;
      }
    }

    return { footstep };
  }
}
