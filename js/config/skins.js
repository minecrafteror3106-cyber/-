// Standoff 2 inspired Skins, Rarities, and Cases Configuration

export const RARITIES = {
  common: { id: 'common', name: 'Common', color: '#8b9bb4', weight: 40 },
  uncommon: { id: 'uncommon', name: 'Uncommon', color: '#4da6ff', weight: 28 },
  rare: { id: 'rare', name: 'Rare', color: '#2b65ff', weight: 18 },
  epic: { id: 'epic', name: 'Epic', color: '#9b4dff', weight: 10 },
  legendary: { id: 'legendary', name: 'Legendary', color: '#ff3b9a', weight: 6 },
  arcane: { id: 'arcane', name: 'Arcane', color: '#ff3838', weight: 2.5 },
  nameless: { id: 'nameless', name: 'Gold / Nameless', color: '#ffd23f', weight: 1.0 }
};

export const SKIN_THEMES = {
  default: {
    id: 'default',
    name: 'Standard',
    rarity: 'common',
    pattern: 'tactical',
    baseColor: '#2a2e35',
    accentColor: '#4c535f',
    trimColor: '#191c20',
    metallic: 0.35,
    emissive: 0.0
  },
  carbon: {
    id: 'carbon',
    name: 'Carbon',
    rarity: 'rare',
    pattern: 'carbon',
    baseColor: '#1d2026',
    accentColor: '#e63946',
    trimColor: '#353b45',
    metallic: 0.55,
    emissive: 0.06
  },
  tiger: {
    id: 'tiger',
    name: 'Tiger',
    rarity: 'epic',
    pattern: 'stripes',
    baseColor: '#f77f00',
    accentColor: '#141414',
    trimColor: '#fcbf49',
    metallic: 0.45,
    emissive: 0.05
  },
  necromancer: {
    id: 'necromancer',
    name: 'Necromancer',
    rarity: 'legendary',
    pattern: 'runes',
    baseColor: '#1b102c',
    accentColor: '#c77dff',
    trimColor: '#ff2a6d',
    metallic: 0.6,
    emissive: 0.22
  },
  genesis: {
    id: 'genesis',
    name: 'Genesis',
    rarity: 'legendary',
    pattern: 'cyber',
    baseColor: '#edf2f4',
    accentColor: '#7209b7',
    trimColor: '#4cc9f0',
    metallic: 0.65,
    emissive: 0.18
  },
  dragon_glass: {
    id: 'dragon_glass',
    name: 'Dragon Glass',
    rarity: 'arcane',
    pattern: 'shards',
    baseColor: '#0b132b',
    accentColor: '#00f5d4',
    trimColor: '#00bbf9',
    metallic: 0.82,
    emissive: 0.3
  },
  treasure_hunter: {
    id: 'treasure_hunter',
    name: 'Treasure Hunter',
    rarity: 'nameless',
    pattern: 'filigree',
    baseColor: '#134e4a',
    accentColor: '#ffd166',
    trimColor: '#ef476f',
    metallic: 0.9,
    emissive: 0.15
  },
  gold: {
    id: 'gold',
    name: 'Gold',
    rarity: 'nameless',
    pattern: 'gold',
    baseColor: '#f5b700',
    accentColor: '#fff3b0',
    trimColor: '#221c10',
    metallic: 0.96,
    emissive: 0.14
  },
  crimson_web: {
    id: 'crimson_web',
    name: 'Universe / Crimson',
    rarity: 'arcane',
    pattern: 'web',
    baseColor: '#8d0801',
    accentColor: '#111111',
    trimColor: '#ff4d6d',
    metallic: 0.68,
    emissive: 0.12
  },
  sand_storm: {
    id: 'sand_storm',
    name: 'Sandstone Camo',
    rarity: 'uncommon',
    pattern: 'camo',
    baseColor: '#c9a66b',
    accentColor: '#7f5539',
    trimColor: '#432818',
    metallic: 0.25,
    emissive: 0.0
  }
};

// Catalog of collectible skin items ("weaponId:themeId")
export const SKIN_CATALOG = [
  // Starter & Uncommon / Rare
  { itemId: 'g22:carbon', weaponId: 'g22', themeId: 'carbon', rarity: 'rare' },
  { itemId: 'g22:sand_storm', weaponId: 'g22', themeId: 'sand_storm', rarity: 'uncommon' },
  { itemId: 'usp:genesis', weaponId: 'usp', themeId: 'genesis', rarity: 'legendary' },
  { itemId: 'usp:carbon', weaponId: 'usp', themeId: 'carbon', rarity: 'rare' },
  { itemId: 'p350:sand_storm', weaponId: 'p350', themeId: 'sand_storm', rarity: 'uncommon' },
  { itemId: 'p350:tiger', weaponId: 'p350', themeId: 'tiger', rarity: 'epic' },
  { itemId: 'deagle:dragon_glass', weaponId: 'deagle', themeId: 'dragon_glass', rarity: 'arcane' },
  { itemId: 'deagle:gold', weaponId: 'deagle', themeId: 'gold', rarity: 'nameless' },
  { itemId: 'deagle:crimson_web', weaponId: 'deagle', themeId: 'crimson_web', rarity: 'epic' },

  // SMGs & Heavy
  { itemId: 'mp7:tiger', weaponId: 'mp7', themeId: 'tiger', rarity: 'epic' },
  { itemId: 'mp7:carbon', weaponId: 'mp7', themeId: 'carbon', rarity: 'rare' },
  { itemId: 'sm1014:necromancer', weaponId: 'sm1014', themeId: 'necromancer', rarity: 'epic' },
  { itemId: 'p90:genesis', weaponId: 'p90', themeId: 'genesis', rarity: 'legendary' },

  // Rifles & Snipers
  { itemId: 'famas:sand_storm', weaponId: 'famas', themeId: 'sand_storm', rarity: 'uncommon' },
  { itemId: 'famas:crimson_web', weaponId: 'famas', themeId: 'crimson_web', rarity: 'epic' },
  { itemId: 'akr:treasure_hunter', weaponId: 'akr', themeId: 'treasure_hunter', rarity: 'nameless' },
  { itemId: 'akr:necromancer', weaponId: 'akr', themeId: 'necromancer', rarity: 'legendary' },
  { itemId: 'akr:tiger', weaponId: 'akr', themeId: 'tiger', rarity: 'epic' },
  { itemId: 'akr:carbon', weaponId: 'akr', themeId: 'carbon', rarity: 'rare' },
  { itemId: 'm4a1:dragon_glass', weaponId: 'm4a1', themeId: 'dragon_glass', rarity: 'arcane' },
  { itemId: 'm4a1:genesis', weaponId: 'm4a1', themeId: 'genesis', rarity: 'legendary' },
  { itemId: 'akr12:carbon', weaponId: 'akr12', themeId: 'carbon', rarity: 'rare' },
  { itemId: 'akr12:genesis', weaponId: 'akr12', themeId: 'genesis', rarity: 'legendary' },
  { itemId: 'awm:treasure_hunter', weaponId: 'awm', themeId: 'treasure_hunter', rarity: 'nameless' },
  { itemId: 'awm:dragon_glass', weaponId: 'awm', themeId: 'dragon_glass', rarity: 'arcane' },
  { itemId: 'awm:genesis', weaponId: 'awm', themeId: 'genesis', rarity: 'legendary' },

  // Knives
  { itemId: 'karambit:gold', weaponId: 'karambit', themeId: 'gold', rarity: 'nameless', isKnife: true },
  { itemId: 'karambit:dragon_glass', weaponId: 'karambit', themeId: 'dragon_glass', rarity: 'arcane', isKnife: true },
  { itemId: 'karambit:crimson_web', weaponId: 'karambit', themeId: 'crimson_web', rarity: 'arcane', isKnife: true },
  { itemId: 'm9_bayonet:dragon_glass', weaponId: 'm9_bayonet', themeId: 'dragon_glass', rarity: 'arcane', isKnife: true },
  { itemId: 'm9_bayonet:tiger', weaponId: 'm9_bayonet', themeId: 'tiger', rarity: 'arcane', isKnife: true },
  { itemId: 'butterfly:gold', weaponId: 'butterfly', themeId: 'gold', rarity: 'nameless', isKnife: true },
  { itemId: 'butterfly:necromancer', weaponId: 'butterfly', themeId: 'necromancer', rarity: 'arcane', isKnife: true }
];

export const CASES = [
  {
    id: 'fable_case',
    name: 'Fable Case',
    subtitle: 'Коллекция Fable — Бабочки, Dragon Glass и Necromancer',
    currency: 'silver',
    price: 100,
    accent: '#9b4dff',
    items: [
      'g22:sand_storm',
      'p350:sand_storm',
      'mp7:carbon',
      'akr:carbon',
      'mp7:tiger',
      'sm1014:necromancer',
      'usp:genesis',
      'akr:necromancer',
      'm4a1:dragon_glass',
      'butterfly:necromancer',
      'butterfly:gold'
    ]
  },
  {
    id: 'empire_case',
    name: 'Empire Box',
    subtitle: 'Легендарные винтовки AKR и AWM + Керамбиты',
    currency: 'gold',
    price: 80,
    accent: '#ffd23f',
    items: [
      'g22:carbon',
      'usp:carbon',
      'famas:sand_storm',
      'akr12:carbon',
      'p350:tiger',
      'deagle:crimson_web',
      'p90:genesis',
      'm4a1:genesis',
      'awm:dragon_glass',
      'akr:treasure_hunter',
      'karambit:dragon_glass',
      'karambit:gold'
    ]
  },
  {
    id: 'knife_case',
    name: 'Sharp Knife Case',
    subtitle: 'Эксклюзивный кейс ножей и элитных скинов Arcane!',
    currency: 'gold',
    price: 200,
    accent: '#ff3838',
    items: [
      'deagle:dragon_glass',
      'deagle:gold',
      'awm:treasure_hunter',
      'akr:treasure_hunter',
      'm9_bayonet:tiger',
      'm9_bayonet:dragon_glass',
      'butterfly:necromancer',
      'butterfly:gold',
      'karambit:crimson_web',
      'karambit:dragon_glass',
      'karambit:gold'
    ]
  }
];

export function getSkinCatalogItem(itemId) {
  return SKIN_CATALOG.find(i => i.itemId === itemId) || null;
}

export function getThemeForSkin(themeId) {
  return SKIN_THEMES[themeId] || SKIN_THEMES.default;
}

export function rollCaseItem(caseDef, rng = Math.random) {
  const pool = caseDef.items
    .map(id => getSkinCatalogItem(id))
    .filter(Boolean);

  let totalWeight = 0;
  const weights = pool.map(item => {
    const r = RARITIES[item.rarity] || RARITIES.common;
    // Give slightly higher fun drop odds inknife/empire cases so players enjoy unboxing!
    const w = caseDef.id === 'knife_case' ? Math.max(4, r.weight) : r.weight;
    totalWeight += w;
    return w;
  });

  let roll = rng() * totalWeight;
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}
