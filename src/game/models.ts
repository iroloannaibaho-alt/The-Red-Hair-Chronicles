import * as THREE from 'three';
import { ARMORS, SWORDS } from './catalog';
import { GameTextures } from './textures';
import { ArmorId, EnemyArchetype, SwordId } from './types';

export interface SwordModelHandle {
  group: THREE.Group;
  hakiOverlay: THREE.Mesh;
  hakiMat: THREE.MeshStandardMaterial;
}

export interface ShanksRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  cape: THREE.Group;
  armorGroup: THREE.Group;
  coatMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  rightShoulder: THREE.Group;
  rightForearm: THREE.Group;
  swordMount: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  observationRing: THREE.Mesh;
  armamentAura: THREE.Mesh;
  swordHandle: SwordModelHandle | null;
}

export interface EnemyRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  telegraphRing: THREE.Mesh;
  stunRing: THREE.Mesh;
  armorRing: THREE.Mesh;
  bodyMaterials: THREE.MeshStandardMaterial[];
}

export interface ArenaHandles {
  oceanMesh: THREE.Mesh;
  oceanMat: THREE.MeshStandardMaterial;
  plazaMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshStandardMaterial;
  emberMat: THREE.MeshStandardMaterial;
  braziers: THREE.PointLight[];
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material?.dispose();
      }
    }
  });
}

/**
 * 71 distinct, anime-accurate 3D sword models spanning Sabres, Katanas, Nodachis,
 * Polearms, Kanabo clubs, Tridents, Claws, Twinblades, Rapiers, Greatswords, Canes & Energy Blades.
 */
export function createSwordMesh(swordId: SwordId): SwordModelHandle {
  const def = SWORDS[swordId];
  const group = new THREE.Group();

  const hiltColorMap: Partial<Record<SwordId, number>> = {
    gryphon: 0x14532d,
    east_blue_cutlass: 0x5c341a,
    shusui_tempest: 0x181024,
    murakumo_crimson: 0x7f1d1d,
    ace_relic: 0x991b1b,
    yoru_nightfall: 0x090d16,
    enma_hellblade: 0x581c87,
    ame_no_habakiri: 0xf8fafc,
    sandai_cursed: 0x4c1d95,
    ice_saber_kuzan: 0x0ea5e9,
    wado_purity: 0xf1f5f9,
    kikoku_warden: 0x1e293b,
    ama_no_murakumo: 0xfef08a,
    durandal_flare: 0x991b1b,
    pretzel_emperor: 0x78350f,
    yakuza_kasen: 0x3b0764,
    napoleon_hatblade: 0x18181b,
    raiu_bloodlust: 0x7f1d1d,
    rail_breaker_reign: 0x991b1b,
    soul_solid_frost: 0x311042,
    red_emperor_eternal: 0x450a0a,
  };

  const inferredStyle =
    def.bladeStyle ??
    (swordId === 'murakumo_crimson'
      ? 'polearm'
      : swordId === 'kikoku_warden' || swordId === 'raiu_bloodlust' || swordId === 'rail_breaker_reign'
      ? 'nodachi'
      : swordId === 'yakuza_kasen' || swordId === 'soul_solid_frost'
      ? 'cane'
      : swordId === 'durandal_flare'
      ? 'rapier'
      : swordId === 'yoru_nightfall' || swordId === 'pretzel_emperor' || swordId === 'napoleon_hatblade'
      ? 'greatsword'
      : swordId === 'gryphon' ||
        swordId === 'east_blue_cutlass' ||
        swordId === 'ace_relic' ||
        swordId === 'ice_saber_kuzan' ||
        swordId === 'red_emperor_eternal'
      ? 'sabre'
      : swordId === 'ama_no_murakumo'
      ? 'energy'
      : 'katana');

  const isEnergy =
    inferredStyle === 'energy' ||
    swordId === 'ice_saber_kuzan' ||
    swordId === 'ama_no_murakumo' ||
    swordId === 'kuzan_glacial_partizan';

  const hiltMat = new THREE.MeshStandardMaterial({
    color: hiltColorMap[swordId] ?? new THREE.Color(def.guardColor).lerp(new THREE.Color(0x0f172a), 0.65),
    roughness: 0.72,
    metalness: 0.18,
  });
  const guardMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(def.guardColor),
    roughness: 0.24,
    metalness: 0.92,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(def.bladeColor),
    roughness: isEnergy ? 0.08 : 0.16,
    metalness: isEnergy ? 0.25 : 0.94,
    emissive: isEnergy
      ? new THREE.Color(def.glowColor)
      : swordId === 'soul_solid_frost'
      ? new THREE.Color(0x0891b2)
      : new THREE.Color(0x000000),
    emissiveIntensity:
      swordId === 'ama_no_murakumo' || inferredStyle === 'energy'
        ? 0.85
        : isEnergy
        ? 0.45
        : swordId === 'soul_solid_frost'
        ? 0.35
        : 0,
    transparent: isEnergy,
    opacity: swordId === 'ice_saber_kuzan' ? 0.9 : isEnergy ? 0.94 : 1,
  });
  const edgeAccentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(def.glowColor),
    emissive: new THREE.Color(def.glowColor),
    emissiveIntensity: 0.75,
    roughness: 0.2,
    metalness: 0.65,
  });

  const isPolearm = inferredStyle === 'polearm' || inferredStyle === 'trident';
  const isKanabo = inferredStyle === 'kanabo';
  const isClaws = inferredStyle === 'claws';
  const isTwin = inferredStyle === 'twinblade';
  const isNodachi = inferredStyle === 'nodachi';
  const isCane = inferredStyle === 'cane';
  const isSabre = inferredStyle === 'sabre' || inferredStyle === 'cutlass';
  const isRapier = inferredStyle === 'rapier';
  const isGreatsword = inferredStyle === 'greatsword';

  // 1. Handle & Guard per style
  if (isKanabo) {
    // Heavy studded Oni Kanabo club!
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.55, 10), hiltMat);
    handle.position.set(0, 0.02, 0);
    group.add(handle);
    const pommelRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.015, 6, 12), guardMat);
    pommelRing.position.set(0, -0.26, 0);
    group.add(pommelRing);

    const club = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.052, 1.38, 10), bladeMat);
    club.position.set(0, 0.98, 0);
    club.castShadow = true;
    group.add(club);

    // Rows of menacing metal studs
    for (let ring = 0; ring < 6; ring++) {
      const sy = 0.48 + ring * 0.18;
      const rad = THREE.MathUtils.lerp(0.068, 0.105, ring / 5);
      for (let s = 0; s < 5; s++) {
        const a = (s / 5) * Math.PI * 2 + ring * 0.4;
        const stud = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.07, 5), guardMat);
        stud.position.set(Math.cos(a) * rad, sy, Math.sin(a) * rad);
        stud.rotation.z = -Math.cos(a) * (Math.PI / 2);
        stud.rotation.x = Math.sin(a) * (Math.PI / 2);
        group.add(stud);
      }
    }
    const tipCap = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 10), guardMat);
    tipCap.position.set(0, 1.67, 0);
    group.add(tipCap);

    const hakiMat = new THREE.MeshStandardMaterial({
      color: 0x09050a,
      emissive: new THREE.Color(def.glowColor),
      emissiveIntensity: 1.85,
      roughness: 0.18,
      metalness: 0.85,
      transparent: true,
      opacity: 0,
    });
    const hakiOverlay = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.08, 1.44, 10), hakiMat);
    hakiOverlay.position.set(0, 0.98, 0);
    hakiOverlay.visible = false;
    group.add(hakiOverlay);
    return { group, hakiOverlay, hakiMat };
  }

  if (isClaws) {
    // Gauntlet cuff + 3 sweeping curved blades (Kuro Cat Claws / Killer Sonic Punishers)
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.082, 0.28, 12), hiltMat);
    cuff.position.set(0, 0.04, 0);
    group.add(cuff);
    const guardBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.08), guardMat);
    guardBar.position.set(0, 0.18, 0);
    group.add(guardBar);

    const bladeGeo = new THREE.BoxGeometry(0.022, 1.15, 0.055);
    [-0.085, 0, 0.085].forEach((ox, idx) => {
      const claw = new THREE.Mesh(bladeGeo, bladeMat);
      claw.position.set(ox, 0.76 + (idx === 1 ? 0.08 : 0), 0);
      claw.rotation.z = ox * -0.45;
      claw.castShadow = true;
      group.add(claw);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 1.1, 0.064), edgeAccentMat);
      edge.position.copy(claw.position);
      edge.rotation.copy(claw.rotation);
      group.add(edge);
    });

    const hakiMat = new THREE.MeshStandardMaterial({
      color: 0x09050a,
      emissive: new THREE.Color(def.glowColor),
      emissiveIntensity: 1.85,
      roughness: 0.18,
      metalness: 0.85,
      transparent: true,
      opacity: 0,
    });
    const hakiOverlay = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.24, 0.09), hakiMat);
    hakiOverlay.position.set(0, 0.78, 0);
    hakiOverlay.visible = false;
    group.add(hakiOverlay);
    return { group, hakiOverlay, hakiMat };
  }

  if (isPolearm) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.44, 10), hiltMat);
    shaft.position.set(0, -0.48, 0);
    group.add(shaft);
    [-1.08, -0.72, -0.36, -0.02, 0.14].forEach((by) => {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.055, 10), guardMat);
      band.position.set(0, by, 0);
      group.add(band);
    });
    const buttSpear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 6), guardMat);
    buttSpear.rotation.x = Math.PI;
    buttSpear.position.set(0, -1.24, 0);
    group.add(buttSpear);
    const dragonCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.052, 0.18, 8), guardMat);
    dragonCollar.position.set(0, 0.25, 0);
    group.add(dragonCollar);
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.18, 6), edgeAccentMat);
    tassel.position.set(-0.08, 0.2, 0);
    tassel.rotation.z = 0.65;
    group.add(tassel);

    if (inferredStyle === 'trident') {
      // Three-pronged sea trident head (Mogura / Nonosama Bo)
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.06), guardMat);
      cross.position.set(0, 0.36, 0);
      group.add(cross);
      [-0.13, 0, 0.13].forEach((tx, idx) => {
        const prong = new THREE.Mesh(
          new THREE.ConeGeometry(idx === 1 ? 0.048 : 0.032, idx === 1 ? 0.96 : 0.68, 6),
          bladeMat,
        );
        prong.position.set(tx, idx === 1 ? 0.84 : 0.7, 0);
        prong.castShadow = true;
        group.add(prong);
      });
      const hakiMat = new THREE.MeshStandardMaterial({
        color: 0x09050a,
        emissive: new THREE.Color(def.glowColor),
        emissiveIntensity: 1.85,
        roughness: 0.18,
        metalness: 0.85,
        transparent: true,
        opacity: 0,
      });
      const hakiOverlay = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.0, 0.1), hakiMat);
      hakiOverlay.position.set(0, 0.84, 0);
      hakiOverlay.visible = false;
      group.add(hakiOverlay);
      return { group, hakiOverlay, hakiMat };
    }
  } else if (isCane) {
    const caneGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.44, 12), hiltMat);
    caneGrip.position.set(0, -0.05, 0);
    group.add(caneGrip);
    [-0.18, -0.04, 0.1].forEach((ry) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.007, 6, 12), guardMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, ry, 0);
      group.add(ring);
    });
    if (swordId === 'soul_solid_frost' || swordId === 'brook_cane_classic') {
      const caneBall = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), guardMat);
      caneBall.position.set(0, -0.29, 0);
      group.add(caneBall);
    } else {
      const flatCap = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.04, 0.055, 10), guardMat);
      flatCap.position.set(0, -0.28, 0);
      group.add(flatCap);
    }
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.05, 12), guardMat);
    ferrule.position.set(0, 0.17, 0);
    group.add(ferrule);
  } else {
    const gripLen = isNodachi || isGreatsword ? 0.48 : 0.35;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.037, gripLen, 10), hiltMat);
    grip.position.set(0, -0.04 - (gripLen - 0.35) * 0.5, 0);
    group.add(grip);

    const wrapCount = isNodachi || isGreatsword ? 6 : 4;
    for (let w = 0; w < wrapCount; w++) {
      const wy = 0.09 - w * (gripLen / (wrapCount + 0.5));
      const wrap = new THREE.Mesh(
        new THREE.TorusGeometry(0.036, 0.008, 5, 8),
        swordId === 'yoru_nightfall' || swordId === 'wado_purity' || swordId === 'ame_no_habakiri'
          ? guardMat
          : edgeAccentMat,
      );
      wrap.rotation.x = Math.PI / 2 + 0.25;
      wrap.position.set(0, wy, 0);
      group.add(wrap);
    }

    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 10), guardMat);
    pommel.position.set(0, -0.23 - (gripLen - 0.35), 0);
    group.add(pommel);

    if (
      swordId === 'gryphon' ||
      swordId === 'ace_relic' ||
      swordId === 'kikoku_warden' ||
      swordId === 'raiu_bloodlust' ||
      swordId === 'red_emperor_eternal' ||
      swordId === 'garling_moon_saber' ||
      swordId === 'joyboy_dawn_blade'
    ) {
      const cord = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.16, 6), edgeAccentMat);
      cord.position.set(0, -0.33 - (gripLen - 0.35), 0);
      group.add(cord);
    }
  }

  // 2. Signature Guards per anime sword & style
  if (swordId === 'gryphon' || swordId === 'red_emperor_eternal' || swordId === 'garling_moon_saber') {
    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.11, 0.036, 16), guardMat);
    tsuba.position.set(0, 0.14, 0);
    group.add(tsuba);
    const bowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.14, 0.11),
      new THREE.Vector3(0, 0.02, 0.175),
      new THREE.Vector3(0, -0.18, 0.095),
      new THREE.Vector3(0, -0.23, 0),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(bowCurve, 14, 0.02, 6, false), guardMat));
    const habaki = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.065, 0.036), guardMat);
    habaki.position.set(0, 0.18, 0);
    group.add(habaki);
    if (swordId === 'red_emperor_eternal' || swordId === 'garling_moon_saber') {
      [-0.15, 0.15].forEach((wx) => {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.26, 5), guardMat);
        wing.position.set(wx, 0.19, 0);
        wing.rotation.z = wx > 0 ? -0.9 : 0.9;
        group.add(wing);
      });
    }
  } else if (swordId === 'ace_relic') {
    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.038, 16), guardMat);
    tsuba.position.set(0, 0.14, 0);
    group.add(tsuba);
    const prongCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.15, 0.125),
      new THREE.Vector3(0, 0.0, 0.175),
      new THREE.Vector3(0, -0.21, 0.09),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(prongCurve, 12, 0.022, 6, false), guardMat));
    [-0.115, 0.115].forEach((sx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.17, 6), guardMat);
      horn.position.set(sx, 0.21, 0);
      horn.rotation.z = sx > 0 ? -0.55 : 0.55;
      group.add(horn);
    });
  } else if (swordId === 'yoru_nightfall' || swordId === 's_hawk_cruciform') {
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.07, 0.09), guardMat);
    crossBar.position.set(0, 0.16, 0);
    group.add(crossBar);
    [-0.31, 0.31].forEach((cx) => {
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), guardMat);
      finial.position.set(cx, 0.16, 0);
      group.add(finial);
    });
    const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.062, 0), edgeAccentMat);
    centerGem.position.set(0, 0.16, 0.055);
    group.add(centerGem);
  } else if (isRapier) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 8, 18), guardMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.15, 0);
    group.add(ring);
    [-0.085, 0, 0.085].forEach((bx) => {
      const rib = new THREE.CatmullRomCurve3([
        new THREE.Vector3(bx, 0.14, 0.095),
        new THREE.Vector3(bx * 1.45, -0.02, 0.15),
        new THREE.Vector3(0, -0.22, 0),
      ]);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(rib, 8, 0.014, 6, false), guardMat));
    });
  } else if (isGreatsword) {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.065, 0.08), guardMat);
    cross.position.set(0, 0.16, 0);
    group.add(cross);
    const skull = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), edgeAccentMat);
    skull.position.set(0, 0.16, 0.05);
    group.add(skull);
  } else if (isSabre) {
    const cup = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      guardMat,
    );
    cup.rotation.x = Math.PI;
    cup.position.set(0, 0.14, 0);
    group.add(cup);
  } else if (swordId === 'kikoku_warden' || swordId === 'law_room_tact_blade') {
    const furMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95, metalness: 0.0 });
    const furRing = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.052, 10, 16), furMat);
    furRing.rotation.x = Math.PI / 2;
    furRing.position.set(0, 0.15, 0);
    group.add(furRing);
  } else if (isEnergy) {
    for (let i = 0; i < 4; i++) {
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.28, 4), edgeAccentMat);
      ray.position.set(0, 0.16, 0);
      ray.rotation.z = (i * Math.PI) / 2;
      group.add(ray);
    }
  } else if (!isPolearm && !isCane) {
    const tsuba = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.032, isTwin ? 6 : 16),
      guardMat,
    );
    tsuba.position.set(0, 0.14, 0);
    group.add(tsuba);
    const habaki = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.03), guardMat);
    habaki.position.set(0, 0.165, 0);
    group.add(habaki);
  }

  // 3. Unique Blade Geometries & Iconic Anime Details
  const bladeLen =
    isGreatsword || isNodachi || swordId === 'red_emperor_eternal' || swordId === 'joyboy_dawn_blade'
      ? 1.78
      : isEnergy || swordId === 'enma_hellblade' || isTwin
      ? 1.58
      : isPolearm
      ? 0.94
      : 1.42;

  const bladeWidth = isGreatsword
    ? 0.165
    : isPolearm
    ? 0.21
    : isRapier || isCane
    ? 0.056
    : inferredStyle === 'cutlass'
    ? 0.125
    : 0.092;

  const bladeShape = new THREE.Shape();
  if (isPolearm) {
    bladeShape.moveTo(-bladeWidth * 0.28, 0);
    bladeShape.lineTo(bladeWidth * 0.48, 0);
    bladeShape.quadraticCurveTo(bladeWidth * 1.25, bladeLen * 0.56, bladeWidth * 0.22, bladeLen);
    bladeShape.lineTo(-bladeWidth * 0.34, bladeLen * 0.76);
  } else if (isSabre || isGreatsword) {
    bladeShape.moveTo(-bladeWidth * 0.38, 0);
    bladeShape.lineTo(bladeWidth * 0.54, 0);
    bladeShape.quadraticCurveTo(bladeWidth * 0.95, bladeLen * 0.62, bladeWidth * 0.16, bladeLen);
    bladeShape.lineTo(-bladeWidth * 0.34, bladeLen * 0.87);
  } else if (isRapier || isCane) {
    bladeShape.moveTo(-bladeWidth * 0.45, 0);
    bladeShape.lineTo(bladeWidth * 0.45, 0);
    bladeShape.lineTo(bladeWidth * 0.26, bladeLen * 0.88);
    bladeShape.lineTo(0, bladeLen);
    bladeShape.lineTo(-bladeWidth * 0.26, bladeLen * 0.88);
  } else {
    bladeShape.moveTo(-bladeWidth * 0.42, 0);
    bladeShape.lineTo(bladeWidth * 0.46, 0);
    bladeShape.quadraticCurveTo(bladeWidth * 0.66, bladeLen * 0.56, bladeWidth * 0.2, bladeLen);
    bladeShape.lineTo(-bladeWidth * 0.38, bladeLen * 0.9);
  }
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: isGreatsword ? 0.028 : 0.02,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.009,
    bevelSegments: 2,
  });
  const baseY = isPolearm ? 0.33 : 0.15;
  bladeGeo.translate(0, baseY, isGreatsword ? -0.014 : -0.01);

  const bladeMesh = new THREE.Mesh(bladeGeo, bladeMat);
  bladeMesh.castShadow = true;
  group.add(bladeMesh);

  // Twinblade adds a secondary reversed rear blade jutting from the pommel!
  if (isTwin) {
    const rearBlade = new THREE.Mesh(bladeGeo, bladeMat);
    rearBlade.scale.set(0.8, 0.55, 0.9);
    rearBlade.rotation.z = Math.PI;
    rearBlade.position.set(0, -0.35, 0);
    group.add(rearBlade);
  }

  // Fuller groove on Sabres & Greatswords
  if (isSabre || isGreatsword) {
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.014, bladeLen * 0.72, 0.034), guardMat);
    fuller.position.set(-bladeWidth * 0.12, baseY + bladeLen * 0.4, 0);
    group.add(fuller);
  }

  // Serrated / sawtooth anime hamon teeth on cursed, sawblade, or legendary high-tier blades
  if (
    swordId === 'shusui_tempest' ||
    swordId === 'enma_hellblade' ||
    swordId === 'rail_breaker_reign' ||
    swordId === 'kiribachi_sawblade' ||
    swordId === 'ryuma_autumn_water' ||
    swordId === 'gorosei_shodai_nusjuro' ||
    def.rarity === 'Mythic'
  ) {
    const toothCount = 7;
    for (let tIdx = 0; tIdx < toothCount; tIdx++) {
      const ty = baseY + 0.14 + (tIdx / toothCount) * (bladeLen * 0.78);
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.085, 0.026), edgeAccentMat);
      tooth.position.set(bladeWidth * 0.42, ty, 0);
      tooth.rotation.z = 0.45;
      group.add(tooth);
    }
  } else {
    const hamon = new THREE.Mesh(new THREE.BoxGeometry(0.016, bladeLen * 0.86, 0.025), edgeAccentMat);
    hamon.position.set(bladeWidth * 0.38, baseY + bladeLen * 0.45, 0);
    group.add(hamon);
  }

  // Elemental energy core / frost spikes
  if (swordId === 'ice_saber_kuzan' || swordId === 'kuzan_glacial_partizan') {
    for (let s = 0; s < 5; s++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.18, 4), bladeMat);
      spike.position.set(-bladeWidth * 0.4, baseY + 0.22 + s * 0.24, 0);
      spike.rotation.z = 1.1;
      group.add(spike);
    }
  } else if (isEnergy) {
    const coreBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.038, bladeLen * 0.92, 8), edgeAccentMat);
    coreBeam.position.set(0, baseY + bladeLen * 0.46, 0);
    group.add(coreBeam);
  }

  const hakiMat = new THREE.MeshStandardMaterial({
    color: 0x09050a,
    emissive: new THREE.Color(def.glowColor),
    emissiveIntensity: 1.85,
    roughness: 0.18,
    metalness: 0.85,
    transparent: true,
    opacity: 0,
  });
  const hakiOverlay = new THREE.Mesh(bladeGeo.clone(), hakiMat);
  hakiOverlay.scale.set(1.32, 1.03, 1.7);
  hakiOverlay.visible = false;
  group.add(hakiOverlay);

  return { group, hakiOverlay, hakiMat };
}

/**
 * Builds progressively cooler, bespoke 3D Shanks cloak armor pieces across all 68 cloaks.
 * Always anchored cleanly to torso without distorting the trailing cape mesh.
 */
export function buildShanksArmorGroup(
  armorGroup: THREE.Group,
  coatMat: THREE.MeshStandardMaterial,
  trimMat: THREE.MeshStandardMaterial,
  armorId: ArmorId,
): void {
  while (armorGroup.children.length > 0) {
    const child = armorGroup.children.pop()!;
    disposeObject3D(child);
  }

  const def = ARMORS[armorId];
  coatMat.color.set(def.coatColor);
  coatMat.side = THREE.DoubleSide;
  coatMat.emissive.setHex(0x000000);
  coatMat.emissiveIntensity = 0;

  trimMat.color.set(def.trimColor);
  trimMat.emissive.set(def.auraColor ? def.auraColor : def.requiredLevel >= 35 ? def.trimColor : 0x000000);
  trimMat.emissiveIntensity = def.requiredLevel >= 45 ? 0.65 : def.requiredLevel >= 25 ? 0.35 : 0;

  const style = def.visualStyle ?? 'captain';
  const tier =
    def.requiredLevel >= 45 ? 4 : def.requiredLevel >= 25 ? 3 : def.requiredLevel >= 10 ? 2 : 1;

  const hasChestplate =
    style === 'brigandine' || style === 'viking' || style === 'sovereign' || armorId === 'emperor_mantle';
  const isTallCollar = tier >= 2 || style === 'admiral' || style === 'celestial' || style === 'sovereign';

  // 1. Upturned Captain's Collar behind the neck
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, isTallCollar ? 0.075 : 0.056, 8, 18, Math.PI * 1.34),
    coatMat,
  );
  collar.rotation.x = Math.PI / 2;
  collar.rotation.z = Math.PI * 0.83;
  collar.position.set(0, isTallCollar ? 0.78 : 0.75, -0.01);
  armorGroup.add(collar);

  // Inner metallic/glowing collar trim band for Lv 10+ cloaks
  if (tier >= 2) {
    const collarRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.255, 0.022, 6, 18, Math.PI * 1.25),
      trimMat,
    );
    collarRim.rotation.x = Math.PI / 2;
    collarRim.rotation.z = Math.PI * 0.875;
    collarRim.position.set(0, 0.83, -0.02);
    armorGroup.add(collarRim);
  }

  // 2. Sculpted draped shoulder mantle
  const shoulderMantle = new THREE.Mesh(
    new THREE.CylinderGeometry(
      hasChestplate ? 0.34 : 0.31,
      hasChestplate ? 0.47 : 0.44,
      tier >= 3 ? 0.19 : 0.16,
      20,
      1,
      true,
      Math.PI * 0.22,
      Math.PI * 1.56,
    ),
    coatMat,
  );
  shoulderMantle.position.set(0, 0.66, 0);
  shoulderMantle.castShadow = true;
  armorGroup.add(shoulderMantle);

  // Second tiered scalloped upper capelet on Tier 3+ cloaks
  if (tier >= 3) {
    const upperTier = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.51, 0.14, 20, 1, true, Math.PI * 0.34, Math.PI * 1.32),
      trimMat,
    );
    upperTier.position.set(0, 0.69, -0.03);
    armorGroup.add(upperTier);
  }

  // 3. Front coat lapels & golden clasps outside the shirt/cuirass
  const lapelX = hasChestplate ? 0.27 : 0.24;
  const lapelZ = hasChestplate ? 0.25 : 0.22;
  [-lapelX, lapelX].forEach((lx) => {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.6, 0.055), coatMat);
    lapel.position.set(lx, 0.37, lapelZ);
    lapel.rotation.y = lx > 0 ? 0.42 : -0.42;
    lapel.rotation.z = lx > 0 ? 0.04 : -0.04;
    armorGroup.add(lapel);

    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.045), trimMat);
    clasp.position.set(lx * 0.96, 0.58, lapelZ + 0.032);
    clasp.rotation.y = lx > 0 ? 0.42 : -0.42;
    armorGroup.add(clasp);
  });

  // Helper glowing aura material for high-tier cloaks
  const auraHex = def.auraColor || def.trimColor;
  const auraMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(auraHex),
    emissive: new THREE.Color(auraHex),
    emissiveIntensity: tier >= 4 ? 1.85 : 1.35,
    roughness: 0.18,
  });

  // 4. Preserve iconic bespoke armor flourishes + cooler visualStyle generators for all 68 cloaks
  if (armorId === 'east_blue_shirt') {
    const collarTie = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.04), trimMat);
    collarTie.position.set(0, 0.61, 0.255);
    armorGroup.add(collarTie);
  } else if (armorId === 'wind_scar_cape') {
    const scarMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.25,
      roughness: 0.25,
    });
    for (let i = -1; i <= 1; i++) {
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.42, 0.28), scarMat);
      ribbon.position.set(-0.28 + i * 0.065, 0.69, -0.02);
      ribbon.rotation.z = 0.42;
      armorGroup.add(ribbon);
    }
  } else if (style === 'sailor') {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.04), trimMat);
    tie.position.set(0, 0.6, 0.255);
    armorGroup.add(tie);
  } else if (style === 'scarf') {
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.046, 8, 18), trimMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, 0.72, 0.02);
    armorGroup.add(scarf);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.05), trimMat);
    tail.position.set(0.14, 0.54, 0.25);
    tail.rotation.z = -0.18;
    armorGroup.add(tail);
  } else if (style === 'epaulet') {
    [-0.39, 0.39].forEach((x) => {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.08, 0.23), trimMat);
      ep.position.set(x, 0.75, -0.01);
      armorGroup.add(ep);
    });
  } else if (style === 'duelist') {
    const brooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), auraMat);
    brooch.position.set(0, 0.6, 0.28);
    armorGroup.add(brooch);
    [-0.4, 0.4].forEach((x) => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.055, 0.28), coatMat);
      fin.rotation.z = x > 0 ? -0.25 : 0.25;
      fin.position.set(x, 0.75, -0.02);
      armorGroup.add(fin);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 4), trimMat);
      tip.rotation.z = x > 0 ? -1.1 : 1.1;
      tip.position.set(x * 1.18, 0.75, -0.02);
      armorGroup.add(tip);
    });
  } else if (style === 'captain') {
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.026, 6, 18, Math.PI * 0.85), trimMat);
    chain.rotation.z = Math.PI * 1.075;
    chain.position.set(0, 0.6, 0.26);
    armorGroup.add(chain);
    [-0.4, 0.4].forEach((x) => {
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.24, 5), trimMat);
      crest.rotation.z = x > 0 ? -1.15 : 1.15;
      crest.position.set(x, 0.75, 0);
      armorGroup.add(crest);
    });
  } else if (style === 'brigandine') {
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.25, metalness: 0.9 });
    const breastplate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.27, 0.52, 12), plateMat);
    breastplate.position.set(0, 0.43, 0.02);
    armorGroup.add(breastplate);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), auraMat);
    gem.position.set(0, 0.5, 0.31);
    armorGroup.add(gem);
    [-0.41, 0.41].forEach((x) => {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 10), plateMat);
      pauldron.scale.set(1.1, 0.85, 1.1);
      pauldron.position.set(x, 0.72, 0.02);
      armorGroup.add(pauldron);
      const trimBand = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 12), trimMat);
      trimBand.rotation.x = Math.PI / 2;
      trimBand.position.set(x, 0.68, 0.02);
      armorGroup.add(trimBand);
    });
  } else if (style === 'admiral') {
    [-0.42, 0.42].forEach((x) => {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.28), trimMat);
      ep.position.set(x, 0.78, 0);
      armorGroup.add(ep);
      const fringe = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.14, 8), trimMat);
      fringe.position.set(x * 1.16, 0.67, 0);
      armorGroup.add(fringe);
    });
    const goldCord = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.028, 6, 18), trimMat);
    goldCord.rotation.x = 0.55;
    goldCord.position.set(0, 0.49, 0.04);
    armorGroup.add(goldCord);
  } else if (style === 'viking') {
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.35, metalness: 0.78 });
    const cuirass = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.28, 0.54, 10), bronzeMat);
    cuirass.position.set(0, 0.43, 0.02);
    armorGroup.add(cuirass);
    const chestBand = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 6, 16), trimMat);
    chestBand.rotation.x = Math.PI / 2;
    chestBand.position.set(0, 0.55, 0.02);
    armorGroup.add(chestBand);
    // Fur shoulder ruff + curved horned pauldrons
    const furRuff = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.075, 8, 20, Math.PI * 1.2),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.92 }),
    );
    furRuff.rotation.x = Math.PI / 2;
    furRuff.rotation.z = Math.PI * 0.9;
    furRuff.position.set(0, 0.74, -0.02);
    armorGroup.add(furRuff);
    [-0.42, 0.42].forEach((x) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.36, 6), auraMat);
      horn.position.set(x * 1.18, 0.9, 0.02);
      horn.rotation.z = x > 0 ? -0.65 : 0.65;
      armorGroup.add(horn);
    });
  } else if (style === 'haki_lightning') {
    const arcRing = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.04, 6, 26, Math.PI * 1.4), auraMat);
    arcRing.rotation.z = -Math.PI * 0.2;
    arcRing.position.set(0, 0.84, -0.35);
    armorGroup.add(arcRing);
    [-0.44, 0.44].forEach((x) => {
      const bolt = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 5), auraMat);
      bolt.position.set(x, 0.86, -0.14);
      bolt.rotation.z = x > 0 ? -0.58 : 0.58;
      armorGroup.add(bolt);
    });
  } else if (style === 'winged') {
    [-0.43, 0.43].forEach((x) => {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.62, 4), auraMat);
      wing.rotation.z = x > 0 ? -1.05 : 1.05;
      wing.rotation.x = -0.35;
      wing.position.set(x * 1.14, 0.82, -0.17);
      armorGroup.add(wing);
      const subWing = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 4), trimMat);
      subWing.rotation.z = x > 0 ? -1.3 : 1.3;
      subWing.position.set(x * 1.18, 0.68, -0.18);
      armorGroup.add(subWing);
    });
  } else if (style === 'hagoromo') {
    // Floating anime Gear-5 / Sky-Cloud Hagoromo scarf arching gracefully behind Shanks' shoulders!
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: new THREE.Color(auraHex),
      emissiveIntensity: 0.45,
      roughness: 0.5,
    });
    const scarfArc = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.068, 10, 28, Math.PI * 1.38), cloudMat);
    scarfArc.rotation.z = -Math.PI * 0.19;
    scarfArc.position.set(0, 0.84, -0.32);
    armorGroup.add(scarfArc);
    [-0.48, 0.48].forEach((x) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), cloudMat);
      puff.position.set(x, 0.68, -0.12);
      armorGroup.add(puff);
    });
  } else if (style === 'celestial') {
    const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4, metalness: 0.35 });
    const collarMantle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.48, 0.11, 18, 1, true, Math.PI * 0.25, Math.PI * 1.5),
      ivoryMat,
    );
    collarMantle.position.set(0, 0.72, 0);
    armorGroup.add(collarMantle);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.042, 8, 30), auraMat);
    halo.position.set(0, 0.9, -0.35);
    armorGroup.add(halo);
    const royalChain = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.032, 6, 18, Math.PI * 0.8), trimMat);
    royalChain.rotation.z = Math.PI * 1.1;
    royalChain.position.set(0, 0.58, 0.26);
    armorGroup.add(royalChain);
  } else {
    // 'sovereign' — Apex Yonko / Laugh Tale Endgame Cloak: obsidian chest armor, dual glowing wings & sovereign halo!
    const obsMat = new THREE.MeshStandardMaterial({ color: 0x09050a, roughness: 0.2, metalness: 0.9 });
    const chestPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.28, 0.52, 12), obsMat);
    chestPlate.position.set(0, 0.44, 0.02);
    armorGroup.add(chestPlate);

    const crownHalo = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.055, 8, 32), auraMat);
    crownHalo.position.set(0, 0.92, -0.36);
    armorGroup.add(crownHalo);

    for (let s = 0; s < 5; s++) {
      const a = Math.PI * 0.2 + (s / 4) * Math.PI * 0.6;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.28, 5), trimMat);
      ray.position.set(Math.cos(a) * 0.74, 0.92 + Math.sin(a) * 0.74, -0.36);
      ray.rotation.z = a - Math.PI / 2;
      armorGroup.add(ray);
    }

    [-0.44, 0.44].forEach((x) => {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.68, 5), auraMat);
      wing.rotation.z = x > 0 ? -1.1 : 1.1;
      wing.rotation.x = -0.35;
      wing.position.set(x * 1.15, 0.85, -0.18);
      armorGroup.add(wing);
    });
  }
}

export function createShanksRig(textures: GameTextures, swordId: SwordId, armorId: ArmorId): ShanksRig {
  const root = new THREE.Group();
  const armorDef = ARMORS[armorId];

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.75),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6b89c, roughness: 0.65, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8, metalness: 0.02 });
  const sashMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.72, metalness: 0.05 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x4b3f35, roughness: 0.85, metalness: 0.02 });
  const coatMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(armorDef.coatColor),
    roughness: 0.62,
    metalness: 0.16,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(armorDef.trimColor),
    roughness: 0.25,
    metalness: 0.9,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45, metalness: 0.12 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.55, metalness: 0.1 });

  const makeLeg = (xOffset: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(xOffset, 0.88, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.36, 4, 8), pantsMat);
    thigh.position.y = -0.24;
    thigh.castShadow = true;
    legGroup.add(thigh);
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.34, 8), skinMat);
    calf.position.y = -0.58;
    calf.castShadow = true;
    legGroup.add(calf);
    const sandal = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.28), bootMat);
    sandal.position.set(0, -0.82, 0.04);
    sandal.castShadow = true;
    legGroup.add(sandal);
    return legGroup;
  };

  const leftLeg = makeLeg(-0.16);
  const rightLeg = makeLeg(0.16);
  bodyPivot.add(leftLeg, rightLeg);

  const torso = new THREE.Group();
  torso.position.set(0, 0.92, 0);
  bodyPivot.add(torso);

  const waistSash = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.22, 12), sashMat);
  waistSash.position.y = 0.08;
  waistSash.castShadow = true;
  torso.add(waistSash);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.23, 0.56, 12), shirtMat);
  chest.position.y = 0.42;
  chest.castShadow = true;
  torso.add(chest);

  const chestSkin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.24, 0.08), skinMat);
  chestSkin.position.set(0, 0.52, 0.21);
  torso.add(chestSkin);

  const pinnedSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.18, 4, 8), shirtMat);
  pinnedSleeve.position.set(-0.34, 0.52, 0.02);
  pinnedSleeve.rotation.z = -0.25;
  torso.add(pinnedSleeve);

  // Armor attachment group mounted directly to torso so chestplates, collar, and lapels stay locked to the body
  const armorGroup = new THREE.Group();
  torso.add(armorGroup);
  buildShanksArmorGroup(armorGroup, coatMat, trimMat, armorId);

  // Flowing back coat tucked neatly underneath the shoulder cap and pivoted behind the upper back
  const cape = new THREE.Group();
  cape.position.set(0, 0.68, -0.35);
  torso.add(cape);

  const coatTail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.56, 1.2, 18, 1, true, Math.PI * 0.58, Math.PI * 0.84),
    coatMat,
  );
  coatTail.position.set(0, -0.6, 0.35);
  coatTail.castShadow = true;
  cape.add(coatTail);

  const coatHemTrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.555, 0.565, 0.055, 18, 1, true, Math.PI * 0.58, Math.PI * 0.84),
    trimMat,
  );
  coatHemTrim.position.set(0, -1.175, 0.35);
  cape.add(coatHemTrim);

  const head = new THREE.Group();
  head.position.set(0, 0.82, 0.02);
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 14), skinMat);
  skull.position.y = 0.14;
  skull.castShadow = true;
  head.add(skull);

  const scarMat = new THREE.MeshBasicMaterial({ color: 0x7f1d1d });
  for (let i = -1; i <= 1; i++) {
    const scar = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.09, 0.02), scarMat);
    scar.position.set(-0.075 + i * 0.022, 0.16, 0.195);
    scar.rotation.z = -0.15;
    head.add(scar);
  }

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  [-0.075, 0.075].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.024, 0.02), eyeMat);
    eye.position.set(ex, 0.16, 0.196);
    head.add(eye);
  });

  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.225, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
    hairMat,
  );
  hairCrown.position.set(0, 0.17, -0.01);
  hairCrown.rotation.x = -0.18;
  head.add(hairCrown);

  for (let i = 0; i < 7; i++) {
    const angle = -1.2 + i * 0.4;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.24, 6), hairMat);
    spike.position.set(Math.sin(angle) * 0.18, 0.22, Math.cos(angle) * 0.14 - 0.05);
    spike.rotation.z = -Math.sin(angle) * 0.7;
    spike.rotation.x = -0.35;
    head.add(spike);
  }

  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(0.35, 0.62, 0.02);
  torso.add(rightShoulder);

  const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.26, 4, 8), shirtMat);
  upperArm.position.y = -0.16;
  upperArm.castShadow = true;
  rightShoulder.add(upperArm);

  const rightForearm = new THREE.Group();
  rightForearm.position.set(0, -0.34, 0);
  rightShoulder.add(rightForearm);

  const forearmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.24, 4, 8), skinMat);
  forearmMesh.position.y = -0.14;
  forearmMesh.castShadow = true;
  rightForearm.add(forearmMesh);

  const swordMount = new THREE.Group();
  swordMount.position.set(0, -0.3, 0.06);
  swordMount.rotation.x = Math.PI / 2;
  rightForearm.add(swordMount);

  const swordHandle = createSwordMesh(swordId);
  swordMount.add(swordHandle.group);

  const observationRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.38, 36),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  observationRing.rotation.x = -Math.PI / 2;
  observationRing.position.y = 0.05;
  observationRing.visible = false;
  root.add(observationRing);

  const armamentAura = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1.05, 32),
    new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  armamentAura.rotation.x = -Math.PI / 2;
  armamentAura.position.y = 0.04;
  armamentAura.visible = false;
  root.add(armamentAura);

  return {
    root,
    bodyPivot,
    torso,
    head,
    cape,
    armorGroup,
    coatMat,
    trimMat,
    rightShoulder,
    rightForearm,
    swordMount,
    leftLeg,
    rightLeg,
    observationRing,
    armamentAura,
    swordHandle,
  };
}

/**
 * 12 Composite 3D Enemy Models including Admirals (Akainu, Kizaru, Fujitora),
 * Five Elders / Gorosei (Saturn, Nusjuro), Pacifista, Vice Admiral, and Yonko Boss.
 */
export function createEnemyRig(archetype: EnemyArchetype, textures: GameTextures, scale: number): EnemyRig {
  const root = new THREE.Group();
  const bodyMaterials: THREE.MeshStandardMaterial[] = [];

  const trackMat = (mat: THREE.MeshStandardMaterial) => {
    bodyMaterials.push(mat);
    return mat;
  };

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.65 * scale, 1.65 * scale),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  const bodyPivot = new THREE.Group();
  bodyPivot.scale.setScalar(scale);
  root.add(bodyPivot);

  const palette: Record<EnemyArchetype, { primary: number; secondary: number; accent: number; weapon: number }> = {
    marine_seaman: { primary: 0xe2e8f0, secondary: 0x1d4ed8, accent: 0x94a3b8, weapon: 0xcbd5e1 },
    pirate_duelist: { primary: 0x334155, secondary: 0x7c2d12, accent: 0xf59e0b, weapon: 0xe2e8f0 },
    armored_commander: { primary: 0x475569, secondary: 0x1e293b, accent: 0xeab308, weapon: 0x94a3b8 },
    pacifista_cyborg: { primary: 0x27272a, secondary: 0x991b1b, accent: 0xfbbf24, weapon: 0xef4444 },
    haki_enforcer: { primary: 0x18181b, secondary: 0x7f1d1d, accent: 0xef4444, weapon: 0x0f172a },
    vice_admiral: { primary: 0x1e293b, secondary: 0xf8fafc, accent: 0xf59e0b, weapon: 0xe2e8f0 },
    admiral_kizaru: { primary: 0xeab308, secondary: 0xf8fafc, accent: 0xfef08a, weapon: 0xfde047 },
    admiral_fujitora: { primary: 0x581c87, secondary: 0xf8fafc, accent: 0xa855f7, weapon: 0x3b0764 },
    admiral_akainu: { primary: 0x991b1b, secondary: 0xf8fafc, accent: 0xf97316, weapon: 0xea580c },
    gorosei_saturn: { primary: 0x18181b, secondary: 0x4c1d95, accent: 0xc084fc, weapon: 0x3b0764 },
    gorosei_nusjuro: { primary: 0x0f172a, secondary: 0xe2e8f0, accent: 0x38bdf8, weapon: 0xf1f5f9 },
    emperor_boss: { primary: 0x1e1b4b, secondary: 0x991b1b, accent: 0xfbbf24, weapon: 0x090d16 },
  };
  const colors = palette[archetype];

  const primaryMat = trackMat(new THREE.MeshStandardMaterial({ color: colors.primary, roughness: 0.65, metalness: 0.14 }));
  const secondaryMat = trackMat(new THREE.MeshStandardMaterial({ color: colors.secondary, roughness: 0.52, metalness: 0.25 }));
  const accentMat = trackMat(new THREE.MeshStandardMaterial({ color: colors.accent, roughness: 0.25, metalness: 0.82 }));
  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd6a88c, roughness: 0.65, metalness: 0.02 }));
  const weaponMat = trackMat(new THREE.MeshStandardMaterial({ color: colors.weapon, roughness: 0.2, metalness: 0.88 }));

  const makeLeg = (x: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.85, 0);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.52, 4, 8), secondaryMat);
    mesh.position.y = -0.38;
    mesh.castShadow = true;
    leg.add(mesh);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.26), primaryMat);
    boot.position.set(0, -0.78, 0.04);
    leg.add(boot);
    return leg;
  };
  const leftLeg = makeLeg(-0.17);
  const rightLeg = makeLeg(0.17);
  bodyPivot.add(leftLeg, rightLeg);

  const torsoWidthTop = archetype === 'pacifista_cyborg' || archetype === 'gorosei_saturn' ? 0.36 : 0.29;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(torsoWidthTop, 0.23, 0.7, 10), primaryMat);
  torso.position.y = 1.24;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), skinMat);
  head.position.y = 1.78;
  head.castShadow = true;
  bodyPivot.add(head);

  const addJusticeCoat = (coatColor: number, epauletColor: number) => {
    const coatM = trackMat(new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.55, metalness: 0.1 }));
    const epM = trackMat(new THREE.MeshStandardMaterial({ color: epauletColor, roughness: 0.25, metalness: 0.9 }));
    const coat = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.26, 0.08), coatM);
    coat.position.set(0, 1.04, -0.26);
    coat.rotation.x = 0.18;
    coat.castShadow = true;
    bodyPivot.add(coat);
    [-0.38, 0.38].forEach((ex) => {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.24), epM);
      ep.position.set(ex, 1.62, -0.02);
      bodyPivot.add(ep);
    });
  };

  if (archetype === 'marine_seaman') {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.12, 12), primaryMat);
    cap.position.y = 1.92;
    bodyPivot.add(cap);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.14), secondaryMat);
    visor.position.set(0, 1.86, 0.18);
    bodyPivot.add(visor);
  } else if (archetype === 'pirate_duelist') {
    const bandana = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.1, 12), secondaryMat);
    bandana.position.y = 1.86;
    bodyPivot.add(bandana);
  } else if (archetype === 'armored_commander' || archetype === 'haki_enforcer') {
    [-0.36, 0.36].forEach((px) => {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), accentMat);
      pauldron.position.set(px, 1.56, 0);
      bodyPivot.add(pauldron);
    });
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 0.24, 10), secondaryMat);
    helm.position.y = 1.84;
    bodyPivot.add(helm);
  } else if (archetype === 'pacifista_cyborg') {
    // Bear ears + glowing laser chest core + dark visor
    [-0.14, 0.14].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), primaryMat);
      ear.position.set(ex, 1.98, 0);
      bodyPivot.add(ear);
    });
    const laserVisor = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.06, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    laserVisor.position.set(0, 1.8, 0.19);
    bodyPivot.add(laserVisor);
    const chestCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    );
    chestCore.position.set(0, 1.35, 0.3);
    bodyPivot.add(chestCore);
  } else if (archetype === 'vice_admiral') {
    addJusticeCoat(0xf8fafc, 0xf59e0b);
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.14, 10), primaryMat);
    helm.position.y = 1.92;
    bodyPivot.add(helm);
  } else if (archetype === 'admiral_kizaru') {
    addJusticeCoat(0xf8fafc, 0xfacc15);
    const shades = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.065, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    );
    shades.position.set(0, 1.81, 0.19);
    bodyPivot.add(shades);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.05), accentMat);
    tie.position.set(0, 1.34, 0.26);
    bodyPivot.add(tie);
  } else if (archetype === 'admiral_fujitora') {
    addJusticeCoat(0xf8fafc, 0x9333ea);
    const blindfold = new THREE.Mesh(
      new THREE.CylinderGeometry(0.205, 0.205, 0.07, 12),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
    );
    blindfold.position.y = 1.8;
    bodyPivot.add(blindfold);
    // Orbiting purple gravity boulders!
    [-0.55, 0.55].forEach((gx) => {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), accentMat);
      rock.position.set(gx, 1.9, -0.15);
      bodyPivot.add(rock);
    });
  } else if (archetype === 'admiral_akainu') {
    addJusticeCoat(0xf8fafc, 0xf97316);
    const marineCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 0.12, 12), secondaryMat);
    marineCap.position.y = 1.93;
    bodyPivot.add(marineCap);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.15), primaryMat);
    visor.position.set(0, 1.87, 0.18);
    bodyPivot.add(visor);
  } else if (archetype === 'gorosei_saturn') {
    // Giant Ushi-Oni horns + dark cloud hagoromo scarf + white elder beard
    [-0.2, 0.2].forEach((hx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.48, 8), accentMat);
      horn.position.set(hx, 2.02, 0.02);
      horn.rotation.z = hx > 0 ? -0.55 : 0.55;
      bodyPivot.add(horn);
    });
    const hagoromo = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.1, 8, 22),
      new THREE.MeshBasicMaterial({ color: 0x1e1b4b }),
    );
    hagoromo.position.set(0, 1.56, -0.1);
    bodyPivot.add(hagoromo);
    const beard = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.34, 7),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9 }),
    );
    beard.rotation.x = Math.PI;
    beard.position.set(0, 1.58, 0.18);
    bodyPivot.add(beard);
  } else if (archetype === 'gorosei_nusjuro') {
    // Bald skeletal-elder in dark kimono + round spectacles + spectral icy Yokai aura ring
    const glasses = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.06, 0.06),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }),
    );
    glasses.position.set(0, 1.8, 0.19);
    bodyPivot.add(glasses);
    const yokaiScarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.08, 8, 22),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    yokaiScarf.position.set(0, 1.54, -0.08);
    bodyPivot.add(yokaiScarf);
  } else if (archetype === 'emperor_boss') {
    [-0.18, 0.18].forEach((hx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.38, 8), accentMat);
      horn.position.set(hx, 1.98, 0);
      horn.rotation.z = hx > 0 ? -0.4 : 0.4;
      bodyPivot.add(horn);
    });
    addJusticeCoat(0x7f1d1d, 0xfbbf24);
  }

  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.46, 4, 8), primaryMat);
  leftArm.position.set(-0.37, 1.28, 0);
  leftArm.rotation.z = 0.16;
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.37, 1.5, 0);
  bodyPivot.add(rightArm);

  const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.46, 4, 8), primaryMat);
  armMesh.position.y = -0.24;
  rightArm.add(armMesh);

  if (archetype === 'admiral_akainu') {
    // Akainu's colossal glowing Magma Fist!
    const magmaMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    const magmaFist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), magmaMat);
    magmaFist.position.set(0, -0.56, 0.1);
    rightArm.add(magmaFist);
  } else if (archetype === 'pacifista_cyborg') {
    const emitter = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    emitter.position.set(0, -0.54, 0.08);
    rightArm.add(emitter);
  } else {
    const weaponLen =
      archetype === 'gorosei_nusjuro' || archetype === 'emperor_boss'
        ? 1.65
        : archetype === 'admiral_kizaru' || archetype === 'admiral_fujitora'
        ? 1.4
        : archetype === 'armored_commander' || archetype === 'vice_admiral'
        ? 1.25
        : 0.95;
    const wMat =
      archetype === 'admiral_kizaru' || archetype === 'gorosei_nusjuro'
        ? new THREE.MeshBasicMaterial({ color: colors.weapon })
        : weaponMat;
    const weaponBlade = new THREE.Mesh(new THREE.BoxGeometry(0.08, weaponLen, 0.14), wMat);
    weaponBlade.position.set(0, -0.5, weaponLen * 0.48);
    weaponBlade.rotation.x = Math.PI / 2;
    weaponBlade.castShadow = true;
    rightArm.add(weaponBlade);
  }

  const teleRing = new THREE.Mesh(
    new THREE.RingGeometry(0.75 * scale, 0.95 * scale, 28),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  teleRing.rotation.x = -Math.PI / 2;
  teleRing.position.y = 0.04;
  teleRing.visible = false;
  root.add(teleRing);

  const stunRing = new THREE.Mesh(
    new THREE.RingGeometry(0.45 * scale, 0.58 * scale, 20),
    new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  stunRing.rotation.x = -Math.PI / 2;
  stunRing.position.y = 2.15 * scale;
  stunRing.visible = false;
  root.add(stunRing);

  const armorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62 * scale, 0.72 * scale, 24),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  armorRing.rotation.x = -Math.PI / 2;
  armorRing.position.y = 0.035;
  armorRing.visible = false;
  root.add(armorRing);

  return {
    root,
    bodyPivot,
    rightArm,
    leftLeg,
    rightLeg,
    telegraphRing: teleRing,
    stunRing,
    armorRing,
    bodyMaterials,
  };
}

export function createTreasureChestMesh(): THREE.Group {
  const chest = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3a1e, roughness: 0.78, metalness: 0.08 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.25,
    metalness: 0.9,
    emissive: 0x92400e,
    emissiveIntensity: 0.35,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.52, 0.72), woodMat);
  base.position.y = 0.26;
  base.castShadow = true;
  chest.add(base);

  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 1.05, 12, 1, false, 0, Math.PI),
    woodMat,
  );
  lid.rotation.z = Math.PI / 2;
  lid.position.y = 0.52;
  lid.castShadow = true;
  chest.add(lid);

  const trim1 = new THREE.Mesh(new THREE.BoxGeometry(1.09, 0.08, 0.76), goldMat);
  trim1.position.y = 0.5;
  chest.add(trim1);

  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.08), goldMat);
  lock.position.set(0, 0.45, 0.38);
  chest.add(lock);

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.65, 3.2, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beacon.position.y = 1.6;
  chest.add(beacon);

  return chest;
}

export const ARENA_RADIUS = 22.5;

export function createArenaEnvironment(
  scene: THREE.Scene,
  textures: GameTextures,
): ArenaHandles {
  const braziers: THREE.PointLight[] = [];

  const oceanGeo = new THREE.PlaneGeometry(340, 340);
  const oceanMat = new THREE.MeshStandardMaterial({
    map: textures.oceanWater,
    color: 0x0c3454,
    roughness: 0.22,
    metalness: 0.45,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.y = -1.65;
  oceanMesh.receiveShadow = true;
  scene.add(oceanMesh);

  const sandIsland = new THREE.Mesh(
    new THREE.CylinderGeometry(ARENA_RADIUS + 4.5, ARENA_RADIUS + 8.5, 1.9, 48),
    new THREE.MeshStandardMaterial({
      map: textures.sandTexture,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );
  sandIsland.position.y = -1.1;
  sandIsland.receiveShadow = true;
  scene.add(sandIsland);

  const plazaMat = new THREE.MeshStandardMaterial({
    map: textures.stoneFloor,
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.08,
  });
  const plaza = new THREE.Mesh(
    new THREE.CylinderGeometry(ARENA_RADIUS, ARENA_RADIUS + 1.2, 0.85, 48),
    plazaMat,
  );
  plaza.position.y = -0.425;
  plaza.receiveShadow = true;
  scene.add(plaza);

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: 0x450a0a,
    emissiveIntensity: 0.65,
    roughness: 0.5,
    metalness: 0.4,
  });
  const arenaBorderRing = new THREE.Mesh(
    new THREE.RingGeometry(ARENA_RADIUS - 0.55, ARENA_RADIUS - 0.15, 64),
    ringMat,
  );
  arenaBorderRing.rotation.x = -Math.PI / 2;
  arenaBorderRing.position.y = 0.02;
  scene.add(arenaBorderRing);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.08 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.85 });
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 2.2,
    roughness: 0.3,
  });

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(angle) * (ARENA_RADIUS + 0.5);
    const pz = Math.sin(angle) * (ARENA_RADIUS + 0.5);

    const pillar = new THREE.Group();
    pillar.position.set(px, 0, pz);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.7, 1.7), stoneMat);
    plinth.position.y = 0.35;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    pillar.add(plinth);

    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 2.4, 8), stoneMat);
    column.position.y = 1.9;
    column.castShadow = true;
    pillar.add(column);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.35, 0.42, 8), ironMat);
    bowl.position.y = 3.25;
    pillar.add(bowl);

    const fire = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), emberMat);
    fire.position.y = 3.55;
    pillar.add(fire);

    if (i % 2 === 0) {
      const pLight = new THREE.PointLight(0xf97316, 4.5, 15, 1.8);
      pLight.position.set(px, 3.8, pz);
      scene.add(pLight);
      braziers.push(pLight);
    }

    scene.add(pillar);
  }

  const rockGeo = new THREE.DodecahedronGeometry(1.4, 1);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.9, metalness: 0.05 });
  const rockCount = 28;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < rockCount; i++) {
    const a = (i / rockCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.15;
    const dist = ARENA_RADIUS + 5.2 + Math.random() * 14;
    dummy.position.set(Math.cos(a) * dist, -1.2 + Math.random() * 1.4, Math.sin(a) * dist);
    dummy.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
    const s = 0.9 + Math.random() * 2.2;
    dummy.scale.set(s * 1.2, s * (0.7 + Math.random() * 0.9), s);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
    rockInst.setColorAt(i, new THREE.Color().setHSL(0.6, 0.08, 0.22 + Math.random() * 0.12));
  }
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  scene.add(rockInst);

  const ship = new THREE.Group();
  ship.position.set(-34, -1.4, -44);
  ship.rotation.y = 0.55;

  const hullMat = new THREE.MeshStandardMaterial({ color: 0x452719, roughness: 0.85, metalness: 0.05 });
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9, metalness: 0.0 });
  const redTrimMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65, metalness: 0.1 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(6.5, 3.8, 18), hullMat);
  hull.position.y = 1.5;
  ship.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(3.2, 6, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.z = Math.PI / 4;
  bow.position.set(0, 1.7, 11.5);
  ship.add(bow);

  [-4, 3.5].forEach((mz, idx) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 15 - idx * 2, 8), hullMat);
    mast.position.set(0, 9.5, mz);
    ship.add(mast);

    const sail = new THREE.Mesh(new THREE.BoxGeometry(8 - idx * 1.5, 6.2, 0.18), sailMat);
    sail.position.set(0, 10.2, mz + 0.35);
    ship.add(sail);

    const flag = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 0.1), redTrimMat);
    flag.position.set(1.3, 16 - idx * 2, mz);
    ship.add(flag);
  });
  scene.add(ship);

  return { oceanMesh, oceanMat, plazaMat, ringMat, emberMat, braziers };
}

/**
 * Sculpted 3D Gryphon manifestation forged in thick black-and-red Conqueror's Haki
 * for Divine Departure (Kamusari) and awakened Gryphon strikes.
 */
export function createGryphonProjectileMesh(radius: number, accentHex: number): THREE.Group {
  const gryphon = new THREE.Group();
  const scale = Math.max(1.05, radius * 0.45);
  gryphon.scale.setScalar(scale);

  const blackCoreMat = new THREE.MeshBasicMaterial({
    color: 0x080409,
    side: THREE.DoubleSide,
  });
  const crimsonMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.94,
    side: THREE.DoubleSide,
  });
  const goldEyeMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
  });

  const torso = new THREE.Mesh(new THREE.ConeGeometry(0.68, 2.3, 10), blackCoreMat);
  torso.rotation.x = Math.PI / 2;
  torso.position.set(0, 0, -0.15);
  gryphon.add(torso);

  const torsoAura = new THREE.Mesh(new THREE.ConeGeometry(0.86, 2.55, 10), crimsonMat);
  torsoAura.rotation.x = Math.PI / 2;
  torsoAura.position.set(0, 0, -0.2);
  gryphon.add(torsoAura);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), blackCoreMat);
  head.scale.set(0.9, 1.0, 1.35);
  head.position.set(0, 0.35, 1.05);
  gryphon.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 6), crimsonMat);
  beak.rotation.x = Math.PI * 0.62;
  beak.position.set(0, 0.22, 1.68);
  gryphon.add(beak);

  [-0.22, 0, 0.22].forEach((ox, idx) => {
    const crest = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.78, 5),
      idx === 1 ? blackCoreMat : crimsonMat,
    );
    crest.rotation.x = -Math.PI * 0.36;
    crest.rotation.z = -ox * 0.9;
    crest.position.set(ox, 0.68, 0.65);
    gryphon.add(crest);
  });

  [-0.22, 0.22].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.18), goldEyeMat);
    eye.position.set(ex, 0.46, 1.25);
    eye.rotation.y = ex > 0 ? -0.35 : 0.35;
    gryphon.add(eye);
  });

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.35);
  wingShape.quadraticCurveTo(1.2, 1.35, 2.85, 0.65);
  wingShape.lineTo(2.45, 0.1);
  wingShape.lineTo(2.9, -0.15);
  wingShape.lineTo(2.0, -0.55);
  wingShape.lineTo(2.35, -0.92);
  wingShape.lineTo(1.25, -0.95);
  wingShape.lineTo(0.25, -0.65);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });

  const rightWingOuter = new THREE.Mesh(wingGeo, crimsonMat);
  rightWingOuter.rotation.x = Math.PI / 2;
  rightWingOuter.rotation.z = -0.25;
  rightWingOuter.position.set(0.18, 0.12, 0.35);
  gryphon.add(rightWingOuter);

  const rightWingCore = new THREE.Mesh(wingGeo, blackCoreMat);
  rightWingCore.scale.set(0.84, 0.84, 1.25);
  rightWingCore.rotation.x = Math.PI / 2;
  rightWingCore.rotation.z = -0.25;
  rightWingCore.position.set(0.18, 0.14, 0.32);
  gryphon.add(rightWingCore);

  const leftWingOuter = new THREE.Mesh(wingGeo, crimsonMat);
  leftWingOuter.scale.set(-1, 1, 1);
  leftWingOuter.rotation.x = Math.PI / 2;
  leftWingOuter.rotation.z = 0.25;
  leftWingOuter.position.set(-0.18, 0.12, 0.35);
  gryphon.add(leftWingOuter);

  const leftWingCore = new THREE.Mesh(wingGeo, blackCoreMat);
  leftWingCore.scale.set(-0.84, 0.84, 1.25);
  leftWingCore.rotation.x = Math.PI / 2;
  leftWingCore.rotation.z = 0.25;
  leftWingCore.position.set(-0.18, 0.14, 0.32);
  gryphon.add(leftWingCore);

  const frontArc = new THREE.Mesh(
    new THREE.TorusGeometry(1.75, 0.24, 8, 28, Math.PI * 0.9),
    crimsonMat,
  );
  frontArc.rotation.x = Math.PI / 2;
  frontArc.rotation.z = -Math.PI * 0.45;
  frontArc.position.set(0, -0.05, 0.55);
  gryphon.add(frontArc);

  const innerArc = new THREE.Mesh(
    new THREE.TorusGeometry(1.62, 0.14, 8, 24, Math.PI * 0.85),
    blackCoreMat,
  );
  innerArc.rotation.x = Math.PI / 2;
  innerArc.rotation.z = -Math.PI * 0.425;
  innerArc.position.set(0, -0.03, 0.52);
  gryphon.add(innerArc);

  return gryphon;
}

/**
 * Gol D. Roger's Pirate King Divine Departure (Kamusari) projectile:
 * Pure colossal crimson-gold Haoshoku crescent slash shockwave with tearing lightning spikes —
 * distinctly NOT Gryphon-shaped.
 */
export function createRogerKamusariMesh(radius: number, accentHex: number): THREE.Group {
  const wave = new THREE.Group();
  const r = Math.max(2.1, radius * 0.95);

  const goldMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
  });
  const crimsonMat = new THREE.MeshBasicMaterial({
    color: 0xdc2626,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
  const blackMat = new THREE.MeshBasicMaterial({
    color: 0x070409,
    side: THREE.DoubleSide,
  });

  // Main thick sculpted horizontal Pirate King Kamusari crescent blade
  const crescentShape = new THREE.Shape();
  const segs = 22;
  for (let i = 0; i <= segs; i++) {
    const a = THREE.MathUtils.lerp(-Math.PI * 0.48, Math.PI * 0.48, i / segs);
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) crescentShape.moveTo(px, py);
    else crescentShape.lineTo(px, py);
  }
  for (let i = segs; i >= 0; i--) {
    const t = i / segs;
    const a = THREE.MathUtils.lerp(-Math.PI * 0.48, Math.PI * 0.48, t);
    const innerR = THREE.MathUtils.lerp(r * 0.96, r * 0.42, Math.sin(t * Math.PI));
    crescentShape.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
  }
  crescentShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(crescentShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, 0, -0.14);

  const primaryArc = new THREE.Mesh(bladeGeo, crimsonMat);
  primaryArc.rotation.x = Math.PI / 2;
  primaryArc.rotation.z = -Math.PI / 2;
  wave.add(primaryArc);

  // Secondary slightly tilted golden Conqueror edge arc (cross-cut Pirate King slash)
  const goldArc = new THREE.Mesh(bladeGeo, goldMat);
  goldArc.scale.set(1.06, 1.06, 0.72);
  goldArc.rotation.x = Math.PI / 2 + 0.24;
  goldArc.rotation.z = -Math.PI / 2;
  wave.add(goldArc);

  // Inner black-core lightning rib
  const blackCore = new THREE.Mesh(
    new THREE.TorusGeometry(r * 0.86, 0.2, 8, 28, Math.PI * 0.9),
    blackMat,
  );
  blackCore.rotation.x = Math.PI / 2;
  blackCore.rotation.z = -Math.PI * 0.45;
  wave.add(blackCore);

  // Trailing shockwave wake bars (pure slash energy, zero wings/head)
  [-1.2, 0, 1.2].forEach((ox) => {
    const streak = new THREE.Mesh(new THREE.ConeGeometry(0.18, 2.2, 5), goldMat);
    streak.rotation.x = -Math.PI / 2;
    streak.position.set(ox, 0.08, -0.55);
    wave.add(streak);
  });

  return wave;
}
