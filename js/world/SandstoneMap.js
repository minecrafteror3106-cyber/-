// "Sandstone" Tactical 3D Map (Standoff 2 inspired) + Colliders + Minimap + A* Bot NavGraph
import { Vec3, hasLineOfSight } from '../engine/math3d.js';
import { buildBoxData, buildQuadData, makeTransformedPart, mergeGeometryData } from '../engine/geometry.js';

export class SandstoneMap {
  constructor() {
    this.name = 'Sandstone';
    this.bounds = { minX: -34, maxX: 34, minZ: -36, maxZ: 36 };
    this.colliders = [];
    this.blocks = []; // Visual + physical block descriptors
    this.decorQuads = []; // Signs, bomb zone markings

    this.bombSites = {
      A: {
        id: 'A',
        center: { x: 25.0, y: 0.36, z: -14.5 },
        min: { x: 21.0, y: 0.0, z: -18.5 },
        max: { x: 29.0, y: 2.6, z: -10.5 }
      },
      B: {
        id: 'B',
        center: { x: -23.5, y: 0.0, z: -13.5 },
        min: { x: -27.5, y: 0.0, z: -17.5 },
        max: { x: -19.5, y: 2.5, z: -9.5 }
      }
    };

    this.spawns = {
      T: [
        { x: -5.5, y: 0.05, z: 30.5, yaw: 0 },
        { x: -2.8, y: 0.05, z: 31.5, yaw: 0 },
        { x: 0.0, y: 0.05, z: 30.0, yaw: 0 },
        { x: 2.8, y: 0.05, z: 31.5, yaw: 0 },
        { x: 5.5, y: 0.05, z: 30.5, yaw: 0 },
        // Extra TDM spawns
        { x: -19.0, y: 0.05, z: 24.5, yaw: 0 },
        { x: 19.0, y: 0.05, z: 25.5, yaw: 0 }
      ],
      CT: [
        { x: -5.5, y: 0.05, z: -30.5, yaw: Math.PI },
        { x: -2.8, y: 0.05, z: -31.5, yaw: Math.PI },
        { x: 0.0, y: 0.05, z: -30.0, yaw: Math.PI },
        { x: 2.8, y: 0.05, z: -31.5, yaw: Math.PI },
        { x: 5.5, y: 0.05, z: -30.5, yaw: Math.PI },
        // Extra TDM spawns
        { x: -19.0, y: 0.05, z: -26.5, yaw: Math.PI },
        { x: 19.0, y: 0.05, z: -26.5, yaw: Math.PI }
      ],
      FFA: [
        { x: 0, y: 0.05, z: 30, yaw: 0 },
        { x: 0, y: 0.05, z: -30, yaw: Math.PI },
        { x: 24, y: 0.4, z: -14, yaw: Math.PI * 0.5 },
        { x: -23, y: 0.05, z: -13, yaw: -Math.PI * 0.5 },
        { x: 24, y: 0.05, z: 18, yaw: 0 },
        { x: -24, y: 0.05, z: 18, yaw: 0 },
        { x: 0, y: 0.05, z: 2, yaw: 0 },
        { x: 12, y: 0.05, z: -2, yaw: Math.PI * 0.5 },
        { x: -12, y: 0.05, z: -1, yaw: -Math.PI * 0.5 },
        { x: 18, y: 0.05, z: -27, yaw: Math.PI }
      ]
    };

    this.waypoints = [];
    this.buildArchitecture();
    this.buildNavGraph();
  }

  /**
   * Add an axis-aligned block centered at (cx, yBottom + h/2, cz)
   */
  addBlock(cx, yBottom, cz, w, h, d, matKey, opts = {}) {
    const min = { x: cx - w * 0.5, y: yBottom, z: cz - d * 0.5 };
    const max = { x: cx + w * 0.5, y: yBottom + h, z: cz + d * 0.5 };

    const block = {
      cx,
      cy: yBottom + h * 0.5,
      cz,
      w,
      h,
      d,
      matKey,
      uvScale: opts.uvScale ?? 0.35,
      color: opts.color || [1, 1, 1],
      radarRole: opts.radarRole || (h >= 2.0 ? 'wall' : h >= 0.7 ? 'cover' : 'floor')
    };
    this.blocks.push(block);

    if (!opts.noCollide) {
      this.colliders.push({
        min,
        max,
        matKey,
        tag: opts.tag || 'solid'
      });
    }
  }

  buildArchitecture() {
    // 1. Main Ground Floor (solid underneath y = -1..0)
    this.addBlock(0, -1.0, 0, 72, 1.0, 76, 'sandstone_floor', {
      uvScale: 0.25,
      radarRole: 'none'
    });

    // Mid alley cobble strip visual overlay (thin raised 1cm visual)
    this.addBlock(0, -0.005, 0, 11.0, 0.015, 48.0, 'alley_stone', {
      uvScale: 0.35,
      noCollide: true,
      radarRole: 'none'
    });

    // 2. Outer Perimeter Sandstone Fortress Walls
    this.addBlock(0, 0, -36.0, 70, 6.2, 2.0, 'sandstone_brick', { uvScale: 0.28 });
    this.addBlock(0, 0, 36.0, 70, 6.2, 2.0, 'sandstone_brick', { uvScale: 0.28 });
    this.addBlock(-34.0, 0, 0, 2.0, 6.2, 74, 'sandstone_brick', { uvScale: 0.28 });
    this.addBlock(34.0, 0, 0, 2.0, 6.2, 74, 'sandstone_brick', { uvScale: 0.28 });

    // 3. Corner Spawn Side Boundaries (shaping T & CT courtyards cleanly)
    // South-West & South-East outer fill
    this.addBlock(-21.5, 0, 32.5, 23.0, 5.4, 5.0, 'sandstone_plaster', { uvScale: 0.25 });
    this.addBlock(21.5, 0, 32.5, 23.0, 5.4, 5.0, 'sandstone_plaster', { uvScale: 0.25 });

    // North-West & North-East outer fill
    this.addBlock(-21.5, 0, -33.0, 23.0, 5.4, 4.0, 'sandstone_plaster', { uvScale: 0.25 });
    this.addBlock(21.5, 0, -33.0, 23.0, 5.4, 4.0, 'sandstone_plaster', { uvScale: 0.25 });

    // 4. Main Sandstone Building Blocks separating Mid, West (B), and East (A)
    // West South Building (separates Mid from B Tunnels; gap north of z=3.5 is Mid-to-B connector!)
    this.addBlock(-11.0, 0, 11.5, 11.0, 5.0, 16.0, 'sandstone_plaster', { uvScale: 0.25 });
    // Decorative brick roof trim
    this.addBlock(-11.0, 5.0, 11.5, 11.4, 0.45, 16.4, 'sandstone_brick', { uvScale: 0.3, radarRole: 'none' });

    // West North Building (separates Mid from B Site; gap south of z=-5.5 is Mid-to-B connector!)
    this.addBlock(-11.0, 0, -14.0, 11.0, 5.0, 17.0, 'sandstone_plaster', { uvScale: 0.25 });
    this.addBlock(-11.0, 5.0, -14.0, 11.4, 0.45, 17.4, 'sandstone_brick', { uvScale: 0.3, radarRole: 'none' });

    // Overhead Archway across Mid-to-B Connector
    this.addBlock(-11.0, 3.4, -1.0, 11.0, 1.8, 9.0, 'sandstone_brick', { uvScale: 0.3, radarRole: 'none' });

    // East South Building (separates Mid from Long A; gap north of z=2.5 is Short A connector!)
    this.addBlock(11.5, 0, 12.0, 12.0, 5.0, 19.0, 'sandstone_plaster', { uvScale: 0.25 });
    this.addBlock(11.5, 5.0, 12.0, 12.4, 0.45, 19.4, 'sandstone_brick', { uvScale: 0.3, radarRole: 'none' });

    // East North Building (separates Mid from CT/A; gap south of z=-6.5 is Short A connector!)
    this.addBlock(11.5, 0, -14.5, 12.0, 5.0, 16.0, 'sandstone_plaster', { uvScale: 0.25 });
    this.addBlock(11.5, 5.0, -14.5, 12.4, 0.45, 16.4, 'sandstone_brick', { uvScale: 0.3, radarRole: 'none' });

    // Overhead Archway across Short A Connector
    this.addBlock(11.5, 3.4, -2.0, 12.0, 1.8, 9.0, 'sandstone_brick', { uvScale: 0.3, radarRole: 'none' });

    // Overhead Archways at T-Mid & CT-Mid entrances
    this.addBlock(0, 3.5, 20.5, 11.0, 1.8, 2.2, 'sandstone_brick', { uvScale: 0.3, radarRole: 'none' });
    this.addBlock(-4.2, 0, 20.5, 2.6, 3.5, 2.2, 'sandstone_brick', { uvScale: 0.3 });
    this.addBlock(4.2, 0, 20.5, 2.6, 3.5, 2.2, 'sandstone_brick', { uvScale: 0.3 });

    this.addBlock(0, 3.5, -21.5, 11.0, 1.8, 2.2, 'sandstone_brick', { uvScale: 0.3, radarRole: 'none' });
    this.addBlock(-4.2, 0, -21.5, 2.6, 3.5, 2.2, 'sandstone_brick', { uvScale: 0.3 });
    this.addBlock(4.2, 0, -21.5, 2.6, 3.5, 2.2, 'sandstone_brick', { uvScale: 0.3 });

    // ==================== BOMB SITE A (EAST PLAZA) ====================
    // Raised sandstone site platform (height 0.36 -> automatic step-up or walk up stairs!)
    this.addBlock(25.0, 0, -14.5, 9.6, 0.36, 9.6, 'concrete', { uvScale: 0.4, radarRole: 'site_pad' });
    // Wide approach steps south & west
    this.addBlock(25.0, 0, -9.2, 5.0, 0.18, 1.2, 'concrete', { uvScale: 0.4, radarRole: 'none' });
    this.addBlock(19.6, 0, -14.5, 1.2, 0.18, 5.0, 'concrete', { uvScale: 0.4, radarRole: 'none' });

    // Site A Default Tactical Crates
    this.addBlock(25.2, 0.36, -15.8, 1.7, 1.55, 1.7, 'wood_crate', { uvScale: 1 });
    this.addBlock(26.9, 0.36, -15.8, 1.5, 1.35, 1.5, 'wood_crate', { uvScale: 1 });
    this.addBlock(25.2, 1.91, -15.8, 1.3, 1.2, 1.3, 'wood_crate', { uvScale: 1 }); // Stacked crate!

    // Site A Balk / Pillar cover toward CT
    this.addBlock(21.5, 0.36, -18.2, 1.5, 2.4, 1.5, 'sandstone_brick', { uvScale: 0.4 });
    // Site A Long corner cover crate
    this.addBlock(29.8, 0, -6.5, 2.0, 1.65, 2.0, 'wood_crate', { uvScale: 1 });

    // ==================== LONG A (EAST LANE) ====================
    // Rust shipping container along east wall with walkable/peekable lanes on sides
    this.addBlock(29.6, 0, 8.0, 2.6, 2.7, 6.2, 'container_rust', { uvScale: 0.35 });
    // Tactical crates in Long A
    this.addBlock(20.6, 0, 15.0, 1.7, 1.5, 1.7, 'wood_crate', { uvScale: 1 });
    this.addBlock(23.5, 0, 1.5, 1.6, 1.45, 1.6, 'wood_crate', { uvScale: 1 });

    // ==================== BOMB SITE B (WEST COURTYARD) ====================
    // Blue Shipping Container on west side of B
    this.addBlock(-29.8, 0, -13.5, 2.6, 2.7, 6.4, 'container_blue', { uvScale: 0.35 });
    // Site B Default plant cover crates
    this.addBlock(-23.2, 0, -14.8, 1.8, 1.55, 1.8, 'wood_crate', { uvScale: 1 });
    this.addBlock(-21.4, 0, -14.8, 1.5, 1.15, 1.5, 'wood_crate', { uvScale: 1 }); // Crouch/step box
    // Courtyard sandstone pillars
    this.addBlock(-19.5, 0, -9.2, 1.4, 3.8, 1.4, 'sandstone_brick', { uvScale: 0.38 });
    this.addBlock(-25.5, 0, -20.2, 1.6, 3.8, 1.6, 'sandstone_brick', { uvScale: 0.38 });

    // ==================== B TUNNELS / WEST LANE ====================
    // Overhead B-Tunnels roof slab for cool indoor/outdoor lighting contrast!
    this.addBlock(-25.0, 3.8, 12.0, 16.0, 0.8, 14.0, 'sandstone_brick', { uvScale: 0.25, radarRole: 'none' });
    this.addBlock(-21.2, 0, 12.5, 1.7, 1.5, 1.7, 'wood_crate', { uvScale: 1 });
    this.addBlock(-28.5, 0, 3.5, 1.8, 1.6, 1.8, 'wood_crate', { uvScale: 1 });
    this.addBlock(-20.5, 0, -2.5, 1.5, 1.4, 1.5, 'wood_crate', { uvScale: 1 });

    // ==================== MID ALLEY COVER ====================
    // Mid boxes for tactical duels
    this.addBlock(-2.4, 0, 8.5, 1.6, 1.45, 1.6, 'wood_crate', { uvScale: 1 });
    this.addBlock(2.5, 0, -3.5, 1.7, 1.55, 1.7, 'wood_crate', { uvScale: 1 });
    this.addBlock(0.9, 0, -3.5, 1.3, 1.05, 1.3, 'wood_crate', { uvScale: 1 }); // Half-height peek crate
    // Short A & Mid-B small cover
    this.addBlock(11.5, 0, -4.5, 1.4, 1.3, 1.4, 'wood_crate', { uvScale: 1 });
    this.addBlock(-11.0, 0, 1.2, 1.4, 1.3, 1.4, 'wood_crate', { uvScale: 1 });

    // ==================== CALLOUT SIGNS & BOMB ZONE FLOOR DECALS ====================
    // Bomb Site A floor decal
    this.decorQuads.push({
      matKey: 'bombsite_floor',
      pos: [25.0, 0.375, -14.5],
      rot: [0, 0, 0],
      size: [7.6, 7.6],
      axis: 'xz'
    });
    // Bomb Site B floor decal
    this.decorQuads.push({
      matKey: 'bombsite_floor',
      pos: [-23.5, 0.02, -13.5],
      rot: [0, 0, 0],
      size: [7.6, 7.6],
      axis: 'xz'
    });

    // Wall Callout Signs [ A ] and [ B ]
    this.decorQuads.push({
      matKey: 'sign_a',
      pos: [32.95, 2.7, -14.5],
      rot: [0, -Math.PI * 0.5, 0],
      size: [2.2, 2.2],
      axis: 'xy'
    });
    this.decorQuads.push({
      matKey: 'sign_a',
      pos: [17.55, 2.6, -14.5],
      rot: [0, Math.PI * 0.5, 0],
      size: [2.0, 2.0],
      axis: 'xy'
    });
    this.decorQuads.push({
      matKey: 'sign_b',
      pos: [-32.95, 2.7, -19.0],
      rot: [0, Math.PI * 0.5, 0],
      size: [2.2, 2.2],
      axis: 'xy'
    });
    this.decorQuads.push({
      matKey: 'sign_b',
      pos: [-16.55, 2.6, -13.5],
      rot: [0, -Math.PI * 0.5, 0],
      size: [2.0, 2.0],
      axis: 'xy'
    });
  }

  /**
   * Build Batched Static GPU Meshes grouped by texture key for ultra-fast mobile WebGL rendering
   */
  buildGPUBatches(renderer) {
    const groups = {};
    const ensureGroup = (key) => {
      if (!groups[key]) groups[key] = [];
      return groups[key];
    };

    for (const b of this.blocks) {
      const box = buildBoxData(b.w, b.h, b.d, b.uvScale, b.color);
      const part = makeTransformedPart(box, [b.cx, b.cy, b.cz]);
      ensureGroup(b.matKey).push(part);
    }

    for (const q of this.decorQuads) {
      const quad = buildQuadData(q.size[0], q.size[1], q.axis, [1, 1], [1, 1, 1]);
      const part = makeTransformedPart(quad, q.pos, q.rot);
      ensureGroup(q.matKey).push(part);
    }

    const batches = [];
    for (const [matKey, geoList] of Object.entries(groups)) {
      const merged = mergeGeometryData(geoList);
      const gpuMesh = renderer.uploadGeometry(merged);
      const metallic =
        matKey.startsWith('container') ? 0.45 :
        matKey === 'concrete' ? 0.15 : 0.08;
      batches.push({
        matKey,
        mesh: gpuMesh,
        material: {
          texture: renderer.texLib.textures[matKey] || renderer.texLib.textures.white,
          color: [1, 1, 1],
          metallic,
          emissive: 0.0
        }
      });
    }
    return batches;
  }

  /**
   * Build Tactical Navigation Graph for Bots and auto-connect unobstructed neighbor nodes
   */
  buildNavGraph() {
    const rawNodes = [
      // T Spawn & Exits
      { id: 't_spawn_c', x: 0.0, y: 0, z: 28.0, tag: 'T_SPAWN' },
      { id: 't_spawn_w', x: -8.0, y: 0, z: 26.0, tag: 'T_SPAWN' },
      { id: 't_spawn_e', x: 8.0, y: 0, z: 26.0, tag: 'T_SPAWN' },

      // Mid Lane
      { id: 'mid_south', x: 0.0, y: 0, z: 16.5, tag: 'MID' },
      { id: 'mid_s_cover', x: 1.8, y: 0, z: 9.0, tag: 'MID' },
      { id: 'mid_center', x: -1.5, y: 0, z: 0.5, tag: 'MID' },
      { id: 'mid_n_cover', x: -2.2, y: 0, z: -7.5, tag: 'MID' },
      { id: 'mid_north', x: 0.0, y: 0, z: -17.0, tag: 'MID' },

      // CT Spawn & Exits
      { id: 'ct_spawn_c', x: 0.0, y: 0, z: -27.5, tag: 'CT_SPAWN' },
      { id: 'ct_spawn_w', x: -9.5, y: 0, z: -27.5, tag: 'CT_SPAWN' },
      { id: 'ct_spawn_e', x: 9.5, y: 0, z: -27.5, tag: 'CT_SPAWN' },

      // Long A (East)
      { id: 'long_a_entry', x: 19.5, y: 0, z: 25.5, tag: 'LONG_A' },
      { id: 'long_a_south', x: 25.0, y: 0, z: 18.0, tag: 'LONG_A' },
      { id: 'long_a_mid', x: 24.5, y: 0, z: 8.0, tag: 'LONG_A' },
      { id: 'long_a_north', x: 26.5, y: 0, z: -2.5, tag: 'LONG_A' },

      // Short A Connector
      { id: 'short_a_w', x: 6.5, y: 0, z: -1.5, tag: 'SHORT_A' },
      { id: 'short_a_e', x: 18.2, y: 0, z: -1.8, tag: 'SHORT_A' },

      // Bomb Site A
      { id: 'site_a_south', x: 24.5, y: 0.36, z: -10.5, tag: 'SITE_A' },
      { id: 'site_a_plant', x: 23.8, y: 0.36, z: -13.5, tag: 'SITE_A' },
      { id: 'site_a_back', x: 28.2, y: 0.36, z: -17.5, tag: 'SITE_A' },
      { id: 'ct_to_a', x: 20.5, y: 0, z: -25.5, tag: 'CT_A' },

      // B Tunnels (West)
      { id: 'b_tun_entry', x: -19.5, y: 0, z: 25.0, tag: 'B_TUNNEL' },
      { id: 'b_tun_south', x: -25.5, y: 0, z: 16.5, tag: 'B_TUNNEL' },
      { id: 'b_tun_mid', x: -24.5, y: 0, z: 7.5, tag: 'B_TUNNEL' },
      { id: 'b_tun_north', x: -24.5, y: 0, z: -2.5, tag: 'B_TUNNEL' },

      // Mid-to-B Connector
      { id: 'mid_b_e', x: -6.2, y: 0, z: -1.5, tag: 'MID_B' },
      { id: 'mid_b_w', x: -17.5, y: 0, z: -1.5, tag: 'MID_B' },

      // Bomb Site B
      { id: 'site_b_south', x: -23.5, y: 0, z: -9.8, tag: 'SITE_B' },
      { id: 'site_b_plant', x: -24.5, y: 0, z: -12.5, tag: 'SITE_B' },
      { id: 'site_b_back', x: -21.5, y: 0, z: -18.2, tag: 'SITE_B' },
      { id: 'ct_to_b', x: -20.5, y: 0, z: -25.5, tag: 'CT_B' }
    ];

    this.waypoints = rawNodes.map((n, idx) => ({
      ...n,
      index: idx,
      neighbors: []
    }));

    // Connect pairs within 16.5m that have unobstructed line of sight at waist & chest height
    for (let i = 0; i < this.waypoints.length; i++) {
      for (let j = i + 1; j < this.waypoints.length; j++) {
        const a = this.waypoints[i];
        const b = this.waypoints[j];
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        if (d > 16.5) continue;

        const pA1 = { x: a.x, y: a.y + 0.8, z: a.z };
        const pB1 = { x: b.x, y: b.y + 0.8, z: b.z };
        // Also check left/right shoulder clearance so wide crates aren't grazed
        const dirX = (b.x - a.x) / (d || 1);
        const dirZ = (b.z - a.z) / (d || 1);
        const perpX = -dirZ * 0.36;
        const perpZ = dirX * 0.36;

        const clearCenter = hasLineOfSight(pA1, pB1, this.colliders);
        const clearLeft = hasLineOfSight(
          { x: pA1.x + perpX, y: pA1.y, z: pA1.z + perpZ },
          { x: pB1.x + perpX, y: pB1.y, z: pB1.z + perpZ },
          this.colliders
        );
        const clearRight = hasLineOfSight(
          { x: pA1.x - perpX, y: pA1.y, z: pA1.z - perpZ },
          { x: pB1.x - perpX, y: pB1.y, z: pB1.z - perpZ },
          this.colliders
        );

        if (clearCenter && clearLeft && clearRight) {
          a.neighbors.push({ node: b, cost: d });
          b.neighbors.push({ node: a, cost: d });
        }
      }
    }
  }

  /**
   * Check if a world position is inside Bomb Site A or B. Returns 'A', 'B', or null.
   */
  getBombSiteAt(pos) {
    for (const [key, site] of Object.entries(this.bombSites)) {
      if (
        pos.x >= site.min.x && pos.x <= site.max.x &&
        pos.z >= site.min.z && pos.z <= site.max.z &&
        pos.y >= site.min.y - 0.3 && pos.y <= site.max.y
      ) {
        return key;
      }
    }
    return null;
  }

  /**
   * Check if player is near their team's spawn zone (for buying in Defuse mode)
   */
  isInSpawnZone(pos, team) {
    if (team === 'T') {
      return pos.z > 20.0 && Math.abs(pos.x) < 26.0;
    }
    return pos.z < -20.0 && Math.abs(pos.x) < 26.0;
  }

  findNearestWaypoint(pos) {
    let best = this.waypoints[0];
    let bestScore = Infinity;
    const eye = { x: pos.x, y: pos.y + 0.9, z: pos.z };

    for (let i = 0; i < this.waypoints.length; i++) {
      const w = this.waypoints[i];
      const d = Math.hypot(pos.x - w.x, pos.z - w.z);
      const visible = d < 18 && hasLineOfSight(eye, { x: w.x, y: w.y + 0.9, z: w.z }, this.colliders);
      const score = visible ? d : d + 25;
      if (score < bestScore) {
        bestScore = score;
        best = w;
      }
    }
    return best;
  }

  /**
   * A* Pathfinding across Sandstone waypoints
   * Returns array of {x, y, z} world points leading to targetPos
   */
  findPath(fromPos, toPos) {
    // Direct shortcut if close and unobstructed
    const directDist = Vec3.distXZ(fromPos, toPos);
    if (
      directDist < 9.0 &&
      hasLineOfSight(
        { x: fromPos.x, y: fromPos.y + 0.85, z: fromPos.z },
        { x: toPos.x, y: toPos.y + 0.85, z: toPos.z },
        this.colliders
      )
    ) {
      return [{ x: toPos.x, y: toPos.y, z: toPos.z }];
    }

    const start = this.findNearestWaypoint(fromPos);
    const goal = this.findNearestWaypoint(toPos);
    if (!start || !goal) return [{ x: toPos.x, y: toPos.y, z: toPos.z }];
    if (start === goal) return [{ x: toPos.x, y: toPos.y, z: toPos.z }];

    const n = this.waypoints.length;
    const gScore = new Float64Array(n).fill(Infinity);
    const fScore = new Float64Array(n).fill(Infinity);
    const cameFrom = new Int32Array(n).fill(-1);
    const closed = new Uint8Array(n);
    const open = [start.index];

    gScore[start.index] = 0;
    fScore[start.index] = Math.hypot(start.x - goal.x, start.z - goal.z);

    while (open.length > 0) {
      let bestIdxInOpen = 0;
      for (let i = 1; i < open.length; i++) {
        if (fScore[open[i]] < fScore[open[bestIdxInOpen]]) {
          bestIdxInOpen = i;
        }
      }
      const currentIdx = open.splice(bestIdxInOpen, 1)[0];
      if (currentIdx === goal.index) {
        // Reconstruct path
        const path = [];
        let cur = currentIdx;
        while (cur !== -1) {
          const wp = this.waypoints[cur];
          path.push({ x: wp.x, y: wp.y, z: wp.z });
          cur = cameFrom[cur];
        }
        path.reverse();
        // Skip first waypoint if already very close to it
        if (path.length > 1 && Vec3.distXZ(fromPos, path[0]) < 1.6) {
          path.shift();
        }
        path.push({ x: toPos.x, y: toPos.y, z: toPos.z });
        return path;
      }

      closed[currentIdx] = 1;
      const curNode = this.waypoints[currentIdx];
      for (const edge of curNode.neighbors) {
        const nbIdx = edge.node.index;
        if (closed[nbIdx]) continue;
        const tentativeG = gScore[currentIdx] + edge.cost;
        if (tentativeG < gScore[nbIdx]) {
          cameFrom[nbIdx] = currentIdx;
          gScore[nbIdx] = tentativeG;
          fScore[nbIdx] = tentativeG + Math.hypot(edge.node.x - goal.x, edge.node.z - goal.z);
          if (!open.includes(nbIdx)) open.push(nbIdx);
        }
      }
    }

    return [{ x: toPos.x, y: toPos.y, z: toPos.z }];
  }
}
