// Full Standoff 2 style Weapon & Equipment Arsenal Configuration

export const WEAPON_SLOTS = {
  PRIMARY: 1,
  SECONDARY: 2,
  KNIFE: 3,
  GRENADE: 4,
  C4: 5
};

export const WEAPONS = {
  // ==================== KNIVES ====================
  karambit: {
    id: 'karambit',
    name: 'Karambit',
    shortName: 'KARAMBIT',
    category: 'knife',
    slot: WEAPON_SLOTS.KNIFE,
    team: 'BOTH',
    price: 0,
    killReward: 1500,
    damage: 48,
    heavyDamage: 95,
    backstabDamage: 180,
    armorPen: 0.88,
    headMult: 1.5,
    fireRate: 115, // swings per min
    heavyFireRate: 62,
    automatic: true,
    range: 2.65,
    magSize: 0,
    reserveAmmo: 0,
    reloadTime: 0,
    moveSpeed: 1.06,
    recoilPitch: 0.015,
    recoilYaw: 0.01,
    spreadBase: 0,
    spreadMove: 0
  },
  m9_bayonet: {
    id: 'm9_bayonet',
    name: 'M9 Bayonet',
    shortName: 'M9 BAYONET',
    category: 'knife',
    slot: WEAPON_SLOTS.KNIFE,
    team: 'BOTH',
    price: 0,
    killReward: 1500,
    damage: 50,
    heavyDamage: 98,
    backstabDamage: 185,
    armorPen: 0.9,
    headMult: 1.5,
    fireRate: 110,
    heavyFireRate: 60,
    automatic: true,
    range: 2.75,
    magSize: 0,
    reserveAmmo: 0,
    reloadTime: 0,
    moveSpeed: 1.06,
    recoilPitch: 0.015,
    recoilYaw: 0.01,
    spreadBase: 0,
    spreadMove: 0
  },
  butterfly: {
    id: 'butterfly',
    name: 'Butterfly',
    shortName: 'BUTTERFLY',
    category: 'knife',
    slot: WEAPON_SLOTS.KNIFE,
    team: 'BOTH',
    price: 0,
    killReward: 1500,
    damage: 46,
    heavyDamage: 92,
    backstabDamage: 180,
    armorPen: 0.88,
    headMult: 1.5,
    fireRate: 125,
    heavyFireRate: 65,
    automatic: true,
    range: 2.6,
    magSize: 0,
    reserveAmmo: 0,
    reloadTime: 0,
    moveSpeed: 1.07,
    recoilPitch: 0.012,
    recoilYaw: 0.01,
    spreadBase: 0,
    spreadMove: 0
  },

  // ==================== PISTOLS ====================
  g22: {
    id: 'g22',
    name: 'G22',
    shortName: 'G22',
    category: 'pistol',
    slot: WEAPON_SLOTS.SECONDARY,
    team: 'T',
    price: 200,
    killReward: 300,
    damage: 29,
    armorPen: 0.56,
    headMult: 3.6,
    fireRate: 400,
    automatic: false,
    range: 75,
    dropoff: 0.004,
    magSize: 20,
    reserveAmmo: 100,
    reloadTime: 2.0,
    moveSpeed: 1.0,
    recoilPitch: 0.022,
    recoilYaw: 0.012,
    spreadBase: 0.008,
    spreadMove: 0.024
  },
  usp: {
    id: 'usp',
    name: 'USP',
    shortName: 'USP-S',
    category: 'pistol',
    slot: WEAPON_SLOTS.SECONDARY,
    team: 'CT',
    price: 200,
    killReward: 300,
    damage: 34,
    armorPen: 0.58,
    headMult: 3.7,
    silenced: true,
    fireRate: 350,
    automatic: false,
    range: 85,
    dropoff: 0.0035,
    magSize: 12,
    reserveAmmo: 36,
    reloadTime: 2.1,
    moveSpeed: 1.0,
    recoilPitch: 0.02,
    recoilYaw: 0.01,
    spreadBase: 0.005,
    spreadMove: 0.022
  },
  p350: {
    id: 'p350',
    name: 'P350',
    shortName: 'P350',
    category: 'pistol',
    slot: WEAPON_SLOTS.SECONDARY,
    team: 'BOTH',
    price: 350,
    killReward: 300,
    damage: 38,
    armorPen: 0.72,
    headMult: 3.5,
    fireRate: 380,
    automatic: false,
    range: 80,
    dropoff: 0.004,
    magSize: 13,
    reserveAmmo: 52,
    reloadTime: 2.15,
    moveSpeed: 0.99,
    recoilPitch: 0.028,
    recoilYaw: 0.015,
    spreadBase: 0.007,
    spreadMove: 0.026
  },
  deagle: {
    id: 'deagle',
    name: 'Desert Eagle',
    shortName: 'DEAGLE',
    category: 'pistol',
    slot: WEAPON_SLOTS.SECONDARY,
    team: 'BOTH',
    price: 700,
    killReward: 300,
    damage: 58,
    armorPen: 0.92,
    headMult: 3.8, // Iconic 1-tap headshot!
    fireRate: 220,
    automatic: false,
    range: 95,
    dropoff: 0.003,
    magSize: 7,
    reserveAmmo: 35,
    reloadTime: 2.35,
    moveSpeed: 0.96,
    recoilPitch: 0.068,
    recoilYaw: 0.028,
    spreadBase: 0.0045,
    spreadMove: 0.048
  },

  // ==================== SMGs & SHOTGUNS ====================
  mp7: {
    id: 'mp7',
    name: 'MP7',
    shortName: 'MP7',
    category: 'smg',
    slot: WEAPON_SLOTS.PRIMARY,
    team: 'BOTH',
    price: 1500,
    killReward: 600,
    damage: 29,
    armorPen: 0.66,
    headMult: 3.2,
    fireRate: 750,
    automatic: true,
    range: 70,
    dropoff: 0.0055,
    magSize: 30,
    reserveAmmo: 90,
    reloadTime: 2.3,
    moveSpeed: 0.98,
    recoilPitch: 0.019,
    recoilYaw: 0.013,
    spreadBase: 0.01,
    spreadMove: 0.022
  },
  sm1014: {
    id: 'sm1014',
    name: 'SM1014',
    shortName: 'SM1014',
    category: 'heavy',
    slot: WEAPON_SLOTS.PRIMARY,
    team: 'BOTH',
    price: 1700,
    killReward: 900,
    damage: 19, // x8 pellets = up to 152 close range!
    pellets: 8,
    armorPen: 0.72,
    headMult: 2.4,
    fireRate: 195,
    automatic: true,
    range: 42,
    dropoff: 0.016,
    magSize: 7,
    reserveAmmo: 35,
    reloadTime: 2.6,
    moveSpeed: 0.94,
    recoilPitch: 0.055,
    recoilYaw: 0.025,
    spreadBase: 0.052,
    spreadMove: 0.025
  },
  p90: {
    id: 'p90',
    name: 'P90',
    shortName: 'P90',
    category: 'smg',
    slot: WEAPON_SLOTS.PRIMARY,
    team: 'BOTH',
    price: 2100,
    killReward: 300,
    damage: 26,
    armorPen: 0.72,
    headMult: 3.1,
    fireRate: 860,
    automatic: true,
    range: 72,
    dropoff: 0.005,
    magSize: 50,
    reserveAmmo: 100,
    reloadTime: 2.75,
    moveSpeed: 0.97,
    recoilPitch: 0.017,
    recoilYaw: 0.016,
    spreadBase: 0.012,
    spreadMove: 0.022
  },

  // ==================== RIFLES & SNIPERS ====================
  famas: {
    id: 'famas',
    name: 'FAMAS',
    shortName: 'FAMAS',
    category: 'rifle',
    slot: WEAPON_SLOTS.PRIMARY,
    team: 'CT',
    price: 2050,
    killReward: 300,
    damage: 31,
    armorPen: 0.74,
    headMult: 3.4,
    fireRate: 760,
    automatic: true,
    range: 105,
    dropoff: 0.0025,
    magSize: 25,
    reserveAmmo: 75,
    reloadTime: 2.45,
    moveSpeed: 0.94,
    recoilPitch: 0.023,
    recoilYaw: 0.014,
    spreadBase: 0.006,
    spreadMove: 0.042
  },
  akr: {
    id: 'akr',
    name: 'AKR',
    shortName: 'AKR',
    category: 'rifle',
    slot: WEAPON_SLOTS.PRIMARY,
    team: 'T',
    price: 2700,
    killReward: 300,
    damage: 37,
    armorPen: 0.82,
    headMult: 3.6, // 1-tap headshot even through helmet!
    fireRate: 600,
    automatic: true,
    range: 120,
    dropoff: 0.0018,
    magSize: 30,
    reserveAmmo: 90,
    reloadTime: 2.5,
    moveSpeed: 0.92,
    recoilPitch: 0.032,
    recoilYaw: 0.018,
    spreadBase: 0.0045,
    spreadMove: 0.052
  },
  m4a1: {
    id: 'm4a1',
    name: 'M4A1',
    shortName: 'M4A1-S',
    category: 'rifle',
    slot: WEAPON_SLOTS.PRIMARY,
    team: 'CT',
    price: 2900,
    killReward: 300,
    damage: 34,
    armorPen: 0.78,
    headMult: 3.4,
    silenced: true,
    fireRate: 650,
    automatic: true,
    range: 120,
    dropoff: 0.0018,
    magSize: 25,
    reserveAmmo: 75,
    reloadTime: 2.4,
    moveSpeed: 0.94,
    recoilPitch: 0.022,
    recoilYaw: 0.012,
    spreadBase: 0.0035,
    spreadMove: 0.042
  },
  akr12: {
    id: 'akr12',
    name: 'AKR12',
    shortName: 'AKR12',
    category: 'rifle',
    slot: WEAPON_SLOTS.PRIMARY,
    team: 'T',
    price: 3100,
    killReward: 300,
    damage: 35,
    armorPen: 0.84,
    headMult: 3.5,
    fireRate: 620,
    automatic: true,
    scopeLevels: [1.65],
    scopeOverlay: 'acog',
    range: 130,
    dropoff: 0.0015,
    magSize: 30,
    reserveAmmo: 90,
    reloadTime: 2.55,
    moveSpeed: 0.91,
    recoilPitch: 0.026,
    recoilYaw: 0.014,
    spreadBase: 0.0032,
    spreadMove: 0.048
  },
  awm: {
    id: 'awm',
    name: 'AWM',
    shortName: 'AWM',
    category: 'rifle',
    slot: WEAPON_SLOTS.PRIMARY,
    team: 'BOTH',
    price: 4750,
    killReward: 100,
    damage: 118,
    armorPen: 0.98,
    headMult: 4.0,
    boltAction: true,
    fireRate: 44, // ~1.36s between bolt-action shots
    automatic: false,
    scopeLevels: [2.6, 5.8],
    scopeOverlay: 'sniper',
    range: 200,
    dropoff: 0.0005,
    magSize: 5,
    reserveAmmo: 20,
    reloadTime: 3.2,
    moveSpeed: 0.84,
    recoilPitch: 0.095,
    recoilYaw: 0.02,
    spreadBase: 0.042, // inaccurate unscoped, razor-accurate scoped!
    spreadScoped: 0.0005,
    spreadMove: 0.085
  },

  // ==================== GRENADES ====================
  he_grenade: {
    id: 'he_grenade',
    name: 'Осколочная (HE)',
    shortName: 'HE',
    category: 'grenade',
    grenadeType: 'he',
    slot: WEAPON_SLOTS.GRENADE,
    team: 'BOTH',
    price: 300,
    killReward: 300,
    damage: 98,
    blastRadius: 6.8,
    fuseTime: 1.75,
    moveSpeed: 1.03
  },
  flashbang: {
    id: 'flashbang',
    name: 'Светошумовая (Flash)',
    shortName: 'FLASH',
    category: 'grenade',
    grenadeType: 'flash',
    slot: WEAPON_SLOTS.GRENADE,
    team: 'BOTH',
    price: 200,
    killReward: 300,
    blastRadius: 24.0,
    fuseTime: 1.45,
    moveSpeed: 1.04
  },
  smoke_grenade: {
    id: 'smoke_grenade',
    name: 'Дымовая (Smoke)',
    shortName: 'SMOKE',
    category: 'grenade',
    grenadeType: 'smoke',
    slot: WEAPON_SLOTS.GRENADE,
    team: 'BOTH',
    price: 300,
    killReward: 300,
    smokeRadius: 4.4,
    smokeDuration: 15.0,
    fuseTime: 1.6,
    moveSpeed: 1.03
  },

  // ==================== C4 BOMB ====================
  c4: {
    id: 'c4',
    name: 'Бомба C4',
    shortName: 'C4',
    category: 'c4',
    slot: WEAPON_SLOTS.C4,
    team: 'T',
    price: 0,
    plantTime: 3.2,
    defuseTime: 5.0,
    defuseTimeKit: 2.5,
    detonateTime: 40.0,
    moveSpeed: 1.02
  }
};

export const EQUIPMENT_SHOP = [
  {
    id: 'kevlar',
    name: 'Бронежилет',
    price: 650,
    team: 'BOTH',
    desc: 'Защита корпуса (100 брони)'
  },
  {
    id: 'kevlar_helmet',
    name: 'Броня + Шлем',
    price: 1000,
    team: 'BOTH',
    desc: 'Полная защита головы и корпуса'
  },
  {
    id: 'defuse_kit',
    name: 'Набор сапёра',
    price: 400,
    team: 'CT',
    desc: 'Обезвреживание C4 за 2.5с вместо 5с'
  }
];

export const BUY_CATEGORIES = [
  { id: 'pistols', title: 'Пистолеты', items: ['g22', 'usp', 'p350', 'deagle'] },
  { id: 'smg_heavy', title: 'ПП и Дробовики', items: ['mp7', 'sm1014', 'p90'] },
  { id: 'rifles', title: 'Винтовки', items: ['famas', 'akr', 'm4a1', 'akr12', 'awm'] },
  { id: 'gear', title: 'Снаряжение и Гранаты', items: ['kevlar', 'kevlar_helmet', 'defuse_kit', 'he_grenade', 'flashbang', 'smoke_grenade'] }
];

// Arms Race weapon progression ladder (2 kills per tier, final tier = 1 kill with Golden Karambit!)
export const ARMS_RACE_LADDER = [
  'akr',
  'm4a1',
  'akr12',
  'famas',
  'awm',
  'p90',
  'mp7',
  'sm1014',
  'deagle',
  'p350',
  'usp',
  'karambit'
];

/**
 * Compute ballistic damage for a hit on bodyPart ('head' | 'chest' | 'legs')
 */
export function computeBulletDamage(weapon, distance, bodyPart, hasArmor, hasHelmet) {
  let dmg = weapon.damage || 30;

  // Distance falloff
  if (weapon.dropoff && distance > 4) {
    dmg *= Math.max(0.42, 1 - weapon.dropoff * (distance - 4));
  }

  // Body part multiplier
  if (bodyPart === 'head') {
    dmg *= weapon.headMult || 3.4;
  } else if (bodyPart === 'legs') {
    dmg *= 0.75;
  }

  // Armor reduction
  let armorProtected = false;
  if (bodyPart === 'head' && hasHelmet) armorProtected = true;
  if (bodyPart === 'chest' && hasArmor) armorProtected = true;

  let armorDmg = 0;
  if (armorProtected) {
    const pen = weapon.armorPen ?? 0.7;
    const absorbed = dmg * (1 - pen);
    dmg = dmg * pen;
    armorDmg = Math.ceil(absorbed * 0.65);
  }

  return {
    healthDamage: Math.max(1, Math.round(dmg)),
    armorDamage: armorDmg
  };
}
