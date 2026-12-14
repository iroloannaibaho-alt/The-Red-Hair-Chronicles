export type HakiCategory = 'conqueror' | 'observation' | 'armament';

export type ConquerorSkillId =
  | 'conqueror'
  | 'intimidating_glare'
  | 'kings_pressure'
  | 'divine_departure'
  | 'sky_splitter'
  | 'conquerors_roar'
  | 'crimson_lightning_rain'
  | 'supreme_dominance'
  | 'emperors_judgment'
  | 'absolute_sovereign';

export type ObservationSkillId =
  | 'observation'
  | 'swift_instinct'
  | 'phantom_foresight'
  | 'weakpoint_vision'
  | 'phantom_step'
  | 'echo_sense'
  | 'observation_killer'
  | 'temporal_clarity'
  | 'fate_weaver'
  | 'all_seeing_emperor';

export type ArmamentSkillId =
  | 'armament'
  | 'iron_body_guard'
  | 'ryuo_emission'
  | 'crimson_tempest'
  | 'obsidian_piercer'
  | 'flowing_blossom'
  | 'shattering_palm'
  | 'black_blade_overdrive'
  | 'crimson_annihilation'
  | 'supreme_ryuo_god';

export type ActiveSkillId = ConquerorSkillId | ObservationSkillId | ArmamentSkillId;

export type StatNodeId =
  | 'stat_strength'
  | 'stat_vitality'
  | 'stat_fortitude'
  | 'stat_agility'
  | 'stat_precision'
  | 'stat_haki_potency'
  | 'stat_cooldown'
  | 'stat_knot_greed'
  | 'stat_conqueror_will'
  | 'stat_regeneration';

export type BladeStyle =
  | 'sabre'
  | 'cutlass'
  | 'katana'
  | 'nodachi'
  | 'polearm'
  | 'kanabo'
  | 'trident'
  | 'rapier'
  | 'greatsword'
  | 'cane'
  | 'twinblade'
  | 'energy'
  | 'claws';

export type CloakVisualStyle =
  | 'sailor'
  | 'scarf'
  | 'epaulet'
  | 'brigandine'
  | 'duelist'
  | 'captain'
  | 'admiral'
  | 'viking'
  | 'haki_lightning'
  | 'winged'
  | 'hagoromo'
  | 'celestial'
  | 'sovereign';

export type SwordId =
  // 21 Existing Swords
  | 'gryphon'
  | 'east_blue_cutlass'
  | 'shusui_tempest'
  | 'murakumo_crimson'
  | 'ace_relic'
  | 'yoru_nightfall'
  | 'enma_hellblade'
  | 'ame_no_habakiri'
  | 'sandai_cursed'
  | 'wado_purity'
  | 'kikoku_warden'
  | 'durandal_flare'
  | 'pretzel_emperor'
  | 'napoleon_hatblade'
  | 'rail_breaker_reign'
  | 'red_emperor_eternal'
  | 'ice_saber_kuzan'
  | 'ama_no_murakumo'
  | 'yakuza_kasen'
  | 'raiu_bloodlust'
  | 'soul_solid_frost'
  // 50 New Swords
  | 'foosha_wooden_bokken'
  | 'alvida_iron_mace'
  | 'kuro_cat_claws'
  | 'morgan_axe_hand'
  | 'yubashiri_grace'
  | 'sandai_kitetsu_orig'
  | 'kashu_crimson_blade'
  | 'shigure_rain_katana'
  | 'kiribachi_sawblade'
  | 'daz_steel_slicer'
  | 'tashigi_flower_edge'
  | 'satori_impact_dial'
  | 'ohm_cloud_iron'
  | 'nonosama_bo_eneru'
  | 'smoker_seastone_jitte'
  | 'funkfreed_elephant'
  | 'kaku_twin_shirasaya'
  | 'ryuma_autumn_water'
  | 'brook_cane_classic'
  | 'suleiman_beheader'
  | 'rebecca_blunt_gladius'
  | 'kyros_steel_broadsword'
  | 'diamante_flag_rapier'
  | 'pica_stone_breaker'
  | 'vista_rose_sabers'
  | 'beckman_bayonet_rifle'
  | 'cracker_biscuit_edge'
  | 'amande_shirauo_nodachi'
  | 'katakuri_mogura_trident'
  | 'momousagi_konpira'
  | 'kurozumi_katana'
  | 'king_flame_broadblade'
  | 'sasaki_karakuri_helical'
  | 'denjiro_dragon_blade'
  | 'kawamatsu_soto_muso'
  | 'ashura_doji_shusui'
  | 'killer_punishers'
  | 'law_room_tact_blade'
  | 'kaido_hassaikai'
  | 'yamato_takeru_kanabo'
  | 'aramaki_forest_thorn'
  | 'akainu_magma_fang'
  | 'kuzan_glacial_partizan'
  | 's_hawk_cruciform'
  | 'garling_moon_saber'
  | 'shamrock_cerberus_blade'
  | 'gorosei_shodai_nusjuro'
  | 'dragon_wind_reaver'
  | 'sun_god_flare_blade'
  | 'joyboy_dawn_blade';

export type ArmorId =
  // 18 Existing Cloaks
  | 'east_blue_shirt'
  | 'roger_cabin_cloak'
  | 'red_hair_coat'
  | 'foosha_tavern_drape'
  | 'mihawk_duel_mantle'
  | 'seastone_brigandine'
  | 'red_force_trench'
  | 'wind_scar_cape'
  | 'marineford_ceasefire_coat'
  | 'admiral_cloak'
  | 'film_red_diva_cloak'
  | 'elbaf_plate'
  | 'wano_wifi_haki_mantle'
  | 'kamusari_shroud'
  | 'god_valley_heirloom'
  | 'emperor_mantle'
  | 'gorosei_parley_vestment'
  | 'divine_sovereign_cloak'
  // 50 New Shanks Cloak Iterations
  | 'wind_mill_vest'
  | 'straw_hat_keeper_drape'
  | 'west_blue_voyager_cape'
  | 'oro_jackson_deckhand_coat'
  | 'dawn_island_shawl'
  | 'syrup_village_trench'
  | 'baratie_crimson_jacket'
  | 'arlong_park_storm_cape'
  | 'loguetown_gale_mantle'
  | 'reverse_mountain_oilskin'
  | 'alabasta_desert_cloak'
  | 'jaya_corsair_overcoat'
  | 'skypiea_sky_cloud_cape'
  | 'water_seven_shipwright_coat'
  | 'enies_lobby_ash_mantle'
  | 'thriller_bark_midnight_cape'
  | 'sabaody_mangrove_cloak'
  | 'amazon_lily_crimson_drape'
  | 'impel_down_warden_coat'
  | 'whitebeard_tribute_mantle'
  | 'new_world_rookie_greatcoat'
  | 'fishman_abyss_cloak'
  | 'punk_hazard_frostfire_coat'
  | 'dressrosa_gladiator_cape'
  | 'zou_mist_fur_mantle'
  | 'totto_land_velvet_cloak'
  | 'mirror_world_crimson_coat'
  | 'kuri_samurai_haori'
  | 'udon_ryuo_training_drape'
  | 'red_force_officer_mantle'
  | 'beckman_tactical_trench'
  | 'yassop_marksman_cape'
  | 'lucky_roux_feast_coat'
  | 'elegia_conductor_overcoat'
  | 'utopia_crimson_cloak'
  | 'haoshoku_tempest_shroud'
  | 'ryuo_obsidian_cape'
  | 'kenbunshoku_amber_mantle'
  | 'black_blade_forged_cloak'
  | 'magma_clash_parry_coat'
  | 'kizaru_flash_interceptor'
  | 'elbaf_vikings_fur_cloak'
  | 'loki_giant_war_mantle'
  | 'holy_knight_figarland_cape'
  | 'cerberus_crimson_shroud'
  | 'elder_bane_haoshoku_coat'
  | 'ancient_kingdom_relic_cloak'
  | 'nika_drum_hagoromo_mantle'
  | 'laugh_tale_horizon_coat'
  | 'eternal_red_god_mantle';

export type EnemyArchetype =
  | 'marine_seaman'
  | 'pirate_duelist'
  | 'armored_commander'
  | 'pacifista_cyborg'
  | 'haki_enforcer'
  | 'vice_admiral'
  | 'admiral_kizaru'
  | 'admiral_fujitora'
  | 'admiral_akainu'
  | 'gorosei_saturn'
  | 'gorosei_nusjuro'
  | 'emperor_boss';

export type ArcBiomeId =
  | 'foosha_harbour'
  | 'marineford_plaza'
  | 'wano_onigashima'
  | 'dressrosa_colosseum'
  | 'whole_cake_island'
  | 'punk_hazard';

export type AimShapeType = 'circle' | 'line' | 'cone';

export interface SkillAimSpec {
  shape: AimShapeType;
  range: number; // length for line/cone, radius for circle
  width: number; // width for line, angle(rad) for cone, 0 for circle
  color: string;
}

export type SkillDeliveryType =
  | 'radial_burst'
  | 'cone_blast'
  | 'line_projectile'
  | 'sky_bolts'
  | 'buff_stance'
  | 'vortex_pull'
  | 'dash_slash';

export interface ActiveSkillDef {
  id: ActiveSkillId;
  tier: number; // 1..10
  requiredLevel: number;
  name: string;
  subtitle: string;
  description: string;
  category: HakiCategory;
  cooldown: number;
  maxRank: number;
  unlockCost: number;
  upgradeCosts: number[];
  prerequisite?: ActiveSkillId;
  accentColor: string;
  aim: SkillAimSpec;
  delivery: SkillDeliveryType;
  basePower: number;
  stunDuration?: number;
  buffDuration?: number;
  slowFactor?: number;
  evadeChance?: number;
  counterDamage?: number;
  critBonus?: number;
  damageReduction?: number;
  armorShred?: boolean;
  healPct?: number;
  projectileCount?: number;
  isGryphon?: boolean;
}

export interface StatNodeDef {
  id: StatNodeId;
  requiredLevel: number;
  name: string;
  traitLabel: string;
  description: string;
  maxRank: number;
  baseCost: number;
  costStep: number;
  effectPerRank: string;
}

export interface SwordSkillDef {
  id: SwordId;
  name: string;
  description: string;
  cooldown: number;
  aim: SkillAimSpec;
  delivery: SkillDeliveryType;
  basePower: number;
  healPct?: number;
  armorShred?: boolean;
  isGryphon?: boolean;
}

export interface SwordDef {
  id: SwordId;
  requiredLevel: number;
  name: string;
  title: string;
  rarity: 'Signature' | 'Rare' | 'Masterwork' | 'Supreme' | 'Mythic';
  acquireMethod: 'starter' | 'buy' | 'discover';
  buyCost: number;
  discoverHint: string;
  attackBonus: number;
  attackSpeedBonus: number;
  critChanceBonus: number;
  maxHpBonus: number;
  skillDamageBonus: number;
  reachBonus: number;
  moveSpeedBonus: number;
  passiveName: string;
  passiveDesc: string;
  swordSkill: SwordSkillDef;
  bladeColor: string;
  guardColor: string;
  glowColor: string;
  bladeStyle?: BladeStyle;
}

export interface ArmorDef {
  id: ArmorId;
  requiredLevel: number;
  name: string;
  title: string;
  rarity: 'Common' | 'Rare' | 'Masterwork' | 'Supreme' | 'Mythic';
  acquireMethod: 'starter' | 'buy' | 'discover';
  buyCost: number;
  discoverHint: string;
  defensePct: number;
  flatArmor: number;
  maxHpBonus: number;
  moveSpeedBonus: number;
  passiveName: string;
  passiveDesc: string;
  coatColor: string;
  trimColor: string;
  visualStyle?: CloakVisualStyle;
  auraColor?: string;
  // Structured passive traits
  skillDamageBonus?: number;
  basicDamageBonus?: number;
  swordSkillDamageBonus?: number;
  attackSpeedBonus?: number;
  critChanceBonus?: number;
  critDamageBonus?: number;
  cooldownReduction?: number;
  allDamageBonus?: number;
  dashDefenseBonus?: number;
  stunDurationBonus?: number;
  armorBreakHealPct?: number;
  swordSkillHealPct?: number;
  reflectPct?: number;
  conquerorAtkSpdBuff?: number;
}

export interface SynergyDef {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  swordIds: SwordId[];
  armorIds: ArmorId[];
  accentColor: string;
  allDamageBonus?: number;
  skillDamageBonus?: number;
  swordSkillDamageBonus?: number;
  attackSpeedBonus?: number;
  critChanceBonus?: number;
  critDamageBonus?: number;
  cooldownReduction?: number;
  maxHpBonus?: number;
  moveSpeedBonus?: number;
  defenseBonus?: number;
  lifestealOnKillHp?: number;
}

export interface ArcBiomeDef {
  id: ArcBiomeId;
  name: string;
  subtitle: string;
  skyColor: number;
  fogColor: number;
  waterColor: number;
  stoneTint: number;
  ringColor: number;
  brazierColor: number;
  keyLightColor: number;
}

export interface EnemySpec {
  archetype: EnemyArchetype;
  name: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  maxHp: number;
  maxArmor: number;
  damage: number;
  speed: number;
  attackRange: number;
  attackCooldown: number;
  knotReward: number;
  xpReward: number;
  scale: number;
  isBoss?: boolean;
}

export interface PlayerProgress {
  level: number;
  xp: number;
  hakiKnots: number;
  totalKnotsEarned: number;
  totalKills: number;
  highestWave: number;
  skillRanks: Record<ActiveSkillId, number>;
  statRanks: Record<StatNodeId, number>;
  equippedByCategory: Record<HakiCategory, ActiveSkillId>;
  ownedSwords: SwordId[];
  discoveredSwords: SwordId[];
  equippedSword: SwordId;
  ownedArmors: ArmorId[];
  equippedArmor: ArmorId;
  muted: boolean;
}

export interface SkillSlotStatus {
  category: HakiCategory;
  id: ActiveSkillId;
  cooldownRemaining: number;
  maxCooldown: number;
  activeRemaining: number;
}

export interface EnemyHudMarker {
  id: number;
  name: string;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  difficulty: number;
  isBoss: boolean;
  stunned: boolean;
  x: number;
  y: number;
  visible: boolean;
}

export interface FloatingTextEvent {
  id: number;
  text: string;
  x: number;
  y: number;
  kind: 'damage' | 'crit' | 'haki' | 'knot' | 'evade' | 'heal' | 'armor' | 'xp' | 'level';
}

export interface HudSnapshot {
  level: number;
  xp: number;
  xpToNext: number;
  hp: number;
  maxHp: number;
  wave: number;
  arcName: string;
  arcSubtitle: string;
  enemiesAlive: number;
  enemiesTotal: number;
  hakiKnots: number;
  comboStep: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  swordSkillCooldown: number;
  swordSkillMaxCooldown: number;
  skills: [SkillSlotStatus, SkillSlotStatus, SkillSlotStatus];
  armamentActive: boolean;
  observationActive: boolean;
  activeSynergyName: string | null;
  bossInfo: {
    name: string;
    hp: number;
    maxHp: number;
    armor: number;
    maxArmor: number;
    difficulty: number;
  } | null;
  bannerText: string | null;
  bannerSubtext: string | null;
  isGameOver: boolean;
  isPaused: boolean;
  enemyMarkers: EnemyHudMarker[];
}
