// Core Tactical Match, Ballistics, Economy, Round Rules & Bot Orchestrator
import {
  WEAPONS,
  WEAPON_SLOTS,
  EQUIPMENT_SHOP,
  ARMS_RACE_LADDER,
  computeBulletDamage
} from '../config/weapons.js';
import { GAME_MODES, BOT_NAMES_CT, BOT_NAMES_T } from '../config/modes.js';
import {
  Vec3,
  clamp,
  wrapAngle,
  anglesToDir,
  raycastWorld,
  rayIntersectAABB,
  rayIntersectSphere,
  hasLineOfSight
} from '../engine/math3d.js';
import { Fighter } from '../entities/Fighter.js';
import { getFighterHitboxes } from '../entities/CharacterModel.js';
import { WorldEffectsManager } from '../entities/Projectiles.js';
import { BotBrain } from '../entities/BotAI.js';

export class MatchManager {
  constructor({ map, profile, sound = null, events = {} }) {
    this.map = map;
    this.profile = profile;
    this.sound = sound;
    this.events = events;

    this.fx = new WorldEffectsManager();
    this.fighters = [];
    this.botBrains = new Map(); // fighterId -> BotBrain
    this.player = null;

    this.mode = 'defuse';
    this.modeDef = GAME_MODES.defuse;
    this.teamSize = 5;
    this.botDifficulty = 'medium';

    // Match & Round state
    this.phase = 'live'; // 'freeze' | 'live' | 'round_end' | 'match_end'
    this.roundNumber = 1;
    this.score = { CT: 0, T: 0 };
    this.lossStreak = { CT: 0, T: 0 };
    this.phaseTimer = 0;
    this.buyTimer = 0;
    this.matchTime = 0;
    this.winnerTeam = null;
    this.roundBanner = '';
    this.killfeed = []; // { killerName, killerTeam, victimName, victimTeam, weaponId, headshot, time }
  }

  startMatch({
    mode = 'defuse',
    playerTeam = 'CT',
    teamSize = 5,
    botDifficulty = 'medium'
  } = {}) {
    this.mode = mode;
    this.modeDef = GAME_MODES[mode] || GAME_MODES.defuse;
    this.teamSize = clamp(teamSize, 1, 6);
    this.botDifficulty = botDifficulty;

    this.fighters = [];
    this.botBrains.clear();
    this.score = { CT: 0, T: 0 };
    this.lossStreak = { CT: 0, T: 0 };
    this.roundNumber = 1;
    this.matchTime = 0;
    this.winnerTeam = null;
    this.killfeed = [];

    // Create Human Player
    this.player = new Fighter({
      id: 'player',
      name: this.profile.data.nickname || 'Operative',
      team: playerTeam,
      isBot: false,
      knifeId: this.profile.data.knifeId,
      equippedSkins: this.profile.data.equippedSkins
    });
    this.player.money = this.modeDef.startMoney || 800;
    this.fighters.push(this.player);

    // Populate Teammate & Enemy Bots
    const ctNeeded = this.teamSize - (playerTeam === 'CT' ? 1 : 0);
    const tNeeded = this.teamSize - (playerTeam === 'T' ? 1 : 0);

    for (let i = 0; i < ctNeeded; i++) {
      const bot = new Fighter({
        id: `bot_ct_${i}`,
        name: BOT_NAMES_CT[i % BOT_NAMES_CT.length],
        team: 'CT',
        isBot: true,
        knifeId: ['karambit', 'm9_bayonet', 'butterfly'][i % 3]
      });
      bot.money = this.modeDef.startMoney || 800;
      this.fighters.push(bot);
      this.botBrains.set(bot.id, new BotBrain(bot, botDifficulty));
    }

    for (let i = 0; i < tNeeded; i++) {
      const bot = new Fighter({
        id: `bot_t_${i}`,
        name: BOT_NAMES_T[i % BOT_NAMES_T.length],
        team: 'T',
        isBot: true,
        knifeId: ['karambit', 'm9_bayonet', 'butterfly'][(i + 1) % 3]
      });
      bot.money = this.modeDef.startMoney || 800;
      this.fighters.push(bot);
      this.botBrains.set(bot.id, new BotBrain(bot, botDifficulty));
    }

    if (this.mode === 'defuse') {
      this.beginDefuseRound();
    } else {
      this.beginRespawnMatch();
    }
  }

  beginDefuseRound() {
    this.fx.resetForRound();
    this.phase = 'freeze';
    this.phaseTimer = this.modeDef.freezeTime;
    this.buyTimer = this.modeDef.buyTime;
    this.roundBanner = `РАУНД ${this.roundNumber} — ПОДГОТОВКА`;

    // Clear C4 from all T players, then assign C4 to one Terrorist
    const tFighters = this.fighters.filter(f => f.team === 'T');
    const ctFighters = this.fighters.filter(f => f.team === 'CT');

    tFighters.forEach((f, idx) => {
      f.slots[WEAPON_SLOTS.C4] = false;
      const sp = this.map.spawns.T[idx % this.map.spawns.T.length];
      f.spawnAt(sp, 'defuse');
    });
    ctFighters.forEach((f, idx) => {
      const sp = this.map.spawns.CT[idx % this.map.spawns.CT.length];
      f.spawnAt(sp, 'defuse');
    });

    if (tFighters.length > 0) {
      // Rotate C4 carrier by round number (so human T also gets C4 frequently!)
      const carrier = tFighters[(this.roundNumber - 1) % tFighters.length];
      carrier.slots[WEAPON_SLOTS.C4] = true;
    }

    // Bots buy & pick team site strategy ('A' or 'B')
    const teamSite = Math.random() < 0.5 ? 'A' : 'B';
    for (const brain of this.botBrains.values()) {
      brain.onRoundStart('defuse', teamSite);
    }

    this.events.onAnnouncement?.(`Раунд ${this.roundNumber}`, 'Купите снаряжение!');
  }

  beginRespawnMatch() {
    this.fx.resetForRound();
    this.phase = 'live';
    this.phaseTimer = this.modeDef.matchTime || 300;
    this.buyTimer = 9999;

    const ctFighters = this.fighters.filter(f => f.team === 'CT');
    const tFighters = this.fighters.filter(f => f.team === 'T');

    ctFighters.forEach((f, idx) => {
      f.spawnAt(this.map.spawns.CT[idx % this.map.spawns.CT.length], this.mode);
      f.spawnShieldTimer = this.modeDef.spawnShield || 2.0;
    });
    tFighters.forEach((f, idx) => {
      f.spawnAt(this.map.spawns.T[idx % this.map.spawns.T.length], this.mode);
      f.spawnShieldTimer = this.modeDef.spawnShield || 2.0;
    });

    for (const brain of this.botBrains.values()) {
      brain.onRoundStart(this.mode, 'A');
    }

    this.events.onAnnouncement?.(this.modeDef.name, 'В бой!');
  }

  respawnFighter(f) {
    const pool = this.mode === 'arms_race'
      ? this.map.spawns.FFA
      : this.map.spawns[f.team];

    // Choose spawn farthest from alive enemies
    let bestSp = pool[0];
    let bestMinDist = -1;
    for (const sp of pool) {
      let minEnemyDist = 999;
      for (const other of this.fighters) {
        if (!other.alive || other.team === f.team) continue;
        const d = Math.hypot(sp.x - other.pos.x, sp.z - other.pos.z);
        if (d < minEnemyDist) minEnemyDist = d;
      }
      if (minEnemyDist > bestMinDist) {
        bestMinDist = minEnemyDist;
        bestSp = sp;
      }
    }

    f.spawnAt(bestSp, this.mode);
    f.spawnShieldTimer = this.modeDef.spawnShield || 2.0;

    if (f.isBot) {
      const brain = this.botBrains.get(f.id);
      brain?.onRoundStart(this.mode, Math.random() < 0.5 ? 'A' : 'B');
    }
  }

  canBuy(fighter) {
    if (!fighter.alive || this.phase === 'match_end') return false;
    if (this.mode === 'arms_race') return false;
    if (this.mode === 'tdm') return true;
    return this.buyTimer > 0 && this.map.isInSpawnZone(fighter.pos, fighter.team);
  }

  buyItem(fighter, itemId) {
    if (!this.canBuy(fighter)) {
      return { ok: false, reason: 'Время или зона закупки недоступны' };
    }

    const free = Boolean(this.modeDef.freeShop);

    // Check equipment first
    const eq = EQUIPMENT_SHOP.find(e => e.id === itemId);
    if (eq) {
      if (eq.team !== 'BOTH' && eq.team !== fighter.team && !free) {
        return { ok: false, reason: 'Недоступно для вашей команды' };
      }
      if (eq.id === 'kevlar') {
        if (fighter.armor >= 100) return { ok: false, reason: 'Броня уже полная' };
        if (!free && fighter.money < eq.price) return { ok: false, reason: 'Не хватает денег ($)' };
        if (!free) fighter.money -= eq.price;
        fighter.armor = 100;
        return { ok: true, name: eq.name };
      }
      if (eq.id === 'kevlar_helmet') {
        if (fighter.armor >= 100 && fighter.hasHelmet) return { ok: false, reason: 'Броня и шлем уже есть' };
        const cost = fighter.armor >= 100 ? 350 : eq.price;
        if (!free && fighter.money < cost) return { ok: false, reason: 'Не хватает денег ($)' };
        if (!free) fighter.money -= cost;
        fighter.armor = 100;
        fighter.hasHelmet = true;
        return { ok: true, name: eq.name };
      }
      if (eq.id === 'defuse_kit') {
        if (fighter.team !== 'CT') return { ok: false, reason: 'Только для Спецназа' };
        if (fighter.hasDefuseKit) return { ok: false, reason: 'Набор сапёра уже куплен' };
        if (!free && fighter.money < eq.price) return { ok: false, reason: 'Не хватает денег ($)' };
        if (!free) fighter.money -= eq.price;
        fighter.hasDefuseKit = true;
        return { ok: true, name: eq.name };
      }
    }

    // Weapon / Grenade
    const wDef = WEAPONS[itemId];
    if (!wDef) return { ok: false, reason: 'Предмет не найден' };
    if (!free && wDef.team !== 'BOTH' && wDef.team !== fighter.team) {
      return { ok: false, reason: 'Оружие другой команды' };
    }
    if (!free && fighter.money < wDef.price) {
      return { ok: false, reason: 'Недостаточно средств ($)' };
    }

    if (wDef.category === 'grenade') {
      if (fighter.slots[WEAPON_SLOTS.GRENADE].includes(itemId)) {
        return { ok: false, reason: 'Эта граната уже есть' };
      }
      if (fighter.slots[WEAPON_SLOTS.GRENADE].length >= 3) {
        return { ok: false, reason: 'Максимум 3 гранаты' };
      }
      if (!free) fighter.money -= wDef.price;
      fighter.giveWeapon(itemId);
      return { ok: true, name: wDef.name };
    }

    // Primary / Secondary weapon
    const existing = fighter.slots[wDef.slot];
    if (existing && existing.id === itemId && existing.mag === wDef.magSize) {
      return { ok: false, reason: 'Уже экипировано' };
    }
    if (existing && !free) {
      this.fx.spawnDroppedWeapon(fighter, wDef.slot);
    }
    if (!free) fighter.money -= wDef.price;
    fighter.giveWeapon(itemId);
    return { ok: true, name: wDef.name };
  }

  dropActiveWeapon(fighter) {
    if (!fighter.alive || this.mode === 'arms_race') return false;
    if (fighter.activeSlot === WEAPON_SLOTS.PRIMARY || fighter.activeSlot === WEAPON_SLOTS.SECONDARY) {
      const dropped = this.fx.spawnDroppedWeapon(fighter, fighter.activeSlot);
      if (dropped) {
        if (fighter.slots[WEAPON_SLOTS.PRIMARY]) fighter.switchSlot(WEAPON_SLOTS.PRIMARY);
        else if (fighter.slots[WEAPON_SLOTS.SECONDARY]) fighter.switchSlot(WEAPON_SLOTS.SECONDARY);
        else fighter.switchSlot(WEAPON_SLOTS.KNIFE);
        return true;
      }
    } else if (fighter.activeSlot === WEAPON_SLOTS.C4 && fighter.slots[WEAPON_SLOTS.C4]) {
      fighter.slots[WEAPON_SLOTS.C4] = false;
      this.fx.spawnDroppedC4(fighter.pos, fighter.yaw);
      fighter.switchSlot(fighter.slots[WEAPON_SLOTS.PRIMARY] ? WEAPON_SLOTS.PRIMARY : WEAPON_SLOTS.SECONDARY);
      return true;
    }
    return false;
  }

  /**
   * Main per-frame simulation update
   * playerInput: { forward, right, jump, crouch, fire, heavyKnife, plantHold, defuseHold }
   */
  update(dt, playerInput = {}) {
    this.matchTime += dt;
    if (this.buyTimer > 0 && this.phase !== 'freeze') {
      this.buyTimer = Math.max(0, this.buyTimer - dt);
    }

    // Expire old killfeed entries
    this.killfeed = this.killfeed.filter(k => this.matchTime - k.time < 6.5);

    if (this.phase === 'match_end') return;

    // Phase timers
    if (this.mode === 'defuse') {
      if (this.phase === 'freeze') {
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          this.phase = 'live';
          this.phaseTimer = this.modeDef.roundTime;
          this.events.onAnnouncement?.('В БОЙ!', '');
        }
      } else if (this.phase === 'live') {
        if (!this.fx.plantedC4) {
          this.phaseTimer -= dt;
          if (this.phaseTimer <= 0) {
            // Round time expired -> Specnaz wins by defending sites!
            this.endDefuseRound('CT', 'Время вышло! Спецназ защитил точки.');
          }
        }
      } else if (this.phase === 'round_end') {
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          this.advanceNextRoundOrEnd();
        }
      }
    } else {
      // TDM or Arms Race match timer
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        const winTeam = this.score.CT >= this.score.T ? 'CT' : 'T';
        this.finishMatch(winTeam, 'Время матча истекло!');
        return;
      }

      // Respawn dead fighters
      for (const f of this.fighters) {
        if (!f.alive) {
          f.respawnTimer -= dt;
          if (f.respawnTimer <= 0) {
            this.respawnFighter(f);
          }
        }
      }
    }

    const freezeActive = this.phase === 'freeze';

    // Update Human Player
    if (this.player) {
      if (this.player.alive) {
        // Optional Mobile Auto-Fire when crosshair is directly on visible enemy!
        let fireCmd = Boolean(playerInput.fire);
        if (
          !fireCmd &&
          !freezeActive &&
          this.profile.data.settings.autoFire &&
          this.player.activeWeaponDef.category !== 'grenade' &&
          this.player.activeWeaponDef.category !== 'c4'
        ) {
          const targetInfo = this.checkCrosshairTarget(this.player);
          if (targetInfo.onEnemy && (this.player.activeWeaponDef.category !== 'knife' || targetInfo.dist < 2.5)) {
            fireCmd = true;
          }
        }

        const phys = this.player.updatePhysics(
          dt,
          {
            forward: playerInput.forward || 0,
            right: playerInput.right || 0,
            jump: Boolean(playerInput.jump),
            crouch: Boolean(playerInput.crouch),
            freeze: freezeActive
          },
          this.map.colliders
        );
        if (phys.footstep) {
          this.sound?.playFootstep({ gain: 0.25, pan: 0 });
        }

        if (!freezeActive && this.phase === 'live') {
          this.handleObjectivesForFighter(this.player, dt, playerInput);
          this.handleFireInput(this.player, fireCmd, Boolean(playerInput.heavyKnife));
        }
      } else {
        this.player.updatePhysics(dt, {}, this.map.colliders);
      }
    }

    // Update AI Bots
    const botCtx = {
      time: this.matchTime,
      mode: this.mode,
      freezeActive,
      map: this.map,
      fx: this.fx,
      fighters: this.fighters
    };

    for (const f of this.fighters) {
      if (!f.isBot) continue;
      if (f.alive) {
        const brain = this.botBrains.get(f.id);
        const cmd = brain ? brain.update(dt, botCtx) : {};
        const phys = f.updatePhysics(
          dt,
          {
            forward: cmd.forward || 0,
            right: cmd.right || 0,
            jump: Boolean(cmd.jump),
            crouch: Boolean(cmd.crouch),
            freeze: freezeActive
          },
          this.map.colliders
        );
        if (phys.footstep && this.player) {
          const sp = this.sound?.spatialGainAndPan(f.pos, this.player.pos, this.player.yaw, 28);
          if (sp) this.sound?.playFootstep({ gain: sp.gain * 0.4, pan: sp.pan });
        }

        if (!freezeActive && this.phase === 'live') {
          this.handleObjectivesForFighter(f, dt, cmd);
          this.handleFireInput(f, Boolean(cmd.fire), false);
        }
      } else {
        f.updatePhysics(dt, {}, this.map.colliders);
      }
    }

    // Update World Grenades, Smoke, C4 & Pickups
    this.fx.update(dt, this.map.colliders, this.fighters, {
      onExplosionSound: (pos, heavy) => {
        const sp = this.sound?.spatialGainAndPan(pos, this.player?.pos, this.player?.yaw, 75);
        this.sound?.playExplosion(sp || { gain: 1, pan: 0 }, heavy);
      },
      onSmokePop: (pos) => {
        const sp = this.sound?.spatialGainAndPan(pos, this.player?.pos, this.player?.yaw, 55);
        this.sound?.playSmokeHiss(sp || { gain: 0.7, pan: 0 });
      },
      onFighterFlashed: (victim, dur) => {
        if (victim.id === 'player') {
          this.sound?.playFlashRing(Math.min(1, dur / 2.5));
        }
      },
      onGrenadeDamage: (ownerId, victim, dmg, weaponId) => {
        const attacker = this.fighters.find(x => x.id === ownerId) || null;
        // Friendly fire reduced
        const finalDmg = attacker && attacker.team === victim.team && attacker.id !== victim.id
          ? Math.round(dmg * 0.25)
          : dmg;
        this.applyDamage(attacker, victim, finalDmg, 0, weaponId, false);
      },
      onPickupC4: (f) => {
        if (f.id === 'player') {
          this.events.onToast?.('Вы подобрали бомбу C4!');
        }
      },
      onPickupWeapon: (f, wId) => {
        if (f.id === 'player') {
          this.events.onToast?.(`Подобрано: ${WEAPONS[wId]?.name || wId}`);
        }
      },
      onC4Beep: (pos, urgency) => {
        const sp = this.sound?.spatialGainAndPan(pos, this.player?.pos, this.player?.yaw, 65);
        this.sound?.playC4Beep(urgency, sp || { gain: 0.8, pan: 0 });
      },
      onC4Explode: (c4) => {
        const sp = this.sound?.spatialGainAndPan(c4.pos, this.player?.pos, this.player?.yaw, 120);
        this.sound?.playExplosion(sp || { gain: 1, pan: 0 }, true);
        // Damage anyone near the bomb site!
        for (const f of this.fighters) {
          if (!f.alive) continue;
          const d = Vec3.dist(f.pos, c4.pos);
          if (d < 22) {
            const dmg = Math.round(240 * (1 - d / 22));
            this.applyDamage(null, f, dmg, 0, 'c4', false);
          }
        }
        if (this.phase === 'live') {
          this.endDefuseRound('T', '💥 Бомба взорвана! Победа Террористов!');
        }
      }
    });
  }

  handleObjectivesForFighter(f, dt, cmd) {
    if (this.mode !== 'defuse') return;

    // 1. Planting C4
    const canPlantHere =
      f.team === 'T' &&
      f.slots[WEAPON_SLOTS.C4] &&
      !this.fx.plantedC4 &&
      this.map.getBombSiteAt(f.pos);

    const wantsPlant = canPlantHere && (cmd.plantHold || (f.activeSlot === WEAPON_SLOTS.C4 && cmd.fire));
    if (wantsPlant) {
      if (f.activeSlot !== WEAPON_SLOTS.C4) {
        f.activeSlot = WEAPON_SLOTS.C4;
      }
      const prevStep = Math.floor(f.plantingProgress * 6);
      f.plantingProgress += dt / WEAPONS.c4.plantTime;
      const newStep = Math.floor(f.plantingProgress * 6);
      if (newStep > prevStep && f.id === 'player') {
        this.sound?.playClick(1650 + newStep * 120, 0, 0.22);
      }

      if (f.plantingProgress >= 1.0) {
        f.plantingProgress = 0;
        f.slots[WEAPON_SLOTS.C4] = false;
        const site = canPlantHere;
        this.fx.plantC4(f.pos, site);
        f.money = Math.min(this.modeDef.maxMoney, f.money + this.modeDef.plantBonus);
        f.switchSlot(f.slots[WEAPON_SLOTS.PRIMARY] ? WEAPON_SLOTS.PRIMARY : WEAPON_SLOTS.SECONDARY);

        if (f.id === 'player') {
          this.profile.rewardAction({ xp: 40, silver: 35, gold: 20, statKey: 'plants' });
        }
        this.events.onAnnouncement?.(`💣 БОМБА ЗАЛОЖЕНА (ТОЧКА ${site})!`, 'До взрыва 40 секунд!');
      }
    } else {
      f.plantingProgress = 0;
    }

    // 2. Defusing C4
    const c4 = this.fx.plantedC4;
    const canDefuseHere =
      f.team === 'CT' &&
      c4 &&
      !c4.defused &&
      !c4.exploded &&
      Vec3.dist(f.pos, c4.pos) <= 2.6;

    if (canDefuseHere && cmd.defuseHold) {
      const defTime = f.hasDefuseKit ? WEAPONS.c4.defuseTimeKit : WEAPONS.c4.defuseTime;
      if (f.defusingProgress === 0 && f.id === 'player') {
        this.sound?.playClick(1350, 0, 0.3);
      }
      f.defusingProgress += dt / defTime;
      c4.defuserId = f.id;

      if (f.defusingProgress >= 1.0) {
        f.defusingProgress = 0;
        c4.defused = true;
        f.mvps += 1;
        if (f.id === 'player') {
          this.profile.rewardAction({ xp: 65, silver: 60, gold: 30, statKey: 'defuses' });
        }
        this.endDefuseRound('CT', '🔧 Бомба обезврежена! Спецназ победил!');
      }
    } else {
      f.defusingProgress = 0;
    }
  }

  handleFireInput(fighter, triggerDown, heavyKnife = false) {
    const wDef = fighter.activeWeaponDef;
    const wasHeld = fighter.triggerHeldLast;
    fighter.triggerHeldLast = triggerDown;

    if (!triggerDown && !heavyKnife) return;
    if (!fighter.isBot && !wDef.automatic && wasHeld && !heavyKnife) return;
    if (fighter.fireCooldown > 0 || fighter.reloadTimer > 0 || fighter.equipTimer > 0.05) return;
    if (wDef.category === 'c4') return;

    fighter.inspectTimer = 0;

    // 1. Throw Grenade
    if (wDef.category === 'grenade') {
      const gId = fighter.activeWeaponId;
      const idx = fighter.slots[WEAPON_SLOTS.GRENADE].indexOf(gId);
      if (idx !== -1) {
        fighter.slots[WEAPON_SLOTS.GRENADE].splice(idx, 1);
      }
      fighter.selectedGrenadeIdx = 0;
      const eye = fighter.getEyePos();
      const dir = anglesToDir(fighter.yaw, fighter.pitch);
      this.fx.spawnGrenade(fighter, gId, eye, dir);
      fighter.fireCooldown = 0.45;

      if (fighter.slots[WEAPON_SLOTS.PRIMARY]) fighter.switchSlot(WEAPON_SLOTS.PRIMARY);
      else if (fighter.slots[WEAPON_SLOTS.SECONDARY]) fighter.switchSlot(WEAPON_SLOTS.SECONDARY);
      else fighter.switchSlot(WEAPON_SLOTS.KNIFE);
      return;
    }

    // 2. Knife Attack
    if (wDef.category === 'knife') {
      const rate = heavyKnife ? wDef.heavyFireRate : wDef.fireRate;
      fighter.fireCooldown = 60 / rate;
      fighter.knifeSwingTimer = heavyKnife ? 0.38 : 0.24;

      const sp = fighter.id === 'player'
        ? { gain: 1, pan: 0 }
        : this.sound?.spatialGainAndPan(fighter.pos, this.player?.pos, this.player?.yaw, 25);
      this.sound?.playKnifeSlash(sp || { gain: 1, pan: 0 });

      const eye = fighter.getEyePos();
      const dir = anglesToDir(fighter.yaw, fighter.pitch);

      let bestVictim = null;
      let bestDist = wDef.range || 2.65;
      for (const other of this.fighters) {
        if (!other.alive || other.id === fighter.id || other.team === fighter.team) continue;
        const otherCenter = { x: other.pos.x, y: other.pos.y + 1.05, z: other.pos.z };
        const delta = Vec3.sub(otherCenter, eye);
        const d = Vec3.len(delta);
        if (d > bestDist) continue;
        const dot = Vec3.dot(dir, Vec3.scale(delta, 1 / Math.max(d, 0.01)));
        if (dot < 0.45) continue;
        if (!hasLineOfSight(eye, otherCenter, this.map.colliders)) continue;
        bestDist = d;
        bestVictim = other;
      }

      if (bestVictim) {
        const victimLook = anglesToDir(bestVictim.yaw, 0);
        const attackerLook = anglesToDir(fighter.yaw, 0);
        const isBackstab = Vec3.dot(attackerLook, victimLook) > 0.48;
        const dmg = isBackstab ? wDef.backstabDamage : heavyKnife ? wDef.heavyDamage : wDef.damage;
        this.fx.spawnHitSparks({ x: bestVictim.pos.x, y: bestVictim.pos.y + 1.15, z: bestVictim.pos.z }, true, 8);
        this.applyDamage(fighter, bestVictim, dmg, 8, wDef.id, false);
      }
      return;
    }

    // 3. Firearm Ballistics
    const wState = fighter.activeWeaponState;
    if (!wState) return;
    if (wState.mag <= 0) {
      if (fighter.id === 'player') this.sound?.playClick(520, 0, 0.2);
      fighter.startReload();
      return;
    }

    wState.mag -= 1;
    fighter.fireCooldown = 60 / wDef.fireRate;
    fighter.recoilKickVisual = 1.0;

    // Play 3D or local gunshot sound
    const sp = fighter.id === 'player'
      ? { gain: 1, pan: 0 }
      : this.sound?.spatialGainAndPan(fighter.pos, this.player?.pos, this.player?.yaw, 65);
    this.sound?.playShot(wDef.id, sp || { gain: 1, pan: 0 });

    const eye = fighter.getEyePos();
    const moveSpeed = Math.hypot(fighter.vel.x, fighter.vel.z);
    const isScoped = fighter.scopeIndex >= 0;

    let spread = isScoped && wDef.spreadScoped !== undefined ? wDef.spreadScoped : (wDef.spreadBase || 0.006);
    spread += (moveSpeed / 5.6) * (wDef.spreadMove || 0.03);
    spread += fighter.recoilAccum * 0.022;
    if (fighter.crouching) spread *= 0.62;
    if (!fighter.onGround) spread += 0.055;

    const pellets = wDef.pellets || 1;
    let dealtAnyHit = false;
    let dealtHeadshot = false;

    for (let p = 0; p < pellets; p++) {
      const yawSpread = (Math.random() - 0.5) * 2 * spread;
      const pitchSpread = (Math.random() - 0.5) * 2 * spread;
      const rayDir = Vec3.normalize(
        anglesToDir(fighter.yaw + yawSpread, clamp(fighter.pitch + pitchSpread, -1.5, 1.5))
      );

      const wallHit = raycastWorld(eye, rayDir, this.map.colliders, wDef.range || 140);
      let maxRayDist = wallHit ? wallHit.t : (wDef.range || 140);

      // Test enemy hitboxes before wall!
      let hitFighter = null;
      let hitBodyPart = 'chest';
      let hitPoint = null;

      for (const other of this.fighters) {
        if (!other.alive || other.id === fighter.id || other.team === fighter.team) continue;
        const hb = getFighterHitboxes(other);

        const hHead = rayIntersectSphere(eye, rayDir, hb.headSphere.center, hb.headSphere.radius, maxRayDist);
        if (hHead && hHead.t < maxRayDist) {
          maxRayDist = hHead.t;
          hitFighter = other;
          hitBodyPart = 'head';
          hitPoint = hHead.point;
        }

        const hChest = rayIntersectAABB(eye, rayDir, hb.chestBox, maxRayDist);
        if (hChest && hChest.t < maxRayDist) {
          maxRayDist = hChest.t;
          hitFighter = other;
          hitBodyPart = 'chest';
          hitPoint = hChest.point;
        }

        const hLegs = rayIntersectAABB(eye, rayDir, hb.legsBox, maxRayDist);
        if (hLegs && hLegs.t < maxRayDist) {
          maxRayDist = hLegs.t;
          hitFighter = other;
          hitBodyPart = 'legs';
          hitPoint = hLegs.point;
        }
      }

      const endPoint = hitPoint || (wallHit ? wallHit.point : Vec3.addScaled(eye, rayDir, maxRayDist));

      // Tracer from slightly below/right of eye so it looks like coming from muzzle!
      if (p === 0 || p % 2 === 0) {
        const muzzleApprox = {
          x: eye.x + Math.cos(fighter.yaw) * 0.16 + rayDir.x * 0.45,
          y: eye.y - 0.12 + rayDir.y * 0.45,
          z: eye.z - Math.sin(fighter.yaw) * 0.16 + rayDir.z * 0.45
        };
        this.fx.addTracer(muzzleApprox, endPoint);
      }

      if (hitFighter) {
        const bal = computeBulletDamage(
          wDef,
          maxRayDist,
          hitBodyPart,
          hitFighter.armor > 0,
          hitFighter.hasHelmet && hitFighter.armor > 0
        );
        const isHS = hitBodyPart === 'head';
        this.fx.spawnHitSparks(hitPoint, true, isHS ? 9 : 5);
        this.applyDamage(fighter, hitFighter, bal.healthDamage, bal.armorDamage, wDef.id, isHS);
        dealtAnyHit = true;
        if (isHS) dealtHeadshot = true;
      } else if (wallHit) {
        this.fx.addDecal(wallHit.point, wallHit.normal);
        this.fx.spawnHitSparks(wallHit.point, false, 4);
      }
    }

    if (fighter.id === 'player' && dealtAnyHit) {
      this.sound?.playHitmarker(dealtHeadshot);
      this.events.onHitmarker?.(dealtHeadshot);
    }

    // Apply recoil kick to camera/aim
    fighter.recoilAccum = Math.min(1.8, fighter.recoilAccum + 0.34);
    if (!fighter.isBot) {
      const crouchRec = fighter.crouching ? 0.75 : 1.0;
      fighter.pitch = clamp(fighter.pitch + (wDef.recoilPitch || 0.025) * crouchRec, -1.48, 1.48);
      fighter.yaw = wrapAngle(fighter.yaw + (Math.random() - 0.5) * 2 * (wDef.recoilYaw || 0.014) * crouchRec);

      // Bolt-action unscope during bolt cycle
      if (wDef.boltAction && fighter.scopeIndex >= 0) {
        fighter.scopeIndex = -1;
      }
    }

    if (wState.mag === 0 && wState.reserve > 0) {
      fighter.startReload();
      if (fighter.id === 'player') this.sound?.playReload();
    }
  }

  applyDamage(attacker, victim, healthDmg, armorDmg, weaponId, isHeadshot) {
    if (!victim.alive || this.phase === 'round_end' || this.phase === 'match_end') return;
    if (victim.spawnShieldTimer > 0) return;

    if (armorDmg > 0 && victim.armor > 0) {
      victim.armor = Math.max(0, victim.armor - armorDmg);
      if (victim.armor === 0) victim.hasHelmet = false;
    }

    victim.health = Math.max(0, victim.health - healthDmg);
    victim.hitFlashTimer = 0.14;

    if (attacker && attacker.id !== victim.id) {
      victim.damageContributors[attacker.id] = (victim.damageContributors[attacker.id] || 0) + healthDmg;
    }

    if (victim.id === 'player' && attacker) {
      this.events.onPlayerDamaged?.(attacker.pos, healthDmg);
    }

    if (victim.health <= 0) {
      this.handleFighterDeath(attacker, victim, weaponId, isHeadshot);
    }
  }

  handleFighterDeath(killer, victim, weaponId, isHeadshot) {
    victim.alive = false;
    victim.deaths += 1;
    victim.scopeIndex = -1;
    victim.plantingProgress = 0;
    victim.defusingProgress = 0;

    // Award Assists
    for (const [contribId, dmg] of Object.entries(victim.damageContributors)) {
      if ((!killer || contribId !== killer.id) && dmg >= 40) {
        const assister = this.fighters.find(f => f.id === contribId);
        if (assister && assister.team !== victim.team) assister.assists += 1;
      }
    }

    // Drop C4 & Primary Gun in Defuse / TDM
    if (this.mode === 'defuse') {
      if (victim.slots[WEAPON_SLOTS.C4]) {
        victim.slots[WEAPON_SLOTS.C4] = false;
        this.fx.spawnDroppedC4(victim.pos, victim.yaw);
      }
      if (victim.slots[WEAPON_SLOTS.PRIMARY]) {
        this.fx.spawnDroppedWeapon(victim, WEAPON_SLOTS.PRIMARY);
      }
      victim.slots[WEAPON_SLOTS.SECONDARY] = null;
      victim.slots[WEAPON_SLOTS.GRENADE] = [];
      victim.armor = 0;
      victim.hasHelmet = false;
      victim.hasDefuseKit = false;
    } else {
      victim.respawnTimer = this.modeDef.respawnDelay || 2.5;
    }

    // Killer rewards & scoring
    if (killer && killer.id !== victim.id && killer.team !== victim.team) {
      killer.kills += 1;
      if (isHeadshot) killer.headshots += 1;

      const wDef = WEAPONS[weaponId] || WEAPONS.akr;
      if (this.mode === 'defuse') {
        killer.money = Math.min(this.modeDef.maxMoney, killer.money + (wDef.killReward || 300));
      }

      if (killer.id === 'player') {
        this.profile.rewardAction({
          xp: isHeadshot ? 35 : 22,
          silver: isHeadshot ? 55 : 40,
          gold: isHeadshot ? 18 : 10,
          statKey: 'kills'
        });
        if (isHeadshot) {
          this.profile.rewardAction({ statKey: 'headshots' });
        }
      }

      // Mode-specific progression
      if (this.mode === 'tdm') {
        this.score[killer.team] += 1;
        if (this.score[killer.team] >= this.modeDef.scoreLimit) {
          this.finishMatch(killer.team, `${killer.team === 'CT' ? 'Спецназ' : 'Террористы'} набрали ${this.modeDef.scoreLimit} фрагов!`);
        }
      } else if (this.mode === 'arms_race') {
        const onFinalKnife = killer.armsRaceLevel >= ARMS_RACE_LADDER.length - 1;
        if (onFinalKnife && wDef.category === 'knife') {
          this.score[killer.team] += 1;
          this.finishMatch(killer.team, `🏆 ${killer.name} победил Золотым Керамбитом!`);
          return;
        }
        // Knife kill instantly levels up & demotes victim!
        if (wDef.category === 'knife') {
          killer.armsRaceLevel = Math.min(ARMS_RACE_LADDER.length - 1, killer.armsRaceLevel + 1);
          killer.armsRaceKillsOnLevel = 0;
          killer.applyArmsRaceWeapon();
          if (victim.armsRaceLevel > 0) {
            victim.armsRaceLevel -= 1;
          }
        } else {
          killer.armsRaceKillsOnLevel += 1;
          if (killer.armsRaceKillsOnLevel >= (this.modeDef.killsPerLevel || 2)) {
            killer.armsRaceKillsOnLevel = 0;
            killer.armsRaceLevel = Math.min(ARMS_RACE_LADDER.length - 1, killer.armsRaceLevel + 1);
            killer.applyArmsRaceWeapon();
            if (killer.id === 'player') {
              const newName = WEAPONS[killer.activeWeaponId]?.name || '';
              this.events.onToast?.(`⬆️ Новый уровень оружия: ${newName}!`);
            }
          }
        }
      }
    }

    // Add to Killfeed
    this.killfeed.unshift({
      killerName: killer ? killer.name : 'Бомба C4',
      killerTeam: killer ? killer.team : 'T',
      victimName: victim.name,
      victimTeam: victim.team,
      weaponId,
      headshot: Boolean(isHeadshot),
      time: this.matchTime
    });
    if (this.killfeed.length > 5) this.killfeed.pop();

    // Check Defuse Round Elimination Conditions
    if (this.mode === 'defuse' && this.phase === 'live') {
      const aliveCT = this.fighters.filter(f => f.team === 'CT' && f.alive).length;
      const aliveT = this.fighters.filter(f => f.team === 'T' && f.alive).length;

      if (aliveCT === 0 && !this.fx.plantedC4?.defused) {
        this.endDefuseRound('T', 'Террористы уничтожили команду Спецназа!');
      } else if (aliveT === 0 && !this.fx.plantedC4) {
        // Note: if C4 IS planted, CTs must still defuse it before it explodes!
        this.endDefuseRound('CT', 'Спецназ нейтрализовал всех Террористов!');
      }
    }
  }

  endDefuseRound(winTeam, reason) {
    if (this.phase === 'round_end' || this.phase === 'match_end') return;
    this.phase = 'round_end';
    this.phaseTimer = this.modeDef.postRoundTime;
    this.score[winTeam] += 1;

    const loseTeam = winTeam === 'CT' ? 'T' : 'CT';
    this.lossStreak[winTeam] = 0;
    this.lossStreak[loseTeam] = Math.min(4, this.lossStreak[loseTeam] + 1);

    const loseBonus = this.modeDef.lossBonusBase + (this.lossStreak[loseTeam] - 1) * this.modeDef.lossBonusStep;
    for (const f of this.fighters) {
      const bonus = f.team === winTeam ? this.modeDef.winBonus : loseBonus;
      f.money = Math.min(this.modeDef.maxMoney, f.money + bonus);
    }

    if (this.player) {
      this.sound?.playFanfare(this.player.team === winTeam);
    }
    const title = winTeam === 'CT' ? '🛡️ ПОБЕДА СПЕЦНАЗА' : '🔥 ПОБЕДА ТЕРРОРИСТОВ';
    this.events.onAnnouncement?.(title, reason);
  }

  advanceNextRoundOrEnd() {
    if (this.score.CT >= this.modeDef.roundsToWin) {
      this.finishMatch('CT', `Спецназ выиграл матч со счётом ${this.score.CT}:${this.score.T}!`);
      return;
    }
    if (this.score.T >= this.modeDef.roundsToWin) {
      this.finishMatch('T', `Террористы выиграли матч со счётом ${this.score.T}:${this.score.CT}!`);
      return;
    }
    this.roundNumber += 1;
    this.beginDefuseRound();
  }

  finishMatch(winTeam, summaryText) {
    this.phase = 'match_end';
    this.winnerTeam = winTeam;

    const playerWon = this.player && this.player.team === winTeam;
    this.profile.rewardAction({
      xp: playerWon ? 160 : 75,
      silver: playerWon ? 220 : 110,
      gold: playerWon ? 85 : 35,
      statKey: playerWon ? 'wins' : null
    });
    this.profile.rewardAction({ statKey: 'matches' });
    this.sound?.playFanfare(playerWon);
    this.events.onMatchEnd?.({
      winTeam,
      playerWon,
      summaryText,
      score: { ...this.score }
    });
  }

  /**
   * Raycast & angular magnet check for Crosshair Red Indicator, Mobile Aim Assist, and Auto-Fire
   */
  checkCrosshairTarget(fighter) {
    if (!fighter || !fighter.alive) {
      return { onEnemy: false, magnetYaw: 0, magnetPitch: 0, dist: Infinity };
    }
    const eye = fighter.getEyePos();
    const dir = anglesToDir(fighter.yaw, fighter.pitch);
    const wallHit = raycastWorld(eye, dir, this.map.colliders, 120);
    const maxDist = wallHit ? wallHit.t : 120;

    let onEnemy = false;
    let bestEnemyDist = maxDist;
    let magnetYaw = 0;
    let magnetPitch = 0;
    let bestAng = 0.085; // ~4.8 degrees mobile aim-assist cone

    for (const other of this.fighters) {
      if (!other.alive || other.id === fighter.id || other.team === fighter.team) continue;
      const hb = getFighterHitboxes(other);

      const h1 = rayIntersectSphere(eye, dir, hb.headSphere.center, hb.headSphere.radius * 1.05, bestEnemyDist);
      const h2 = rayIntersectAABB(eye, dir, hb.chestBox, bestEnemyDist);
      if (h1 || h2) {
        onEnemy = true;
        bestEnemyDist = Math.min(h1 ? h1.t : Infinity, h2 ? h2.t : Infinity);
      }

      // Soft angular aim-assist pull toward visible chest/upper-torso
      const chestCenter = {
        x: other.pos.x,
        y: other.pos.y + 1.25 - other.crouchAmount * 0.35,
        z: other.pos.z
      };
      const delta = Vec3.sub(chestCenter, eye);
      const d = Vec3.len(delta);
      if (d > 1.5 && d < 55) {
        const targetYaw = Math.atan2(-delta.x, -delta.z);
        const targetPitch = Math.asin(clamp(delta.y / d, -0.98, 0.98));
        const dYaw = wrapAngle(targetYaw - fighter.yaw);
        const dPitch = targetPitch - fighter.pitch;
        const ang = Math.hypot(dYaw, dPitch);
        if (ang < bestAng && hasLineOfSight(eye, chestCenter, this.map.colliders, this.fx.smokeClouds)) {
          bestAng = ang;
          magnetYaw = dYaw;
          magnetPitch = dPitch;
        }
      }
    }

    return { onEnemy, magnetYaw, magnetPitch, dist: bestEnemyDist };
  }
}
