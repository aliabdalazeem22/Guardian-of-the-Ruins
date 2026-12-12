import React, { useRef, useState } from 'react';

interface VirtualJoystickProps {
  onMove: (x: number, y: number) => void;
  compact?: boolean;
}

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  onMove,
  compact = false,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [normVec, setNormVec] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const updateFromClient = (clientX: number, clientY: number) => {
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = Math.max(24, rect.width * 0.36);

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    const rawMag = dist / maxRadius;
    const deadzone = 0.12;
    let outX = 0;
    let outY = 0;
    if (rawMag > deadzone && dist > 0.001) {
      const scaledMag = Math.min(1, (rawMag - deadzone) / (1 - deadzone));
      outX = (dx / dist) * scaledMag;
      outY = (dy / dist) * scaledMag;
    }

    setKnobOffset({ x: dx, y: dy });
    setNormVec({ x: outX, y: outY });
    onMove(outX, outY);
  };

  const resetStick = () => {
    activePointerId.current = null;
    setIsDragging(false);
    setKnobOffset({ x: 0, y: 0 });
    setNormVec({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (activePointerId.current !== null) return;
    activePointerId.current = e.pointerId;
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    resetStick();
  };

  const activeMag = Math.hypot(normVec.x, normVec.y);
  const tiltDeg = (Math.atan2(normVec.y, normVec.x) * 180) / Math.PI;

  return (
    <div
      className="flex flex-col items-center gap-1 select-none touch-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Generous invisible thumb capture pad around the joystick ring */}
      <div
        role="application"
        aria-label="عصا التحكم بالحركة"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="p-2 -m-2 touch-none cursor-grab active:cursor-grabbing"
      >
        <div
          ref={baseRef}
          className={`relative flex items-center justify-center rounded-full border-2 shadow-[0_8px_24px_rgba(0,0,0,0.48)] transition-colors ${
            compact ? 'h-[92px] w-[92px]' : 'h-[112px] w-[112px] sm:h-[120px] sm:w-[120px]'
          } ${
            isDragging
              ? 'border-amber-300/90 bg-gradient-to-b from-[#132234]/92 to-[#09121c]/95 shadow-[0_0_24px_rgba(251,191,36,0.28)]'
              : 'border-cyan-300/30 bg-gradient-to-b from-[#101e2e]/85 to-[#09121c]/90 hover:border-cyan-300/50'
          }`}
        >
          {/* Recessed inner track ring */}
          <div
            className={`pointer-events-none rounded-full border border-dashed ${
              compact ? 'h-[58px] w-[58px]' : 'h-[72px] w-[72px] sm:h-[78px] sm:w-[78px]'
            } ${isDragging ? 'border-amber-300/35' : 'border-white/15'}`}
          />

          {/* Directional glow arc indicator following thumb push angle */}
          {isDragging && activeMag > 0.12 && (
            <div
              style={{ transform: `rotate(${tiltDeg}deg)` }}
              className="pointer-events-none absolute inset-[3px] rounded-full border-2 border-transparent border-r-amber-300/90"
            />
          )}

          {/* Crisp directional tick marks */}
          <span
            className={`pointer-events-none absolute top-1.5 h-1.5 w-1.5 rotate-45 border-l-2 border-t-2 ${
              normVec.y < -0.35 ? 'border-amber-300' : 'border-slate-400/70'
            }`}
          />
          <span
            className={`pointer-events-none absolute bottom-1.5 h-1.5 w-1.5 rotate-45 border-b-2 border-r-2 ${
              normVec.y > 0.35 ? 'border-amber-300' : 'border-slate-400/70'
            }`}
          />
          <span
            className={`pointer-events-none absolute left-1.5 h-1.5 w-1.5 rotate-45 border-b-2 border-l-2 ${
              normVec.x < -0.35 ? 'border-amber-300' : 'border-slate-400/70'
            }`}
          />
          <span
            className={`pointer-events-none absolute right-1.5 h-1.5 w-1.5 rotate-45 border-r-2 border-t-2 ${
              normVec.x > 0.35 ? 'border-amber-300' : 'border-slate-400/70'
            }`}
          />

          {/* Tactile thumbstick cap */}
          <div
            style={{
              transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0) scale(${
                isDragging ? 1.07 : 1
              })`,
            }}
            className={`pointer-events-none absolute flex items-center justify-center rounded-full border-2 shadow-[0_4px_14px_rgba(0,0,0,0.65)] ${
              compact ? 'h-9 w-9' : 'h-11 w-11 sm:h-12 sm:w-12'
            } ${!isDragging ? 'transition-transform duration-150 ease-out' : ''} ${
              isDragging
                ? 'border-amber-100 bg-gradient-to-b from-amber-300 to-orange-500'
                : 'border-cyan-200/45 bg-gradient-to-b from-slate-600 to-slate-800'
            }`}
          >
            <div
              className={`rounded-full border ${
                compact ? 'h-4 w-4' : 'h-5 w-5'
              } ${
                isDragging
                  ? 'border-amber-100/80 bg-amber-100/45'
                  : 'border-cyan-300/35 bg-slate-900/55'
              }`}
            />
          </div>
        </div>
      </div>

      {!compact && (
        <span className="hidden sm:inline text-[10px] font-semibold text-slate-300/90 whitespace-nowrap">
          الحركة
        </span>
      )}
    </div>
  );
};
