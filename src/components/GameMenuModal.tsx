import {
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ARMORS, getXpForNextLevel, SWORDS } from '../game/catalog';
import { PlayerProgress } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface GameMenuModalProps {
  isTitleScreen: boolean;
  wave: number;
  arcName: string;
  progress: PlayerProgress;
  onPlay: () => void;
  onRestart: () => void;
  onOpenSkills: () => void;
  onOpenArmory: () => void;
  onToggleMute: () => void;
  onResetProgress: () => void;
}

export function GameMenuModal({
  isTitleScreen,
  wave,
  arcName,
  progress,
  onPlay,
  onRestart,
  onOpenSkills,
  onOpenArmory,
  onToggleMute,
  onResetProgress,
}: GameMenuModalProps) {
  const sword = SWORDS[progress.equippedSword];
  const armor = ARMORS[progress.equippedArmor];
  const xpNext = getXpForNextLevel(progress.level);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4 bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-label="Game Menu"
    >
      <div className="w-full max-w-[clamp(290px,92vw,460px)] max-h-[94dvh] flex flex-col bg-[#101521] border-2 border-slate-600/80 rounded-2xl shadow-2xl overflow-hidden">
        {/* Top Banner */}
        <div className="px-4 sm:px-6 py-4 sm:py-6 [@media(max-height:500px)]:py-2.5 bg-gradient-to-b from-[#1e1218] to-[#101521] border-b-2 border-slate-800 text-center shrink-0">
          <div className="text-[11px] sm:text-xs font-semibold tracking-widest text-amber-400">
            Red-Haired Emperor Action RPG
          </div>
          <h1 className="font-display text-[clamp(20px,5vw,30px)] font-extrabold text-slate-100 mt-1 tracking-wide">
            The Red Hair Chronicles
          </h1>
          <div className="mt-2 sm:mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs text-slate-300">
            <span>
              <strong className="font-mono-tabular text-emerald-400">Lv. {progress.level}</strong>{' '}
              ({progress.xp}/{xpNext} XP)
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Wave <strong className="font-mono-tabular text-white">{wave}</strong> · {arcName}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono-tabular text-amber-400">{progress.hakiKnots}</strong> Knots
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400 truncate">
            {sword.name} · {armor.name}
          </div>
        </div>

        {/* Thick Tactile Menu Buttons */}
        <div className="p-3.5 sm:p-5 space-y-2.5 sm:space-y-3 overflow-y-auto">
          <button
            data-start="true"
            onClick={onPlay}
            className="w-full min-h-[48px] sm:min-h-[54px] flex items-center justify-center gap-2.5 px-5 py-2.5 sm:py-3 rounded-xl bg-gradient-to-b from-red-500 to-red-700 hover:from-red-400 hover:to-red-600 active:translate-y-0.5 border-2 border-red-300/70 shadow-[0_4px_0_#7f1d1d] text-white font-bold text-sm sm:text-base transition-all cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current shrink-0" />
            <span>{isTitleScreen ? 'Enter Battle' : 'Resume Battle'}</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <button
              onClick={onOpenSkills}
              className="min-h-[44px] sm:min-h-[50px] flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-gradient-to-b from-slate-700 to-slate-800 hover:from-slate-600 hover:to-slate-700 active:translate-y-0.5 border-2 border-slate-500/80 shadow-[0_3px_0_#1e293b] text-slate-100 font-bold text-xs sm:text-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-red-400 shrink-0" />
              <span>Skill Trees</span>
            </button>

            <button
              onClick={onOpenArmory}
              className="min-h-[44px] sm:min-h-[50px] flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-gradient-to-b from-slate-700 to-slate-800 hover:from-slate-600 hover:to-slate-700 active:translate-y-0.5 border-2 border-slate-500/80 shadow-[0_3px_0_#1e293b] text-slate-100 font-bold text-xs sm:text-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <Swords className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Gear Armory</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <button
              onClick={onRestart}
              className="min-h-[44px] sm:min-h-[46px] flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 active:translate-y-0.5 border-2 border-slate-600 text-slate-200 font-semibold text-xs sm:text-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>Restart Wave 1</span>
            </button>

            <button
              onClick={onToggleMute}
              className="min-h-[44px] sm:min-h-[46px] flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 active:translate-y-0.5 border-2 border-slate-600 text-slate-200 font-semibold text-xs sm:text-sm transition-all cursor-pointer whitespace-nowrap"
            >
              {progress.muted ? (
                <>
                  <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 shrink-0" />
                  <span>Sound: Off</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400 shrink-0" />
                  <span>Sound: On</span>
                </>
              )}
            </button>
          </div>

          {/* PWA Install Button */}
          <PWAInstallButton />

          {/* Controls Summary */}
          <div className="mt-1 p-3 sm:p-3.5 rounded-xl bg-[#0b0f18] border border-slate-800 text-[11px] sm:text-xs text-slate-300 space-y-1">
            <div className="font-semibold text-slate-100">Controls</div>
            <div>Mobile: Hold & drag Skills to aim · Drag to Cancel spot to abort</div>
            <div>Desktop: WASD move · Click/J slash · Hold 1-3 Haki / 4 or E Sword · Esc Cancel</div>
          </div>

          <button
            onClick={onResetProgress}
            className="w-full min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-red-300 hover:bg-red-950/30 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            <span>Reset Saved Progress</span>
          </button>
        </div>
      </div>
    </div>
  );
}
