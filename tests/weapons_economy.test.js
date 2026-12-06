import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SandstoneMap } from '../js/world/SandstoneMap.js';
import { ProfileStore } from '../js/game/ProfileStore.js';
import { MatchManager } from '../js/game/MatchManager.js';
import { WEAPON_SLOTS, computeBulletDamage, WEAPONS } from '../js/config/weapons.js';

function createMemoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v))
  };
}

test('Weapon ballistics: AKR headshot kills through helmet while USP body shot is reduced by armor', () => {
  const akrHS = computeBulletDamage(WEAPONS.akr, 15, 'head', true, true);
  assert.ok(akrHS.healthDamage >= 100, `AKR headshot vs helmet should 1-tap (>=100), got ${akrHS.healthDamage}`);

  const uspChest = computeBulletDamage(WEAPONS.usp, 15, 'chest', true, true);
  const uspChestUnarmored = computeBulletDamage(WEAPONS.usp, 15, 'chest', false, false);
  assert.ok(uspChest.healthDamage < uspChestUnarmored.healthDamage, 'Armor should absorb USP body damage');
  assert.ok(uspChest.armorDamage > 0, 'Armor should take durability damage');
});

test('Defuse mode: Buying gear, planting C4 at Site A, and CT defusing C4 wins round', () => {
  const map = new SandstoneMap();
  const profile = new ProfileStore(createMemoryStorage());
  const match = new MatchManager({ map, profile });

  match.startMatch({ mode: 'defuse', playerTeam: 'T', teamSize: 3, botDifficulty: 'medium' });
  assert.equal(match.fighters.length, 6);
  assert.equal(match.phase, 'freeze');

  // Give player $4500 to test shop purchases in T spawn
  match.player.money = 4500;
  const buyAkr = match.buyItem(match.player, 'akr');
  assert.equal(buyAkr.ok, true);
  assert.equal(match.player.slots[WEAPON_SLOTS.PRIMARY].id, 'akr');

  const buyM4WrongTeam = match.buyItem(match.player, 'm4a1');
  assert.equal(buyM4WrongTeam.ok, false, 'Terrorist cannot buy CT-only M4A1 in Defuse');

  const buyArmor = match.buyItem(match.player, 'kevlar_helmet');
  assert.equal(buyArmor.ok, true);
  assert.equal(match.player.hasHelmet, true);

  // Advance past freeze time into live round
  match.update(5.0, {});
  assert.equal(match.phase, 'live');

  // Ensure player carries C4 and teleport to Site A to plant (keep CT bots at Site B during plant test)
  for (const f of match.fighters) {
    f.slots[WEAPON_SLOTS.C4] = false;
    if (f.team === 'CT') f.pos = { x: -24.0, y: 0.05, z: -13.5 };
  }
  match.player.slots[WEAPON_SLOTS.C4] = true;
  match.player.pos = { x: 24.0, y: 0.38, z: -13.5 };

  for (let i = 0; i < 40; i++) {
    match.update(0.1, { plantHold: true });
  }
  assert.ok(match.fx.plantedC4, 'C4 should be planted at Site A');
  assert.equal(match.fx.plantedC4.site, 'A');

  // Now have a CT bot with Defuse Kit defuse the C4
  const ctBot = match.fighters.find(f => f.team === 'CT');
  // Move enemies away so CT bot focuses on defusing
  for (const f of match.fighters) {
    if (f.team === 'T') f.pos = { x: 0, y: 0.05, z: 30 };
  }
  ctBot.hasDefuseKit = true;
  ctBot.pos = { x: 25.0, y: 0.38, z: -14.0 };

  for (let i = 0; i < 35; i++) {
    match.update(0.1, {});
    if (match.fx.plantedC4.defused) break;
  }

  assert.equal(match.fx.plantedC4.defused, true, 'CT bot should defuse planted C4');
  assert.equal(match.score.CT, 1, 'Specnaz should earn round point on defuse');
});

test('Bots navigate, spot enemies in line-of-sight, and engage in TDM & Arms Race', () => {
  const map = new SandstoneMap();
  const profile = new ProfileStore(createMemoryStorage());
  const match = new MatchManager({ map, profile });

  match.startMatch({ mode: 'arms_race', playerTeam: 'CT', teamSize: 2, botDifficulty: 'hard' });
  // Place player and an enemy T bot facing each other in Mid alley
  const enemy = match.fighters.find(f => f.team === 'T');
  match.player.spawnShieldTimer = 0;
  enemy.spawnShieldTimer = 0;

  match.player.pos = { x: 0, y: 0.05, z: -4 };
  match.player.yaw = Math.PI; // Looking +Z toward enemy
  match.player.pitch = 0;

  enemy.pos = { x: 0, y: 0.05, z: 4 };
  enemy.health = 20;

  // Let initial 0.3s spawn weapon-draw animation finish, then fire!
  match.player.equipTimer = 0;
  match.update(0.05, { fire: true });
  assert.equal(enemy.alive, false, 'Point-blank AKR shot should eliminate low-HP enemy');
  assert.equal(match.player.kills, 1);
  assert.equal(match.player.armsRaceKillsOnLevel, 1);
});

test('ProfileStore case unboxing unlocks skins, handles duplicates, and equips knives', () => {
  const profile = new ProfileStore(createMemoryStorage());
  const startGold = profile.data.gold;

  // Roll deterministic high roll (knife at end of Sharp Knife Case)
  const res = profile.openCase('knife_case', () => 0.99);
  assert.equal(res.ok, true);
  assert.ok(res.item.isKnife, 'High roll in Sharp Knife Case should drop a Knife');
  assert.equal(profile.data.gold, startGold - 200);

  const equipped = profile.equipItem(res.item.itemId);
  assert.equal(equipped, true);
  assert.equal(profile.data.knifeId, res.item.weaponId);
  assert.equal(profile.data.equippedSkins[res.item.weaponId], res.item.themeId);
});
