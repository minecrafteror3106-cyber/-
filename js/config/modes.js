// Game Modes, Bot Difficulties, and Player Ranks

export const GAME_MODES = {
  defuse: {
    id: 'defuse',
    name: 'Закладка бомбы',
    badge: '5 НА 5 • C4',
    description: 'Террористы закладывают C4 на точках A или B. Спецназ защищает точки и обезвреживает бомбу. Экономика по раундам.',
    roundsToWin: 7,
    maxRounds: 13,
    freezeTime: 4.5,
    buyTime: 25.0,
    roundTime: 105.0,
    postRoundTime: 4.2,
    startMoney: 800,
    maxMoney: 16000,
    winBonus: 3250,
    lossBonusBase: 1900,
    lossBonusStep: 500,
    plantBonus: 300,
    respawn: false
  },
  tdm: {
    id: 'tdm',
    name: 'Командный бой',
    badge: 'TDM • БЕСКОНЕЧНЫЙ БОЙ',
    description: 'Мгновенное возрождение, бесплатный выбор любого оружия и динамичная перестрелка до 40 фрагов или конца таймера.',
    scoreLimit: 40,
    matchTime: 300.0,
    respawnDelay: 2.5,
    spawnShield: 2.0,
    startMoney: 16000,
    freeShop: true,
    respawn: true
  },
  arms_race: {
    id: 'arms_race',
    name: 'Гонка вооружений',
    badge: 'УРОВНИ ОРУЖИЯ • ЗОЛОТОЙ НОЖ',
    description: 'Каждые 2 убийства улучшают ваше оружие! Дойдите до финального 12-го уровня и совершите победный удар Золотым Керамбитом.',
    killsPerLevel: 2,
    matchTime: 360.0,
    respawnDelay: 2.2,
    spawnShield: 1.8,
    freeShop: false,
    respawn: true
  }
};

export const BOT_DIFFICULTIES = {
  easy: {
    id: 'easy',
    name: 'Новичок',
    reactionTime: 0.58,
    aimJitter: 0.085,
    turnSpeed: 3.4,
    burstLength: [2, 4],
    burstPause: 0.48,
    headshotChance: 0.08,
    strafeChance: 0.25
  },
  medium: {
    id: 'medium',
    name: 'Опытный',
    reactionTime: 0.34,
    aimJitter: 0.048,
    turnSpeed: 5.5,
    burstLength: [3, 6],
    burstPause: 0.28,
    headshotChance: 0.18,
    strafeChance: 0.5
  },
  hard: {
    id: 'hard',
    name: 'Ветеран',
    reactionTime: 0.2,
    aimJitter: 0.025,
    turnSpeed: 8.2,
    burstLength: [4, 8],
    burstPause: 0.16,
    headshotChance: 0.3,
    strafeChance: 0.72
  },
  legend: {
    id: 'legend',
    name: 'Киберспорт (The Legend)',
    reactionTime: 0.12,
    aimJitter: 0.013,
    turnSpeed: 12.0,
    burstLength: [4, 9],
    burstPause: 0.1,
    headshotChance: 0.45,
    strafeChance: 0.88
  }
};

export const RANKS = [
  { minXp: 0, name: 'Bronze I', color: '#cd7f32', icon: '🥉' },
  { minXp: 300, name: 'Silver', color: '#c0c8d6', icon: '🥈' },
  { minXp: 800, name: 'Gold Nova', color: '#ffd23f', icon: '🥇' },
  { minXp: 1600, name: 'Phoenix', color: '#ff7b00', icon: '🦅' },
  { minXp: 2800, name: 'Ranger', color: '#00d4ff', icon: '💠' },
  { minXp: 4500, name: 'Champion', color: '#b5179e', icon: '👑' },
  { minXp: 7000, name: 'The Legend', color: '#ff2a55', icon: '🔥' }
];

export const BOT_NAMES_CT = [
  'Ghost_RU', 'AlphaSpec', 'Viper_CT', 'FrostByte', 'Sokol_07',
  'TitanShield', 'Cobalt', 'PhantomX', 'Striker', 'Delta_One'
];

export const BOT_NAMES_T = [
  'SandViper', 'Kobra_X', 'MirageKing', 'Raptor_T', 'Diablo99',
  'Nomad_KZ', 'Blaze', 'Scorpion', 'Vandal', 'Anubis'
];

export function getRankForXp(xp) {
  let current = RANKS[0];
  let next = RANKS[1] || null;
  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].minXp) {
      current = RANKS[i];
      next = RANKS[i + 1] || null;
    }
  }
  const progress = next
    ? Math.min(1, (xp - current.minXp) / (next.minXp - current.minXp))
    : 1;
  return { current, next, progress };
}
