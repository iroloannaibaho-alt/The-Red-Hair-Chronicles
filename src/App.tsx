import {
  Eye,
  Flame,
  Menu,
  Shield,
  Sparkles,
  Sword,
  Swords,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AimableSkillButton } from './components/AimableSkillButton';
import { GameMenuModal } from './components/GameMenuModal';
import { SkillTreeModal } from './components/SkillTreeModal';
import { SwordArmoryModal } from './components/SwordArmoryModal';
import { VirtualJoystick } from './components/VirtualJoystick';
import { soundEngine } from './game/audio';
import {
  ACTIVE_SKILLS,
  ARMORS,
  DEFAULT_PROGRESS,
  DISCOVERABLE_ARMORS,
  DISCOVERABLE_SWORDS,
  getActiveSynergy,
  getXpForNextLevel,
  HAKI_CATEGORY_INFO,
  loadPlayerProgress,
  savePlayerProgress,
  STAT_NODES,
  SWORDS,
} from './game/catalog';
import { ShanksGameEngine } from './game/engine';
import {
  ActiveSkillId,
  ArmorId,
  FloatingTextEvent,
  HakiCategory,
  HudSnapshot,
  PlayerProgress,
  StatNodeId,
  SwordId,
} from './game/types';
import {
  isAutostartEnabled,
  ModalState,
  resolveAndroidBackAction,
  resolveBodyState,
} from './utils/androidBridge';

function renderSkillGlyph(category: HakiCategory, id: ActiveSkillId) {
  const tier = ACTIVE_SKILLS[id].tier;
  const cls = 'w-[clamp(16px,4.2vw,26px)] h-[clamp(16px,4.2vw,26px)] [@media(max-height:500px)]:w-4 [@media(max-height:500px)]:h-4 shrink-0';
  if (category === 'conqueror') {
    return tier >= 4 ? <Flame className={cls} /> : <Zap className={cls} />;
  }
  if (category === 'observation') {
    return tier === 2 || tier === 5 ? <Wind className={cls} /> : <Eye className={cls} />;
  }
  return tier >= 4 ? <Swords className={cls} /> : <Shield className={cls} />;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ShanksGameEngine | null>(null);

  const [progress, setProgress] = useState<PlayerProgress>(() => loadPlayerProgress());
  const progressRef = useRef(progress);
  progressRef.current = progress;

  const [hud, setHud] = useState<HudSnapshot>({
    level: progress.level,
    xp: progress.xp,
    xpToNext: getXpForNextLevel(progress.level),
    hp: 320,
    maxHp: 320,
    wave: 1,
    arcName: 'Foosha Harbour',
    arcSubtitle: 'East Blue Dawn',
    enemiesAlive: 0,
    enemiesTotal: 0,
    hakiKnots: progress.hakiKnots,
    comboStep: 0,
    dashCooldown: 0,
    dashMaxCooldown: 1.45,
    swordSkillCooldown: 0,
    swordSkillMaxCooldown: 6.5,
    skills: [
      {
        category: 'conqueror',
        id: progress.equippedByCategory.conqueror,
        cooldownRemaining: 0,
        maxCooldown: 8.5,
        activeRemaining: 0,
      },
      {
        category: 'observation',
        id: progress.equippedByCategory.observation,
        cooldownRemaining: 0,
        maxCooldown: 11,
        activeRemaining: 0,
      },
      {
        category: 'armament',
        id: progress.equippedByCategory.armament,
        cooldownRemaining: 0,
        maxCooldown: 12,
        activeRemaining: 0,
      },
    ],
    armamentActive: false,
    observationActive: false,
    activeSynergyName: getActiveSynergy(progress.equippedSword, progress.equippedArmor)?.name ?? null,
    bossInfo: null,
    bannerText: null,
    bannerSubtext: null,
    isGameOver: false,
    isPaused: true,
    enemyMarkers: [],
  });

  const [floatingTexts, setFloatingTexts] = useState<FloatingTextEvent[]>([]);
  const [activeModal, setActiveModal] = useState<ModalState>(() =>
    isAutostartEnabled(window.location.search) ? 'none' : 'menu',
  );
  const [hasEnteredBattle, setHasEnteredBattle] = useState(() =>
    isAutostartEnabled(window.location.search),
  );
  const [contextLost, setContextLost] = useState(false);

  // Drag-to-cancel state for mobile & desktop pointer aiming
  const [isAimingSkill, setIsAimingSkill] = useState(false);
  const [isCancelHovered, setIsCancelHovered] = useState(false);

  const updateProgress = useCallback((updater: (prev: PlayerProgress) => PlayerProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      savePlayerProgress(next);
      engineRef.current?.updateProgress(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const engine = new ShanksGameEngine(mountEl, progressRef.current, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onFloatingText: (evt) => {
        setFloatingTexts((prev) => [...prev.slice(-14), evt]);
        window.setTimeout(() => {
          setFloatingTexts((prev) => prev.filter((item) => item.id !== evt.id));
        }, 850);
      },
      onEarnKnots: (amount) => {
        updateProgress((prev) => ({
          ...prev,
          hakiKnots: prev.hakiKnots + amount,
          totalKnotsEarned: prev.totalKnotsEarned + amount,
        }));
      },
      onEarnXp: (amount) => {
        updateProgress((prev) => {
          let level = prev.level;
          let xp = prev.xp + amount;
          while (xp >= getXpForNextLevel(level)) {
            xp -= getXpForNextLevel(level);
            level += 1;
          }
          return { ...prev, level, xp };
        });
      },
      onRecordKill: () => {
        updateProgress((prev) => ({
          ...prev,
          totalKills: prev.totalKills + 1,
        }));
      },
      onReachWave: (wave) => {
        updateProgress((prev) => ({
          ...prev,
          highestWave: Math.max(prev.highestWave, wave),
        }));
      },
      onDiscoverGear: (swordId, armorId, bonusKnots) => {
        updateProgress((prev) => {
          const ownedSwords =
            swordId && !prev.ownedSwords.includes(swordId)
              ? [...prev.ownedSwords, swordId]
              : prev.ownedSwords;
          const discoveredSwords =
            swordId && !prev.discoveredSwords.includes(swordId)
              ? [...prev.discoveredSwords, swordId]
              : prev.discoveredSwords;
          const ownedArmors =
            armorId && !prev.ownedArmors.includes(armorId)
              ? [...prev.ownedArmors, armorId]
              : prev.ownedArmors;
          return {
            ...prev,
            hakiKnots: prev.hakiKnots + bonusKnots,
            totalKnotsEarned: prev.totalKnotsEarned + bonusKnots,
            ownedSwords,
            discoveredSwords,
            ownedArmors,
          };
        });
      },
      onPlayerDeath: () => {
        setIsAimingSkill(false);
        setIsCancelHovered(false);
        updateProgress((prev) => {
          const equippedSword =
            SWORDS[prev.equippedSword].requiredLevel <= 1 ? prev.equippedSword : 'gryphon';
          const equippedArmor =
            ARMORS[prev.equippedArmor].requiredLevel <= 1 ? prev.equippedArmor : 'east_blue_shirt';
          const equippedByCategory: Record<HakiCategory, ActiveSkillId> = {
            conqueror:
              ACTIVE_SKILLS[prev.equippedByCategory.conqueror].requiredLevel <= 1
                ? prev.equippedByCategory.conqueror
                : 'conqueror',
            observation:
              ACTIVE_SKILLS[prev.equippedByCategory.observation].requiredLevel <= 1
                ? prev.equippedByCategory.observation
                : 'observation',
            armament:
              ACTIVE_SKILLS[prev.equippedByCategory.armament].requiredLevel <= 1
                ? prev.equippedByCategory.armament
                : 'armament',
          };
          return {
            ...prev,
            level: 1,
            xp: 0,
            statRanks: structuredClone(DEFAULT_PROGRESS.statRanks),
            equippedSword,
            equippedArmor,
            equippedByCategory,
          };
        });
      },
      onContextLost: (lost) => setContextLost(lost),
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [updateProgress]);

  useEffect(() => {
    engineRef.current?.setPaused(activeModal !== 'none');
    if (activeModal !== 'none') {
      setIsAimingSkill(false);
      setIsCancelHovered(false);
    }
    document.body.dataset.state = resolveBodyState({
      activeModal,
      hasEnteredBattle,
      isGameOver: hud.isGameOver,
    });
  }, [activeModal, hasEnteredBattle, hud.isGameOver]);

  const modalStateRef = useRef({ activeModal, hasEnteredBattle, isGameOver: hud.isGameOver });
  modalStateRef.current = { activeModal, hasEnteredBattle, isGameOver: hud.isGameOver };

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const backSub = CapacitorApp.addListener('backButton', () => {
      const action = resolveAndroidBackAction(modalStateRef.current);
      if (action === 'close_modal' || action === 'resume') {
        setActiveModal('none');
      } else if (action === 'pause') {
        setActiveModal('menu');
      } else {
        void CapacitorApp.minimizeApp();
      }
    });

    const appStateSub = CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive && modalStateRef.current.activeModal === 'none' && !modalStateRef.current.isGameOver) {
        setActiveModal('menu');
      }
    });

    return () => {
      void backSub.then((handle) => handle.remove());
      void appStateSub.then((handle) => handle.remove());
    };
  }, []);

  const handleUpgradeActive = (id: ActiveSkillId) => {
    updateProgress((prev) => {
      const def = ACTIVE_SKILLS[id];
      if (prev.level < def.requiredLevel) return prev;
      const rank = prev.skillRanks[id] || 0;
      if (rank >= def.maxRank) return prev;
      if (def.prerequisite && (prev.skillRanks[def.prerequisite] || 0) <= 0) return prev;
      const cost = rank === 0 ? def.unlockCost : def.upgradeCosts[rank - 1];
      if (prev.hakiKnots < cost) return prev;
      return {
        ...prev,
        hakiKnots: prev.hakiKnots - cost,
        skillRanks: { ...prev.skillRanks, [id]: rank + 1 },
      };
    });
  };

  const handleUpgradeStat = (id: StatNodeId) => {
    updateProgress((prev) => {
      const def = STAT_NODES[id];
      if (prev.level < def.requiredLevel) return prev;
      const rank = prev.statRanks[id] || 0;
      if (rank >= def.maxRank) return prev;
      const cost = def.baseCost + rank * def.costStep;
      if (prev.hakiKnots < cost) return prev;
      return {
        ...prev,
        hakiKnots: prev.hakiKnots - cost,
        statRanks: { ...prev.statRanks, [id]: rank + 1 },
      };
    });
  };

  const handleEquipCategorySkill = (category: HakiCategory, skillId: ActiveSkillId) => {
    updateProgress((prev) => {
      if ((prev.skillRanks[skillId] || 0) <= 0) return prev;
      if (ACTIVE_SKILLS[skillId].category !== category) return prev;
      return {
        ...prev,
        equippedByCategory: {
          ...prev.equippedByCategory,
          [category]: skillId,
        },
      };
    });
  };

  const handleBuySword = (id: SwordId) => {
    updateProgress((prev) => {
      if (prev.ownedSwords.includes(id)) return prev;
      const def = SWORDS[id];
      if (prev.level < def.requiredLevel) return prev;
      if (def.acquireMethod !== 'buy' || prev.hakiKnots < def.buyCost) return prev;
      soundEngine.playDiscovery();
      return {
        ...prev,
        hakiKnots: prev.hakiKnots - def.buyCost,
        ownedSwords: [...prev.ownedSwords, id],
        discoveredSwords: prev.discoveredSwords.includes(id)
          ? prev.discoveredSwords
          : [...prev.discoveredSwords, id],
        equippedSword: id,
      };
    });
  };

  const handleEquipSword = (id: SwordId) => {
    updateProgress((prev) => {
      if (!prev.ownedSwords.includes(id)) return prev;
      if (prev.level < SWORDS[id].requiredLevel) return prev;
      return { ...prev, equippedSword: id };
    });
  };

  const handleBuyArmor = (id: ArmorId) => {
    updateProgress((prev) => {
      if (prev.ownedArmors.includes(id)) return prev;
      const def = ARMORS[id];
      if (prev.level < def.requiredLevel) return prev;
      if (def.acquireMethod !== 'buy' || prev.hakiKnots < def.buyCost) return prev;
      soundEngine.playDiscovery();
      return {
        ...prev,
        hakiKnots: prev.hakiKnots - def.buyCost,
        ownedArmors: [...prev.ownedArmors, id],
        equippedArmor: id,
      };
    });
  };

  const handleEquipArmor = (id: ArmorId) => {
    updateProgress((prev) => {
      if (!prev.ownedArmors.includes(id)) return prev;
      if (prev.level < ARMORS[id].requiredLevel) return prev;
      return { ...prev, equippedArmor: id };
    });
  };

  const handleExpeditionDiscover = () => {
    updateProgress((prev) => {
      if (prev.hakiKnots < 24) return prev;
      const lockedSwords = DISCOVERABLE_SWORDS.filter((id) => !prev.ownedSwords.includes(id));
      const lockedArmors = DISCOVERABLE_ARMORS.filter((id) => !prev.ownedArmors.includes(id));
      if (lockedSwords.length === 0 && lockedArmors.length === 0) return prev;

      soundEngine.playDiscovery();
      const grantSword =
        lockedSwords.length > 0 && (lockedArmors.length === 0 || Math.random() < 0.55);

      if (grantSword) {
        const found = lockedSwords[Math.floor(Math.random() * lockedSwords.length)];
        const canAutoEquip = prev.level >= SWORDS[found].requiredLevel;
        return {
          ...prev,
          hakiKnots: prev.hakiKnots - 24,
          ownedSwords: [...prev.ownedSwords, found],
          discoveredSwords: prev.discoveredSwords.includes(found)
            ? prev.discoveredSwords
            : [...prev.discoveredSwords, found],
          equippedSword: canAutoEquip ? found : prev.equippedSword,
        };
      }
      const foundArmor = lockedArmors[Math.floor(Math.random() * lockedArmors.length)];
      const canAutoEquipArmor = prev.level >= ARMORS[foundArmor].requiredLevel;
      return {
        ...prev,
        hakiKnots: prev.hakiKnots - 24,
        ownedArmors: [...prev.ownedArmors, foundArmor],
        equippedArmor: canAutoEquipArmor ? foundArmor : prev.equippedArmor,
      };
    });
  };

  const handleToggleMute = () => {
    updateProgress((prev) => ({ ...prev, muted: !prev.muted }));
  };

  const handleResetSave = () => {
    const fresh = structuredClone(DEFAULT_PROGRESS);
    savePlayerProgress(fresh);
    setProgress(fresh);
    engineRef.current?.updateProgress(fresh);
    engineRef.current?.restartRun();
    setHasEnteredBattle(true);
    setActiveModal('none');
  };

  const equippedSwordDef = SWORDS[progress.equippedSword];
  const equippedArmorDef = ARMORS[progress.equippedArmor];
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const swordSkillOnCd = hud.swordSkillCooldown > 0.05;

  const handleCancelHover = (hovering: boolean) => {
    setIsCancelHovered(hovering);
    engineRef.current?.setAimCancelHovered(hovering);
  };

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#090c12] select-none">
      {/* Dedicated WebGL Mount Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Context Lost Recovery Overlay */}
      {contextLost && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#090c12]/95 text-center p-6">
          <h2 className="font-display text-2xl font-bold text-red-400">
            Graphics Context Interrupted
          </h2>
          <p className="text-sm text-slate-300 mt-2 max-w-md">
            Your browser paused WebGL rendering. Reload or wait a moment to restore the arena.
          </p>
        </div>
      )}

      {/* World-Projected Enemy Armor + Health Bars & Floating Numbers */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
        {hud.enemyMarkers.map((m) => {
          const hpBarPct = Math.max(0, Math.min(100, (m.hp / Math.max(1, m.maxHp)) * 100));
          const armorBarPct =
            m.maxArmor > 0 ? Math.max(0, Math.min(100, (m.armor / m.maxArmor) * 100)) : 0;

          return (
            <div
              key={m.id}
              className="absolute -translate-x-1/2 -translate-y-full"
              style={{ left: `${m.x}%`, top: `${m.y}%` }}
            >
              <div className="text-[clamp(8px,1.7vw,11px)] font-semibold text-slate-100 text-center whitespace-nowrap drop-shadow">
                {m.name} · ★{m.difficulty}
                {m.stunned ? ' (Stunned)' : ''}
              </div>
              {m.maxArmor > 0 && m.armor > 0 && (
                <div className="w-[clamp(44px,8vw,68px)] h-1 bg-black/80 border border-sky-400/40 rounded-sm overflow-hidden mx-auto mt-0.5">
                  <div className="h-full bg-sky-400" style={{ width: `${armorBarPct}%` }} />
                </div>
              )}
              <div className="w-[clamp(44px,8vw,68px)] h-1.5 bg-black/80 border border-white/20 rounded-sm overflow-hidden mx-auto mt-0.5">
                <div className="h-full bg-red-500" style={{ width: `${hpBarPct}%` }} />
              </div>
            </div>
          );
        })}

        {floatingTexts.map((ft) => (
          <div
            key={ft.id}
            className={`absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular font-bold drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] whitespace-nowrap ${
              ft.kind === 'haki'
                ? 'font-display text-[clamp(12px,2.5vw,18px)] text-red-400 tracking-wider'
                : ft.kind === 'level'
                ? 'font-display text-[clamp(14px,3vw,20px)] text-amber-300 tracking-wider'
                : ft.kind === 'crit'
                ? 'text-[clamp(13px,2.8vw,18px)] text-amber-300'
                : ft.kind === 'knot'
                ? 'text-[clamp(10px,2vw,13px)] text-amber-400'
                : ft.kind === 'evade'
                ? 'text-[clamp(11px,2.2vw,15px)] text-amber-300'
                : ft.kind === 'heal'
                ? 'text-[clamp(11px,2.2vw,15px)] text-emerald-400'
                : ft.kind === 'armor'
                ? 'text-[clamp(10px,2vw,13px)] text-sky-300'
                : 'text-[clamp(11px,2.2vw,15px)] text-white'
            }`}
            style={{ left: `${ft.x}%`, top: `${ft.y}%` }}
          >
            {ft.text}
          </div>
        ))}
      </div>

      {/* Top HUD Bar */}
      <header className="pointer-events-none absolute top-0 left-0 right-0 z-20 p-[clamp(6px,1.6vw,16px)] flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left: Shanks Health, Level/XP, Gear & Knots */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto bg-[#0c1018]/92 border-2 border-slate-600/80 rounded-xl sm:rounded-2xl px-2.5 py-1.5 sm:px-4 sm:py-2.5 w-[clamp(150px,43vw,310px)] shadow-xl shrink-0"
        >
          <div className="flex items-baseline justify-between gap-1.5">
            <span className="font-display text-[11px] sm:text-sm font-bold text-slate-100 truncate">
              Shanks · <span className="text-emerald-400">Lv. {hud.level}</span>
            </span>
            <span className="font-mono-tabular text-[10px] sm:text-xs font-bold text-slate-200 whitespace-nowrap">
              {hud.hp}/{hud.maxHp}
            </span>
          </div>

          <div className="w-full h-2 sm:h-2.5 bg-slate-950 border border-slate-700 rounded-md overflow-hidden mt-1">
            <div
              className="h-full bg-gradient-to-r from-red-700 via-red-500 to-rose-400 transition-[width] duration-150"
              style={{ width: `${hpPct}%` }}
            />
          </div>

          {/* XP Bar */}
          <div className="w-full h-1.5 bg-slate-950 border border-slate-800 rounded-sm overflow-hidden mt-1">
            <div
              className="h-full bg-gradient-to-r from-emerald-600 to-amber-400 transition-[width] duration-200"
              style={{ width: `${xpPct}%` }}
            />
          </div>

          <div className="mt-1 sm:mt-1.5 flex items-center justify-between gap-1.5 text-[10px] sm:text-xs text-slate-300">
            <span className="truncate">
              {equippedSwordDef.name} · {equippedArmorDef.name}
            </span>
            <span className="font-mono-tabular font-bold text-amber-400 whitespace-nowrap">
              {progress.hakiKnots} Knots
            </span>
          </div>
          {hud.activeSynergyName && (
            <div className="mt-0.5 sm:mt-1 flex items-center gap-1 text-[10px] font-semibold text-emerald-300 truncate">
              <Sparkles className="w-3 h-3 shrink-0" />
              <span className="truncate">Synergy: {hud.activeSynergyName}</span>
            </div>
          )}
        </div>

        {/* Top-Center: Boss Bar (Desktop) */}
        {hud.bossInfo && (
          <div className="hidden lg:block bg-[#160c14]/92 border-2 border-red-600/80 rounded-2xl px-5 py-2.5 w-88 shadow-xl">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-display font-bold text-red-300">
                {hud.bossInfo.name} · ★{hud.bossInfo.difficulty}
              </span>
              <span className="font-mono-tabular text-slate-200">
                {hud.bossInfo.hp}/{hud.bossInfo.maxHp}
              </span>
            </div>
            {hud.bossInfo.maxArmor > 0 && hud.bossInfo.armor > 0 && (
              <div className="w-full h-1.5 bg-black/80 border border-sky-700 rounded-sm overflow-hidden mt-1">
                <div
                  className="h-full bg-sky-400"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, (hud.bossInfo.armor / hud.bossInfo.maxArmor) * 100),
                    )}%`,
                  }}
                />
              </div>
            )}
            <div className="w-full h-2.5 bg-black/80 border border-red-900 rounded-md overflow-hidden mt-1">
              <div
                className="h-full bg-gradient-to-r from-rose-700 via-red-500 to-amber-500"
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.bossInfo.hp / hud.bossInfo.maxHp) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Top-Right: Wave + Arc Name + Responsive Menu, Skills & Armory Buttons */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto flex items-center gap-1 sm:gap-2 flex-wrap justify-end min-w-0"
        >
          <div className="bg-[#0c1018]/92 border-2 border-slate-600/80 rounded-xl px-2 sm:px-3.5 py-1.5 sm:py-2 text-[10px] sm:text-xs text-slate-200 whitespace-nowrap shadow-lg max-w-[165px] sm:max-w-none truncate">
            <span className="font-display font-bold text-white">
              W{hud.wave} · {hud.arcName}
            </span>
            <span className="mx-1 sm:mx-1.5 text-slate-500">·</span>
            <span className="font-mono-tabular text-slate-300">
              {hud.enemiesAlive}/{hud.enemiesTotal}
            </span>
          </div>

          <button
            onClick={() => setActiveModal((m) => (m === 'skills' ? 'none' : 'skills'))}
            className="min-h-[40px] min-w-[40px] sm:min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-gradient-to-b from-slate-700 to-slate-800 hover:from-slate-600 hover:to-slate-700 active:translate-y-0.5 border-2 border-slate-500/80 shadow-[0_3px_0_#1e293b] text-xs sm:text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap shrink-0"
            aria-label="Open Skills"
          >
            <Sparkles className="w-4 h-4 text-red-400 shrink-0" />
            <span className="hidden sm:inline">Skills</span>
          </button>

          <button
            onClick={() => setActiveModal((m) => (m === 'armory' ? 'none' : 'armory'))}
            className="min-h-[40px] min-w-[40px] sm:min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-gradient-to-b from-slate-700 to-slate-800 hover:from-slate-600 hover:to-slate-700 active:translate-y-0.5 border-2 border-slate-500/80 shadow-[0_3px_0_#1e293b] text-xs sm:text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap shrink-0"
            aria-label="Open Armory"
          >
            <Swords className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="hidden sm:inline">Armory</span>
          </button>

          <button
            onClick={() => setActiveModal((m) => (m === 'menu' ? 'none' : 'menu'))}
            className="min-h-[40px] min-w-[40px] sm:min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 active:translate-y-0.5 border-2 border-red-300/70 shadow-[0_3px_0_#7f1d1d] text-xs sm:text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap shrink-0"
            aria-label="Open Game Menu"
          >
            <Menu className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Menu</span>
          </button>
        </div>
      </header>

      {/* Mobile & Tablet Boss Bar */}
      {hud.bossInfo && (
        <div className="lg:hidden pointer-events-none absolute top-[clamp(82px,16vh,108px)] [@media(max-height:500px)]:top-[58px] left-1/2 -translate-x-1/2 z-20 w-[clamp(210px,82vw,420px)] bg-[#160c14]/92 border-2 border-red-600/80 rounded-xl px-3 sm:px-4 py-1.5 shadow-lg">
          <div className="flex items-baseline justify-between text-[10px] sm:text-xs">
            <span className="font-display font-bold text-red-300 truncate">
              {hud.bossInfo.name} · ★{hud.bossInfo.difficulty}
            </span>
            <span className="font-mono-tabular text-slate-200 ml-2 shrink-0">
              {hud.bossInfo.hp}/{hud.bossInfo.maxHp}
            </span>
          </div>
          {hud.bossInfo.maxArmor > 0 && hud.bossInfo.armor > 0 && (
            <div className="w-full h-1.5 bg-black/80 rounded-sm overflow-hidden mt-1">
              <div
                className="h-full bg-sky-400"
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, (hud.bossInfo.armor / hud.bossInfo.maxArmor) * 100),
                  )}%`,
                }}
              />
            </div>
          )}
          <div className="w-full h-2 bg-black/80 rounded-sm overflow-hidden mt-1">
            <div
              className="h-full bg-gradient-to-r from-rose-700 via-red-500 to-amber-500"
              style={{
                width: `${Math.max(0, Math.min(100, (hud.bossInfo.hp / hud.bossInfo.maxHp) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Center Wave / Arc / Discovery Banner */}
      {hud.bannerText && !hud.isGameOver && activeModal === 'none' && (
        <div className="pointer-events-none absolute top-[clamp(96px,20vh,136px)] [@media(max-height:500px)]:top-[68px] left-1/2 -translate-x-1/2 z-20 max-w-[92vw] text-center bg-[#0c1018]/92 border-2 border-red-700/70 rounded-xl sm:rounded-2xl px-[clamp(14px,3.5vw,28px)] py-[clamp(6px,1.3vw,12px)] shadow-2xl">
          <div className="font-display text-[clamp(13px,2.8vw,18px)] font-bold text-slate-100 tracking-wider leading-tight">
            {hud.bannerText}
          </div>
          {hud.bannerSubtext && (
            <div className="text-[clamp(10px,2vw,13px)] text-amber-300 mt-0.5 leading-snug">
              {hud.bannerSubtext}
            </div>
          )}
        </div>
      )}

      {/* Compact Skill Cancel Drop Spot (scales & aligns cleanly above action cluster) */}
      {isAimingSkill && activeModal === 'none' && !hud.isGameOver && (
        <div
          data-skill-cancel-zone="true"
          className={`pointer-events-none fixed right-[clamp(12px,3vw,36px)] bottom-[clamp(142px,30vh,256px)] [@media(max-height:500px)]:bottom-[132px] z-30 w-[clamp(48px,12vw,68px)] h-[clamp(48px,12vw,68px)] rounded-full border-2 flex flex-col items-center justify-center transition-transform duration-150 ${
            isCancelHovered
              ? 'bg-red-700/95 border-amber-300 scale-110 shadow-[0_0_20px_rgba(239,68,68,0.85)] text-white'
              : 'bg-[#120b12]/90 border-red-400/80 shadow-xl text-red-200'
          }`}
        >
          <X className="w-4 h-4 sm:w-5 sm:h-5" />
          <span className="text-[8px] sm:text-[9px] font-bold leading-none mt-0.5 tracking-wide">
            Cancel
          </span>
        </div>
      )}

      {/* Bottom-Left: Responsive Virtual Joystick */}
      {activeModal === 'none' && !hud.isGameOver && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-3 left-2.5 sm:bottom-6 sm:left-6 z-20"
        >
          <VirtualJoystick
            onChange={(x, y) => {
              engineRef.current?.setVirtualJoystick(x, y);
            }}
          />
        </div>
      )}

      {/* Bottom-Right: Responsive Drag-to-Aim 3 Haki Skills + Sword Skill + Dash + Attack Button */}
      {activeModal === 'none' && !hud.isGameOver && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-3 right-2.5 sm:bottom-6 sm:right-6 z-20 flex flex-col items-end gap-1.5 sm:gap-2.5 touch-none"
        >
          {/* Upper Row: 3 Aimable Haki Category Skills + Aimable Sword Skill */}
          <div className="flex items-end gap-1 sm:gap-2 md:gap-2.5">
            {hud.skills.map((slot, idx) => {
              const def = ACTIVE_SKILLS[slot.id];
              const catInfo = HAKI_CATEGORY_INFO[slot.category];
              const onCd = slot.cooldownRemaining > 0.05;
              const isActiveBuff = slot.activeRemaining > 0.05;

              return (
                <AimableSkillButton
                  key={slot.category}
                  disabled={onCd}
                  isActiveBuff={isActiveBuff}
                  borderColor={catInfo.color}
                  label={def.name}
                  sublabel={
                    onCd
                      ? `${slot.cooldownRemaining.toFixed(1)}s`
                      : isActiveBuff
                      ? `${slot.activeRemaining.toFixed(1)}s`
                      : `${idx + 1}`
                  }
                  title={`Hold & drag to aim ${catInfo.label}: ${def.name} (drag to Cancel to abort)`}
                  sizeClass="w-[clamp(48px,13vw,82px)] h-[clamp(50px,13.4vw,82px)] [@media(max-height:500px)]:w-[50px] [@media(max-height:500px)]:h-[50px]"
                  icon={
                    <div style={{ color: onCd ? '#64748b' : def.accentColor }}>
                      {renderSkillGlyph(slot.category, slot.id)}
                    </div>
                  }
                  onBeginAim={() => {
                    setIsAimingSkill(true);
                    engineRef.current?.beginSkillAim({ type: 'haki', category: slot.category });
                  }}
                  onDragAim={(dx, dy) => engineRef.current?.updateSkillAimDrag(dx, dy)}
                  onCommitAim={() => {
                    setIsAimingSkill(false);
                    setIsCancelHovered(false);
                    engineRef.current?.commitSkillAim();
                  }}
                  onCancelAim={() => {
                    setIsAimingSkill(false);
                    setIsCancelHovered(false);
                    engineRef.current?.cancelSkillAim();
                  }}
                  onCancelZoneHover={handleCancelHover}
                />
              );
            })}

            {/* Dedicated Aimable Sword Skill Button */}
            <AimableSkillButton
              disabled={swordSkillOnCd}
              borderColor={equippedSwordDef.glowColor}
              label={equippedSwordDef.swordSkill.name}
              sublabel={swordSkillOnCd ? `${hud.swordSkillCooldown.toFixed(1)}s` : '4 · E'}
              title={`Hold & drag to aim Sword Skill: ${equippedSwordDef.swordSkill.name}`}
              sizeClass="w-[clamp(50px,13.5vw,86px)] h-[clamp(52px,13.8vw,86px)] [@media(max-height:500px)]:w-[52px] [@media(max-height:500px)]:h-[52px]"
              icon={
                <Swords
                  className="w-[clamp(16px,4.2vw,26px)] h-[clamp(16px,4.2vw,26px)] [@media(max-height:500px)]:w-4 [@media(max-height:500px)]:h-4 shrink-0"
                  style={{ color: swordSkillOnCd ? '#64748b' : equippedSwordDef.glowColor }}
                />
              }
              onBeginAim={() => {
                setIsAimingSkill(true);
                engineRef.current?.beginSkillAim({ type: 'sword' });
              }}
              onDragAim={(dx, dy) => engineRef.current?.updateSkillAimDrag(dx, dy)}
              onCommitAim={() => {
                setIsAimingSkill(false);
                setIsCancelHovered(false);
                engineRef.current?.commitSkillAim();
              }}
              onCancelAim={() => {
                setIsAimingSkill(false);
                setIsCancelHovered(false);
                engineRef.current?.cancelSkillAim();
              }}
              onCancelZoneHover={handleCancelHover}
            />
          </div>

          {/* Lower Row: Responsive Dash + Prominent Thick Basic Attack Button */}
          <div className="flex items-center gap-2 sm:gap-3.5">
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.triggerDash();
              }}
              disabled={hud.dashCooldown > 0.05}
              className={`flex flex-col items-center justify-center w-[clamp(48px,12.5vw,76px)] h-[clamp(48px,12.5vw,76px)] [@media(max-height:500px)]:w-[48px] [@media(max-height:500px)]:h-[48px] rounded-full border-2 transition-all shrink-0 ${
                hud.dashCooldown > 0.05
                  ? 'bg-slate-900/95 border-slate-700 text-slate-500 shadow-[0_3px_0_#0f172a] cursor-not-allowed'
                  : 'bg-gradient-to-b from-sky-700 to-slate-900 hover:from-sky-600 hover:to-slate-800 active:translate-y-0.5 border-sky-300/70 shadow-[0_4px_0_#0c4a6e] text-white cursor-pointer'
              }`}
              aria-label="Dash"
            >
              <Wind className="w-[clamp(16px,3.8vw,22px)] h-[clamp(16px,3.8vw,22px)] text-sky-200 shrink-0" />
              <span className="font-mono-tabular text-[clamp(8px,2vw,11px)] leading-tight font-bold mt-0.5">
                {hud.dashCooldown > 0.05 ? `${hud.dashCooldown.toFixed(1)}s` : 'Dash'}
              </span>
            </button>

            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.triggerBasicAttack(false);
              }}
              className="flex flex-col items-center justify-center w-[clamp(64px,16.5vw,106px)] h-[clamp(64px,16.5vw,106px)] [@media(max-height:500px)]:w-[66px] [@media(max-height:500px)]:h-[66px] rounded-full bg-gradient-to-b from-red-500 via-red-600 to-red-800 hover:from-red-400 hover:to-red-700 active:translate-y-1 border-[3px] border-amber-300/90 shadow-[0_6px_0_#7f1d1d] text-white transition-all cursor-pointer shrink-0"
              aria-label="Basic Attack"
            >
              <Sword className="w-[clamp(24px,6vw,40px)] h-[clamp(24px,6vw,40px)] [@media(max-height:500px)]:w-6 [@media(max-height:500px)]:h-6 drop-shadow shrink-0" />
              <span className="text-[clamp(9px,2.1vw,12px)] leading-tight font-extrabold tracking-wide mt-0.5">
                ATTACK
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {hud.isGameOver && activeModal === 'none' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-3 sm:p-4">
          <div className="bg-[#101520] border-2 border-red-700/80 rounded-2xl p-[clamp(16px,4vw,28px)] max-w-md w-full max-h-[94dvh] overflow-y-auto text-center shadow-2xl">
            <h2 className="font-display text-[clamp(18px,4vw,24px)] font-bold text-red-400">
              Fallen on Wave {hud.wave} · {hud.arcName}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-2">
              Your Stat Ranks and Level have reset on defeat. Owned Swords, Armors, Haki Skills, and
              Knots remain saved.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-300">
              <span>
                Level: <strong className="font-mono-tabular text-emerald-400">{progress.level}</strong>
              </span>
              <span>·</span>
              <span>
                Knots: <strong className="font-mono-tabular text-amber-400">{progress.hakiKnots}</strong>
              </span>
              <span>·</span>
              <span>
                Best Wave: <strong className="font-mono-tabular text-white">{progress.highestWave}</strong>
              </span>
            </div>
            <div className="mt-5 sm:mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => engineRef.current?.restartRun()}
                className="min-h-[44px] sm:min-h-[48px] flex-1 sm:flex-none px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-b from-red-500 to-red-700 hover:from-red-400 hover:to-red-600 active:translate-y-0.5 border-2 border-red-300/70 shadow-[0_4px_0_#7f1d1d] text-white text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap"
              >
                Battle Again
              </button>
              <button
                onClick={() => setActiveModal('skills')}
                className="min-h-[44px] sm:min-h-[48px] flex-1 sm:flex-none px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-b from-slate-600 to-slate-800 hover:from-slate-500 hover:to-slate-700 active:translate-y-0.5 border-2 border-slate-400/70 shadow-[0_4px_0_#1e293b] text-white text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap"
              >
                Skill Trees
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main / Pause Menu Modal */}
      {activeModal === 'menu' && (
        <GameMenuModal
          isTitleScreen={!hasEnteredBattle}
          wave={hud.wave}
          arcName={hud.arcName}
          progress={progress}
          onPlay={() => {
            setHasEnteredBattle(true);
            setActiveModal('none');
          }}
          onRestart={() => {
            setHasEnteredBattle(true);
            engineRef.current?.restartRun();
            setActiveModal('none');
          }}
          onOpenSkills={() => {
            setHasEnteredBattle(true);
            setActiveModal('skills');
          }}
          onOpenArmory={() => {
            setHasEnteredBattle(true);
            setActiveModal('armory');
          }}
          onToggleMute={handleToggleMute}
          onResetProgress={handleResetSave}
        />
      )}

      {/* Skill Tree & Stat Tree Modal */}
      {activeModal === 'skills' && (
        <SkillTreeModal
          progress={progress}
          onClose={() => setActiveModal('none')}
          onUpgradeActive={handleUpgradeActive}
          onUpgradeStat={handleUpgradeStat}
          onEquipCategorySkill={handleEquipCategorySkill}
        />
      )}

      {/* Sword & Armor Armory Modal */}
      {activeModal === 'armory' && (
        <SwordArmoryModal
          progress={progress}
          onClose={() => setActiveModal('none')}
          onBuySword={handleBuySword}
          onEquipSword={handleEquipSword}
          onBuyArmor={handleBuyArmor}
          onEquipArmor={handleEquipArmor}
          onExpeditionDiscover={handleExpeditionDiscover}
        />
      )}
    </div>
  );
}
