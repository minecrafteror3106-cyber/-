import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SandstoneMap } from '../js/world/SandstoneMap.js';
import { moveCharacter, raycastWorld } from '../js/engine/math3d.js';

test('SandstoneMap navigation graph is fully connected and paths reach A, B, Mid, and Spawns', () => {
  const map = new SandstoneMap();
  assert.ok(map.waypoints.length >= 25, 'Expected rich tactical waypoint graph');

  // BFS from waypoint 0 to verify every single tactical waypoint is reachable!
  const visited = new Set([0]);
  const queue = [map.waypoints[0]];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const edge of cur.neighbors) {
      if (!visited.has(edge.node.index)) {
        visited.add(edge.node.index);
        queue.push(edge.node);
      }
    }
  }

  const unreachable = map.waypoints
    .filter(w => !visited.has(w.index))
    .map(w => w.id);

  assert.deepEqual(unreachable, [], `Unreachable waypoints: ${unreachable.join(', ')}`);

  // Test A* path from T Spawn to Site A and Site B
  const tSpawn = map.spawns.T[2];
  const pathA = map.findPath(tSpawn, map.bombSites.A.center);
  const pathB = map.findPath(tSpawn, map.bombSites.B.center);
  assert.ok(pathA.length >= 3, 'Path to A should traverse Long A or Mid/Short');
  assert.ok(pathB.length >= 3, 'Path to B should traverse B Tunnels or Mid');
});

test('SandstoneMap spawns do not overlap solid walls and character steps onto Site A platform', () => {
  const map = new SandstoneMap();
  for (const team of ['T', 'CT', 'FFA']) {
    for (const sp of map.spawns[team]) {
      const pos = { x: sp.x, y: sp.y, z: sp.z };
      const vel = { x: 0, y: -2, z: 0 };
      const res = moveCharacter(pos, vel, 0.1, 0.36, 1.72, map.colliders);
      assert.ok(res.onGround, `Spawn (${sp.x}, ${sp.z}) for ${team} should rest on ground`);
    }
  }

  // Test stepping up onto Site A platform (height 0.36m)
  const pos = { x: 25.0, y: 0.0, z: -8.2 };
  for (let i = 0; i < 30; i++) {
    const vel = { x: 0, y: -9.8, z: -5.0 };
    moveCharacter(pos, vel, 0.05, 0.36, 1.72, map.colliders);
  }
  assert.ok(pos.y >= 0.35, `Expected player to step up onto Site A platform, got y=${pos.y}`);
  assert.equal(map.getBombSiteAt(pos), 'A');

  // Raycast check
  const hit = raycastWorld({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 0, z: -1 }, map.colliders, 100);
  assert.ok(hit && hit.t > 15, 'Mid alley should have long sniper sightline');
});
