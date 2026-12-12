import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronDown,
  ChevronUp,
  CloudLightning,
  CloudRain,
  Crown,
  Eye,
  Flame,
  Gem,
  Heart,
  Music,
  Package,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Shield,
  Skull,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Sword,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { BOSS_CAMPAIGN } from '../game/bosses';
import {
  CameraPerspective,
  GrassLengthLevel,
  GrassQualityLevel,
  HeroId,
  HudSnapshot,
  LightingPreset,
  PixelResolutionScale,
  RenderStyleMode,
  ResolutionQuality,
  ShaderPackId,
  ShadowQuality,
} from '../game/types';
import { VirtualJoystick } from './VirtualJoystick';

interface HeroMeta {
  id: HeroId;
  nameAr: string;
  roleAr: string;
  attackLabelAr: string;
  specialLabelAr: string;
  imageSrc: string;
  accentClass: string;
  attackBtnClass: string;
}

const HERO_LIST: HeroMeta[] = [
  {
    id: 'archer',
    nameAr: 'الرامي الناري',
    roleAr: 'سهام سريعة + وابل ناري',
    attackLabelAr: 'سهم',
    specialLabelAr: 'وابل',
    imageSrc: '/assets/aistudio/file_0000000053e081f4bf4fa0c88746a2fd_9d06f100.png',
    accentClass: 'border-rose-400/70 bg-rose-950/35',
    attackBtnClass:
      'border-orange-300/80 bg-gradient-to-b from-orange-500/90 to-rose-700/95 text-white shadow-[0_6px_22px_rgba(249,115,22,0.42)]',
  },
  {
    id: 'mage',
    nameAr: 'ساحرة البلورات',
    roleAr: 'سحر موجه + عاصفة متجمدة',
    attackLabelAr: 'سحر',
    specialLabelAr: 'عاصفة',
    imageSrc: '/assets/aistudio/file_000000000c308246bd47638a84cd0985_f93499ff.png',
    accentClass: 'border-cyan-400/70 bg-cyan-950/35',
    attackBtnClass:
      'border-cyan-300/80 bg-gradient-to-b from-cyan-500/90 to-indigo-700/95 text-white shadow-[0_6px_22px_rgba(34,211,238,0.42)]',
  },
  {
    id: 'knight',
    nameAr: 'الفارس المحارب',
    roleAr: 'ضربة سيف + إعصار قاطع',
    attackLabelAr: 'سيف',
    specialLabelAr: 'إعصار',
    imageSrc: '/assets/aistudio/file_00000000bfe8821085db9b04a3436887_0e83fa86.png',
    accentClass: 'border-amber-400/70 bg-amber-950/35',
    attackBtnClass:
      'border-amber-200/85 bg-gradient-to-b from-amber-400/95 to-orange-600/95 text-slate-950 shadow-[0_6px_22px_rgba(251,191,36,0.42)]',
  },
  {
    id: 'robot',
    nameAr: 'الروبوت المستكشف',
    roleAr: 'صعق كهربائي متسلسل + EMP',
    attackLabelAr: 'صعق',
    specialLabelAr: 'EMP',
    imageSrc: '/assets/aistudio/1000019137_2695628f.jpeg',
    accentClass: 'border-teal-400/70 bg-teal-950/35',
    attackBtnClass:
      'border-teal-200/80 bg-gradient-to-b from-teal-400/90 to-sky-700/95 text-white shadow-[0_6px_22px_rgba(45,212,191,0.42)]',
  },
];

interface MultiTouchButtonProps {
  onTrigger: () => void;
  disabled?: boolean;
  repeatMs?: number;
  className: string;
  ariaLabel: string;
  children: React.ReactNode;
}

const MultiTouchButton: React.FC<MultiTouchButtonProps> = ({
  onTrigger,
  disabled,
  repeatMs,
  className,
  ariaLabel,
  children,
}) => {
  const [pressed, setPressed] = useState(false);
  const activePointerId = useRef<number | null>(null);
  const repeatTimerRef = useRef<number | null>(null);
  const triggerRef = useRef(onTrigger);
  triggerRef.current = onTrigger;

  const stopRepeat = () => {
    if (repeatTimerRef.current !== null) {
      window.clearInterval(repeatTimerRef.current);
      repeatTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopRepeat();
  }, []);

  useEffect(() => {
    if (disabled) {
      stopRepeat();
      setPressed(false);
      activePointerId.current = null;
    }
  }, [disabled]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    if (activePointerId.current !== null) return;

    activePointerId.current = e.pointerId;
    setPressed(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    triggerRef.current();

    if (repeatMs && repeatMs > 0) {
      stopRepeat();
      repeatTimerRef.current = window.setInterval(() => {
        triggerRef.current();
      }, repeatMs);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (activePointerId.current !== null && activePointerId.current !== e.pointerId) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    activePointerId.current = null;
    setPressed(false);
    stopRepeat();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onContextMenu={(e) => e.preventDefault()}
      className={`${className} touch-none select-none ${
        pressed ? 'scale-92 brightness-115' : ''
      }`}
    >
      {children}
    </button>
  );
};

interface GameHudProps {
  hud: HudSnapshot;
  onStart: () => void;
  onStartStage: (stage: number, directToBoss: boolean) => void;
  onContinueNextStage: () => void;
  onRestart: () => void;
  onSelectHero: (id: HeroId) => void;
  onSetRenderMode: (mode: RenderStyleMode) => void;
  onSetPixelScale: (scale: PixelResolutionScale) => void;
  onSetResolutionQuality: (quality: ResolutionQuality) => void;
  onSetGrassQuality: (quality: GrassQualityLevel) => void;
  onSetGrassLength: (length: GrassLengthLevel) => void;
  onSetShaderPack: (pack: ShaderPackId) => void;
  onSetOutlineStrength: (val: number) => void;
  onSetColorQuantize: (val: boolean) => void;
  onSetShadowQuality: (q: ShadowQuality) => void;
  onSetLightingPreset: (preset: LightingPreset) => void;
  onSetBrightness: (val: number) => void;
  onSetFogEnabled: (val: boolean) => void;
  onSetWaterWaves: (val: boolean) => void;
  onRotateCamera: (dir: -1 | 1) => void;
  onZoomCamera: (delta: number) => void;
  onSetCameraMode: (mode: CameraPerspective) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onCycleWeather: () => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onSetSfxVolume: (val: number) => void;
  onSetMusicVolume: (val: number) => void;
  onJump: () => void;
  onDash: () => void;
  onAttack: () => void;
  onShockwave: () => void;
  onVirtualMove: (x: number, y: number) => void;
}

function formatTime(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const tenths = Math.floor((totalSec * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  onStart,
  onStartStage,
  onContinueNextStage,
  onRestart,
  onSelectHero,
  onSetRenderMode,
  onSetPixelScale,
  onSetResolutionQuality,
  onSetGrassQuality,
  onSetGrassLength,
  onSetShaderPack,
  onSetOutlineStrength,
  onSetColorQuantize,
  onSetShadowQuality,
  onSetLightingPreset,
  onSetBrightness,
  onSetFogEnabled,
  onSetWaterWaves,
  onRotateCamera,
  onZoomCamera,
  onSetCameraMode,
  onLookDelta,
  onCycleWeather,
  onToggleSound,
  onToggleMusic,
  onSetSfxVolume,
  onSetMusicVolume,
  onJump,
  onDash,
  onAttack,
  onShockwave,
  onVirtualMove,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const lookPointerIdRef = useRef<number | null>(null);
  const lookLastRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookMovedRef = useRef(0);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1024,
    h: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));

  useEffect(() => {
    const syncViewport = () => {
      setViewport({
        w: window.visualViewport?.width ?? window.innerWidth,
        h: window.visualViewport?.height ?? window.innerHeight,
      });
    };
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    window.visualViewport?.addEventListener('resize', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      window.visualViewport?.removeEventListener('resize', syncViewport);
    };
  }, []);

  const isLandscapeCompact = viewport.h <= 520 && viewport.w > viewport.h;
  const isPortraitMobile = viewport.w < 640 && viewport.h >= viewport.w;
  const isMobileViewport = viewport.w < 900 || viewport.h <= 520;

  // Keep gameplay unobstructed on mobile phones by auto-collapsing the extra bottom dock
  useEffect(() => {
    if (hud.phase === 'playing' && isMobileViewport) {
      setDockCollapsed(true);
    } else if (hud.phase === 'title' && !isLandscapeCompact) {
      setDockCollapsed(false);
    }
  }, [hud.phase, isMobileViewport, isLandscapeCompact]);

  const activeHeroMeta = HERO_LIST.find((h) => h.id === hud.heroId) ?? HERO_LIST[0];
  const activeBossSpec = hud.boss
    ? BOSS_CAMPAIGN.find((b) => b.id === hud.boss?.id) ?? BOSS_CAMPAIGN[0]
    : null;
  const pixelScales: PixelResolutionScale[] = [2, 3, 4, 5];

  const renderAttackIcon = () => {
    const sizeCls = isLandscapeCompact ? 'h-5 w-5' : 'h-6 w-6 sm:h-7 sm:w-7';
    switch (hud.heroId) {
      case 'archer':
        return <Flame className={sizeCls} />;
      case 'mage':
        return <Sparkles className={sizeCls} />;
      case 'knight':
        return <Sword className={sizeCls} />;
      case 'robot':
        return <Zap className={sizeCls} />;
    }
  };

  const edgeAlertClass =
    hud.phase === 'playing' && hud.hp <= 1
      ? 'shadow-[inset_0_0_28px_rgba(244,63,94,0.34)]'
      : hud.phase === 'playing' && hud.boss?.enraged
      ? 'shadow-[inset_0_0_26px_rgba(251,146,60,0.30)]'
      : '';

  const isFirstPersonPlaying =
    hud.phase === 'playing' && hud.cameraMode === 'first_person';
  const is3dLookPlaying =
    hud.phase === 'playing' &&
    (hud.cameraMode === 'first_person' || hud.cameraMode === 'third_person');

  const handleLookPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!is3dLookPlaying || settingsOpen) return;
    if (lookPointerIdRef.current !== null) return;
    lookPointerIdRef.current = e.pointerId;
    lookLastRef.current = { x: e.clientX, y: e.clientY };
    lookMovedRef.current = 0;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleLookPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - lookLastRef.current.x;
    const dy = e.clientY - lookLastRef.current.y;
    lookLastRef.current = { x: e.clientX, y: e.clientY };
    lookMovedRef.current += Math.hypot(dx, dy);
    if (Math.abs(dx) > 0 || Math.abs(dy) > 0) {
      onLookDelta(dx, dy);
    }
  };

  const handleLookPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== e.pointerId) return;
    lookPointerIdRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    if (lookMovedRef.current < 7 && isFirstPersonPlaying && !settingsOpen) {
      onAttack();
    }
  };

  const nextCameraMode: CameraPerspective =
    hud.cameraMode === 'isometric'
      ? 'third_person'
      : hud.cameraMode === 'third_person'
      ? 'first_person'
      : 'isometric';
  const cameraBadgeLabel =
    hud.cameraMode === 'first_person'
      ? '3D شخص أول'
      : hud.cameraMode === 'third_person'
      ? '3D شخص ثالث'
      : 'علوي';

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-10 flex flex-col justify-between safe-hud-insets sm:p-4 ${edgeAlertClass}`}
    >
      {/* 3D First/Third-Person Multi-Touch & Mouse Drag-Look Pad (Sits behind all HUD buttons) */}
      {is3dLookPlaying && !settingsOpen && (
        <div
          aria-label="منطقة تحريك الكاميرا في المنظور ثلاثي الأبعاد"
          onPointerDown={handleLookPointerDown}
          onPointerMove={handleLookPointerMove}
          onPointerUp={handleLookPointerUp}
          onPointerCancel={handleLookPointerUp}
          onContextMenu={(e) => e.preventDefault()}
          className="pointer-events-auto absolute inset-0 z-0 touch-none"
        />
      )}

      {/* 3D First-Person Crosshair */}
      {isFirstPersonPlaying && !settingsOpen && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center"
        >
          <div className="relative h-6 w-6">
            <span className="absolute left-1/2 top-0 h-2 w-0.5 -translate-x-1/2 bg-white/85 shadow" />
            <span className="absolute left-1/2 bottom-0 h-2 w-0.5 -translate-x-1/2 bg-white/85 shadow" />
            <span className="absolute top-1/2 left-0 h-0.5 w-2 -translate-y-1/2 bg-white/85 shadow" />
            <span className="absolute top-1/2 right-0 h-0.5 w-2 -translate-y-1/2 bg-white/85 shadow" />
            <span className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300" />
          </div>
        </div>
      )}

      {/* Top Bar + Boss Health Bar + Radar */}
      <div className={`relative z-10 flex flex-col ${isLandscapeCompact ? 'gap-1' : 'gap-2'}`}>
        <header
          className={`pointer-events-auto flex flex-wrap items-center justify-between gap-1.5 sm:gap-3 rounded-xl border border-white/15 bg-gradient-to-l from-[#101c29]/95 via-[#0d1721]/95 to-[#161e2e]/95 shadow-xl ${
            isLandscapeCompact ? 'px-2.5 py-1' : 'px-2.5 py-1.5 sm:px-4 sm:py-2.5'
          }`}
        >
          <div className="flex items-center gap-1.5 sm:gap-3">
            <h1
              className={`font-extrabold tracking-tight text-amber-300 whitespace-nowrap shrink-0 ${
                isLandscapeCompact ? 'text-xs' : 'text-xs sm:text-lg'
              }`}
            >
              حارس الأطلال
            </h1>
            <div className="flex items-center gap-1 rounded-md border border-amber-400/30 bg-amber-400/15 px-1.5 py-0.5">
              <span className="text-[10px] sm:text-xs font-bold text-amber-200 whitespace-nowrap">
                الفصل {hud.stageIndex}/4
              </span>
              <span className="hidden sm:flex items-center gap-0.5" aria-hidden="true">
                {[1, 2, 3, 4].map((step) => (
                  <span
                    key={step}
                    className={`h-1.5 w-2.5 rounded-sm ${
                      step < hud.stageIndex
                        ? 'bg-emerald-400'
                        : step === hud.stageIndex
                        ? 'bg-amber-300'
                        : 'bg-slate-600/70'
                    }`}
                  />
                ))}
              </span>
            </div>
            <div
              className="flex items-center gap-0.5 sm:gap-1"
              aria-label={`الطاقة ${hud.hp} من ${hud.maxHp}`}
            >
              {Array.from({ length: hud.maxHp }).map((_, i) => (
                <Heart
                  key={i}
                  className={`shrink-0 ${
                    isLandscapeCompact ? 'h-3 w-3' : 'h-3.5 w-3.5 sm:h-4 sm:w-4'
                  } ${
                    i < hud.hp
                      ? 'fill-rose-500 text-rose-400'
                      : 'fill-slate-800 text-slate-600'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 text-[11px] sm:text-sm">
            <span className="hidden sm:inline text-xs font-semibold text-emerald-200 whitespace-nowrap">
              {hud.realmNameAr}
            </span>

            {hud.realm === 'archipelago' && (
              <>
                <div className="flex items-center gap-1 text-cyan-300 font-semibold whitespace-nowrap">
                  <Gem className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                  <span className="hidden sm:inline">الجواهر:</span>
                  <span className="font-mono-tabular font-bold text-white">
                    {hud.collectedCores}/{hud.totalCores}
                  </span>
                </div>
                <div
                  className="flex items-center gap-1 text-amber-300 font-semibold whitespace-nowrap"
                  title="صناديق الأسلحة"
                >
                  <Package className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                  <span className="font-mono-tabular font-bold text-white">
                    {hud.openedChests}/{hud.totalChests}
                  </span>
                </div>
              </>
            )}

            <div className="flex items-center gap-1 text-emerald-300 whitespace-nowrap">
              <span className="hidden sm:inline">النقاط:</span>
              <span className="font-mono-tabular font-bold text-white">
                {hud.score}
              </span>
            </div>

            {hud.comboCount >= 2 && (
              <span className="rounded-md border border-amber-400/50 bg-amber-400/20 px-1.5 py-0.5 font-mono-tabular text-[10px] sm:text-xs font-extrabold text-amber-300 whitespace-nowrap">
                ×{hud.comboCount}
              </span>
            )}

            <div className="hidden md:flex items-center gap-1.5 text-slate-300 whitespace-nowrap">
              <span>الوقت:</span>
              <span className="font-mono-tabular font-bold text-amber-200">
                {formatTime(hud.elapsedSeconds)}
              </span>
            </div>

            {/* Quick mobile top utility icons so controls work smoothly even with dock collapsed */}
            <div className="flex items-center gap-1 border-r border-white/10 pr-1.5">
              {hud.phase === 'playing' && (
                <>
                  <button
                    type="button"
                    onClick={() => onSetCameraMode(nextCameraMode)}
                    aria-label="تبديل منظور الكاميرا"
                    title="التبديل بين المنظور العلوي والشخص الثالث والشخص الأول"
                    className={`flex h-7 items-center gap-1 rounded-lg px-2 text-[10px] sm:text-xs font-bold active:scale-95 whitespace-nowrap ${
                      hud.cameraMode === 'first_person'
                        ? 'bg-amber-400 text-slate-950'
                        : hud.cameraMode === 'third_person'
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-slate-900/90 text-amber-300 hover:bg-slate-800'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{cameraBadgeLabel}</span>
                  </button>
                  {hud.realm === 'archipelago' && (
                    <button
                      type="button"
                      onClick={onCycleWeather}
                      aria-label="تغيير الطقس"
                      title={`الطقس الحالي: ${hud.weatherNameAr}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900/90 text-cyan-300 active:scale-90 hover:text-white"
                    >
                      {hud.weather === 'thunderstorm' ? (
                        <CloudLightning className="h-3.5 w-3.5 text-amber-300" />
                      ) : hud.weather === 'rain' ? (
                        <CloudRain className="h-3.5 w-3.5 text-cyan-300" />
                      ) : (
                        <Sun className="h-3.5 w-3.5 text-amber-200" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRotateCamera(-1)}
                    aria-label="تدوير الكاميرا لليسار"
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900/90 text-slate-300 active:scale-90 hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRotateCamera(1)}
                    aria-label="تدوير الكاميرا لليمين"
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900/90 text-slate-300 active:scale-90 hover:text-white"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onToggleSound}
                aria-label={hud.soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900/90 text-slate-300 active:scale-90 hover:text-white"
              >
                {hud.soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5 text-emerald-300" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-slate-500" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen((v) => !v)}
                aria-label="إعدادات الرسوميات والصوت"
                className={`flex h-7 w-7 items-center justify-center rounded-lg active:scale-90 ${
                  settingsOpen
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-900/90 text-cyan-300 hover:bg-slate-800'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </header>

        {/* Cinematic Boss Bar + Compact Radar Row */}
        {hud.phase === 'playing' && (
          <div className="flex items-start justify-between gap-2">
            {/* Boss Health Bar in Boss Realms */}
            {hud.boss && activeBossSpec ? (
              <div
                className={`pointer-events-auto flex-1 max-w-xl rounded-xl border border-rose-400/35 bg-gradient-to-r from-[#1a0d1c]/95 via-[#131122]/95 to-[#1f1024]/95 shadow-2xl ${
                  isLandscapeCompact ? 'px-2.5 py-1.5 max-w-md' : 'px-3 py-2 sm:px-4 sm:py-2.5'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={activeBossSpec.imageSrc}
                      alt={hud.boss.nameAr}
                      referrerPolicy="no-referrer"
                      className={`shrink-0 rounded-lg border border-white/20 object-cover object-left ${
                        isLandscapeCompact ? 'h-7 w-7' : 'h-8 w-8 sm:h-11 sm:w-11'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Skull className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                        <span className="truncate text-xs sm:text-sm font-extrabold text-white">
                          {hud.boss.nameAr}
                        </span>
                        {hud.boss.enraged && (
                          <span className="rounded bg-rose-500/80 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                            غضب!
                          </span>
                        )}
                      </div>
                      {!isLandscapeCompact && (
                        <p className="truncate text-[10px] sm:text-xs text-slate-300">
                          {hud.boss.titleAr} · {hud.boss.realmNameAr}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs sm:text-sm font-bold text-rose-200 shrink-0">
                    {hud.boss.hp}/{hud.boss.maxHp}
                  </span>
                </div>

                {/* HP Bar */}
                <div
                  className={`w-full overflow-hidden rounded-full bg-slate-900/90 border border-white/10 ${
                    isLandscapeCompact ? 'mt-1 h-2' : 'mt-1.5 h-2.5'
                  }`}
                >
                  <div
                    className={`h-full transition-all duration-150 ${
                      hud.boss.enraged
                        ? 'bg-gradient-to-l from-rose-500 via-fuchsia-500 to-amber-400'
                        : 'bg-gradient-to-l from-rose-600 via-orange-500 to-amber-400'
                    }`}
                    style={{
                      width: `${Math.max(0, Math.round((hud.boss.hp / hud.boss.maxHp) * 100))}%`,
                    }}
                  />
                </div>

                {hud.boss.currentMoveAr && (
                  <p className="mt-1 text-[10px] sm:text-xs font-extrabold text-amber-300">
                    هجوم قادم: {hud.boss.currentMoveAr}
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-1 [@media(max-height:460px)]:hidden">
                <div className="pointer-events-auto inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-white/10 bg-[#0d1721]/85 px-2.5 py-1 text-[10px] sm:text-xs text-slate-200 shadow">
                  <span className="font-bold text-emerald-300">{hud.realmNameAr}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-cyan-200">{hud.biomeClimateAr}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-sky-200">{hud.weatherNameAr}</span>
                  <span className="text-slate-500">·</span>
                  <span className="font-bold text-amber-300">
                    {hud.weaponNameAr} (م{hud.weaponTier})
                  </span>
                </div>
              </div>
            )}

            {/* Compact Top Radar */}
            <div className="pointer-events-auto flex flex-col items-center gap-1 rounded-xl border border-white/15 bg-[#0d1721]/90 p-1.5 sm:p-2 shadow-lg shrink-0">
              <svg
                viewBox="-1.08 -1.08 2.16 2.16"
                className={`rounded-full bg-[#1a3d2b] ${
                  isLandscapeCompact ? 'h-11 w-11' : 'h-14 w-14 sm:h-20 sm:w-20'
                }`}
                aria-label="خريطة المنطقة المصغرة"
              >
                <circle
                  cx="0"
                  cy="0"
                  r="1.0"
                  fill="none"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="0.03"
                />
                <circle
                  cx="0"
                  cy="0"
                  r="0.5"
                  fill="none"
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="0.02"
                />
                {hud.radarDots.map((dot, idx) => {
                  if (dot.kind === 'shrine') {
                    return (
                      <rect
                        key={idx}
                        x={dot.x - 0.06}
                        y={dot.z - 0.06}
                        width="0.12"
                        height="0.12"
                        fill="#fbbf24"
                      />
                    );
                  }
                  if (dot.kind === 'chest') {
                    return (
                      <rect
                        key={idx}
                        x={dot.x - 0.045}
                        y={dot.z - 0.045}
                        width="0.09"
                        height="0.09"
                        fill="#fde047"
                        stroke="#78350f"
                        strokeWidth="0.02"
                      />
                    );
                  }
                  if (dot.kind === 'boss') {
                    return (
                      <circle
                        key={idx}
                        cx={dot.x}
                        cy={dot.z}
                        r="0.13"
                        fill="#f43f5e"
                        stroke="#ffe4e6"
                        strokeWidth="0.03"
                      />
                    );
                  }
                  if (dot.kind === 'core') {
                    return (
                      <circle
                        key={idx}
                        cx={dot.x}
                        cy={dot.z}
                        r="0.065"
                        fill="#38e8ff"
                      />
                    );
                  }
                  if (dot.kind === 'monster') {
                    return (
                      <circle
                        key={idx}
                        cx={dot.x}
                        cy={dot.z}
                        r="0.045"
                        fill="#fb7185"
                      />
                    );
                  }
                  return (
                    <circle
                      key={idx}
                      cx={dot.x}
                      cy={dot.z}
                      r="0.035"
                      fill="#86efac"
                    />
                  );
                })}
                <circle
                  cx={hud.playerNormX}
                  cy={hud.playerNormZ}
                  r="0.08"
                  fill="#ffffff"
                  stroke="#f59e0b"
                  strokeWidth="0.04"
                />
              </svg>
              <div className="flex items-center gap-1.5 text-[9px] sm:text-[10px] text-slate-300 [@media(max-height:480px)]:hidden">
                {hud.realm === 'archipelago' ? (
                  <>
                    <span className="text-cyan-300">● جواهر</span>
                    <span className="text-yellow-300">■ صناديق</span>
                    <span className="text-rose-400">● وحوش</span>
                  </>
                ) : (
                  <span className="text-rose-400">● الزعيم</span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Center Viewport Area: Story Banner / Title Campaign / Stage Clear / Victory / Game Over / Settings */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center overflow-hidden">
        {settingsOpen && (
          <div className="pointer-events-auto z-20 max-h-[72dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/20 bg-[#0d1721]/96 p-4 sm:p-5 text-right shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2 text-amber-300 font-extrabold text-sm sm:text-base">
                <SlidersHorizontal className="h-4 w-4" />
                <span>تعديلات الرسوميات والصوت</span>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="إغلاق الإعدادات"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3.5 space-y-3.5 text-xs sm:text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-200">منظور اللعب</span>
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1">
                  <button
                    type="button"
                    onClick={() => onSetCameraMode('isometric')}
                    className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                      hud.graphics.cameraMode === 'isometric'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    منظور علوي
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetCameraMode('third_person')}
                    className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                      hud.graphics.cameraMode === 'third_person'
                        ? 'bg-emerald-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    شخص ثالث 3D
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetCameraMode('first_person')}
                    className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                      hud.graphics.cameraMode === 'first_person'
                        ? 'bg-cyan-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    شخص أول + اليدين
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-200">أسلوب الرسوميات</span>
                <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
                  <button
                    type="button"
                    onClick={() => onSetRenderMode('pixel')}
                    className={`rounded-md px-3 py-1 text-xs font-bold ${
                      hud.graphics.renderMode === 'pixel'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Pixel Art
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetRenderMode('smooth')}
                    className={`rounded-md px-3 py-1 text-xs font-bold ${
                      hud.graphics.renderMode === 'smooth'
                        ? 'bg-cyan-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    3D ناعم
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block font-semibold text-slate-200">
                  نوع الشادر (Shaders)
                </span>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-900 p-1.5">
                  {[
                    {
                      id: 'bsl' as ShaderPackId,
                      title: '1- BSL',
                      sub: 'إضاءة دافئة ووهج',
                    },
                    {
                      id: 'compatibility' as ShaderPackId,
                      title: '2- COMPATIBILITY',
                      sub: 'متوازن وواضح',
                    },
                    {
                      id: 'makeup' as ShaderPackId,
                      title: '3- MAKEUP',
                      sub: 'ألوان ساطعة',
                    },
                  ].map((sh) => {
                    const active = hud.graphics.shaderPack === sh.id;
                    return (
                      <button
                        key={sh.id}
                        type="button"
                        onClick={() => onSetShaderPack(sh.id)}
                        className={`flex flex-col items-center justify-center rounded-lg px-2 py-1.5 text-center transition-colors ${
                          active
                            ? 'bg-gradient-to-b from-amber-400 to-orange-400 text-slate-950 shadow'
                            : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                        }`}
                      >
                        <span className="text-[11px] font-extrabold tracking-tight leading-tight">
                          {sh.title}
                        </span>
                        <span
                          className={`mt-0.5 text-[9px] leading-tight ${
                            active ? 'text-slate-900 font-bold' : 'text-slate-400'
                          }`}
                        >
                          {sh.sub}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-200">دقة العرض (480p - 4K)</span>
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1">
                  {(
                    [
                      { id: '480p', label: '480p' },
                      { id: '720p', label: '720p' },
                      { id: '1080p', label: '1080p' },
                      { id: '1440p', label: '1440p' },
                      { id: '4k', label: '4K' },
                    ] as Array<{ id: ResolutionQuality; label: string }>
                  ).map((res) => (
                    <button
                      key={res.id}
                      type="button"
                      onClick={() => onSetResolutionQuality(res.id)}
                      className={`font-mono-tabular rounded-md px-2 py-1 text-xs font-bold ${
                        hud.graphics.resolutionQuality === res.id
                          ? 'bg-cyan-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {res.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-200">كثافة وجودة العشب</span>
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1">
                  {(
                    [
                      { id: 'low', label: 'منخفض' },
                      { id: 'medium', label: 'متوسط' },
                      { id: 'high', label: 'عالي' },
                      { id: 'ultra', label: 'فائق' },
                    ] as Array<{ id: GrassQualityLevel; label: string }>
                  ).map((gq) => (
                    <button
                      key={gq.id}
                      type="button"
                      onClick={() => onSetGrassQuality(gq.id)}
                      className={`rounded-md px-2 py-1 text-xs font-bold ${
                        hud.graphics.grassQuality === gq.id
                          ? 'bg-emerald-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {gq.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-200">طول العشب</span>
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1">
                  {(
                    [
                      { id: 'short', label: 'قصير' },
                      { id: 'medium', label: 'متوسط' },
                      { id: 'tall', label: 'طويل' },
                      { id: 'wild', label: 'بري كثيف' },
                    ] as Array<{ id: GrassLengthLevel; label: string }>
                  ).map((gl) => (
                    <button
                      key={gl.id}
                      type="button"
                      onClick={() => onSetGrassLength(gl.id)}
                      className={`rounded-md px-2 py-1 text-xs font-bold ${
                        hud.graphics.grassLength === gl.id
                          ? 'bg-lime-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {gl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-200">دقة العرض (480p - 4K)</span>
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1">
                  {(
                    [
                      { id: '480p', label: '480p' },
                      { id: '720p', label: '720p' },
                      { id: '1080p', label: '1080p' },
                      { id: '1440p', label: '1440p' },
                      { id: '4k', label: '4K' },
                    ] as Array<{ id: ResolutionQuality; label: string }>
                  ).map((res) => (
                    <button
                      key={res.id}
                      type="button"
                      onClick={() => onSetResolutionQuality(res.id)}
                      className={`font-mono-tabular rounded-md px-2 py-1 text-xs font-bold ${
                        hud.graphics.resolutionQuality === res.id
                          ? 'bg-cyan-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {res.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-200">كثافة وجودة العشب</span>
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1">
                  {(
                    [
                      { id: 'low', label: 'منخفض' },
                      { id: 'medium', label: 'متوسط' },
                      { id: 'high', label: 'عالي' },
                      { id: 'ultra', label: 'فائق' },
                    ] as Array<{ id: GrassQualityLevel; label: string }>
                  ).map((gq) => (
                    <button
                      key={gq.id}
                      type="button"
                      onClick={() => onSetGrassQuality(gq.id)}
                      className={`rounded-md px-2 py-1 text-xs font-bold ${
                        hud.graphics.grassQuality === gq.id
                          ? 'bg-emerald-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {gq.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-200">طول العشب</span>
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1">
                  {(
                    [
                      { id: 'short', label: 'قصير' },
                      { id: 'medium', label: 'متوسط' },
                      { id: 'tall', label: 'طويل' },
                      { id: 'wild', label: 'بري كثيف' },
                    ] as Array<{ id: GrassLengthLevel; label: string }>
                  ).map((gl) => (
                    <button
                      key={gl.id}
                      type="button"
                      onClick={() => onSetGrassLength(gl.id)}
                      className={`rounded-md px-2 py-1 text-xs font-bold ${
                        hud.graphics.grassLength === gl.id
                          ? 'bg-lime-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {gl.label}
                    </button>
                  ))}
                </div>
              </div>

              {hud.graphics.renderMode === 'pixel' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-200">حجم البكسل</span>
                    <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
                      {pixelScales.map((sc) => (
                        <button
                          key={sc}
                          type="button"
                          onClick={() => onSetPixelScale(sc)}
                          className={`font-mono-tabular rounded-md px-2.5 py-1 text-xs font-bold ${
                            hud.graphics.pixelScale === sc
                              ? 'bg-amber-400 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {sc}x
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-200">حدة خطوط الحواف</span>
                    <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
                      {[
                        { label: 'إيقاف', val: 0 },
                        { label: 'خفيف', val: 0.45 },
                        { label: 'متوسط', val: 0.85 },
                        { label: 'قوي', val: 1.25 },
                      ].map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => onSetOutlineStrength(opt.val)}
                          className={`rounded-md px-2 py-1 text-xs font-bold ${
                            Math.abs(hud.graphics.outlineStrength - opt.val) < 0.08
                              ? 'bg-cyan-400 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-200">
                      تدرج ألوان البكسل الكلاسيكي
                    </span>
                    <button
                      type="button"
                      onClick={() => onSetColorQuantize(!hud.graphics.colorQuantize)}
                      className={`rounded-lg px-3 py-1 text-xs font-bold ${
                        hud.graphics.colorQuantize
                          ? 'bg-emerald-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {hud.graphics.colorQuantize ? 'مُفعّل' : 'مُعطّل'}
                    </button>
                  </div>
                </>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-200">جودة الظلال</span>
                <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
                  {[
                    { id: 'off' as ShadowQuality, label: 'إيقاف' },
                    { id: 'medium' as ShadowQuality, label: 'متوسطة' },
                    { id: 'high' as ShadowQuality, label: 'عالية' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSetShadowQuality(s.id)}
                      className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                        hud.graphics.shadowQuality === s.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-200">الإضاءة (في العالم المفتوح)</span>
                <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
                  {[
                    { id: 'daylight' as LightingPreset, label: 'نهار صافي' },
                    { id: 'sunset' as LightingPreset, label: 'غروب دافئ' },
                    { id: 'twilight' as LightingPreset, label: 'غسق سحري' },
                  ].map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => onSetLightingPreset(l.id)}
                      className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                        hud.graphics.lightingPreset === l.id
                          ? 'bg-violet-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold text-slate-200 whitespace-nowrap">
                  السطوع
                </span>
                <div className="flex flex-1 items-center gap-2 max-w-[210px]">
                  <input
                    type="range"
                    min={0.75}
                    max={1.35}
                    step={0.05}
                    value={hud.graphics.brightness}
                    onChange={(e) => onSetBrightness(parseFloat(e.target.value))}
                    className="w-full accent-amber-400"
                    aria-label="السطوع"
                  />
                  <span className="font-mono-tabular w-10 text-left text-xs text-amber-200">
                    {Math.round(hud.graphics.brightness * 100)}%
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onSetWaterWaves(!hud.graphics.waterWaves)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
                    hud.graphics.waterWaves
                      ? 'border-cyan-400/50 bg-cyan-950/50 text-cyan-200'
                      : 'border-white/10 bg-slate-900 text-slate-400'
                  }`}
                >
                  حركة الطبيعة والأشعة: {hud.graphics.waterWaves ? 'نعم' : 'لا'}
                </button>
                <button
                  type="button"
                  onClick={() => onSetFogEnabled(!hud.graphics.fogEnabled)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
                    hud.graphics.fogEnabled
                      ? 'border-cyan-400/50 bg-cyan-950/50 text-cyan-200'
                      : 'border-white/10 bg-slate-900 text-slate-400'
                  }`}
                >
                  الضباب الجوي: {hud.graphics.fogEnabled ? 'نعم' : 'لا'}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-900/80 px-3 py-2">
                <div className="text-right">
                  <span className="block font-semibold text-slate-200">تقلب الطقس</span>
                  <span className="text-[11px] text-cyan-300">{hud.biomeClimateAr}</span>
                </div>
                <button
                  type="button"
                  onClick={onCycleWeather}
                  className="rounded-lg bg-sky-400/90 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-sky-300"
                >
                  {hud.autoWeather ? `تلقائي · ${hud.weatherNameAr}` : hud.weatherNameAr}
                </button>
              </div>

              <div className="border-t border-white/10 pt-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-200">المؤثرات الصوتية</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={hud.sfxVolume}
                      onChange={(e) => onSetSfxVolume(parseFloat(e.target.value))}
                      className="w-24 sm:w-32 accent-emerald-400"
                      aria-label="مستوى المؤثرات الصوتية"
                    />
                    <button
                      type="button"
                      onClick={onToggleSound}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                        hud.soundEnabled
                          ? 'bg-emerald-400 text-slate-950'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {hud.soundEnabled ? 'تشغيل' : 'كتم'}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-200">الموسيقى والأجواء</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={hud.musicVolume}
                      onChange={(e) => onSetMusicVolume(parseFloat(e.target.value))}
                      className="w-24 sm:w-32 accent-cyan-400"
                      aria-label="مستوى الموسيقى"
                    />
                    <button
                      type="button"
                      onClick={onToggleMusic}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                        hud.musicEnabled
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {hud.musicEnabled ? 'تشغيل' : 'كتم'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Title / Campaign Entry Screen */}
        {!settingsOpen && hud.phase === 'title' && (
          <div
            className={`pointer-events-auto w-full overflow-y-auto rounded-2xl border border-amber-300/25 bg-gradient-to-b from-[#0e1b29]/95 to-[#0b121c]/96 text-center shadow-2xl ${
              isLandscapeCompact
                ? 'max-h-[84dvh] max-w-3xl p-3'
                : 'max-h-[78dvh] max-w-2xl p-3.5 sm:p-6'
            }`}
          >
            <div className="flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-bold text-cyan-300">
              <Crown className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-300" />
              <span>ملحمة الجواهر الـ 12 وعوالم الدمار الأربعة</span>
            </div>
            <h2
              className={`mt-0.5 font-extrabold text-amber-300 ${
                isLandscapeCompact ? 'text-lg' : 'text-xl sm:text-3xl'
              }`}
            >
              حارس الأطلال وعوالم الدمار
            </h2>
            {!isLandscapeCompact && (
              <p className="mx-auto mt-1 max-w-lg text-[11px] sm:text-xs leading-relaxed text-slate-300">
                استكشف المناطق الأربع المترابطة واجمع 12 جوهرة في كل فصل لتُفتح البوابة وتنتقل فوراً
                إلى عالم أحد الزعماء الأربعة، حتى المواجهة الحاسمة ضد حاصد الدمار صاحب المنجل!
              </p>
            )}

            <div
              className={
                isLandscapeCompact
                  ? 'mt-2 grid grid-cols-2 gap-3 text-right'
                  : 'mt-3 space-y-3 text-right'
              }
            >
              {/* 4 Hero Selection Cards */}
              <div>
                <p className="mb-1 text-[11px] sm:text-xs font-bold text-slate-300">
                  ١. اختر بطلك:
                </p>
                <div
                  className={`grid gap-1.5 sm:gap-2 ${
                    isLandscapeCompact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
                  }`}
                >
                  {HERO_LIST.map((hero) => {
                    const selected = hud.heroId === hero.id;
                    return (
                      <button
                        key={hero.id}
                        type="button"
                        onClick={() => onSelectHero(hero.id)}
                        className={`flex flex-col items-center rounded-xl border p-1.5 sm:p-2 transition-colors ${
                          selected
                            ? `${hero.accentClass} ring-2 ring-amber-300`
                            : 'border-white/10 bg-slate-900/75 hover:border-white/25'
                        }`}
                      >
                        <div
                          className={`w-full overflow-hidden rounded-lg bg-[#121926] ${
                            isLandscapeCompact ? 'h-9' : 'h-12 sm:h-14'
                          }`}
                        >
                          <img
                            src={hero.imageSrc}
                            alt={hero.nameAr}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover object-right"
                          />
                        </div>
                        <span className="mt-1 text-[11px] sm:text-xs font-bold text-white whitespace-nowrap">
                          {hero.nameAr}
                        </span>
                        {!isLandscapeCompact && (
                          <span className="mt-0.5 text-[10px] leading-tight text-center text-slate-300">
                            {hero.roleAr}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4 Boss Worlds Roadmap + Quick Direct Boss Challenge */}
              <div>
                <p className="mb-1 text-[11px] sm:text-xs font-bold text-slate-300">
                  ٢. عوالم الزعماء الأربعة (تحدٍ مباشر):
                </p>
                <div
                  className={`grid gap-1.5 sm:gap-2 ${
                    isLandscapeCompact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
                  }`}
                >
                  {BOSS_CAMPAIGN.map((boss) => (
                    <button
                      key={boss.id}
                      type="button"
                      onClick={() => onStartStage(boss.stage, true)}
                      className="group flex flex-col items-center rounded-xl border border-rose-400/25 bg-slate-900/85 p-1.5 sm:p-2 text-center transition-all hover:border-amber-300 hover:bg-slate-800"
                    >
                      <div
                        className={`relative w-full overflow-hidden rounded-lg bg-[#161020] ${
                          isLandscapeCompact ? 'h-9' : 'h-12 sm:h-16'
                        }`}
                      >
                        <img
                          src={boss.imageSrc}
                          alt={boss.nameAr}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover object-left transition-transform group-hover:scale-105"
                        />
                        <span className="absolute top-0.5 right-0.5 rounded bg-black/75 px-1 py-0.5 text-[9px] font-bold text-amber-300">
                          {boss.stage}
                        </span>
                      </div>
                      <span className="mt-1 text-[10px] sm:text-[11px] font-extrabold text-white leading-tight truncate max-w-full">
                        {boss.nameAr}
                      </span>
                      {!isLandscapeCompact && (
                        <span className="mt-0.5 text-[9px] text-rose-300 leading-tight">
                          {boss.realmNameAr}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div
              className={`flex flex-wrap items-center justify-center gap-2 ${
                isLandscapeCompact ? 'mt-2.5' : 'mt-4 gap-2.5'
              }`}
            >
              <button
                type="button"
                onClick={onStart}
                className="min-h-[42px] rounded-xl bg-gradient-to-l from-amber-400 to-orange-400 px-6 sm:px-8 py-2 text-xs sm:text-sm font-extrabold text-slate-950 shadow-lg transition-transform active:scale-95 hover:scale-[1.02] whitespace-nowrap"
              >
                ابدأ القصة الكاملة (الفصل 1)
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/20 bg-slate-800/90 px-4 py-2 text-xs sm:text-sm font-bold text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap"
              >
                <SlidersHorizontal className="h-4 w-4 text-cyan-300" />
                <span>الرسوميات والصوت</span>
              </button>
            </div>
          </div>
        )}

        {/* Stage Clear Screen (after Boss 1, 2, or 3) */}
        {!settingsOpen && hud.phase === 'stage_clear' && (
          <div className="pointer-events-auto max-h-[80dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-emerald-400/40 bg-[#0d1721]/95 p-5 sm:p-6 text-center shadow-2xl">
            <p className="text-xs font-bold text-emerald-300">
              تم تطهير عالم الزعيم {hud.stageIndex} من 4!
            </p>
            <h2 className="mt-1.5 text-2xl font-extrabold text-amber-300">
              انتصار باهر في {hud.realmNameAr}
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-slate-200">
              هزمت {BOSS_CAMPAIGN[hud.stageIndex - 1]?.nameAr} بنجاح! استعد للفصل{' '}
              {hud.stageIndex + 1} وجمع 12 جوهرة جديدة لمواجهة{' '}
              {BOSS_CAMPAIGN[hud.stageIndex]?.nameAr}.
            </p>

            <div className="mt-4 flex items-center justify-center gap-4 text-sm text-slate-200">
              <div>
                <span className="text-slate-400">النقاط: </span>
                <span className="font-mono-tabular font-bold text-emerald-300">
                  {hud.score}
                </span>
              </div>
              <span className="text-slate-500">·</span>
              <div>
                <span className="text-slate-400">الوقت: </span>
                <span className="font-mono-tabular font-bold text-white">
                  {formatTime(hud.elapsedSeconds)}
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-center">
              <button
                type="button"
                onClick={onContinueNextStage}
                className="min-h-[44px] rounded-xl bg-amber-400 px-7 py-2.5 text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
              >
                المتابعة إلى الفصل {hud.stageIndex + 1}
              </button>
            </div>
          </div>
        )}

        {/* Final Campaign Victory Screen (after defeating Void Reaper Boss 4) */}
        {!settingsOpen && hud.phase === 'victory' && (
          <div className="pointer-events-auto max-h-[80dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-amber-300/50 bg-gradient-to-b from-[#1a1129]/96 to-[#0d1721]/96 p-5 sm:p-6 text-center shadow-2xl">
            <div className="flex justify-center">
              <Crown className="h-9 w-9 text-amber-300" />
            </div>
            <p className="mt-1 text-xs font-bold text-emerald-300">
              انتهت الملحمة — سقط حاصد الدمار صاحب المنجل!
            </p>
            <h2 className="mt-1.5 text-2xl font-extrabold text-amber-300">
              حررت العالم وعوالم الدمار!
            </h2>
            <p className="mt-2 text-sm text-slate-200">
              أكملت الفصول الأربعة وحققت رصيد {hud.score} نقطة.
            </p>

            <div className="mt-4 flex items-center justify-center gap-4 text-sm text-slate-200">
              <div>
                <span className="text-slate-400">زمنك: </span>
                <span className="font-mono-tabular font-bold text-white">
                  {formatTime(hud.elapsedSeconds)}
                </span>
              </div>
              {hud.bestTimeSeconds !== null && (
                <>
                  <span className="text-slate-500" aria-hidden="true">
                    ·
                  </span>
                  <div>
                    <span className="text-slate-400">أفضل رقم: </span>
                    <span className="font-mono-tabular font-bold text-emerald-300">
                      {formatTime(hud.bestTimeSeconds)}
                    </span>
                  </div>
                </>
              )}
            </div>

            <div className="mt-5 flex items-center justify-center">
              <button
                type="button"
                onClick={() => onStartStage(1, false)}
                className="min-h-[44px] rounded-xl bg-amber-400 px-6 py-2.5 text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
              >
                ابدأ القصة من جديد
              </button>
            </div>
          </div>
        )}

        {/* Game Over Screen */}
        {!settingsOpen && hud.phase === 'gameover' && (
          <div className="pointer-events-auto max-h-[80dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-rose-400/40 bg-[#0d1721]/95 p-5 sm:p-6 text-center shadow-2xl">
            <p className="text-xs font-semibold text-rose-400">
              نفدت طاقة البطل في {hud.realmNameAr}
            </p>
            <h2 className="mt-1.5 text-2xl font-extrabold text-white">
              سقط البطل في المعركة!
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              رصيدك حتى الآن {hud.score} نقطة في الفصل {hud.stageIndex}.
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onRestart}
                className="min-h-[44px] rounded-xl bg-amber-400 px-6 py-2.5 text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
              >
                أعد المحاولة هنا
              </button>
              <button
                type="button"
                onClick={() => onStartStage(1, false)}
                className="min-h-[44px] rounded-xl border border-white/20 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700 whitespace-nowrap"
              >
                العودة للفصل 1
              </button>
            </div>
          </div>
        )}

        {/* Story / Portal Transition Banner during gameplay */}
        {!settingsOpen && hud.phase === 'playing' && hud.storyBanner && (
          <div className="mb-auto mt-2 max-w-md rounded-xl border border-amber-300/40 bg-[#120e21]/92 px-4 py-2.5 text-center shadow-2xl">
            <p className="text-[10px] sm:text-xs font-bold text-cyan-300">
              {hud.storyBanner.badgeAr}
            </p>
            <p className="mt-0.5 text-sm sm:text-base font-extrabold text-amber-300">
              {hud.storyBanner.titleAr}
            </p>
            <p className="mt-0.5 text-[11px] sm:text-xs text-slate-200">
              {hud.storyBanner.subtitleAr}
            </p>
          </div>
        )}

        {!settingsOpen && hud.phase === 'playing' && hud.nearPrompt && (
          <div className="mt-auto mb-2 rounded-lg border border-cyan-300/30 bg-[#0d1721]/90 px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold text-cyan-200 shadow text-center">
            {hud.nearPrompt}
          </div>
        )}
      </div>

      {/* Bottom Controller Layer (LTR: Left = Multi-Touch Joystick, Right = Ergonomic Mobile Action Arc) */}
      <div dir="ltr" className={`relative z-10 flex flex-col ${isLandscapeCompact ? 'gap-1' : 'gap-2 sm:gap-2.5'}`}>
        {hud.phase === 'playing' && (
          <div
            className={`flex items-end justify-between gap-2 ${
              isPortraitMobile ? 'px-1 pb-1' : isLandscapeCompact ? 'px-2' : 'px-1'
            }`}
          >
            {/* Left: Analog Multi-Touch Joystick */}
            <div className="pointer-events-auto">
              <VirtualJoystick onMove={onVirtualMove} compact={isLandscapeCompact} />
            </div>

            {/* Right: Ergonomic Circular Action Arc */}
            <div
              className={`pointer-events-auto relative shrink-0 ${
                isLandscapeCompact
                  ? 'h-[122px] w-[142px]'
                  : 'h-[146px] w-[166px] sm:h-[164px] sm:w-[186px]'
              }`}
            >
              {/* Primary Hero Attack Button (Large Anchor, Supports Hold-to-Fire) */}
              <MultiTouchButton
                ariaLabel={activeHeroMeta.attackLabelAr}
                onTrigger={onAttack}
                repeatMs={210}
                className={`absolute bottom-0 right-0 flex flex-col items-center justify-center gap-0.5 overflow-hidden rounded-full border-2 transition-transform ${
                  activeHeroMeta.attackBtnClass
                } ${
                  isLandscapeCompact
                    ? 'h-[62px] w-[62px]'
                    : 'h-[74px] w-[74px] sm:h-[82px] sm:w-[82px]'
                }`}
              >
                {renderAttackIcon()}
                <span className="text-[11px] sm:text-xs font-extrabold whitespace-nowrap">
                  {activeHeroMeta.attackLabelAr}
                </span>
              </MultiTouchButton>

              {/* Jump Button (Top of Arc) */}
              <MultiTouchButton
                ariaLabel="قفز"
                onTrigger={onJump}
                className={`absolute flex flex-col items-center justify-center gap-0.5 rounded-full border-2 border-amber-100/85 bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 shadow-[0_6px_16px_rgba(245,158,11,0.38)] transition-transform ${
                  isLandscapeCompact
                    ? 'bottom-[70px] right-[4px] h-[46px] w-[46px]'
                    : 'bottom-[86px] right-[6px] h-[54px] w-[54px] sm:bottom-[94px] sm:h-[58px] sm:w-[58px]'
                }`}
              >
                <ArrowUp className={isLandscapeCompact ? 'h-4 w-4' : 'h-4 w-4 sm:h-5 sm:w-5'} />
                <span className="text-[10px] font-extrabold whitespace-nowrap leading-none">
                  قفز
                </span>
              </MultiTouchButton>

              {/* Special Skill Button (Upper-Left of Arc with Cooldown Fill & Seconds) */}
              <MultiTouchButton
                ariaLabel={activeHeroMeta.specialLabelAr}
                onTrigger={onShockwave}
                disabled={hud.shockwaveCooldownRatio > 0}
                className={`absolute flex flex-col items-center justify-center gap-0.5 overflow-hidden rounded-full border-2 border-violet-300/70 bg-gradient-to-b from-[#21163b]/95 to-[#120b24]/95 text-violet-200 shadow-[0_6px_16px_rgba(139,92,246,0.35)] transition-transform disabled:opacity-60 ${
                  isLandscapeCompact
                    ? 'bottom-[54px] right-[58px] h-[46px] w-[46px]'
                    : 'bottom-[66px] right-[70px] h-[54px] w-[54px] sm:bottom-[72px] sm:right-[78px] sm:h-[58px] sm:w-[58px]'
                }`}
              >
                {hud.shockwaveCooldownRatio > 0 && (
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-violet-500/35"
                    style={{ height: `${Math.round(hud.shockwaveCooldownRatio * 100)}%` }}
                  />
                )}
                <Shield className={isLandscapeCompact ? 'relative h-4 w-4' : 'relative h-4 w-4 sm:h-5 sm:w-5'} />
                <span className="relative font-mono-tabular text-[10px] font-bold whitespace-nowrap leading-none">
                  {hud.shockwaveCooldownRatio > 0
                    ? `${(hud.shockwaveCooldownRatio * 3.5).toFixed(1)}`
                    : activeHeroMeta.specialLabelAr}
                </span>
              </MultiTouchButton>

              {/* Dash Button (Left of Attack) */}
              <MultiTouchButton
                ariaLabel="اندفاع"
                onTrigger={onDash}
                disabled={hud.dashCooldownRatio > 0}
                className={`absolute flex flex-col items-center justify-center gap-0.5 overflow-hidden rounded-full border-2 border-teal-300/70 bg-gradient-to-b from-[#0f2c38]/95 to-[#091821]/95 text-teal-200 shadow-[0_6px_16px_rgba(20,184,166,0.32)] transition-transform disabled:opacity-60 ${
                  isLandscapeCompact
                    ? 'bottom-[2px] right-[74px] h-[46px] w-[46px]'
                    : 'bottom-[4px] right-[88px] h-[54px] w-[54px] sm:right-[96px] sm:h-[58px] sm:w-[58px]'
                }`}
              >
                {hud.dashCooldownRatio > 0 && (
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-teal-500/35"
                    style={{ height: `${Math.round(hud.dashCooldownRatio * 100)}%` }}
                  />
                )}
                <Wind className={isLandscapeCompact ? 'relative h-4 w-4' : 'relative h-4 w-4 sm:h-5 sm:w-5'} />
                <span className="relative text-[10px] font-bold whitespace-nowrap leading-none">
                  اندفاع
                </span>
              </MultiTouchButton>
            </div>
          </div>
        )}

        {/* Center Collapsible Visual, Hero Switcher & Camera Dock */}
        <div dir="rtl" className="pointer-events-auto flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="flex items-center gap-1 rounded-full border border-white/15 bg-[#0d1721]/90 px-3 py-1 text-[11px] font-semibold text-slate-300 hover:text-white transition-colors whitespace-nowrap shadow-md"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5 text-amber-300" />
                <span>الأبطال والأدوات</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5 text-amber-300" />
                <span>إخفاء الشريط</span>
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 rounded-xl border border-white/15 bg-[#0d1721]/94 px-2.5 py-1.5 sm:px-3.5 sm:py-2 shadow-xl max-w-[96vw]">
              {/* Live Hero Switcher */}
              <div className="flex items-center gap-1 rounded-lg bg-slate-900/90 p-1">
                {HERO_LIST.map((hero) => (
                  <button
                    key={hero.id}
                    type="button"
                    onClick={() => onSelectHero(hero.id)}
                    className={`rounded-md px-2 py-1 text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      hud.heroId === hero.id
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {hero.nameAr.split(' ')[0]}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-900/90 p-1">
                <button
                  type="button"
                  onClick={() => onSetRenderMode('pixel')}
                  className={`rounded-md px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    hud.renderMode === 'pixel'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Pixel Art
                </button>
                <button
                  type="button"
                  onClick={() => onSetRenderMode('smooth')}
                  className={`rounded-md px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    hud.renderMode === 'smooth'
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  3D ناعم
                </button>
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-900/90 p-1">
                <button
                  type="button"
                  onClick={() => onRotateCamera(-1)}
                  title="تدوير الكاميرا لليسار"
                  className="flex items-center rounded-md px-2 py-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onRotateCamera(1)}
                  title="تدوير الكاميرا لليمين"
                  className="flex items-center rounded-md px-2 py-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onZoomCamera(0.15)}
                  title="تقريب الكاميرا"
                  className="flex items-center rounded-md px-2 py-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onZoomCamera(-0.15)}
                  title="إبعاد الكاميرا"
                  className="flex items-center rounded-md px-2 py-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSettingsOpen((v) => !v)}
                  aria-label="إعدادات الرسوميات والصوت"
                  title="إعدادات الرسوميات والصوت"
                  className={`flex h-7 sm:h-8 items-center gap-1 rounded-lg px-2 text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap ${
                    settingsOpen
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-900/90 text-cyan-300 hover:bg-slate-800'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">الرسوميات</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleSound}
                  aria-label={hud.soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
                  className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-slate-900/90 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                >
                  {hud.soundEnabled ? (
                    <Volume2 className="h-4 w-4 text-emerald-300" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-slate-500" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onToggleMusic}
                  aria-label={hud.musicEnabled ? 'إيقاف الموسيقى' : 'تشغيل الموسيقى'}
                  title="الموسيقى"
                  className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-slate-900/90 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                >
                  <Music
                    className={`h-4 w-4 ${
                      hud.musicEnabled && hud.soundEnabled
                        ? 'text-cyan-300'
                        : 'text-slate-500'
                    }`}
                  />
                </button>

                {hud.phase !== 'title' && (
                  <button
                    type="button"
                    onClick={onRestart}
                    aria-label="إعادة البدء"
                    className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-slate-900/90 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
