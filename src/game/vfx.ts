import * as THREE from 'three';
import { ActiveSkillId, EnemyArchetype, SwordId } from './types';
import { disposeObject3D } from './models';

export interface CustomVfxInstance {
  group: THREE.Group;
  mats: THREE.MeshBasicMaterial[];
  life: number;
  maxLife: number;
  update: (t: number, dt: number) => void;
}

function makeMat(
  mats: THREE.MeshBasicMaterial[],
  color: number,
  opacity = 0.9,
  doubleSide = true,
): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    depthWrite: false,
  });
  mats.push(mat);
  return mat;
}

export function updateCustomVfxList(scene: THREE.Scene, list: CustomVfxInstance[], dt: number): void {
  for (let i = list.length - 1; i >= 0; i--) {
    const v = list[i];
    v.life -= dt;
    const t = Math.min(1, Math.max(0, 1 - v.life / v.maxLife));
    v.update(t, dt);
    if (v.life <= 0) {
      scene.remove(v.group);
      disposeObject3D(v.group);
      list.splice(i, 1);
    }
  }
}

/**
 * Spawns bespoke multi-part 3D VFX tailored to the exact name & theme of each Haki or Sword Skill.
 */
export function spawnUniqueSkillSignatureVfx(
  scene: THREE.Scene,
  list: CustomVfxInstance[],
  skillKey: ActiveSkillId | SwordId,
  origin: THREE.Vector3,
  aimYaw: number,
  range: number,
  colorHex: number,
): void {
  const group = new THREE.Group();
  const mats: THREE.MeshBasicMaterial[] = [];
  group.position.copy(origin);
  group.rotation.y = aimYaw;

  const blackHex = 0x070409;
  let duration = 0.65;
  let updateFn: (t: number, dt: number) => void = (t) => {
    const fade = 1 - t;
    for (const m of mats) m.opacity = fade * 0.9;
  };

  // ==================== CONQUEROR'S HAKI ====================
  if (skillKey === 'conqueror' || skillKey === 'conquerors_roar' || skillKey === 'absolute_sovereign') {
    const isSov = skillKey === 'absolute_sovereign';
    const isRoar = skillKey === 'conquerors_roar';
    duration = isSov ? 1.05 : isRoar ? 0.85 : 0.72;

    const domeMat = makeMat(mats, colorHex, 0.36);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
      domeMat,
    );
    group.add(dome);

    const blackDomeMat = makeMat(mats, blackHex, 0.56);
    const blackDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.88, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      blackDomeMat,
    );
    group.add(blackDome);

    // Radial Haoshoku shock spikes bursting around perimeter
    const spikeMat = makeMat(mats, colorHex, 0.88);
    const spikeCount = isSov ? 12 : 8;
    const spikes: THREE.Mesh[] = [];
    for (let i = 0; i < spikeCount; i++) {
      const a = (i / spikeCount) * Math.PI * 2;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.8, 5), spikeMat);
      sp.position.set(Math.cos(a) * 1.6, 0.45, Math.sin(a) * 1.6);
      sp.rotation.z = -Math.cos(a) * 0.9;
      sp.rotation.x = Math.sin(a) * 0.9;
      group.add(sp);
      spikes.push(sp);
    }

    const roarRings: THREE.Mesh[] = [];
    if (isRoar || isSov) {
      for (let r = 0; r < 3; r++) {
        const ringMat = makeMat(mats, r % 2 === 0 ? colorHex : blackHex, 0.88);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4 + r * 0.55, 0.14, 8, 32), ringMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.4 + r * 0.7;
        group.add(ring);
        roarRings.push(ring);
      }
    }

    let halo: THREE.Mesh | null = null;
    if (isSov) {
      // Imperial Sovereign Crown Halo + golden judgment pillars hovering above Shanks
      const crownMat = makeMat(mats, 0xfbbf24, 0.95);
      halo = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.18, 8, 36), crownMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 4.4;
      group.add(halo);
      for (let s = 0; s < 10; s++) {
        const a = (s / 10) * Math.PI * 2;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.35, 5), crownMat);
        spire.position.set(Math.cos(a) * 2.4, 5.1, Math.sin(a) * 2.4);
        group.add(spire);
      }
    }

    const maxScale = Math.max(4.5, range * 0.78);
    updateFn = (t, dt) => {
      const ease = 1 - Math.pow(1 - t, 2.4);
      dome.scale.setScalar(1 + ease * maxScale);
      blackDome.scale.setScalar(0.9 + ease * maxScale * 0.92);
      for (let i = 0; i < spikes.length; i++) {
        const a = (i / spikes.length) * Math.PI * 2;
        const r = 1.6 + ease * maxScale * 0.85;
        spikes[i].position.set(Math.cos(a) * r, 0.45 + ease * 0.4, Math.sin(a) * r);
      }
      for (let i = 0; i < roarRings.length; i++) {
        roarRings[i].scale.setScalar(1 + ease * (maxScale * 0.45 + i * 0.4));
        roarRings[i].position.y = 0.4 + i * 0.7 + ease * 1.8;
      }
      if (halo) halo.rotation.z += dt * 3;
      domeMat.opacity = (1 - t) * 0.36;
      blackDomeMat.opacity = (1 - t) * 0.54;
      spikeMat.opacity = (1 - t) * 0.88;
      for (let i = 3; i < mats.length; i++) mats[i].opacity = (1 - t) * 0.92;
      group.rotation.y += dt * 1.4;
    };
  } else if (skillKey === 'intimidating_glare') {
    // Twin crimson-black gaze beams + pulsing fear rings surging down the cone
    duration = 0.62;
    const beamMat = makeMat(mats, 0xef4444, 0.95);
    const coreMat = makeMat(mats, blackHex, 0.92);
    const waveMat = makeMat(mats, 0xf87171, 0.85);
    [-0.28, 0.28].forEach((ox) => {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.62, range, 10), beamMat);
      beam.rotation.x = Math.PI / 2;
      beam.position.set(ox, 1.75, range * 0.5);
      group.add(beam);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.28, range, 8), coreMat);
      core.rotation.x = Math.PI / 2;
      core.position.set(ox, 1.75, range * 0.5);
      group.add(core);
    });
    const pulseRings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9 + i * 0.55, 0.1, 8, 24), waveMat);
      ring.position.set(0, 1.65, 2.2 + i * 2.4);
      group.add(ring);
      pulseRings.push(ring);
    }
    updateFn = (t) => {
      const s = 1 + t * 0.42;
      group.scale.set(s, 1 - t * 0.22, 1);
      for (let i = 0; i < pulseRings.length; i++) {
        pulseRings[i].position.z = 1.8 + t * (range * 0.72) + i * 1.6;
        pulseRings[i].scale.setScalar(1 + t * 0.8);
      }
      beamMat.opacity = (1 - t) * 0.94;
      coreMat.opacity = (1 - t) * 0.9;
      waveMat.opacity = (1 - t) * 0.84;
    };
  } else if (skillKey === 'kings_pressure') {
    // Swirling levitated obsidian boulders + crushing gravity slam & crimson domain ring
    duration = 1.15;
    const ringMat = makeMat(mats, 0xdc2626, 0.88);
    const stoneMat = makeMat(mats, blackHex, 0.94);
    const edgeMat = makeMat(mats, 0xf43f5e, 0.85);
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(range * 0.58, 0.18, 8, 36), ringMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.4;
    const innerRing = new THREE.Mesh(new THREE.RingGeometry(range * 0.42, range * 0.52, 32), edgeMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.12;
    group.add(outerRing, innerRing);
    const chunks: THREE.Mesh[] = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r = range * (0.35 + (i % 2) * 0.18);
      const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 0), stoneMat);
      chunk.position.set(Math.cos(a) * r, 0.6 + (i % 3) * 0.7, Math.sin(a) * r);
      group.add(chunk);
      chunks.push(chunk);
    }
    updateFn = (t, dt) => {
      group.rotation.y += dt * 3.8;
      // Lift stones smoothly then slam them down in the final third
      const lift = t < 0.68 ? Math.sin((t / 0.68) * (Math.PI / 2)) * 2.2 : (1 - (t - 0.68) / 0.32) * 2.2;
      for (let i = 0; i < chunks.length; i++) {
        chunks[i].position.y = 0.35 + (i % 3) * 0.45 + lift;
        chunks[i].rotation.x += dt * 3;
        chunks[i].rotation.z += dt * 2.5;
      }
      for (const m of mats) m.opacity = (1 - t) * 0.9;
    };
  } else if (skillKey === 'sky_splitter') {
    // Towering sky-cleaving rift + two parting storm cloud masses sliding left & right!
    duration = 0.88;
    const slashMat = makeMat(mats, 0xf43f5e, 0.9);
    const blackMat = makeMat(mats, blackHex, 0.94);
    const cloudMat = makeMat(mats, 0x1e293b, 0.78);
    const curtain = new THREE.Mesh(new THREE.BoxGeometry(0.45, 14, range * 1.15), slashMat);
    curtain.position.set(0, 7.0, range * 0.52);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.22, 14.4, range * 1.1), blackMat);
    inner.position.set(0, 7.0, range * 0.52);
    const leftCloud = new THREE.Mesh(new THREE.DodecahedronGeometry(3.2, 1), cloudMat);
    leftCloud.scale.set(1.4, 0.45, 2.2);
    leftCloud.position.set(-1.5, 11.5, range * 0.52);
    const rightCloud = new THREE.Mesh(new THREE.DodecahedronGeometry(3.2, 1), cloudMat);
    rightCloud.scale.set(1.4, 0.45, 2.2);
    rightCloud.position.set(1.5, 11.5, range * 0.52);
    group.add(curtain, inner, leftCloud, rightCloud);
    updateFn = (t) => {
      const part = 1 - Math.pow(1 - t, 2);
      curtain.scale.set(1 + t * 2.4, 1 + t * 0.35, 1);
      inner.scale.set(1 + t * 1.5, 1 + t * 0.35, 1);
      leftCloud.position.x = -1.5 - part * 6.5;
      rightCloud.position.x = 1.5 + part * 6.5;
      slashMat.opacity = (1 - t) * 0.88;
      blackMat.opacity = (1 - t) * 0.92;
      cloudMat.opacity = (1 - t) * 0.78;
    };
  } else if (skillKey === 'crimson_lightning_rain' || skillKey === 'supreme_dominance') {
    // Dark crimson storm halo high overhead + falling vertical judgment spears!
    duration = 0.98;
    const isSup = skillKey === 'supreme_dominance';
    const cloudMat = makeMat(mats, blackHex, 0.78);
    const redRingMat = makeMat(mats, isSup ? 0xfbbf24 : 0xef4444, 0.94);
    const spearMat = makeMat(mats, isSup ? 0xfde047 : 0xf43f5e, 0.92);
    const cloud = new THREE.Mesh(new THREE.CylinderGeometry(range * 0.7, range * 0.88, 0.75, 24), cloudMat);
    cloud.position.y = 10.6;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(range * 0.65, 0.28, 8, 36), redRingMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 10.1;
    group.add(cloud, halo);
    const spears: { mesh: THREE.Mesh; delay: number }[] = [];
    const spearCount = isSup ? 12 : 8;
    for (let i = 0; i < spearCount; i++) {
      const a = (i / spearCount) * Math.PI * 2 + 0.25;
      const r = range * (0.28 + (i % 3) * 0.2);
      const spear = new THREE.Mesh(new THREE.ConeGeometry(0.24, 3.6, 5), spearMat);
      spear.rotation.x = Math.PI;
      spear.position.set(Math.cos(a) * r, 9.5, Math.sin(a) * r);
      group.add(spear);
      spears.push({ mesh: spear, delay: (i % 4) * 0.1 });
    }
    updateFn = (t, dt) => {
      group.rotation.y += dt * 2.2;
      for (const sp of spears) {
        const lt = Math.min(1, Math.max(0, (t - sp.delay) / (1 - sp.delay)));
        sp.mesh.position.y = THREE.MathUtils.lerp(9.6, 0.8, lt * lt);
      }
      cloudMat.opacity = (1 - t) * 0.78;
      redRingMat.opacity = (1 - t) * 0.92;
      spearMat.opacity = (1 - t) * 0.92;
    };
  } else if (skillKey === 'emperors_judgment' || skillKey === 'divine_departure') {
    // Winged Conqueror burst + rising Gryphon feather-slash crest behind Shanks
    duration = 0.64;
    const isTwin = skillKey === 'emperors_judgment';
    const wingMat = makeMat(mats, colorHex, 0.88);
    const coreMat = makeMat(mats, blackHex, 0.94);
    const featherCount = isTwin ? 2 : 1;
    for (let w = 0; w < featherCount; w++) {
      const scaleOff = 1 + w * 0.35;
      [-1, 1].forEach((side) => {
        const slash = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.8 * scaleOff, 5.4 * scaleOff), wingMat);
        slash.position.set(side * (1.6 + w * 0.8), 1.5 + w * 0.4, 1.2 - w * 0.8);
        slash.rotation.z = side * (0.65 + w * 0.2);
        slash.rotation.y = side * 0.35;
        group.add(slash);
        const core = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.4 * scaleOff, 4.9 * scaleOff), coreMat);
        core.position.copy(slash.position);
        core.rotation.copy(slash.rotation);
        group.add(core);
      });
    }
    updateFn = (t) => {
      group.scale.setScalar(1 + t * 0.75);
      wingMat.opacity = (1 - t) * 0.88;
      coreMat.opacity = (1 - t) * 0.92;
    };

  // ==================== OBSERVATION HAKI ====================
  } else if (
    skillKey === 'observation' ||
    skillKey === 'temporal_clarity' ||
    skillKey === 'all_seeing_emperor'
  ) {
    // Counter-rotating golden clockwork astrolabe rings + glowing iris eye halo for tier 10
    duration = 1.05;
    const isAllSeeing = skillKey === 'all_seeing_emperor';
    const goldMat = makeMat(mats, colorHex, 0.9);
    const whiteMat = makeMat(mats, 0xfef9c3, 0.82);
    const outerDial = new THREE.Mesh(new THREE.RingGeometry(range * 0.72, range * 0.82, 36), goldMat);
    outerDial.rotation.x = -Math.PI / 2;
    outerDial.position.y = 0.1;
    const innerDial = new THREE.Mesh(new THREE.RingGeometry(range * 0.38, range * 0.46, 24), whiteMat);
    innerDial.rotation.x = -Math.PI / 2;
    innerDial.position.y = 0.14;
    group.add(outerDial, innerDial);

    const beamCount = isAllSeeing ? 10 : skillKey === 'temporal_clarity' ? 6 : 4;
    for (let i = 0; i < beamCount; i++) {
      const a = (i / beamCount) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, range * 0.78), goldMat);
      spoke.position.set(Math.sin(a) * range * 0.39, 0.15, Math.cos(a) * range * 0.39);
      spoke.rotation.y = a;
      group.add(spoke);
    }

    let eyeHalo: THREE.Mesh | null = null;
    if (isAllSeeing || skillKey === 'temporal_clarity') {
      eyeHalo = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.12, 8, 32), whiteMat);
      eyeHalo.position.y = 3.8;
      group.add(eyeHalo);
      const pupil = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), goldMat);
      pupil.position.y = 3.8;
      group.add(pupil);
    }

    updateFn = (t, dt) => {
      outerDial.rotation.z += dt * 2.8;
      innerDial.rotation.z -= dt * 4.2;
      group.rotation.y += dt * 1.5;
      if (eyeHalo) eyeHalo.rotation.y += dt * 3.5;
      goldMat.opacity = (1 - t) * 0.88;
      whiteMat.opacity = (1 - t) * 0.8;
    };
  } else if (skillKey === 'phantom_foresight' || skillKey === 'fate_weaver') {
    // Orbiting golden eye-prism diamonds + gyroscope fate rings
    duration = 0.92;
    const isFate = skillKey === 'fate_weaver';
    const goldMat = makeMat(mats, 0xfbbf24, 0.92);
    const redMat = makeMat(mats, 0xef4444, 0.84);
    for (let i = 0; i < (isFate ? 8 : 6); i++) {
      const count = isFate ? 8 : 6;
      const a = (i / count) * Math.PI * 2;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), i % 2 === 0 ? goldMat : redMat);
      gem.position.set(Math.cos(a) * 2.2, 1.3 + Math.sin(i * 1.3) * 0.45, Math.sin(a) * 2.2);
      group.add(gem);
    }
    const spiral1 = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.11, 8, 32), goldMat);
    spiral1.rotation.x = Math.PI * 0.35;
    spiral1.position.y = 1.4;
    group.add(spiral1);
    const spiral2 = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.09, 8, 32), redMat);
    spiral2.rotation.x = -Math.PI * 0.35;
    spiral2.rotation.y = Math.PI * 0.25;
    spiral2.position.y = 1.4;
    if (isFate) group.add(spiral2);
    updateFn = (t, dt) => {
      group.rotation.y += dt * 6.8;
      spiral1.rotation.z += dt * 4;
      spiral2.rotation.z -= dt * 5;
      group.scale.setScalar(1 + t * 0.55);
      goldMat.opacity = (1 - t) * 0.92;
      redMat.opacity = (1 - t) * 0.82;
    };
  } else if (skillKey === 'weakpoint_vision') {
    // Precision golden target-lock rays + pulsing reticle rings sweeping cone
    duration = 0.68;
    const rayMat = makeMat(mats, 0xfde047, 0.92);
    const lockMat = makeMat(mats, 0xf59e0b, 0.9);
    [-0.5, -0.25, 0, 0.25, 0.5].forEach((ang) => {
      const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.16, range, 6), rayMat);
      ray.rotation.x = Math.PI / 2;
      ray.rotation.z = -ang;
      ray.position.set(Math.sin(ang) * range * 0.48, 1.2, Math.cos(ang) * range * 0.48);
      group.add(ray);
    });
    const reticle = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.12, 6, 28), lockMat);
    reticle.rotation.x = Math.PI / 2;
    reticle.position.set(0, 0.35, range * 0.55);
    group.add(reticle);
    updateFn = (t) => {
      reticle.scale.setScalar(1.3 - t * 0.55);
      rayMat.opacity = (1 - t) * 0.92;
      lockMat.opacity = (1 - t) * 0.9;
    };
  } else if (skillKey === 'swift_instinct' || skillKey === 'phantom_step') {
    // Golden mirage afterimage silhouettes + speed-ring trail
    duration = 0.72;
    const isPhantom = skillKey === 'phantom_step';
    const ghostMat = makeMat(mats, 0xfbbf24, 0.75);
    const windMat = makeMat(mats, 0xfef08a, 0.85);
    const count = isPhantom ? 4 : 3;
    for (let i = 1; i <= count; i++) {
      const ghost = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.1, 4, 8), ghostMat);
      ghost.position.set((i % 2 === 0 ? 1 : -1) * (isPhantom ? 0.35 : 0), 1.0, -i * 2.1);
      group.add(ghost);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 6, 20), windMat);
      ring.position.set(0, 1.1, -i * 2.0);
      group.add(ring);
    }
    updateFn = (t) => {
      ghostMat.opacity = (1 - t) * 0.75;
      windMat.opacity = (1 - t) * 0.85;
    };
  } else if (skillKey === 'echo_sense') {
    // Triple concentric amber-emerald healing lotus sonar rings
    duration = 0.92;
    const amberMat = makeMat(mats, 0xfbbf24, 0.9);
    const healMat = makeMat(mats, 0x34d399, 0.88);
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.4 + i * 1.1, 0.11, 8, 32),
        i % 2 === 1 ? healMat : amberMat,
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.22 + i * 0.48;
      group.add(ring);
    }
    updateFn = (t) => {
      group.scale.setScalar(1 + t * (range * 0.28));
      amberMat.opacity = (1 - t) * 0.9;
      healMat.opacity = (1 - t) * 0.88;
    };
  } else if (skillKey === 'observation_killer') {
    // Dark eclipse shatter disc + dual crisscrossing amber eye-sever slashes
    duration = 0.9;
    const darkMat = makeMat(mats, blackHex, 0.95);
    const rimMat = makeMat(mats, 0xd97706, 0.92);
    const eclipse = new THREE.Mesh(new THREE.RingGeometry(1.2, range * 0.8, 32), darkMat);
    eclipse.rotation.x = -Math.PI / 2;
    eclipse.position.y = 0.12;
    const eyeSlash1 = new THREE.Mesh(new THREE.BoxGeometry(range * 1.15, 0.24, 0.42), rimMat);
    eyeSlash1.position.y = 1.7;
    eyeSlash1.rotation.z = 0.45;
    const eyeSlash2 = new THREE.Mesh(new THREE.BoxGeometry(range * 1.15, 0.24, 0.42), rimMat);
    eyeSlash2.position.y = 1.7;
    eyeSlash2.rotation.z = -0.45;
    group.add(eclipse, eyeSlash1, eyeSlash2);
    updateFn = (t, dt) => {
      group.scale.setScalar(0.85 + t * 0.58);
      group.rotation.y += dt * 1.6;
      darkMat.opacity = (1 - t) * 0.94;
      rimMat.opacity = (1 - t) * 0.92;
    };

  // ==================== ARMAMENT HAKI ====================
  } else if (skillKey === 'armament' || skillKey === 'black_blade_overdrive') {
    // Orbiting obsidian armor shards & towering black-crimson Armament blade pillar
    duration = 0.88;
    const isOverdrive = skillKey === 'black_blade_overdrive';
    const blackMat = makeMat(mats, blackHex, 0.95);
    const redMat = makeMat(mats, 0xe11d48, 0.88);
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(isOverdrive ? 1.9 : 1.0, isOverdrive ? 2.5 : 1.35, isOverdrive ? 8.5 : 4.8, 12, 1, true),
      redMat,
    );
    pillar.position.y = isOverdrive ? 4.25 : 2.4;
    group.add(pillar);
    const shards: THREE.Mesh[] = [];
    const shardCount = isOverdrive ? 12 : 8;
    for (let i = 0; i < shardCount; i++) {
      const a = (i / shardCount) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), blackMat);
      shard.position.set(Math.cos(a) * (isOverdrive ? 2.6 : 1.85), 0.7 + (i % 4) * 0.8, Math.sin(a) * (isOverdrive ? 2.6 : 1.85));
      group.add(shard);
      shards.push(shard);
    }
    updateFn = (t, dt) => {
      group.rotation.y += dt * 8.0;
      pillar.scale.set(1 + t * 0.42, 1 + t * 0.35, 1 + t * 0.42);
      for (let i = 0; i < shards.length; i++) {
        shards[i].position.y += dt * 1.8;
        shards[i].rotation.y += dt * 6;
      }
      blackMat.opacity = (1 - t) * 0.95;
      redMat.opacity = (1 - t) * 0.88;
    };
  } else if (skillKey === 'iron_body_guard') {
    // Six interlocking armored hexagonal shield plates encircling Shanks
    duration = 0.92;
    const steelMat = makeMat(mats, 0x334155, 0.9);
    const rimMat = makeMat(mats, 0xf43f5e, 0.92);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const shield = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.3, 0.18), steelMat);
      shield.position.set(Math.sin(a) * 2.2, 1.35, Math.cos(a) * 2.2);
      shield.rotation.y = a;
      group.add(shield);
      const border = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.2, 0.24), rimMat);
      border.position.set(Math.sin(a) * 2.2, 2.4, Math.cos(a) * 2.2);
      border.rotation.y = a;
      group.add(border);
    }
    updateFn = (t, dt) => {
      group.rotation.y += dt * 2.5;
      group.scale.setScalar(0.92 + t * 0.38);
      steelMat.opacity = (1 - t) * 0.9;
      rimMat.opacity = (1 - t) * 0.92;
    };
  } else if (skillKey === 'crimson_tempest' || skillKey === 'supreme_ryuo_god' || skillKey === 'yakuza_kasen') {
    // Towering spiraling dragon-coil vortex rings + orbiting vertical slash blades!
    duration = 0.96;
    const isGod = skillKey === 'supreme_ryuo_god';
    const ringColor = skillKey === 'yakuza_kasen' ? 0x9333ea : colorHex;
    const outerMat = makeMat(mats, ringColor, 0.92);
    const blackMat = makeMat(mats, blackHex, 0.9);
    const ringCount = isGod ? 7 : 5;
    for (let i = 0; i < ringCount; i++) {
      const r = 1.5 + i * (range * 0.11);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r, isGod ? 0.22 : 0.18, 8, 28),
        i % 2 === 0 ? outerMat : blackMat,
      );
      ring.rotation.x = Math.PI / 2 + (i % 2 === 0 ? 0.16 : -0.16);
      ring.position.y = 0.4 + i * 0.85;
      group.add(ring);
    }
    for (let b = 0; b < 4; b++) {
      const a = (b / 4) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.8, 1.1), outerMat);
      blade.position.set(Math.cos(a) * (range * 0.45), 2.1, Math.sin(a) * (range * 0.45));
      blade.rotation.y = -a;
      group.add(blade);
    }
    updateFn = (t, dt) => {
      group.rotation.y += dt * 10.2;
      group.scale.set(1 - t * 0.22, 1 + t * 0.55, 1 - t * 0.22);
      outerMat.opacity = (1 - t) * 0.92;
      blackMat.opacity = (1 - t) * 0.9;
    };
  } else if (skillKey === 'flowing_blossom') {
    // 8-petal crimson-pink & black Ryuo Sakura Blossom + rising fluttering petal shards!
    duration = 0.92;
    const petalMat = makeMat(mats, 0xfb7185, 0.92);
    const coreMat = makeMat(mats, blackHex, 0.94);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.ConeGeometry(1.15, range * 0.74, 4), petalMat);
      petal.rotation.x = Math.PI / 2;
      petal.rotation.z = -a;
      petal.scale.set(1, 1, 0.25);
      petal.position.set(Math.sin(a) * range * 0.36, 0.25, Math.cos(a) * range * 0.36);
      group.add(petal);
      const darkPetal = new THREE.Mesh(new THREE.ConeGeometry(0.68, range * 0.54, 4), coreMat);
      darkPetal.rotation.copy(petal.rotation);
      darkPetal.scale.set(1, 1, 0.3);
      darkPetal.position.set(Math.sin(a) * range * 0.26, 0.3, Math.cos(a) * range * 0.26);
      group.add(darkPetal);
    }
    const floatingPetals: THREE.Mesh[] = [];
    for (let p = 0; p < 12; p++) {
      const a = (p / 12) * Math.PI * 2;
      const r = range * (0.25 + (p % 3) * 0.2);
      const fp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.55), petalMat);
      fp.position.set(Math.cos(a) * r, 0.6 + (p % 3) * 0.6, Math.sin(a) * r);
      fp.rotation.set(0.4, a, 0.3);
      group.add(fp);
      floatingPetals.push(fp);
    }
    updateFn = (t, dt) => {
      group.rotation.y += dt * 2.8;
      group.scale.setScalar(0.55 + t * 0.78);
      for (const fp of floatingPetals) {
        fp.position.y += dt * 2.4;
        fp.rotation.z += dt * 4;
      }
      petalMat.opacity = (1 - t) * 0.92;
      coreMat.opacity = (1 - t) * 0.94;
    };
  } else if (skillKey === 'shattering_palm' || skillKey === 'ryuo_emission') {
    // Erupting obsidian-crimson Haki spires forward across the cone + ground tremor wave!
    duration = 0.82;
    const spikeMat = makeMat(mats, colorHex, 0.94);
    const blackMat = makeMat(mats, blackHex, 0.95);
    for (let i = 0; i < 9; i++) {
      const ang = (i - 4) * 0.13;
      const dist = 3.0 + (i % 3) * 2.8;
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.58, skillKey === 'shattering_palm' ? 4.4 : 3.6, 5),
        i % 2 === 0 ? blackMat : spikeMat,
      );
      spike.position.set(Math.sin(ang) * dist, 1.5, Math.cos(ang) * dist);
      spike.rotation.x = 0.35;
      group.add(spike);
    }
    updateFn = (t) => {
      const grow = Math.min(1, t * 3.2);
      group.scale.set(1, grow, 1);
      spikeMat.opacity = (1 - t) * 0.92;
      blackMat.opacity = (1 - t) * 0.95;
    };
  } else if (skillKey === 'obsidian_piercer' || skillKey === 'crimson_annihilation') {
    // Helical black-blade drill lance OR triple X-cross slash rings
    duration = 0.72;
    const isCross = skillKey === 'crimson_annihilation';
    const redMat = makeMat(mats, 0xe11d48, 0.94);
    const blackMat = makeMat(mats, blackHex, 0.95);
    if (isCross) {
      [-0.3, 0, 0.3].forEach((yawOff, idx) => {
        const x1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.4, 2.2), idx === 1 ? blackMat : redMat);
        x1.position.set(Math.sin(yawOff) * 4.5, 1.6, Math.cos(yawOff) * 4.5);
        x1.rotation.y = yawOff;
        x1.rotation.z = 0.65;
        const x2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.4, 2.2), redMat);
        x2.position.copy(x1.position);
        x2.rotation.y = yawOff;
        x2.rotation.z = -0.65;
        group.add(x1, x2);
      });
    } else {
      const lance = new THREE.Mesh(new THREE.ConeGeometry(0.65, range * 0.65, 6), blackMat);
      lance.rotation.x = Math.PI / 2;
      lance.position.set(0, 1.35, range * 0.34);
      group.add(lance);
      for (let i = 0; i < 4; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4 - i * 0.24, 0.16, 8, 22), i % 2 === 1 ? blackMat : redMat);
        ring.position.set(0, 1.35, 1.6 + i * 2.1);
        group.add(ring);
      }
    }
    updateFn = (t, dt) => {
      if (!isCross) group.rotation.z += dt * 9;
      else group.scale.setScalar(1 + t * 0.45);
      redMat.opacity = (1 - t) * 0.92;
      blackMat.opacity = (1 - t) * 0.95;
    };

  // ==================== ICONIC SWORD SKILL SIGNATURES ====================
  } else if (skillKey === 'kikoku_warden') {
    // Law's translucent cyan-blue spherical ROOM dome!
    duration = 0.9;
    const roomMat = makeMat(mats, 0x38bdf8, 0.32);
    const rimMat = makeMat(mats, 0x60a5fa, 0.9);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52),
      roomMat,
    );
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.0, 40), rimMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    group.add(dome, ring);
    updateFn = (t) => {
      const s = 1 + (1 - Math.pow(1 - t, 2)) * (range * 0.95);
      group.scale.setScalar(s);
      roomMat.opacity = (1 - t) * 0.34;
      rimMat.opacity = (1 - t) * 0.9;
    };
  } else if (skillKey === 'ice_saber_kuzan' || skillKey === 'soul_solid_frost') {
    // Jagged glacial ice crystals erupting around the area/cone
    duration = 0.82;
    const iceMat = makeMat(mats, 0x7dd3fc, 0.88);
    const coreMat = makeMat(mats, 0xe0f2fe, 0.92);
    const isCone = skillKey === 'ice_saber_kuzan';
    for (let i = 0; i < 9; i++) {
      const ang = isCone ? (i - 4) * 0.14 : (i / 9) * Math.PI * 2;
      const dist = isCone ? 3.5 + (i % 3) * 3 : range * 0.52;
      const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.48, 3.8, 5), i % 2 === 0 ? iceMat : coreMat);
      crystal.position.set(Math.sin(ang) * dist, 1.5, Math.cos(ang) * dist);
      crystal.rotation.x = isCone ? 0.35 : (Math.random() - 0.5) * 0.4;
      group.add(crystal);
    }
    updateFn = (t) => {
      iceMat.opacity = (1 - t) * 0.88;
      coreMat.opacity = (1 - t) * 0.92;
    };
  } else if (skillKey === 'ama_no_murakumo') {
    // Kizaru's blinding golden photon laser barrage!
    duration = 0.62;
    const goldMat = makeMat(mats, 0xfef08a, 0.95);
    const outerMat = makeMat(mats, 0xfacc15, 0.72);
    [-1.4, 0, 1.4].forEach((ox) => {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, range, 10), goldMat);
      beam.rotation.x = Math.PI / 2;
      beam.position.set(ox, 1.35, range * 0.5);
      const halo = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, range, 10), outerMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.copy(beam.position);
      group.add(beam, halo);
    });
    updateFn = (t) => {
      goldMat.opacity = (1 - t) * 0.95;
      outerMat.opacity = (1 - t) * 0.72;
    };
  } else if (skillKey === 'ace_relic') {
    // Roger's Kamusari: pure golden-crimson Sovereign crescent wave + Haoshoku pressure rings (non-Gryphon!)
    duration = 0.72;
    const goldMat = makeMat(mats, 0xfbbf24, 0.94);
    const crimsonMat = makeMat(mats, 0xef4444, 0.9);
    const blackMat = makeMat(mats, blackHex, 0.95);

    const crescent = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.28, 10, 32, Math.PI * 0.95),
      crimsonMat,
    );
    crescent.rotation.x = Math.PI / 2;
    crescent.rotation.z = -Math.PI * 0.475;
    crescent.position.set(0, 1.35, 1.4);

    const goldArc = new THREE.Mesh(
      new THREE.TorusGeometry(2.9, 0.18, 8, 28, Math.PI * 0.9),
      goldMat,
    );
    goldArc.rotation.x = Math.PI / 2;
    goldArc.rotation.z = -Math.PI * 0.45;
    goldArc.position.set(0, 1.38, 1.5);

    const coreArc = new THREE.Mesh(
      new THREE.TorusGeometry(3.15, 0.16, 8, 28, Math.PI * 0.88),
      blackMat,
    );
    coreArc.rotation.x = Math.PI / 2;
    coreArc.rotation.z = -Math.PI * 0.44;
    coreArc.position.set(0, 1.36, 1.45);

    const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.2, 32), goldMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.14;
    group.add(crescent, goldArc, coreArc, ring);

    updateFn = (t) => {
      const s = 0.85 + t * 1.15;
      group.scale.setScalar(s);
      crescent.position.z = 1.4 + t * 2.2;
      goldArc.position.z = 1.5 + t * 2.3;
      coreArc.position.z = 1.45 + t * 2.25;
      goldMat.opacity = (1 - t) * 0.94;
      crimsonMat.opacity = (1 - t) * 0.9;
      blackMat.opacity = (1 - t) * 0.95;
    };
  } else {
    // Enriched black-and-accent Haki signature burst for all expanded Supreme & Legendary blades
    duration = 0.66;
    const accentMat = makeMat(mats, colorHex, 0.92);
    const blackMat = makeMat(mats, blackHex, 0.94);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(Math.min(4.2, range * 0.45), 0.2, 8, 30), accentMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.1;
    const core = new THREE.Mesh(new THREE.TorusGeometry(Math.min(3.8, range * 0.4), 0.14, 8, 26), blackMat);
    core.rotation.x = Math.PI / 2;
    core.position.y = 1.15;
    const slashX1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.6, 1.8), accentMat);
    slashX1.position.set(0, 1.55, 1.8);
    slashX1.rotation.z = 0.62;
    const slashX2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.6, 1.8), blackMat);
    slashX2.position.set(0, 1.55, 1.8);
    slashX2.rotation.z = -0.62;
    group.add(ring, core, slashX1, slashX2);
    updateFn = (t, dt) => {
      group.scale.setScalar(0.85 + t * 1.25);
      ring.rotation.z += dt * 4;
      accentMat.opacity = (1 - t) * 0.92;
      blackMat.opacity = (1 - t) * 0.94;
    };
  }

  scene.add(group);
  list.push({
    group,
    mats,
    life: duration,
    maxLife: duration,
    update: updateFn,
  });
}

/**
 * Distinct anime-accurate enemy attack VFX for Admirals, Gorosei, and Pacifista.
 */
export function spawnEnemyAttackVfx(
  scene: THREE.Scene,
  list: CustomVfxInstance[],
  archetype: EnemyArchetype,
  attackerPos: THREE.Vector3,
  targetPos: THREE.Vector3,
): void {
  const mats: THREE.MeshBasicMaterial[] = [];
  const group = new THREE.Group();
  let duration = 0.45;
  let updateFn: (t: number, dt: number) => void = (t) => {
    for (const m of mats) m.opacity = (1 - t) * 0.9;
  };

  if (archetype === 'pacifista_cyborg' || archetype === 'admiral_kizaru') {
    // Golden photon laser beam from enemy to Shanks
    const dist = Math.max(1.5, attackerPos.distanceTo(targetPos));
    const yaw = Math.atan2(targetPos.x - attackerPos.x, targetPos.z - attackerPos.z);
    group.position.set(attackerPos.x, 1.7, attackerPos.z);
    group.rotation.y = yaw;
    const beamMat = makeMat(mats, 0xfef08a, 0.95);
    const auraMat = makeMat(mats, 0xf59e0b, 0.65);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, dist, 8), beamMat);
    beam.rotation.x = Math.PI / 2;
    beam.position.z = dist * 0.5;
    const aura = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.46, dist, 8), auraMat);
    aura.rotation.x = Math.PI / 2;
    aura.position.z = dist * 0.5;
    group.add(beam, aura);
    duration = 0.36;
  } else if (archetype === 'admiral_akainu') {
    // Molten magma eruption at target impact
    group.position.set(targetPos.x, 0.1, targetPos.z);
    const magmaMat = makeMat(mats, 0xf97316, 0.92);
    const darkMat = makeMat(mats, 0x7f1d1d, 0.9);
    const pillar = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.8, 7), magmaMat);
    pillar.position.y = 1.6;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 2.2, 24), darkMat);
    ring.rotation.x = -Math.PI / 2;
    group.add(pillar, ring);
    updateFn = (t) => {
      group.scale.set(1 + t * 0.7, 1 + t * 0.3, 1 + t * 0.7);
      magmaMat.opacity = (1 - t) * 0.92;
      darkMat.opacity = (1 - t) * 0.9;
    };
  } else if (archetype === 'admiral_fujitora') {
    // Purple gravity crush rings slamming down onto target
    group.position.set(targetPos.x, 0.15, targetPos.z);
    const gravMat = makeMat(mats, 0xa855f7, 0.9);
    const well = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.18, 8, 28), gravMat);
    well.rotation.x = Math.PI / 2;
    well.position.y = 1.2;
    group.add(well);
    updateFn = (t) => {
      well.position.y = 3.2 * (1 - t);
      well.scale.setScalar(1.3 - t * 0.4);
      gravMat.opacity = (1 - t) * 0.9;
    };
  } else if (archetype === 'gorosei_saturn') {
    // Toxic violet-black Elder shock ring
    group.position.set(targetPos.x, 0.2, targetPos.z);
    const toxMat = makeMat(mats, 0xc084fc, 0.9);
    const blkMat = makeMat(mats, 0x070409, 0.92);
    const r1 = new THREE.Mesh(new THREE.RingGeometry(1.1, 2.4, 24), toxMat);
    r1.rotation.x = -Math.PI / 2;
    const r2 = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.5, 24), blkMat);
    r2.rotation.x = -Math.PI / 2;
    r2.position.y = 0.02;
    group.add(r1, r2);
    updateFn = (t) => {
      group.scale.setScalar(0.8 + t * 1.4);
      toxMat.opacity = (1 - t) * 0.9;
      blkMat.opacity = (1 - t) * 0.92;
    };
  } else if (archetype === 'gorosei_nusjuro') {
    // Freezing Yokai cyan-black crescent slash
    const yaw = Math.atan2(targetPos.x - attackerPos.x, targetPos.z - attackerPos.z);
    group.position.set(targetPos.x, 1.2, targetPos.z);
    group.rotation.y = yaw;
    const iceMat = makeMat(mats, 0x38bdf8, 0.94);
    const arc = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.22, 8, 24, Math.PI * 0.9), iceMat);
    arc.rotation.x = Math.PI / 2;
    arc.rotation.z = -Math.PI * 0.45;
    group.add(arc);
    updateFn = (t) => {
      group.scale.setScalar(0.9 + t * 0.8);
      iceMat.opacity = (1 - t) * 0.94;
    };
  } else {
    return;
  }

  scene.add(group);
  list.push({
    group,
    mats,
    life: duration,
    maxLife: duration,
    update: updateFn,
  });
}
