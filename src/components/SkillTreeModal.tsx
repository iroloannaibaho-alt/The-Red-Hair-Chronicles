import { useState } from 'react';
import {
  Activity,
  Check,
  Crosshair,
  Eye,
  Flame,
  Heart,
  Lock,
  Shield,
  Sparkles,
  Swords,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  ACTIVE_SKILLS,
  getXpForNextLevel,
  HAKI_CATEGORY_INFO,
  SKILLS_BY_CATEGORY,
  STAT_NODES,
} from '../game/catalog';
import {
  ActiveSkillId,
  HakiCategory,
  PlayerProgress,
  StatNodeId,
} from '../game/types';

interface SkillTreeModalProps {
  progress: PlayerProgress;
  onClose: () => void;
  onUpgradeActive: (id: ActiveSkillId) => void;
  onUpgradeStat: (id: StatNodeId) => void;
  onEquipCategorySkill: (category: HakiCategory, skillId: ActiveSkillId) => void;
}

type ModalTab = HakiCategory | 'stats';

const STAT_ORDER: StatNodeId[] = [
  'stat_strength',
  'stat_vitality',
  'stat_fortitude',
  'stat_agility',
  'stat_precision',
  'stat_haki_potency',
  'stat_cooldown',
  'stat_knot_greed',
  'stat_conqueror_will',
  'stat_regeneration',
];

function getSkillIcon(category: HakiCategory, tier: number) {
  if (category === 'conqueror') {
    return tier >= 7 ? <Flame className="w-5 h-5" /> : <Zap className="w-5 h-5" />;
  }
  if (category === 'observation') {
    return tier === 2 || tier === 5 ? <Wind className="w-5 h-5" /> : <Eye className="w-5 h-5" />;
  }
  return tier >= 7 ? <Swords className="w-5 h-5" /> : <Shield className="w-5 h-5" />;
}

function getStatIcon(id: StatNodeId) {
  switch (id) {
    case 'stat_vitality':
    case 'stat_regeneration':
      return <Heart className="w-5 h-5" />;
    case 'stat_fortitude':
      return <Shield className="w-5 h-5" />;
    case 'stat_agility':
      return <Wind className="w-5 h-5" />;
    case 'stat_precision':
      return <Crosshair className="w-5 h-5" />;
    case 'stat_haki_potency':
    case 'stat_conqueror_will':
      return <Zap className="w-5 h-5" />;
    case 'stat_cooldown':
      return <Activity className="w-5 h-5" />;
    default:
      return <Sparkles className="w-5 h-5" />;
  }
}

export function SkillTreeModal({
  progress,
  onClose,
  onUpgradeActive,
  onUpgradeStat,
  onEquipCategorySkill,
}: SkillTreeModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>('conqueror');

  const isSkillPrereqMet = (prereq?: ActiveSkillId): boolean => {
    if (!prereq) return true;
    return (progress.skillRanks[prereq] || 0) > 0;
  };

  const xpNeeded = getXpForNextLevel(progress.level);
  const tabs: { id: ModalTab; label: string; sub: string; accent: string }[] = [
    { id: 'conqueror', label: "Conqueror's", sub: '10 Skills', accent: '#ef4444' },
    { id: 'observation', label: 'Observation', sub: '10 Skills', accent: '#f59e0b' },
    { id: 'armament', label: 'Armament', sub: '10 Skills', accent: '#e11d48' },
    { id: 'stats', label: 'Stats & Traits', sub: '10 Nodes', accent: '#38bdf8' },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-label="Haki & Stat Skill Trees"
    >
      <div className="w-full max-w-5xl max-h-[94dvh] sm:max-h-[90vh] flex flex-col bg-[#101520] border-2 border-slate-600/80 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 sm:gap-4 px-3.5 sm:px-6 py-3 sm:py-4 [@media(max-height:500px)]:py-2 border-b-2 border-slate-800 bg-[#0c1018]">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-xl font-bold text-slate-100 tracking-wide truncate">
              Haki & Stat Skill Trees
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
              Lv. <strong className="text-white">{progress.level}</strong> ({progress.xp}/{xpNeeded} XP) · Higher tiers require higher Emperor Level.
            </p>
          </div>
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <div className="text-right">
              <div className="text-[10px] sm:text-[11px] text-slate-400">Haki Knots</div>
              <div className="font-mono-tabular text-base sm:text-lg font-bold text-amber-400">
                {progress.hakiKnots}
              </div>
            </div>
            <button
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] sm:min-w-[46px] sm:min-h-[46px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 border-2 border-slate-600 text-slate-200 transition-colors cursor-pointer shrink-0"
              aria-label="Close Skill Tree"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="px-3 sm:px-6 py-2 sm:py-3 [@media(max-height:500px)]:py-1.5 bg-[#0e131e] border-b-2 border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] sm:min-h-[52px] [@media(max-height:500px)]:min-h-[38px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl border-2 text-left transition-all cursor-pointer ${
                  selected
                    ? 'bg-[#1a2234] border-amber-400 text-white shadow-[0_3px_0_#78350f]'
                    : 'bg-[#131926] hover:bg-[#182030] border-slate-700 text-slate-300'
                }`}
                style={selected ? { borderColor: tab.accent } : undefined}
              >
                <div className="text-xs sm:text-sm font-bold leading-tight truncate">{tab.label}</div>
                <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5 [@media(max-height:500px)]:hidden">
                  {tab.sub}
                </div>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="p-3 sm:p-5 md:p-6 overflow-y-auto flex-1">
          {activeTab !== 'stats' ? (
            <div>
              <div className="mb-4 p-3.5 rounded-xl bg-[#131926] border-2 border-slate-700/80 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-display text-sm font-bold text-slate-100">
                    {HAKI_CATEGORY_INFO[activeTab].label}
                  </div>
                  <div className="text-xs text-slate-400">
                    {HAKI_CATEGORY_INFO[activeTab].title} · Hold & drag to aim, or drop on Cancel
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-400">Equipped in Slot</div>
                  <div className="text-sm font-bold text-amber-300">
                    {ACTIVE_SKILLS[progress.equippedByCategory[activeTab]].name}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                {SKILLS_BY_CATEGORY[activeTab].map((id) => {
                  const def = ACTIVE_SKILLS[id];
                  const rank = progress.skillRanks[id] || 0;
                  const prereqMet = isSkillPrereqMet(def.prerequisite);
                  const levelMet = progress.level >= def.requiredLevel;
                  const isMax = rank >= def.maxRank;
                  const nextCost =
                    rank === 0 ? def.unlockCost : isMax ? 0 : def.upgradeCosts[rank - 1];
                  const canAfford = progress.hakiKnots >= nextCost;
                  const canUpgrade = prereqMet && levelMet && canAfford;
                  const isEquipped = progress.equippedByCategory[activeTab] === id;
                  const aimLabel =
                    def.aim.shape === 'line'
                      ? 'Line Aim'
                      : def.aim.shape === 'cone'
                      ? 'Cone Aim'
                      : 'Area Circle';

                  return (
                    <div
                      key={id}
                      className={`p-3 sm:p-4 rounded-xl border-2 flex flex-col justify-between transition-colors ${
                        isEquipped
                          ? 'bg-[#1b1622] border-amber-400/90'
                          : rank > 0
                          ? 'bg-[#171e2e] border-slate-600'
                          : 'bg-[#0f141e] border-slate-800 opacity-90'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border-2 border-white/15"
                              style={{
                                backgroundColor: `${def.accentColor}26`,
                                color: def.accentColor,
                              }}
                            >
                              {getSkillIcon(activeTab, def.tier)}
                            </div>
                            <div>
                              <div className="text-sm font-bold text-slate-100 leading-tight">
                                Tier {def.tier} · {def.name}
                              </div>
                              <div className="text-xs text-slate-400 mt-0.5">
                                {def.subtitle} · {aimLabel} ·{' '}
                                <span className="font-mono-tabular text-slate-200">
                                  {rank}/{def.maxRank}
                                </span>
                              </div>
                            </div>
                          </div>

                          <span
                            className={`text-[11px] font-mono-tabular font-bold shrink-0 ${
                              levelMet ? 'text-emerald-400' : 'text-red-400'
                            }`}
                          >
                            Lv. {def.requiredLevel}
                          </span>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed mt-2.5">
                          {def.description}
                        </p>

                        <div className="mt-2.5 flex items-center gap-1.5" aria-label={`Skill Level ${rank} of ${def.maxRank}`}>
                          {Array.from({ length: def.maxRank }).map((_, idx) => (
                            <div
                              key={idx}
                              className={`h-1.5 flex-1 rounded-full border ${
                                idx < rank
                                  ? 'bg-amber-400 border-amber-200/80'
                                  : 'bg-slate-800 border-slate-700'
                              }`}
                            />
                          ))}
                          <span className="ml-1 text-[10px] font-mono-tabular font-bold text-slate-300">
                            Lv.{rank}/{def.maxRank}
                          </span>
                        </div>

                        <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-400">
                          <span>Cooldown {def.cooldown}s</span>
                          {def.basePower > 0 ? (
                            <>
                              <span>·</span>
                              <span>Base Power {def.basePower}</span>
                            </>
                          ) : def.category === 'observation' ? (
                            <>
                              <span>·</span>
                              <span className="text-amber-300 font-semibold">0 Damage · Utility</span>
                            </>
                          ) : null}
                          {def.armorShred && (
                            <>
                              <span>·</span>
                              <span className="text-sky-300 font-semibold">Armor Shred</span>
                            </>
                          )}
                        </div>

                        {!levelMet && (
                          <div className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-red-400">
                            <Lock className="w-3.5 h-3.5" />
                            <span>Locked until Level {def.requiredLevel}</span>
                          </div>
                        )}

                        {levelMet && def.prerequisite && rank === 0 && !prereqMet && (
                          <div className="mt-2 text-[11px] font-medium text-amber-400">
                            Requires Tier {def.tier - 1}: {ACTIVE_SKILLS[def.prerequisite].name}
                          </div>
                        )}
                      </div>

                      <div className="mt-3.5 pt-3 border-t border-slate-800/90 flex items-center justify-between gap-2">
                        {!isMax ? (
                          <button
                            onClick={() => onUpgradeActive(id)}
                            disabled={!canUpgrade}
                            className={`min-h-[44px] sm:min-h-[46px] flex-1 sm:flex-none px-3 sm:px-4 py-2 rounded-xl border-2 text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
                              canUpgrade
                                ? 'bg-gradient-to-b from-red-500 to-red-700 hover:from-red-400 hover:to-red-600 active:translate-y-0.5 border-red-300/70 shadow-[0_3px_0_#7f1d1d] text-white cursor-pointer'
                                : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {!levelMet
                              ? `Requires Lv. ${def.requiredLevel}`
                              : rank === 0
                              ? `Unlock · ${nextCost}`
                              : `Upgrade · ${nextCost}`}
                          </button>
                        ) : (
                          <span className="text-xs font-bold text-emerald-400 px-2">Max Rank</span>
                        )}

                        {rank > 0 && (
                          <button
                            onClick={() => onEquipCategorySkill(activeTab, id)}
                            disabled={isEquipped}
                            className={`min-h-[44px] sm:min-h-[46px] flex-1 sm:flex-none px-3 sm:px-4 py-2 rounded-xl border-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                              isEquipped
                                ? 'bg-amber-500/20 border-amber-400 text-amber-300 cursor-default'
                                : 'bg-gradient-to-b from-slate-600 to-slate-800 hover:from-slate-500 hover:to-slate-700 active:translate-y-0.5 border-slate-400/70 shadow-[0_3px_0_#1e293b] text-white cursor-pointer'
                            }`}
                          >
                            {isEquipped ? (
                              <>
                                <Check className="w-3.5 h-3.5 shrink-0" />
                                <span>Equipped</span>
                              </>
                            ) : (
                              <span>Equip</span>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-4 p-3.5 rounded-xl bg-[#131926] border-2 border-slate-700/80 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-display text-sm font-bold text-slate-100">
                    Emperor Core Stats & Traits
                  </div>
                  <div className="text-xs text-slate-400">
                    Permanent stat upgrades unlocked by Level and trained with Haki Knots.
                  </div>
                </div>
                <span className="text-xs font-semibold text-sky-300">10 Upgradeable Traits</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {STAT_ORDER.map((id) => {
                  const def = STAT_NODES[id];
                  const rank = progress.statRanks[id] || 0;
                  const levelMet = progress.level >= def.requiredLevel;
                  const isMax = rank >= def.maxRank;
                  const nextCost = isMax ? 0 : def.baseCost + rank * def.costStep;
                  const canAfford = progress.hakiKnots >= nextCost;
                  const canUpgrade = levelMet && canAfford;

                  return (
                    <div
                      key={id}
                      className={`p-4 rounded-xl border-2 flex flex-col justify-between ${
                        rank > 0 ? 'bg-[#161c2a] border-slate-600' : 'bg-[#10141e] border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-sky-500/15 text-sky-300 border-2 border-sky-500/30">
                              {getStatIcon(id)}
                            </div>
                            <div>
                              <div className="text-sm font-bold text-slate-100 leading-tight">
                                {def.name}
                              </div>
                              <div className="text-xs text-slate-400 mt-0.5">
                                {def.traitLabel} · Rank{' '}
                                <span className="font-mono-tabular text-slate-200">
                                  {rank}/{def.maxRank}
                                </span>
                              </div>
                            </div>
                          </div>

                          <span
                            className={`text-[11px] font-mono-tabular font-bold ${
                              levelMet ? 'text-emerald-400' : 'text-red-400'
                            }`}
                          >
                            Lv. {def.requiredLevel}
                          </span>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed mt-2.5">
                          {def.description}
                        </p>
                        <div className="mt-2 text-xs font-semibold text-amber-300">
                          {def.effectPerRank}
                        </div>

                        {!levelMet && (
                          <div className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-red-400">
                            <Lock className="w-3.5 h-3.5" />
                            <span>Locked until Level {def.requiredLevel}</span>
                          </div>
                        )}
                      </div>

                      <div className="mt-3.5 pt-3 border-t border-slate-800 flex items-center justify-between">
                        {!isMax ? (
                          <button
                            onClick={() => onUpgradeStat(id)}
                            disabled={!canUpgrade}
                            className={`w-full sm:w-auto min-h-[44px] sm:min-h-[46px] px-4 py-2 rounded-xl border-2 text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
                              canUpgrade
                                ? 'bg-gradient-to-b from-amber-500 to-amber-700 hover:from-amber-400 hover:to-amber-600 active:translate-y-0.5 border-amber-300/70 shadow-[0_3px_0_#78350f] text-white cursor-pointer'
                                : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {!levelMet
                              ? `Requires Lv. ${def.requiredLevel}`
                              : rank === 0
                              ? `Train · ${nextCost} Knots`
                              : `Upgrade · ${nextCost} Knots`}
                          </button>
                        ) : (
                          <span className="text-xs font-bold text-emerald-400">Mastered</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
