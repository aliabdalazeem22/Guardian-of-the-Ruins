import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { RuinsGameEngine } from './game/GameEngine';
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
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  stageIndex: 1,
  realm: 'archipelago',
  realmNameAr: 'ساحة المعبد المركزي',
  biomeClimateAr: 'مناخ معتدل صافي',
  weather: 'sunny',
  weatherNameAr: 'صافي ومشمس',
  autoWeather: true,
  heroId: 'archer',
  weaponTier: 0,
  weaponNameAr: 'قوس اللهب المبتدئ',
  openedChests: 0,
  totalChests: 10,
  hp: 5,
  maxHp: 5,
  score: 0,
  comboCount: 0,
  defeatedMonsters: 0,
  collectedCores: 0,
  totalCores: 12,
  shrineReady: false,
  shrineActivated: false,
  elapsedSeconds: 0,
  bestTimeSeconds: null,
  dashCooldownRatio: 0,
  attackCooldownRatio: 0,
  shockwaveCooldownRatio: 0,
  renderMode: 'smooth',
  pixelScale: 2,
  cameraMode: 'isometric',
  graphics: {
    renderMode: 'smooth',
    pixelScale: 2,
    resolutionQuality: '1080p',
    grassQuality: 'high',
    grassLength: 'tall',
    shaderPack: 'bsl',
    cameraMode: 'isometric',
    outlineStrength: 0.48,
    colorQuantize: false,
    shadowQuality: 'high',
    lightingPreset: 'daylight',
    brightness: 1.0,
    fogEnabled: true,
    waterWaves: true,
  },
  soundEnabled: true,
  musicEnabled: true,
  sfxVolume: 0.85,
  musicVolume: 0.4,
  nearPrompt: null,
  storyBanner: null,
  boss: null,
  playerNormX: 0,
  playerNormZ: 0.07,
  playerYaw: Math.PI,
  radarDots: [],
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RuinsGameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new RuinsGameEngine(
      mount,
      (snapshot) => setHud(snapshot),
      (lost) => setContextLost(lost)
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <main className="relative h-[100dvh] w-[100dvw] overflow-hidden touch-none bg-[#124963]">
      <div
        ref={canvasMountRef}
        className={`absolute inset-0 h-full w-full touch-none ${
          hud.renderMode === 'pixel' ? 'pixel-canvas' : ''
        }`}
      />

      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0d1721]/95 p-6 text-center">
          <div className="max-w-sm rounded-2xl border border-white/15 bg-slate-900 p-6">
            <h2 className="text-lg font-bold text-amber-300">
              تمت مقاطعة العرض ثلاثي الأبعاد
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              جارٍ محاولة استعادة سياق WebGL تلقائياً، أو يمكنك تحديث الصفحة.
            </p>
          </div>
        </div>
      )}

      <GameHud
        hud={hud}
        onStart={() => engineRef.current?.startGame()}
        onStartStage={(stage, directToBoss) =>
          engineRef.current?.startStage(stage, directToBoss)
        }
        onContinueNextStage={() => engineRef.current?.continueNextStage()}
        onRestart={() => engineRef.current?.restartGame()}
        onSelectHero={(id: HeroId) => engineRef.current?.setHero(id)}
        onSetRenderMode={(mode: RenderStyleMode) =>
          engineRef.current?.setRenderMode(mode)
        }
        onSetPixelScale={(scale: PixelResolutionScale) =>
          engineRef.current?.setPixelScale(scale)
        }
        onSetResolutionQuality={(q: ResolutionQuality) =>
          engineRef.current?.setResolutionQuality(q)
        }
        onSetGrassQuality={(q: GrassQualityLevel) =>
          engineRef.current?.setGrassQuality(q)
        }
        onSetGrassLength={(l: GrassLengthLevel) =>
          engineRef.current?.setGrassLength(l)
        }
        onSetShaderPack={(pack: ShaderPackId) =>
          engineRef.current?.setShaderPack(pack)
        }
        onSetOutlineStrength={(val: number) =>
          engineRef.current?.setOutlineStrength(val)
        }
        onSetColorQuantize={(val: boolean) =>
          engineRef.current?.setColorQuantize(val)
        }
        onSetShadowQuality={(q: ShadowQuality) =>
          engineRef.current?.setShadowQuality(q)
        }
        onSetLightingPreset={(preset: LightingPreset) =>
          engineRef.current?.setLightingPreset(preset)
        }
        onSetBrightness={(val: number) =>
          engineRef.current?.setBrightness(val)
        }
        onSetFogEnabled={(val: boolean) =>
          engineRef.current?.setFogEnabled(val)
        }
        onSetWaterWaves={(val: boolean) =>
          engineRef.current?.setWaterWaves(val)
        }
        onRotateCamera={(dir) => engineRef.current?.rotateCamera(dir)}
        onZoomCamera={(delta) => engineRef.current?.setZoom(delta)}
        onSetCameraMode={(mode: CameraPerspective) =>
          engineRef.current?.setCameraMode(mode)
        }
        onLookDelta={(dx, dy) =>
          engineRef.current?.rotateFirstPersonLook(dx, dy)
        }
        onCycleWeather={() => engineRef.current?.cycleWeather()}
        onToggleSound={() =>
          engineRef.current?.setSoundEnabled(!hud.soundEnabled)
        }
        onToggleMusic={() =>
          engineRef.current?.setMusicEnabled(!hud.musicEnabled)
        }
        onSetSfxVolume={(v: number) => engineRef.current?.setSfxVolume(v)}
        onSetMusicVolume={(v: number) => engineRef.current?.setMusicVolume(v)}
        onJump={() => engineRef.current?.triggerJump()}
        onDash={() => engineRef.current?.triggerDash()}
        onAttack={() => engineRef.current?.triggerPulseAttack()}
        onShockwave={() => engineRef.current?.triggerShockwave()}
        onVirtualMove={(x, y) => engineRef.current?.setVirtualMove(x, y)}
      />
    </main>
  );
}
