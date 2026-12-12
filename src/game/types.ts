export type RenderStyleMode = 'pixel' | 'smooth';

export type PixelResolutionScale = 2 | 3 | 4 | 5;

export type ShadowQuality = 'off' | 'medium' | 'high';

export type LightingPreset = 'daylight' | 'sunset' | 'twilight';

export type ShaderPackId = 'bsl' | 'compatibility' | 'makeup';

export type CameraPerspective = 'isometric' | 'third_person' | 'first_person';

export type ResolutionQuality = '480p' | '720p' | '1080p' | '1440p' | '4k';

export type GrassQualityLevel = 'low' | 'medium' | 'high' | 'ultra';

export type GrassLengthLevel = 'short' | 'medium' | 'tall' | 'wild';

export type WeatherType = 'sunny' | 'rain' | 'thunderstorm' | 'mist' | 'volcanic_ash';

export type WeaponTier = 0 | 1 | 2 | 3;

export interface WeaponSpec {
  tier: WeaponTier;
  nameAr: string;
  damageBonus: number;
  speedMult: number;
  cooldownMult: number;
  glowHex: number;
}

export interface GraphicsSettings {
  renderMode: RenderStyleMode;
  pixelScale: PixelResolutionScale;
  resolutionQuality: ResolutionQuality;
  grassQuality: GrassQualityLevel;
  grassLength: GrassLengthLevel;
  outlineStrength: number; // 0 = off, 0.45 = soft, 0.85 = normal, 1.25 = bold
  colorQuantize: boolean;
  shadowQuality: ShadowQuality;
  lightingPreset: LightingPreset;
  shaderPack: ShaderPackId;
  cameraMode: CameraPerspective;
  brightness: number; // 0.75 .. 1.35
  fogEnabled: boolean;
  waterWaves: boolean;
}

export type GamePhase = 'title' | 'playing' | 'stage_clear' | 'victory' | 'gameover';

export type HeroId = 'archer' | 'mage' | 'knight' | 'robot';

export type BossId = 'magma' | 'frost' | 'forest' | 'reaper';

export type RealmKind =
  | 'archipelago'
  | 'boss_magma'
  | 'boss_frost'
  | 'boss_forest'
  | 'boss_reaper';

export type CreatureKind =
  | 'bunny'
  | 'deer'
  | 'fox'
  | 'slime'
  | 'golem'
  | 'beetle'
  | 'wraith'
  | 'ember'
  | 'spirit'
  | 'void_knight'
  | 'lightning_beast';

export interface RadarDot {
  x: number; // normalized -1..1 relative to world radius
  z: number;
  kind: 'core' | 'monster' | 'animal' | 'shrine' | 'boss' | 'chest';
}

export interface BossHudState {
  id: BossId;
  nameAr: string;
  titleAr: string;
  realmNameAr: string;
  hp: number;
  maxHp: number;
  currentMoveAr: string | null;
  enraged: boolean;
}

export interface StoryBanner {
  badgeAr: string;
  titleAr: string;
  subtitleAr: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  stageIndex: number; // 1 .. 4
  realm: RealmKind;
  realmNameAr: string;
  biomeClimateAr: string;
  weather: WeatherType;
  weatherNameAr: string;
  autoWeather: boolean;
  heroId: HeroId;
  weaponTier: WeaponTier;
  weaponNameAr: string;
  openedChests: number;
  totalChests: number;
  hp: number;
  maxHp: number;
  score: number;
  comboCount: number;
  defeatedMonsters: number;
  collectedCores: number;
  totalCores: number;
  shrineReady: boolean;
  shrineActivated: boolean;
  elapsedSeconds: number;
  bestTimeSeconds: number | null;
  dashCooldownRatio: number;
  attackCooldownRatio: number;
  shockwaveCooldownRatio: number;
  renderMode: RenderStyleMode;
  pixelScale: PixelResolutionScale;
  cameraMode: CameraPerspective;
  graphics: GraphicsSettings;
  soundEnabled: boolean;
  musicEnabled: boolean;
  sfxVolume: number;
  musicVolume: number;
  nearPrompt: string | null;
  storyBanner: StoryBanner | null;
  boss: BossHudState | null;
  playerNormX: number;
  playerNormZ: number;
  playerYaw: number;
  radarDots: RadarDot[];
}

export interface CoreItemData {
  id: number;
  nameAr: string;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}
