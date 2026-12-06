// 3D Weapon, Knife, Grenade, C4, and First-Person Tactical Glove Viewmodels
import {
  SceneNode,
  buildBoxData,
  buildCylinderData,
  buildSphereData,
  makeTransformedPart,
  mergeGeometryData
} from '../engine/geometry.js';
import { getThemeForSkin } from '../config/skins.js';

export class WeaponModelFactory {
  constructor(renderer) {
    this.renderer = renderer;
    this.meshCache = {};
  }

  /**
   * Build and cache `{ bodyMesh, magMesh, accentMesh, slideOffset }` for any weaponId
   */
  getWeaponMeshes(weaponId) {
    if (this.meshCache[weaponId]) return this.meshCache[weaponId];

    const darkMetal = [0.22, 0.24, 0.27];
    const gunSteel = [0.36, 0.39, 0.43];
    const skinTint = [1, 1, 1]; // Multiplied by skin texture!

    const bodyParts = [];
    const magParts = [];
    const slideParts = [];
    let muzzlePos = { x: 0, y: 0.04, z: -0.58 };
    let isKnife = false;

    switch (weaponId) {
      case 'karambit': {
        isKnife = true;
        // Finger ring
        bodyParts.push(makeTransformedPart(buildCylinderData(0.026, 0.026, 0.012, 12, darkMetal), [0, -0.07, 0.04], [0, 0, Math.PI * 0.5]));
        // Ergonomic curved handle
        bodyParts.push(makeTransformedPart(buildBoxData(0.02, 0.11, 0.034, null, darkMetal), [0, -0.01, 0.02], [0.22, 0, 0]));
        // Curved claw blade (skinned!)
        slideParts.push(makeTransformedPart(buildBoxData(0.008, 0.09, 0.032, null, skinTint), [0, 0.075, -0.005], [-0.45, 0, 0]));
        slideParts.push(makeTransformedPart(buildBoxData(0.006, 0.075, 0.022, null, skinTint), [0, 0.13, -0.05], [-0.95, 0, 0]));
        muzzlePos = { x: 0, y: 0.12, z: -0.1 };
        break;
      }

      case 'm9_bayonet': {
        isKnife = true;
        // Pommel & ribbed grip
        bodyParts.push(makeTransformedPart(buildCylinderData(0.018, 0.018, 0.12, 10, darkMetal), [0, -0.03, 0.02], [0.2, 0, 0]));
        // Crossguard
        bodyParts.push(makeTransformedPart(buildBoxData(0.024, 0.014, 0.068, null, gunSteel), [0, 0.032, 0.01], [0.2, 0, 0]));
        // Heavy serrated blade (skinned!)
        slideParts.push(makeTransformedPart(buildBoxData(0.008, 0.18, 0.036, null, skinTint), [0, 0.125, -0.01], [0.2, 0, 0]));
        slideParts.push(makeTransformedPart(buildBoxData(0.006, 0.05, 0.02, null, skinTint), [0, 0.22, -0.03], [0.45, 0, 0]));
        muzzlePos = { x: 0, y: 0.2, z: -0.05 };
        break;
      }

      case 'butterfly': {
        isKnife = true;
        // Twin balisong handles
        bodyParts.push(makeTransformedPart(buildBoxData(0.012, 0.12, 0.015, null, skinTint), [0, -0.03, 0.025], [0.15, 0, 0]));
        bodyParts.push(makeTransformedPart(buildBoxData(0.012, 0.12, 0.015, null, skinTint), [0, -0.03, 0.002], [0.15, 0, 0]));
        // Spear blade
        slideParts.push(makeTransformedPart(buildBoxData(0.006, 0.15, 0.024, null, skinTint), [0, 0.105, 0.012], [0.15, 0, 0]));
        muzzlePos = { x: 0, y: 0.18, z: 0 };
        break;
      }

      case 'g22':
      case 'p350': {
        // Grip & lower frame
        bodyParts.push(makeTransformedPart(buildBoxData(0.034, 0.11, 0.048, null, darkMetal), [0, -0.045, 0.04], [0.24, 0, 0]));
        bodyParts.push(makeTransformedPart(buildBoxData(0.036, 0.028, 0.19, null, darkMetal), [0, 0.012, -0.02]));
        // Slide (skinned!)
        slideParts.push(makeTransformedPart(buildBoxData(0.038, 0.036, 0.20, null, skinTint), [0, 0.038, -0.025]));
        // Barrel tip
        bodyParts.push(makeTransformedPart(buildCylinderData(0.009, 0.009, 0.04, 8, gunSteel), [0, 0.036, -0.13], [Math.PI * 0.5, 0, 0]));
        // Magazine
        magParts.push(makeTransformedPart(buildBoxData(0.026, 0.1, 0.036, null, darkMetal), [0, -0.05, 0.042], [0.24, 0, 0]));
        muzzlePos = { x: 0, y: 0.04, z: -0.16 };
        break;
      }

      case 'usp': {
        bodyParts.push(makeTransformedPart(buildBoxData(0.035, 0.115, 0.05, null, darkMetal), [0, -0.045, 0.045], [0.22, 0, 0]));
        bodyParts.push(makeTransformedPart(buildBoxData(0.036, 0.028, 0.19, null, darkMetal), [0, 0.012, -0.015]));
        slideParts.push(makeTransformedPart(buildBoxData(0.039, 0.038, 0.20, null, skinTint), [0, 0.04, -0.02]));
        // Iconic USP Suppressor!
        bodyParts.push(makeTransformedPart(buildCylinderData(0.018, 0.018, 0.17, 12, darkMetal), [0, 0.038, -0.20], [Math.PI * 0.5, 0, 0]));
        magParts.push(makeTransformedPart(buildBoxData(0.026, 0.1, 0.036, null, darkMetal), [0, -0.05, 0.046], [0.22, 0, 0]));
        muzzlePos = { x: 0, y: 0.04, z: -0.30 };
        break;
      }

      case 'deagle': {
        // Heavy handcannon frame + chunky slide
        bodyParts.push(makeTransformedPart(buildBoxData(0.04, 0.125, 0.056, null, darkMetal), [0, -0.05, 0.055], [0.24, 0, 0]));
        slideParts.push(makeTransformedPart(buildBoxData(0.046, 0.052, 0.255, null, skinTint), [0, 0.044, -0.035]));
        bodyParts.push(makeTransformedPart(buildBoxData(0.042, 0.025, 0.24, null, gunSteel), [0, 0.012, -0.03]));
        magParts.push(makeTransformedPart(buildBoxData(0.03, 0.11, 0.042, null, gunSteel), [0, -0.055, 0.056], [0.24, 0, 0]));
        muzzlePos = { x: 0, y: 0.048, z: -0.18 };
        break;
      }

      case 'mp7':
      case 'p90': {
        const isP90 = weaponId === 'p90';
        bodyParts.push(makeTransformedPart(buildBoxData(0.052, 0.085, isP90 ? 0.44 : 0.36, null, skinTint), [0, 0.03, -0.06]));
        bodyParts.push(makeTransformedPart(buildBoxData(0.036, 0.11, 0.046, null, darkMetal), [0, -0.045, 0.02], [0.2, 0, 0]));
        bodyParts.push(makeTransformedPart(buildCylinderData(0.012, 0.012, 0.14, 10, gunSteel), [0, 0.035, -0.29], [Math.PI * 0.5, 0, 0]));
        if (isP90) {
          // Top horizontal translucent-style mag + carry bridge
          magParts.push(makeTransformedPart(buildBoxData(0.044, 0.026, 0.26, null, [0.55, 0.45, 0.28]), [0, 0.082, -0.05]));
          bodyParts.push(makeTransformedPart(buildBoxData(0.032, 0.038, 0.12, null, darkMetal), [0, 0.095, -0.12]));
        } else {
          // Foregrip + extended SMG mag
          bodyParts.push(makeTransformedPart(buildBoxData(0.028, 0.085, 0.032, null, darkMetal), [0, -0.035, -0.17]));
          magParts.push(makeTransformedPart(buildBoxData(0.026, 0.16, 0.036, null, darkMetal), [0, -0.08, 0.022], [0.15, 0, 0]));
        }
        muzzlePos = { x: 0, y: 0.038, z: -0.37 };
        break;
      }

      case 'sm1014': {
        // Tactical Shotgun: stock + receiver + long barrel + under-barrel tube
        bodyParts.push(makeTransformedPart(buildBoxData(0.046, 0.072, 0.28, null, skinTint), [0, 0.03, -0.02]));
        bodyParts.push(makeTransformedPart(buildBoxData(0.04, 0.08, 0.22, null, darkMetal), [0, 0.005, 0.21], [-0.12, 0, 0]));
        bodyParts.push(makeTransformedPart(buildBoxData(0.034, 0.105, 0.045, null, darkMetal), [0, -0.045, 0.08], [0.25, 0, 0]));
        bodyParts.push(makeTransformedPart(buildCylinderData(0.014, 0.014, 0.44, 10, gunSteel), [0, 0.052, -0.36], [Math.PI * 0.5, 0, 0]));
        bodyParts.push(makeTransformedPart(buildCylinderData(0.013, 0.013, 0.38, 10, darkMetal), [0, 0.022, -0.33], [Math.PI * 0.5, 0, 0]));
        slideParts.push(makeTransformedPart(buildBoxData(0.052, 0.044, 0.15, null, darkMetal), [0, 0.018, -0.26]));
        muzzlePos = { x: 0, y: 0.052, z: -0.60 };
        break;
      }

      case 'awm': {
        // Iconic AWM Sniper Rifle: chassis + fluted barrel + muzzle brake + dual-lens scope + bolt handle
        bodyParts.push(makeTransformedPart(buildBoxData(0.05, 0.078, 0.42, null, skinTint), [0, 0.022, -0.04]));
        // Buttstock with thumbhole silhouette
        bodyParts.push(makeTransformedPart(buildBoxData(0.044, 0.095, 0.26, null, skinTint), [0, 0.005, 0.26]));
        bodyParts.push(makeTransformedPart(buildBoxData(0.035, 0.105, 0.045, null, darkMetal), [0, -0.048, 0.11], [0.22, 0, 0]));
        // Long sniper barrel + rectangular muzzle brake
        bodyParts.push(makeTransformedPart(buildCylinderData(0.013, 0.016, 0.56, 12, gunSteel), [0, 0.045, -0.50], [Math.PI * 0.5, 0, 0]));
        bodyParts.push(makeTransformedPart(buildBoxData(0.032, 0.028, 0.065, null, darkMetal), [0, 0.045, -0.79]));
        // Large Sniper Scope + Mount Rings
        bodyParts.push(makeTransformedPart(buildBoxData(0.026, 0.028, 0.14, null, darkMetal), [0, 0.074, -0.03]));
        bodyParts.push(makeTransformedPart(buildCylinderData(0.022, 0.022, 0.24, 12, darkMetal), [0, 0.102, -0.04], [Math.PI * 0.5, 0, 0]));
        bodyParts.push(makeTransformedPart(buildCylinderData(0.03, 0.022, 0.06, 12, darkMetal), [0, 0.102, -0.18], [Math.PI * 0.5, 0, 0]));
        bodyParts.push(makeTransformedPart(buildCylinderData(0.022, 0.027, 0.05, 12, darkMetal), [0, 0.102, 0.09], [Math.PI * 0.5, 0, 0]));
        // Bolt handle
        slideParts.push(makeTransformedPart(buildBoxData(0.055, 0.012, 0.014, null, gunSteel), [0.038, 0.045, 0.04]));
        // Box mag
        magParts.push(makeTransformedPart(buildBoxData(0.036, 0.075, 0.095, null, darkMetal), [0, -0.04, -0.03]));
        muzzlePos = { x: 0, y: 0.048, z: -0.83 };
        break;
      }

      case 'm4a1':
      case 'famas': {
        const isFamas = weaponId === 'famas';
        bodyParts.push(makeTransformedPart(buildBoxData(0.048, 0.076, 0.34, null, skinTint), [0, 0.03, -0.04]));
        bodyParts.push(makeTransformedPart(buildBoxData(0.042, 0.082, 0.22, null, darkMetal), [0, 0.02, 0.22]));
        bodyParts.push(makeTransformedPart(buildBoxData(0.034, 0.11, 0.046, null, darkMetal), [0, -0.046, 0.07], [0.22, 0, 0]));
        if (isFamas) {
          // Bullpup carry handle arch & rear mag
          bodyParts.push(makeTransformedPart(buildBoxData(0.036, 0.048, 0.28, null, skinTint), [0, 0.092, -0.03]));
          bodyParts.push(makeTransformedPart(buildCylinderData(0.012, 0.012, 0.22, 10, gunSteel), [0, 0.038, -0.30], [Math.PI * 0.5, 0, 0]));
          magParts.push(makeTransformedPart(buildBoxData(0.03, 0.14, 0.055, null, darkMetal), [0, -0.06, 0.20], [-0.15, 0, 0]));
          muzzlePos = { x: 0, y: 0.038, z: -0.43 };
        } else {
          // M4A1 handguard + Suppressor + curved STANAG mag
          bodyParts.push(makeTransformedPart(buildBoxData(0.045, 0.064, 0.20, null, skinTint), [0, 0.034, -0.28]));
          bodyParts.push(makeTransformedPart(buildCylinderData(0.019, 0.019, 0.20, 12, darkMetal), [0, 0.036, -0.49], [Math.PI * 0.5, 0, 0]));
          bodyParts.push(makeTransformedPart(buildBoxData(0.026, 0.028, 0.14, null, darkMetal), [0, 0.078, -0.02]));
          magParts.push(makeTransformedPart(buildBoxData(0.03, 0.15, 0.058, null, darkMetal), [0, -0.068, -0.06], [-0.18, 0, 0]));
          muzzlePos = { x: 0, y: 0.036, z: -0.61 };
        }
        break;
      }

      case 'akr':
      case 'akr12':
      default: {
        const is12 = weaponId === 'akr12';
        // Receiver (skinned!)
        bodyParts.push(makeTransformedPart(buildBoxData(0.048, 0.074, 0.32, null, skinTint), [0, 0.028, -0.02]));
        // Handguard
        bodyParts.push(makeTransformedPart(buildBoxData(0.046, 0.064, 0.19, null, skinTint), [0, 0.03, -0.26]));
        // Stock
        bodyParts.push(makeTransformedPart(buildBoxData(0.04, 0.082, 0.23, null, skinTint), [0, 0.008, 0.23], [-0.1, 0, 0]));
        // Pistol grip
        bodyParts.push(makeTransformedPart(buildBoxData(0.034, 0.11, 0.045, null, darkMetal), [0, -0.048, 0.08], [0.24, 0, 0]));
        // Barrel + Gas tube + Front Triangle Sight
        bodyParts.push(makeTransformedPart(buildCylinderData(0.012, 0.012, 0.26, 10, gunSteel), [0, 0.032, -0.46], [Math.PI * 0.5, 0, 0]));
        bodyParts.push(makeTransformedPart(buildCylinderData(0.009, 0.009, 0.16, 8, darkMetal), [0, 0.055, -0.38], [Math.PI * 0.5, 0, 0]));
        bodyParts.push(makeTransformedPart(buildBoxData(0.012, 0.042, 0.024, null, darkMetal), [0, 0.055, -0.52]));
        if (is12) {
          // ACOG Optical Sight on AKR12
          bodyParts.push(makeTransformedPart(buildCylinderData(0.02, 0.022, 0.13, 10, darkMetal), [0, 0.085, -0.02], [Math.PI * 0.5, 0, 0]));
        }
        // Bolt carrier slide
        slideParts.push(makeTransformedPart(buildBoxData(0.038, 0.022, 0.11, null, gunSteel), [0.015, 0.05, -0.03]));
        // Iconic curved AK banana mag (skinned!)
        magParts.push(makeTransformedPart(buildBoxData(0.032, 0.165, 0.062, null, skinTint), [0, -0.072, -0.07], [-0.28, 0, 0]));
        muzzlePos = { x: 0, y: 0.035, z: -0.60 };
        break;
      }
    }

    const res = {
      bodyMesh: bodyParts.length ? this.renderer.uploadGeometry(mergeGeometryData(bodyParts)) : null,
      magMesh: magParts.length ? this.renderer.uploadGeometry(mergeGeometryData(magParts)) : null,
      slideMesh: slideParts.length ? this.renderer.uploadGeometry(mergeGeometryData(slideParts)) : null,
      muzzlePos,
      isKnife
    };
    this.meshCache[weaponId] = res;
    return res;
  }

  getGrenadeMesh(grenadeId) {
    const key = 'gren_' + grenadeId;
    if (this.meshCache[key]) return this.meshCache[key];

    const parts = [];
    if (grenadeId === 'he_grenade') {
      parts.push(makeTransformedPart(buildSphereData(0.055, 10, 12, [0.22, 0.32, 0.18]), [0, 0, 0]));
      parts.push(makeTransformedPart(buildCylinderData(0.02, 0.02, 0.04, 8, [0.75, 0.65, 0.2]), [0, 0.06, 0]));
    } else if (grenadeId === 'flashbang') {
      parts.push(makeTransformedPart(buildCylinderData(0.036, 0.036, 0.12, 12, [0.75, 0.78, 0.82]), [0, 0, 0]));
      parts.push(makeTransformedPart(buildCylinderData(0.038, 0.038, 0.03, 12, [0.18, 0.55, 0.95]), [0, 0.02, 0]));
    } else {
      parts.push(makeTransformedPart(buildCylinderData(0.042, 0.042, 0.13, 12, [0.52, 0.56, 0.58]), [0, 0, 0]));
      parts.push(makeTransformedPart(buildCylinderData(0.044, 0.044, 0.026, 12, [0.88, 0.35, 0.2]), [0, -0.02, 0]));
    }

    const mesh = this.renderer.uploadGeometry(mergeGeometryData(parts));
    this.meshCache[key] = mesh;
    return mesh;
  }

  getC4Mesh() {
    if (this.meshCache.c4_pack) return this.meshCache.c4_pack;
    const parts = [
      // Dual plastic explosive bricks
      makeTransformedPart(buildBoxData(0.11, 0.065, 0.24, null, [0.76, 0.68, 0.48]), [-0.06, 0.035, 0]),
      makeTransformedPart(buildBoxData(0.11, 0.065, 0.24, null, [0.74, 0.66, 0.46]), [0.06, 0.035, 0]),
      // Black duct tape straps
      makeTransformedPart(buildBoxData(0.25, 0.072, 0.032, null, [0.15, 0.16, 0.18]), [0, 0.035, -0.07]),
      makeTransformedPart(buildBoxData(0.25, 0.072, 0.032, null, [0.15, 0.16, 0.18]), [0, 0.035, 0.07]),
      // Keypad & circuit module on top
      makeTransformedPart(buildBoxData(0.12, 0.025, 0.13, null, [0.18, 0.34, 0.22]), [0, 0.078, 0]),
      makeTransformedPart(buildBoxData(0.08, 0.03, 0.04, null, [0.1, 0.14, 0.12]), [0, 0.082, -0.035])
    ];
    const ledMesh = this.renderer.uploadGeometry(buildSphereData(0.018, 8, 8, [1.0, 0.15, 0.15]));
    const packMesh = this.renderer.uploadGeometry(mergeGeometryData(parts));
    this.meshCache.c4_pack = { packMesh, ledMesh };
    return this.meshCache.c4_pack;
  }

  getHandsMesh(team = 'CT') {
    const key = 'hands_' + team;
    if (this.meshCache[key]) return this.meshCache[key];

    const sleeveCol = team === 'CT' ? [0.16, 0.24, 0.38] : [0.58, 0.46, 0.32];
    const gloveCol = team === 'CT' ? [0.14, 0.16, 0.20] : [0.24, 0.19, 0.15];

    const rightArm = mergeGeometryData([
      makeTransformedPart(buildBoxData(0.078, 0.078, 0.32, null, sleeveCol), [0.07, -0.10, 0.26], [0.22, -0.18, 0]),
      makeTransformedPart(buildBoxData(0.072, 0.068, 0.11, null, gloveCol), [0.03, -0.055, 0.08], [0.15, -0.1, 0])
    ]);
    const leftArm = mergeGeometryData([
      makeTransformedPart(buildBoxData(0.076, 0.076, 0.36, null, sleeveCol), [-0.14, -0.11, 0.12], [0.18, 0.38, 0]),
      makeTransformedPart(buildBoxData(0.07, 0.066, 0.11, null, gloveCol), [-0.04, -0.045, -0.08], [0.1, 0.25, 0])
    ]);

    this.meshCache[key] = {
      rightMesh: this.renderer.uploadGeometry(rightArm),
      leftMesh: this.renderer.uploadGeometry(leftArm)
    };
    return this.meshCache[key];
  }

  /**
   * Build a complete animated SceneNode tree for the First-Person Viewmodel or 3D Showcase
   */
  createViewmodelRig(weaponId, themeId = 'default', team = 'CT', includeHands = true) {
    const root = new SceneNode('viewmodel_root');
    const gunPivot = new SceneNode('gun_pivot');
    root.add(gunPivot);

    const theme = getThemeForSkin(themeId);
    const skinTex = this.renderer.texLib.getSkinTexture(themeId);
    const skinMat = {
      texture: skinTex,
      color: [1, 1, 1],
      metallic: theme.metallic,
      emissive: theme.emissive
    };
    const plainMat = {
      texture: this.renderer.texLib.textures.white,
      color: [1, 1, 1],
      metallic: 0.35,
      emissive: 0.0
    };

    if (weaponId === 'c4') {
      const { packMesh, ledMesh } = this.getC4Mesh();
      const c4Node = new SceneNode('c4_body');
      c4Node.mesh = packMesh;
      c4Node.material = plainMat;
      c4Node.rot.x = 0.35;
      gunPivot.add(c4Node);

      const ledNode = new SceneNode('c4_led');
      ledNode.mesh = ledMesh;
      ledNode.pos = { x: 0.035, y: 0.092, z: -0.035 };
      ledNode.material = {
        texture: this.renderer.texLib.textures.white,
        color: [1, 0.12, 0.12],
        emissive: 1.5,
        unlit: true
      };
      c4Node.add(ledNode);
      root.userData = { gunPivot, ledNode, muzzlePos: { x: 0, y: 0, z: -0.2 } };
      return root;
    }

    if (weaponId === 'he_grenade' || weaponId === 'flashbang' || weaponId === 'smoke_grenade') {
      const gNode = new SceneNode('grenade_body');
      gNode.mesh = this.getGrenadeMesh(weaponId);
      gNode.material = plainMat;
      gunPivot.add(gNode);
      if (includeHands) {
        const hands = this.getHandsMesh(team);
        const rHand = new SceneNode('r_hand');
        rHand.mesh = hands.rightMesh;
        rHand.material = plainMat;
        gunPivot.add(rHand);
      }
      root.userData = { gunPivot, muzzlePos: { x: 0, y: 0, z: -0.2 } };
      return root;
    }

    const parts = this.getWeaponMeshes(weaponId);

    if (parts.bodyMesh) {
      const bodyNode = new SceneNode('body');
      bodyNode.mesh = parts.bodyMesh;
      bodyNode.material = skinMat;
      gunPivot.add(bodyNode);
    }

    let magNode = null;
    if (parts.magMesh) {
      magNode = new SceneNode('mag');
      magNode.mesh = parts.magMesh;
      magNode.material = skinMat;
      gunPivot.add(magNode);
    }

    let slideNode = null;
    if (parts.slideMesh) {
      slideNode = new SceneNode('slide');
      slideNode.mesh = parts.slideMesh;
      slideNode.material = skinMat;
      gunPivot.add(slideNode);
    }

    if (includeHands) {
      const hands = this.getHandsMesh(team);
      const rHand = new SceneNode('r_hand');
      rHand.mesh = hands.rightMesh;
      rHand.material = plainMat;
      gunPivot.add(rHand);

      if (!parts.isKnife) {
        const lHand = new SceneNode('l_hand');
        lHand.mesh = hands.leftMesh;
        lHand.material = plainMat;
        gunPivot.add(lHand);
      }
    }

    root.userData = {
      gunPivot,
      magNode,
      slideNode,
      muzzlePos: parts.muzzlePos,
      isKnife: parts.isKnife
    };
    return root;
  }
}
