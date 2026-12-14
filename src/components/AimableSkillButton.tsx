import React, { useRef, useState } from 'react';

interface AimableSkillButtonProps {
  disabled: boolean;
  isActiveBuff?: boolean;
  borderColor: string;
  label: string;
  sublabel: string;
  title: string;
  icon: React.ReactNode;
  sizeClass?: string;
  onBeginAim: () => void;
  onDragAim: (dx: number, dy: number) => void;
  onCommitAim: () => void;
  onCancelAim: () => void;
  onCancelZoneHover?: (hovering: boolean) => void;
}

function isInsideCancelZone(clientX: number, clientY: number): boolean {
  const zone = document.querySelector('[data-skill-cancel-zone="true"]');
  if (!zone) return false;
  const rect = zone.getBoundingClientRect();
  const pad = 4;
  return (
    clientX >= rect.left - pad &&
    clientX <= rect.right + pad &&
    clientY >= rect.top - pad &&
    clientY <= rect.bottom + pad
  );
}

export function AimableSkillButton({
  disabled,
  isActiveBuff = false,
  borderColor,
  label,
  sublabel,
  title,
  icon,
  sizeClass = 'w-[clamp(50px,13.5vw,84px)] h-[clamp(52px,13.8vw,84px)] [@media(max-height:500px)]:w-[52px] [@media(max-height:500px)]:h-[52px]',
  onBeginAim,
  onDragAim,
  onCommitAim,
  onCancelAim,
  onCancelZoneHover,
}: AimableSkillButtonProps) {
  const pointerIdRef = useRef<number | null>(null);
  const startRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [aimDot, setAimDot] = useState<{ x: number; y: number } | null>(null);
  const [hoveringCancel, setHoveringCancel] = useState(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (disabled) return;
    e.preventDefault();
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    startRef.current = { x: e.clientX, y: e.clientY };
    setAimDot({ x: 0, y: 0 });
    setHoveringCancel(false);
    onCancelZoneHover?.(false);
    onBeginAim();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - startRef.current.x;
    const dy = e.clientY - startRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(26, dist);
    const scale = dist > 0.001 ? clampedDist / dist : 0;
    setAimDot({ x: dx * scale, y: dy * scale });

    const insideCancel = isInsideCancelZone(e.clientX, e.clientY);
    setHoveringCancel(insideCancel);
    onCancelZoneHover?.(insideCancel);
    if (!insideCancel) {
      onDragAim(dx, dy);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    setAimDot(null);
    const insideCancel =
      e.type === 'pointercancel' || isInsideCancelZone(e.clientX, e.clientY);
    setHoveringCancel(false);
    onCancelZoneHover?.(false);

    if (insideCancel) {
      onCancelAim();
    } else {
      onCommitAim();
    }
  };

  return (
    <button
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      disabled={disabled}
      title={title}
      className={`relative touch-none select-none flex flex-col items-center justify-center rounded-xl sm:rounded-2xl border-2 transition-all shrink-0 px-1 ${sizeClass} ${
        isActiveBuff
          ? 'bg-gradient-to-b from-amber-800 to-amber-950 border-amber-300 shadow-[0_4px_0_#78350f] text-amber-100 cursor-pointer'
          : disabled
          ? 'bg-slate-900/95 border-slate-700 text-slate-500 shadow-[0_3px_0_#0f172a] cursor-not-allowed'
          : 'bg-gradient-to-b from-[#1e2638] to-[#111623] hover:from-[#263149] hover:to-[#161d2e] border-slate-400/70 shadow-[0_4px_0_#0b0f19] text-slate-100 cursor-pointer'
      }`}
      style={!disabled && !isActiveBuff ? { borderColor } : undefined}
    >
      {icon}
      <span className="text-[clamp(8px,1.9vw,11px)] leading-tight font-bold mt-0.5 sm:mt-1 truncate w-full text-center">
        {label}
      </span>
      <span className="font-mono-tabular text-[clamp(8px,1.8vw,11px)] leading-tight font-bold text-slate-300">
        {sublabel}
      </span>

      {/* Drag-to-aim tactile reticle dot when holding */}
      {aimDot && (
        <span
          className={`pointer-events-none absolute w-4 h-4 rounded-full border-2 shadow-lg ${
            hoveringCancel
              ? 'bg-red-500 border-white scale-125'
              : 'bg-amber-300 border-red-600'
          }`}
          style={{ transform: `translate(${aimDot.x}px, ${aimDot.y}px)` }}
        />
      )}
    </button>
  );
}
