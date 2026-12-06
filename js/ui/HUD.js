// Standoff 2 Tactical Mobile HUD: Radar, Crosshair, Scope, Weapon Slots, Buy Shop, Scoreboard & Modals
import { WEAPONS, WEAPON_SLOTS, EQUIPMENT_SHOP, BUY_CATEGORIES, ARMS_RACE_LADDER } from '../config/weapons.js';
import { SKIN_THEMES, RARITIES } from '../config/skins.js';
import { hasLineOfSight } from '../engine/math3d.js';

export class GameHUD {
  constructor({ rootEl, profile, callbacks = {} }) {
    this.rootEl = rootEl;
    this.profile = profile;
    this.callbacks = callbacks;

    this.radarCanvas = rootEl.querySelector('#radar-canvas');
    this.radarCtx = this.radarCanvas ? this.radarCanvas.getContext('2d') : null;

    this.hitmarkerTimer = 0;
    this.hitmarkerHead = false;
    this.damageArcTimer = 0;
    this.damageWorldOrigin = null;
    this.announceTimer = 0;
    this.toastTimer = 0;

    this.shopOpen = false;
    this.activeShopCat = 'rifles';
    this.scoreboardOpen = false;
    this.pauseOpen = false;

    this.lastKillfeedHash = '';
    this.fpsAccum = 0;
    this.fpsFrames = 0;
    this.fpsValue = 60;

    this.bindModalButtons();
  }

  bindModalButtons() {
    const closeShop = this.rootEl.querySelector('#btn-close-shop');
    closeShop?.addEventListener('click', () => this.toggleShop(false));

    const closeScore = this.rootEl.querySelector('#btn-close-scoreboard');
    closeScore?.addEventListener('click', () => this.toggleScoreboard(false));

    // Pause menu buttons
    this.rootEl.querySelector('#btn-resume')?.addEventListener('click', () => this.togglePause(false));
    this.rootEl.querySelector('#btn-switch-team')?.addEventListener('click', () => {
      this.togglePause(false);
      this.callbacks.onSwitchTeam?.();
    });
    this.rootEl.querySelector('#btn-restart-match')?.addEventListener('click', () => {
      this.togglePause(false);
      this.callbacks.onRestartMatch?.();
    });
    this.rootEl.querySelector('#btn-exit-lobby')?.addEventListener('click', () => {
      this.togglePause(false);
      this.callbacks.onExitToLobby?.();
    });

    // Quick settings inside Pause modal
    const sensSlider = this.rootEl.querySelector('#pause-sens');
    sensSlider?.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      this.profile.updateSetting('sensitivity', v);
      const lbl = this.rootEl.querySelector('#pause-sens-val');
      if (lbl) lbl.textContent = v.toFixed(2);
    });

    const autoCheck = this.rootEl.querySelector('#pause-autofire');
    autoCheck?.addEventListener('change', (e) => {
      this.profile.updateSetting('autoFire', e.target.checked);
    });

    const leftFireCheck = this.rootEl.querySelector('#pause-leftfire');
    leftFireCheck?.addEventListener('change', (e) => {
      this.profile.updateSetting('leftFireButton', e.target.checked);
      this.applyControlLayoutSettings();
    });

    // Match End buttons
    this.rootEl.querySelector('#btn-rematch')?.addEventListener('click', () => {
      this.hideMatchEnd();
      this.callbacks.onRestartMatch?.();
    });
    this.rootEl.querySelector('#btn-end-lobby')?.addEventListener('click', () => {
      this.hideMatchEnd();
      this.callbacks.onExitToLobby?.();
    });
  }

  applyControlLayoutSettings() {
    const cfg = this.profile.data.settings;
    this.rootEl.style.setProperty('--btn-scale', String(cfg.buttonScale || 1.0));
    this.rootEl.style.setProperty('--btn-opacity', String(cfg.buttonOpacity || 0.86));

    const leftBtn = this.rootEl.querySelector('#btn-fire-left');
    if (leftBtn) {
      leftBtn.style.display = cfg.leftFireButton ? 'flex' : 'none';
    }
  }

  triggerHitmarker(isHeadshot = false) {
    this.hitmarkerTimer = isHeadshot ? 0.24 : 0.16;
    this.hitmarkerHead = isHeadshot;
  }

  triggerDamageIndicator(attackerPos) {
    this.damageWorldOrigin = { ...attackerPos };
    this.damageArcTimer = 1.1;
  }

  showAnnouncement(title, subtitle = '') {
    const box = this.rootEl.querySelector('#hud-announcement');
    if (!box) return;
    box.querySelector('.ann-title').textContent = title;
    box.querySelector('.ann-sub').textContent = subtitle;
    box.classList.add('visible');
    this.announceTimer = 2.8;
  }

  showToast(msg) {
    const el = this.rootEl.querySelector('#hud-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('visible');
    this.toastTimer = 2.2;
  }

  toggleShop(force) {
    this.shopOpen = force !== undefined ? force : !this.shopOpen;
    const modal = this.rootEl.querySelector('#shop-modal');
    if (!modal) return;
    if (this.shopOpen) {
      document.exitPointerLock?.();
      this.renderShop();
      modal.classList.remove('hidden');
    } else {
      modal.classList.add('hidden');
    }
  }

  toggleScoreboard(force) {
    this.scoreboardOpen = force !== undefined ? force : !this.scoreboardOpen;
    const modal = this.rootEl.querySelector('#scoreboard-modal');
    if (!modal) return;
    if (this.scoreboardOpen) {
      this.renderScoreboard();
      modal.classList.remove('hidden');
    } else {
      modal.classList.add('hidden');
    }
  }

  togglePause(force) {
    if (this.shopOpen && force === undefined) {
      this.toggleShop(false);
      return;
    }
    this.pauseOpen = force !== undefined ? force : !this.pauseOpen;
    const modal = this.rootEl.querySelector('#pause-modal');
    if (!modal) return;
    if (this.pauseOpen) {
      document.exitPointerLock?.();
      const cfg = this.profile.data.settings;
      const sens = this.rootEl.querySelector('#pause-sens');
      const sensVal = this.rootEl.querySelector('#pause-sens-val');
      const auto = this.rootEl.querySelector('#pause-autofire');
      const lf = this.rootEl.querySelector('#pause-leftfire');
      if (sens) sens.value = cfg.sensitivity;
      if (sensVal) sensVal.textContent = Number(cfg.sensitivity).toFixed(2);
      if (auto) auto.checked = Boolean(cfg.autoFire);
      if (lf) lf.checked = Boolean(cfg.leftFireButton);
      modal.classList.remove('hidden');
    } else {
      modal.classList.add('hidden');
    }
  }

  showMatchEnd({ winTeam, playerWon, summaryText, score }) {
    document.exitPointerLock?.();
    this.toggleShop(false);
    this.togglePause(false);

    const modal = this.rootEl.querySelector('#matchend-modal');
    if (!modal) return;
    modal.querySelector('#me-badge').textContent = playerWon ? '🏆 ПОБЕДА!' : 'ПОРАЖЕНИЕ';
    modal.querySelector('#me-badge').className = 'me-badge ' + (playerWon ? 'win' : 'lose');
    modal.querySelector('#me-summary').textContent = summaryText;
    modal.querySelector('#me-score').textContent = `СПЕЦНАЗ ${score.CT} : ${score.T} ТЕРРОРИСТЫ`;
    modal.querySelector('#me-rewards').textContent = playerWon
      ? '+160 XP   •   +220 Серебра   •   +85 Голды (G)'
      : '+75 XP   •   +110 Серебра   •   +35 Голды (G)';
    modal.classList.remove('hidden');
  }

  hideMatchEnd() {
    this.rootEl.querySelector('#matchend-modal')?.classList.add('hidden');
  }

  renderShop() {
    const match = this.callbacks.getMatch?.();
    if (!match || !match.player) return;
    const p = match.player;
    const free = Boolean(match.modeDef.freeShop);

    const moneyEl = this.rootEl.querySelector('#shop-money');
    if (moneyEl) {
      moneyEl.textContent = free ? 'БЕСПЛАТНО (TDM)' : `$ ${p.money}`;
    }

    const tabsEl = this.rootEl.querySelector('#shop-tabs');
    const itemsEl = this.rootEl.querySelector('#shop-items');
    if (!tabsEl || !itemsEl) return;

    tabsEl.innerHTML = '';
    for (const cat of BUY_CATEGORIES) {
      const btn = document.createElement('button');
      btn.className = 'shop-tab' + (this.activeShopCat === cat.id ? ' active' : '');
      btn.textContent = cat.title;
      btn.addEventListener('click', () => {
        this.activeShopCat = cat.id;
        this.renderShop();
      });
      tabsEl.appendChild(btn);
    }

    itemsEl.innerHTML = '';
    const catObj = BUY_CATEGORIES.find(c => c.id === this.activeShopCat) || BUY_CATEGORIES[0];

    for (const itemId of catObj.items) {
      const eq = EQUIPMENT_SHOP.find(e => e.id === itemId);
      const wDef = WEAPONS[itemId];
      const itemTeam = eq ? eq.team : wDef?.team;

      if (!free && itemTeam && itemTeam !== 'BOTH' && itemTeam !== p.team) {
        continue; // Show only team-eligible gear in Defuse
      }

      const name = eq ? eq.name : wDef.name;
      const price = free ? 0 : (eq ? eq.price : wDef.price);
      const canAfford = free || p.money >= price;

      let subInfo = '';
      if (eq) {
        subInfo = eq.desc;
      } else if (wDef.category === 'grenade') {
        subInfo = 'Тактическая граната';
      } else {
        subInfo = `Урон: ${wDef.damage}${wDef.pellets ? 'x' + wDef.pellets : ''} • Патроны: ${wDef.magSize}/${wDef.reserveAmmo}`;
      }

      const skinId = wDef ? p.getSkinForWeapon(itemId) : 'default';
      const theme = SKIN_THEMES[skinId] || SKIN_THEMES.default;
      const rarity = RARITIES[theme.rarity] || RARITIES.common;

      const card = document.createElement('button');
      card.className = 'shop-card' + (!canAfford ? ' unaffordable' : '');
      card.style.borderLeftColor = rarity.color;
      card.innerHTML = `
        <div class="sc-top">
          <span class="sc-name">${name}</span>
          <span class="sc-price">${free ? 'FREE' : '$' + price}</span>
        </div>
        <div class="sc-skin" style="color:${rarity.color}">${skinId !== 'default' ? 'Скин: ' + theme.name : 'Standard'}</div>
        <div class="sc-desc">${subInfo}</div>
      `;
      card.addEventListener('click', () => {
        const res = match.buyItem(p, itemId);
        if (res.ok) {
          this.callbacks.onShopPurchase?.();
          this.showToast(`Куплено: ${res.name}`);
          this.renderShop();
        } else {
          this.showToast(res.reason);
        }
      });
      itemsEl.appendChild(card);
    }
  }

  renderScoreboard() {
    const match = this.callbacks.getMatch?.();
    if (!match) return;
    const body = this.rootEl.querySelector('#scoreboard-body');
    if (!body) return;

    const buildTeamTable = (team, label, cls) => {
      const list = match.fighters
        .filter(f => f.team === team)
        .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);

      const rows = list.map(f => `
        <tr class="${f.id === 'player' ? 'me-row' : ''} ${!f.alive ? 'dead-row' : ''}">
          <td>
            <span class="sb-tag">${f.isBot ? 'БОТ' : 'ВЫ'}</span>
            ${f.name} ${f.slots[5] ? '💣' : ''}
          </td>
          <td>${f.kills}</td>
          <td>${f.assists}</td>
          <td>${f.deaths}</td>
          <td>${match.mode === 'arms_race' ? 'Ур.' + (f.armsRaceLevel + 1) : '$' + f.money}</td>
        </tr>
      `).join('');

      return `
        <div class="sb-team ${cls}">
          <div class="sb-team-hdr">
            <span>${label}</span>
            <span>Счёт: ${match.score[team]}</span>
          </div>
          <table>
            <thead>
              <tr><th>Игрок</th><th>У</th><th>П</th><th>С</th><th>${match.mode === 'arms_race' ? 'Гонка' : '$'}</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    };

    body.innerHTML =
      buildTeamTable('CT', '🛡️ СПЕЦНАЗ (CT)', 'ct') +
      buildTeamTable('T', '🔥 ТЕРРОРИСТЫ (T)', 't');
  }

  /**
   * Per-frame HUD update
   */
  update(dt, match, targetInfo) {
    if (!match || !match.player) return;
    const p = match.player;

    // FPS counter
    this.fpsAccum += dt;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.5) {
      this.fpsValue = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
      const fpsEl = this.rootEl.querySelector('#hud-fps');
      if (fpsEl) fpsEl.textContent = `${this.fpsValue} FPS`;
    }

    // Timers
    if (this.hitmarkerTimer > 0) this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
    if (this.damageArcTimer > 0) this.damageArcTimer = Math.max(0, this.damageArcTimer - dt);
    if (this.announceTimer > 0) {
      this.announceTimer -= dt;
      if (this.announceTimer <= 0) {
        this.rootEl.querySelector('#hud-announcement')?.classList.remove('visible');
      }
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.rootEl.querySelector('#hud-toast')?.classList.remove('visible');
      }
    }

    // 1. Top Score & Timer Bar
    const ctScoreEl = this.rootEl.querySelector('#score-ct');
    const tScoreEl = this.rootEl.querySelector('#score-t');
    const timerEl = this.rootEl.querySelector('#round-timer');
    const aliveCtEl = this.rootEl.querySelector('#alive-ct');
    const aliveTEl = this.rootEl.querySelector('#alive-t');

    if (ctScoreEl) ctScoreEl.textContent = match.score.CT;
    if (tScoreEl) tScoreEl.textContent = match.score.T;

    if (timerEl) {
      if (match.fx.plantedC4 && !match.fx.plantedC4.defused) {
        const sec = Math.max(0, Math.ceil(match.fx.plantedC4.timer));
        timerEl.textContent = `💣 00:${String(sec).padStart(2, '0')}`;
        timerEl.classList.add('c4-alert');
      } else {
        const total = Math.max(0, Math.ceil(match.phaseTimer));
        const mm = String(Math.floor(total / 60)).padStart(2, '0');
        const ss = String(total % 60).padStart(2, '0');
        timerEl.textContent = `${mm}:${ss}`;
        timerEl.classList.remove('c4-alert');
      }
    }

    const ctAlive = match.fighters.filter(f => f.team === 'CT' && f.alive).length;
    const tAlive = match.fighters.filter(f => f.team === 'T' && f.alive).length;
    if (aliveCtEl) aliveCtEl.textContent = `${ctAlive} ЖИВЫ`;
    if (aliveTEl) aliveTEl.textContent = `${tAlive} ЖИВЫ`;

    // 2. Vitals (HP, Armor, Helmet, Kit) + Respawn Overlay
    const hpVal = this.rootEl.querySelector('#hud-hp-val');
    const hpFill = this.rootEl.querySelector('#hud-hp-fill');
    const arVal = this.rootEl.querySelector('#hud-armor-val');
    const kitBadge = this.rootEl.querySelector('#hud-kit-badge');

    if (hpVal) hpVal.textContent = p.health;
    if (hpFill) {
      hpFill.style.width = `${p.health}%`;
      hpFill.style.background = p.health > 35 ? 'linear-gradient(90deg,#00e676,#69f0ae)' : '#ff3838';
    }
    if (arVal) arVal.textContent = `${p.hasHelmet ? '🪖' : '🛡️'} ${p.armor}`;
    if (kitBadge) kitBadge.style.display = p.hasDefuseKit ? 'inline-flex' : 'none';

    const deadBanner = this.rootEl.querySelector('#hud-dead-banner');
    if (deadBanner) {
      if (!p.alive && match.phase !== 'match_end') {
        deadBanner.classList.remove('hidden');
        deadBanner.textContent = match.mode === 'defuse'
          ? 'ВЫ ПОГИБЛИ — ОЖИДАНИЕ КОНЦА РАУНДА'
          : `ВОЗРОЖДЕНИЕ ЧЕРЕЗ ${Math.max(0.1, p.respawnTimer).toFixed(1)}С...`;
      } else {
        deadBanner.classList.add('hidden');
      }
    }

    // 3. Shop Button visibility & money readout
    const shopBtn = this.rootEl.querySelector('#btn-shop');
    if (shopBtn) {
      const canShop = match.canBuy(p);
      shopBtn.classList.toggle('available', canShop);
      shopBtn.style.display = match.mode === 'arms_race' ? 'none' : 'flex';
      const priceSpan = shopBtn.querySelector('.shop-cash');
      if (priceSpan) {
        priceSpan.textContent = match.mode === 'tdm' ? 'МАГАЗИН' : `$${p.money}`;
      }
    }

    // Arms Race Progress Badge
    const arBadge = this.rootEl.querySelector('#hud-armsrace-badge');
    if (arBadge) {
      if (match.mode === 'arms_race') {
        arBadge.classList.remove('hidden');
        const totalLvls = ARMS_RACE_LADDER.length;
        arBadge.textContent = p.armsRaceLevel >= totalLvls - 1
          ? '🗡️ ФИНАЛ: ЗОЛОТОЙ КЕРАМБИТ!'
          : `УРОВЕНЬ ${p.armsRaceLevel + 1}/${totalLvls} (${p.armsRaceKillsOnLevel}/2)`;
      } else {
        arBadge.classList.add('hidden');
      }
    }

    // 4. Weapon Slots (1..5) & Reload Button
    this.updateWeaponSlots(p);

    // 5. Contextual C4 Plant / Defuse Button & Progress Bar
    this.updateC4UI(match, p);

    // 6. Dynamic Crosshair, Scope Overlay, Hitmarker, Flashbang & Damage Arc
    this.updateReticleAndEffects(match, p, targetInfo);

    // 7. Killfeed
    this.updateKillfeed(match);

    // 8. 2D Rotating Tactical Radar
    this.drawRadar(match, p);

    if (this.scoreboardOpen) {
      this.renderScoreboard();
    }
  }

  updateWeaponSlots(p) {
    const slotDefs = [
      { idx: WEAPON_SLOTS.PRIMARY, st: p.slots[WEAPON_SLOTS.PRIMARY] },
      { idx: WEAPON_SLOTS.SECONDARY, st: p.slots[WEAPON_SLOTS.SECONDARY] },
      { idx: WEAPON_SLOTS.KNIFE, st: p.slots[WEAPON_SLOTS.KNIFE] }
    ];

    for (const s of slotDefs) {
      const el = this.rootEl.querySelector(`#slot-${s.idx}`);
      if (!el) continue;
      if (!s.st) {
        el.classList.add('empty');
        el.classList.remove('active');
        el.querySelector('.slot-name').textContent = '—';
        el.querySelector('.slot-ammo').textContent = '';
      } else {
        el.classList.remove('empty');
        el.classList.toggle('active', p.activeSlot === s.idx);
        const wDef = WEAPONS[s.st.id];
        const skinId = p.getSkinForWeapon(s.st.id);
        const theme = SKIN_THEMES[skinId] || SKIN_THEMES.default;
        const rarity = RARITIES[theme.rarity] || RARITIES.common;
        el.style.borderRightColor = rarity.color;
        el.querySelector('.slot-name').textContent = wDef.shortName;
        el.querySelector('.slot-ammo').textContent =
          wDef.magSize > 0 ? `${s.st.mag}/${s.st.reserve}` : theme.name;
      }
    }

    // Slot 4: Grenades
    const gEl = this.rootEl.querySelector('#slot-4');
    if (gEl) {
      const gList = p.slots[WEAPON_SLOTS.GRENADE];
      if (gList.length === 0) {
        gEl.classList.add('empty');
        gEl.classList.remove('active');
        gEl.querySelector('.slot-name').textContent = 'ГРАН';
        gEl.querySelector('.slot-ammo').textContent = '0';
      } else {
        gEl.classList.remove('empty');
        gEl.classList.toggle('active', p.activeSlot === WEAPON_SLOTS.GRENADE);
        const curG = WEAPONS[gList[p.selectedGrenadeIdx % gList.length]];
        gEl.querySelector('.slot-name').textContent = curG.shortName;
        gEl.querySelector('.slot-ammo').textContent = `x${gList.length}`;
      }
    }

    // Slot 5: C4 Bomb
    const c4El = this.rootEl.querySelector('#slot-5');
    if (c4El) {
      const hasC4 = Boolean(p.slots[WEAPON_SLOTS.C4]);
      c4El.style.display = hasC4 ? 'flex' : 'none';
      c4El.classList.toggle('active', p.activeSlot === WEAPON_SLOTS.C4);
    }

    // Scope button label adapts (Scope vs Heavy Knife Slash!)
    const scopeBtn = this.rootEl.querySelector('#btn-scope');
    if (scopeBtn) {
      const def = p.activeWeaponDef;
      if (def.scopeLevels && def.scopeLevels.length > 0) {
        scopeBtn.style.display = 'flex';
        scopeBtn.textContent = p.scopeIndex >= 0 ? `${def.scopeLevels[p.scopeIndex]}x` : '🎯';
        scopeBtn.classList.toggle('active', p.scopeIndex >= 0);
      } else if (def.category === 'knife') {
        scopeBtn.style.display = 'flex';
        scopeBtn.textContent = '🗡️';
        scopeBtn.classList.remove('active');
      } else {
        scopeBtn.style.display = 'none';
      }
    }

    // Reload indicator
    const relBtn = this.rootEl.querySelector('#btn-reload');
    if (relBtn) {
      relBtn.classList.toggle('reloading', p.reloadTimer > 0);
    }
  }

  updateC4UI(match, p) {
    const btn = this.rootEl.querySelector('#btn-c4-action');
    const progWrap = this.rootEl.querySelector('#c4-progress-wrap');
    const progFill = this.rootEl.querySelector('#c4-progress-fill');
    const progText = this.rootEl.querySelector('#c4-progress-text');

    if (!btn || match.mode !== 'defuse' || !p.alive) {
      btn?.classList.add('hidden');
      progWrap?.classList.add('hidden');
      return;
    }

    const inSite = match.map.getBombSiteAt(p.pos);
    const canPlant = p.team === 'T' && p.slots[WEAPON_SLOTS.C4] && !match.fx.plantedC4 && inSite;
    const c4 = match.fx.plantedC4;
    const canDefuse =
      p.team === 'CT' &&
      c4 &&
      !c4.defused &&
      !c4.exploded &&
      Math.hypot(p.pos.x - c4.pos.x, p.pos.z - c4.pos.z) <= 2.6;

    if (canPlant) {
      btn.classList.remove('hidden');
      btn.textContent = `💣 УДЕРЖИВАЙТЕ: ЗАЛОЖИТЬ C4 (${inSite})`;
    } else if (canDefuse) {
      btn.classList.remove('hidden');
      btn.textContent = p.hasDefuseKit ? '🔧 ОБЕЗВРЕДИТЬ C4 (2.5С)' : '🔧 ОБЕЗВРЕДИТЬ C4 (5.0С)';
    } else {
      btn.classList.add('hidden');
    }

    const progress = Math.max(p.plantingProgress, p.defusingProgress);
    if (progress > 0.01) {
      progWrap?.classList.remove('hidden');
      if (progFill) progFill.style.width = `${Math.min(100, progress * 100)}%`;
      const codeDigits = '7355608'.slice(0, Math.ceil(progress * 7));
      if (progText) {
        progText.textContent = p.plantingProgress > 0
          ? `ВВОД КОДА C4: ${codeDigits.padEnd(7, '_')} (${Math.round(progress * 100)}%)`
          : `ОБЕЗВРЕЖИВАНИЕ: ${Math.round(progress * 100)}%`;
      }
    } else {
      progWrap?.classList.add('hidden');
    }
  }

  updateReticleAndEffects(match, p, targetInfo) {
    const cfg = this.profile.data.settings;
    const ch = this.rootEl.querySelector('#crosshair');
    const scopeOverlay = this.rootEl.querySelector('#scope-overlay');
    const hitEl = this.rootEl.querySelector('#hitmarker');
    const flashEl = this.rootEl.querySelector('#flash-overlay');
    const dmgEl = this.rootEl.querySelector('#damage-arc');

    // Sniper / ACOG Scope Overlay
    const isScoped = p.alive && p.scopeIndex >= 0;
    if (scopeOverlay) {
      if (isScoped) {
        scopeOverlay.classList.remove('hidden');
        scopeOverlay.dataset.type = p.activeWeaponDef.scopeOverlay || 'sniper';
      } else {
        scopeOverlay.classList.add('hidden');
      }
    }

    if (ch) {
      ch.style.display = isScoped || !p.alive ? 'none' : 'block';
      const speed = Math.hypot(p.vel.x, p.vel.z);
      const gap = Math.round(4 + speed * 1.4 + p.recoilAccum * 10);
      const color = targetInfo?.onEnemy ? '#ff3b3b' : (cfg.crosshairColor || '#00ff88');
      ch.style.setProperty('--ch-gap', `${gap}px`);
      ch.style.setProperty('--ch-len', `${cfg.crosshairSize || 9}px`);
      ch.style.setProperty('--ch-color', color);
      const dot = ch.querySelector('.ch-dot');
      if (dot) dot.style.display = cfg.crosshairDot ? 'block' : 'none';
    }

    if (hitEl) {
      if (this.hitmarkerTimer > 0) {
        hitEl.classList.add('visible');
        hitEl.classList.toggle('headshot', this.hitmarkerHead);
      } else {
        hitEl.classList.remove('visible');
      }
    }

    // Flashbang whiteout
    if (flashEl) {
      if (p.flashBlindTimer > 0.02) {
        const alpha = Math.min(0.96, p.flashBlindTimer / 2.2);
        flashEl.style.opacity = alpha.toFixed(2);
      } else {
        flashEl.style.opacity = '0';
      }
    }

    // Directional Damage Arc
    if (dmgEl) {
      if (this.damageArcTimer > 0 && this.damageWorldOrigin && p.alive) {
        const dx = this.damageWorldOrigin.x - p.pos.x;
        const dz = this.damageWorldOrigin.z - p.pos.z;
        const worldYaw = Math.atan2(-dx, -dz);
        const relAngle = -(worldYaw - p.yaw); // Screen angle: 0 = top (front)
        dmgEl.style.opacity = Math.min(1, this.damageArcTimer).toFixed(2);
        dmgEl.style.transform = `translate(-50%, -50%) rotate(${relAngle}rad)`;
      } else {
        dmgEl.style.opacity = '0';
      }
    }
  }

  updateKillfeed(match) {
    const hash = match.killfeed.map(k => `${k.time}_${k.victimName}`).join('|');
    if (hash === this.lastKillfeedHash) return;
    this.lastKillfeedHash = hash;

    const el = this.rootEl.querySelector('#killfeed');
    if (!el) return;
    el.innerHTML = match.killfeed.map(k => {
      const wName = WEAPONS[k.weaponId]?.shortName || 'C4';
      return `
        <div class="kf-item">
          <span class="kf-name ${k.killerTeam.toLowerCase()}">${k.killerName}</span>
          <span class="kf-weapon">[${wName}${k.headshot ? ' 🎯' : ''}]</span>
          <span class="kf-name ${k.victimTeam.toLowerCase()}">${k.victimName}</span>
        </div>
      `;
    }).join('');
  }

  drawRadar(match, p) {
    const ctx = this.radarCtx;
    if (!ctx) return;
    const w = this.radarCanvas.width;
    const h = this.radarCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const scale = 2.15; // pixels per world meter

    ctx.clearRect(0, 0, w, h);

    // Circular radar background
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = 'rgba(14, 19, 28, 0.84)';
    ctx.fillRect(0, 0, w, h);

    // Transform world coordinates relative to player, rotated so player forward (-Z at yaw=0) points UP (-Y on canvas)
    ctx.translate(cx, cy);
    ctx.rotate(p.yaw);

    // Draw Sandstone map walls & bomb site pads
    for (const b of match.map.blocks) {
      if (b.radarRole === 'none' || b.radarRole === 'floor') continue;
      const rx = (b.cx - p.pos.x) * scale;
      const ry = (b.cz - p.pos.z) * scale;
      const rw = b.w * scale;
      const rh = b.d * scale;

      if (b.radarRole === 'site_pad') {
        ctx.fillStyle = 'rgba(230, 57, 70, 0.25)';
      } else if (b.radarRole === 'cover') {
        ctx.fillStyle = 'rgba(205, 165, 108, 0.55)';
      } else {
        ctx.fillStyle = 'rgba(148, 162, 184, 0.48)';
      }
      ctx.fillRect(rx - rw * 0.5, ry - rh * 0.5, rw, rh);
    }

    // Draw Bomb Site A & B labels
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [letter, site] of Object.entries(match.map.bombSites)) {
      const sx = (site.center.x - p.pos.x) * scale;
      const sy = (site.center.z - p.pos.z) * scale;
      ctx.fillStyle = '#ffb703';
      ctx.fillText(letter, sx, sy);
    }

    // Draw Smoke Clouds on radar
    for (const s of match.fx.smokeClouds) {
      ctx.fillStyle = 'rgba(210,215,220,0.45)';
      ctx.beginPath();
      ctx.arc((s.pos.x - p.pos.x) * scale, (s.pos.z - p.pos.z) * scale, s.radius * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw Planted or Dropped C4
    if (match.fx.plantedC4 && !match.fx.plantedC4.defused) {
      const bx = (match.fx.plantedC4.pos.x - p.pos.x) * scale;
      const by = (match.fx.plantedC4.pos.z - p.pos.z) * scale;
      ctx.fillStyle = match.fx.plantedC4.ledOn ? '#ff2a2a' : '#ff9f1c';
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw Teammates & Spotted Enemies
    const pEye = p.getEyePos();
    for (const f of match.fighters) {
      if (!f.alive || f.id === p.id) continue;
      const fx = (f.pos.x - p.pos.x) * scale;
      const fy = (f.pos.z - p.pos.z) * scale;

      if (f.team === p.team) {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(fx, fy, 3.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Enemy shown on radar if recently fired or visible to any teammate!
        const recentlyShot = f.fireCooldown > 0.02;
        const spotted = recentlyShot || hasLineOfSight(pEye, f.getEyePos(), match.map.colliders, match.fx.smokeClouds);
        if (spotted) {
          ctx.fillStyle = '#ff3b3b';
          ctx.beginPath();
          ctx.arc(fx, fy, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();

    // Player FOV cone + center arrow
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(0, 255, 136, 0.12)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 34, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#00ff88';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(4, 4);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
