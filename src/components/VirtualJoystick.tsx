import React, { useRef, useState } from 'react';

interface VirtualJoystickProps {
  onChange: (x: number, y: number) => void;
}

export function VirtualJoystick({ onChange }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const getMaxOffset = (el: HTMLDivElement): number => {
    const size = el.clientWidth || 120;
    return Math.max(28, size * 0.33);
  };

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxOffset = getMaxOffset(el);

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > maxOffset) {
      const scale = maxOffset / dist;
      dx *= scale;
      dy *= scale;
    }

    setKnobOffset({ x: dx, y: dy });
    onChange(dx / maxOffset, dy / maxOffset);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (pointerIdRef.current !== null) return;
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setActive(true);
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const resetStick = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    setActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onChange(0, 0);
  };

  return (
    <div
      ref={baseRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={resetStick}
      onPointerCancel={resetStick}
      className={`relative touch-none select-none rounded-full border-[3px] flex items-center justify-center transition-colors shadow-2xl w-[clamp(96px,24vw,152px)] h-[clamp(96px,24vw,152px)] [@media(max-height:500px)]:w-[100px] [@media(max-height:500px)]:h-[100px] ${
        active
          ? 'bg-[#131928]/92 border-red-500/95'
          : 'bg-[#0c1018]/85 border-slate-500/80'
      }`}
      aria-label="Movement Joystick"
      role="application"
    >
      {/* Inner rings and directional ticks */}
      <div className="pointer-events-none absolute inset-[11%] rounded-full border border-white/15" />
      <div className="pointer-events-none absolute w-full h-px bg-white/12" />
      <div className="pointer-events-none absolute h-full w-px bg-white/12" />

      {/* Proportional Thick Thumb Puck */}
      <div
        className={`pointer-events-none w-[44%] h-[44%] rounded-full border-[3px] shadow-xl flex items-center justify-center transition-colors ${
          active
            ? 'bg-gradient-to-b from-red-500 to-red-700 border-amber-300 shadow-red-900/70'
            : 'bg-gradient-to-b from-slate-500 to-slate-800 border-slate-300/90 shadow-black/70'
        }`}
        style={{
          transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
        }}
      >
        <div className="w-[38%] h-[38%] rounded-full bg-white/25 border border-white/50" />
      </div>
    </div>
  );
}
