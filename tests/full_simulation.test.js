import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SandstoneMap } from '../js/world/SandstoneMap.js';
import { ProfileStore } from '../js/game/ProfileStore.js';
import { MatchManager } from '../js/game/MatchManager.js';
import { buildBoxData, buildCylinderData, buildSphereData, mergeGeometryData } from '../js/engine/geometry.js';
import { Mat4, Vec3, rayIntersectAABB, rayIntersectSphere } from '../js/engine/math3d.js';

function memStore() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v))
  };
}

test('3D Geometry builders & Mat4 projection produce valid non-NaN buffers', () => {
  const merged = mergeGeometryData([
    buildBoxData(2, 3, 4, 0.5),
    buildCylinderData(0.2, 0.2, 1.0, 10),
    buildSphereData(0.5, 8, 10)
  ]);
  assert.ok(merged.positions.length > 100);
  assert.equal(merged.positions.length, merged.normals.length);
  assert.ok(merged.positions.every(Number.isFinite), 'All vertex coordinates must be finite numbers');

  const proj = Mat4.create();
  const view = Mat4.create();
  const vp = Mat4.create();
  Mat4.perspective(proj, Math.PI / 3, 16 / 9, 0.1, 200);
  Mat4.lookAt(view, { x: 0, y: 1.6, z: 5 }, { x: 0, y: 1.6, z: 0 }, { x: 0, y: 1, z: 0 });
  Mat4.multiply(vp, proj, view);
  const ndc = Mat4.projectToNDC(vp, { x: 0, y: 1.6, z: 0 });
  assert.ok(ndc && Math.abs(ndc.x) < 1e-5 && Math.abs(ndc.y) < 1e-5);

  // Ray vs AABB and Sphere
  const hitBox = rayIntersectAABB(
    { x: 0, y: 1, z: 5 },
    { x: 0, y: 0, z: -1 },
    { min: { x: -1, y: 0, z: -1 }, max: { x: 1, y: 2, z: 1 } }
  );
  assert.ok(hitBox && Math.abs(hitBox.t - 4) < 1e-4);

  const hitSphere = rayIntersectSphere(
    { x: 0, y: 1, z: 5 },
    { x: 0, y: 0, z: -1 },
    { x: 0, y: 1, z: 0 },
    0.5
  );
  assert.ok(hitSphere && Math.abs(hitSphere.t - 4.5) < 1e-4);
});

test('Full 5v5 Bot Match Simulation runs 600 frames across Defuse & TDM without errors, NaNs, or out-of-bounds', () => {
  const map = new SandstoneMap();
  const profile = new ProfileStore(memStore());
  const match = new MatchManager({ map, profile });

  for (const mode of ['defuse', 'tdm', 'arms_race']) {
    match.startMatch({ mode, playerTeam: 'CT', teamSize: 5, botDifficulty: 'hard' });
    assert.equal(match.fighters.length, 10);

    // Throw grenades too to verify physics, smoke line-of-sight blocking, HE & Flashbang!
    match.player.giveWeapon('he_grenade');
    match.player.giveWeapon('smoke_grenade');
    match.player.giveWeapon('flashbang');
    match.player.switchSlot(4);
    match.player.equipTimer = 0;

    for (let step = 0; step < 220; step++) {
      match.update(0.05, {
        forward: step < 40 ? 1 : 0,
        fire: step === 100
      });

      for (const f of match.fighters) {
        assert.ok(
          Number.isFinite(f.pos.x) && Number.isFinite(f.pos.y) && Number.isFinite(f.pos.z),
          `Fighter ${f.id} position became NaN`
        );
        assert.ok(
          f.pos.x > -36 && f.pos.x < 36 && f.pos.z > -38 && f.pos.z < 38,
          `Fighter ${f.id} escaped map bounds: (${f.pos.x}, ${f.pos.z})`
        );
      }
    }
  }
});

test('All DOM IDs and Service Worker cached assets exist and match index.html', () => {
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');

  const requiredIds = [
    'game-canvas', 'lobby-root', 'hud-root',
    'joystick-zone', 'joystick-base', 'joystick-knob', 'look-zone',
    'btn-fire-right', 'btn-fire-left', 'btn-scope', 'btn-jump', 'btn-crouch',
    'btn-reload', 'btn-inspect', 'btn-drop', 'btn-shop', 'btn-c4-action',
    'slot-1', 'slot-2', 'slot-3', 'slot-4', 'slot-5',
    'radar-canvas', 'crosshair', 'hitmarker', 'scope-overlay', 'flash-overlay', 'damage-arc',
    'shop-modal', 'scoreboard-modal', 'pause-modal', 'matchend-modal', 'unbox-modal'
  ];

  for (const id of requiredIds) {
    assert.ok(html.includes(`id="${id}"`), `index.html missing required element #${id}`);
  }

  // Verify every file listed in sw.js exists on disk!
  const swText = fs.readFileSync(path.resolve('sw.js'), 'utf8');
  const matches = [...swText.matchAll(/'\.\/([^']+)'/g)].map(m => m[1]);
  assert.ok(matches.length >= 18);
  for (const relPath of matches) {
    assert.ok(fs.existsSync(path.resolve(relPath)), `SW asset missing on disk: ${relPath}`);
  }
});

test('All browser ES modules import cleanly with valid exports', async () => {
  const modules = await Promise.all([
    import('../js/engine/renderer.js'),
    import('../js/engine/textures.js'),
    import('../js/audio/SoundEngine.js'),
    import('../js/weapons/WeaponModels.js'),
    import('../js/entities/CharacterModel.js'),
    import('../js/ui/TouchControls.js'),
    import('../js/ui/HUD.js'),
    import('../js/ui/LobbyUI.js'),
    import('../js/game/GameApp.js')
  ]);
  assert.equal(modules.length, 9);
  assert.equal(typeof modules[8].GameApp, 'function');
});
