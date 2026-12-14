import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import {
  ACTIVE_SKILLS,
  ARC_BIOMES,
  ARMORS,
  DISCOVERABLE_ARMORS,
  DISCOVERABLE_SWORDS,
  ENEMY_SPECS,
  getActiveSynergy,
  getXpForNextLevel,
  SWORDS,
} from './catalog';
import {
  ARENA_RADIUS,
  ArenaHandles,
  buildShanksArmorGroup,
  createArenaEnvironment,
  createEnemyRig,
  createGryphonProjectileMesh,
  createRogerKamusariMesh,
  createShanksRig,
  createSwordMesh,
  createTreasureChestMesh,
  disposeObject3D,
  EnemyRig,
  ShanksRig,
} from './models';
import {
  CustomVfxInstance,
  spawnEnemyAttackVfx,
  spawnUniqueSkillSignatureVfx,
  updateCustomVfxList,
} from './vfx';
import { createProceduralTextures, GameTextures } from './textures';
import {
  ActiveSkillId,
  ArcBiomeId,
  ArmorId,
  EnemyArchetype,
  EnemyHudMarker,
  FloatingTextEvent,
  HakiCategory,
  HudSnapshot,
  PlayerProgress,
  SkillAimSpec,
  SkillDeliveryType,
  SwordId,
} from './types';

// Reusable zero-GC math scratch objects
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

interface EnemyInstance {
  id: number;
  archetype: EnemyArchetype;
  name: string;
  difficulty: number;
  isBoss: boolean;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  damage: number;
  speed: number;
  attackRange: number;
  attackCooldown: number;
  knotReward: number;
  xpReward: number;
  rig: EnemyRig;
  pos: THREE.Vector3;
  yaw: number;
  walkPhase: number;
  atkTimer: number;
  windupTimer: number;
  stunTimer: number;
  hitFlashTimer: number;
}

interface SlashArcVfx {
  group: THREE.Group;
  mats: THREE.MeshBasicMaterial[];
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface ProjectileVfx {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  speed: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  isHeavy: boolean;
  isGryphon: boolean;
  armorShred: boolean;
  stunDuration: number;
  healPct: number;
  hitIds: Set<number>;
}

interface ShockwaveRingVfx {
  group: THREE.Group;
  mats: THREE.MeshBasicMaterial[];
  life: number;
  maxLife: number;
  maxRadius: number;
}

interface LightningBoltVfx {
  group: THREE.Group;
  mats: THREE.MeshBasicMaterial[];
  life: number;
  maxLife: number;
}

interface GroundDecalVfx {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface KnotPickup {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  amount: number;
  age: number;
}

interface ChestInstance {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  age: number;
}

export type AimTargetRequest =
  | { type: 'haki'; category: HakiCategory }
  | { type: 'sword' };

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onFloatingText: (evt: FloatingTextEvent) => void;
  onEarnKnots: (amount: number) => void;
  onEarnXp: (amount: number) => void;
  onRecordKill: () => void;
  onReachWave: (wave: number) => void;
  onDiscoverGear: (swordId: SwordId | null, armorId: ArmorId | null, bonusKnots: number) => void;
  onPlayerDeath: () => void;
  onContextLost: (lost: boolean) => void;
}

export class ShanksGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private progress: PlayerProgress;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: GameTextures;
  private isSoftwareGl: boolean;
  private pmremEnv: THREE.Texture;

  private arena!: ArenaHandles;
  private keyLight!: THREE.DirectionalLight;
  private shanks!: ShanksRig;

  // Translucent 3D Aiming Preview Group
  private aimGroup: THREE.Group;
  private aimActiveTarget: AimTargetRequest | null = null;
  private aimYaw = Math.PI;
  private aimHasManualDrag = false;

  // Game Loop
  private frameId = 0;
  private clock = new THREE.Clock();
  private disposed = false;
  private paused = true;
  private gameOver = false;
  private hudThrottle = 0;

  // Player Physics & Combat State
  private playerPos = new THREE.Vector3(0, 0, 4);
  private playerYaw = Math.PI;
  private walkPhase = 0;
  private hp = 320;
  private maxHp = 320;

  // Input state
  private keys = new Set<string>();
  private joystickVec = new THREE.Vector2(0, 0);
  private pointerAimPos = new THREE.Vector3(0, 0, -5);
  private hasPointerAim = false;

  // Attack / Combo / Dash / Sword Skill
  private comboStep = 0;
  private comboResetTimer = 0;
  private attackAnimTimer = 0;
  private attackAnimDuration = 0.28;
  private attackCooldown = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashGuardTimer = 0;
  private dashDir = new THREE.Vector3(0, 0, -1);
  private invulnTimer = 0;
  private swordSkillCooldown = 0;

  // Active Haki States & Skill Cooldowns
  private skillCooldowns: Record<string, number> = {};
  private armamentTimer = 0;
  private armamentDr = 0;
  private observationTimer = 0;
  private obsSlowFactor = 0.42;
  private obsCritBonus = 0;
  private obsEvadeChance = 0;
  private obsCounterDamage = 0;
  private conquerorBuffTimer = 0;
  private conquerorAtkSpdTimer = 0;

  // Camera state
  private camPos = new THREE.Vector3(0, 12.5, 17);
  private camShake = 0;
  private camFovOffset = 0;

  // Entities & VFX
  private nextId = 1;
  private enemies: EnemyInstance[] = [];
  private slashVfxs: SlashArcVfx[] = [];
  private projectiles: ProjectileVfx[] = [];
  private shockwaves: ShockwaveRingVfx[] = [];
  private bolts: LightningBoltVfx[] = [];
  private decals: GroundDecalVfx[] = [];
  private customVfxs: CustomVfxInstance[] = [];
  private knotPickups: KnotPickup[] = [];
  private chests: ChestInstance[] = [];

  // Wave & Arc Biome State
  private wave = 1;
  private currentArcId: ArcBiomeId = 'foosha_harbour';
  private waveTotalEnemies = 0;
  private waveTransitionTimer = 0;
  private bannerText: string | null = null;
  private bannerSubtext: string | null = null;
  private bannerTimer = 0;

  constructor(container: HTMLElement, initialProgress: PlayerProgress, callbacks: EngineCallbacks) {
    this.container = container;
    this.progress = initialProgress;
    this.callbacks = callbacks;
    soundEngine.muted = initialProgress.muted;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1628);
    this.scene.fog = new THREE.FogExp2(0x0b1628, 0.0115);

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.2, 260);
    this.camera.position.copy(this.camPos);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmremEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.pmremEnv;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    this.setupLighting();
    this.arena = createArenaEnvironment(this.scene, this.textures);

    this.shanks = createShanksRig(
      this.textures,
      this.progress.equippedSword,
      this.progress.equippedArmor,
    );
    this.shanks.root.position.copy(this.playerPos);
    this.shanks.root.rotation.y = this.playerYaw;
    this.scene.add(this.shanks.root);

    this.aimGroup = new THREE.Group();
    this.aimGroup.visible = false;
    this.scene.add(this.aimGroup);

    this.recomputeStats(true);
    this.startWave(1);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.clock.start();
    this.tick();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.72);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xffe4c4, 1.9);
    this.keyLight.position.set(16, 28, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 75;
    const d = 26;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    const rimLight = new THREE.DirectionalLight(0xdc2626, 0.75);
    rimLight.position.set(-18, 12, -20);
    this.scene.add(rimLight);
  }

  private applyRandomArcBiome(waveNum: number): void {
    const allIds = Object.keys(ARC_BIOMES) as ArcBiomeId[];
    const pool = waveNum === 1 ? ['foosha_harbour' as ArcBiomeId] : allIds.filter((id) => id !== this.currentArcId);
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    this.currentArcId = chosen;
    const biome = ARC_BIOMES[chosen];

    (this.scene.background as THREE.Color).setHex(biome.skyColor);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(biome.fogColor);
    }
    this.arena.oceanMat.color.setHex(biome.waterColor);
    this.arena.plazaMat.color.setHex(biome.stoneTint);
    this.arena.ringMat.color.setHex(biome.ringColor);
    this.arena.ringMat.emissive.setHex(biome.ringColor);
    this.arena.emberMat.color.setHex(biome.brazierColor);
    this.arena.emberMat.emissive.setHex(biome.brazierColor);
    for (const light of this.arena.braziers) {
      light.color.setHex(biome.brazierColor);
    }
    this.keyLight.color.setHex(biome.keyLightColor);
  }

  public setVirtualJoystick(x: number, y: number): void {
    this.joystickVec.set(x, y);
  }

  // ================= TRANSLUCENT SKILL AIMING SYSTEM =================
  public beginSkillAim(target: AimTargetRequest): void {
    if (this.paused || this.gameOver) return;
    if (target.type === 'haki') {
      const id = this.progress.equippedByCategory[target.category];
      if ((this.skillCooldowns[id] || 0) > 0.05) return;
    } else if (this.swordSkillCooldown > 0.05) {
      return;
    }

    this.aimActiveTarget = target;
    this.aimHasManualDrag = false;
    this.aimYaw = this.getDefaultAimYaw();
    this.rebuildAimPreviewGeometry();
  }

  public updateSkillAimDrag(dx: number, dy: number): void {
    if (!this.aimActiveTarget) return;
    const dist = Math.hypot(dx, dy);
    if (dist > 8) {
      this.aimHasManualDrag = true;
      this.aimYaw = Math.atan2(dx, dy);
      this.aimGroup.rotation.y = this.aimYaw;
    }
  }

  public commitSkillAim(): void {
    const target = this.aimActiveTarget;
    if (!target) return;
    const finalYaw = this.aimHasManualDrag ? this.aimYaw : this.getDefaultAimYaw();
    this.clearAimPreview();

    if (target.type === 'haki') {
      this.executeCategorySkill(target.category, finalYaw);
    } else {
      this.executeSwordSkill(finalYaw);
    }
  }

  public cancelSkillAim(): void {
    this.clearAimPreview();
  }

  public setAimCancelHovered(hovered: boolean): void {
    if (!this.aimActiveTarget) return;
    this.aimGroup.visible = !hovered;
  }

  private clearAimPreview(): void {
    this.aimActiveTarget = null;
    this.aimGroup.visible = false;
    while (this.aimGroup.children.length > 0) {
      const child = this.aimGroup.children.pop() as THREE.Mesh;
      child.geometry?.dispose();
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material?.dispose();
    }
  }

  private getDefaultAimYaw(): number {
    // Prefer nearest enemy within 16m, else Shanks' facing yaw
    let nearest: EnemyInstance | null = null;
    let bestSq = 256;
    for (const e of this.enemies) {
      const dSq = e.pos.distanceToSquared(this.playerPos);
      if (dSq < bestSq) {
        bestSq = dSq;
        nearest = e;
      }
    }
    if (nearest) {
      _v1.subVectors(nearest.pos, this.playerPos);
      return Math.atan2(_v1.x, _v1.z);
    }
    return this.playerYaw;
  }

  private getActiveAimSpec(): SkillAimSpec | null {
    if (!this.aimActiveTarget) return null;
    if (this.aimActiveTarget.type === 'sword') {
      return SWORDS[this.progress.equippedSword].swordSkill.aim;
    }
    const id = this.progress.equippedByCategory[this.aimActiveTarget.category];
    return ACTIVE_SKILLS[id].aim;
  }

  private rebuildAimPreviewGeometry(): void {
    const spec = this.getActiveAimSpec();
    if (!spec) return;

    while (this.aimGroup.children.length > 0) {
      const c = this.aimGroup.children.pop() as THREE.Mesh;
      c.geometry?.dispose();
      (c.material as THREE.Material)?.dispose();
    }

    const color = new THREE.Color(spec.color);
    const fillMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const edgeMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    if (spec.shape === 'circle') {
      const fill = new THREE.Mesh(new THREE.CircleGeometry(spec.range, 44), fillMat);
      fill.rotation.x = -Math.PI / 2;
      fill.position.y = 0.06;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(0.2, spec.range - 0.24), spec.range, 44),
        edgeMat,
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.07;
      this.aimGroup.add(fill, ring);
    } else if (spec.shape === 'line') {
      const w = spec.width;
      const len = spec.range;
      const rect = new THREE.Mesh(new THREE.PlaneGeometry(w, len), fillMat);
      rect.rotation.x = -Math.PI / 2;
      rect.position.set(0, 0.06, len / 2);

      // Left, right, and tip border strips for crisp readability
      const tipArrow = new THREE.Mesh(new THREE.ConeGeometry(w * 0.42, 1.4, 3), edgeMat);
      tipArrow.rotation.x = Math.PI / 2;
      tipArrow.scale.set(1, 1, 0.08);
      tipArrow.position.set(0, 0.07, len + 0.35);

      const leftBorder = new THREE.Mesh(new THREE.PlaneGeometry(0.18, len), edgeMat);
      leftBorder.rotation.x = -Math.PI / 2;
      leftBorder.position.set(-w / 2, 0.07, len / 2);

      const rightBorder = new THREE.Mesh(new THREE.PlaneGeometry(0.18, len), edgeMat);
      rightBorder.rotation.x = -Math.PI / 2;
      rightBorder.position.set(w / 2, 0.07, len / 2);

      this.aimGroup.add(rect, tipArrow, leftBorder, rightBorder);
    } else if (spec.shape === 'cone') {
      const halfAngle = spec.width * 0.5;
      // CircleGeometry starts at +X (angle 0) counter-clockwise; rotate so +Z is center
      const sector = new THREE.Mesh(
        new THREE.CircleGeometry(spec.range, 32, Math.PI / 2 - halfAngle, spec.width),
        fillMat,
      );
      sector.rotation.x = -Math.PI / 2;
      sector.rotation.z = Math.PI; // align center toward +Z local
      sector.position.y = 0.06;

      const arcEdge = new THREE.Mesh(
        new THREE.RingGeometry(spec.range - 0.24, spec.range, 32, 1, Math.PI / 2 - halfAngle, spec.width),
        edgeMat,
      );
      arcEdge.rotation.x = -Math.PI / 2;
      arcEdge.rotation.z = Math.PI;
      arcEdge.position.y = 0.07;

      this.aimGroup.add(sector, arcEdge);
    }

    this.aimGroup.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.aimGroup.rotation.y = this.aimYaw;
    this.aimGroup.visible = true;
  }

  public updateProgress(nextProgress: PlayerProgress): void {
    const prevLevel = this.progress.level;
    const prevSword = this.progress.equippedSword;
    const prevArmor = this.progress.equippedArmor;
    const prevSynergy = getActiveSynergy(prevSword, prevArmor)?.id;
    this.progress = nextProgress;
    soundEngine.muted = nextProgress.muted;
    if (prevSword !== nextProgress.equippedSword) {
      this.swapSwordModel(nextProgress.equippedSword);
    }
    if (prevArmor !== nextProgress.equippedArmor) {
      buildShanksArmorGroup(
        this.shanks.armorGroup,
        this.shanks.coatMat,
        this.shanks.trimMat,
        nextProgress.equippedArmor,
      );
    }
    this.recomputeStats(nextProgress.level > prevLevel);

    const nextSynergy = getActiveSynergy(nextProgress.equippedSword, nextProgress.equippedArmor);
    if (nextSynergy && nextSynergy.id !== prevSynergy && nextProgress.level <= prevLevel) {
      this.emitFloatingText(this.playerPos, `SYNERGY: ${nextSynergy.name.toUpperCase()}`, 'haki');
      this.showBanner(`Synergy Active: ${nextSynergy.name}`, nextSynergy.description, 2.4);
    }

    if (nextProgress.level > prevLevel) {
      soundEngine.playDiscovery();
      this.spawnShockwave(this.playerPos.x, 0.35, this.playerPos.z, 7.5, 0xfbbf24, 0.55);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        this.spawnLightningBolt(
          new THREE.Vector3(this.playerPos.x, 0.4, this.playerPos.z),
          new THREE.Vector3(this.playerPos.x + Math.cos(a) * 4.5, 5.2, this.playerPos.z + Math.sin(a) * 4.5),
          0xef4444,
          0.42,
        );
      }
      this.emitFloatingText(this.playerPos, `LEVEL UP! LV. ${nextProgress.level}`, 'level');
      this.showBanner(`Level ${nextProgress.level} Reached!`, 'New Haki Skills, Swords & Cloaks Unlocked', 2.4);
    }
  }

  private swapSwordModel(swordId: SwordId): void {
    if (this.shanks.swordHandle) {
      this.shanks.swordMount.remove(this.shanks.swordHandle.group);
      disposeObject3D(this.shanks.swordHandle.group);
    }
    const newSword = createSwordMesh(swordId);
    this.shanks.swordMount.add(newSword.group);
    this.shanks.swordHandle = newSword;
  }

  private recomputeStats(fullHeal: boolean): void {
    const sword = SWORDS[this.progress.equippedSword];
    const armor = ARMORS[this.progress.equippedArmor];
    const syn = getActiveSynergy(this.progress.equippedSword, this.progress.equippedArmor);
    const vitRank = this.progress.statRanks.stat_vitality || 0;
    const prevMax = this.maxHp;
    this.maxHp = 320 + vitRank * 60 + sword.maxHpBonus + armor.maxHpBonus + (syn?.maxHpBonus || 0);
    if (fullHeal) {
      this.hp = this.maxHp;
    } else if (this.maxHp > prevMax) {
      this.hp = Math.min(this.maxHp, this.hp + (this.maxHp - prevMax));
    } else {
      this.hp = Math.min(this.maxHp, this.hp);
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) this.clearAimPreview();
    if (!paused) {
      this.clock.getDelta();
    }
    this.pushHudSnapshot();
  }

  public restartRun(): void {
    for (const e of this.enemies) {
      this.scene.remove(e.rig.root);
      disposeObject3D(e.rig.root);
    }
    this.enemies = [];
    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
      disposeObject3D(p.mesh);
    }
    this.projectiles = [];
    for (const k of this.knotPickups) {
      this.scene.remove(k.mesh);
      disposeObject3D(k.mesh);
    }
    this.knotPickups = [];
    for (const c of this.chests) {
      this.scene.remove(c.mesh);
      disposeObject3D(c.mesh);
    }
    this.chests = [];
    for (const v of this.customVfxs) {
      this.scene.remove(v.group);
      disposeObject3D(v.group);
    }
    this.customVfxs = [];

    this.playerPos.set(0, 0, 5);
    this.playerYaw = Math.PI;
    this.gameOver = false;
    this.paused = false;
    this.armamentTimer = 0;
    this.armamentDr = 0;
    this.observationTimer = 0;
    this.obsSlowFactor = 0.42;
    this.obsCritBonus = 0;
    this.obsEvadeChance = 0;
    this.obsCounterDamage = 0;
    this.conquerorBuffTimer = 0;
    this.conquerorAtkSpdTimer = 0;
    this.swordSkillCooldown = 0;
    this.skillCooldowns = {};
    this.recomputeStats(true);
    this.startWave(1);
    this.pushHudSnapshot();
  }

  private getBossArchetypeForWave(waveNum: number): EnemyArchetype | null {
    if (waveNum === 3) return 'admiral_kizaru';
    if (waveNum === 5) return 'admiral_fujitora';
    if (waveNum === 6) return 'admiral_akainu';
    if (waveNum === 9) return 'gorosei_saturn';
    if (waveNum === 12) return 'gorosei_nusjuro';
    if (waveNum % 3 === 0 || (waveNum >= 10 && waveNum % 2 === 0)) {
      const cycle: EnemyArchetype[] = [
        'admiral_kizaru',
        'admiral_fujitora',
        'admiral_akainu',
        'emperor_boss',
        'gorosei_saturn',
        'gorosei_nusjuro',
      ];
      return cycle[Math.floor(waveNum / 2) % cycle.length];
    }
    return null;
  }

  private startWave(waveNum: number): void {
    this.wave = waveNum;
    this.callbacks.onReachWave(waveNum);
    this.waveTransitionTimer = 0;
    this.applyRandomArcBiome(waveNum);

    const biome = ARC_BIOMES[this.currentArcId];
    const spawns: EnemyArchetype[] = [];
    // Keep squad size compact so later waves bring STRONGER enemies, never messy swarms
    const count = Math.min(6, 3 + Math.floor(waveNum / 3));

    const bossArch = this.getBossArchetypeForWave(waveNum);
    if (bossArch) {
      spawns.push(bossArch);
      if (waveNum >= 10) {
        spawns.push(waveNum % 2 === 0 ? 'admiral_kizaru' : 'gorosei_saturn');
      }
    }

    for (let i = 0; i < count; i++) {
      const r = Math.random();
      if (waveNum >= 7 && r < 0.34) spawns.push('vice_admiral');
      else if (waveNum >= 5 && r < 0.62) spawns.push('haki_enforcer');
      else if (waveNum >= 3 && r < 0.78) spawns.push('pacifista_cyborg');
      else if (waveNum >= 2 && r < 0.88) spawns.push('armored_commander');
      else if (waveNum >= 2 || r < 0.5) spawns.push('pirate_duelist');
      else spawns.push('marine_seaman');
    }

    this.waveTotalEnemies = spawns.length;
    this.showBanner(
      `Wave ${waveNum} · ${biome.name}`,
      bossArch
        ? `${ENEMY_SPECS[bossArch].name} Approaches!`
        : `${biome.subtitle} · ${spawns.length} Elite Hostiles`,
      2.8,
    );

    spawns.forEach((arch, idx) => {
      const angle = (idx / spawns.length) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 12 + Math.random() * 7.5;
      this.spawnEnemy(arch, Math.cos(angle) * dist, Math.sin(angle) * dist, waveNum);
    });
  }

  private spawnEnemy(archetype: EnemyArchetype, x: number, z: number, waveNum: number): void {
    const spec = ENEMY_SPECS[archetype];
    const rig = createEnemyRig(archetype, this.textures, spec.scale);
    rig.root.position.set(x, 0, z);
    this.scene.add(rig.root);

    // Significantly stronger individual enemies per wave with tightened Haki Knot drops
    const waveHpScale = 1 + (waveNum - 1) * 0.58 + Math.pow(Math.max(0, waveNum - 1), 1.55) * 0.22;
    const waveArmorScale = 1 + (waveNum - 1) * 0.45 + Math.pow(Math.max(0, waveNum - 1), 1.4) * 0.12;
    const waveDmgScale = 1 + (waveNum - 1) * 0.28;
    const waveSpeedScale = Math.min(1.75, 1 + (waveNum - 1) * 0.05);
    const waveKnotScale = 1 + (waveNum - 1) * 0.045;
    const waveXpScale = 1 + (waveNum - 1) * 0.16;

    const maxArmor = Math.round(spec.maxArmor * waveArmorScale);
    rig.armorRing.visible = maxArmor > 0;

    this.enemies.push({
      id: this.nextId++,
      archetype,
      name: spec.name,
      difficulty: spec.difficulty,
      isBoss: Boolean(spec.isBoss),
      hp: Math.round(spec.maxHp * waveHpScale),
      maxHp: Math.round(spec.maxHp * waveHpScale),
      armor: maxArmor,
      maxArmor,
      damage: Math.round(spec.damage * waveDmgScale),
      speed: spec.speed * waveSpeedScale,
      attackRange: spec.attackRange,
      attackCooldown: Math.max(0.58, spec.attackCooldown - (waveNum - 1) * 0.048),
      knotReward: Math.max(1, Math.round(spec.knotReward * waveKnotScale)),
      xpReward: Math.max(6, Math.round(spec.xpReward * waveXpScale)),
      rig,
      pos: rig.root.position,
      yaw: 0,
      walkPhase: Math.random() * Math.PI * 2,
      atkTimer: 0.45 + Math.random() * 0.6,
      windupTimer: 0,
      stunTimer: 0,
      hitFlashTimer: 0,
    });
  }

  private showBanner(title: string, sub: string, duration = 2.4): void {
    this.bannerText = title;
    this.bannerSubtext = sub;
    this.bannerTimer = duration;
  }

  private getCooldownMultiplier(): number {
    const cdRank = this.progress.statRanks.stat_cooldown || 0;
    const armor = ARMORS[this.progress.equippedArmor];
    const syn = getActiveSynergy(this.progress.equippedSword, this.progress.equippedArmor);
    const armorCdr = (armor.cooldownReduction || 0) + (syn?.cooldownReduction || 0);
    return Math.max(0.42, 1 - cdRank * 0.06 - armorCdr);
  }

  public triggerBasicAttack(usePointerAim = false): void {
    if (this.paused || this.gameOver || this.attackCooldown > 0) return;

    this.faceAttackDirection(usePointerAim);
    this.comboStep = (this.comboStep % 3) + 1;
    this.comboResetTimer = 1.1;

    const sword = SWORDS[this.progress.equippedSword];
    const armor = ARMORS[this.progress.equippedArmor];
    const syn = getActiveSynergy(this.progress.equippedSword, this.progress.equippedArmor);
    const agiRank = this.progress.statRanks.stat_agility || 0;
    const strRank = this.progress.statRanks.stat_strength || 0;
    const armorAtkSpd =
      (armor.attackSpeedBonus || 0) +
      (syn?.attackSpeedBonus || 0) +
      (this.conquerorAtkSpdTimer > 0 ? 0.22 : 0);
    const speedMult = 1 + sword.attackSpeedBonus + agiRank * 0.06 + armorAtkSpd;

    this.attackAnimDuration = 0.28 / speedMult;
    this.attackAnimTimer = this.attackAnimDuration;
    this.attackCooldown = 0.25 / speedMult;

    _v1.set(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    this.playerPos.addScaledVector(_v1, 0.55);
    this.clampToArena(this.playerPos, 0.7);

    soundEngine.playSwordSlash(this.comboStep);

    const reach =
      (2.9 + (this.comboStep === 3 ? 0.8 : 0)) *
      (1 + sword.reachBonus) *
      (this.armamentTimer > 0 ? 1.32 : 1);
    const arcHalfAngle =
      this.progress.equippedSword === 'yoru_nightfall'
        ? Math.PI * 0.62
        : this.comboStep === 3
        ? Math.PI * 0.5
        : Math.PI * 0.38;

    const slashColor =
      this.armamentTimer > 0
        ? 0xef4444
        : this.progress.equippedSword === 'yoru_nightfall'
        ? 0x10b981
        : this.comboStep === 3
        ? 0xf43f5e
        : new THREE.Color(sword.glowColor).getHex();

    const rollAngle =
      this.comboStep === 1 ? 0.42 : this.comboStep === 2 ? -0.45 : 0.04;

    this.spawnSlashArc(
      this.playerPos.x,
      1.15,
      this.playerPos.z,
      this.playerYaw,
      reach * 1.02,
      slashColor,
      rollAngle,
      this.comboStep === 3 || this.armamentTimer > 0,
    );

    if (this.comboStep === 3 || this.armamentTimer > 0) {
      const tip = this.playerPos.clone().addScaledVector(_v1, reach * 0.85);
      tip.y = 1.1;
      this.spawnLightningBolt(
        this.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)),
        tip,
        slashColor,
        0.22,
      );
    }

    const baseAtk = 36 + sword.attackBonus;
    const comboMult = this.comboStep === 3 ? 1.45 : this.comboStep === 2 ? 1.15 : 1.0;
    const strMult = 1 + strRank * 0.12 + (this.conquerorBuffTimer > 0 ? 0.22 : 0);
    const armMult = this.armamentTimer > 0 ? 1.48 : 1.0;
    const armorSlashMult = 1 + (armor.basicDamageBonus || 0) + (syn?.allDamageBonus || 0);

    let hitCount = 0;
    for (const e of [...this.enemies]) {
      _v2.subVectors(e.pos, this.playerPos);
      _v2.y = 0;
      const dist = _v2.length();
      if (dist <= reach + 0.65) {
        _v2.normalize();
        const dot = _v1.dot(_v2);
        if (dot >= Math.cos(arcHalfAngle) || dist < 1.35) {
          const dmgRaw = baseAtk * comboMult * strMult * armMult * armorSlashMult;
          const isSplashBonus = this.progress.equippedSword === 'yoru_nightfall' ? 1.25 : 1;
          this.damageEnemy(
            e,
            dmgRaw * isSplashBonus,
            true,
            _v1,
            this.comboStep === 3 ? 3.5 : 1.6,
            this.armamentTimer > 0,
          );
          hitCount++;
        }
      }
    }

    if (hitCount > 0) {
      this.camShake = Math.max(this.camShake, this.comboStep === 3 ? 0.26 : 0.12);
    }

    if (this.progress.equippedSword === 'shusui_tempest' && this.comboStep === 3) {
      this.spawnCrescentProjectile(
        this.playerPos.clone().add(new THREE.Vector3(0, 1.1, 0)),
        _v1.clone(),
        22,
        1.8,
        baseAtk * 1.1 * armMult,
        0xc084fc,
        false,
        false,
        false,
        0,
        0,
      );
    }

    this.pushHudSnapshot();
  }

  public triggerSkillCategory(category: HakiCategory): void {
    this.executeCategorySkill(category, this.getDefaultAimYaw());
  }

  public triggerSwordSkill(): void {
    this.executeSwordSkill(this.getDefaultAimYaw());
  }

  private executeCategorySkill(category: HakiCategory, aimYaw: number): void {
    if (this.paused || this.gameOver) return;
    const skillId = this.progress.equippedByCategory[category];
    if (!skillId) return;
    if ((this.skillCooldowns[skillId] || 0) > 0) return;

    const rank = this.progress.skillRanks[skillId] || 0;
    if (rank <= 0) return;

    const def = ACTIVE_SKILLS[skillId];
    this.skillCooldowns[skillId] = def.cooldown * this.getCooldownMultiplier();
    this.playerYaw = aimYaw;

    const sword = SWORDS[this.progress.equippedSword];
    const armor = ARMORS[this.progress.equippedArmor];
    const syn = getActiveSynergy(this.progress.equippedSword, this.progress.equippedArmor);
    const hakiPotency = 1 + (this.progress.statRanks.stat_haki_potency || 0) * 0.16;
    const armorHakiBonus = (armor.skillDamageBonus || 0) + (syn?.skillDamageBonus || 0);
    const armMult = this.armamentTimer > 0 ? 1.35 : 1.0;
    const skillMult =
      (1 + sword.skillDamageBonus + armorHakiBonus + (syn?.allDamageBonus || 0)) *
      hakiPotency *
      (1 + (rank - 1) * 0.28) *
      armMult;

    // Observation Haki skills NEVER deal damage
    const power =
      def.category === 'observation' || def.basePower <= 0
        ? 0
        : (def.basePower + sword.attackBonus * 1.25) * skillMult;
    const ccMult =
      1 +
      (this.progress.statRanks.stat_conqueror_will || 0) * 0.15 +
      (armor.stunDurationBonus || 0);

    if (def.category === 'armament' && def.buffDuration) {
      this.armamentTimer = Math.max(this.armamentTimer, def.buffDuration + (rank - 1) * 1.2);
      this.armamentDr = Math.max(this.armamentDr, def.damageReduction || 0);
      soundEngine.playArmamentHaki();
    }
    if (def.category === 'observation' && def.buffDuration) {
      this.observationTimer = Math.max(this.observationTimer, def.buffDuration + (rank - 1) * 1.0);
      if (def.slowFactor !== undefined) this.obsSlowFactor = def.slowFactor;
      if (def.evadeChance !== undefined) this.obsEvadeChance = def.evadeChance;
      if (def.critBonus !== undefined) this.obsCritBonus = def.critBonus;
      this.obsCounterDamage = 0;
      soundEngine.playObservationHaki();
    }
    if (def.category === 'conqueror') {
      if (def.buffDuration) {
        this.conquerorBuffTimer = Math.max(this.conquerorBuffTimer, def.buffDuration);
      }
      if (armor.conquerorAtkSpdBuff) {
        this.conquerorAtkSpdTimer = 5.0;
      }
    }

    if (def.healPct) {
      const heal = Math.round(this.maxHp * def.healPct);
      this.hp = Math.min(this.maxHp, this.hp + heal);
      this.emitFloatingText(this.playerPos, `+${heal} HP`, 'heal');
    }

    this.emitFloatingText(this.playerPos, def.name.toUpperCase(), 'haki');

    this.executeDelivery(
      def.id,
      def.aim,
      def.delivery,
      power,
      aimYaw,
      (def.stunDuration || 0) * ccMult,
      Boolean(def.armorShred),
      def.projectileCount || 1,
      def.category === 'conqueror' && this.progress.equippedSword === 'ace_relic' ? 0.1 : 0,
      true,
      Boolean(def.isGryphon),
      false,
    );

    this.pushHudSnapshot();
  }

  private executeSwordSkill(aimYaw: number): void {
    if (this.paused || this.gameOver || this.swordSkillCooldown > 0) return;

    const sword = SWORDS[this.progress.equippedSword];
    const armor = ARMORS[this.progress.equippedArmor];
    const syn = getActiveSynergy(this.progress.equippedSword, this.progress.equippedArmor);
    const sk = sword.swordSkill;
    this.swordSkillCooldown = sk.cooldown * this.getCooldownMultiplier();
    this.playerYaw = aimYaw;

    const strMult = 1 + (this.progress.statRanks.stat_strength || 0) * 0.14;
    const armMult = this.armamentTimer > 0 ? 1.4 : 1.0;
    const armorSwordMult = 1 + (armor.swordSkillDamageBonus || 0) + (syn?.swordSkillDamageBonus || 0) + (syn?.allDamageBonus || 0);
    const power = (sk.basePower + sword.attackBonus * 1.65) * strMult * armMult * armorSwordMult;

    if (armor.swordSkillHealPct) {
      const heal = Math.round(this.maxHp * armor.swordSkillHealPct);
      this.hp = Math.min(this.maxHp, this.hp + heal);
      this.emitFloatingText(this.playerPos, `+${heal} HP`, 'heal');
    }

    this.attackAnimDuration = 0.34;
    this.attackAnimTimer = 0.34;
    this.comboStep = 3;
    soundEngine.playSwordSlash(3);
    this.emitFloatingText(this.playerPos, sk.name.toUpperCase(), 'haki');

    this.executeDelivery(
      sword.id,
      sk.aim,
      sk.delivery,
      power,
      aimYaw,
      1.2,
      Boolean(sk.armorShred),
      1,
      sk.healPct || 0,
      true,
      Boolean(sk.isGryphon),
      sword.id === 'ace_relic',
    );

    this.pushHudSnapshot();
  }

  private executeDelivery(
    skillKey: ActiveSkillId | SwordId,
    aim: SkillAimSpec,
    delivery: SkillDeliveryType,
    power: number,
    aimYaw: number,
    stunDuration: number,
    armorShred: boolean,
    projectileCount: number,
    healOnHitPct: number,
    heavyVfx: boolean,
    isGryphon = false,
    isRogerSlash = false,
  ): void {
    const colorHex = new THREE.Color(aim.color).getHex();
    const forward = new THREE.Vector3(Math.sin(aimYaw), 0, Math.cos(aimYaw)).normalize();
    let anyHit = false;

    // Spawn signature unique 3D VFX matching the specific skill name & theme
    spawnUniqueSkillSignatureVfx(
      this.scene,
      this.customVfxs,
      skillKey,
      this.playerPos,
      aimYaw,
      aim.range,
      colorHex,
    );

    // Thick black & red Haki lightning burst around Shanks on every skill cast!
    const boltBurstCount = heavyVfx ? 10 : 6;
    for (let i = 0; i < boltBurstCount; i++) {
      const a = (i / boltBurstCount) * Math.PI * 2 + Math.random() * 0.3;
      const reachR = Math.min(aim.range * 0.72, 6.5);
      this.spawnLightningBolt(
        new THREE.Vector3(this.playerPos.x, 1.35, this.playerPos.z),
        new THREE.Vector3(
          this.playerPos.x + Math.cos(a) * reachR,
          0.25 + Math.random() * 2.4,
          this.playerPos.z + Math.sin(a) * reachR,
        ),
        colorHex,
        0.38,
      );
    }

    if (delivery === 'radial_burst' || delivery === 'buff_stance') {
      soundEngine.playConquerorsHaki();
      this.camShake = Math.max(this.camShake, 0.48);
      this.camFovOffset = 4.5;
      this.spawnGroundDecal(this.playerPos.x, this.playerPos.z, aim.range * 0.85, 2.8);
      this.spawnShockwave(this.playerPos.x, 0.35, this.playerPos.z, aim.range, colorHex, 0.52);
      this.spawnSlashArc(this.playerPos.x, 1.2, this.playerPos.z, aimYaw, Math.min(6, aim.range * 0.6), colorHex, 0.1, true);

      if (power > 0 || stunDuration > 0 || armorShred) {
        for (const e of [...this.enemies]) {
          _v1.subVectors(e.pos, this.playerPos).setY(0);
          const dist = _v1.length();
          if (dist <= aim.range) {
            if (dist > 0.01) _v1.normalize();
            else _v1.copy(forward);
            if (power > 0) {
              this.damageEnemy(e, power, true, _v1, e.isBoss ? 2.0 : 5.8, armorShred);
            } else {
              this.applyNonDamagingSkillUtility(e, stunDuration, armorShred);
            }
            if (stunDuration > 0 && e.hp > 0) {
              e.stunTimer = Math.max(e.stunTimer, e.isBoss ? stunDuration * 0.45 : stunDuration);
            }
            anyHit = true;
          }
        }
      }
    } else if (delivery === 'cone_blast') {
      soundEngine.playDivineDeparture(isRogerSlash);
      this.camShake = Math.max(this.camShake, 0.48);
      this.spawnSlashArc(this.playerPos.x, 1.2, this.playerPos.z, aimYaw, aim.range * 0.88, colorHex, 0.14, true);
      this.spawnSlashArc(this.playerPos.x, 1.45, this.playerPos.z, aimYaw, aim.range * 0.7, 0xef4444, -0.2, true);
      this.spawnShockwave(
        this.playerPos.x + forward.x * 2.5,
        0.35,
        this.playerPos.z + forward.z * 2.5,
        aim.range * 0.7,
        colorHex,
        0.42,
      );
      const cosHalf = Math.cos(aim.width * 0.5);
      for (const e of [...this.enemies]) {
        _v1.subVectors(e.pos, this.playerPos).setY(0);
        const dist = _v1.length();
        if (dist <= aim.range + 0.6) {
          if (dist > 0.01) _v1.normalize();
          if (_v1.dot(forward) >= cosHalf || dist < 1.8) {
            if (power > 0) {
              this.damageEnemy(e, power, true, forward, e.isBoss ? 2.2 : 5.5, armorShred);
            } else {
              this.applyNonDamagingSkillUtility(e, stunDuration, armorShred);
            }
            if (stunDuration > 0 && e.hp > 0) {
              e.stunTimer = Math.max(e.stunTimer, e.isBoss ? stunDuration * 0.45 : stunDuration);
            }
            anyHit = true;
          }
        }
      }
    } else if (delivery === 'line_projectile') {
      soundEngine.playDivineDeparture(isRogerSlash);
      this.camShake = Math.max(this.camShake, 0.65);
      this.camFovOffset = 6;
      this.spawnGroundDecal(this.playerPos.x + forward.x * 2, this.playerPos.z + forward.z * 2, 4.4, 2.8);
      this.spawnSlashArc(this.playerPos.x, 1.25, this.playerPos.z, aimYaw, 4.8, colorHex, 0.15, true);

      if (power > 0) {
        const spread = projectileCount === 1 ? [0] : projectileCount === 2 ? [-0.24, 0.24] : [-0.3, 0, 0.3];
        for (const angOff of spread) {
          const yaw = aimYaw + angOff;
          const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).normalize();
          this.spawnCrescentProjectile(
            this.playerPos.clone().add(new THREE.Vector3(0, 1.3, 0)),
            dir,
            27,
            aim.width * 0.56,
            power,
            colorHex,
            true,
            isGryphon,
            armorShred,
            stunDuration,
            healOnHitPct,
            isRogerSlash,
          );
        }
      }
    } else if (delivery === 'sky_bolts') {
      soundEngine.playConquerorsHaki();
      this.camShake = Math.max(this.camShake, 0.6);
      const targets = [...this.enemies]
        .filter((e) => e.pos.distanceTo(this.playerPos) <= aim.range)
        .slice(0, 12);
      for (const e of targets) {
        this.spawnLightningBolt(
          new THREE.Vector3(e.pos.x, 13.5, e.pos.z),
          new THREE.Vector3(e.pos.x, 0.2, e.pos.z),
          colorHex,
          0.52,
        );
        this.spawnShockwave(e.pos.x, 0.2, e.pos.z, 3.6, colorHex, 0.42);
        if (power > 0) {
          this.damageEnemy(e, power, true, forward, 1.8, armorShred);
        } else {
          this.applyNonDamagingSkillUtility(e, stunDuration, armorShred);
        }
        if (stunDuration > 0 && e.hp > 0) {
          e.stunTimer = Math.max(e.stunTimer, e.isBoss ? stunDuration * 0.45 : stunDuration);
        }
        anyHit = true;
      }
      // Ambient storm lightning strikes around the dome so sky barrage always feels dramatic
      const extraStrikes = Math.max(4, 7 - targets.length);
      for (let s = 0; s < extraStrikes; s++) {
        const a = (s / extraStrikes) * Math.PI * 2 + Math.random() * 0.5;
        const r = aim.range * (0.3 + Math.random() * 0.55);
        const lx = this.playerPos.x + Math.cos(a) * r;
        const lz = this.playerPos.z + Math.sin(a) * r;
        this.spawnLightningBolt(
          new THREE.Vector3(lx, 12.8, lz),
          new THREE.Vector3(lx, 0.15, lz),
          colorHex,
          0.46,
        );
        this.spawnShockwave(lx, 0.18, lz, 2.4, colorHex, 0.35);
      }
    } else if (delivery === 'vortex_pull') {
      soundEngine.playSwordSlash(3);
      this.camShake = Math.max(this.camShake, 0.45);
      this.spawnSlashArc(this.playerPos.x, 1.15, this.playerPos.z, aimYaw, aim.range * 0.72, colorHex, 0.12, true);
      this.spawnSlashArc(this.playerPos.x, 1.45, this.playerPos.z, aimYaw + Math.PI, aim.range * 0.72, 0xef4444, -0.18, true);
      this.spawnShockwave(this.playerPos.x, 0.3, this.playerPos.z, aim.range, colorHex, 0.48);
      for (const e of [...this.enemies]) {
        _v1.subVectors(this.playerPos, e.pos).setY(0);
        const dist = _v1.length();
        if (dist <= aim.range) {
          if (dist > 0.1) _v1.normalize();
          if (!e.isBoss) e.pos.addScaledVector(_v1, Math.min(dist - 1.5, 4.2));
          if (power > 0) {
            this.damageEnemy(e, power, true, _v1.clone().negate(), 2.2, armorShred);
          } else {
            this.applyNonDamagingSkillUtility(e, stunDuration, armorShred);
          }
          if (stunDuration > 0 && e.hp > 0) {
            e.stunTimer = Math.max(e.stunTimer, e.isBoss ? stunDuration * 0.4 : stunDuration);
          }
          anyHit = true;
        }
      }
    } else if (delivery === 'dash_slash') {
      soundEngine.playSwordSlash(3);
      const startPos = this.playerPos.clone();
      this.playerPos.addScaledVector(forward, Math.min(aim.range * 0.72, 9.5));
      this.clampToArena(this.playerPos, 0.7);
      this.invulnTimer = Math.max(this.invulnTimer, 0.45);
      if (power > 0) {
        this.spawnSlashArc(this.playerPos.x, 1.15, this.playerPos.z, aimYaw, 4.2, colorHex, 0.2, true);
      } else {
        this.spawnShockwave(this.playerPos.x, 0.35, this.playerPos.z, 3.6, colorHex, 0.35);
      }
      this.spawnLightningBolt(
        startPos.clone().add(new THREE.Vector3(0, 1.1, 0)),
        this.playerPos.clone().add(new THREE.Vector3(0, 1.1, 0)),
        colorHex,
        0.34,
      );

      if (power > 0) {
        for (const e of [...this.enemies]) {
          const proj = _v2.subVectors(e.pos, startPos).setY(0).dot(forward);
          if (proj >= -1 && proj <= aim.range + 1) {
            const closest = _v3.copy(startPos).addScaledVector(forward, Math.max(0, proj));
            if (closest.distanceTo(e.pos) <= aim.width + 0.8) {
              this.damageEnemy(e, power, true, forward, 3.2, armorShred);
              anyHit = true;
            }
          }
        }
      }
    }

    if (anyHit && healOnHitPct > 0) {
      const heal = Math.round(this.maxHp * healOnHitPct);
      this.hp = Math.min(this.maxHp, this.hp + heal);
      this.emitFloatingText(this.playerPos, `+${heal} HP`, 'heal');
    }
  }

  private applyNonDamagingSkillUtility(
    e: EnemyInstance,
    stunDuration: number,
    armorShred: boolean,
  ): void {
    if (armorShred && e.armor > 0) {
      const shred = Math.max(20, Math.round(e.maxArmor * 0.5));
      e.armor = Math.max(0, e.armor - shred);
      if (e.armor <= 0) {
        e.rig.armorRing.visible = false;
        this.emitFloatingText(e.pos, 'ARMOR BROKEN!', 'armor');
        const armor = ARMORS[this.progress.equippedArmor];
        if (armor.armorBreakHealPct) {
          const heal = Math.round(this.maxHp * armor.armorBreakHealPct);
          this.hp = Math.min(this.maxHp, this.hp + heal);
          this.emitFloatingText(this.playerPos, `+${heal} HP`, 'heal');
        }
      } else {
        this.emitFloatingText(e.pos, 'WEAKPOINT EXPOSED', 'armor');
      }
    } else if (stunDuration > 0) {
      this.emitFloatingText(e.pos, 'DISORIENTED', 'evade');
    }
  }

  public triggerDash(): void {
    if (this.paused || this.gameOver || this.dashCooldown > 0 || this.dashTimer > 0) return;

    const moveDir = this.getDesiredMoveVector();
    if (moveDir.lengthSq() > 0.01) {
      this.dashDir.copy(moveDir).normalize();
      this.playerYaw = Math.atan2(this.dashDir.x, this.dashDir.z);
    } else {
      this.dashDir.set(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    }

    this.dashTimer = 0.18;
    this.dashCooldown = 1.45;
    this.invulnTimer = Math.max(this.invulnTimer, 0.25);
    if ((ARMORS[this.progress.equippedArmor].dashDefenseBonus || 0) > 0) {
      this.dashGuardTimer = 2.0;
    }
    soundEngine.playSwordSlash(2);
    this.spawnShockwave(this.playerPos.x, 0.25, this.playerPos.z, 1.8, 0xf8fafc, 0.22);
    this.pushHudSnapshot();
  }

  private faceAttackDirection(usePointerAim: boolean): void {
    if (usePointerAim && this.hasPointerAim) {
      _v1.subVectors(this.pointerAimPos, this.playerPos);
      _v1.y = 0;
      if (_v1.lengthSq() > 0.05) {
        this.playerYaw = Math.atan2(_v1.x, _v1.z);
        return;
      }
    }
    this.playerYaw = this.getDefaultAimYaw();
  }

  private damageEnemy(
    e: EnemyInstance,
    rawAmount: number,
    canCrit: boolean,
    knockDir: THREE.Vector3,
    knockStrength: number,
    ignoreArmor = false,
  ): void {
    if (e.hp <= 0) return;

    const sword = SWORDS[this.progress.equippedSword];
    const armor = ARMORS[this.progress.equippedArmor];
    const syn = getActiveSynergy(this.progress.equippedSword, this.progress.equippedArmor);
    const precRank = this.progress.statRanks.stat_precision || 0;
    const obsBonus = this.observationTimer > 0 ? this.obsCritBonus : 0;
    const armorCritChance = (armor.critChanceBonus || 0) + (syn?.critChanceBonus || 0);
    const armorCritDmg = (armor.critDamageBonus || 0) + (syn?.critDamageBonus || 0);
    const critChance = Math.min(1, 0.08 + sword.critChanceBonus + precRank * 0.05 + obsBonus + armorCritChance);
    const isCrit = canCrit && Math.random() < critChance;
    const critMult = 1.65 + precRank * 0.15 + armorCritDmg;
    const allDmgBonus = 1 + (armor.allDamageBonus || 0) + (syn?.allDamageBonus || 0);

    let dmg = Math.max(1, Math.round(rawAmount * allDmgBonus * (isCrit ? critMult : 1)));

    // Enemy Armor Shield absorption
    if (e.armor > 0) {
      if (ignoreArmor) {
        // Armament / Ryuo / Armor Shred shatters enemy armor at 2.2x efficiency!
        const armorDmg = Math.min(e.armor, Math.round(dmg * 1.4));
        e.armor = Math.max(0, e.armor - armorDmg);
      } else {
        const absorbed = Math.min(e.armor, Math.round(dmg * 0.55));
        e.armor = Math.max(0, e.armor - absorbed);
        dmg = Math.max(1, dmg - Math.round(absorbed * 0.65));
      }
      if (e.armor <= 0) {
        e.rig.armorRing.visible = false;
        this.emitFloatingText(e.pos, 'ARMOR BROKEN!', 'armor');
        if (armor.armorBreakHealPct) {
          const heal = Math.round(this.maxHp * armor.armorBreakHealPct);
          this.hp = Math.min(this.maxHp, this.hp + heal);
          this.emitFloatingText(this.playerPos, `+${heal} HP`, 'heal');
        }
      }
    }

    e.hp -= dmg;
    e.hitFlashTimer = 0.14;
    e.pos.addScaledVector(knockDir, e.isBoss ? knockStrength * 0.25 : knockStrength * 0.55);
    this.clampToArena(e.pos, 0.8);

    soundEngine.playHit(isCrit);
    this.emitFloatingText(e.pos, isCrit ? `${dmg}!` : `${dmg}`, isCrit ? 'crit' : 'damage');

    if (e.hp <= 0) {
      this.handleEnemyDefeated(e);
    }
  }

  private handleEnemyDefeated(e: EnemyInstance): void {
    this.scene.remove(e.rig.root);
    disposeObject3D(e.rig.root);
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);

    this.callbacks.onRecordKill();
    this.callbacks.onEarnXp(e.xpReward);

    const regenRank = this.progress.statRanks.stat_regeneration || 0;
    const syn = getActiveSynergy(this.progress.equippedSword, this.progress.equippedArmor);
    const killHeal = regenRank * 4 + (syn?.lifestealOnKillHp || 0);
    if (killHeal > 0) {
      this.hp = Math.min(this.maxHp, this.hp + killHeal);
    }

    // Tightened Haki Knot drops guaranteed on every defeated enemy
    const greedRank = this.progress.statRanks.stat_knot_greed || 0;
    const cutlassBonus = this.progress.equippedSword === 'east_blue_cutlass' ? 0.25 : 0;
    const reward = Math.max(
      1,
      Math.round(e.knotReward * (1 + greedRank * 0.1 + cutlassBonus)),
    );
    this.spawnKnotPickup(e.pos.x, e.pos.z, reward);

    if (e.isBoss) {
      this.spawnTreasureChest(e.pos.x, e.pos.z);
    }
  }

  private spawnKnotPickup(x: number, z: number, amount: number): void {
    const geo = new THREE.TorusKnotGeometry(0.22, 0.075, 36, 8, 2, 3);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xdc2626,
      emissiveIntensity: 0.95,
      roughness: 0.2,
      metalness: 0.85,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0.75, z);
    this.scene.add(mesh);

    this.knotPickups.push({
      mesh,
      pos: mesh.position,
      vel: new THREE.Vector3((Math.random() - 0.5) * 4, 3.5, (Math.random() - 0.5) * 4),
      amount,
      age: 0,
    });
  }

  private spawnTreasureChest(x: number, z: number): void {
    const mesh = createTreasureChestMesh();
    mesh.position.set(x, 0, z);
    this.clampToArena(mesh.position, 2);
    this.scene.add(mesh);
    this.chests.push({ mesh, pos: mesh.position, age: 0 });
    this.emitFloatingText(mesh.position, 'RELIC CHEST!', 'haki');
  }

  private openChest(chest: ChestInstance): void {
    this.scene.remove(chest.mesh);
    disposeObject3D(chest.mesh);
    const idx = this.chests.indexOf(chest);
    if (idx !== -1) this.chests.splice(idx, 1);

    soundEngine.playDiscovery();
    this.spawnShockwave(chest.pos.x, 0.5, chest.pos.z, 4.5, 0xfbbf24, 0.5);

    const lockedSwords = DISCOVERABLE_SWORDS.filter(
      (id) => !this.progress.ownedSwords.includes(id),
    );
    const lockedArmors = DISCOVERABLE_ARMORS.filter(
      (id) => !this.progress.ownedArmors.includes(id),
    );

    if (lockedSwords.length > 0 && (lockedArmors.length === 0 || Math.random() < 0.55)) {
      const discovered = lockedSwords[Math.floor(Math.random() * lockedSwords.length)];
      this.callbacks.onDiscoverGear(discovered, null, 3);
      this.showBanner('Sword Discovered!', `${SWORDS[discovered].name} added to your Armory`, 3.2);
    } else if (lockedArmors.length > 0) {
      const discoveredArmor = lockedArmors[Math.floor(Math.random() * lockedArmors.length)];
      this.callbacks.onDiscoverGear(null, discoveredArmor, 3);
      this.showBanner('Cloak Discovered!', `${ARMORS[discoveredArmor].name} added to your Armory`, 3.2);
    } else {
      const bonus = 5;
      this.callbacks.onDiscoverGear(null, null, bonus);
      this.emitFloatingText(chest.pos, `+${bonus} Haki Knots`, 'knot');
    }
  }

  private spawnSlashArc(
    x: number,
    y: number,
    z: number,
    yaw: number,
    radius: number,
    colorHex: number,
    roll: number,
    heavyHaki = false,
  ): void {
    const group = new THREE.Group();
    const mats: THREE.MeshBasicMaterial[] = [];

    // Sculpted thick tapered crescent blade-arc via ExtrudeGeometry
    const outerR = Math.max(1.8, radius);
    const innerR = outerR * 0.42;
    const shape = new THREE.Shape();
    const segs = 22;
    const startA = -Math.PI * 0.46;
    const endA = Math.PI * 0.46;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const a = THREE.MathUtils.lerp(startA, endA, t);
      const px = Math.cos(a) * outerR;
      const py = Math.sin(a) * outerR;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    for (let i = segs; i >= 0; i--) {
      const t = i / segs;
      const a = THREE.MathUtils.lerp(startA, endA, t);
      // Taper thicker in middle, razor-sharp at ends
      const thicknessFactor = Math.sin(t * Math.PI);
      const r = THREE.MathUtils.lerp(outerR * 0.96, innerR, thicknessFactor);
      shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();

    const arcGeo = new THREE.ExtrudeGeometry(shape, {
      depth: heavyHaki ? 0.22 : 0.14,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: 2,
    });
    arcGeo.translate(0, 0, heavyHaki ? -0.11 : -0.07);

    const outerMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    mats.push(outerMat);
    const outerMesh = new THREE.Mesh(arcGeo, outerMat);
    group.add(outerMesh);

    // Thick inner obsidian-black Haki edge ribbon
    const blackMat = new THREE.MeshBasicMaterial({
      color: 0x070409,
      transparent: true,
      opacity: heavyHaki ? 0.92 : 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    mats.push(blackMat);
    const coreMesh = new THREE.Mesh(
      new THREE.TorusGeometry(outerR * 0.88, heavyHaki ? 0.16 : 0.1, 8, 26, Math.PI * 0.86),
      blackMat,
    );
    coreMesh.rotation.z = -Math.PI * 0.43;
    group.add(coreMesh);

    // Glowing crimson/white trailing rim torus
    const rimMat = new THREE.MeshBasicMaterial({
      color: heavyHaki ? 0xef4444 : 0xffffff,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    mats.push(rimMat);
    const rimMesh = new THREE.Mesh(
      new THREE.TorusGeometry(outerR * 0.98, heavyHaki ? 0.11 : 0.075, 8, 26, Math.PI * 0.9),
      rimMat,
    );
    rimMesh.rotation.z = -Math.PI * 0.45;
    group.add(rimMesh);

    group.position.set(x, y, z);
    group.rotation.order = 'YXZ';
    group.rotation.y = yaw - Math.PI / 2;
    group.rotation.x = Math.PI / 2;
    group.rotation.z = roll;
    this.scene.add(group);
    this.slashVfxs.push({
      group,
      mats,
      life: heavyHaki ? 0.24 : 0.2,
      maxLife: heavyHaki ? 0.24 : 0.2,
      startScale: 0.78,
      endScale: 1.24,
    });
  }

  private spawnCrescentProjectile(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    speed: number,
    radius: number,
    damage: number,
    colorHex: number,
    isHeavy: boolean,
    isGryphon: boolean,
    armorShred: boolean,
    stunDuration: number,
    healPct: number,
    isRogerSlash = false,
  ): void {
    let group: THREE.Group;

    if (isGryphon) {
      group = createGryphonProjectileMesh(radius, colorHex);
    } else if (isRogerSlash) {
      group = createRogerKamusariMesh(radius, colorHex);
    } else {
      group = new THREE.Group();
      const outerGeo = new THREE.TorusGeometry(radius, isHeavy ? 0.36 : 0.18, 10, 28, Math.PI * 0.94);
      const outerMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.95,
      });
      const outer = new THREE.Mesh(outerGeo, outerMat);
      outer.rotation.x = Math.PI / 2;
      outer.rotation.z = -Math.PI * 0.47;
      group.add(outer);

      const coreGeo = new THREE.TorusGeometry(radius * 0.9, isHeavy ? 0.22 : 0.11, 8, 24, Math.PI * 0.88);
      const coreMat = new THREE.MeshBasicMaterial({ color: 0x070409 });
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.rotation.x = Math.PI / 2;
      core.rotation.z = -Math.PI * 0.44;
      group.add(core);
    }

    group.position.copy(origin);
    group.rotation.y = Math.atan2(dir.x, dir.z);

    this.scene.add(group);
    this.projectiles.push({
      mesh: group,
      pos: group.position,
      dir,
      speed,
      radius,
      damage,
      life: isHeavy ? 1.0 : 0.65,
      maxLife: isHeavy ? 1.0 : 0.65,
      isHeavy,
      isGryphon,
      armorShred,
      stunDuration,
      healPct,
      hitIds: new Set<number>(),
    });
  }

  private spawnShockwave(x: number, y: number, z: number, maxRadius: number, colorHex: number, duration: number): void {
    const group = new THREE.Group();
    const mats: THREE.MeshBasicMaterial[] = [];

    const outerMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    mats.push(outerMat);
    const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.66, 1.0, 40), outerMat);
    outerRing.rotation.x = -Math.PI / 2;
    group.add(outerRing);

    // Thick inner obsidian black Haki shockwave band
    const blackMat = new THREE.MeshBasicMaterial({
      color: 0x070409,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    mats.push(blackMat);
    const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.48, 0.72, 40), blackMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.015;
    group.add(innerRing);

    group.position.set(x, y, z);
    this.scene.add(group);
    this.shockwaves.push({ group, mats, life: duration, maxLife: duration, maxRadius });
  }

  private spawnLightningBolt(start: THREE.Vector3, end: THREE.Vector3, colorHex: number, duration: number): void {
    const pts: THREE.Vector3[] = [];
    const segs = 7;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = new THREE.Vector3().lerpVectors(start, end, t);
      if (i > 0 && i < segs) {
        p.x += (Math.random() - 0.5) * 1.6;
        p.y += (Math.random() - 0.5) * 1.0;
        p.z += (Math.random() - 0.5) * 1.6;
      }
      pts.push(p);
    }

    const curve = new THREE.CatmullRomCurve3(pts);
    const group = new THREE.Group();
    const mats: THREE.MeshBasicMaterial[] = [];

    // Outer thick red/accent Conqueror Haki lightning sheath
    const outerMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });
    mats.push(outerMat);
    const outerTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.14, 6, false), outerMat);
    group.add(outerTube);

    // Inner thick obsidian black Haki lightning core
    const blackMat = new THREE.MeshBasicMaterial({
      color: 0x060308,
      transparent: true,
      opacity: 0.96,
    });
    mats.push(blackMat);
    const coreTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.068, 6, false), blackMat);
    group.add(coreTube);

    this.scene.add(group);
    this.bolts.push({ group, mats, life: duration, maxLife: duration });
  }

  private spawnGroundDecal(x: number, z: number, radius: number, duration: number): void {
    const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
    const mat = new THREE.MeshBasicMaterial({
      map: this.textures.hakiCrack,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = Math.random() * Math.PI * 2;
    mesh.position.set(x, 0.03, z);
    this.scene.add(mesh);
    this.decals.push({ mesh, mat, life: duration, maxLife: duration });
  }

  private emitFloatingText(worldPos: THREE.Vector3, text: string, kind: FloatingTextEvent['kind']): void {
    _v3.copy(worldPos);
    _v3.y += 2.1;
    _v3.project(this.camera);
    if (_v3.z > 1) return;
    const x = (_v3.x * 0.5 + 0.5) * 100;
    const y = (-_v3.y * 0.5 + 0.5) * 100;
    this.callbacks.onFloatingText({ id: this.nextId++, text, x, y, kind });
  }

  private getDesiredMoveVector(): THREE.Vector3 {
    let mx = this.joystickVec.x;
    let mz = this.joystickVec.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) mz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) mz += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    _v1.set(mx, 0, mz);
    if (_v1.lengthSq() > 1) _v1.normalize();
    return _v1;
  }

  private clampToArena(pos: THREE.Vector3, margin = 0.8): void {
    const maxR = ARENA_RADIUS - margin;
    const rSq = pos.x * pos.x + pos.z * pos.z;
    if (rSq > maxR * maxR) {
      const r = Math.sqrt(rSq);
      pos.x = (pos.x / r) * maxR;
      pos.z = (pos.z / r) * maxR;
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    if (!this.paused && !this.gameOver) {
      this.updateSimulation(rawDt, elapsed);
    }
    this.updateCamera(rawDt);

    this.textures.oceanWater.offset.x = (elapsed * 0.012) % 1;
    this.textures.oceanWater.offset.y = (elapsed * 0.008) % 1;
    for (let i = 0; i < this.arena.braziers.length; i++) {
      this.arena.braziers[i].intensity = 4.2 + Math.sin(elapsed * 7 + i * 1.9) * 0.7;
    }

    this.renderer.render(this.scene, this.camera);

    this.hudThrottle += rawDt;
    if (this.hudThrottle >= 0.06) {
      this.hudThrottle = 0;
      this.pushHudSnapshot();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateSimulation(dt: number, elapsed: number): void {
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.dashGuardTimer > 0) this.dashGuardTimer = Math.max(0, this.dashGuardTimer - dt);
    if (this.swordSkillCooldown > 0) this.swordSkillCooldown = Math.max(0, this.swordSkillCooldown - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
        this.bannerSubtext = null;
      }
    }

    for (const id of Object.keys(this.skillCooldowns)) {
      if (this.skillCooldowns[id] > 0) {
        this.skillCooldowns[id] = Math.max(0, this.skillCooldowns[id] - dt);
      }
    }

    if (this.armamentTimer > 0) {
      this.armamentTimer = Math.max(0, this.armamentTimer - dt);
      if (this.armamentTimer <= 0) this.armamentDr = 0;
    }
    if (this.observationTimer > 0) {
      this.observationTimer = Math.max(0, this.observationTimer - dt);
      if (this.observationTimer <= 0) {
        this.obsCritBonus = 0;
        this.obsEvadeChance = 0;
        this.obsCounterDamage = 0;
      }
    }
    if (this.conquerorBuffTimer > 0) {
      this.conquerorBuffTimer = Math.max(0, this.conquerorBuffTimer - dt);
    }
    if (this.conquerorAtkSpdTimer > 0) {
      this.conquerorAtkSpdTimer = Math.max(0, this.conquerorAtkSpdTimer - dt);
    }

    const sword = SWORDS[this.progress.equippedSword];
    const armor = ARMORS[this.progress.equippedArmor];
    const agiRank = this.progress.statRanks.stat_agility || 0;
    const moveSpeed = 7.6 * (1 + sword.moveSpeedBonus + armor.moveSpeedBonus + agiRank * 0.05);

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.playerPos.addScaledVector(this.dashDir, 22 * dt);
      this.clampToArena(this.playerPos, 0.7);
    } else {
      const moveVec = this.getDesiredMoveVector();
      const mag = moveVec.length();
      if (mag > 0.05) {
        this.playerPos.addScaledVector(moveVec, moveSpeed * dt);
        this.clampToArena(this.playerPos, 0.7);
        if (this.attackAnimTimer <= 0) {
          const targetYaw = Math.atan2(moveVec.x, moveVec.z);
          this.playerYaw = this.lerpAngle(this.playerYaw, targetYaw, 1 - Math.exp(-14 * dt));
        }
        this.walkPhase += dt * 11 * Math.min(1, mag);
      } else {
        this.walkPhase = THREE.MathUtils.damp(this.walkPhase, 0, 8, dt);
      }
    }

    this.shanks.root.position.copy(this.playerPos);
    this.shanks.root.rotation.y = this.playerYaw;
    if (this.aimActiveTarget) {
      this.aimGroup.position.set(this.playerPos.x, 0, this.playerPos.z);
    }

    const isMoving = this.getDesiredMoveVector().lengthSq() > 0.01 || this.dashTimer > 0;
    this.shanks.leftLeg.rotation.x = isMoving ? Math.sin(this.walkPhase) * 0.58 : 0;
    this.shanks.rightLeg.rotation.x = isMoving ? -Math.sin(this.walkPhase) * 0.58 : 0;
    this.shanks.cape.rotation.x = isMoving ? 0.35 + Math.sin(elapsed * 9) * 0.08 : 0.1 + Math.sin(elapsed * 2.5) * 0.04;

    if (this.attackAnimTimer > 0) {
      this.attackAnimTimer = Math.max(0, this.attackAnimTimer - dt);
      const t = Math.min(1, 1 - this.attackAnimTimer / this.attackAnimDuration);
      if (this.comboStep === 1) {
        // Combo 1: Forehand Diagonal Slash (High-Right -> Low-Left)
        if (t < 0.26) {
          const u = 1 - Math.pow(1 - t / 0.26, 2);
          this.shanks.rightShoulder.rotation.set(-0.35 - 1.3 * u, -0.65 * u, 0.25 - 1.1 * u);
          this.shanks.rightForearm.rotation.x = -0.28 - 0.82 * u;
          this.shanks.swordMount.rotation.set(Math.PI / 2 - 0.35 * u, 0, -0.45 * u);
          this.shanks.torso.rotation.set(-0.14 * u, -0.52 * u, 0);
          this.shanks.bodyPivot.position.set(0, 0, -0.08 * u);
          this.shanks.bodyPivot.rotation.x = -0.06 * u;
        } else if (t < 0.72) {
          const u = 1 - Math.pow(1 - (t - 0.26) / 0.46, 3);
          this.shanks.rightShoulder.rotation.set(-1.65 + 2.2 * u, -0.65 + 1.6 * u, -0.85 + 2.0 * u);
          this.shanks.rightForearm.rotation.x = -1.1 + 1.0 * u;
          this.shanks.swordMount.rotation.set(Math.PI / 2 - 0.35 + 0.9 * u, 0, -0.45 + 1.17 * u);
          this.shanks.torso.rotation.set(-0.14 + 0.38 * u, -0.52 + 1.17 * u, 0);
          this.shanks.bodyPivot.position.set(0, 0, Math.sin(u * Math.PI) * 0.28);
          this.shanks.bodyPivot.rotation.x = 0.14 * u;
        } else {
          const u = (t - 0.72) / 0.28;
          this.shanks.rightShoulder.rotation.set(0.55 - 0.55 * u, 0.95 * (1 - u), 1.15 - 0.65 * u);
          this.shanks.rightForearm.rotation.x = -0.1 - 0.18 * u;
          this.shanks.swordMount.rotation.set(Math.PI / 2 + 0.55 * (1 - u), 0, 0.72 * (1 - u));
          this.shanks.torso.rotation.set(0.24 * (1 - u), 0.65 * (1 - u), 0);
          this.shanks.bodyPivot.position.set(0, 0, 0.08 * (1 - u));
          this.shanks.bodyPivot.rotation.x = 0.14 * (1 - u);
        }
      } else if (this.comboStep === 2) {
        // Combo 2: Reverse Backhand Sweep (Low-Left -> High-Right)
        if (t < 0.24) {
          const u = 1 - Math.pow(1 - t / 0.24, 2);
          this.shanks.rightShoulder.rotation.set(-0.35 + 0.5 * u, 0.95 * u, 0.25 + 0.95 * u);
          this.shanks.rightForearm.rotation.x = -0.28 - 0.62 * u;
          this.shanks.swordMount.rotation.set(Math.PI / 2 + 0.3 * u, 0, 0.95 * u);
          this.shanks.torso.rotation.set(0.12 * u, 0.58 * u, 0);
          this.shanks.bodyPivot.position.set(0, 0, -0.06 * u);
          this.shanks.bodyPivot.rotation.x = 0.05 * u;
        } else if (t < 0.72) {
          const u = 1 - Math.pow(1 - (t - 0.24) / 0.48, 3);
          this.shanks.rightShoulder.rotation.set(0.15 - 1.0 * u, 0.95 - 1.8 * u, 1.2 - 2.15 * u);
          this.shanks.rightForearm.rotation.x = -0.9 + 0.75 * u;
          this.shanks.swordMount.rotation.set(Math.PI / 2 + 0.3 - 0.55 * u, 0, 0.95 - 1.8 * u);
          this.shanks.torso.rotation.set(0.12 + 0.06 * u, 0.58 - 1.16 * u, 0);
          this.shanks.bodyPivot.position.set(0, 0, Math.sin(u * Math.PI) * 0.32);
          this.shanks.bodyPivot.rotation.x = 0.12 * u;
        } else {
          const u = (t - 0.72) / 0.28;
          this.shanks.rightShoulder.rotation.set(-0.85 + 0.5 * u, -0.85 * (1 - u), -0.95 + 1.1 * u);
          this.shanks.rightForearm.rotation.x = -0.15 - 0.13 * u;
          this.shanks.swordMount.rotation.set(Math.PI / 2 - 0.25 * (1 - u), 0, -0.85 * (1 - u));
          this.shanks.torso.rotation.set(0.18 * (1 - u), -0.58 * (1 - u), 0);
          this.shanks.bodyPivot.position.set(0, 0, 0.08 * (1 - u));
          this.shanks.bodyPivot.rotation.x = 0.12 * (1 - u);
        }
      } else {
        // Combo 3: Overhead Vertical-Crescent Finisher
        if (t < 0.3) {
          const u = 1 - Math.pow(1 - t / 0.3, 2);
          this.shanks.rightShoulder.rotation.set(-0.35 - 2.0 * u, -0.15 * u, 0.25 - 0.43 * u);
          this.shanks.rightForearm.rotation.x = -0.28 - 0.87 * u;
          this.shanks.swordMount.rotation.set(Math.PI / 2 - 0.55 * u, 0, 0);
          this.shanks.torso.rotation.set(-0.24 * u, -0.25 * u, 0);
          this.shanks.bodyPivot.position.set(0, 0.18 * u, -0.1 * u);
          this.shanks.bodyPivot.rotation.x = -0.1 * u;
        } else if (t < 0.74) {
          const u = 1 - Math.pow(1 - (t - 0.3) / 0.44, 3);
          this.shanks.rightShoulder.rotation.set(-2.35 + 3.2 * u, -0.15 + 0.4 * u, -0.18 + 0.5 * u);
          this.shanks.rightForearm.rotation.x = -1.15 + 1.07 * u;
          this.shanks.swordMount.rotation.set(Math.PI / 2 - 0.55 + 1.3 * u, 0, 0.2 * u);
          this.shanks.torso.rotation.set(-0.24 + 0.6 * u, -0.25 + 0.57 * u, 0);
          this.shanks.bodyPivot.position.set(0, 0.18 * (1 - u), Math.sin(u * Math.PI) * 0.42);
          this.shanks.bodyPivot.rotation.x = -0.1 + 0.3 * u;
        } else {
          const u = (t - 0.74) / 0.26;
          this.shanks.rightShoulder.rotation.set(0.85 - 0.9 * u, 0.25 * (1 - u), 0.32 * (1 - u));
          this.shanks.rightForearm.rotation.x = -0.08 - 0.2 * u;
          this.shanks.swordMount.rotation.set(Math.PI / 2 + 0.75 * (1 - u), 0, 0.2 * (1 - u));
          this.shanks.torso.rotation.set(0.36 * (1 - u), 0.32 * (1 - u), 0);
          this.shanks.bodyPivot.position.set(0, 0, 0.1 * (1 - u));
          this.shanks.bodyPivot.rotation.x = 0.2 * (1 - u);
        }
      }
    } else {
      this.shanks.rightShoulder.rotation.x = THREE.MathUtils.damp(this.shanks.rightShoulder.rotation.x, -0.35, 14, dt);
      this.shanks.rightShoulder.rotation.y = THREE.MathUtils.damp(this.shanks.rightShoulder.rotation.y, 0, 14, dt);
      this.shanks.rightShoulder.rotation.z = THREE.MathUtils.damp(this.shanks.rightShoulder.rotation.z, 0.25, 14, dt);
      this.shanks.rightForearm.rotation.x = THREE.MathUtils.damp(this.shanks.rightForearm.rotation.x, -0.28, 14, dt);
      this.shanks.swordMount.rotation.x = THREE.MathUtils.damp(this.shanks.swordMount.rotation.x, Math.PI / 2, 14, dt);
      this.shanks.swordMount.rotation.z = THREE.MathUtils.damp(this.shanks.swordMount.rotation.z, 0, 14, dt);
      this.shanks.torso.rotation.x = THREE.MathUtils.damp(this.shanks.torso.rotation.x, 0, 14, dt);
      this.shanks.torso.rotation.y = THREE.MathUtils.damp(this.shanks.torso.rotation.y, 0, 14, dt);
      this.shanks.bodyPivot.position.y = THREE.MathUtils.damp(this.shanks.bodyPivot.position.y, 0, 14, dt);
      this.shanks.bodyPivot.position.z = THREE.MathUtils.damp(this.shanks.bodyPivot.position.z, 0, 14, dt);
      this.shanks.bodyPivot.rotation.x = THREE.MathUtils.damp(this.shanks.bodyPivot.rotation.x, 0, 14, dt);
    }

    const obsActive = this.observationTimer > 0;
    this.shanks.observationRing.visible = obsActive;
    if (obsActive) {
      (this.shanks.observationRing.material as THREE.MeshBasicMaterial).opacity =
        0.5 + Math.sin(elapsed * 8) * 0.2;
      this.shanks.observationRing.rotation.z = elapsed * 1.5;
    }

    const armActive = this.armamentTimer > 0;
    this.shanks.armamentAura.visible = armActive;
    if (armActive) {
      (this.shanks.armamentAura.material as THREE.MeshBasicMaterial).opacity =
        0.55 + Math.sin(elapsed * 10) * 0.2;
    }
    if (this.shanks.swordHandle) {
      this.shanks.swordHandle.hakiOverlay.visible = armActive;
      this.shanks.swordHandle.hakiMat.opacity = armActive ? 0.85 : 0;
    }

    const enemyTimeScale = obsActive ? this.obsSlowFactor : 1.0;
    this.updateEnemies(dt * enemyTimeScale, dt);
    this.updateProjectiles(dt);
    this.updatePickupsAndChests(dt, elapsed);
    this.updateVfx(dt);

    if (this.enemies.length === 0) {
      this.waveTransitionTimer += dt;
      if (this.waveTransitionTimer === dt) {
        const vitRank = this.progress.statRanks.stat_vitality || 0;
        const regenRank = this.progress.statRanks.stat_regeneration || 0;
        const healPct = 0.06 + regenRank * 0.04 + Math.min(0.1, vitRank * 0.01);
        const heal = Math.round(this.maxHp * healPct);
        this.hp = Math.min(this.maxHp, this.hp + heal);
        this.emitFloatingText(this.playerPos, `+${heal} HP`, 'heal');

        // Tightened wave clear Haki Knots + steady Wave XP
        const waveBonus = 1 + Math.floor(this.wave * 0.5);
        const waveXp = 22 + this.wave * 11;
        this.callbacks.onEarnKnots(waveBonus);
        this.callbacks.onEarnXp(waveXp);
        this.emitFloatingText(this.playerPos, `+${waveBonus} Knots · +${waveXp} XP`, 'knot');

        if (this.wave % 2 === 0 && this.chests.length === 0) {
          this.spawnTreasureChest(0, 0);
        }
        this.showBanner(`Wave ${this.wave} Cleared`, 'Traveling to next Grand Line Arc...', 2.1);
      }
      if (this.waveTransitionTimer >= 2.2) {
        this.startWave(this.wave + 1);
      }
    }
  }

  private updateEnemies(simDt: number, realDt: number): void {
    for (const e of this.enemies) {
      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= realDt;
        const flash = e.hitFlashTimer > 0 ? 0.85 : 0;
        for (const m of e.rig.bodyMaterials) {
          m.emissive.setHex(flash > 0 ? 0xef4444 : 0x000000);
          m.emissiveIntensity = flash;
        }
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= realDt;
        e.rig.stunRing.visible = true;
        e.rig.stunRing.rotation.z += realDt * 4;
        continue;
      } else {
        e.rig.stunRing.visible = false;
      }

      _v1.subVectors(this.playerPos, e.pos);
      _v1.y = 0;
      const dist = _v1.length();
      if (dist > 0.01) {
        _v1.divideScalar(dist);
        e.yaw = this.lerpAngle(e.yaw, Math.atan2(_v1.x, _v1.z), 1 - Math.exp(-9 * simDt));
      }

      if (e.windupTimer > 0) {
        e.windupTimer -= simDt;
        e.rig.telegraphRing.visible = true;
        const t = 1 - Math.max(0, e.windupTimer) / 0.55;
        (e.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0.25 + t * 0.6;
        e.rig.rightArm.rotation.x = -1.6;
        if (e.windupTimer <= 0) {
          e.rig.telegraphRing.visible = false;
          e.rig.rightArm.rotation.x = 0.6;
          e.atkTimer = e.attackCooldown;
          spawnEnemyAttackVfx(this.scene, this.customVfxs, e.archetype, e.pos, this.playerPos);
          if (dist <= e.attackRange + 0.65) {
            this.applyDamageToPlayer(e.damage, e.pos, e);
          }
        }
      } else {
        e.rig.telegraphRing.visible = false;
        e.rig.rightArm.rotation.x = THREE.MathUtils.damp(e.rig.rightArm.rotation.x, 0, 8, simDt);

        if (dist > e.attackRange * 0.88) {
          e.pos.addScaledVector(_v1, e.speed * simDt);
          e.walkPhase += simDt * 9;
          e.rig.leftLeg.rotation.x = Math.sin(e.walkPhase) * 0.5;
          e.rig.rightLeg.rotation.x = -Math.sin(e.walkPhase) * 0.5;
        } else {
          e.rig.leftLeg.rotation.x = 0;
          e.rig.rightLeg.rotation.x = 0;
          e.atkTimer -= simDt;
          if (e.atkTimer <= 0) {
            e.windupTimer = 0.55;
          }
        }
      }

      for (const other of this.enemies) {
        if (other === e) continue;
        _v2.subVectors(e.pos, other.pos);
        _v2.y = 0;
        const dSq = _v2.lengthSq();
        if (dSq > 0.0001 && dSq < 1.9) {
          const d = Math.sqrt(dSq);
          e.pos.addScaledVector(_v2, ((1.38 - d) / d) * 2.5 * simDt);
        }
      }

      this.clampToArena(e.pos, 0.8);
      e.rig.root.rotation.y = e.yaw;
    }
  }

  private applyDamageToPlayer(amount: number, sourcePos: THREE.Vector3, attacker?: EnemyInstance): void {
    if (this.invulnTimer > 0 || this.gameOver) return;

    if (this.observationTimer > 0 && Math.random() < this.obsEvadeChance) {
      this.invulnTimer = 0.35;
      soundEngine.playObservationHaki();
      this.emitFloatingText(this.playerPos, 'PREDICTED EVADE!', 'evade');
      this.spawnShockwave(this.playerPos.x, 0.5, this.playerPos.z, 2.8, 0xfbbf24, 0.3);
      return;
    }

    // Apply Armor Defense + Synergy Defense + Fortitude Stat + Armament DR
    const armor = ARMORS[this.progress.equippedArmor];
    const syn = getActiveSynergy(this.progress.equippedSword, this.progress.equippedArmor);
    const fortRank = this.progress.statRanks.stat_fortitude || 0;
    const flatMitigation = armor.flatArmor + fortRank * 4;
    let totalDr = armor.defensePct + (syn?.defenseBonus || 0) + fortRank * 0.03 + this.armamentDr;
    if (this.progress.equippedSword === 'murakumo_crimson' && this.armamentTimer > 0) {
      totalDr += 0.35;
    }
    if (this.dashGuardTimer > 0) {
      totalDr += armor.dashDefenseBonus || 0;
    }
    totalDr = Math.min(0.84, totalDr);

    const afterPercent = amount * (1 - totalDr);
    const dmg = Math.max(2, Math.round(afterPercent - flatMitigation));

    // Thorns / Kairoseki Ward reflect passive
    if (armor.reflectPct && attacker && attacker.hp > 0) {
      const reflected = Math.max(4, Math.round((amount - dmg) * armor.reflectPct));
      this.damageEnemy(attacker, reflected, false, new THREE.Vector3(0, 0, 1), 0.5);
    }

    this.hp = Math.max(0, this.hp - dmg);
    this.invulnTimer = 0.32;
    this.camShake = Math.max(this.camShake, 0.28);
    soundEngine.playHit(false);
    this.emitFloatingText(this.playerPos, `-${dmg}`, 'crit');

    _v1.subVectors(this.playerPos, sourcePos).setY(0);
    if (_v1.lengthSq() > 0.01) {
      _v1.normalize();
      this.playerPos.addScaledVector(_v1, 0.5);
      this.clampToArena(this.playerPos, 0.7);
    }

    if (this.hp <= 0) {
      this.gameOver = true;
      this.clearAimPreview();
      this.callbacks.onPlayerDeath();
      this.showBanner('Fallen in Battle', 'Stat Ranks & Level Reset · Keep Fighting!', 999);
      this.pushHudSnapshot();
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.pos.addScaledVector(p.dir, p.speed * dt);

      if (p.isHeavy && Math.random() < (p.isGryphon ? 0.8 : 0.5)) {
        const boltStart = p.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.4, 0.7, (Math.random() - 0.5) * 2.4));
        const boltEnd = p.pos.clone().setY(0.1);
        this.spawnLightningBolt(boltStart, boltEnd, 0xef4444, 0.22);
      }

      for (const e of [...this.enemies]) {
        if (p.hitIds.has(e.id)) continue;
        const dist = _v1.subVectors(e.pos, p.pos).setY(0).length();
        if (dist <= p.radius + 0.85) {
          p.hitIds.add(e.id);
          this.damageEnemy(e, p.damage, true, p.dir, p.isHeavy ? 6.0 : 2.2, p.armorShred);
          if (p.stunDuration > 0) {
            e.stunTimer = Math.max(e.stunTimer, e.isBoss ? p.stunDuration * 0.45 : p.stunDuration);
          }
          if (p.healPct > 0) {
            const heal = Math.round(this.maxHp * p.healPct);
            this.hp = Math.min(this.maxHp, this.hp + heal);
            this.emitFloatingText(this.playerPos, `+${heal} HP`, 'heal');
            p.healPct = 0; // trigger heal once per cast
          }
        }
      }

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.geometry?.dispose();
            if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
            else mesh.material?.dispose();
          }
        });
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updatePickupsAndChests(dt: number, elapsed: number): void {
    for (let i = this.knotPickups.length - 1; i >= 0; i--) {
      const k = this.knotPickups[i];
      k.age += dt;
      k.mesh.rotation.y += dt * 3.5;
      k.mesh.rotation.x += dt * 1.8;

      if (k.age < 0.4) {
        k.vel.y -= 14 * dt;
        k.pos.addScaledVector(k.vel, dt);
        k.pos.y = Math.max(0.45, k.pos.y);
      } else {
        _v1.subVectors(this.playerPos, k.pos);
        _v1.y += 0.9;
        const d = _v1.length();
        const pullRadius = 15;
        if (d < pullRadius || k.age > 2.2) {
          _v1.normalize();
          const spd = 16 + k.age * 4;
          k.pos.addScaledVector(_v1, spd * dt);
        } else {
          k.pos.y = 0.65 + Math.sin(elapsed * 4 + i) * 0.14;
        }

        if (d < 1.25) {
          this.scene.remove(k.mesh);
          this.knotPickups.splice(i, 1);
          soundEngine.playKnotPickup();
          this.callbacks.onEarnKnots(k.amount);
          this.emitFloatingText(this.playerPos, `+${k.amount} Knots`, 'knot');
        }
      }
    }

    for (let i = this.chests.length - 1; i >= 0; i--) {
      const c = this.chests[i];
      c.age += dt;
      c.mesh.rotation.y = Math.sin(elapsed * 1.4) * 0.15;
      const dist = _v1.subVectors(this.playerPos, c.pos).setY(0).length();
      if (dist < 2.2) {
        this.openChest(c);
      }
    }
  }

  private updateVfx(dt: number): void {
    for (let i = this.slashVfxs.length - 1; i >= 0; i--) {
      const s = this.slashVfxs[i];
      s.life -= dt;
      const t = 1 - Math.max(0, s.life) / s.maxLife;
      s.group.scale.setScalar(THREE.MathUtils.lerp(s.startScale, s.endScale, t));
      for (const m of s.mats) m.opacity = (1 - t) * 0.92;
      if (s.life <= 0) {
        this.scene.remove(s.group);
        s.group.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh) mesh.geometry?.dispose();
        });
        for (const m of s.mats) m.dispose();
        this.slashVfxs.splice(i, 1);
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const t = 1 - Math.max(0, sw.life) / sw.maxLife;
      const r = THREE.MathUtils.lerp(0.6, sw.maxRadius, 1 - Math.pow(1 - t, 2));
      sw.group.scale.setScalar(r);
      for (const m of sw.mats) m.opacity = (1 - t) * 0.9;
      if (sw.life <= 0) {
        this.scene.remove(sw.group);
        sw.group.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh) mesh.geometry?.dispose();
        });
        for (const m of sw.mats) m.dispose();
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      const alpha = Math.max(0, b.life / b.maxLife);
      for (const m of b.mats) m.opacity = alpha;
      if (b.life <= 0) {
        this.scene.remove(b.group);
        b.group.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh) mesh.geometry?.dispose();
        });
        for (const m of b.mats) m.dispose();
        this.bolts.splice(i, 1);
      }
    }

    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.life -= dt;
      d.mat.opacity = Math.min(0.85, (d.life / d.maxLife) * 1.4);
      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        d.mesh.geometry.dispose();
        d.mat.dispose();
        this.decals.splice(i, 1);
      }
    }

    updateCustomVfxList(this.scene, this.customVfxs, dt);
  }

  private updateCamera(dt: number): void {
    const aspect = this.camera.aspect || 1.6;
    const portraitPullback = aspect < 0.85 ? (0.85 - aspect) * 9.5 : 0;

    const desiredCamPos = _v1.set(
      this.playerPos.x,
      12.2 + portraitPullback * 0.6,
      this.playerPos.z + 13.8 + portraitPullback,
    );
    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, desiredCamPos.x, 7.5, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, desiredCamPos.y, 7.5, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, desiredCamPos.z, 7.5, dt);

    if (this.camShake > 0) {
      this.camShake = Math.max(0, this.camShake - dt * 2.2);
      this.camera.position.set(
        this.camPos.x + (Math.random() - 0.5) * this.camShake,
        this.camPos.y + (Math.random() - 0.5) * this.camShake,
        this.camPos.z + (Math.random() - 0.5) * this.camShake,
      );
    } else {
      this.camera.position.copy(this.camPos);
    }

    this.camFovOffset = THREE.MathUtils.damp(this.camFovOffset, 0, 6, dt);
    const targetFov = 48 + this.camFovOffset;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    _camTarget.set(this.playerPos.x, 1.2, this.playerPos.z - 1.5);
    this.camera.lookAt(_camTarget);
  }

  private pushHudSnapshot(): void {
    const cdr = this.getCooldownMultiplier();
    const categories: HakiCategory[] = ['conqueror', 'observation', 'armament'];
    const slots = categories.map((category) => {
      const id = this.progress.equippedByCategory[category];
      const def = ACTIVE_SKILLS[id];
      let activeRemaining = 0;
      if (category === 'armament') activeRemaining = this.armamentTimer;
      else if (category === 'observation') activeRemaining = this.observationTimer;
      else if (category === 'conqueror') activeRemaining = this.conquerorBuffTimer;

      return {
        category,
        id,
        cooldownRemaining: this.skillCooldowns[id] || 0,
        maxCooldown: def.cooldown * cdr,
        activeRemaining,
      };
    }) as HudSnapshot['skills'];

    const swordSk = SWORDS[this.progress.equippedSword].swordSkill;
    const biome = ARC_BIOMES[this.currentArcId];
    const boss = this.enemies.find((e) => e.isBoss);
    const markers: EnemyHudMarker[] = [];

    for (const e of this.enemies) {
      if (e.isBoss) continue;
      _v3.copy(e.pos);
      _v3.y += 2.35 * ENEMY_SPECS[e.archetype].scale;
      _v3.project(this.camera);
      const visible = _v3.z < 1 && Math.abs(_v3.x) <= 0.98 && Math.abs(_v3.y) <= 0.96;
      if (visible) {
        markers.push({
          id: e.id,
          name: e.name,
          hp: e.hp,
          maxHp: e.maxHp,
          armor: e.armor,
          maxArmor: e.maxArmor,
          difficulty: e.difficulty,
          isBoss: false,
          stunned: e.stunTimer > 0,
          x: (_v3.x * 0.5 + 0.5) * 100,
          y: (-_v3.y * 0.5 + 0.5) * 100,
          visible: true,
        });
      }
    }

    this.callbacks.onHudUpdate({
      level: this.progress.level,
      xp: this.progress.xp,
      xpToNext: getXpForNextLevel(this.progress.level),
      hp: Math.round(this.hp),
      maxHp: Math.round(this.maxHp),
      wave: this.wave,
      arcName: biome.name,
      arcSubtitle: biome.subtitle,
      enemiesAlive: this.enemies.length,
      enemiesTotal: this.waveTotalEnemies,
      hakiKnots: this.progress.hakiKnots,
      comboStep: this.comboStep,
      dashCooldown: this.dashCooldown,
      dashMaxCooldown: 1.45,
      swordSkillCooldown: this.swordSkillCooldown,
      swordSkillMaxCooldown: swordSk.cooldown * cdr,
      skills: slots,
      armamentActive: this.armamentTimer > 0,
      observationActive: this.observationTimer > 0,
      activeSynergyName: getActiveSynergy(this.progress.equippedSword, this.progress.equippedArmor)?.name ?? null,
      bossInfo: boss
        ? {
            name: boss.name,
            hp: boss.hp,
            maxHp: boss.maxHp,
            armor: boss.armor,
            maxArmor: boss.maxArmor,
            difficulty: boss.difficulty,
          }
        : null,
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      isGameOver: this.gameOver,
      isPaused: this.paused,
      enemyMarkers: markers,
    });
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    this.keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'Escape' && this.aimActiveTarget) {
      this.cancelSkillAim();
      return;
    }
    if (e.code === 'Space' || e.code === 'ShiftLeft') {
      e.preventDefault();
      this.triggerDash();
    } else if (e.code === 'KeyJ') {
      this.triggerBasicAttack(false);
    } else if (e.code === 'Digit1') {
      this.beginSkillAim({ type: 'haki', category: 'conqueror' });
    } else if (e.code === 'Digit2') {
      this.beginSkillAim({ type: 'haki', category: 'observation' });
    } else if (e.code === 'Digit3') {
      this.beginSkillAim({ type: 'haki', category: 'armament' });
    } else if (e.code === 'Digit4' || e.code === 'KeyE') {
      this.beginSkillAim({ type: 'sword' });
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (
      e.code === 'Digit1' ||
      e.code === 'Digit2' ||
      e.code === 'Digit3' ||
      e.code === 'Digit4' ||
      e.code === 'KeyE'
    ) {
      this.commitSkillAim();
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_pointerNdc, this.camera);
    if (_raycaster.ray.intersectPlane(_groundPlane, this.pointerAimPos)) {
      this.hasPointerAim = true;
      if (this.aimActiveTarget) {
        _v1.subVectors(this.pointerAimPos, this.playerPos).setY(0);
        if (_v1.lengthSq() > 0.04) {
          this.aimHasManualDrag = true;
          this.aimYaw = Math.atan2(_v1.x, _v1.z);
          this.aimGroup.rotation.y = this.aimYaw;
        }
      }
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button === 2 && this.aimActiveTarget) {
      this.cancelSkillAim();
      return;
    }
    if (e.button === 0) {
      this.onPointerMove(e);
      this.triggerBasicAttack(true);
    } else if (e.button === 2) {
      this.triggerDash();
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onResize = (): void => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private onContextRestored = (): void => {
    this.callbacks.onContextLost(false);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('contextmenu', this.onContextMenu);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.textures.dispose();
    this.pmremEnv.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
