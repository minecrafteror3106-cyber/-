// Main 3D Tactical Shooter Application Orchestrator
import { Renderer3D } from '../engine/renderer.js';
import { SceneNode } from '../engine/geometry.js';
import { Mat4, clamp, lerp, wrapAngle } from '../engine/math3d.js';
import { SandstoneMap } from '../world/SandstoneMap.js';
import { WeaponModelFactory } from '../weapons/WeaponModels.js';
import { CharacterModelFactory } from '../entities/CharacterModel.js';
import { SoundEngine } from '../audio/SoundEngine.js';
import { ProfileStore } from '../game/ProfileStore.js';
import { MatchManager } from '../game/MatchManager.js';
import { TouchControls } from '../ui/TouchControls.js';
import { GameHUD } from '../ui/HUD.js';
import { LobbyUI } from '../ui/LobbyUI.js';

export class GameApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.hudRoot = document.getElementById('hud-root');
    this.lobbyRoot = document.getElementById('lobby-root');

    this.profile = new ProfileStore();
    this.sound = new SoundEngine();
    this.sound.setVolume(this.profile.data.settings.volume ?? 0.75);

    this.renderer = new Renderer3D(this.canvas);
    this.applyGraphicsSettings();

    this.map = new SandstoneMap();
    this.mapBatches = this.map.buildGPUBatches(this.renderer);

    this.weaponFactory = new WeaponModelFactory(this.renderer);
    this.charFactory = new CharacterModelFactory(this.renderer, this.weaponFactory);

    // Character 3D node pool (fighterId -> SceneNode)
    this.charNodes = new Map();

    // First-Person Viewmodel Rig
    this.vmKey = '';
    this.viewmodelRig = null;
    this.vmSway = { x: 0, y: 0 };
    this.vmBobTime = 0;

    // Muzzle flash node for viewmodel
    this.muzzleFlashNode = new SceneNode('vm_flash');
    this.muzzleFlashNode.mesh = this.renderer.unitQuadXY;
    this.muzzleFlashNode.visible = false;
    this.muzzleFlashNode.material = {
      texture: this.renderer.texLib.textures.soft_puff,
      color: [1.0, 0.84, 0.38],
      alpha: 0.92,
      emissive: 2.2,
      unlit: true
    };
    this.muzzleFlashTimer = 0;

    // Lobby 3D Showcase Rig
    this.showcaseNode = null;
    this.showcaseTime = 0;

    this.inMatch = false;
    this.lastMatchConfig = {
      mode: 'defuse',
      playerTeam: 'CT',
      teamSize: 5,
      botDifficulty: 'medium'
    };
    this.fastForwardSpectate = false;

    this.match = new MatchManager({
      map: this.map,
      profile: this.profile,
      sound: this.sound,
      events: {
        onHitmarker: (isHS) => this.hud.triggerHitmarker(isHS),
        onPlayerDamaged: (pos) => this.hud.triggerDamageIndicator(pos),
        onAnnouncement: (t, s) => this.hud.showAnnouncement(t, s),
        onToast: (msg) => this.hud.showToast(msg),
        onMatchEnd: (info) => this.hud.showMatchEnd(info)
      }
    });

    this.hud = new GameHUD({
      rootEl: this.hudRoot,
      profile: this.profile,
      callbacks: {
        getMatch: () => this.match,
        onShopPurchase: () => this.sound.playClick(1320, 0, 0.24),
        onSwitchTeam: () => {
          const nextTeam = this.lastMatchConfig.playerTeam === 'CT' ? 'T' : 'CT';
          this.beginMatch({ ...this.lastMatchConfig, playerTeam: nextTeam });
        },
        onRestartMatch: () => this.beginMatch(this.lastMatchConfig),
        onExitToLobby: () => this.returnToLobby()
      }
    });
    this.hud.applyControlLayoutSettings();

    this.controls = new TouchControls({
      rootEl: this.hudRoot,
      canvasEl: this.canvas,
      getSettings: () => this.profile.data.settings,
      callbacks: {
        onAnyGesture: () => this.sound.unlock(),
        onSelectSlot: (slot) => {
          if (this.match.player?.switchSlot(slot)) {
            this.sound.playClick(920, 0, 0.16);
          }
        },
        onReload: () => {
          if (this.match.player?.startReload()) {
            this.sound.playReload();
          }
        },
        onScopeOrAlt: () => {
          if (this.match.player?.toggleScope()) {
            this.sound.playClick(1480, 0, 0.18);
            return true;
          }
          return false;
        },
        onInspect: () => {
          if (this.match.player?.startInspect()) {
            this.sound.playClick(1050, 0, 0.14);
          }
        },
        onDrop: () => {
          if (this.match.dropActiveWeapon(this.match.player)) {
            this.sound.playClick(680, 0, 0.2);
          }
        },
        onToggleShop: () => {
          if (!this.match.player) return;
          if (!this.hud.shopOpen && !this.match.canBuy(this.match.player)) {
            this.hud.showToast('Магазин доступен только на базе в начале раунда!');
            return;
          }
          this.sound.playClick(1100, 0, 0.18);
          this.hud.toggleShop();
        },
        onToggleScoreboard: (force) => this.hud.toggleScoreboard(force),
        onPause: () => this.hud.togglePause(),
        onToggleFullscreen: () => this.toggleFullscreen()
      }
    });

    // Bind fast-forward button on dead banner
    this.hudRoot.querySelector('#hud-dead-banner')?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (this.match.mode === 'defuse' && this.match.player && !this.match.player.alive) {
        this.fastForwardSpectate = !this.fastForwardSpectate;
        this.hud.showToast(this.fastForwardSpectate ? '⏩ Ускорение раунда 4x включено' : 'Обычная скорость');
      }
    });

    this.lobby = new LobbyUI({
      rootEl: this.lobbyRoot,
      profile: this.profile,
      sound: this.sound,
      callbacks: {
        onStartMatch: (cfg) => this.beginMatch(cfg),
        onPreviewWeapon: (wId, skinId) => this.setLobbyShowcaseWeapon(wId, skinId),
        onSettingsChanged: () => {
          this.applyGraphicsSettings();
          this.hud.applyControlLayoutSettings();
        },
        onToggleFullscreen: () => this.toggleFullscreen()
      }
    });

    this.setLobbyShowcaseWeapon('akr', this.profile.data.equippedSkins.akr || 'carbon');

    window.addEventListener('resize', () => this.renderer.resize());
    this.lastFrameTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  applyGraphicsSettings() {
    const q = this.profile.data.settings.graphicsQuality || 'high';
    this.renderer.renderScale = q === 'low' ? 0.65 : q === 'medium' ? 0.82 : 1.0;
    this.renderer.resize();
  }

  async toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
        await screen.orientation?.lock?.('landscape').catch(() => {});
      } else {
        await document.exitFullscreen?.();
      }
    } catch (_) {}
  }

  setLobbyShowcaseWeapon(weaponId, skinId) {
    this.showcaseNode = this.weaponFactory.createViewmodelRig(weaponId, skinId, 'CT', false);
    this.showcaseNode.pos = { x: 0.36, y: -0.02, z: -0.92 };
    const isKnife = ['karambit', 'm9_bayonet', 'butterfly'].includes(weaponId);
    const s = isKnife ? 1.85 : weaponId === 'awm' ? 0.92 : 1.25;
    this.showcaseNode.scale = { x: s, y: s, z: s };
  }

  beginMatch(cfg) {
    this.lastMatchConfig = { ...cfg };
    this.inMatch = true;
    this.fastForwardSpectate = false;
    this.charNodes.clear();
    this.vmKey = '';

    this.lobby.hide();
    this.hudRoot.classList.remove('hidden');
    this.hud.hideMatchEnd();
    this.hud.togglePause(false);
    this.hud.toggleShop(false);
    this.hud.applyControlLayoutSettings();
    this.controls.resetState();

    this.match.startMatch(cfg);
  }

  returnToLobby() {
    document.exitPointerLock?.();
    this.inMatch = false;
    this.hudRoot.classList.add('hidden');
    this.lobby.show();
  }

  loop(now) {
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    if (!this.inMatch) {
      this.renderLobbyBackground(rawDt);
    } else {
      this.updateAndRenderMatch(rawDt);
    }

    requestAnimationFrame((t) => this.loop(t));
  }

  renderLobbyBackground(dt) {
    this.showcaseTime += dt;
    const t = this.showcaseTime;

    // Scenic slow orbit camera overlooking Sandstone Mid / Site A
    const cam = {
      pos: {
        x: 19.5 + Math.sin(t * 0.18) * 3.5,
        y: 3.1,
        z: -6.5 + Math.cos(t * 0.18) * 3.0
      },
      yaw: -0.55 + Math.sin(t * 0.14) * 0.25,
      pitch: -0.12,
      fov: 68
    };

    if (this.showcaseNode) {
      const gp = this.showcaseNode.userData?.gunPivot;
      if (gp) {
        gp.rot.y = Math.PI * 0.5 + Math.sin(t * 0.85) * 0.65;
        gp.rot.x = 0.12 + Math.cos(t * 0.7) * 0.1;
        gp.pos.y = Math.sin(t * 1.6) * 0.015;
      }
    }

    this.renderer.renderFrame({
      camera: cam,
      staticBatches: this.mapBatches,
      opaqueNodes: [],
      transparentItems: [],
      viewmodelNode: this.showcaseNode
    });
  }

  updateAndRenderMatch(dt) {
    const p = this.match.player;
    const paused = this.hud.pauseOpen;

    if (p && p.alive) {
      this.fastForwardSpectate = false;
    }

    let targetInfo = { onEnemy: false, magnetYaw: 0, magnetPitch: 0, dist: Infinity };

    if (!paused) {
      const zoom = p ? p.getCurrentZoom() : 1.0;
      const frameIn = this.controls.sampleFrameInput(zoom);

      if (p && p.alive && !this.hud.shopOpen) {
        p.yaw = wrapAngle(p.yaw + frameIn.dYaw);
        p.pitch = clamp(p.pitch + frameIn.dPitch, -1.48, 1.48);

        // Mobile Aim Assist gentle pull when actively aiming or moving near visible enemy
        targetInfo = this.match.checkCrosshairTarget(p);
        if (
          this.profile.data.settings.aimAssist &&
          (Math.abs(frameIn.dYaw) > 0.0001 || Math.abs(frameIn.forward) > 0.1 || frameIn.fire)
        ) {
          p.yaw = wrapAngle(p.yaw + targetInfo.magnetYaw * Math.min(1, dt * 4.2));
          p.pitch = clamp(p.pitch + targetInfo.magnetPitch * Math.min(1, dt * 3.5), -1.48, 1.48);
        }

        // Visual weapon sway
        this.vmSway.x = lerp(this.vmSway.x, clamp(-frameIn.dYaw * 1.8, -0.05, 0.05), Math.min(1, dt * 12));
        this.vmSway.y = lerp(this.vmSway.y, clamp(-frameIn.dPitch * 1.8, -0.05, 0.05), Math.min(1, dt * 12));
      }

      const prevMag = p?.activeWeaponState?.mag ?? -1;
      const simSteps = this.fastForwardSpectate && p && !p.alive && this.match.phase === 'live' ? 4 : 1;
      for (let s = 0; s < simSteps; s++) {
        this.match.update(dt, this.hud.shopOpen ? {} : frameIn);
      }

      // Trigger first-person muzzle flash if gun just fired a round
      const newMag = p?.activeWeaponState?.mag ?? -1;
      if (p && p.alive && prevMag > newMag && newMag >= 0) {
        this.muzzleFlashTimer = 0.048;
      }
    }

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    }

    // Update HUD
    this.hud.update(dt, this.match, targetInfo);

    // Build 3D Render Scene
    this.renderMatchScene(dt);
  }

  renderMatchScene(dt) {
    const p = this.match.player;
    if (!p) return;

    // 1. Camera Setup (First-Person alive, or Teammate/Overhead Spectator when dead)
    let camPos = p.getEyePos();
    let camYaw = p.yaw;
    let camPitch = p.pitch;
    const zoom = p.alive ? p.getCurrentZoom() : 1.0;
    const fov = 76 / zoom;

    let spectateTargetId = p.id;
    if (!p.alive) {
      const ally = this.match.fighters.find(f => f.alive && f.team === p.team);
      if (ally && this.match.mode === 'defuse' && p.deadTimer > 1.4) {
        spectateTargetId = ally.id;
        camPos = ally.getEyePos();
        camYaw = ally.yaw;
        camPitch = ally.pitch;
      } else {
        // Dramatic fall/overview camera
        camPos = { x: p.pos.x, y: p.pos.y + 2.2, z: p.pos.z };
        camPitch = -0.35;
      }
    }

    // 2. Sync 3D Bot & Teammate Character Nodes + Ground Shadow Blobs
    const opaqueNodes = [];
    const transparentItems = [];

    for (const f of this.match.fighters) {
      if (f.id === spectateTargetId && f.alive) continue; // Don't draw inside own camera!
      if (!f.alive && f.deadTimer > 4.0) continue;

      let node = this.charNodes.get(f.id);
      if (!node || node.teamTag !== f.team) {
        node = this.charFactory.createCharacterNode(f.team);
        node.teamTag = f.team;
        this.charNodes.set(f.id, node);
      }
      this.charFactory.syncCharacterNode(node, f, this.match.matchTime);
      opaqueNodes.push(node);

      // Soft ground shadow under character
      const shM = Mat4.create();
      Mat4.identity(shM);
      Mat4.translate(shM, shM, { x: f.pos.x, y: f.pos.y + 0.02, z: f.pos.z });
      Mat4.scale(shM, shM, { x: 0.95, y: 1, z: 0.95 });
      transparentItems.push({
        visible: true,
        mesh: this.renderer.unitQuadXZ,
        matrix: shM,
        material: {
          texture: this.renderer.texLib.textures.shadow_blob,
          color: [1, 1, 1],
          alpha: 0.65,
          unlit: true
        }
      });
    }

    // 3. Collect Grenades, C4, Dropped Weapons, Decals, Tracers, Particles & Smoke
    this.match.fx.collectRenderables(
      this.renderer,
      this.weaponFactory,
      this.match.matchTime,
      opaqueNodes,
      transparentItems
    );

    // 4. Update First-Person 3D Weapon Viewmodel
    const showVM = p.alive && p.scopeIndex < 0;
    this.updateViewmodel(dt, p, showVM);

    this.renderer.renderFrame({
      camera: { pos: camPos, yaw: camYaw, pitch: camPitch, fov },
      staticBatches: this.mapBatches,
      opaqueNodes,
      transparentItems,
      viewmodelNode: showVM ? this.viewmodelRig : null,
      viewmodelFlash: showVM && this.muzzleFlashTimer > 0 ? this.muzzleFlashNode : null
    });
  }

  updateViewmodel(dt, p, visible) {
    if (!visible) return;
    const wId = p.activeWeaponId;
    const skinId = p.getSkinForWeapon(wId);
    const key = `${wId}:${skinId}:${p.team}`;

    if (this.vmKey !== key || !this.viewmodelRig) {
      this.vmKey = key;
      this.viewmodelRig = this.weaponFactory.createViewmodelRig(wId, skinId, p.team, true);
    }

    const rig = this.viewmodelRig;
    const ud = rig.userData;
    const gp = ud.gunPivot;

    // Base Standoff-style right-handed tactical stance
    const speed = Math.hypot(p.vel.x, p.vel.z);
    if (p.onGround && speed > 0.2) {
      this.vmBobTime += dt * speed * 1.9;
    }
    const bobX = Math.cos(this.vmBobTime) * 0.011 * Math.min(1, speed / 4);
    const bobY = Math.abs(Math.sin(this.vmBobTime)) * -0.012 * Math.min(1, speed / 4);

    // Equip draw-up animation
    const equipOffset = p.equipTimer > 0 ? (p.equipTimer / 0.3) : 0;

    rig.pos.x = 0.23 + bobX + this.vmSway.x;
    rig.pos.y = -0.22 + bobY + this.vmSway.y - equipOffset * 0.22;
    rig.pos.z = -0.44 + p.recoilKickVisual * 0.055;

    gp.pos = { x: 0, y: 0, z: 0 };
    gp.rot = {
      x: p.recoilKickVisual * 0.14 - equipOffset * 0.65,
      y: 0.04,
      z: 0
    };

    // Slide / Bolt blowback on gunshot
    if (ud.slideNode) {
      ud.slideNode.pos.z = ud.isKnife ? 0 : p.recoilKickVisual * 0.055;
      ud.slideNode.rot = { x: 0, y: 0, z: 0 };
    }

    // Magazine drop & slap-in reload animation!
    if (ud.magNode) {
      if (p.reloadTimer > 0 && p.reloadTotal > 0) {
        const prog = 1 - p.reloadTimer / p.reloadTotal; // 0 -> 1
        gp.rot.z = 0.38 * Math.sin(prog * Math.PI);
        gp.rot.x = 0.22 * Math.sin(prog * Math.PI);
        const magDrop = prog < 0.5 ? Math.sin(prog * 2 * Math.PI * 0.5) : Math.sin((1 - prog) * 2 * Math.PI * 0.5);
        ud.magNode.pos.y = -magDrop * 0.24;
      } else {
        ud.magNode.pos.y = 0;
      }
    }

    // Knife Slash Animation
    if (ud.isKnife && p.knifeSwingTimer > 0) {
      const s = p.knifeSwingTimer / 0.28;
      gp.rot.x = -Math.sin(s * Math.PI) * 0.95;
      gp.rot.y = Math.sin(s * Math.PI) * 0.75;
      gp.pos.z = -Math.sin(s * Math.PI) * 0.14;
    }

    // Weapon / Karambit 360° Inspect Animation!
    if (p.inspectTimer > 0) {
      const t = 1 - p.inspectTimer / 2.4; // 0 -> 1
      if (ud.isKnife) {
        // Iconic Karambit / Butterfly 360-degree spin!
        gp.rot.x = t * Math.PI * 4;
        gp.rot.z = Math.sin(t * Math.PI) * 0.35;
        gp.pos.y = 0.04 * Math.sin(t * Math.PI);
      } else {
        // Rifle/Pistol skin showcase tilt left then right!
        gp.rot.z = Math.sin(t * Math.PI * 2) * 0.55;
        gp.rot.y = 0.25 + Math.sin(t * Math.PI) * 0.42;
        gp.pos.x = -0.05 * Math.sin(t * Math.PI);
      }
    }

    // Muzzle flash sprite at barrel tip
    if (this.muzzleFlashTimer > 0 && !ud.isKnife) {
      const mp = ud.muzzlePos || { x: 0, y: 0.04, z: -0.55 };
      this.muzzleFlashNode.visible = true;
      this.muzzleFlashNode.pos = {
        x: rig.pos.x + mp.x,
        y: rig.pos.y + mp.y,
        z: rig.pos.z + mp.z
      };
      this.muzzleFlashNode.rot.z = this.match.matchTime * 35;
      const sc = 0.22 + Math.random() * 0.08;
      this.muzzleFlashNode.scale = { x: sc, y: sc, z: sc };
    } else {
      this.muzzleFlashNode.visible = false;
    }
  }
}
