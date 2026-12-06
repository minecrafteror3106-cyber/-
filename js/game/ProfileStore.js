// Persistent Player Profile, Inventory, Currencies, Case Opening & Mobile Settings Store
import { getSkinCatalogItem, rollCaseItem, CASES } from '../config/skins.js';
import { getRankForXp } from '../config/modes.js';

const STORAGE_KEY = 'standoff3d_fable_profile_v1';

const DEFAULT_PROFILE = {
  nickname: 'Operative_SO2',
  xp: 340, // Starts at Silver rank
  silver: 2500,
  gold: 600,
  stats: {
    kills: 0,
    headshots: 0,
    wins: 0,
    matches: 0,
    plants: 0,
    defuses: 0
  },
  knifeId: 'karambit',
  ownedItems: [
    'g22:sand_storm',
    'usp:carbon',
    'akr:carbon',
    'm4a1:genesis',
    'karambit:crimson_web'
  ],
  equippedSkins: {
    g22: 'sand_storm',
    usp: 'carbon',
    akr: 'carbon',
    m4a1: 'genesis',
    karambit: 'crimson_web'
  },
  settings: {
    sensitivity: 1.0,
    scopeSensitivity: 0.65,
    buttonScale: 1.0,
    buttonOpacity: 0.86,
    leftFireButton: true,
    autoFire: false,
    aimAssist: true,
    crouchToggle: true,
    crosshairColor: '#00ff88',
    crosshairSize: 9,
    crosshairDot: true,
    graphicsQuality: 'high',
    volume: 0.75
  }
};

export class ProfileStore {
  constructor(customStorage = null) {
    this.storage = customStorage;
    if (!this.storage) {
      try {
        // Some browsers deny even reading localStorage on file:// pages.
        this.storage = globalThis.localStorage || null;
      } catch (_) {
        this.storage = null;
      }
    }
    this.data = this.load();
  }

  load() {
    try {
      if (this.storage) {
        const raw = this.storage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          return {
            ...structuredClone(DEFAULT_PROFILE),
            ...parsed,
            stats: { ...DEFAULT_PROFILE.stats, ...(parsed.stats || {}) },
            equippedSkins: { ...DEFAULT_PROFILE.equippedSkins, ...(parsed.equippedSkins || {}) },
            settings: { ...DEFAULT_PROFILE.settings, ...(parsed.settings || {}) }
          };
        }
      }
    } catch (_) {
      // Fallback to default on corrupted storage
    }
    return structuredClone(DEFAULT_PROFILE);
  }

  save() {
    try {
      if (this.storage) {
        this.storage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      }
    } catch (_) {
      // Ignore quota errors
    }
  }

  getRankInfo() {
    return getRankForXp(this.data.xp);
  }

  setNickname(name) {
    const clean = String(name || '').trim().slice(0, 18);
    if (clean.length >= 2) {
      this.data.nickname = clean;
      this.save();
    }
  }

  updateSetting(key, value) {
    if (key in this.data.settings) {
      this.data.settings[key] = value;
      this.save();
    }
  }

  rewardAction({ xp = 0, silver = 0, gold = 0, statKey = null }) {
    this.data.xp += xp;
    this.data.silver += silver;
    this.data.gold += gold;
    if (statKey && statKey in this.data.stats) {
      this.data.stats[statKey] += 1;
    }
    this.save();
  }

  equipItem(itemId) {
    const item = getSkinCatalogItem(itemId);
    if (!item) return false;
    if (!this.data.ownedItems.includes(itemId)) return false;

    if (item.isKnife) {
      this.data.knifeId = item.weaponId;
    }
    this.data.equippedSkins[item.weaponId] = item.themeId;
    this.save();
    return true;
  }

  equipBaseKnife(knifeId) {
    if (!['karambit', 'm9_bayonet', 'butterfly'].includes(knifeId)) return false;
    this.data.knifeId = knifeId;
    this.save();
    return true;
  }

  /**
   * Open a Case! Deducts Gold/Silver, rolls weighted skin/knife, grants duplicate compensation if already owned.
   */
  openCase(caseId, rng = Math.random) {
    const caseDef = CASES.find(c => c.id === caseId);
    if (!caseDef) return { ok: false, reason: 'Кейс не найден' };

    const curr = caseDef.currency; // 'gold' | 'silver'
    if (this.data[curr] < caseDef.price) {
      return {
        ok: false,
        reason: curr === 'gold' ? 'Недостаточно Голды (G)!' : 'Недостаточно Серебра (C)!'
      };
    }

    this.data[curr] -= caseDef.price;
    const wonItem = rollCaseItem(caseDef, rng);
    const isDuplicate = this.data.ownedItems.includes(wonItem.itemId);

    let duplicateBonus = 0;
    if (!isDuplicate) {
      this.data.ownedItems.push(wonItem.itemId);
    } else {
      duplicateBonus = curr === 'gold' ? Math.round(caseDef.price * 0.45) : Math.round(caseDef.price * 0.5);
      this.data[curr] += duplicateBonus;
    }

    this.save();
    return {
      ok: true,
      item: wonItem,
      isDuplicate,
      duplicateBonus
    };
  }
}
