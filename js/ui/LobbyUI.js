// Standoff 2 Main Menu Hub: Play Setup, 3D Skin Inventory, Case Unboxing Roulette & Mobile Settings
import { GAME_MODES, BOT_DIFFICULTIES } from '../config/modes.js';
import { WEAPONS } from '../config/weapons.js';
import { SKIN_CATALOG, SKIN_THEMES, RARITIES, CASES, getSkinCatalogItem } from '../config/skins.js';

export class LobbyUI {
  constructor({ rootEl, profile, sound, callbacks = {} }) {
    this.rootEl = rootEl;
    this.profile = profile;
    this.sound = sound;
    this.callbacks = callbacks;

    this.activeTab = 'play';
    this.matchConfig = {
      mode: 'defuse',
      playerTeam: 'CT',
      teamSize: 5,
      botDifficulty: 'medium'
    };

    this.previewWeaponId = 'akr';
    this.previewSkinId = profile.data.equippedSkins.akr || 'carbon';
    this.rollingCase = false;

    this.bindEvents();
    this.renderAll();
  }

  bindEvents() {
    // Top nav tabs
    this.rootEl.querySelectorAll('[data-lobby-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.sound?.unlock();
        this.sound?.playClick(1100, 0, 0.16);
        this.switchTab(btn.dataset.lobbyTab);
      });
    });

    // Nickname edit
    const nickInput = this.rootEl.querySelector('#lobby-nick-input');
    nickInput?.addEventListener('change', (e) => {
      this.profile.setNickname(e.target.value);
      this.renderHeader();
    });

    // Fullscreen button in lobby
    this.rootEl.querySelector('#btn-lobby-fullscreen')?.addEventListener('click', () => {
      this.sound?.unlock();
      this.callbacks.onToggleFullscreen?.();
    });

    // Start Match button
    this.rootEl.querySelector('#btn-start-match')?.addEventListener('click', () => {
      this.sound?.unlock();
      this.sound?.playClick(1400, 0, 0.25);
      this.callbacks.onStartMatch?.({ ...this.matchConfig });
    });

    // Close Case Unboxing Modal
    this.rootEl.querySelector('#btn-close-unbox')?.addEventListener('click', () => {
      if (this.rollingCase) return;
      this.rootEl.querySelector('#unbox-modal')?.classList.add('hidden');
    });
  }

  show() {
    this.rootEl.classList.remove('hidden');
    this.renderAll();
    this.callbacks.onPreviewWeapon?.(this.previewWeaponId, this.previewSkinId);
  }

  hide() {
    this.rootEl.classList.add('hidden');
  }

  switchTab(tabId) {
    this.activeTab = tabId;
    this.rootEl.querySelectorAll('[data-lobby-tab]').forEach(b => {
      b.classList.toggle('active', b.dataset.lobbyTab === tabId);
    });
    this.rootEl.querySelectorAll('.lobby-panel').forEach(p => {
      p.classList.toggle('hidden', p.dataset.panel !== tabId);
    });

    if (tabId === 'inventory') {
      this.renderInventory();
    } else if (tabId === 'cases') {
      this.renderCases();
    } else if (tabId === 'settings') {
      this.renderSettings();
    } else {
      this.renderPlayPanel();
    }
  }

  renderAll() {
    this.renderHeader();
    this.renderPlayPanel();
    this.renderInventory();
    this.renderCases();
    this.renderSettings();
  }

  renderHeader() {
    const d = this.profile.data;
    const rank = this.profile.getRankInfo();

    const nickIn = this.rootEl.querySelector('#lobby-nick-input');
    if (nickIn && document.activeElement !== nickIn) nickIn.value = d.nickname;

    const rankBadge = this.rootEl.querySelector('#lobby-rank-badge');
    if (rankBadge) {
      rankBadge.textContent = `${rank.current.icon} ${rank.current.name}`;
      rankBadge.style.color = rank.current.color;
    }

    const xpFill = this.rootEl.querySelector('#lobby-xp-fill');
    if (xpFill) xpFill.style.width = `${Math.round(rank.progress * 100)}%`;

    const silverEl = this.rootEl.querySelector('#lobby-silver');
    const goldEl = this.rootEl.querySelector('#lobby-gold');
    if (silverEl) silverEl.textContent = `${d.silver} C`;
    if (goldEl) goldEl.textContent = `${d.gold} G`;

    const statsEl = this.rootEl.querySelector('#lobby-quick-stats');
    if (statsEl) {
      statsEl.textContent = `Убийств: ${d.stats.kills} • Хэдшотов: ${d.stats.headshots} • Побед: ${d.stats.wins}`;
    }
  }

  renderPlayPanel() {
    const modesContainer = this.rootEl.querySelector('#play-modes-grid');
    if (modesContainer) {
      modesContainer.innerHTML = '';
      for (const m of Object.values(GAME_MODES)) {
        const card = document.createElement('button');
        card.className = 'mode-card' + (this.matchConfig.mode === m.id ? ' selected' : '');
        card.innerHTML = `
          <div class="mc-badge">${m.badge}</div>
          <div class="mc-title">${m.name}</div>
          <div class="mc-desc">${m.description}</div>
        `;
        card.addEventListener('click', () => {
          this.sound?.unlock();
          this.sound?.playClick(980, 0, 0.16);
          this.matchConfig.mode = m.id;
          this.renderPlayPanel();
        });
        modesContainer.appendChild(card);
      }
    }

    // Team selector
    const teamWrap = this.rootEl.querySelector('#play-team-opts');
    if (teamWrap) {
      teamWrap.innerHTML = '';
      for (const [id, label] of [['CT', '🛡️ Спецназ (CT)'], ['T', '🔥 Террористы (T)']]) {
        const b = document.createElement('button');
        b.className = `opt-pill ${id.toLowerCase()}` + (this.matchConfig.playerTeam === id ? ' active' : '');
        b.textContent = label;
        b.addEventListener('click', () => {
          this.matchConfig.playerTeam = id;
          this.renderPlayPanel();
        });
        teamWrap.appendChild(b);
      }
    }

    // Team size selector
    const sizeWrap = this.rootEl.querySelector('#play-size-opts');
    if (sizeWrap) {
      sizeWrap.innerHTML = '';
      for (const sz of [2, 3, 5]) {
        const b = document.createElement('button');
        b.className = 'opt-pill' + (this.matchConfig.teamSize === sz ? ' active' : '');
        b.textContent = `${sz} на ${sz}`;
        b.addEventListener('click', () => {
          this.matchConfig.teamSize = sz;
          this.renderPlayPanel();
        });
        sizeWrap.appendChild(b);
      }
    }

    // Bot difficulty selector
    const diffWrap = this.rootEl.querySelector('#play-diff-opts');
    if (diffWrap) {
      diffWrap.innerHTML = '';
      for (const df of Object.values(BOT_DIFFICULTIES)) {
        const b = document.createElement('button');
        b.className = 'opt-pill' + (this.matchConfig.botDifficulty === df.id ? ' active' : '');
        b.textContent = df.name;
        b.addEventListener('click', () => {
          this.matchConfig.botDifficulty = df.id;
          this.renderPlayPanel();
        });
        diffWrap.appendChild(b);
      }
    }
  }

  renderInventory() {
    const knifeBar = this.rootEl.querySelector('#inv-knife-selector');
    if (knifeBar) {
      knifeBar.innerHTML = '';
      for (const kId of ['karambit', 'm9_bayonet', 'butterfly']) {
        const w = WEAPONS[kId];
        const b = document.createElement('button');
        b.className = 'opt-pill' + (this.profile.data.knifeId === kId ? ' active' : '');
        b.textContent = `🗡️ ${w.name}`;
        b.addEventListener('click', () => {
          this.profile.equipBaseKnife(kId);
          const sk = this.profile.data.equippedSkins[kId] || 'default';
          this.previewWeaponId = kId;
          this.previewSkinId = sk;
          this.callbacks.onPreviewWeapon?.(kId, sk);
          this.renderInventory();
        });
        knifeBar.appendChild(b);
      }
    }

    const grid = this.rootEl.querySelector('#inv-skins-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const rarityOrder = ['nameless', 'arcane', 'legendary', 'epic', 'rare', 'uncommon', 'common'];
    const owned = this.profile.data.ownedItems
      .map(id => getSkinCatalogItem(id))
      .filter(Boolean)
      .sort((a, b) => rarityOrder.indexOf(a.rarity) - rarityOrder.indexOf(b.rarity));

    for (const item of owned) {
      const wDef = WEAPONS[item.weaponId];
      const theme = SKIN_THEMES[item.themeId] || SKIN_THEMES.default;
      const rar = RARITIES[item.rarity] || RARITIES.common;
      const isEquipped = item.isKnife
        ? (this.profile.data.knifeId === item.weaponId && this.profile.data.equippedSkins[item.weaponId] === item.themeId)
        : (this.profile.data.equippedSkins[item.weaponId] === item.themeId);

      const card = document.createElement('div');
      card.className = 'skin-card' + (isEquipped ? ' equipped' : '');
      card.style.borderColor = rar.color;
      card.innerHTML = `
        <div class="sk-rarity" style="background:${rar.color}">${rar.name}</div>
        <div class="sk-swatch" style="background:linear-gradient(135deg, ${theme.baseColor}, ${theme.accentColor})">
          <span>${item.isKnife ? '🗡️' : '🔫'}</span>
        </div>
        <div class="sk-weapon">${wDef?.name || item.weaponId}</div>
        <div class="sk-theme" style="color:${rar.color}">${theme.name}</div>
        <button class="sk-btn">${isEquipped ? '✓ ЭКИПИРОВАНО' : 'ПРИМЕНИТЬ'}</button>
      `;
      card.addEventListener('click', () => {
        this.sound?.unlock();
        this.sound?.playClick(1250, 0, 0.2);
        this.profile.equipItem(item.itemId);
        this.previewWeaponId = item.weaponId;
        this.previewSkinId = item.themeId;
        this.callbacks.onPreviewWeapon?.(item.weaponId, item.themeId);
        this.renderInventory();
      });
      grid.appendChild(card);
    }
  }

  renderCases() {
    const wrap = this.rootEl.querySelector('#cases-grid');
    if (!wrap) return;
    wrap.innerHTML = '';

    for (const c of CASES) {
      const card = document.createElement('div');
      card.className = 'case-card';
      card.style.borderColor = c.accent;

      const previewNames = c.items.slice(-4).map(id => {
        const it = getSkinCatalogItem(id);
        return it ? `${WEAPONS[it.weaponId]?.shortName} | ${SKIN_THEMES[it.themeId]?.name}` : '';
      }).join(' • ');

      card.innerHTML = `
        <div class="cc-icon" style="box-shadow: 0 0 24px ${c.accent}55; border-color:${c.accent}">📦</div>
        <div class="cc-title">${c.name}</div>
        <div class="cc-sub">${c.subtitle}</div>
        <div class="cc-drops">Топ дроп: ${previewNames}</div>
        <button class="cc-open-btn" style="background:${c.accent}">
          ОТКРЫТЬ ЗА ${c.price} ${c.currency === 'gold' ? 'G (Голды)' : 'C (Серебра)'}
        </button>
      `;
      card.querySelector('.cc-open-btn').addEventListener('click', () => {
        this.sound?.unlock();
        this.startCaseRoulette(c);
      });
      wrap.appendChild(card);
    }
  }

  startCaseRoulette(caseDef) {
    if (this.rollingCase) return;
    const result = this.profile.openCase(caseDef.id);
    if (!result.ok) {
      alert(result.reason);
      return;
    }

    this.renderHeader();
    this.rollingCase = true;

    const modal = this.rootEl.querySelector('#unbox-modal');
    const strip = this.rootEl.querySelector('#roulette-strip');
    const resBox = this.rootEl.querySelector('#unbox-result');
    if (!modal || !strip || !resBox) {
      this.rollingCase = false;
      return;
    }

    modal.classList.remove('hidden');
    resBox.classList.add('hidden');

    // Build 34 cards with the winning item placed at index 28
    const WIN_INDEX = 28;
    const cardsHTML = [];
    for (let i = 0; i < 34; i++) {
      const item = i === WIN_INDEX
        ? result.item
        : getSkinCatalogItem(caseDef.items[Math.floor(Math.random() * caseDef.items.length)]);
      const rar = RARITIES[item.rarity] || RARITIES.common;
      const theme = SKIN_THEMES[item.themeId] || SKIN_THEMES.default;
      const wName = WEAPONS[item.weaponId]?.shortName || item.weaponId;
      cardsHTML.push(`
        <div class="rl-item" style="border-bottom: 4px solid ${rar.color}; background: linear-gradient(160deg, ${theme.baseColor}, #141822)">
          <div class="rl-w">${wName}</div>
          <div class="rl-t" style="color:${rar.color}">${theme.name}</div>
        </div>
      `);
    }

    strip.style.transition = 'none';
    strip.style.transform = 'translateX(0px)';
    strip.innerHTML = cardsHTML.join('');

    // Trigger animated spin on next frame
    const cardWidth = 132; // 124px + 8px gap
    const jitter = (Math.random() - 0.5) * 48;
    const targetOffset = WIN_INDEX * cardWidth - 180 + jitter;

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        strip.style.transition = 'transform 3.4s cubic-bezier(0.12, 0.82, 0.18, 1)';
        strip.style.transform = `translateX(-${targetOffset}px)`;
      });
    });

    // Play roulette tick sounds
    for (let t = 0; t < 16; t++) {
      const delay = t * 0.14 + (t * t) * 0.006;
      this.sound?.playClick(900 + (t % 3) * 120, delay, 0.18);
    }

    setTimeout(() => {
      this.rollingCase = false;
      this.sound?.playFanfare(true);

      const won = result.item;
      const rar = RARITIES[won.rarity] || RARITIES.common;
      const theme = SKIN_THEMES[won.themeId] || SKIN_THEMES.default;
      const wName = WEAPONS[won.weaponId]?.name || won.weaponId;

      this.previewWeaponId = won.weaponId;
      this.previewSkinId = won.themeId;
      this.callbacks.onPreviewWeapon?.(won.weaponId, won.themeId);

      resBox.classList.remove('hidden');
      resBox.innerHTML = `
        <div class="ur-title" style="color:${rar.color}">🎉 ВЫПАЛО: ${wName} | ${theme.name}</div>
        <div class="ur-sub">${result.isDuplicate
          ? `Дубликат — возвращено +${result.duplicateBonus} ${caseDef.currency === 'gold' ? 'G' : 'C'}`
          : 'Новый предмет добавлен в ваш Инвентарь!'}</div>
        <button id="btn-equip-unboxed" class="primary-btn">ПРИМЕНИТЬ СЕЙЧАС</button>
      `;
      resBox.querySelector('#btn-equip-unboxed')?.addEventListener('click', () => {
        this.profile.equipItem(won.itemId);
        this.renderInventory();
        modal.classList.add('hidden');
      });
    }, 3550);
  }

  renderSettings() {
    const s = this.profile.data.settings;
    const panel = this.rootEl.querySelector('#settings-content');
    if (!panel) return;

    panel.innerHTML = `
      <div class="set-group">
        <h3>Сенсорное управление и прицел</h3>
        <label class="set-row">
          <span>Чувствительность обзора: <b id="lbl-sens">${Number(s.sensitivity).toFixed(2)}</b></span>
          <input type="range" id="set-sens" min="0.3" max="2.5" step="0.05" value="${s.sensitivity}">
        </label>
        <label class="set-row">
          <span>Чувствительность в прицеле (AWM): <b id="lbl-ssens">${Number(s.scopeSensitivity).toFixed(2)}</b></span>
          <input type="range" id="set-ssens" min="0.2" max="1.5" step="0.05" value="${s.scopeSensitivity}">
        </label>
        <label class="set-row">
          <span>Размер кнопок на экране: <b id="lbl-bscale">${Math.round(s.buttonScale * 100)}%</b></span>
          <input type="range" id="set-bscale" min="0.75" max="1.35" step="0.05" value="${s.buttonScale}">
        </label>
        <label class="set-row">
          <span>Прозрачность кнопок: <b id="lbl-bop">${Math.round(s.buttonOpacity * 100)}%</b></span>
          <input type="range" id="set-bop" min="0.35" max="1.0" step="0.05" value="${s.buttonOpacity}">
        </label>
        <label class="set-check">
          <input type="checkbox" id="set-leftfire" ${s.leftFireButton ? 'checked' : ''}>
          <span>Левая кнопка стрельбы (под радаром, для игры в 3-4 пальца)</span>
        </label>
        <label class="set-check">
          <input type="checkbox" id="set-autofire" ${s.autoFire ? 'checked' : ''}>
          <span>Автострельба при наведении прицела на врага</span>
        </label>
        <label class="set-check">
          <input type="checkbox" id="set-aimassist" ${s.aimAssist ? 'checked' : ''}>
          <span>Помощь в прицеливании на телефоне (Aim Assist)</span>
        </label>
        <label class="set-check">
          <input type="checkbox" id="set-crouchtog" ${s.crouchToggle ? 'checked' : ''}>
          <span>Приседание по нажатию (переключение вместо удержания)</span>
        </label>
      </div>

      <div class="set-group">
        <h3>Прицел, Графика и Звук</h3>
        <div class="set-row">
          <span>Цвет прицела:</span>
          <div class="color-swatches" id="set-ch-colors">
            ${['#00ff88', '#00e5ff', '#ffe600', '#ffffff', '#ff4dff'].map(col => `
              <button class="col-dot ${s.crosshairColor === col ? 'active' : ''}" data-col="${col}" style="background:${col}"></button>
            `).join('')}
          </div>
        </div>
        <label class="set-row">
          <span>Длина линий прицела: <b id="lbl-chsize">${s.crosshairSize}px</b></span>
          <input type="range" id="set-chsize" min="5" max="16" step="1" value="${s.crosshairSize}">
        </label>
        <label class="set-check">
          <input type="checkbox" id="set-chdot" ${s.crosshairDot ? 'checked' : ''}>
          <span>Центральная точка прицела</span>
        </label>
        <label class="set-row">
          <span>Качество рендера (разрешение 3D):</span>
          <select id="set-gfx">
            <option value="high" ${s.graphicsQuality === 'high' ? 'selected' : ''}>Высокое (100% HD)</option>
            <option value="medium" ${s.graphicsQuality === 'medium' ? 'selected' : ''}>Среднее (80% — плавно)</option>
            <option value="low" ${s.graphicsQuality === 'low' ? 'selected' : ''}>Энергосбережение (65%)</option>
          </select>
        </label>
        <label class="set-row">
          <span>Громкость звука: <b id="lbl-vol">${Math.round(s.volume * 100)}%</b></span>
          <input type="range" id="set-vol" min="0" max="1" step="0.05" value="${s.volume}">
        </label>
      </div>
    `;

    const bindSlider = (id, key, fmt, lblId, after) => {
      panel.querySelector(id)?.addEventListener('input', (e) => {
        const v = parseFloat(e.target.value);
        this.profile.updateSetting(key, v);
        const lbl = panel.querySelector(lblId);
        if (lbl) lbl.textContent = fmt(v);
        after?.(v);
      });
    };

    bindSlider('#set-sens', 'sensitivity', v => v.toFixed(2), '#lbl-sens');
    bindSlider('#set-ssens', 'scopeSensitivity', v => v.toFixed(2), '#lbl-ssens');
    bindSlider('#set-bscale', 'buttonScale', v => `${Math.round(v * 100)}%`, '#lbl-bscale', () => this.callbacks.onSettingsChanged?.());
    bindSlider('#set-bop', 'buttonOpacity', v => `${Math.round(v * 100)}%`, '#lbl-bop', () => this.callbacks.onSettingsChanged?.());
    bindSlider('#set-chsize', 'crosshairSize', v => `${v}px`, '#lbl-chsize');
    bindSlider('#set-vol', 'volume', v => `${Math.round(v * 100)}%`, '#lbl-vol', (v) => this.sound?.setVolume(v));

    const bindCheck = (id, key) => {
      panel.querySelector(id)?.addEventListener('change', (e) => {
        this.profile.updateSetting(key, e.target.checked);
        this.callbacks.onSettingsChanged?.();
      });
    };
    bindCheck('#set-leftfire', 'leftFireButton');
    bindCheck('#set-autofire', 'autoFire');
    bindCheck('#set-aimassist', 'aimAssist');
    bindCheck('#set-crouchtog', 'crouchToggle');
    bindCheck('#set-chdot', 'crosshairDot');

    panel.querySelector('#set-gfx')?.addEventListener('change', (e) => {
      this.profile.updateSetting('graphicsQuality', e.target.value);
      this.callbacks.onSettingsChanged?.();
    });

    panel.querySelectorAll('[data-col]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.profile.updateSetting('crosshairColor', btn.dataset.col);
        this.renderSettings();
      });
    });
  }
}
