import { useMemo, useState } from 'react';
import { Compass, Link2, Lock, Search, Shield, Sparkles, Swords, X } from 'lucide-react';
import {
  ARMOR_ORDER,
  ARMORS,
  DISCOVERABLE_ARMORS,
  DISCOVERABLE_SWORDS,
  getActiveSynergy,
  getSynergiesForArmor,
  getSynergiesForSword,
  SWORD_ORDER,
  SWORDS,
} from '../game/catalog';
import { ArmorId, PlayerProgress, SwordId } from '../game/types';

interface SwordArmoryModalProps {
  progress: PlayerProgress;
  onClose: () => void;
  onBuySword: (id: SwordId) => void;
  onEquipSword: (id: SwordId) => void;
  onBuyArmor: (id: ArmorId) => void;
  onEquipArmor: (id: ArmorId) => void;
  onExpeditionDiscover: () => void;
}

const EXPEDITION_COST = 24;

type GearFilter = 'all' | 'owned' | 'synergy' | 'locked';

export function SwordArmoryModal({
  progress,
  onClose,
  onBuySword,
  onEquipSword,
  onBuyArmor,
  onEquipArmor,
  onExpeditionDiscover,
}: SwordArmoryModalProps) {
  const [tab, setTab] = useState<'swords' | 'armors'>('swords');
  const [filter, setFilter] = useState<GearFilter>('all');
  const [query, setQuery] = useState('');

  const lockedSwords = DISCOVERABLE_SWORDS.filter((id) => !progress.ownedSwords.includes(id));
  const lockedArmors = DISCOVERABLE_ARMORS.filter((id) => !progress.ownedArmors.includes(id));
  const totalLockedRelics = lockedSwords.length + lockedArmors.length;

  const activeSynergy = getActiveSynergy(progress.equippedSword, progress.equippedArmor);
  const normalizedQuery = query.trim().toLowerCase();

  const filteredSwords = useMemo(() => {
    return SWORD_ORDER.filter((id) => {
      const s = SWORDS[id];
      const owned = progress.ownedSwords.includes(id);
      const syns = getSynergiesForSword(id);
      if (filter === 'owned' && !owned) return false;
      if (filter === 'locked' && owned) return false;
      if (filter === 'synergy' && syns.length === 0) return false;
      if (
        normalizedQuery &&
        !s.name.toLowerCase().includes(normalizedQuery) &&
        !s.title.toLowerCase().includes(normalizedQuery) &&
        !s.rarity.toLowerCase().includes(normalizedQuery) &&
        !s.swordSkill.name.toLowerCase().includes(normalizedQuery)
      ) {
        return false;
      }
      return true;
    });
  }, [filter, normalizedQuery, progress.ownedSwords]);

  const filteredArmors = useMemo(() => {
    return ARMOR_ORDER.filter((id) => {
      const a = ARMORS[id];
      const owned = progress.ownedArmors.includes(id);
      const syns = getSynergiesForArmor(id);
      if (filter === 'owned' && !owned) return false;
      if (filter === 'locked' && owned) return false;
      if (filter === 'synergy' && syns.length === 0) return false;
      if (
        normalizedQuery &&
        !a.name.toLowerCase().includes(normalizedQuery) &&
        !a.title.toLowerCase().includes(normalizedQuery) &&
        !a.rarity.toLowerCase().includes(normalizedQuery) &&
        !a.passiveName.toLowerCase().includes(normalizedQuery)
      ) {
        return false;
      }
      return true;
    });
  }, [filter, normalizedQuery, progress.ownedArmors]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-label="Gear Armory"
    >
      <div className="w-full max-w-6xl max-h-[94dvh] sm:max-h-[90vh] flex flex-col bg-[#101520] border-2 border-slate-600/80 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 sm:gap-4 px-3.5 sm:px-5 py-3 sm:py-4 [@media(max-height:500px)]:py-2 border-b-2 border-slate-800 bg-[#0c1018]">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-xl font-bold text-slate-100 tracking-wide truncate">
              Swords, Cloaks & Synergy Armory
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5 [@media(max-height:500px)]:hidden">
              Lv. <strong className="text-white">{progress.level}</strong> · {SWORD_ORDER.length} Legendary Blades & {ARMOR_ORDER.length} Sovereign Cloaks · Pair matching gear for Synergies.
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
              aria-label="Close Armory"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Active Synergy Banner */}
        <div
          className={`px-3.5 sm:px-5 py-2 sm:py-2.5 [@media(max-height:500px)]:py-1.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs ${
            activeSynergy ? 'bg-[#1b1518] text-amber-200' : 'bg-[#0e131d] text-slate-400'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className={`w-4 h-4 shrink-0 ${activeSynergy ? 'text-amber-400' : 'text-slate-500'}`} />
            {activeSynergy ? (
              <span className="truncate">
                <strong className="text-amber-300">Active Synergy — {activeSynergy.name}:</strong>{' '}
                {activeSynergy.description}
              </span>
            ) : (
              <span className="truncate">
                No Synergy active ({SWORDS[progress.equippedSword].name} + {ARMORS[progress.equippedArmor].name}). Equip matching lore sets below.
              </span>
            )}
          </div>
        </div>

        {/* Tabs, Search, Filters & Expedition Banner */}
        <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 [@media(max-height:500px)]:py-2 bg-[#131926] border-b-2 border-slate-800 flex flex-col gap-2 sm:gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                onClick={() => setTab('swords')}
                className={`min-h-[44px] flex-1 sm:flex-none px-3 sm:px-4 py-2 rounded-xl border-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                  tab === 'swords'
                    ? 'bg-[#1c2438] border-amber-400 text-white shadow-[0_3px_0_#78350f]'
                    : 'bg-[#0f141e] border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Swords className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Swords ({progress.ownedSwords.length}/{SWORD_ORDER.length})</span>
              </button>

              <button
                onClick={() => setTab('armors')}
                className={`min-h-[44px] flex-1 sm:flex-none px-3 sm:px-4 py-2 rounded-xl border-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                  tab === 'armors'
                    ? 'bg-[#1c2438] border-sky-400 text-white shadow-[0_3px_0_#0c4a6e]'
                    : 'bg-[#0f141e] border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Shield className="w-4 h-4 text-sky-400 shrink-0" />
                <span>Cloaks ({progress.ownedArmors.length}/{ARMOR_ORDER.length})</span>
              </button>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
              <div className="hidden md:flex items-center gap-2 text-xs text-slate-300">
                <Compass className="w-4 h-4 text-amber-400" />
                <span>
                  {totalLockedRelics > 0
                    ? `${totalLockedRelics} hidden supreme relic${totalLockedRelics > 1 ? 's' : ''}`
                    : 'All hidden relics discovered'}
                </span>
              </div>

              {totalLockedRelics > 0 && (
                <button
                  onClick={onExpeditionDiscover}
                  disabled={progress.hakiKnots < EXPEDITION_COST}
                  className={`min-h-[44px] w-full sm:w-auto px-4 py-2 rounded-xl border-2 text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
                    progress.hakiKnots >= EXPEDITION_COST
                      ? 'bg-gradient-to-b from-amber-500 to-amber-700 hover:from-amber-400 hover:to-amber-600 active:translate-y-0.5 border-amber-300/70 shadow-[0_3px_0_#78350f] text-white cursor-pointer'
                      : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  Chart Expedition · {EXPEDITION_COST} Knots
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[180px] sm:max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${tab === 'swords' ? '71 swords or skills' : '68 cloaks or traits'}...`}
                className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl bg-[#0b0f17] border border-slate-700 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="flex items-center gap-1.5 w-full sm:w-auto justify-between sm:justify-end">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'owned', label: 'Owned' },
                  { id: 'synergy', label: 'Synergy' },
                  { id: 'locked', label: 'Locked' },
                ] as { id: GearFilter; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id)}
                  className={`min-h-[40px] flex-1 sm:flex-none px-2.5 sm:px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    filter === f.id
                      ? 'bg-slate-700 border-amber-400/80 text-white'
                      : 'bg-[#0c1018] border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Gear Grid */}
        <div className="p-3 sm:p-5 md:p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {tab === 'swords'
            ? filteredSwords.map((id) => {
                const sword = SWORDS[id];
                const owned = progress.ownedSwords.includes(id);
                const equipped = progress.equippedSword === id;
                const levelMet = progress.level >= sword.requiredLevel;
                const canBuy =
                  !owned &&
                  levelMet &&
                  sword.acquireMethod === 'buy' &&
                  progress.hakiKnots >= sword.buyCost;
                const synergies = getSynergiesForSword(id);
                const isActivePair = synergies.some((syn) => syn.armorIds.includes(progress.equippedArmor));

                return (
                  <div
                    key={id}
                    className={`flex flex-col justify-between p-4 rounded-xl border-2 transition-colors ${
                      equipped
                        ? 'bg-[#1a1622] border-amber-400/90'
                        : isActivePair
                        ? 'bg-[#121d1a] border-emerald-500/70'
                        : owned
                        ? 'bg-[#161c2a] border-slate-600'
                        : 'bg-[#10141e] border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border-2 border-white/15 bg-slate-950/80"
                            style={{ boxShadow: `inset 0 0 12px ${sword.glowColor}28` }}
                          >
                            <Swords className="w-5 h-5" style={{ color: sword.glowColor }} />
                          </div>
                          <div>
                            <div className="text-sm font-bold text-slate-100 leading-tight">
                              {sword.name}
                            </div>
                            <div className="text-xs text-slate-400 mt-0.5">
                              {sword.rarity} · {sword.title}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono-tabular font-bold shrink-0 ${
                            levelMet ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          Lv. {sword.requiredLevel}
                        </span>
                      </div>

                      <div className="mt-3.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs border-y border-slate-800 py-2.5">
                        <div className="flex justify-between text-slate-400">
                          <span>Attack</span>
                          <span className="font-mono-tabular font-semibold text-slate-100">
                            +{sword.attackBonus}
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>Crit Rate</span>
                          <span className="font-mono-tabular font-semibold text-slate-100">
                            +{Math.round(sword.critChanceBonus * 100)}%
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>Skill Dmg</span>
                          <span className="font-mono-tabular font-semibold text-slate-100">
                            +{Math.round(sword.skillDamageBonus * 100)}%
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>Max HP</span>
                          <span className="font-mono-tabular font-semibold text-slate-100">
                            +{sword.maxHpBonus}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 p-2.5 rounded-lg bg-[#0c1018] border border-slate-800">
                        <div className="flex items-center justify-between text-xs font-bold text-rose-300">
                          <span>Sword Skill: {sword.swordSkill.name}</span>
                          <span className="font-mono-tabular text-[11px] text-slate-400">
                            {sword.swordSkill.cooldown}s
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed mt-1">
                          {sword.swordSkill.description}
                        </p>
                      </div>

                      <div className="mt-2.5">
                        <div className="text-xs font-bold text-amber-400">
                          Passive: {sword.passiveName}
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed mt-0.5">
                          {sword.passiveDesc}
                        </p>
                      </div>

                      {synergies.length > 0 && (
                        <div className="mt-2.5 p-2 rounded-lg border border-emerald-700/50 bg-[#0b1615]">
                          {synergies.map((syn) => {
                            const pairedNow = syn.armorIds.includes(progress.equippedArmor);
                            return (
                              <div key={syn.id} className="text-[11px] leading-snug">
                                <div className="flex items-center gap-1 font-bold text-emerald-300">
                                  <Link2 className="w-3 h-3 shrink-0" />
                                  <span>
                                    {syn.name} {pairedNow ? '(Matched Cloak Equipped)' : ''}
                                  </span>
                                </div>
                                <div className="text-slate-300 mt-0.5">{syn.description}</div>
                                <div className="text-slate-400 mt-0.5">
                                  Pairs with: {syn.armorIds.map((aid) => ARMORS[aid].name).join(', ')}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {!levelMet && (
                        <div className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-red-400">
                          <Lock className="w-3.5 h-3.5" />
                          <span>Requires Level {sword.requiredLevel}</span>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800">
                      {owned ? (
                        <button
                          onClick={() => onEquipSword(id)}
                          disabled={equipped || !levelMet}
                          className={`w-full min-h-[44px] sm:min-h-[46px] py-2 px-3 rounded-xl border-2 text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
                            equipped
                              ? 'bg-amber-500/20 border-amber-400 text-amber-300 cursor-default'
                              : !levelMet
                              ? 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                              : 'bg-gradient-to-b from-red-500 to-red-700 hover:from-red-400 hover:to-red-600 active:translate-y-0.5 border-red-300/70 shadow-[0_3px_0_#7f1d1d] text-white cursor-pointer'
                          }`}
                        >
                          {equipped
                            ? 'Equipped in Hand'
                            : !levelMet
                            ? `Requires Lv. ${sword.requiredLevel}`
                            : 'Equip Sword'}
                        </button>
                      ) : sword.acquireMethod === 'buy' ? (
                        <button
                          onClick={() => onBuySword(id)}
                          disabled={!canBuy}
                          className={`w-full min-h-[44px] sm:min-h-[46px] py-2 px-3 rounded-xl border-2 text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
                            canBuy
                              ? 'bg-gradient-to-b from-red-500 to-red-700 hover:from-red-400 hover:to-red-600 active:translate-y-0.5 border-red-300/70 shadow-[0_3px_0_#7f1d1d] text-white cursor-pointer'
                              : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {!levelMet
                            ? `Locked · Lv. ${sword.requiredLevel} (${sword.buyCost} Knots)`
                            : `Buy Sword · ${sword.buyCost} Knots`}
                        </button>
                      ) : (
                        <div className="w-full text-center text-[11px] text-slate-400 py-2">
                          {sword.discoverHint}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            : filteredArmors.map((id) => {
                const armor = ARMORS[id];
                const owned = progress.ownedArmors.includes(id);
                const equipped = progress.equippedArmor === id;
                const levelMet = progress.level >= armor.requiredLevel;
                const canBuy =
                  !owned &&
                  levelMet &&
                  armor.acquireMethod === 'buy' &&
                  progress.hakiKnots >= armor.buyCost;
                const synergies = getSynergiesForArmor(id);
                const isActivePair = synergies.some((syn) => syn.swordIds.includes(progress.equippedSword));

                return (
                  <div
                    key={id}
                    className={`flex flex-col justify-between p-4 rounded-xl border-2 transition-colors ${
                      equipped
                        ? 'bg-[#141b29] border-sky-400/90'
                        : isActivePair
                        ? 'bg-[#121d1a] border-emerald-500/70'
                        : owned
                        ? 'bg-[#161c2a] border-slate-600'
                        : 'bg-[#10141e] border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border-2 border-white/15"
                            style={{
                              backgroundColor: armor.coatColor,
                              borderColor: armor.trimColor,
                            }}
                          >
                            <Shield className="w-5 h-5" style={{ color: armor.trimColor }} />
                          </div>
                          <div>
                            <div className="text-sm font-bold text-slate-100 leading-tight">
                              {armor.name}
                            </div>
                            <div className="text-xs text-slate-400 mt-0.5">
                              {armor.rarity} · {armor.title}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono-tabular font-bold shrink-0 ${
                            levelMet ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          Lv. {armor.requiredLevel}
                        </span>
                      </div>

                      <div className="mt-3.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs border-y border-slate-800 py-2.5">
                        <div className="flex justify-between text-slate-400">
                          <span>Defense</span>
                          <span className="font-mono-tabular font-semibold text-sky-300">
                            {Math.round(armor.defensePct * 100)}%
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>Flat Armor</span>
                          <span className="font-mono-tabular font-semibold text-slate-100">
                            +{armor.flatArmor}
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>Max HP</span>
                          <span className="font-mono-tabular font-semibold text-slate-100">
                            +{armor.maxHpBonus}
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>Move Spd</span>
                          <span className="font-mono-tabular font-semibold text-slate-100">
                            +{Math.round(armor.moveSpeedBonus * 100)}%
                          </span>
                        </div>
                      </div>

                      <div className="mt-3">
                        <div className="text-xs font-bold text-sky-300">
                          Cloak Trait: {armor.passiveName}
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed mt-1">
                          {armor.passiveDesc}
                        </p>
                      </div>

                      {synergies.length > 0 && (
                        <div className="mt-2.5 p-2 rounded-lg border border-emerald-700/50 bg-[#0b1615]">
                          {synergies.map((syn) => {
                            const pairedNow = syn.swordIds.includes(progress.equippedSword);
                            return (
                              <div key={syn.id} className="text-[11px] leading-snug">
                                <div className="flex items-center gap-1 font-bold text-emerald-300">
                                  <Link2 className="w-3 h-3 shrink-0" />
                                  <span>
                                    {syn.name} {pairedNow ? '(Matched Sword Equipped)' : ''}
                                  </span>
                                </div>
                                <div className="text-slate-300 mt-0.5">{syn.description}</div>
                                <div className="text-slate-400 mt-0.5">
                                  Pairs with: {syn.swordIds.map((sid) => SWORDS[sid].name).join(', ')}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {!levelMet && (
                        <div className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-red-400">
                          <Lock className="w-3.5 h-3.5" />
                          <span>Requires Level {armor.requiredLevel}</span>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800">
                      {owned ? (
                        <button
                          onClick={() => onEquipArmor(id)}
                          disabled={equipped || !levelMet}
                          className={`w-full min-h-[44px] sm:min-h-[46px] py-2 px-3 rounded-xl border-2 text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
                            equipped
                              ? 'bg-sky-500/20 border-sky-400 text-sky-300 cursor-default'
                              : !levelMet
                              ? 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                              : 'bg-gradient-to-b from-sky-600 to-sky-800 hover:from-sky-500 hover:to-sky-700 active:translate-y-0.5 border-sky-300/70 shadow-[0_3px_0_#0c4a6e] text-white cursor-pointer'
                          }`}
                        >
                          {equipped
                            ? 'Equipped Cloak'
                            : !levelMet
                            ? `Requires Lv. ${armor.requiredLevel}`
                            : 'Equip Cloak'}
                        </button>
                      ) : armor.acquireMethod === 'buy' ? (
                        <button
                          onClick={() => onBuyArmor(id)}
                          disabled={!canBuy}
                          className={`w-full min-h-[44px] sm:min-h-[46px] py-2 px-3 rounded-xl border-2 text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
                            canBuy
                              ? 'bg-gradient-to-b from-sky-600 to-sky-800 hover:from-sky-500 hover:to-sky-700 active:translate-y-0.5 border-sky-300/70 shadow-[0_3px_0_#0c4a6e] text-white cursor-pointer'
                              : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {!levelMet
                            ? `Locked · Lv. ${armor.requiredLevel} (${armor.buyCost} Knots)`
                            : `Buy Cloak · ${armor.buyCost} Knots`}
                        </button>
                      ) : (
                        <div className="w-full text-center text-[11px] text-slate-400 py-2">
                          {armor.discoverHint}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

          {((tab === 'swords' && filteredSwords.length === 0) ||
            (tab === 'armors' && filteredArmors.length === 0)) && (
            <div className="col-span-full py-12 text-center text-sm text-slate-400">
              No {tab === 'swords' ? 'swords' : 'cloaks'} match this filter.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
