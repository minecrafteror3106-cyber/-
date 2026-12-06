// 3D Articulated Character Models for Specnaz (CT) & Terrorists (T) + Exact Hitboxes
import {
  SceneNode,
  buildBoxData,
  buildSphereData,
  makeTransformedPart,
  mergeGeometryData
} from '../engine/geometry.js';

export class CharacterModelFactory {
  constructor(renderer, weaponFactory) {
    this.renderer = renderer;
    this.weaponFactory = weaponFactory;
    this.teamParts = {};
  }

  getTeamMeshes(team) {
    if (this.teamParts[team]) return this.teamParts[team];

    const isCT = team === 'CT';

    // Distinct tactical palettes
    const uniformCol = isCT ? [0.16, 0.26, 0.44] : [0.72, 0.58, 0.39];
    const shirtCol = isCT ? [0.14, 0.22, 0.38] : [0.24, 0.16, 0.16];
    const vestCol = isCT ? [0.12, 0.14, 0.18] : [0.36, 0.27, 0.18];
    const accentCol = isCT ? [0.18, 0.62, 0.96] : [0.86, 0.28, 0.22];
    const bootCol = [0.12, 0.12, 0.13];
    const skinCol = [0.84, 0.67, 0.54];

    // Torso + Tactical Vest + Pouches
    const torsoGeo = mergeGeometryData([
      makeTransformedPart(buildBoxData(0.42, 0.54, 0.24, null, shirtCol), [0, 0.27, 0]),
      makeTransformedPart(buildBoxData(0.45, 0.40, 0.28, null, vestCol), [0, 0.30, 0]),
      // Tactical shoulder patches for instant team ID
      makeTransformedPart(buildBoxData(0.48, 0.10, 0.16, null, accentCol), [0, 0.45, 0]),
      // Mag pouches on chest
      makeTransformedPart(buildBoxData(0.30, 0.13, 0.05, null, bootCol), [0, 0.19, -0.15])
    ]);

    // Head + Helmet/Visor (CT) or Balaclava/Shades (T)
    const headList = [
      makeTransformedPart(buildSphereData(0.145, 10, 12, isCT ? [0.15, 0.20, 0.28] : [0.68, 0.24, 0.20]), [0, 0.15, 0]),
      // Face / mask area
      makeTransformedPart(buildBoxData(0.19, 0.10, 0.08, null, isCT ? [0.10, 0.14, 0.20] : skinCol), [0, 0.14, -0.10])
    ];
    if (isCT) {
      // Ballistic Helmet Rim & Reflective Visor
      headList.push(makeTransformedPart(buildSphereData(0.165, 10, 12, [0.14, 0.22, 0.34]), [0, 0.18, 0.01]));
      headList.push(makeTransformedPart(buildBoxData(0.23, 0.075, 0.09, null, [0.22, 0.55, 0.78]), [0, 0.17, -0.11]));
    } else {
      // Tactical goggles/sunglasses & headwrap band
      headList.push(makeTransformedPart(buildBoxData(0.21, 0.05, 0.06, null, [0.12, 0.12, 0.14]), [0, 0.16, -0.12]));
      headList.push(makeTransformedPart(buildBoxData(0.24, 0.055, 0.24, null, [0.82, 0.68, 0.48]), [0, 0.22, 0]));
    }
    const headGeo = mergeGeometryData(headList);

    // Leg (pivot at hip y=0, extends down to -0.78)
    const legGeo = mergeGeometryData([
      makeTransformedPart(buildBoxData(0.17, 0.64, 0.19, null, uniformCol), [0, -0.32, 0]),
      makeTransformedPart(buildBoxData(0.18, 0.16, 0.23, null, bootCol), [0, -0.70, -0.02])
    ]);

    // Arm (pivot at shoulder y=0, extends forward/down)
    const armGeo = mergeGeometryData([
      makeTransformedPart(buildBoxData(0.13, 0.48, 0.13, null, shirtCol), [0, -0.22, 0]),
      makeTransformedPart(buildBoxData(0.12, 0.12, 0.12, null, bootCol), [0, -0.48, 0])
    ]);

    const res = {
      torsoMesh: this.renderer.uploadGeometry(torsoGeo),
      headMesh: this.renderer.uploadGeometry(headGeo),
      legMesh: this.renderer.uploadGeometry(legGeo),
      armMesh: this.renderer.uploadGeometry(armGeo)
    };
    this.teamParts[team] = res;
    return res;
  }

  createCharacterNode(team = 'CT') {
    const meshes = this.getTeamMeshes(team);
    const mat = {
      texture: this.renderer.texLib.textures.white,
      color: [1, 1, 1],
      metallic: 0.18,
      emissive: 0.0
    };

    const root = new SceneNode('char_root');
    const pelvis = new SceneNode('pelvis');
    pelvis.pos.y = 0.78;
    root.add(pelvis);

    const leftLeg = new SceneNode('left_leg');
    leftLeg.pos = { x: -0.11, y: 0, z: 0 };
    leftLeg.mesh = meshes.legMesh;
    leftLeg.material = mat;
    pelvis.add(leftLeg);

    const rightLeg = new SceneNode('right_leg');
    rightLeg.pos = { x: 0.11, y: 0, z: 0 };
    rightLeg.mesh = meshes.legMesh;
    rightLeg.material = mat;
    pelvis.add(rightLeg);

    const torso = new SceneNode('torso');
    torso.mesh = meshes.torsoMesh;
    torso.material = mat;
    pelvis.add(torso);

    const head = new SceneNode('head');
    head.pos = { x: 0, y: 0.54, z: 0 };
    head.mesh = meshes.headMesh;
    head.material = mat;
    torso.add(head);

    const rightArm = new SceneNode('right_arm');
    rightArm.pos = { x: 0.27, y: 0.46, z: 0 };
    rightArm.mesh = meshes.armMesh;
    rightArm.material = mat;
    torso.add(rightArm);

    const leftArm = new SceneNode('left_arm');
    leftArm.pos = { x: -0.27, y: 0.46, z: 0 };
    leftArm.mesh = meshes.armMesh;
    leftArm.material = mat;
    torso.add(leftArm);

    const gunMount = new SceneNode('tp_gun');
    gunMount.pos = { x: -0.08, y: -0.46, z: -0.12 };
    gunMount.rot.x = -Math.PI * 0.5;
    rightArm.add(gunMount);

    root.userData = {
      pelvis,
      leftLeg,
      rightLeg,
      torso,
      head,
      rightArm,
      leftArm,
      gunMount,
      currentGunId: null,
      mat
    };
    return root;
  }

  /**
   * Animate a 3D character node from fighter state (walk cycle, crouch, aim pitch, flashblind, hit flash, death fall)
   */
  syncCharacterNode(node, fighter, time) {
    const u = node.userData;
    node.pos.x = fighter.pos.x;
    node.pos.y = fighter.pos.y;
    node.pos.z = fighter.pos.z;
    node.rot.y = fighter.yaw;

    // Hit flash tint
    if (fighter.hitFlashTimer > 0) {
      u.mat.color = [1.35, 0.72, 0.72];
      u.mat.emissive = 0.25;
    } else if (fighter.spawnShieldTimer > 0) {
      u.mat.color = [0.85, 1.05, 1.3];
      u.mat.emissive = 0.2;
    } else {
      u.mat.color = [1, 1, 1];
      u.mat.emissive = 0.0;
    }

    if (!fighter.alive) {
      const fallT = Math.min(1, fighter.deadTimer * 4.2);
      u.pelvis.pos.y = 0.78 * (1 - fallT * 0.82);
      u.pelvis.rot.x = -fallT * (Math.PI * 0.48);
      u.leftLeg.rot.x = 0.2;
      u.rightLeg.rot.x = -0.15;
      u.rightArm.rot.x = 0.4;
      u.leftArm.rot.x = 0.6;
      return;
    }

    u.pelvis.rot.x = 0;
    const crouchAmt = fighter.crouchAmount || 0;
    u.pelvis.pos.y = 0.78 - crouchAmt * 0.30;
    u.torso.rot.x = -crouchAmt * 0.22;

    const speedXZ = Math.hypot(fighter.vel.x, fighter.vel.z);
    const swing = speedXZ > 0.25 ? Math.sin(time * 10.5 + fighter.animSeed) * Math.min(0.68, speedXZ * 0.13) : 0;

    u.leftLeg.rot.x = swing + crouchAmt * 0.55;
    u.rightLeg.rot.x = -swing + crouchAmt * 0.55;

    // Aim arms forward
    const aimPitch = Math.max(-0.6, Math.min(0.6, fighter.pitch || 0));
    u.head.rot.x = aimPitch * 0.7;
    u.rightArm.rot.x = Math.PI * 0.46 + aimPitch;
    u.rightArm.rot.y = 0.12;

    if (fighter.flashBlindTimer > 0.4) {
      // Blinded by flashbang: cover eyes with left arm!
      u.leftArm.rot.x = Math.PI * 0.78;
      u.leftArm.rot.z = -0.55;
    } else {
      u.leftArm.rot.x = Math.PI * 0.46 + aimPitch;
      u.leftArm.rot.y = -0.35;
      u.leftArm.rot.z = 0;
    }

    // Equip 3D gun in right hand
    const gunId = fighter.activeWeaponId || 'akr';
    if (u.currentGunId !== gunId && this.weaponFactory) {
      u.currentGunId = gunId;
      u.gunMount.children.length = 0;
      if (gunId !== 'c4' && !gunId.includes('grenade') && gunId !== 'flashbang') {
        const wParts = this.weaponFactory.getWeaponMeshes(gunId);
        if (wParts.bodyMesh) {
          const gNode = new SceneNode('tp_gun_mesh');
          gNode.mesh = wParts.bodyMesh;
          gNode.scale = { x: 1.05, y: 1.05, z: 1.05 };
          gNode.material = {
            texture: this.renderer.texLib.getSkinTexture(fighter.getSkinForWeapon?.(gunId) || 'default'),
            color: [1, 1, 1],
            metallic: 0.45
          };
          u.gunMount.add(gNode);
        }
      }
    }
  }
}

/**
 * Pure math hitbox helper (usable in both browser and Node tests!)
 */
export function getFighterHitboxes(fighter) {
  const crouch = fighter.crouchAmount || 0;
  const x = fighter.pos.x;
  const y = fighter.pos.y;
  const z = fighter.pos.z;

  const headY = y + (1.56 - crouch * 0.42);
  const chestTop = y + (1.38 - crouch * 0.36);
  const chestBot = y + (0.72 - crouch * 0.24);

  return {
    headSphere: {
      center: { x, y: headY, z },
      radius: 0.20 // Generous mobile-friendly tactical head hitbox
    },
    chestBox: {
      min: { x: x - 0.27, y: chestBot, z: z - 0.24 },
      max: { x: x + 0.27, y: chestTop, z: z + 0.24 }
    },
    legsBox: {
      min: { x: x - 0.24, y, z: z - 0.22 },
      max: { x: x + 0.24, y: chestBot, z: z + 0.22 }
    }
  };
}
