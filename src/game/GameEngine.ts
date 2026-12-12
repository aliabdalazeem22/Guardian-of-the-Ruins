import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gameAudio } from './audio';
import {
  BOSS_ARENA_RADIUS,
  BOSS_CAMPAIGN,
  BossArenaInstance,
  BossStageSpec,
  BossSystemBuild,
  buildBossSystem,
  getBossSpecByStage,
} from './bosses';
import {
  applyHeroWeaponVisual,
  createFirstPersonViewmodels,
  FirstPersonViewRig,
  getHeroWeaponSpec,
  HeroRig,
} from './heroes';
import { PixelArtPipeline } from './pixelArtPipeline';
import {
  BossId,
  CameraPerspective,
  GamePhase,
  GraphicsSettings,
  GrassLengthLevel,
  GrassQualityLevel,
  HeroId,
  HudSnapshot,
  LightingPreset,
  PixelResolutionScale,
  RadarDot,
  RealmKind,
  RenderStyleMode,
  ResolutionQuality,
  ShaderPackId,
  ShadowQuality,
  StoryBanner,
  WeaponTier,
  WeatherType,
} from './types';
import {
  BiomeId,
  buildGameWorld,
  createContactShadowTexture,
  createToonGradientMap,
  getBiomeAt,
  getBiomeClimateAr,
  getZoneNameAr,
  sampleGroundHeight,
  WORLD_PLAYABLE_RADIUS,
  WorldBuildResult,
} from './worldBuilder';

const BEST_TIME_STORAGE_KEY = 'ruins_scout_v4_best_time';
const GRAPHICS_STORAGE_KEY = 'ruins_scout_graphics_v3';

function angleDiff(current: number, target: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  return current + angleDiff(current, target) * (1 - Math.exp(-lambda * dt));
}

const ALLY_SPOTS: Array<{ x: number; z: number; yaw: number }> = [
  { x: -3.0, z: 3.6, yaw: 0.45 },
  { x: 3.0, z: 3.6, yaw: -0.45 },
  { x: 0.0, z: -4.2, yaw: Math.PI },
];

const DEFAULT_GRAPHICS: GraphicsSettings = {
  renderMode: 'smooth',
  pixelScale: 2,
  resolutionQuality: '1080p',
  grassQuality: 'high',
  grassLength: 'tall',
  outlineStrength: 0.48,
  colorQuantize: false,
  shadowQuality: 'high',
  lightingPreset: 'daylight',
  shaderPack: 'bsl',
  cameraMode: 'isometric',
  brightness: 1.0,
  fogEnabled: true,
  waterWaves: true,
};

interface DustParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  colorHex: number;
}

type ProjectileKind = 'arrow' | 'magic' | 'blade' | 'electric';

interface Projectile {
  active: boolean;
  kind: ProjectileKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  damage: number;
  splashRadius: number;
  homing: boolean;
  chainCount: number;
  colorHex: number;
}

interface BossProjectile {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  scale: number;
  colorHex: number;
}

interface TelegraphStrike {
  active: boolean;
  x: number;
  z: number;
  radius: number;
  timer: number;
  maxTime: number;
  colorHex: number;
}

interface LightningArc {
  active: boolean;
  timer: number;
  x1: number;
  y1: number;
  z1: number;
  x2: number;
  y2: number;
  z2: number;
}

interface ActiveBossRuntime {
  spec: BossStageSpec;
  arena: BossArenaInstance;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  hitFlashTimer: number;
  actionCooldown: number;
  state: 'idle' | 'windup' | 'charge' | 'slam' | 'barrage' | 'telegraph' | 'blink';
  stateTimer: number;
  moveIndex: number;
  currentMoveAr: string | null;
  chargeDirX: number;
  chargeDirZ: number;
  barrageShotsLeft: number;
  barrageTick: number;
  ringAnimTimer: number;
  ringMaxRadius: number;
}

const _camTarget = new THREE.Vector3();
const _moveVec = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.45);
const _rayHit = new THREE.Vector3();
const _dummyObj = new THREE.Object3D();
const _tmpColor = new THREE.Color();

export class RuinsGameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private fpsCamera: THREE.PerspectiveCamera;
  private pipeline: PixelArtPipeline;
  private world: WorldBuildResult;
  private fpsViewmodels: Record<HeroId, FirstPersonViewRig>;
  private bossSystem: BossSystemBuild;
  private toonGrad: THREE.DataTexture;
  private shadowTex: THREE.CanvasTexture;
  private envRT: THREE.WebGLRenderTarget;
  private resizeObserver: ResizeObserver;

  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private sunOffset = new THREE.Vector3(28, 42, 22);
  private rimLight: THREE.DirectionalLight;
  private heroLight: THREE.PointLight;
  private bossLight: THREE.PointLight;
  private graphics: GraphicsSettings = { ...DEFAULT_GRAPHICS };

  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  // Campaign & Realm State
  private phase: GamePhase = 'title';
  private stageIndex = 1;
  private realm: RealmKind = 'archipelago';
  private portalWarpTimer = 0;
  private storyBanner: StoryBanner | null = null;
  private storyBannerTimer = 0;
  private activeBoss: ActiveBossRuntime | null = null;

  private heroId: HeroId = 'archer';
  private hp = 5;
  private maxHp = 5;
  private score = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private defeatedMonsters = 0;
  private collectedCount = 0;
  private shrineActivated = false;
  private elapsedSeconds = 0;
  private bestTimeSeconds: number | null = null;
  private weaponTier: WeaponTier = 0;
  private openedChests = 0;

  // Dynamic Fluctuating Weather & Biome Climate
  private weather: WeatherType = 'sunny';
  private autoWeather = true;
  private weatherTimer = 26;
  private currentBiome: BiomeId = 'sanctuary';
  private thunderFlash = 0;
  private thunderCooldown = 5.5;
  private weatherDrops: Array<{ x: number; y: number; z: number; speed: number }> = [];
  private weatherMotes: Array<{ x: number; y: number; z: number; phase: number; speed: number }> = [];

  // Player Physics & Combat
  private playerPos = new THREE.Vector3(0, 0.82, 4.4);
  private playerVelY = 0;
  private playerYaw = Math.PI;
  private heroTurnVel = 0;
  private isGrounded = true;
  private dashTimer = 0;
  private dashCooldown = 0;
  private attackCooldown = 0;
  private attackCooldownMax = 0.28;
  private attackSwingTimer = 0;
  private attackComboParity = 0;
  private slashAnimTimer = 0;
  private whirlwindTimer = 0;
  private shockwaveCooldown = 0;
  private shockwaveAnim = 0;
  private invulnTimer = 0;
  private hitStopTimer = 0;
  private dashDir = new THREE.Vector3();
  private walkPhase = 0;
  private squashY = 1;
  private shrineHealTimer = 0;

  // Camera
  private camYawIndex = 0;
  private camYaw = Math.PI / 4;
  private camZoom = 1.0;
  private camFocus = new THREE.Vector3(0, 0.5, 2.0);
  private frustumSize = 13.8;
  private fpsYaw = Math.PI;
  private fpsPitch = -0.04;
  private fpsBobPhase = 0;
  private fpsBaseFov = 74;
  private fpsDashFovBoost = 0;
  private fpsLookVelX = 0;
  private fpsLookVelY = 0;
  private fpsLandDip = 0;
  private fpsLandDipVel = 0;
  private fpsRecoilZ = 0;
  private fpsRecoilPitch = 0;
  private fpsStrafeRoll = 0;
  private fpsMoveRight = 0;
  private tpsYaw = Math.PI;
  private tpsPitch = 0.34;
  private tpsDistance = 6.4;
  private tpsFocus = new THREE.Vector3(0, 1.35, 4.4);
  private wasGroundedLastFrame = true;
  private shakeTimer = 0;
  private shakeStrength = 0;

  // Input
  private keys: Record<string, boolean> = {};
  private clickMoveTarget: THREE.Vector3 | null = null;
  private raycaster = new THREE.Raycaster();
  private mouseNdc = new THREE.Vector2();
  private joystickVec = { x: 0, y: 0 };

  // Pools
  private dustPool: DustParticle[] = [];
  private dustCursor = 0;
  private projectiles: Projectile[] = [];
  private projCursor = 0;
  private bossProjectiles: BossProjectile[] = [];
  private bossProjCursor = 0;
  private telegraphs: TelegraphStrike[] = [];
  private lightningArcs: LightningArc[] = [];
  private lightningCursor = 0;
  private clickMarker: THREE.Mesh;

  // HUD Sync
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onContextLostChange?: (lost: boolean) => void;
  private lastHudPush = 0;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onContextLostChange?: (lost: boolean) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onContextLostChange = onContextLostChange;

    try {
      const savedBest = localStorage.getItem(BEST_TIME_STORAGE_KEY);
      if (savedBest) {
        const parsed = parseFloat(savedBest);
        if (Number.isFinite(parsed) && parsed > 0) {
          this.bestTimeSeconds = parsed;
        }
      }
      const savedGfx = localStorage.getItem(GRAPHICS_STORAGE_KEY);
      if (savedGfx) {
        const parsed = JSON.parse(savedGfx) as Partial<GraphicsSettings>;
        this.graphics = { ...DEFAULT_GRAPHICS, ...parsed };
      }
    } catch {
      // ignore storage errors
    }

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyLagoonColor = new THREE.Color(0x1b6d8f);
    this.scene.background = skyLagoonColor;
    this.scene.fog = new THREE.FogExp2(0x1b6d8f, 0.0085);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.42;
    pmremGenerator.dispose();

    this.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 220);
    this.fpsCamera = new THREE.PerspectiveCamera(
      74,
      Math.max(1, width) / Math.max(1, height),
      0.08,
      440
    );
    this.fpsCamera.rotation.order = 'YXZ';
    this.scene.add(this.fpsCamera);
    this.applyCameraFrustum(width, height);

    this.hemiLight = new THREE.HemisphereLight(0xa8e6ff, 0x2b5e4e, 0.74);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.58);
    this.sunLight.position.copy(this.sunOffset);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 180;
    const sd = 52;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.radius = 3.0;
    this.sunLight.shadow.bias = -0.00025;
    this.sunLight.shadow.normalBias = 0.035;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.syncSunShadowToFocus();

    this.rimLight = new THREE.DirectionalLight(0x63d7ff, 0.36);
    this.rimLight.position.set(-24, 16, -24);
    this.scene.add(this.rimLight);

    this.heroLight = new THREE.PointLight(0xff6b1a, 0.85, 9.5, 1.8);
    this.heroLight.position.set(0, 1.8, 4.4);
    this.scene.add(this.heroLight);

    this.bossLight = new THREE.PointLight(0xff6b1a, 0, 19, 1.5);
    this.scene.add(this.bossLight);

    this.toonGrad = createToonGradientMap();
    this.shadowTex = createContactShadowTexture();
    this.world = buildGameWorld(this.scene, this.toonGrad, this.shadowTex);
    this.fpsViewmodels = createFirstPersonViewmodels(this.toonGrad);
    (['archer', 'mage', 'knight', 'robot'] as HeroId[]).forEach((id) => {
      const vm = this.fpsViewmodels[id];
      vm.root.visible = false;
      this.fpsCamera.add(vm.root);
    });
    this.bossSystem = buildBossSystem(this.scene, this.toonGrad, this.shadowTex);
    Object.values(this.bossSystem.arenas).forEach((arena) => {
      arena.group.visible = false;
    });
    this.pipeline = new PixelArtPipeline(
      width,
      height,
      this.graphics.pixelScale,
      this.isSoftwareGl
    );
    this.pipeline.setNonOutlinedObjects([
      this.world.sunbeamGroup,
      ...this.world.nonOutlinedGround,
    ]);

    // Prepare projectile instanceColor buffers
    for (let i = 0; i < 24; i++) {
      _tmpColor.setHex(0x52f2ff);
      this.world.projectileMesh.setColorAt(i, _tmpColor);
      _tmpColor.setHex(0xff6b1a);
      this.world.arrowMesh.setColorAt(i, _tmpColor);
    }
    if (this.world.projectileMesh.instanceColor) {
      this.world.projectileMesh.instanceColor.needsUpdate = true;
    }
    if (this.world.arrowMesh.instanceColor) {
      this.world.arrowMesh.instanceColor.needsUpdate = true;
    }

    this.applyAllGraphicsSettings();
    this.positionAllHeroes();
    this.updateCameraTransform(1.0);

    this.clickMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.42, 8),
      new THREE.MeshBasicMaterial({
        color: 0xffe46b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.clickMarker.rotation.x = -Math.PI / 2;
    this.clickMarker.visible = false;
    this.scene.add(this.clickMarker);

    for (let i = 0; i < 96; i++) {
      this.dustPool.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        colorHex: 0xe6fbff,
      });
    }
    for (let i = 0; i < 24; i++) {
      this.projectiles.push({
        active: false,
        kind: 'arrow',
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vz: 0,
        life: 0,
        damage: 1,
        splashRadius: 0,
        homing: false,
        chainCount: 0,
        colorHex: 0xff6b1a,
      });
    }
    for (let i = 0; i < 48; i++) {
      this.bossProjectiles.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vz: 0,
        life: 0,
        scale: 1,
        colorHex: 0xff5500,
      });
    }
    for (let i = 0; i < this.bossSystem.telegraphMeshes.length; i++) {
      this.telegraphs.push({
        active: false,
        x: 0,
        z: 0,
        radius: 2.0,
        timer: 0,
        maxTime: 1.0,
        colorHex: 0xff3b30,
      });
    }
    for (let i = 0; i < this.world.lightningLines.length; i++) {
      this.lightningArcs.push({
        active: false,
        timer: 0,
        x1: 0,
        y1: 0,
        z1: 0,
        x2: 0,
        y2: 0,
        z2: 0,
      });
    }

    for (let i = 0; i < 420; i++) {
      this.weatherDrops.push({
        x: (Math.random() - 0.5) * 38,
        y: Math.random() * 17,
        z: (Math.random() - 0.5) * 38,
        speed: 19 + Math.random() * 8,
      });
    }
    for (let i = 0; i < 220; i++) {
      this.weatherMotes.push({
        x: (Math.random() - 0.5) * 40,
        y: 0.4 + Math.random() * 11,
        z: (Math.random() - 0.5) * 40,
        phase: Math.random() * Math.PI * 2,
        speed: 1.0 + Math.random() * 1.6,
      });
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.bindEvents();
    this.syncActiveWeaponVisual();
    this.pushHud(true);
    this.startLoop();
  }

  private saveGraphics() {
    try {
      localStorage.setItem(GRAPHICS_STORAGE_KEY, JSON.stringify(this.graphics));
    } catch {
      // ignore
    }
  }

  private getTargetResolutionHeight(q: ResolutionQuality): number {
    switch (q) {
      case '480p':
        return 480;
      case '720p':
        return 720;
      case '1080p':
        return 1080;
      case '1440p':
        return 1440;
      case '4k':
        return 2160;
    }
  }

  private applyResolutionSettings() {
    if (!this.renderer || !this.pipeline) return;
    const cssW = Math.max(1, this.container.clientWidth || window.innerWidth);
    const cssH = Math.max(1, this.container.clientHeight || window.innerHeight);
    const targetH = this.getTargetResolutionHeight(this.graphics.resolutionQuality);

    let dprScale = targetH / cssH;
    const maxScale = this.isSoftwareGl ? 1.5 : 3.2;
    dprScale = THREE.MathUtils.clamp(dprScale, 0.35, maxScale);

    // Guard total pixel buffer against extreme ultrawide OOM (> 4K UHD)
    const maxPixels = this.isSoftwareGl ? 1920 * 1080 : 3840 * 2160;
    const projectedPixels = cssW * dprScale * (cssH * dprScale);
    if (projectedPixels > maxPixels) {
      dprScale *= Math.sqrt(maxPixels / projectedPixels);
    }

    this.renderer.setPixelRatio(dprScale);
    this.renderer.setSize(cssW, cssH, false);

    const bufW = Math.max(1, Math.round(cssW * dprScale));
    const bufH = Math.max(1, Math.round(cssH * dprScale));
    this.pipeline.setPixelScale(this.graphics.pixelScale, bufW, bufH);
    this.pipeline.resize(bufW, bufH);
  }

  private applyGrassSettings() {
    if (!this.world) return;
    const lengthMap: Record<GrassLengthLevel, number> = {
      short: 0.62,
      medium: 1.0,
      tall: 1.32,
      wild: 1.72,
    };
    const densityMap: Record<GrassQualityLevel, number> = {
      low: 0.32,
      medium: 0.62,
      high: 0.86,
      ultra: 1.0,
    };
    this.world.waterUniforms.uGrassLength.value = lengthMap[this.graphics.grassLength] ?? 1.32;
    const ratio = densityMap[this.graphics.grassQuality] ?? 0.86;
    this.world.grassInst.count = Math.max(200, Math.round(this.world.grassMaxCount * ratio));
    this.world.flowerInst.count = Math.max(120, Math.round(this.world.flowerMaxCount * ratio));
  }

  private applyAllGraphicsSettings() {
    const g = this.graphics;

    this.pipeline.setMode(g.renderMode);
    this.pipeline.setShaderPack(g.shaderPack);
    this.pipeline.setOutlineStrength(g.outlineStrength);
    this.pipeline.setColorQuantize(g.colorQuantize);
    this.pipeline.setBrightness(g.brightness);
    this.applyResolutionSettings();
    this.applyGrassSettings();

    this.renderer.toneMappingExposure =
      g.renderMode === 'smooth' && this.isSoftwareGl ? 1.08 * g.brightness : 1.08;

    this.world.waterUniforms.uWaveStrength.value = g.waterWaves ? 1.0 : 0.0;
    Object.values(this.bossSystem.arenas).forEach((arena) => {
      arena.seaUniforms.uWaveStrength.value = g.waterWaves ? 1.0 : 0.0;
    });

    if (this.isSoftwareGl || g.shadowQuality === 'off') {
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
    } else {
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.radius =
        g.shaderPack === 'bsl' ? 4.0 : g.shaderPack === 'makeup' ? 2.5 : 1.8;
      const targetSize = g.shadowQuality === 'high' ? 2048 : 1024;
      if (this.sunLight.shadow.mapSize.width !== targetSize) {
        this.sunLight.shadow.mapSize.set(targetSize, targetSize);
        if (this.sunLight.shadow.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
      }
      this.renderer.shadowMap.needsUpdate = true;
    }

    this.applyRealmAtmosphere();
  }

  private getWeatherNameAr(w: WeatherType): string {
    switch (w) {
      case 'sunny':
        return 'صافي ومشمس';
      case 'rain':
        return 'أمطار غزيرة';
      case 'thunderstorm':
        return 'عاصفة رعدية';
      case 'mist':
        return 'ضباب كثيف';
      case 'volcanic_ash':
        return 'رماد بركاني';
    }
  }

  private pickWeatherForBiome(biome: BiomeId): WeatherType {
    const r = Math.random();
    switch (biome) {
      case 'volcano':
        return r < 0.65 ? 'volcanic_ash' : r < 0.85 ? 'mist' : 'sunny';
      case 'stormplains':
        return r < 0.55 ? 'thunderstorm' : r < 0.88 ? 'rain' : 'mist';
      case 'ruins':
        return r < 0.55 ? 'mist' : r < 0.82 ? 'rain' : 'sunny';
      case 'deepwoods':
        return r < 0.42 ? 'rain' : r < 0.68 ? 'mist' : 'sunny';
      case 'meadow':
      case 'sanctuary':
      default:
        return r < 0.55 ? 'sunny' : r < 0.8 ? 'rain' : r < 0.92 ? 'mist' : 'thunderstorm';
    }
  }

  public setWeather(mode: WeatherType | 'auto') {
    gameAudio.playUiClick();
    if (mode === 'auto') {
      this.autoWeather = true;
      this.weather = this.pickWeatherForBiome(getBiomeAt(this.playerPos.x, this.playerPos.z));
      this.weatherTimer = 26;
    } else {
      this.autoWeather = false;
      this.weather = mode;
    }
    if (this.weather === 'thunderstorm') {
      this.thunderCooldown = 2.0;
    }
    this.applyRealmAtmosphere();
    this.pushHud(true);
  }

  public cycleWeather() {
    const order: Array<WeatherType | 'auto'> = [
      'auto',
      'sunny',
      'rain',
      'thunderstorm',
      'mist',
      'volcanic_ash',
    ];
    if (this.autoWeather) {
      this.setWeather('sunny');
      return;
    }
    const idx = order.indexOf(this.weather);
    const next = order[(idx + 1) % order.length];
    this.setWeather(next);
  }

  private applyRealmAtmosphere() {
    const g = this.graphics;
    if (this.realm !== 'archipelago' && this.activeBoss) {
      const spec = this.activeBoss.spec;
      this.pipeline.setWeatherEffect(0);
      this.hemiLight.color.setHex(spec.hemiSkyHex);
      this.hemiLight.groundColor.setHex(spec.hemiGroundHex);
      this.hemiLight.intensity = 0.85;
      this.sunLight.color.setHex(spec.sunHex);
      this.sunLight.intensity = 1.85;
      this.sunOffset.set(24, 38, 20);
      this.syncSunShadowToFocus();
      this.rimLight.color.setHex(spec.rimHex);
      this.rimLight.intensity = 0.85;
      this.scene.background = new THREE.Color(spec.skyHex);
      this.scene.fog = g.fogEnabled ? new THREE.FogExp2(spec.skyHex, 0.011) : null;
      return;
    }

    let skyHex = 0x73c2c6;
    let fogDensity = 0.0046;

    if (g.lightingPreset === 'daylight') {
      if (g.shaderPack === 'bsl') {
        skyHex = 0x72c5d4;
        fogDensity = 0.0042;
        this.hemiLight.color.setHex(0xd6f4ff);
        this.hemiLight.groundColor.setHex(0x4a5e85);
        this.hemiLight.intensity = 0.82;
        this.sunLight.color.setHex(0xfff1c9);
        this.sunLight.intensity = 1.66;
        this.sunOffset.set(28, 42, 22);
        this.rimLight.color.setHex(0xffe194);
        this.rimLight.intensity = 0.42;
      } else if (g.shaderPack === 'makeup') {
        skyHex = 0x5ab7d8;
        fogDensity = 0.004;
        this.hemiLight.color.setHex(0xa8e0ff);
        this.hemiLight.groundColor.setHex(0x3f5482);
        this.hemiLight.intensity = 0.8;
        this.sunLight.color.setHex(0xfff2c7);
        this.sunLight.intensity = 1.72;
        this.sunOffset.set(28, 44, 20);
        this.rimLight.color.setHex(0x6bf7ff);
        this.rimLight.intensity = 0.48;
      } else {
        skyHex = 0x77c6cb;
        fogDensity = 0.0036;
        this.hemiLight.color.setHex(0xdff5ff);
        this.hemiLight.groundColor.setHex(0x4c6b66);
        this.hemiLight.intensity = 0.82;
        this.sunLight.color.setHex(0xfff5e0);
        this.sunLight.intensity = 1.58;
        this.sunOffset.set(28, 42, 22);
        this.rimLight.color.setHex(0x99f2c8);
        this.rimLight.intensity = 0.36;
      }
    } else if (g.lightingPreset === 'sunset') {
      skyHex = g.shaderPack === 'makeup' ? 0x613563 : 0x5c3b5c;
      fogDensity = 0.0048;
      this.hemiLight.color.setHex(0xffc08c);
      this.hemiLight.groundColor.setHex(g.shaderPack === 'bsl' ? 0x452d3c : 0x4d3440);
      this.hemiLight.intensity = 0.72;
      this.sunLight.color.setHex(g.shaderPack === 'bsl' ? 0xff9452 : 0xffa468);
      this.sunLight.intensity = g.shaderPack === 'makeup' ? 1.78 : 1.66;
      this.sunOffset.set(-34, 24, 26);
      this.rimLight.color.setHex(0xffcf70);
      this.rimLight.intensity = 0.48;
    } else {
      skyHex = g.shaderPack === 'makeup' ? 0x132042 : 0x16223d;
      fogDensity = 0.0052;
      this.hemiLight.color.setHex(0x7a9cff);
      this.hemiLight.groundColor.setHex(0x1c2f38);
      this.hemiLight.intensity = 0.66;
      this.sunLight.color.setHex(0xa8ccff);
      this.sunLight.intensity = g.shaderPack === 'bsl' ? 1.42 : 1.34;
      this.sunOffset.set(22, 36, -24);
      this.rimLight.color.setHex(0x4df0ff);
      this.rimLight.intensity = 0.6;
    }

    // Dynamic Fluctuating Weather Atmospheric Modulation
    const bgCol = new THREE.Color(skyHex);
    let rainWetness = 0.0;
    if (this.weather === 'rain') {
      bgCol.lerp(new THREE.Color(0x425b70), 0.55);
      fogDensity *= 1.55;
      this.sunLight.intensity *= 0.72;
      this.hemiLight.intensity *= 0.88;
      rainWetness = 0.55;
    } else if (this.weather === 'thunderstorm') {
      bgCol.lerp(new THREE.Color(0x1e2942), 0.72);
      fogDensity *= 1.9;
      this.sunLight.intensity *= 0.52;
      this.hemiLight.intensity *= 0.75;
      rainWetness = 0.9;
      if (this.thunderFlash > 0) {
        bgCol.lerp(new THREE.Color(0xdbeafe), this.thunderFlash * 0.75);
        this.sunLight.intensity += this.thunderFlash * 1.4;
      }
    } else if (this.weather === 'mist') {
      bgCol.lerp(new THREE.Color(0x9fb8c2), 0.48);
      fogDensity *= 2.4;
      this.sunLight.intensity *= 0.82;
      rainWetness = 0.15;
    } else if (this.weather === 'volcanic_ash') {
      bgCol.lerp(new THREE.Color(0x4a2a24), 0.62);
      fogDensity *= 1.85;
      this.sunLight.color.lerp(new THREE.Color(0xff9b54), 0.55);
      this.hemiLight.color.lerp(new THREE.Color(0xffb078), 0.4);
      rainWetness = 0.0;
    }
    this.pipeline.setWeatherEffect(rainWetness);

    this.syncSunShadowToFocus();
    this.scene.background = bgCol;
    this.scene.fog = g.fogEnabled ? new THREE.FogExp2(bgCol.getHex(), fogDensity) : null;
  }

  private getActiveHero(): HeroRig {
    return this.world.heroes[this.heroId];
  }

  private getHeroMaxHp(id: HeroId): number {
    return id === 'knight' ? 6 : 5;
  }

  private getHeroSpeed(id: HeroId): number {
    switch (id) {
      case 'archer':
        return 7.7;
      case 'robot':
        return 7.1;
      case 'mage':
        return 6.8;
      case 'knight':
        return 6.7;
    }
  }

  private isFirstPersonActive(): boolean {
    return this.graphics.cameraMode === 'first_person' && this.phase === 'playing';
  }

  private isThirdPersonActive(): boolean {
    return this.graphics.cameraMode === 'third_person' && this.phase === 'playing';
  }

  private is3dCameraActive(): boolean {
    return this.isFirstPersonActive() || this.isThirdPersonActive();
  }

  private getActiveRenderCamera(): THREE.Camera {
    return this.is3dCameraActive() ? this.fpsCamera : this.camera;
  }

  private syncHeroAndViewmodelVisibility() {
    if (!this.world || !this.fpsViewmodels) return;
    const fps = this.isFirstPersonActive();
    const allIds: HeroId[] = ['archer', 'mage', 'knight', 'robot'];
    for (const id of allIds) {
      this.fpsViewmodels[id].root.visible = fps && id === this.heroId;
      const rig = this.world.heroes[id];
      if (!rig) continue;
      if (id === this.heroId) {
        rig.bodyPivot.visible = !fps;
        rig.auraGroup.visible = !fps;
        rig.contactShadow.visible = !fps;
      } else {
        rig.bodyPivot.visible = true;
        rig.auraGroup.visible = true;
        rig.contactShadow.visible = true;
      }
    }
  }

  private positionAllHeroes() {
    const allIds: HeroId[] = ['archer', 'mage', 'knight', 'robot'];
    let allyIdx = 0;

    for (const id of allIds) {
      const rig = this.world.heroes[id];
      rig.bodyPivot.scale.set(1, 1, 1);
      rig.bodyPivot.position.y = 0;
      rig.bodyPivot.rotation.set(0, 0, 0);
      rig.torsoGroup.rotation.set(0, 0, 0);
      rig.weaponGroup.rotation.set(0, 0, 0);
      rig.leftLeg.rotation.x = 0;
      rig.rightLeg.rotation.x = 0;
      rig.leftArm.rotation.set(0, 0, 0);
      rig.rightArm.rotation.set(0, 0, 0);

      if (id === this.heroId) {
        rig.root.visible = true;
        rig.root.position.copy(this.playerPos);
        rig.root.rotation.y = this.playerYaw;
      } else if (this.realm === 'archipelago') {
        rig.root.visible = true;
        const spot = ALLY_SPOTS[allyIdx % ALLY_SPOTS.length];
        allyIdx += 1;
        const g = sampleGroundHeight(spot.x, spot.z);
        rig.root.position.set(spot.x, g.height, spot.z);
        rig.root.rotation.y = spot.yaw;
        rig.contactShadow.position.y = 0.03;
        rig.contactShadow.scale.setScalar(1);
      } else {
        rig.root.visible = false;
      }
    }
    this.syncHeroAndViewmodelVisibility();
  }

  private applyCameraFrustum(width: number, height: number) {
    const safeW = Math.max(1, width);
    const safeH = Math.max(1, height);
    const aspect = safeW / safeH;

    let effectiveFrustumH = this.frustumSize;
    if (aspect < 1.0) {
      // Portrait phone: expand vertical frustum to preserve comfortable horizontal vision
      effectiveFrustumH = this.frustumSize / Math.max(0.52, aspect * 0.92);
    } else if (safeH < 520 && aspect >= 1.25) {
      // Mobile landscape: bring camera slightly closer so heroes, monsters, and projectiles read crisply
      effectiveFrustumH = 12.2;
    }

    this.camera.left = (-effectiveFrustumH * aspect) / 2;
    this.camera.right = (effectiveFrustumH * aspect) / 2;
    this.camera.top = effectiveFrustumH / 2;
    this.camera.bottom = -effectiveFrustumH / 2;
    this.camera.updateProjectionMatrix();

    if (this.fpsCamera) {
      this.fpsCamera.aspect = aspect;
      this.fpsBaseFov = aspect < 1.0 ? 82 : 74;
      this.fpsCamera.fov = this.fpsBaseFov + this.fpsDashFovBoost;
      this.fpsCamera.updateProjectionMatrix();
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.onContextLostChange?.(true);
  };

  private handleContextRestored = () => {
    this.onContextLostChange?.(false);
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.applyCameraFrustum(width, height);
    this.applyResolutionSettings();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    this.keys[e.code] = true;

    if (e.code === 'Space') {
      e.preventDefault();
      if (this.phase === 'playing') this.triggerJump();
      else if (this.phase === 'title') this.startGame();
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') {
      if (this.phase === 'playing') this.triggerDash();
    } else if (e.code === 'KeyF' || e.code === 'KeyJ') {
      if (this.phase === 'playing') this.triggerPulseAttack();
    } else if (e.code === 'KeyC' || e.code === 'KeyK') {
      if (this.phase === 'playing') this.triggerShockwave();
    } else if (e.code === 'KeyQ') {
      this.rotateCamera(-1);
    } else if (e.code === 'KeyR') {
      this.rotateCamera(1);
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'playing' || this.is3dCameraActive()) return;
    if (e.pointerType === 'touch') return;
    if (e.button !== 0 || e.target !== this.renderer.domElement) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouseNdc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(_groundPlane, _rayHit);
    if (hit) {
      const limit =
        this.realm === 'archipelago' ? WORLD_PLAYABLE_RADIUS : BOSS_ARENA_RADIUS - 0.6;
      const dist = Math.hypot(hit.x, hit.z);
      if (dist <= limit) {
        this.clickMoveTarget = hit.clone();
        const y =
          this.realm === 'archipelago'
            ? Math.max(0.05, sampleGroundHeight(hit.x, hit.z).height + 0.04)
            : 0.56;
        this.clickMarker.position.set(hit.x, y, hit.z);
        this.clickMarker.visible = true;
      }
    }
  };

  private handleWheel = (e: WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    if (this.isFirstPersonActive()) {
      this.fpsBaseFov = THREE.MathUtils.clamp(this.fpsBaseFov - delta * 24, 54, 90);
      this.fpsCamera.fov = this.fpsBaseFov + this.fpsDashFovBoost;
      this.fpsCamera.updateProjectionMatrix();
    } else if (this.isThirdPersonActive()) {
      this.tpsDistance = THREE.MathUtils.clamp(this.tpsDistance - delta * 4.5, 3.8, 11.5);
    } else {
      this.camZoom = THREE.MathUtils.clamp(this.camZoom + delta, 0.65, 1.6);
      this.camera.zoom = this.camZoom;
      this.camera.updateProjectionMatrix();
    }
  };

  private syncActiveWeaponVisual() {
    if (!this.world || !this.fpsViewmodels) return;
    applyHeroWeaponVisual(
      this.world.heroes[this.heroId],
      this.fpsViewmodels[this.heroId],
      this.heroId,
      this.weaponTier
    );
  }

  public setHero(id: HeroId) {
    if (this.heroId === id) return;
    gameAudio.playUiClick();
    const prevMax = this.maxHp;
    this.heroId = id;
    this.maxHp = this.getHeroMaxHp(id);
    if (this.hp === prevMax) {
      this.hp = this.maxHp;
    } else {
      this.hp = Math.min(this.maxHp, this.hp);
    }
    this.positionAllHeroes();
    this.syncActiveWeaponVisual();
    this.pushHud(true);
  }

  public startGame() {
    this.startStage(1, false);
  }

  public startStage(stage: number, directToBoss = false) {
    gameAudio.playUiClick();
    this.stageIndex = Math.max(1, Math.min(4, stage));
    this.score = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.defeatedMonsters = 0;
    this.elapsedSeconds = 0;
    this.phase = 'playing';
    gameAudio.setPlayingPhase(true);

    if (directToBoss) {
      this.enterBossArena(this.stageIndex);
    } else {
      this.enterArchipelagoStage(this.stageIndex);
    }
    this.pushHud(true);
  }

  public continueNextStage() {
    gameAudio.playUiClick();
    const nextStage = Math.min(4, this.stageIndex + 1);
    this.stageIndex = nextStage;
    this.phase = 'playing';
    gameAudio.setPlayingPhase(true);
    this.enterArchipelagoStage(nextStage);
    this.pushHud(true);
  }

  public restartGame() {
    gameAudio.playUiClick();
    const retryInBoss = this.realm !== 'archipelago';
    this.phase = 'playing';
    gameAudio.setPlayingPhase(true);
    if (retryInBoss) {
      this.enterBossArena(this.stageIndex);
    } else {
      this.enterArchipelagoStage(this.stageIndex);
    }
    this.pushHud(true);
  }

  private clearAllCombatVfx() {
    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.projectiles.length; i++) {
      this.projectiles[i].active = false;
      this.world.projectileMesh.setMatrixAt(i, zeroMat);
      this.world.arrowMesh.setMatrixAt(i, zeroMat);
    }
    this.world.projectileMesh.instanceMatrix.needsUpdate = true;
    this.world.arrowMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.bossProjectiles.length; i++) {
      this.bossProjectiles[i].active = false;
      this.bossSystem.bossProjMesh.setMatrixAt(i, zeroMat);
    }
    this.bossSystem.bossProjMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.telegraphs.length; i++) {
      this.telegraphs[i].active = false;
      this.bossSystem.telegraphMeshes[i].visible = false;
    }
    this.bossSystem.bossRingMesh.visible = false;

    for (let i = 0; i < this.lightningArcs.length; i++) {
      this.lightningArcs[i].active = false;
      this.world.lightningLines[i].visible = false;
    }

    this.world.shockwaveMesh.visible = false;
    this.world.slashMesh.visible = false;
  }

  private enterArchipelagoStage(stage: number) {
    this.realm = 'archipelago';
    this.activeBoss = null;
    this.portalWarpTimer = 0;
    this.world.worldGroup.visible = true;
    this.bossSystem.rootGroup.visible = false;
    Object.values(this.bossSystem.arenas).forEach((a) => {
      a.group.visible = false;
    });
    gameAudio.setBossMode(null);

    this.maxHp = this.getHeroMaxHp(this.heroId);
    this.hp = this.maxHp;
    this.collectedCount = 0;
    this.openedChests = 0;
    this.weaponTier = 0;
    this.shrineActivated = false;
    this.hitStopTimer = 0;
    this.syncActiveWeaponVisual();

    this.playerPos.set(0, sampleGroundHeight(0, 4.4).height, 4.4);
    this.playerVelY = 0;
    this.playerYaw = Math.PI;
    this.fpsYaw = Math.PI;
    this.fpsPitch = -0.04;
    this.fpsLookVelX = 0;
    this.fpsLookVelY = 0;
    this.fpsLandDip = 0;
    this.fpsLandDipVel = 0;
    this.fpsRecoilZ = 0;
    this.fpsRecoilPitch = 0;
    this.tpsYaw = Math.PI;
    this.tpsPitch = 0.34;
    this.tpsFocus.set(0, this.playerPos.y + 1.35, 4.4);
    this.wasGroundedLastFrame = true;
    this.isGrounded = true;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.attackCooldown = 0;
    this.attackSwingTimer = 0;
    this.slashAnimTimer = 0;
    this.whirlwindTimer = 0;
    this.shockwaveCooldown = 0;
    this.shockwaveAnim = 0;
    this.invulnTimer = 0;
    this.clickMoveTarget = null;
    this.clickMarker.visible = false;

    this.clearAllCombatVfx();
    this.positionAllHeroes();

    this.world.coreObjects.forEach((c) => {
      c.collected = false;
      c.group.visible = true;
    });

    this.world.chests.forEach((ch) => {
      ch.opened = false;
      ch.openProgress = 0;
      ch.lidPivot.rotation.x = 0;
      ch.beaconBeam.visible = true;
      ch.gemOrb.visible = true;
    });

    this.world.breakables.forEach((u) => {
      u.broken = false;
      u.group.visible = true;
    });

    this.world.shrineSockets.forEach((gem) => {
      const mat = gem.material as THREE.MeshStandardMaterial;
      mat.color.setHex(0x3b4859);
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0;
    });

    this.bossLight.intensity = 0;
    this.world.monsters.forEach((m) => {
      m.alive = true;
      m.hp = m.maxHp;
      m.x = m.homeX;
      m.z = m.homeZ;
      m.vx = 0;
      m.vz = 0;
      m.turnVel = 0;
      m.wanderX = m.homeX;
      m.wanderZ = m.homeZ;
      m.patrolWaitTimer = 0.4 + (m.id % 4) * 0.45;
      m.roarTimer = 0;
      m.windupTimer = 0;
      m.lungeTimer = 0;
      m.wasChasing = false;
      m.hitFlashTimer = 0;
      m.stunTimer = 0;
      m.slowTimer = 0;
      m.alertTimer = 0;
      m.specialCooldown = 1.2 + (m.id % 3) * 0.4;
      m.guardTimer = 0;
      m.root.visible = true;
      m.root.position.set(m.x, sampleGroundHeight(m.x, m.z).height, m.z);
    });

    const beaconMat = this.world.shrineBeacon.material as THREE.MeshStandardMaterial;
    beaconMat.color.setHex(0x38e8ff);
    beaconMat.emissive.setHex(0x18b0d9);
    beaconMat.emissiveIntensity = 0.4;
    this.world.shrineBeacon.scale.setScalar(1.0);

    const spec = getBossSpecByStage(stage);
    this.storyBanner = {
      badgeAr: `الفصل ${stage} من 4`,
      titleAr: 'اجمع 12 جوهرة لفتح البوابة',
      subtitleAr: `الهدف القادم: ${spec.nameAr} في ${spec.realmNameAr}`,
    };
    this.storyBannerTimer = 4.2;

    this.applyRealmAtmosphere();
  }

  private enterBossArena(stage: number) {
    const spec = getBossSpecByStage(stage);
    const arena = this.bossSystem.arenas[spec.id];

    this.realm = spec.realm;
    this.portalWarpTimer = 0;
    this.world.worldGroup.visible = false;
    this.bossSystem.rootGroup.visible = true;
    Object.values(this.bossSystem.arenas).forEach((a) => {
      a.group.visible = a.id === spec.id;
    });

    this.maxHp = this.getHeroMaxHp(this.heroId);
    this.hp = this.maxHp;
    this.playerPos.set(0, 0.52, 10.5);
    this.playerVelY = 0;
    this.playerYaw = Math.PI;
    this.fpsYaw = Math.PI;
    this.fpsPitch = -0.02;
    this.fpsLookVelX = 0;
    this.fpsLookVelY = 0;
    this.fpsLandDip = 0;
    this.fpsLandDipVel = 0;
    this.fpsRecoilZ = 0;
    this.fpsRecoilPitch = 0;
    this.tpsYaw = Math.PI;
    this.tpsPitch = 0.34;
    this.tpsFocus.set(0, 1.85, 10.5);
    this.wasGroundedLastFrame = true;
    this.isGrounded = true;
    this.dashTimer = 0;
    this.invulnTimer = 0.8;
    this.clickMoveTarget = null;
    this.clickMarker.visible = false;

    this.clearAllCombatVfx();
    this.positionAllHeroes();
    this.syncActiveWeaponVisual();

    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < 420; i++) this.world.weatherRainMesh.setMatrixAt(i, zeroMat);
    for (let i = 0; i < 220; i++) this.world.weatherMoteMesh.setMatrixAt(i, zeroMat);
    this.world.weatherRainMesh.instanceMatrix.needsUpdate = true;
    this.world.weatherMoteMesh.instanceMatrix.needsUpdate = true;

    arena.bossRig.root.visible = true;
    arena.bossRig.root.position.set(0, 0.52, -7.0);
    arena.bossRig.root.rotation.y = 0;
    arena.bossRig.headGroup.rotation.set(0, 0, 0);
    arena.bossRig.jawGroup.rotation.x = 0;
    arena.bossRig.tailGroup.rotation.set(0, 0, 0);
    this.bossLight.color.setHex(spec.accentColorHex);
    this.bossLight.intensity = 2.6;
    this.bossLight.position.set(0, 2.8, -7.0);

    this.activeBoss = {
      spec,
      arena,
      x: 0,
      y: 0.52,
      z: -7.0,
      vx: 0,
      vz: 0,
      yaw: 0,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      hitFlashTimer: 0,
      actionCooldown: 1.6,
      state: 'idle',
      stateTimer: 0,
      moveIndex: 0,
      currentMoveAr: null,
      chargeDirX: 0,
      chargeDirZ: 1,
      barrageShotsLeft: 0,
      barrageTick: 0,
      ringAnimTimer: 0,
      ringMaxRadius: 7.5,
    };

    this.storyBanner = {
      badgeAr: `عالم الدمار ${stage} / 4 — ${spec.realmNameAr}`,
      titleAr: `${spec.nameAr} — ${spec.titleAr}`,
      subtitleAr: spec.storyIntroAr,
    };
    this.storyBannerTimer = 4.5;

    gameAudio.setBossMode(spec.id);
    gameAudio.playBossRoar(spec.id);
    this.applyRealmAtmosphere();
    this.triggerShake(0.32, 0.25);
    this.spawnDustBurst(0, 1.2, -7.0, 24, spec.accentColorHex);
    this.pushHud(true);
  }

  public rotateCamera(dir: -1 | 1) {
    gameAudio.playUiClick();
    if (this.isFirstPersonActive()) {
      this.fpsYaw -= dir * (Math.PI / 6);
      this.playerYaw = this.fpsYaw;
      this.fpsLookVelX = THREE.MathUtils.clamp(this.fpsLookVelX - dir * 0.14, -0.35, 0.35);
    } else if (this.isThirdPersonActive()) {
      this.tpsYaw -= dir * (Math.PI / 6);
    } else {
      this.camYawIndex += dir;
    }
  }

  public rotateFirstPersonLook(dxPixels: number, dyPixels: number) {
    if (this.isFirstPersonActive()) {
      const yawDelta = -dxPixels * 0.0056;
      const pitchDelta = -dyPixels * 0.0044;
      this.fpsYaw += yawDelta;
      this.fpsPitch = THREE.MathUtils.clamp(this.fpsPitch + pitchDelta, -0.78, 0.72);
      this.playerYaw = this.fpsYaw;
      this.fpsLookVelX = THREE.MathUtils.clamp(this.fpsLookVelX + yawDelta * 0.85, -0.36, 0.36);
      this.fpsLookVelY = THREE.MathUtils.clamp(this.fpsLookVelY + pitchDelta * 0.85, -0.28, 0.28);
    } else if (this.isThirdPersonActive()) {
      this.tpsYaw -= dxPixels * 0.0056;
      this.tpsPitch = THREE.MathUtils.clamp(this.tpsPitch + dyPixels * 0.0042, 0.06, 0.92);
    }
  }

  public setCameraMode(mode: CameraPerspective) {
    gameAudio.playUiClick();
    this.graphics.cameraMode = mode;
    if (mode === 'first_person') {
      this.fpsYaw = this.playerYaw;
      this.fpsPitch = -0.04;
      this.fpsLookVelX = 0;
      this.fpsLookVelY = 0;
      this.fpsRecoilZ = 0;
      this.fpsRecoilPitch = 0;
      this.clickMoveTarget = null;
      this.clickMarker.visible = false;
    } else if (mode === 'third_person') {
      this.tpsYaw = this.playerYaw;
      this.tpsPitch = 0.34;
      this.tpsFocus.set(this.playerPos.x, this.playerPos.y + 1.35, this.playerPos.z);
      this.clickMoveTarget = null;
      this.clickMarker.visible = false;
    }
    this.syncHeroAndViewmodelVisibility();
    this.saveGraphics();
    this.pushHud(true);
  }

  public setZoom(delta: number) {
    if (this.isFirstPersonActive()) {
      this.fpsBaseFov = THREE.MathUtils.clamp(this.fpsBaseFov - delta * 24, 54, 90);
      this.fpsCamera.fov = this.fpsBaseFov + this.fpsDashFovBoost;
      this.fpsCamera.updateProjectionMatrix();
    } else if (this.isThirdPersonActive()) {
      this.tpsDistance = THREE.MathUtils.clamp(this.tpsDistance - delta * 4.5, 3.8, 11.5);
    } else {
      this.camZoom = THREE.MathUtils.clamp(this.camZoom + delta, 0.65, 1.6);
      this.camera.zoom = this.camZoom;
      this.camera.updateProjectionMatrix();
    }
  }

  // Graphics customization API
  public setRenderMode(mode: RenderStyleMode) {
    gameAudio.playUiClick();
    this.graphics.renderMode = mode;
    this.applyAllGraphicsSettings();
    this.saveGraphics();
    this.pushHud(true);
  }

  public setPixelScale(scale: PixelResolutionScale) {
    gameAudio.playUiClick();
    this.graphics.pixelScale = scale;
    this.applyAllGraphicsSettings();
    this.saveGraphics();
    this.pushHud(true);
  }

  public setResolutionQuality(quality: ResolutionQuality) {
    gameAudio.playUiClick();
    this.graphics.resolutionQuality = quality;
    this.applyResolutionSettings();
    this.saveGraphics();
    this.pushHud(true);
  }

  public setGrassQuality(quality: GrassQualityLevel) {
    gameAudio.playUiClick();
    this.graphics.grassQuality = quality;
    this.applyGrassSettings();
    this.saveGraphics();
    this.pushHud(true);
  }

  public setGrassLength(length: GrassLengthLevel) {
    gameAudio.playUiClick();
    this.graphics.grassLength = length;
    this.applyGrassSettings();
    this.saveGraphics();
    this.pushHud(true);
  }

  public setOutlineStrength(strength: number) {
    gameAudio.playUiClick();
    this.graphics.outlineStrength = THREE.MathUtils.clamp(strength, 0, 1.25);
    this.applyAllGraphicsSettings();
    this.saveGraphics();
    this.pushHud(true);
  }

  public setColorQuantize(enabled: boolean) {
    gameAudio.playUiClick();
    this.graphics.colorQuantize = enabled;
    this.applyAllGraphicsSettings();
    this.saveGraphics();
    this.pushHud(true);
  }

  public setShadowQuality(quality: ShadowQuality) {
    gameAudio.playUiClick();
    this.graphics.shadowQuality = quality;
    this.applyAllGraphicsSettings();
    this.saveGraphics();
    this.pushHud(true);
  }

  public setLightingPreset(preset: LightingPreset) {
    gameAudio.playUiClick();
    this.graphics.lightingPreset = preset;
    this.applyAllGraphicsSettings();
    this.saveGraphics();
    this.pushHud(true);
  }

  public setShaderPack(pack: ShaderPackId) {
    gameAudio.playUiClick();
    this.graphics.shaderPack = pack;
    this.applyAllGraphicsSettings();
    this.saveGraphics();
    this.pushHud(true);
  }

  public setBrightness(brightness: number) {
    this.graphics.brightness = THREE.MathUtils.clamp(brightness, 0.75, 1.35);
    this.applyAllGraphicsSettings();
    this.saveGraphics();
    this.pushHud(true);
  }

  public setFogEnabled(enabled: boolean) {
    gameAudio.playUiClick();
    this.graphics.fogEnabled = enabled;
    this.applyAllGraphicsSettings();
    this.saveGraphics();
    this.pushHud(true);
  }

  public setWaterWaves(enabled: boolean) {
    gameAudio.playUiClick();
    this.graphics.waterWaves = enabled;
    this.applyAllGraphicsSettings();
    this.saveGraphics();
    this.pushHud(true);
  }

  // Audio customization API
  public setSoundEnabled(enabled: boolean) {
    gameAudio.setEnabled(enabled);
    if (enabled) gameAudio.playUiClick();
    this.pushHud(true);
  }

  public setMusicEnabled(enabled: boolean) {
    gameAudio.setMusicEnabled(enabled);
    gameAudio.playUiClick();
    this.pushHud(true);
  }

  public setSfxVolume(vol: number) {
    gameAudio.setSfxVolume(vol);
    this.pushHud(true);
  }

  public setMusicVolume(vol: number) {
    gameAudio.setMusicVolume(vol);
    this.pushHud(true);
  }

  public setVirtualMove(x: number, y: number) {
    this.joystickVec.x = x;
    this.joystickVec.y = y;
    if (Math.abs(x) > 0.04 || Math.abs(y) > 0.04) {
      this.clickMoveTarget = null;
      this.clickMarker.visible = false;
    }
  }

  public triggerJump() {
    if (this.phase !== 'playing') return;
    if (this.isGrounded) {
      this.playerVelY = this.heroId === 'archer' ? 8.3 : 7.9;
      this.isGrounded = false;
      this.squashY = 1.24;
      gameAudio.playJump();
      const onWater =
        this.realm === 'archipelago' &&
        sampleGroundHeight(this.playerPos.x, this.playerPos.z).onWater;
      this.spawnDustBurst(
        this.playerPos.x,
        this.playerPos.y + 0.05,
        this.playerPos.z,
        6,
        onWater ? 0x9eefff : 0xe6fbff
      );
    }
  }

  public triggerDash() {
    if (this.phase !== 'playing') return;
    if (this.dashCooldown > 0 || this.dashTimer > 0) return;

    const hero = this.getActiveHero();
    const yaw = this.isFirstPersonActive() ? this.fpsYaw : this.playerYaw;
    this.dashDir.set(Math.sin(yaw), 0, Math.cos(yaw)).normalize();
    this.dashTimer = 0.2;
    this.dashCooldown = this.heroId === 'archer' ? 0.85 : 1.05;
    this.invulnTimer = Math.max(this.invulnTimer, 0.28);
    this.squashY = 0.82;
    this.fpsLandDipVel = Math.min(this.fpsLandDipVel, -1.1);
    gameAudio.playHeroDash(this.heroId);
    this.spawnDustBurst(this.playerPos.x, this.playerPos.y + 0.3, this.playerPos.z, 10, hero.auraColor);
    if (this.realm === 'archipelago') {
      this.boostNearbyTrees(this.playerPos.x, this.playerPos.z, 6.0, 0.55);
    }
  }

  private triggerShake(duration: number, strength: number) {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeStrength = Math.max(this.shakeStrength, strength);
  }

  private boostNearbyTrees(x: number, z: number, radius: number, amount: number) {
    for (const tree of this.world.animatedTrees) {
      const d = Math.hypot(tree.group.position.x - x, tree.group.position.z - z);
      if (d < radius) {
        const falloff = 1 - d / radius;
        tree.swayBoost = Math.min(1.5, tree.swayBoost + amount * falloff);
      }
    }
  }

  private spawnProjectile(
    kind: ProjectileKind,
    x: number,
    y: number,
    z: number,
    vx: number,
    vz: number,
    life: number,
    damage: number,
    splashRadius: number,
    homing: boolean,
    chainCount: number,
    colorHex: number
  ) {
    const p = this.projectiles[this.projCursor];
    this.projCursor = (this.projCursor + 1) % this.projectiles.length;
    p.active = true;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vz = vz;
    p.life = life;
    p.damage = damage;
    p.splashRadius = splashRadius;
    p.homing = homing;
    p.chainCount = chainCount;
    p.colorHex = colorHex;
  }

  private spawnBossProjectile(
    x: number,
    y: number,
    z: number,
    vx: number,
    vz: number,
    life: number,
    scale: number,
    colorHex: number
  ) {
    const p = this.bossProjectiles[this.bossProjCursor];
    this.bossProjCursor = (this.bossProjCursor + 1) % this.bossProjectiles.length;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vz = vz;
    p.life = life;
    p.scale = scale;
    p.colorHex = colorHex;
  }

  private spawnTelegraph(x: number, z: number, radius: number, delay: number, colorHex: number) {
    for (let i = 0; i < this.telegraphs.length; i++) {
      const t = this.telegraphs[i];
      if (!t.active) {
        t.active = true;
        t.x = x;
        t.z = z;
        t.radius = radius;
        t.timer = delay;
        t.maxTime = delay;
        t.colorHex = colorHex;
        const mesh = this.bossSystem.telegraphMeshes[i];
        const gy = this.realm === 'archipelago' ? sampleGroundHeight(x, z).height + 0.08 : 0.55;
        mesh.position.set(x, gy, z);
        mesh.scale.setScalar(radius * 0.3);
        (mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
        mesh.visible = true;
        return;
      }
    }
  }

  private spawnLightningArc(
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number
  ) {
    const arc = this.lightningArcs[this.lightningCursor];
    const line = this.world.lightningLines[this.lightningCursor];
    this.lightningCursor = (this.lightningCursor + 1) % this.lightningArcs.length;

    arc.active = true;
    arc.timer = 0.22;
    arc.x1 = x1;
    arc.y1 = y1;
    arc.z1 = z1;
    arc.x2 = x2;
    arc.y2 = y2;
    arc.z2 = z2;

    const attr = line.geometry.getAttribute('position') as THREE.BufferAttribute;
    const segments = 5;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const jitter = i === 0 || i === segments ? 0 : 0.42;
      attr.setXYZ(
        i,
        THREE.MathUtils.lerp(x1, x2, t) + (Math.random() - 0.5) * jitter,
        THREE.MathUtils.lerp(y1, y2, t) + (Math.random() - 0.5) * jitter * 0.8 + (i === 2 ? 0.2 : 0),
        THREE.MathUtils.lerp(z1, z2, t) + (Math.random() - 0.5) * jitter
      );
    }
    attr.needsUpdate = true;
    line.visible = true;
  }

  private shatterUrnsInRadius(x: number, z: number, radius: number) {
    if (this.realm !== 'archipelago') return;
    for (const u of this.world.breakables) {
      if (u.broken) continue;
      if (Math.hypot(u.x - x, u.z - z) < radius) {
        u.broken = true;
        u.group.visible = false;
        this.score += 75;
        if (u.heals && this.hp < this.maxHp) {
          this.hp = Math.min(this.maxHp, this.hp + 1);
          gameAudio.playShrineHeal();
        } else {
          gameAudio.playUiClick();
        }
        this.spawnDustBurst(u.x, u.y + 0.55, u.z, 14, u.colorHex);
        this.boostNearbyTrees(u.x, u.z, 4.5, 0.35);
        this.pushHud(true);
      }
    }
  }

  public triggerPulseAttack() {
    if (this.phase !== 'playing') return;
    if (this.attackCooldown > 0) return;

    const hero = this.getActiveHero();
    const wSpec = getHeroWeaponSpec(hero.id, this.weaponTier);
    const baseCd =
      hero.id === 'archer'
        ? 0.2
        : hero.id === 'mage'
        ? 0.34
        : hero.id === 'knight'
        ? 0.28
        : 0.26;
    this.attackCooldownMax = baseCd * wSpec.cooldownMult;
    this.attackCooldown = this.attackCooldownMax;
    this.attackSwingTimer = 0.22;
    this.attackComboParity = 1 - this.attackComboParity;
    this.fpsRecoilZ = hero.id === 'knight' ? 0.05 : 0.08;
    this.fpsRecoilPitch = hero.id === 'archer' ? 0.025 : hero.id === 'knight' ? 0.018 : 0.032;

    const baseYaw = this.isFirstPersonActive()
      ? this.fpsYaw
      : this.isThirdPersonActive()
      ? this.tpsYaw
      : this.playerYaw;
    let aimX = Math.sin(baseYaw);
    let aimZ = Math.cos(baseYaw);

    if (this.isFirstPersonActive()) {
      // Gentle crosshair aim-assist only within narrow forward cone
      const fwdX = aimX;
      const fwdZ = aimZ;
      if (this.realm !== 'archipelago' && this.activeBoss && this.activeBoss.hp > 0) {
        const dx = this.activeBoss.x - this.playerPos.x;
        const dz = this.activeBoss.z - this.playerPos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.1 && d < 26) {
          const dot = (dx / d) * fwdX + (dz / d) * fwdZ;
          if (dot > 0.88) {
            aimX = dx / d;
            aimZ = dz / d;
          }
        }
      } else {
        let bestScore = -1;
        for (const m of this.world.monsters) {
          if (!m.alive) continue;
          const dx = m.x - this.playerPos.x;
          const dz = m.z - this.playerPos.z;
          const d = Math.hypot(dx, dz);
          if (d < 20 && d > 0.1) {
            const dot = (dx / d) * fwdX + (dz / d) * fwdZ;
            if (dot > 0.88 && dot > bestScore) {
              bestScore = dot;
              aimX = dx / d;
              aimZ = dz / d;
            }
          }
        }
      }
    } else if (this.realm !== 'archipelago' && this.activeBoss && this.activeBoss.hp > 0) {
      const dx = this.activeBoss.x - this.playerPos.x;
      const dz = this.activeBoss.z - this.playerPos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.1 && d < 24) {
        aimX = dx / d;
        aimZ = dz / d;
        this.playerYaw = Math.atan2(aimX, aimZ);
      } else if (this.isThirdPersonActive()) {
        this.playerYaw = this.tpsYaw;
      }
    } else {
      let bestDist = this.isThirdPersonActive() ? 13.0 : 15.0;
      for (const m of this.world.monsters) {
        if (!m.alive) continue;
        const dx = m.x - this.playerPos.x;
        const dz = m.z - this.playerPos.z;
        const d = Math.hypot(dx, dz);
        if (d < bestDist && d > 0.1) {
          bestDist = d;
          aimX = dx / d;
          aimZ = dz / d;
          this.playerYaw = Math.atan2(aimX, aimZ);
        }
      }
      if (this.isThirdPersonActive() && bestDist >= 13.0) {
        this.playerYaw = this.tpsYaw;
      }
    }

    if (hero.id === 'knight') {
      this.slashAnimTimer = 0.2;
      this.world.slashMesh.visible = true;
      this.world.slashMesh.position.set(
        this.playerPos.x,
        this.playerPos.y + 0.72,
        this.playerPos.z
      );
      this.world.slashMesh.rotation.z = Math.atan2(aimX, aimZ) - Math.PI / 2;
      this.world.slashMesh.scale.setScalar(1.0 + this.weaponTier * 0.14);

      if (this.realm === 'archipelago') {
        for (const m of this.world.monsters) {
          if (!m.alive) continue;
          const dx = m.x - this.playerPos.x;
          const dz = m.z - this.playerPos.z;
          const d = Math.hypot(dx, dz);
          if (d < 3.25 + this.weaponTier * 0.28) {
            const nx = d > 0.01 ? dx / d : aimX;
            const nz = d > 0.01 ? dz / d : aimZ;
            m.vx += nx * 10.0;
            m.vz += nz * 10.0;
            this.damageMonster(m, 2 + wSpec.damageBonus, 'knight');
          }
        }
        this.shatterUrnsInRadius(this.playerPos.x, this.playerPos.z, 3.2 + this.weaponTier * 0.25);
      } else if (this.activeBoss) {
        const dBoss = Math.hypot(
          this.activeBoss.x - this.playerPos.x,
          this.activeBoss.z - this.playerPos.z
        );
        if (dBoss < 4.5 + this.weaponTier * 0.3) {
          this.damageBoss(2 + wSpec.damageBonus, 'knight');
        }
      }

      this.spawnProjectile(
        'blade',
        this.playerPos.x + aimX * 0.75,
        this.playerPos.y + 0.85,
        this.playerPos.z + aimZ * 0.75,
        aimX * 16.5 * wSpec.speedMult,
        aimZ * 16.5 * wSpec.speedMult,
        0.38,
        1 + wSpec.damageBonus,
        0,
        false,
        0,
        wSpec.glowHex
      );
    } else if (hero.id === 'archer') {
      this.spawnProjectile(
        'arrow',
        this.playerPos.x + aimX * 0.65,
        this.playerPos.y + 0.92,
        this.playerPos.z + aimZ * 0.65,
        aimX * 25.5 * wSpec.speedMult,
        aimZ * 25.5 * wSpec.speedMult,
        1.05,
        1 + wSpec.damageBonus,
        0,
        false,
        0,
        wSpec.glowHex
      );
    } else if (hero.id === 'mage') {
      this.spawnProjectile(
        'magic',
        this.playerPos.x + aimX * 0.65,
        this.playerPos.y + 1.0,
        this.playerPos.z + aimZ * 0.65,
        aimX * 15.5 * wSpec.speedMult,
        aimZ * 15.5 * wSpec.speedMult,
        1.25,
        1 + wSpec.damageBonus,
        2.85 + this.weaponTier * 0.25,
        true,
        0,
        wSpec.glowHex
      );
    } else {
      this.spawnProjectile(
        'electric',
        this.playerPos.x + aimX * 0.65,
        this.playerPos.y + 0.92,
        this.playerPos.z + aimZ * 0.65,
        aimX * 21.5 * wSpec.speedMult,
        aimZ * 21.5 * wSpec.speedMult,
        1.0,
        1 + wSpec.damageBonus,
        0,
        false,
        2 + (this.weaponTier >= 2 ? 1 : 0),
        wSpec.glowHex
      );
    }

    this.squashY = 1.08;
    gameAudio.playHeroAttack(hero.id);
  }

  public triggerShockwave() {
    if (this.phase !== 'playing') return;
    if (this.shockwaveCooldown > 0) return;

    const hero = this.getActiveHero();
    this.shockwaveCooldown = 3.5;
    this.shockwaveAnim = 0.38;
    this.invulnTimer = Math.max(this.invulnTimer, 0.5);

    this.world.shockwaveMesh.visible = true;
    this.world.shockwaveMesh.position.set(
      this.playerPos.x,
      this.playerPos.y + 0.18,
      this.playerPos.z
    );
    this.world.shockwaveMesh.scale.setScalar(0.5);
    const swMat = this.world.shockwaveMesh.material as THREE.MeshBasicMaterial;
    swMat.color.setHex(hero.projectileColor);

    gameAudio.playHeroSpecial(hero.id);
    this.triggerShake(0.22, 0.22);
    this.spawnDustBurst(this.playerPos.x, this.playerPos.y + 0.2, this.playerPos.z, 18, hero.auraColor);
    if (this.realm === 'archipelago') {
      this.boostNearbyTrees(this.playerPos.x, this.playerPos.z, 10.0, 1.15);
      this.shatterUrnsInRadius(this.playerPos.x, this.playerPos.z, 5.4);
    }

    const wSpec = getHeroWeaponSpec(hero.id, this.weaponTier);
    if (hero.id === 'archer') {
      const baseAngle = this.playerYaw;
      for (let i = -2; i <= 2; i++) {
        const ang = baseAngle + i * 0.24;
        const ax = Math.sin(ang);
        const az = Math.cos(ang);
        this.spawnProjectile(
          'arrow',
          this.playerPos.x + ax * 0.7,
          this.playerPos.y + 0.92,
          this.playerPos.z + az * 0.7,
          ax * 25.0 * wSpec.speedMult,
          az * 25.0 * wSpec.speedMult,
          1.05,
          1 + wSpec.damageBonus,
          0,
          false,
          0,
          wSpec.glowHex
        );
      }
      if (this.realm === 'archipelago') {
        for (const m of this.world.monsters) {
          if (!m.alive) continue;
          const dx = m.x - this.playerPos.x;
          const dz = m.z - this.playerPos.z;
          const d = Math.hypot(dx, dz);
          if (d < 4.0) {
            const nx = d > 0.01 ? dx / d : 1;
            const nz = d > 0.01 ? dz / d : 0;
            m.vx += nx * 10;
            m.vz += nz * 10;
            this.damageMonster(m, 1 + wSpec.damageBonus, 'archer');
          }
        }
      } else if (
        this.activeBoss &&
        Math.hypot(this.activeBoss.x - this.playerPos.x, this.activeBoss.z - this.playerPos.z) < 5.5
      ) {
        this.damageBoss(2 + wSpec.damageBonus, 'archer');
      }
    } else if (hero.id === 'mage') {
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + this.playerYaw;
        const ax = Math.sin(ang);
        const az = Math.cos(ang);
        this.spawnProjectile(
          'magic',
          this.playerPos.x + ax * 0.8,
          this.playerPos.y + 1.0,
          this.playerPos.z + az * 0.8,
          ax * 14.5 * wSpec.speedMult,
          az * 14.5 * wSpec.speedMult,
          1.15,
          1 + wSpec.damageBonus,
          2.2 + this.weaponTier * 0.25,
          true,
          0,
          wSpec.glowHex
        );
      }
      if (this.realm === 'archipelago') {
        for (const m of this.world.monsters) {
          if (!m.alive) continue;
          const dx = m.x - this.playerPos.x;
          const dz = m.z - this.playerPos.z;
          const d = Math.hypot(dx, dz);
          if (d < 6.2) {
            const nx = d > 0.01 ? dx / d : 1;
            const nz = d > 0.01 ? dz / d : 0;
            m.vx += nx * 10;
            m.vz += nz * 10;
            m.stunTimer = Math.max(m.stunTimer, 1.5);
            m.slowTimer = Math.max(m.slowTimer, 3.2);
            this.damageMonster(m, 2 + wSpec.damageBonus, 'mage');
          }
        }
      } else if (
        this.activeBoss &&
        Math.hypot(this.activeBoss.x - this.playerPos.x, this.activeBoss.z - this.playerPos.z) < 7.2
      ) {
        this.damageBoss(3 + wSpec.damageBonus, 'mage');
      }
    } else if (hero.id === 'knight') {
      this.whirlwindTimer = 0.36;
      this.slashAnimTimer = 0.32;
      this.world.slashMesh.visible = true;
      this.world.slashMesh.position.set(
        this.playerPos.x,
        this.playerPos.y + 0.72,
        this.playerPos.z
      );
      this.world.slashMesh.scale.setScalar(1.65 + this.weaponTier * 0.16);

      if (this.realm === 'archipelago') {
        for (const m of this.world.monsters) {
          if (!m.alive) continue;
          const dx = m.x - this.playerPos.x;
          const dz = m.z - this.playerPos.z;
          const d = Math.hypot(dx, dz);
          if (d < 4.8 + this.weaponTier * 0.35) {
            const nx = d > 0.01 ? dx / d : 1;
            const nz = d > 0.01 ? dz / d : 0;
            m.vx += nx * 15;
            m.vz += nz * 15;
            this.damageMonster(m, 3 + wSpec.damageBonus, 'knight');
          }
        }
      } else if (
        this.activeBoss &&
        Math.hypot(this.activeBoss.x - this.playerPos.x, this.activeBoss.z - this.playerPos.z) < 6.2
      ) {
        this.damageBoss(4 + wSpec.damageBonus, 'knight');
      }
    } else {
      if (this.realm === 'archipelago') {
        for (const m of this.world.monsters) {
          if (!m.alive) continue;
          const dx = m.x - this.playerPos.x;
          const dz = m.z - this.playerPos.z;
          const d = Math.hypot(dx, dz);
          if (d < 6.4) {
            const nx = d > 0.01 ? dx / d : 1;
            const nz = d > 0.01 ? dz / d : 0;
            m.vx += nx * 11;
            m.vz += nz * 11;
            m.stunTimer = Math.max(m.stunTimer, 2.4);
            this.spawnLightningArc(
              this.playerPos.x,
              this.playerPos.y + 1.0,
              this.playerPos.z,
              m.x,
              m.y + 0.55,
              m.z
            );
            this.damageMonster(m, 2 + wSpec.damageBonus, 'robot');
          }
        }
      } else if (
        this.activeBoss &&
        Math.hypot(this.activeBoss.x - this.playerPos.x, this.activeBoss.z - this.playerPos.z) < 7.8
      ) {
        this.spawnLightningArc(
          this.playerPos.x,
          this.playerPos.y + 1.0,
          this.playerPos.z,
          this.activeBoss.x,
          this.activeBoss.y + 1.8,
          this.activeBoss.z
        );
        this.damageBoss(3 + wSpec.damageBonus, 'robot');
      }
    }
  }

  private damageMonster(
    m: WorldBuildResult['monsters'][number],
    amount: number,
    sourceHero: HeroId = this.heroId
  ) {
    if (!m.alive) return;
    const effectiveAmount =
      m.kind === 'void_knight' && m.guardTimer > 0
        ? Math.max(1, Math.floor(amount * 0.5))
        : amount;
    if (m.kind === 'void_knight' && m.guardTimer > 0) {
      this.spawnDustBurst(m.x, m.y + 1.0, m.z, 5, 0xc084fc);
    }

    m.hp -= effectiveAmount;
    m.hitFlashTimer = 0.16;
    m.alertTimer = Math.max(m.alertTimer, 6.0);
    // Pack Alert: alert nearby allied monsters to join the fight
    for (const ally of this.world.monsters) {
      if (ally === m || !ally.alive) continue;
      if (Math.hypot(ally.x - m.x, ally.z - m.z) < 12.5) {
        ally.alertTimer = Math.max(ally.alertTimer, 5.0);
      }
    }
    this.comboCount += 1;
    this.comboTimer = 4.0;
    const sparkColor =
      m.kind === 'slime'
        ? 0x52f2ff
        : m.kind === 'golem'
        ? 0xffe066
        : m.kind === 'ember'
        ? 0xff7b24
        : m.kind === 'wraith' || m.kind === 'spirit'
        ? 0x67e8f9
        : m.kind === 'void_knight'
        ? 0xc084fc
        : m.kind === 'lightning_beast'
        ? 0xfff066
        : 0xb366ff;

    if (m.hp <= 0) {
      m.alive = false;
      m.root.visible = false;
      m.respawnTimer = 25.0;
      this.defeatedMonsters += 1;
      const comboBonus = Math.min(5, Math.floor(this.comboCount / 3)) * 15;
      const pts =
        m.kind === 'void_knight'
          ? 275
          : m.kind === 'golem'
          ? 250
          : m.kind === 'lightning_beast'
          ? 220
          : m.kind === 'ember' || m.kind === 'wraith' || m.kind === 'spirit'
          ? 190
          : m.kind === 'beetle'
          ? 140
          : 100;
      this.score += pts + comboBonus;
      this.hitStopTimer = 0.024;
      gameAudio.playMonsterDefeat(m.kind);
      this.spawnDustBurst(m.x, m.y + 0.5, m.z, 16, sparkColor);
      this.boostNearbyTrees(m.x, m.z, 5.5, 0.5);
      this.pushHud(true);
    } else {
      gameAudio.playHeroImpact(sourceHero);
      this.spawnDustBurst(m.x, m.y + 0.5, m.z, 6, sparkColor);
    }
  }

  private damageBoss(amount: number, sourceHero: HeroId = this.heroId) {
    const b = this.activeBoss;
    if (!b || b.hp <= 0 || this.phase !== 'playing') return;

    b.hp = Math.max(0, b.hp - amount);
    b.hitFlashTimer = 0.14;
    this.comboCount += 1;
    this.comboTimer = 4.0;
    this.score += amount * 40 + Math.min(4, Math.floor(this.comboCount / 4)) * 10;
    gameAudio.playHeroImpact(sourceHero);
    const heroColor = this.world.heroes[sourceHero].auraColor;
    this.spawnDustBurst(b.x, b.y + 1.6, b.z, 7, heroColor);

    if (b.hp <= 0) {
      b.arena.bossRig.root.visible = false;
      this.bossLight.intensity = 0;
      this.clearAllCombatVfx();
      this.score += 1500 * this.stageIndex;
      gameAudio.setBossMode(null);
      gameAudio.playBossDefeat(b.spec.id);
      this.triggerShake(0.55, 0.42);
      this.spawnDustBurst(b.x, b.y + 1.8, b.z, 36, b.spec.accentColorHex);

      if (this.stageIndex < 4) {
        this.phase = 'stage_clear';
        gameAudio.setPlayingPhase(false);
      } else {
        this.phase = 'victory';
        this.shrineActivated = true;
        gameAudio.setPlayingPhase(false);
        gameAudio.playVictoryFanfare();
        if (this.bestTimeSeconds === null || this.elapsedSeconds < this.bestTimeSeconds) {
          this.bestTimeSeconds = this.elapsedSeconds;
          try {
            localStorage.setItem(BEST_TIME_STORAGE_KEY, this.bestTimeSeconds.toFixed(2));
          } catch {
            // ignore
          }
        }
      }
      this.pushHud(true);
    } else {
      this.pushHud(true);
    }
  }

  private hurtPlayer(kbX: number, kbZ: number) {
    if (this.invulnTimer > 0 || this.phase !== 'playing') return;
    this.hp = Math.max(0, this.hp - 1);
    this.invulnTimer = 1.1;
    this.comboCount = 0;
    this.comboTimer = 0;

    this.playerPos.x += kbX * 1.15;
    this.playerPos.z += kbZ * 1.15;
    this.playerVelY = 4.2;
    this.isGrounded = false;
    this.squashY = 0.78;
    gameAudio.playHit(true);
    this.triggerShake(0.28, 0.28);
    this.spawnDustBurst(this.playerPos.x, this.playerPos.y + 0.5, this.playerPos.z, 10, 0xff4d6d);

    if (this.hp <= 0) {
      this.phase = 'gameover';
      gameAudio.setPlayingPhase(false);
      gameAudio.setBossMode(null);
      gameAudio.playGameOver();
    }
    this.pushHud(true);
  }

  private spawnDustBurst(x: number, y: number, z: number, count: number, colorHex = 0xe6fbff) {
    for (let n = 0; n < count; n++) {
      const p = this.dustPool[this.dustCursor];
      this.dustCursor = (this.dustCursor + 1) % this.dustPool.length;
      const a = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 2.2;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.35;
      p.y = y + Math.random() * 0.25;
      p.z = z + (Math.random() - 0.5) * 0.35;
      p.vx = Math.cos(a) * spd;
      p.vy = 1.2 + Math.random() * 1.8;
      p.vz = Math.sin(a) * spd;
      p.life = 0;
      p.maxLife = 0.32 + Math.random() * 0.24;
      p.colorHex = colorHex;
    }
  }

  private syncSunShadowToFocus() {
    if (!this.sunLight) return;
    const mapSize = this.sunLight.shadow.mapSize.width || 2048;
    const sd = 52;
    const worldUnitsPerTexel = (sd * 2) / mapSize;
    const sx = Math.round(this.camFocus.x / worldUnitsPerTexel) * worldUnitsPerTexel;
    const sz = Math.round(this.camFocus.z / worldUnitsPerTexel) * worldUnitsPerTexel;
    this.sunLight.target.position.set(sx, 0.5, sz);
    this.sunLight.target.updateMatrixWorld();
    this.sunLight.position.set(
      sx + this.sunOffset.x,
      0.5 + this.sunOffset.y,
      sz + this.sunOffset.z
    );
  }

  private updateCameraTransform(dt: number, elapsed = this.clock.getElapsedTime()) {
    this.syncHeroAndViewmodelVisibility();

    let shakeX = 0;
    let shakeY = 0;
    let shakeZ = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const amp = this.shakeStrength * Math.min(1, this.shakeTimer * 4.5);
      shakeX = (Math.random() - 0.5) * amp;
      shakeY = (Math.random() - 0.5) * amp * 0.7;
      shakeZ = (Math.random() - 0.5) * amp;
      if (this.shakeTimer <= 0) this.shakeStrength = 0;
    }

    if (this.isFirstPersonActive()) {
      const targetBoost = this.dashTimer > 0 ? 7.5 : 0;
      this.fpsDashFovBoost = THREE.MathUtils.damp(this.fpsDashFovBoost, targetBoost, 12, dt);
      const desiredFov = this.fpsBaseFov + this.fpsDashFovBoost;
      if (Math.abs(this.fpsCamera.fov - desiredFov) > 0.06) {
        this.fpsCamera.fov = desiredFov;
        this.fpsCamera.updateProjectionMatrix();
      }

      // Realistic vertical landing spring & recoil decay
      this.fpsLandDipVel += (-this.fpsLandDip * 82 - this.fpsLandDipVel * 14) * dt;
      this.fpsLandDip = THREE.MathUtils.clamp(this.fpsLandDip + this.fpsLandDipVel * dt, -0.24, 0.14);
      this.fpsRecoilZ = THREE.MathUtils.damp(this.fpsRecoilZ, 0, 14, dt);
      this.fpsRecoilPitch = THREE.MathUtils.damp(this.fpsRecoilPitch, 0, 14, dt);
      this.fpsLookVelX = THREE.MathUtils.damp(this.fpsLookVelX, 0, 11, dt);
      this.fpsLookVelY = THREE.MathUtils.damp(this.fpsLookVelY, 0, 11, dt);
      this.fpsStrafeRoll = THREE.MathUtils.damp(this.fpsStrafeRoll, -this.fpsMoveRight * 0.028, 10, dt);

      // Figure-8 locomotion head bob + subtle breath
      const bobActive = this.isGrounded ? 1.0 : 0.25;
      const bobY = Math.sin(this.fpsBobPhase * 2) * 0.042 * bobActive + Math.sin(elapsed * 2.1) * 0.006;
      const bobX = Math.cos(this.fpsBobPhase) * 0.022 * bobActive;
      const fwdX = Math.sin(this.fpsYaw);
      const fwdZ = Math.cos(this.fpsYaw);
      const rightX = -fwdZ;
      const rightZ = fwdX;

      this.fpsCamera.position.set(
        this.playerPos.x + rightX * bobX + shakeX * 0.35,
        this.playerPos.y + 1.52 + bobY + this.fpsLandDip + shakeY * 0.35,
        this.playerPos.z + rightZ * bobX + shakeZ * 0.35
      );
      this.fpsCamera.rotation.order = 'YXZ';
      this.fpsCamera.rotation.y = this.fpsYaw + Math.PI;
      this.fpsCamera.rotation.x = THREE.MathUtils.clamp(
        this.fpsPitch + this.fpsRecoilPitch + (this.dashTimer > 0 ? -0.04 : 0),
        -0.88,
        0.82
      );
      this.fpsCamera.rotation.z = this.fpsStrafeRoll + Math.cos(this.fpsBobPhase) * 0.008 * bobActive;

      // Realistic procedural weapon & hands motion with inertia, walk figure-8, recoil & draw
      const vm = this.fpsViewmodels[this.heroId];
      const swingT =
        this.attackSwingTimer > 0 ? Math.sin((1 - this.attackSwingTimer / 0.22) * Math.PI) : 0;
      const walkX = Math.cos(this.fpsBobPhase) * 0.022 * bobActive;
      const walkY = Math.abs(Math.sin(this.fpsBobPhase)) * 0.026 * bobActive;
      const idleBreathY = Math.sin(elapsed * 2.2) * 0.007;
      const idleBreathX = Math.cos(elapsed * 1.1) * 0.004;
      const shockRaise = this.shockwaveAnim > 0 ? Math.sin((this.shockwaveAnim / 0.38) * Math.PI) * 0.14 : 0;
      const swayX = THREE.MathUtils.clamp(-this.fpsLookVelX * 0.24, -0.055, 0.055);
      const swayY = THREE.MathUtils.clamp(-this.fpsLookVelY * 0.24, -0.045, 0.045);
      const dipLift = -this.fpsLandDip * 0.32;
      const recoilZ = this.fpsRecoilZ;

      if (this.heroId === 'archer') {
        const pullBack = swingT * 0.16;
        vm.leftHand.position.set(
          -0.27 + walkX + swayX + idleBreathX,
          -0.22 - walkY + idleBreathY + shockRaise + swayY + dipLift,
          -0.46 - swingT * 0.03 + recoilZ * 0.6
        );
        vm.leftHand.rotation.set(swayY * 1.2, swayX * 1.2, this.fpsStrafeRoll * 1.5);
        vm.rightHand.position.set(
          0.24 - walkX + swayX * 1.1,
          -0.22 - walkY + idleBreathY + shockRaise + swayY + dipLift + swingT * 0.02,
          -0.42 + pullBack + recoilZ * 0.5
        );
        vm.rightHand.rotation.set(-swingT * 0.16 + swayY, -0.1 * swingT, 0);
        vm.weapon.rotation.set(-swingT * 0.15 + this.fpsRecoilPitch * 0.8, 0, swayX * 0.8);
        if (vm.drawPart) {
          vm.drawPart.position.z = 0.06 + pullBack * 0.85;
        }
      } else if (this.heroId === 'mage') {
        vm.leftHand.position.set(
          -0.28 + walkX + swayX + idleBreathX,
          -0.24 - walkY + idleBreathY + shockRaise + swingT * 0.09 + swayY + dipLift,
          -0.46 - swingT * 0.14 + recoilZ * 0.7
        );
        vm.leftHand.rotation.set(-swingT * 0.25 + swayY, swayX, 0);
        vm.rightHand.position.set(
          0.28 - walkX + swayX,
          -0.24 - walkY + idleBreathY + shockRaise + swingT * 0.1 + swayY + dipLift,
          -0.46 - swingT * 0.16 + recoilZ * 0.8
        );
        vm.rightHand.rotation.set(-swingT * 0.32 + swayY, -swayX, 0);
        vm.weapon.rotation.set(-0.32 - swingT * 0.45 + this.fpsRecoilPitch, 0, swayX * 0.9);
        if (vm.offhandOrb) {
          vm.offhandOrb.position.y = 0.07 + Math.sin(elapsed * 4.5) * 0.015 + swingT * 0.03;
          vm.offhandOrb.rotation.y = elapsed * (swingT > 0 ? 10 : 3.2);
          vm.offhandOrb.rotation.x = elapsed * 1.8;
        }
      } else if (this.heroId === 'knight') {
        const dir = this.attackComboParity === 0 ? 1 : -1;
        const guardRaise = this.shockwaveAnim > 0 ? 0.1 : 0;
        vm.leftHand.position.set(
          -0.31 + walkX + swayX + guardRaise * 0.6,
          -0.25 - walkY + idleBreathY + shockRaise * 0.8 + swayY + dipLift,
          -0.45 - shockRaise * 0.1 + recoilZ * 0.4
        );
        vm.leftHand.rotation.set(guardRaise * 1.2 + swayY, 0.25 + guardRaise * 1.5, swayX);
        vm.rightHand.position.set(
          0.29 - walkX - swingT * 0.2 * dir + swayX,
          -0.24 - walkY + idleBreathY + swingT * 0.06 + swayY + dipLift,
          -0.45 - swingT * 0.2 + recoilZ
        );
        vm.rightHand.rotation.set(
          -swingT * 0.72 + this.fpsRecoilPitch,
          swingT * 0.92 * dir + swayX * 0.8,
          swingT * 0.38 * dir
        );
      } else {
        const dir = this.attackComboParity === 0 ? 1 : -1;
        vm.leftHand.position.set(
          -0.29 + walkX + swayX,
          -0.24 - walkY + idleBreathY + shockRaise + swayY + dipLift,
          -0.45 - (dir < 0 ? swingT * 0.18 : 0) + recoilZ * 0.75
        );
        vm.leftHand.rotation.set(swayY - (dir < 0 ? swingT * 0.18 : 0), swayX, 0);
        vm.rightHand.position.set(
          0.29 - walkX + swayX,
          -0.24 - walkY + idleBreathY + shockRaise + swayY + dipLift,
          -0.45 - (dir > 0 ? swingT * 0.18 : 0) + recoilZ * 0.75
        );
        vm.rightHand.rotation.set(swayY - (dir > 0 ? swingT * 0.18 : 0), -swayX, 0);
      }
      if (vm.crystal) {
        vm.crystal.rotation.y = elapsed * (this.attackSwingTimer > 0 ? 12 : 3.2);
      }

      this.camFocus.copy(this.playerPos);
      this.syncSunShadowToFocus();
      return;
    }

    if (this.isThirdPersonActive()) {
      const targetBoost = this.dashTimer > 0 ? 5.5 : 0;
      this.fpsDashFovBoost = THREE.MathUtils.damp(this.fpsDashFovBoost, targetBoost, 10, dt);
      const tpsFov = THREE.MathUtils.clamp(this.fpsBaseFov - 6, 52, 82) + this.fpsDashFovBoost;
      if (Math.abs(this.fpsCamera.fov - tpsFov) > 0.06) {
        this.fpsCamera.fov = tpsFov;
        this.fpsCamera.updateProjectionMatrix();
      }

      const targetY = this.playerPos.y + 1.38;
      this.tpsFocus.x = THREE.MathUtils.damp(this.tpsFocus.x, this.playerPos.x, 12, dt);
      this.tpsFocus.y = THREE.MathUtils.damp(this.tpsFocus.y, targetY, 12, dt);
      this.tpsFocus.z = THREE.MathUtils.damp(this.tpsFocus.z, this.playerPos.z, 12, dt);

      const horizDist = Math.cos(this.tpsPitch) * this.tpsDistance;
      const vertDist = Math.sin(this.tpsPitch) * this.tpsDistance;
      const fwdX = Math.sin(this.tpsYaw);
      const fwdZ = Math.cos(this.tpsYaw);
      const rightX = -fwdZ;
      const rightZ = fwdX;

      const shoulderOffset = 0.45;
      let camX = this.tpsFocus.x - fwdX * horizDist + rightX * shoulderOffset;
      let camZ = this.tpsFocus.z - fwdZ * horizDist + rightZ * shoulderOffset;
      let camY = this.tpsFocus.y + vertDist;

      // Terrain collision along sightline so steep hills never obscure the hero
      if (this.realm === 'archipelago') {
        let maxTerrainY = -10;
        for (let step = 1; step <= 4; step++) {
          const t = step / 4;
          const sx = THREE.MathUtils.lerp(this.tpsFocus.x, camX, t);
          const sz = THREE.MathUtils.lerp(this.tpsFocus.z, camZ, t);
          const gh = sampleGroundHeight(sx, sz).height;
          if (gh > maxTerrainY) maxTerrainY = gh;
        }
        camY = Math.max(camY, maxTerrainY + 0.65);
      } else {
        camY = Math.max(camY, 1.35);
      }

      this.fpsCamera.position.set(camX + shakeX * 0.45, camY + shakeY * 0.45, camZ + shakeZ * 0.45);
      this.fpsCamera.lookAt(
        this.tpsFocus.x + rightX * 0.42 + shakeX * 0.3,
        this.tpsFocus.y + 0.14 + shakeY * 0.3,
        this.tpsFocus.z + rightZ * 0.42 + shakeZ * 0.3
      );

      this.camFocus.copy(this.playerPos);
      this.syncSunShadowToFocus();
      return;
    }

    const targetYaw = Math.PI / 4 + this.camYawIndex * (Math.PI / 2);
    this.camYaw = THREE.MathUtils.damp(this.camYaw, targetYaw, 8, dt);

    if (this.phase === 'title') {
      _camTarget.set(0, 0.7, 2.5);
    } else if (this.realm !== 'archipelago' && this.activeBoss) {
      _camTarget.set(
        THREE.MathUtils.lerp(this.playerPos.x, this.activeBoss.x, 0.28),
        0.9,
        THREE.MathUtils.lerp(this.playerPos.z, this.activeBoss.z, 0.28)
      );
    } else {
      _camTarget.copy(this.playerPos);
    }

    this.camFocus.x = THREE.MathUtils.damp(this.camFocus.x, _camTarget.x, 7.5, dt);
    this.camFocus.y = THREE.MathUtils.damp(this.camFocus.y, _camTarget.y, 7.5, dt);
    this.camFocus.z = THREE.MathUtils.damp(this.camFocus.z, _camTarget.z, 7.5, dt);

    const dist = 42;
    const elev = 0.615;
    const horizDist = dist * Math.cos(elev);
    const vertDist = dist * Math.sin(elev);

    this.camera.position.set(
      this.camFocus.x + Math.sin(this.camYaw) * horizDist + shakeX,
      this.camFocus.y + vertDist + shakeY,
      this.camFocus.z + Math.cos(this.camYaw) * horizDist + shakeZ
    );
    this.camera.lookAt(
      this.camFocus.x + shakeX * 0.5,
      this.camFocus.y + shakeY * 0.5,
      this.camFocus.z + shakeZ * 0.5
    );

    this.syncSunShadowToFocus();
  }

  private stepBossCombat(dt: number, elapsed: number) {
    const b = this.activeBoss;
    if (!b) return;

    const enraged = b.hp <= b.maxHp * 0.5;
    b.arena.seaUniforms.uTime.value = elapsed;

    b.arena.floatingDecor.forEach((f) => {
      if (f.orbitAngle !== undefined && f.orbitRadius !== undefined) {
        const a = f.orbitAngle + elapsed * 0.08;
        f.obj.position.set(
          Math.cos(a) * f.orbitRadius,
          f.baseY + Math.sin(elapsed * 1.4 + f.phase) * 0.55,
          Math.sin(a) * f.orbitRadius
        );
      } else {
        f.obj.position.y = f.baseY + Math.sin(elapsed * 1.8 + f.phase) * 0.45;
      }
      f.obj.rotation.y = elapsed * 0.55 + f.phase;
    });

    // Overhead Arena Sky Rings
    b.arena.skyRings.forEach((ring, idx) => {
      ring.rotation.z = elapsed * (idx % 2 === 0 ? 0.32 : -0.45);
      const s = 1 + Math.sin(elapsed * 1.5 + idx) * 0.03;
      ring.scale.setScalar(s);
    });

    // Ambient Arena Motes (embers, snowflakes, spores, void sparks)
    for (let i = 0; i < b.arena.ambientMotes.length; i++) {
      const m = b.arena.ambientMotes[i];
      const rawY = m.y + elapsed * m.speedY;
      const loopY = ((rawY % 8.5) + 8.5) % 8.5;
      const swirl = elapsed * 0.45 + m.phase;
      _dummyObj.position.set(
        m.x + Math.cos(swirl) * 1.35,
        0.8 + loopY,
        m.z + Math.sin(swirl) * 1.35
      );
      _dummyObj.rotation.set(elapsed * 2 + m.phase, elapsed * 1.6, 0);
      _dummyObj.scale.setScalar(m.scale * (0.75 + Math.sin(elapsed * 3 + m.phase) * 0.25));
      _dummyObj.updateMatrix();
      b.arena.ambientMoteMesh.setMatrixAt(i, _dummyObj.matrix);
    }
    b.arena.ambientMoteMesh.instanceMatrix.needsUpdate = true;

    // Boss Ground Aura, Arena Architecture & Glow Materials Pulse
    const rig = b.arena.bossRig;
    const auraSpeed = enraged ? 2.6 : 1.3;
    rig.auraRing.rotation.z = elapsed * auraSpeed;
    rig.auraOuterRing.rotation.z = -elapsed * (auraSpeed * 0.7);
    const auraPulse = 1 + Math.sin(elapsed * (enraged ? 6.5 : 3.2)) * 0.08;
    rig.auraRing.scale.setScalar(auraPulse);
    rig.auraOuterRing.scale.setScalar(2.05 - auraPulse);
    (rig.auraRing.material as THREE.MeshBasicMaterial).opacity = enraged ? 0.9 : 0.68;

    b.arena.arenaGlowMat.emissiveIntensity =
      (enraged ? 2.8 : 1.9) + Math.sin(elapsed * (enraged ? 7.0 : 3.0)) * 0.45;

    rig.glowMats.forEach((mat, idx) => {
      const pulse = 0.45 * Math.sin(elapsed * (enraged ? 7.5 : 3.8) + idx * 0.6);
      mat.emissiveIntensity = (enraged ? 2.3 : 1.7) + pulse + (b.state === 'windup' ? 0.65 : 0);
    });

    if (enraged && this.phase === 'playing' && b.state !== 'blink' && Math.random() < 0.25) {
      this.spawnDustBurst(
        b.x + (Math.random() - 0.5) * 1.4,
        b.y + 1.2 + Math.random() * 1.8,
        b.z + (Math.random() - 0.5) * 1.4,
        1,
        b.spec.accentColorHex
      );
    }

    // Boss Orbiters
    rig.orbiters.forEach((orb, idx) => {
      const a = elapsed * (enraged ? 2.4 : 1.6) + (idx / rig.orbiters.length) * Math.PI * 2;
      const rad = 2.25 + Math.sin(elapsed * 2.0 + idx) * 0.18;
      orb.position.set(
        Math.cos(a) * rad,
        2.1 + Math.sin(elapsed * 2.6 + idx) * 0.45,
        Math.sin(a) * rad
      );
      orb.rotation.y = elapsed * 2.5;
      orb.rotation.x = elapsed * 1.6;
    });

    // Dynamic Boss Point Light
    if (b.hp > 0 && b.state !== 'blink') {
      this.bossLight.color.setHex(b.spec.accentColorHex);
      this.bossLight.position.set(b.x, b.y + 2.6, b.z);
      const targetInt =
        b.state === 'windup' || b.state === 'slam'
          ? 4.0
          : enraged
          ? 3.2 + Math.sin(elapsed * 8) * 0.5
          : 2.3;
      this.bossLight.intensity = THREE.MathUtils.damp(this.bossLight.intensity, targetInt, 10, dt);
    } else {
      this.bossLight.intensity = THREE.MathUtils.damp(this.bossLight.intensity, 0, 14, dt);
    }

    // Dragon Wings, Tail, Reaper Scythe & Soul Lantern Idle Articulation
    if (b.spec.id === 'frost') {
      const flapSpeed = b.state === 'windup' ? 8.5 : enraged ? 5.6 : 4.2;
      const flap = Math.sin(elapsed * flapSpeed) * (b.state === 'windup' ? 0.38 : 0.25);
      rig.weaponOrWingL.rotation.z = flap;
      rig.weaponOrWingR.rotation.z = -flap;
      rig.tailGroup.rotation.y = Math.sin(elapsed * 3.0) * 0.24;
    } else if (b.spec.id === 'reaper') {
      rig.tailGroup.rotation.x = 0.08 + Math.sin(elapsed * 4.5) * 0.1;
      rig.weaponOrWingR.rotation.z = Math.sin(elapsed * 3.5) * 0.28;
    } else if (b.spec.id === 'forest') {
      rig.tailGroup.rotation.z = Math.sin(elapsed * 2.1) * 0.08;
    }

    // Hit Flash decay
    if (b.hitFlashTimer > 0) {
      b.hitFlashTimer = Math.max(0, b.hitFlashTimer - dt);
      const col = b.hitFlashTimer > 0 ? 0xffffff : 0x000000;
      rig.hitMeshes.forEach((mesh) => {
        const mat = mesh.material as THREE.MeshToonMaterial;
        if (mat.emissive) mat.emissive.setHex(col);
      });
    }

    // Ring Shockwave Expansion
    if (b.ringAnimTimer > 0) {
      b.ringAnimTimer = Math.max(0, b.ringAnimTimer - dt);
      const t = 1 - b.ringAnimTimer / 0.55;
      const curR = 1.2 + t * b.ringMaxRadius;
      this.bossSystem.bossRingMesh.scale.setScalar(curR);
      (this.bossSystem.bossRingMesh.material as THREE.MeshBasicMaterial).opacity =
        (1 - t) * 0.9;

      const dRing = Math.hypot(this.playerPos.x - b.x, this.playerPos.z - b.z);
      if (
        this.phase === 'playing' &&
        Math.abs(dRing - curR) < 0.9 &&
        this.playerPos.y < 1.25
      ) {
        const kx = dRing > 0.01 ? (this.playerPos.x - b.x) / dRing : 1;
        const kz = dRing > 0.01 ? (this.playerPos.z - b.z) / dRing : 0;
        this.hurtPlayer(kx, kz);
      }

      if (b.ringAnimTimer <= 0) {
        this.bossSystem.bossRingMesh.visible = false;
      }
    }

    // Telegraphs Countdown & Explosion
    for (let i = 0; i < this.telegraphs.length; i++) {
      const t = this.telegraphs[i];
      if (!t.active) continue;
      t.timer -= dt;
      const mesh = this.bossSystem.telegraphMeshes[i];
      const prog = 1 - Math.max(0, t.timer) / t.maxTime;
      mesh.scale.setScalar(t.radius * (0.35 + prog * 0.65));
      (mesh.material as THREE.MeshBasicMaterial).opacity = 0.35 + prog * 0.55;

      if (t.timer <= 0) {
        t.active = false;
        mesh.visible = false;
        this.spawnDustBurst(t.x, 0.7, t.z, 14, t.colorHex);
        this.triggerShake(0.16, 0.16);
        gameAudio.playBossAttack(b.spec.id, false);
        const dP = Math.hypot(this.playerPos.x - t.x, this.playerPos.z - t.z);
        if (this.phase === 'playing' && dP < t.radius && this.playerPos.y < 1.4) {
          const kx = dP > 0.01 ? (this.playerPos.x - t.x) / dP : 1;
          const kz = dP > 0.01 ? (this.playerPos.z - t.z) / dP : 0;
          this.hurtPlayer(kx, kz);
        }
      }
    }

    // Boss Projectiles Simulation
    let bDirty = false;
    let bColDirty = false;
    for (let i = 0; i < this.bossProjectiles.length; i++) {
      const p = this.bossProjectiles[i];
      if (!p.active) continue;
      bDirty = true;
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;

      const dP = Math.hypot(this.playerPos.x - p.x, this.playerPos.z - p.z);
      let hit = false;
      if (this.phase === 'playing' && dP < 0.72 * p.scale && Math.abs(this.playerPos.y - 0.52) < 1.45) {
        const kx = dP > 0.01 ? (this.playerPos.x - p.x) / dP : 1;
        const kz = dP > 0.01 ? (this.playerPos.z - p.z) / dP : 0;
        this.hurtPlayer(kx, kz);
        hit = true;
      }

      if (hit || p.life <= 0 || Math.hypot(p.x, p.z) > BOSS_ARENA_RADIUS + 4) {
        p.active = false;
        _dummyObj.position.set(0, -50, 0);
        _dummyObj.scale.setScalar(0);
        _dummyObj.updateMatrix();
        this.bossSystem.bossProjMesh.setMatrixAt(i, _dummyObj.matrix);
      } else {
        _dummyObj.position.set(p.x, p.y, p.z);
        _dummyObj.rotation.set(elapsed * 5, elapsed * 6, 0);
        _dummyObj.scale.setScalar(p.scale);
        _dummyObj.updateMatrix();
        this.bossSystem.bossProjMesh.setMatrixAt(i, _dummyObj.matrix);
        _tmpColor.setHex(p.colorHex);
        this.bossSystem.bossProjMesh.setColorAt(i, _tmpColor);
        bColDirty = true;
      }
    }
    if (bDirty) this.bossSystem.bossProjMesh.instanceMatrix.needsUpdate = true;
    if (bColDirty && this.bossSystem.bossProjMesh.instanceColor) {
      this.bossSystem.bossProjMesh.instanceColor.needsUpdate = true;
    }

    if (this.phase !== 'playing' || b.hp <= 0) {
      rig.bodyPivot.position.y = Math.sin(elapsed * 2.2) * 0.08;
      rig.headGroup.rotation.x = Math.sin(elapsed * 1.6) * 0.06;
      rig.jawGroup.rotation.x = Math.max(0, Math.sin(elapsed * 2.4)) * 0.14;
      return;
    }

    const speedFactor = enraged ? 1.32 : 1.0;

    const dxP = this.playerPos.x - b.x;
    const dzP = this.playerPos.z - b.z;
    const distP = Math.hypot(dxP, dzP) || 1;
    const dirX = dxP / distP;
    const dirZ = dzP / distP;

    // Reset default pose targets smoothly
    rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, 0, 8, dt);
    rig.jawGroup.rotation.x = THREE.MathUtils.damp(rig.jawGroup.rotation.x, 0.06, 8, dt);
    if (b.spec.id === 'reaper') {
      rig.weaponOrWingL.rotation.x = THREE.MathUtils.damp(rig.weaponOrWingL.rotation.x, 0.15, 8, dt);
      rig.weaponOrWingL.rotation.z = THREE.MathUtils.damp(rig.weaponOrWingL.rotation.z, 0, 8, dt);
    }

    // Boss AI State Machine
    if (b.state === 'idle') {
      b.currentMoveAr = null;
      const moveSpeed = (b.spec.id === 'frost' ? 4.2 : b.spec.id === 'reaper' ? 4.5 : 3.2) * speedFactor;
      if (distP > 3.6) {
        b.x += dirX * moveSpeed * dt;
        b.z += dirZ * moveSpeed * dt;
      }
      b.yaw = Math.atan2(dirX, dirZ);

      const walkSwing = Math.sin(elapsed * 5) * 0.35;
      rig.leftLeg.rotation.x = walkSwing;
      rig.rightLeg.rotation.x = -walkSwing;
      rig.leftArm.rotation.x = -walkSwing * 0.6;
      rig.rightArm.rotation.x = walkSwing * 0.6;
      rig.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 5)) * 0.12;
      rig.headGroup.rotation.y = Math.sin(elapsed * 2.4) * 0.1;

      b.actionCooldown -= dt * speedFactor;
      if (b.actionCooldown <= 0) {
        b.moveIndex = (b.moveIndex + 1) % 4;
        b.state = 'windup';
        b.stateTimer = enraged ? 0.48 : 0.65;

        if (b.moveIndex === 0) {
          b.currentMoveAr =
            b.spec.id === 'magma'
              ? 'زلزال الحمم!'
              : b.spec.id === 'frost'
              ? 'صرخة الصقيع!'
              : b.spec.id === 'forest'
              ? 'ارتطام الجذور!'
              : 'دوامة المنجل القاتلة!';
        } else if (b.moveIndex === 1) {
          b.currentMoveAr =
            b.spec.id === 'magma'
              ? 'قصف البراكين!'
              : b.spec.id === 'frost'
              ? 'نفس التنين البلوري!'
              : b.spec.id === 'forest'
              ? 'عاصفة البذور الرونية!'
              : 'موجات الشفرات البنفسجية!';
        } else if (b.moveIndex === 2) {
          b.currentMoveAr =
            b.spec.id === 'magma'
              ? 'أمطار الشهب النارية!'
              : b.spec.id === 'frost'
              ? 'نيازك الجليد الساقطة!'
              : b.spec.id === 'forest'
              ? 'أفخاخ الغابة الملعونة!'
              : 'رعد الدمار والسلاسل!';
        } else {
          b.currentMoveAr =
            b.spec.id === 'reaper' ? 'انتقال الظلال بالمنجل!' : 'اندفاع العملاق الساحق!';
        }
        this.pushHud(true);
      }
    } else if (b.state === 'windup') {
      b.yaw = Math.atan2(dirX, dirZ);
      rig.leftArm.rotation.x = -1.45;
      rig.rightArm.rotation.x = -1.45;
      rig.bodyPivot.position.y = 0.32;
      rig.headGroup.rotation.x = -0.22;
      rig.jawGroup.rotation.x = 0.54;
      if (b.spec.id === 'reaper') {
        rig.weaponOrWingL.rotation.x = -1.15;
        rig.weaponOrWingL.rotation.z = -0.35;
      }
      b.stateTimer -= dt;

      if (b.stateTimer <= 0) {
        if (b.moveIndex === 0) {
          b.state = 'slam';
          b.stateTimer = 0.45;
          b.ringAnimTimer = 0.55;
          b.ringMaxRadius = enraged ? 9.5 : 7.8;
          this.bossSystem.bossRingMesh.position.set(b.x, 0.58, b.z);
          this.bossSystem.bossRingMesh.scale.setScalar(1.0);
          (this.bossSystem.bossRingMesh.material as THREE.MeshBasicMaterial).color.setHex(
            b.spec.accentColorHex
          );
          this.bossSystem.bossRingMesh.visible = true;

          const count = enraged ? 12 : 8;
          for (let i = 0; i < count; i++) {
            const ang = (i / count) * Math.PI * 2;
            this.spawnBossProjectile(
              b.x + Math.sin(ang) * 1.4,
              1.1,
              b.z + Math.cos(ang) * 1.4,
              Math.sin(ang) * (9.5 * speedFactor),
              Math.cos(ang) * (9.5 * speedFactor),
              2.2,
              1.15,
              b.spec.accentColorHex
            );
          }
          gameAudio.playBossAttack(b.spec.id, true);
          this.triggerShake(0.32, 0.32);
          this.spawnDustBurst(b.x, 0.65, b.z, 22, b.spec.accentColorHex);
        } else if (b.moveIndex === 1) {
          b.state = 'barrage';
          b.barrageShotsLeft = enraged ? 5 : 3;
          b.barrageTick = 0;
        } else if (b.moveIndex === 2) {
          b.state = 'telegraph';
          b.stateTimer = 0.9;
          const strikes = enraged ? 7 : 5;
          this.spawnTelegraph(this.playerPos.x, this.playerPos.z, 2.35, 1.05, b.spec.accentColorHex);
          for (let s = 1; s < strikes; s++) {
            const a = (s / (strikes - 1)) * Math.PI * 2 + Math.random() * 0.5;
            const r = 3.2 + Math.random() * 6.5;
            const tx = THREE.MathUtils.clamp(this.playerPos.x + Math.cos(a) * r, -13, 13);
            const tz = THREE.MathUtils.clamp(this.playerPos.z + Math.sin(a) * r, -13, 13);
            this.spawnTelegraph(tx, tz, 2.15, 1.05 + s * 0.12, b.spec.accentColorHex);
          }
          gameAudio.playWarningBeep();
        } else {
          if (b.spec.id === 'reaper') {
            b.state = 'blink';
            b.stateTimer = 0.45;
            this.spawnDustBurst(b.x, 1.5, b.z, 18, 0xd946ef);
            rig.root.visible = false;
          } else {
            b.state = 'charge';
            b.stateTimer = 0.72;
            b.chargeDirX = dirX;
            b.chargeDirZ = dirZ;
            gameAudio.playBossAttack(b.spec.id, true);
          }
        }
      }
    } else if (b.state === 'slam' || b.state === 'telegraph') {
      rig.leftArm.rotation.x = 0.65;
      rig.rightArm.rotation.x = 0.65;
      rig.bodyPivot.position.y = 0;
      rig.jawGroup.rotation.x = 0.04;
      if (b.spec.id === 'reaper') {
        rig.weaponOrWingL.rotation.x = 0.95;
        rig.weaponOrWingL.rotation.z = 0.35;
      }
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.state = 'idle';
        b.actionCooldown = enraged ? 1.05 : 1.45;
      }
    } else if (b.state === 'barrage') {
      b.yaw = Math.atan2(dirX, dirZ);
      b.barrageTick -= dt;
      rig.jawGroup.rotation.x = 0.35 + Math.sin(elapsed * 22) * 0.18;
      if (b.barrageTick <= 0 && b.barrageShotsLeft > 0) {
        b.barrageShotsLeft -= 1;
        b.barrageTick = 0.28;
        const baseA = Math.atan2(dirX, dirZ);
        const fan = enraged ? [-0.36, -0.18, 0, 0.18, 0.36] : [-0.24, 0, 0.24];
        fan.forEach((off) => {
          const a = baseA + off;
          this.spawnBossProjectile(
            b.x + Math.sin(a) * 1.6,
            1.25,
            b.z + Math.cos(a) * 1.6,
            Math.sin(a) * (12.0 * speedFactor),
            Math.cos(a) * (12.0 * speedFactor),
            2.1,
            b.spec.id === 'reaper' ? 1.35 : 1.05,
            b.spec.accentColorHex
          );
        });
        rig.rightArm.rotation.x = -1.2 + Math.sin(elapsed * 20) * 0.4;
        gameAudio.playBossAttack(b.spec.id, false);
      }
      if (b.barrageShotsLeft <= 0 && b.barrageTick <= 0) {
        b.state = 'idle';
        b.actionCooldown = enraged ? 1.15 : 1.55;
      }
    } else if (b.state === 'charge') {
      b.x += b.chargeDirX * (13.5 * speedFactor) * dt;
      b.z += b.chargeDirZ * (13.5 * speedFactor) * dt;
      rig.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 18)) * 0.22;
      rig.headGroup.rotation.x = 0.16;
      if (Math.random() < 0.55) {
        this.spawnDustBurst(b.x, 0.7, b.z, 2, b.spec.accentColorHex);
      }
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.state = 'idle';
        b.actionCooldown = enraged ? 1.0 : 1.4;
      }
    } else if (b.state === 'blink') {
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        const ang = Math.atan2(this.playerPos.z, this.playerPos.x) + Math.PI;
        b.x = THREE.MathUtils.clamp(Math.cos(ang) * 7.5, -11, 11);
        b.z = THREE.MathUtils.clamp(Math.sin(ang) * 7.5, -11, 11);
        rig.root.visible = true;
        this.triggerShake(0.28, 0.28);
        this.spawnDustBurst(b.x, 1.4, b.z, 24, 0xe879f9);
        gameAudio.playBossAttack('reaper', true);

        const baseA = Math.atan2(this.playerPos.x - b.x, this.playerPos.z - b.z);
        for (let s = -2; s <= 2; s++) {
          const a = baseA + s * 0.22;
          this.spawnBossProjectile(
            b.x + Math.sin(a) * 1.6,
            1.2,
            b.z + Math.cos(a) * 1.6,
            Math.sin(a) * 14.5,
            Math.cos(a) * 14.5,
            2.0,
            1.4,
            0xe879f9
          );
        }
        b.state = 'idle';
        b.actionCooldown = enraged ? 0.95 : 1.35;
      }
    }

    const rDist = Math.hypot(b.x, b.z);
    if (rDist > BOSS_ARENA_RADIUS - 2.4) {
      const sc = (BOSS_ARENA_RADIUS - 2.4) / rDist;
      b.x *= sc;
      b.z *= sc;
    }

    rig.root.position.set(b.x, b.y, b.z);
    rig.root.rotation.y = b.yaw;

    if (
      b.state !== 'blink' &&
      this.invulnTimer <= 0 &&
      Math.hypot(this.playerPos.x - b.x, this.playerPos.z - b.z) < 2.25 &&
      Math.abs(this.playerPos.y - b.y) < 2.5
    ) {
      this.hurtPlayer(dirX, dirZ);
    }
  }

  private stepAnimals(dt: number, elapsed: number) {
    const playerCombatAlert =
      this.phase === 'playing' &&
      (this.dashTimer > 0 || this.attackSwingTimer > 0 || this.shockwaveAnim > 0);

    for (const a of this.world.animals) {
      if (a.scaredTimer > 0) a.scaredTimer = Math.max(0, a.scaredTimer - dt);
      if (a.curiousTimer > 0) a.curiousTimer = Math.max(0, a.curiousTimer - dt);
      if (a.petCooldown > 0) a.petCooldown = Math.max(0, a.petCooldown - dt);

      const dxP = a.x - this.playerPos.x;
      const dzP = a.z - this.playerPos.z;
      const distP = Math.hypot(dxP, dzP);

      // Flee from nearby monsters or loud player attacks/dashes
      let threatX = 0;
      let threatZ = 0;
      let threatened = false;
      if (playerCombatAlert && distP < 4.8 && distP > 0.01) {
        threatX = dxP / distP;
        threatZ = dzP / distP;
        threatened = true;
      } else {
        for (const m of this.world.monsters) {
          if (!m.alive) continue;
          const dm = Math.hypot(a.x - m.x, a.z - m.z);
          const fearDist = m.wasChasing || m.windupTimer > 0 || m.lungeTimer > 0 ? 7.6 : 4.8;
          if (dm < fearDist && dm > 0.01) {
            threatX = (a.x - m.x) / dm;
            threatZ = (a.z - m.z) / dm;
            threatened = true;
            break;
          }
        }
      }

      if (threatened) {
        a.scaredTimer = 1.8;
        a.curiousTimer = 0;
        a.wanderTargetX = a.homeX + threatX * a.roamRadius;
        a.wanderTargetZ = a.homeZ + threatZ * a.roamRadius;
        a.waitTimer = 0;
      } else if (this.phase === 'playing' && distP < 3.4 && distP > 0.01) {
        // Gentle friendly curiosity toward the Hero!
        a.curiousTimer = 0.45;
        if (distP < 1.55 && a.petCooldown <= 0) {
          a.petCooldown = 12.0;
          this.score += 25;
          gameAudio.playUiClick();
          this.spawnDustBurst(a.x, a.y + 0.65, a.z, 8, 0xff8fab);
          this.pushHud(true);
        }
      }

      const dxToTarget = a.wanderTargetX - a.x;
      const dzToTarget = a.wanderTargetZ - a.z;
      const distTarget = Math.hypot(dxToTarget, dzToTarget);

      if (a.curiousTimer > 0 && a.scaredTimer <= 0) {
        const lookYaw = Math.atan2(-dxP, -dzP);
        let diff = lookYaw - a.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.yaw += diff * Math.min(1, 6 * dt);
      } else if (a.waitTimer > 0) {
        a.waitTimer -= dt;
        if (a.waitTimer <= 0) {
          const ang = Math.random() * Math.PI * 2;
          const r = Math.random() * a.roamRadius;
          a.wanderTargetX = a.homeX + Math.cos(ang) * r;
          a.wanderTargetZ = a.homeZ + Math.sin(ang) * r;
        }
      } else if (distTarget < 0.3) {
        a.waitTimer = 1.2 + Math.random() * 2.4;
      } else {
        const moveMul = a.scaredTimer > 0 ? 1.75 : 1.0;
        const vx = (dxToTarget / distTarget) * a.speed * moveMul;
        const vz = (dzToTarget / distTarget) * a.speed * moveMul;
        a.x += vx * dt;
        a.z += vz * dt;

        const targetYaw = Math.atan2(vx, vz);
        let diff = targetYaw - a.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.yaw += diff * Math.min(1, 8 * dt);
      }

      const ground = sampleGroundHeight(a.x, a.z);
      a.y = THREE.MathUtils.damp(a.y, ground.height, 14, dt);
      a.root.position.set(a.x, a.y, a.z);
      a.root.rotation.y = a.yaw;

      const isMoving = a.waitTimer <= 0 && (a.curiousTimer <= 0 || a.scaredTimer > 0);
      if (a.kind === 'bunny') {
        const hopSpeed = a.scaredTimer > 0 ? 14 : a.curiousTimer > 0 ? 7 : 9;
        const hopAmp = a.scaredTimer > 0 ? 0.36 : a.curiousTimer > 0 ? 0.14 : isMoving ? 0.28 : 0;
        a.body.position.y = Math.abs(Math.sin(elapsed * hopSpeed + a.phase)) * hopAmp;
        if (a.headGroup) {
          a.headGroup.rotation.z =
            a.curiousTimer > 0 ? Math.sin(elapsed * 4 + a.phase) * 0.16 : 0;
          a.headGroup.rotation.x =
            a.curiousTimer > 0 ? -0.1 : a.waitTimer > 0 ? Math.sin(elapsed * 2 + a.phase) * 0.1 : 0;
        }
      } else if (a.kind === 'deer') {
        const stride = isMoving
          ? Math.sin(elapsed * (a.scaredTimer > 0 ? 15 : 10) + a.phase) * 0.48
          : 0;
        if (a.parts.length >= 4) {
          a.parts[0].rotation.x = stride;
          a.parts[1].rotation.x = -stride;
          a.parts[2].rotation.x = -stride;
          a.parts[3].rotation.x = stride;
        }
        if (a.headGroup) {
          a.headGroup.rotation.x =
            a.curiousTimer > 0
              ? Math.sin(elapsed * 3.5 + a.phase) * 0.1 - 0.08
              : a.waitTimer > 0
              ? Math.sin(elapsed * 2 + a.phase) * 0.14 + 0.18
              : 0;
          a.headGroup.rotation.z =
            a.curiousTimer > 0 ? Math.sin(elapsed * 2.5 + a.phase) * 0.12 : 0;
        }
      } else if (a.kind === 'fox') {
        const stride = isMoving
          ? Math.sin(elapsed * (a.scaredTimer > 0 ? 16 : 11) + a.phase) * 0.5
          : 0;
        if (a.parts.length >= 5) {
          a.parts[0].rotation.x = stride;
          a.parts[1].rotation.x = -stride;
          a.parts[2].rotation.x = -stride;
          a.parts[3].rotation.x = stride;
          a.parts[4].rotation.y = Math.sin(elapsed * (a.curiousTimer > 0 ? 12 : 5) + a.phase) * 0.35;
        }
        a.body.position.y = isMoving ? Math.abs(Math.sin(elapsed * 11 + a.phase)) * 0.06 : 0;
        if (a.headGroup) {
          a.headGroup.rotation.z =
            a.curiousTimer > 0 ? Math.sin(elapsed * 3.5 + a.phase) * 0.18 : 0;
        }
      }
    }
  }

  private stepOpenWorldEnemyAttacks(dt: number, elapsed: number) {
    // Telegraphs from heavy monster slams (Golems)
    for (let i = 0; i < this.telegraphs.length; i++) {
      const t = this.telegraphs[i];
      if (!t.active) continue;
      t.timer -= dt;
      const mesh = this.bossSystem.telegraphMeshes[i];
      const prog = 1 - Math.max(0, t.timer) / t.maxTime;
      mesh.scale.setScalar(t.radius * (0.35 + prog * 0.65));
      (mesh.material as THREE.MeshBasicMaterial).opacity = 0.35 + prog * 0.55;

      if (t.timer <= 0) {
        t.active = false;
        mesh.visible = false;
        const gy = sampleGroundHeight(t.x, t.z).height;
        this.spawnDustBurst(t.x, gy + 0.35, t.z, 16, t.colorHex);
        this.boostNearbyTrees(t.x, t.z, 9.0, 0.95);
        this.triggerShake(0.18, 0.18);
        gameAudio.playLand(false);
        const dP = Math.hypot(this.playerPos.x - t.x, this.playerPos.z - t.z);
        if (this.phase === 'playing' && dP < t.radius && this.playerPos.y < gy + 1.1) {
          const kx = dP > 0.01 ? (this.playerPos.x - t.x) / dP : 1;
          const kz = dP > 0.01 ? (this.playerPos.z - t.z) / dP : 0;
          this.hurtPlayer(kx, kz);
        }
      }
    }

    // Ranged Monster Projectiles (Wraith arcane bolts & Ember fireballs)
    let bDirty = false;
    let bColDirty = false;
    for (let i = 0; i < this.bossProjectiles.length; i++) {
      const p = this.bossProjectiles[i];
      if (!p.active) continue;
      bDirty = true;
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      const gh = sampleGroundHeight(p.x, p.z).height;
      p.y = gh + 0.85;

      const dP = Math.hypot(this.playerPos.x - p.x, this.playerPos.z - p.z);
      let hit = false;
      if (this.phase === 'playing' && dP < 0.68 * p.scale && Math.abs(this.playerPos.y - gh) < 1.55) {
        const kx = dP > 0.01 ? (this.playerPos.x - p.x) / dP : 1;
        const kz = dP > 0.01 ? (this.playerPos.z - p.z) / dP : 0;
        this.hurtPlayer(kx, kz);
        hit = true;
      }

      if (!hit) {
        for (const obs of this.world.obstacles) {
          if (Math.hypot(obs.x - p.x, obs.z - p.z) < obs.radius + 0.25) {
            this.spawnDustBurst(p.x, p.y, p.z, 5, p.colorHex);
            hit = true;
            break;
          }
        }
      }

      if (hit || p.life <= 0 || Math.hypot(p.x, p.z) > WORLD_PLAYABLE_RADIUS + 4) {
        p.active = false;
        _dummyObj.position.set(0, -50, 0);
        _dummyObj.scale.setScalar(0);
        _dummyObj.updateMatrix();
        this.bossSystem.bossProjMesh.setMatrixAt(i, _dummyObj.matrix);
      } else {
        _dummyObj.position.set(p.x, p.y, p.z);
        _dummyObj.rotation.set(elapsed * 5, elapsed * 6, 0);
        _dummyObj.scale.setScalar(p.scale);
        _dummyObj.updateMatrix();
        this.bossSystem.bossProjMesh.setMatrixAt(i, _dummyObj.matrix);
        _tmpColor.setHex(p.colorHex);
        this.bossSystem.bossProjMesh.setColorAt(i, _tmpColor);
        bColDirty = true;
      }
    }
    if (bDirty) this.bossSystem.bossProjMesh.instanceMatrix.needsUpdate = true;
    if (bColDirty && this.bossSystem.bossProjMesh.instanceColor) {
      this.bossSystem.bossProjMesh.instanceColor.needsUpdate = true;
    }
  }

  private stepMonsters(dt: number, elapsed: number) {
    this.bossSystem.rootGroup.visible = true;
    this.bossSystem.bossProjMesh.visible = true;
    this.stepOpenWorldEnemyAttacks(dt, elapsed);

    for (const m of this.world.monsters) {
      if (!m.alive) {
        m.respawnTimer -= dt;
        if (m.respawnTimer <= 0) {
          m.alive = true;
          m.hp = m.maxHp;
          m.x = m.homeX;
          m.z = m.homeZ;
          m.vx = 0;
          m.vz = 0;
          m.turnVel = 0;
          m.wanderX = m.homeX;
          m.wanderZ = m.homeZ;
          m.patrolWaitTimer = 0.5;
          m.roarTimer = 0;
          m.windupTimer = 0;
          m.lungeTimer = 0;
          m.wasChasing = false;
          m.stunTimer = 0;
          m.slowTimer = 0;
          m.alertTimer = 0;
          m.specialCooldown = 1.2;
          m.guardTimer = 0;
          m.root.visible = true;
        }
        continue;
      }

      if (m.hitFlashTimer > 0) m.hitFlashTimer = Math.max(0, m.hitFlashTimer - dt);
      if (m.stunTimer > 0) m.stunTimer = Math.max(0, m.stunTimer - dt);
      if (m.slowTimer > 0) m.slowTimer = Math.max(0, m.slowTimer - dt);
      if (m.attackCooldown > 0) m.attackCooldown = Math.max(0, m.attackCooldown - dt);
      if (m.alertTimer > 0) m.alertTimer = Math.max(0, m.alertTimer - dt);
      if (m.specialCooldown > 0) m.specialCooldown = Math.max(0, m.specialCooldown - dt);
      if (m.guardTimer > 0) m.guardTimer = Math.max(0, m.guardTimer - dt);
      if (m.roarTimer > 0) m.roarTimer = Math.max(0, m.roarTimer - dt);

      const flashColor =
        m.hitFlashTimer > 0
          ? 0xffffff
          : m.stunTimer > 0
          ? 0x22d3ee
          : m.windupTimer > 0
          ? 0xff5a1f
          : m.slowTimer > 0
          ? 0x8b5cf6
          : 0x000000;
      m.meshes.forEach((mesh) => {
        const mat = mesh.material as THREE.MeshToonMaterial;
        if (mat.emissive) {
          mat.emissive.setHex(flashColor);
        }
      });

      m.x += m.vx * dt;
      m.z += m.vz * dt;
      m.vx *= Math.exp(-9 * dt);
      m.vz *= Math.exp(-9 * dt);

      const dxP = this.playerPos.x - m.x;
      const dzP = this.playerPos.z - m.z;
      const distP = Math.hypot(dxP, dzP);

      const speedMul = m.stunTimer > 0 ? 0 : m.slowTimer > 0 ? 0.45 : 1.0;
      const stageBoost = 1 + (this.stageIndex - 1) * 0.08;
      const directDetect = distP < m.aggroRange;
      const packDetect = m.alertTimer > 0 && distP < m.aggroRange * 1.65;
      const chasing = this.phase === 'playing' && (directDetect || packDetect);

      // Alert & roar stance when spotting the hero
      if (chasing && !m.wasChasing && m.stunTimer <= 0) {
        m.roarTimer = 0.42;
        m.patrolWaitTimer = 0;
        m.body.position.y = 0.26;
        this.spawnDustBurst(m.x, m.y + 0.35, m.z, 5, 0xff9f43);
        for (const ally of this.world.monsters) {
          if (ally === m || !ally.alive) continue;
          if (Math.hypot(ally.x - m.x, ally.z - m.z) < 10.5) {
            ally.alertTimer = Math.max(ally.alertTimer, 4.5);
          }
        }
      }
      m.wasChasing = chasing;

      if (m.glowCore) {
        const coreSpeed = chasing || m.windupTimer > 0 ? 6.5 : 2.2;
        m.glowCore.rotation.y = elapsed * coreSpeed + m.phase;
        m.glowCore.rotation.x = elapsed * 1.8;
        const cScale = 1 + Math.sin(elapsed * coreSpeed + m.phase) * (m.windupTimer > 0 ? 0.28 : 0.12);
        m.glowCore.scale.setScalar(cScale);
      }

      let desiredYaw = m.yaw;
      let turnSpeed = 9.0;
      let isMovingThisFrame = false;

      if (speedMul > 0) {
        if (m.windupTimer > 0) {
          m.windupTimer = Math.max(0, m.windupTimer - dt);
          desiredYaw = Math.atan2(m.lungeDirX, m.lungeDirZ);
          turnSpeed = 16.0;
          if (m.windupTimer <= 0) {
            m.lungeTimer = 0.28;
            this.spawnDustBurst(m.x, m.y + 0.3, m.z, 6, 0xff7b24);
            if (m.kind === 'golem') {
              this.boostNearbyTrees(m.x, m.z, 8.5, 0.85);
            }
          }
        } else if (m.lungeTimer > 0) {
          m.lungeTimer = Math.max(0, m.lungeTimer - dt);
          const lungeSpeed = m.speed * 2.55 * speedMul * stageBoost;
          m.x += m.lungeDirX * lungeSpeed * dt;
          m.z += m.lungeDirZ * lungeSpeed * dt;
          desiredYaw = Math.atan2(m.lungeDirX, m.lungeDirZ);
          turnSpeed = 16.0;
          isMovingThisFrame = true;
          if (m.kind === 'ember' && Math.random() < 0.45) {
            this.spawnDustBurst(m.x, m.y + 0.2, m.z, 1, 0xff6b1a);
          }
        } else if (m.roarTimer > 0.12) {
          desiredYaw = Math.atan2(dxP, dzP);
          turnSpeed = 11.0;
        } else if (chasing && distP > 0.05) {
          const nx = dxP / distP;
          const nz = dzP / distP;
          const perpX = -nz * m.strafeDir;
          const perpZ = nx * m.strafeDir;

          if (m.kind === 'wraith') {
            if (distP < 3.6 && m.specialCooldown <= 0) {
              m.specialCooldown = 4.2;
              this.spawnDustBurst(m.x, m.y + 0.8, m.z, 10, 0x38e8ff);
              m.x += -nx * 3.4 + perpX * 2.6;
              m.z += -nz * 3.4 + perpZ * 2.6;
              m.strafeDir = m.strafeDir === 1 ? -1 : 1;
              this.spawnDustBurst(m.x, m.y + 0.8, m.z, 10, 0x38e8ff);
            } else if (distP > 4.2 && distP < 14.0 && m.attackCooldown <= 0) {
              m.attackCooldown = 2.45;
              m.windupTimer = 0.22;
              m.lungeDirX = nx;
              m.lungeDirZ = nz;
              this.spawnBossProjectile(
                m.x + nx * 0.8,
                m.y + 0.95,
                m.z + nz * 0.8,
                nx * 10.5 * stageBoost,
                nz * 10.5 * stageBoost,
                1.65,
                0.78,
                0x38e8ff
              );
            } else if (distP < 5.2) {
              m.x += (-nx * 0.65 + perpX * 0.7) * m.speed * speedMul * dt;
              m.z += (-nz * 0.65 + perpZ * 0.7) * m.speed * speedMul * dt;
              desiredYaw = Math.atan2(nx, nz);
              isMovingThisFrame = true;
            } else {
              const mx = nx * 0.72 + perpX * 0.55;
              const mz = nz * 0.72 + perpZ * 0.55;
              m.x += mx * m.speed * speedMul * stageBoost * dt;
              m.z += mz * m.speed * speedMul * stageBoost * dt;
              desiredYaw = Math.atan2(nx, nz);
              isMovingThisFrame = true;
            }
          } else if (m.kind === 'ember') {
            if (distP > 5.0 && distP < 13.0 && m.specialCooldown <= 0) {
              m.specialCooldown = 3.2;
              this.spawnDustBurst(m.x + nx * 0.5, m.y + 1.0, m.z + nz * 0.5, 5, 0xff5500);
              this.spawnBossProjectile(
                m.x + nx * 0.8,
                m.y + 0.9,
                m.z + nz * 0.8,
                nx * 12.2 * stageBoost,
                nz * 12.2 * stageBoost,
                1.45,
                0.85,
                0xff6b1a
              );
            } else if (distP < 4.2 && m.attackCooldown <= 0) {
              m.windupTimer = 0.36;
              m.lungeDirX = nx;
              m.lungeDirZ = nz;
              m.attackCooldown = 2.0;
            } else {
              m.x += (nx * 0.9 + perpX * 0.25) * m.speed * speedMul * stageBoost * dt;
              m.z += (nz * 0.9 + perpZ * 0.25) * m.speed * speedMul * stageBoost * dt;
              desiredYaw = Math.atan2(nx, nz);
              isMovingThisFrame = true;
            }
          } else if (m.kind === 'golem') {
            if (distP < 5.0 && m.specialCooldown <= 0) {
              m.specialCooldown = 4.6;
              m.windupTimer = 0.55;
              m.lungeDirX = nx;
              m.lungeDirZ = nz;
              this.spawnTelegraph(this.playerPos.x, this.playerPos.z, 2.35, 1.05, 0x52f2ff);
            } else if (distP < 3.6 && m.attackCooldown <= 0) {
              m.windupTimer = 0.48;
              m.lungeDirX = nx;
              m.lungeDirZ = nz;
              m.attackCooldown = 2.4;
            } else {
              m.x += nx * m.speed * speedMul * stageBoost * dt;
              m.z += nz * m.speed * speedMul * stageBoost * dt;
              desiredYaw = Math.atan2(nx, nz);
              turnSpeed = 6.5;
              isMovingThisFrame = true;
            }
          } else if (m.kind === 'beetle') {
            if (distP < 4.4 && m.attackCooldown <= 0) {
              m.windupTimer = 0.32;
              m.lungeDirX = nx;
              m.lungeDirZ = nz;
              m.attackCooldown = 1.95;
              m.strafeDir = m.strafeDir === 1 ? -1 : 1;
            } else {
              const flankWeight = distP > 3.0 ? 0.58 : 0.2;
              const mx = nx * 0.82 + perpX * flankWeight;
              const mz = nz * 0.82 + perpZ * flankWeight;
              m.x += mx * m.speed * speedMul * stageBoost * dt;
              m.z += mz * m.speed * speedMul * stageBoost * dt;
              desiredYaw = Math.atan2(mx, mz);
              turnSpeed = 12.0;
              isMovingThisFrame = true;
            }
          } else if (m.kind === 'spirit') {
            if (distP < 3.8 && m.specialCooldown <= 0) {
              m.specialCooldown = 3.8;
              this.spawnDustBurst(m.x, m.y + 0.9, m.z, 10, 0x67e8f9);
              m.x += -nx * 3.0 + perpX * 2.8;
              m.z += -nz * 3.0 + perpZ * 2.8;
              m.strafeDir = m.strafeDir === 1 ? -1 : 1;
              this.spawnDustBurst(m.x, m.y + 0.9, m.z, 10, 0xc084fc);
            } else if (distP > 4.0 && distP < 15.0 && m.attackCooldown <= 0) {
              m.attackCooldown = 2.25;
              m.windupTimer = 0.2;
              m.lungeDirX = nx;
              m.lungeDirZ = nz;
              this.spawnBossProjectile(
                m.x + nx * 0.7,
                m.y + 1.0,
                m.z + nz * 0.7,
                nx * 11.2 * stageBoost,
                nz * 11.2 * stageBoost,
                1.6,
                0.76,
                0x67e8f9
              );
            } else {
              const mx = nx * 0.6 + perpX * 0.75;
              const mz = nz * 0.6 + perpZ * 0.75;
              m.x += mx * m.speed * speedMul * stageBoost * dt;
              m.z += mz * m.speed * speedMul * stageBoost * dt;
              desiredYaw = Math.atan2(nx, nz);
              isMovingThisFrame = true;
            }
          } else if (m.kind === 'void_knight') {
            // Reactive shield guard when player swings or casts nearby
            if (this.attackSwingTimer > 0 && distP < 12.0 && m.guardTimer <= 0) {
              m.guardTimer = 1.45;
            }
            if (distP > 4.2 && distP < 11.5 && m.specialCooldown <= 0) {
              m.specialCooldown = 4.5;
              m.guardTimer = 1.8;
              this.spawnTelegraph(this.playerPos.x, this.playerPos.z, 2.2, 1.05, 0xa855f7);
            } else if (distP < 4.5 && m.attackCooldown <= 0) {
              m.windupTimer = 0.42;
              m.lungeDirX = nx;
              m.lungeDirZ = nz;
              m.attackCooldown = 2.25;
              m.guardTimer = 0;
            } else {
              m.x += (nx * 0.9 + perpX * 0.2) * m.speed * speedMul * stageBoost * dt;
              m.z += (nz * 0.9 + perpZ * 0.2) * m.speed * speedMul * stageBoost * dt;
              desiredYaw = Math.atan2(nx, nz);
              isMovingThisFrame = true;
            }
          } else if (m.kind === 'lightning_beast') {
            if (distP < 6.5 && m.specialCooldown <= 0) {
              m.specialCooldown = 3.8;
              this.spawnTelegraph(this.playerPos.x, this.playerPos.z, 2.0, 0.9, 0xfff066);
              if (distP < 4.4) {
                this.spawnLightningArc(
                  m.x,
                  m.y + 0.9,
                  m.z,
                  this.playerPos.x,
                  this.playerPos.y + 0.9,
                  this.playerPos.z
                );
              }
            } else if (distP < 5.0 && m.attackCooldown <= 0) {
              m.windupTimer = 0.26;
              m.lungeDirX = nx;
              m.lungeDirZ = nz;
              m.attackCooldown = 1.75;
              m.strafeDir = m.strafeDir === 1 ? -1 : 1;
            } else {
              const mx = nx * 0.85 + perpX * 0.52;
              const mz = nz * 0.85 + perpZ * 0.52;
              m.x += mx * m.speed * speedMul * stageBoost * dt;
              m.z += mz * m.speed * speedMul * stageBoost * dt;
              desiredYaw = Math.atan2(mx, mz);
              turnSpeed = 13.0;
              isMovingThisFrame = true;
            }
          } else {
            if (distP < 3.9 && m.attackCooldown <= 0) {
              m.windupTimer = 0.4;
              m.lungeDirX = nx;
              m.lungeDirZ = nz;
              m.attackCooldown = 2.15;
            } else {
              m.x += nx * m.speed * speedMul * stageBoost * dt;
              m.z += nz * m.speed * speedMul * stageBoost * dt;
              desiredYaw = Math.atan2(nx, nz);
              isMovingThisFrame = true;
            }
          }
        } else {
          // Natural idle patrol: walk smoothly to a random territory point, pause, and scan surroundings
          if (m.patrolWaitTimer > 0) {
            m.patrolWaitTimer = Math.max(0, m.patrolWaitTimer - dt);
            if (m.patrolWaitTimer <= 0) {
              const ang = Math.random() * Math.PI * 2;
              const distR = m.patrolRadius * (0.35 + Math.random() * 0.55);
              m.wanderX = m.homeX + Math.cos(ang) * distR;
              m.wanderZ = m.homeZ + Math.sin(ang) * distR;
            }
          } else {
            const dxW = m.wanderX - m.x;
            const dzW = m.wanderZ - m.z;
            const distW = Math.hypot(dxW, dzW);
            if (distW > 0.45) {
              const nx = dxW / distW;
              const nz = dzW / distW;
              m.x += nx * (m.speed * 0.5 * speedMul) * dt;
              m.z += nz * (m.speed * 0.5 * speedMul) * dt;
              desiredYaw = Math.atan2(nx, nz);
              turnSpeed = 5.5;
              isMovingThisFrame = true;
            } else {
              m.patrolWaitTimer = 1.4 + Math.random() * 2.2;
            }
          }
        }
      }

      // Smooth exponential turning & banking velocity
      const yawDelta = angleDiff(m.yaw, desiredYaw);
      m.yaw = dampAngle(m.yaw, desiredYaw, turnSpeed, dt);
      m.turnVel = THREE.MathUtils.damp(m.turnVel, THREE.MathUtils.clamp(yawDelta, -0.8, 0.8), 10, dt);

      // Monster-to-monster separation so packs fan out realistically
      for (const other of this.world.monsters) {
        if (other === m || !other.alive) continue;
        const sdx = m.x - other.x;
        const sdz = m.z - other.z;
        const sd = Math.hypot(sdx, sdz);
        const minSep = m.radius + other.radius + 0.45;
        if (sd < minSep && sd > 0.001) {
          const push = ((minSep - sd) / sd) * 0.5;
          m.x += sdx * push;
          m.z += sdz * push;
        }
      }

      // World obstacle avoidance so monsters never clip or get trapped on trees/walls
      for (const obs of this.world.obstacles) {
        const odx = m.x - obs.x;
        const odz = m.z - obs.z;
        const od = Math.hypot(odx, odz);
        const minD = m.radius + obs.radius;
        if (od < minD && od > 0.001) {
          const push = (minD - od) / od;
          m.x += odx * push;
          m.z += odz * push;
        }
      }

      const rClamp = Math.hypot(m.x, m.z);
      if (rClamp > WORLD_PLAYABLE_RADIUS - 1.0) {
        const sc = (WORLD_PLAYABLE_RADIUS - 1.0) / rClamp;
        m.x *= sc;
        m.z *= sc;
      }

      const g = sampleGroundHeight(m.x, m.z);
      m.y = THREE.MathUtils.damp(m.y, g.height, 14, dt);
      const stunJitterX = m.stunTimer > 0 ? (Math.random() - 0.5) * 0.1 : 0;
      const stunJitterZ = m.stunTimer > 0 ? (Math.random() - 0.5) * 0.1 : 0;
      m.root.position.set(m.x + stunJitterX, m.y, m.z + stunJitterZ);
      m.root.rotation.y = m.yaw;

      if (m.stunTimer <= 0) {
        // Articulated head tracking (tracks hero during combat, scans around when idle/patrolling)
        if (m.headGroup) {
          let targetHeadYaw = 0;
          let targetHeadPitch = 0;
          if (chasing) {
            targetHeadYaw = THREE.MathUtils.clamp(
              angleDiff(m.yaw, Math.atan2(dxP, dzP)),
              -0.65,
              0.65
            );
            targetHeadPitch = m.roarTimer > 0 ? -0.26 : -0.05;
          } else if (m.patrolWaitTimer > 0) {
            targetHeadYaw = Math.sin(elapsed * 1.4 + m.phase) * 0.42;
            targetHeadPitch = Math.cos(elapsed * 1.1 + m.phase) * 0.08;
          } else {
            targetHeadYaw = Math.sin(elapsed * 2.1 + m.phase) * 0.1;
          }
          m.headGroup.rotation.y = THREE.MathUtils.damp(m.headGroup.rotation.y, targetHeadYaw, 8, dt);
          m.headGroup.rotation.x = THREE.MathUtils.damp(m.headGroup.rotation.x, targetHeadPitch, 8, dt);
        }

        // Smooth body banking & forward pursuit lean
        const targetLeanX =
          m.windupTimer > 0
            ? -0.18
            : m.lungeTimer > 0
            ? 0.24
            : chasing && isMovingThisFrame
            ? 0.1
            : 0;
        const targetBankZ = -m.turnVel * 0.3;

        if (m.kind === 'slime') {
          if (m.windupTimer > 0) {
            m.body.scale.set(1.25, 0.72, 1.25);
            m.body.position.y = THREE.MathUtils.damp(m.body.position.y, 0, 14, dt);
          } else if (m.lungeTimer > 0) {
            m.body.scale.set(0.84, 1.28, 0.84);
            m.body.position.y = THREE.MathUtils.damp(m.body.position.y, 0.35, 16, dt);
          } else {
            const freq = isMovingThisFrame ? 6.8 * speedMul : 3.2;
            const sq = 1 + Math.sin(elapsed * freq + m.phase) * (isMovingThisFrame ? 0.18 : 0.08);
            m.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
            const targetY = isMovingThisFrame
              ? Math.max(0, Math.sin(elapsed * freq + m.phase)) * 0.24
              : 0;
            m.body.position.y = THREE.MathUtils.damp(m.body.position.y, targetY, 12, dt);
          }
          m.body.rotation.x = THREE.MathUtils.damp(m.body.rotation.x, targetLeanX, 10, dt);
          m.body.rotation.z = THREE.MathUtils.damp(m.body.rotation.z, targetBankZ, 10, dt);
        } else if (m.kind === 'golem') {
          const swingTarget =
            m.windupTimer > 0
              ? -1.35
              : m.lungeTimer > 0
              ? 0.85
              : isMovingThisFrame
              ? Math.sin(elapsed * 4.5 * speedMul + m.phase) * (chasing ? 0.55 : 0.28)
              : Math.sin(elapsed * 1.8 + m.phase) * 0.06;
          if (m.parts[0] && m.parts[1]) {
            m.parts[0].rotation.x = THREE.MathUtils.damp(m.parts[0].rotation.x, swingTarget, 12, dt);
            m.parts[1].rotation.x = THREE.MathUtils.damp(
              m.parts[1].rotation.x,
              m.windupTimer > 0 || m.lungeTimer > 0 ? swingTarget : -swingTarget,
              12,
              dt
            );
          }
          const targetY =
            m.windupTimer > 0
              ? 0.12
              : isMovingThisFrame
              ? Math.abs(Math.sin(elapsed * 4.5 * speedMul + m.phase)) * 0.08
              : 0;
          m.body.position.y = THREE.MathUtils.damp(m.body.position.y, targetY, 10, dt);
          m.body.rotation.x = THREE.MathUtils.damp(m.body.rotation.x, targetLeanX, 9, dt);
          m.body.rotation.z = THREE.MathUtils.damp(m.body.rotation.z, targetBankZ, 9, dt);
        } else if (m.kind === 'beetle') {
          const legRate = isMovingThisFrame ? 20 * speedMul : 6;
          const legAmp = isMovingThisFrame ? 0.22 : 0.05;
          const buzz = Math.sin(elapsed * legRate + m.phase) * legAmp;
          for (let i = 0; i < Math.min(6, m.parts.length); i++) {
            m.parts[i].rotation.z = i % 2 === 0 ? buzz : -buzz;
          }
          if (m.parts[6] && m.parts[7]) {
            const openAngle =
              m.windupTimer > 0 || m.lungeTimer > 0
                ? 0.42 + Math.sin(elapsed * 32) * 0.12
                : chasing
                ? 0.16
                : 0.0;
            m.parts[6].rotation.y = THREE.MathUtils.damp(m.parts[6].rotation.y, openAngle, 12, dt);
            m.parts[7].rotation.y = THREE.MathUtils.damp(m.parts[7].rotation.y, -openAngle, 12, dt);
          }
          // Articulated mandible pinchers (parts[8], parts[9])
          if (m.parts[8] && m.parts[9]) {
            const pinch = chasing
              ? 0.18 + Math.sin(elapsed * 14 + m.phase) * 0.14
              : Math.sin(elapsed * 3 + m.phase) * 0.04;
            m.parts[8].rotation.y = pinch;
            m.parts[9].rotation.y = -pinch;
          }
          m.body.rotation.x = THREE.MathUtils.damp(m.body.rotation.x, targetLeanX, 12, dt);
          m.body.rotation.z = THREE.MathUtils.damp(m.body.rotation.z, targetBankZ, 12, dt);
        } else if (m.kind === 'wraith') {
          const hoverY = 0.24 + Math.sin(elapsed * 3.6 + m.phase) * 0.14;
          m.body.position.y = THREE.MathUtils.damp(m.body.position.y, hoverY, 10, dt);
          m.body.rotation.z = THREE.MathUtils.damp(
            m.body.rotation.z,
            targetBankZ + Math.sin(elapsed * 2.5 + m.phase) * 0.08,
            9,
            dt
          );
          m.body.rotation.x = THREE.MathUtils.damp(m.body.rotation.x, targetLeanX, 9, dt);
          if (m.parts[0] && m.parts[1]) {
            m.parts[0].position.y = 1.18 + Math.sin(elapsed * 4.5 + m.phase) * 0.16;
            m.parts[1].position.y = 1.18 - Math.sin(elapsed * 4.5 + m.phase) * 0.16;
            m.parts[0].rotation.y = elapsed * 1.4;
            m.parts[1].rotation.y = -elapsed * 1.4;
          }
          if (m.parts[2]) {
            m.parts[2].rotation.x = Math.sin(elapsed * 6.5 + m.phase) * 0.18;
          }
        } else if (m.kind === 'ember') {
          const armSwing =
            m.windupTimer > 0
              ? -1.6
              : m.lungeTimer > 0
              ? 0.95
              : isMovingThisFrame
              ? Math.sin(elapsed * 6.2 * speedMul + m.phase) * (chasing ? 0.65 : 0.35)
              : Math.sin(elapsed * 2.4 + m.phase) * 0.08;
          if (m.parts[0] && m.parts[1]) {
            m.parts[0].rotation.x = THREE.MathUtils.damp(m.parts[0].rotation.x, armSwing, 12, dt);
            m.parts[1].rotation.x = THREE.MathUtils.damp(
              m.parts[1].rotation.x,
              m.windupTimer > 0 || m.lungeTimer > 0 ? armSwing : -armSwing,
              12,
              dt
            );
          }
          if (m.parts[2] && m.parts[3]) {
            const legTarget = isMovingThisFrame ? -armSwing * 0.7 : 0;
            m.parts[2].rotation.x = THREE.MathUtils.damp(m.parts[2].rotation.x, legTarget, 12, dt);
            m.parts[3].rotation.x = THREE.MathUtils.damp(m.parts[3].rotation.x, -legTarget, 12, dt);
          }
          // Fiery tail whip (parts[4])
          if (m.parts[4]) {
            m.parts[4].rotation.y = Math.sin(elapsed * (chasing ? 9 : 4) + m.phase) * 0.35;
          }
          m.body.rotation.x = THREE.MathUtils.damp(m.body.rotation.x, targetLeanX, 10, dt);
          m.body.rotation.z = THREE.MathUtils.damp(m.body.rotation.z, targetBankZ, 10, dt);
        } else if (m.kind === 'spirit') {
          m.body.position.y = THREE.MathUtils.damp(
            m.body.position.y,
            0.3 + Math.sin(elapsed * 4.0 + m.phase) * 0.16,
            10,
            dt
          );
          m.body.rotation.z = THREE.MathUtils.damp(
            m.body.rotation.z,
            targetBankZ + Math.sin(elapsed * 2.8 + m.phase) * 0.08,
            9,
            dt
          );
          m.body.rotation.x = THREE.MathUtils.damp(m.body.rotation.x, targetLeanX, 9, dt);
          if (m.parts[0] && m.parts[1]) {
            m.parts[0].position.y = 1.2 + Math.sin(elapsed * 5.0 + m.phase) * 0.18;
            m.parts[1].position.y = 1.2 - Math.sin(elapsed * 5.0 + m.phase) * 0.18;
            m.parts[0].rotation.y = elapsed * 2.0;
            m.parts[1].rotation.y = -elapsed * 2.0;
          }
          if (m.parts[2]) {
            m.parts[2].rotation.x = Math.sin(elapsed * 7.0 + m.phase) * 0.22;
          }
        } else if (m.kind === 'void_knight') {
          const swing = isMovingThisFrame
            ? Math.sin(elapsed * 5.2 * speedMul + m.phase) * (chasing ? 0.55 : 0.28)
            : Math.sin(elapsed * 2.2 + m.phase) * 0.05;
          if (m.parts[0]) {
            m.parts[0].rotation.x = THREE.MathUtils.damp(
              m.parts[0].rotation.x,
              m.guardTimer > 0 ? -1.15 : -0.35 + swing * 0.4,
              12,
              dt
            );
            m.parts[0].rotation.y = THREE.MathUtils.damp(
              m.parts[0].rotation.y,
              m.guardTimer > 0 ? 0.55 : 0,
              12,
              dt
            );
          }
          if (m.parts[1]) {
            const swordX =
              m.windupTimer > 0 ? -1.65 : m.lungeTimer > 0 ? 0.95 : -0.25 - swing * 0.5;
            m.parts[1].rotation.x = THREE.MathUtils.damp(m.parts[1].rotation.x, swordX, 14, dt);
          }
          if (m.parts[2]) {
            m.parts[2].rotation.x = 0.2 + Math.sin(elapsed * 5.0 + m.phase) * 0.14;
          }
          if (m.parts[3] && m.parts[4]) {
            m.parts[3].rotation.x = THREE.MathUtils.damp(m.parts[3].rotation.x, swing, 12, dt);
            m.parts[4].rotation.x = THREE.MathUtils.damp(m.parts[4].rotation.x, -swing, 12, dt);
          }
          m.body.rotation.x = THREE.MathUtils.damp(m.body.rotation.x, targetLeanX, 10, dt);
          m.body.rotation.z = THREE.MathUtils.damp(m.body.rotation.z, targetBankZ, 10, dt);
        } else if (m.kind === 'lightning_beast') {
          const gallop = isMovingThisFrame
            ? Math.sin(elapsed * 14 * speedMul + m.phase) * (chasing ? 0.68 : 0.36)
            : Math.sin(elapsed * 3.0 + m.phase) * 0.06;
          if (m.parts.length >= 4) {
            m.parts[0].rotation.x = THREE.MathUtils.damp(m.parts[0].rotation.x, gallop, 14, dt);
            m.parts[1].rotation.x = THREE.MathUtils.damp(m.parts[1].rotation.x, gallop, 14, dt);
            m.parts[2].rotation.x = THREE.MathUtils.damp(m.parts[2].rotation.x, -gallop, 14, dt);
            m.parts[3].rotation.x = THREE.MathUtils.damp(m.parts[3].rotation.x, -gallop, 14, dt);
          }
          if (m.parts[4]) {
            m.parts[4].rotation.y = Math.sin(elapsed * 12 + m.phase) * 0.42;
          }
          if (m.parts[5]) {
            m.parts[5].scale.setScalar(1 + Math.sin(elapsed * 22 + m.phase) * 0.18);
          }
          const gallopY = isMovingThisFrame
            ? Math.abs(Math.sin(elapsed * 14 * speedMul + m.phase)) * 0.14
            : 0;
          m.body.position.y = THREE.MathUtils.damp(m.body.position.y, gallopY, 12, dt);
          m.body.rotation.x = THREE.MathUtils.damp(m.body.rotation.x, targetLeanX, 12, dt);
          m.body.rotation.z = THREE.MathUtils.damp(m.body.rotation.z, targetBankZ, 12, dt);
        }
      }

      if (
        this.phase === 'playing' &&
        m.stunTimer <= 0 &&
        this.invulnTimer <= 0 &&
        distP < m.radius + 0.45 &&
        Math.abs(this.playerPos.y - m.y) < 1.3
      ) {
        const kx = distP > 0.01 ? dxP / distP : 1;
        const kz = distP > 0.01 ? dzP / distP : 0;
        this.hurtPlayer(kx, kz);
      }
    }
  }

  private stepProjectiles(dt: number) {
    let orbDirty = false;
    let orbColorDirty = false;
    let arrowDirty = false;
    let arrowColorDirty = false;

    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (!p.active) continue;

      p.life -= dt;

      if (p.homing) {
        let targetX = p.x;
        let targetZ = p.z;
        let hasTarget = false;

        if (this.realm !== 'archipelago' && this.activeBoss && this.activeBoss.hp > 0) {
          targetX = this.activeBoss.x;
          targetZ = this.activeBoss.z;
          hasTarget = Math.hypot(targetX - p.x, targetZ - p.z) < 16;
        } else {
          let bestD = 7.5;
          for (const m of this.world.monsters) {
            if (!m.alive) continue;
            const d = Math.hypot(m.x - p.x, m.z - p.z);
            if (d < bestD) {
              bestD = d;
              targetX = m.x;
              targetZ = m.z;
              hasTarget = true;
            }
          }
        }

        if (hasTarget) {
          const d = Math.hypot(targetX - p.x, targetZ - p.z) || 1;
          const curSpeed = Math.hypot(p.vx, p.vz) || 15;
          const tx = ((targetX - p.x) / d) * curSpeed;
          const tz = ((targetZ - p.z) / d) * curSpeed;
          p.vx = THREE.MathUtils.lerp(p.vx, tx, Math.min(1, 5.5 * dt));
          p.vz = THREE.MathUtils.lerp(p.vz, tz, Math.min(1, 5.5 * dt));
        }
      }

      p.x += p.vx * dt;
      p.z += p.vz * dt;

      const srcHero: HeroId =
        p.kind === 'arrow'
          ? 'archer'
          : p.kind === 'magic'
          ? 'mage'
          : p.kind === 'blade'
          ? 'knight'
          : 'robot';

      let hitSomething = false;

      if (this.realm !== 'archipelago' && this.activeBoss && this.activeBoss.hp > 0) {
        const b = this.activeBoss;
        if (b.state !== 'blink' && Math.hypot(b.x - p.x, b.z - p.z) < 2.25) {
          if (p.kind === 'electric') {
            this.spawnLightningArc(
              this.playerPos.x,
              this.playerPos.y + 0.95,
              this.playerPos.z,
              b.x,
              b.y + 1.8,
              b.z
            );
          }
          if (p.splashRadius > 0) {
            this.spawnDustBurst(p.x, p.y, p.z, 10, 0x4df0ff);
          }
          this.damageBoss(p.damage, srcHero);
          hitSomething = true;
        }
      } else {
        for (const u of this.world.breakables) {
          if (u.broken) continue;
          if (Math.hypot(u.x - p.x, u.z - p.z) < 0.85) {
            this.shatterUrnsInRadius(u.x, u.z, 0.9);
            hitSomething = true;
            break;
          }
        }

        if (!hitSomething) {
          for (const m of this.world.monsters) {
            if (!m.alive) continue;
            const dx = m.x - p.x;
            const dz = m.z - p.z;
            if (Math.hypot(dx, dz) < m.radius + 0.5) {
              const d = Math.hypot(dx, dz) || 1;
              m.vx += (dx / d) * 6.5;
              m.vz += (dz / d) * 6.5;

              if (p.kind === 'magic') {
                m.slowTimer = Math.max(m.slowTimer, 2.0);
              } else if (p.kind === 'electric') {
                m.stunTimer = Math.max(m.stunTimer, 0.7);
                this.spawnLightningArc(
                  this.playerPos.x,
                  this.playerPos.y + 0.95,
                  this.playerPos.z,
                  m.x,
                  m.y + 0.55,
                  m.z
                );
              }

              this.damageMonster(m, p.damage, srcHero);

              if (p.splashRadius > 0) {
                this.spawnDustBurst(p.x, p.y, p.z, 9, 0x4df0ff);
                for (const other of this.world.monsters) {
                if (other === m || !other.alive) continue;
                if (Math.hypot(other.x - p.x, other.z - p.z) < p.splashRadius) {
                  other.slowTimer = Math.max(other.slowTimer, 2.0);
                  this.damageMonster(other, 1, 'mage');
                }
              }
            }

            if (p.chainCount > 0) {
              let chained = 0;
              let prevX = m.x;
              let prevY = m.y + 0.55;
              let prevZ = m.z;
              for (const other of this.world.monsters) {
                if (other === m || !other.alive) continue;
                if (Math.hypot(other.x - prevX, other.z - prevZ) < 6.4) {
                  other.stunTimer = Math.max(other.stunTimer, 0.65);
                  this.spawnLightningArc(prevX, prevY, prevZ, other.x, other.y + 0.55, other.z);
                  this.damageMonster(other, 1, 'robot');
                  prevX = other.x;
                  prevY = other.y + 0.55;
                  prevZ = other.z;
                  chained += 1;
                  if (chained >= p.chainCount) break;
                }
              }
            }

            hitSomething = true;
            break;
          }
        }
        }
      }

      if (hitSomething || p.life <= 0) {
        p.active = false;
        _dummyObj.position.set(0, -50, 0);
        _dummyObj.scale.setScalar(0);
        _dummyObj.updateMatrix();
        if (p.kind === 'arrow') {
          this.world.arrowMesh.setMatrixAt(i, _dummyObj.matrix);
          arrowDirty = true;
        } else {
          this.world.projectileMesh.setMatrixAt(i, _dummyObj.matrix);
          orbDirty = true;
        }
      } else {
        if ((p.kind === 'magic' || p.kind === 'electric' || p.kind === 'arrow') && Math.random() < 0.35) {
          this.spawnDustBurst(p.x, p.y, p.z, 1, p.colorHex);
        }
        if (p.kind === 'arrow') {
          _dummyObj.position.set(p.x, p.y, p.z);
          _dummyObj.rotation.set(0, Math.atan2(p.vx, p.vz), 0);
          _dummyObj.scale.setScalar(1.0);
          _dummyObj.updateMatrix();
          this.world.arrowMesh.setMatrixAt(i, _dummyObj.matrix);
          _tmpColor.setHex(p.colorHex);
          this.world.arrowMesh.setColorAt(i, _tmpColor);
          arrowDirty = true;
          arrowColorDirty = true;
        } else {
          _dummyObj.position.set(p.x, p.y, p.z);
          _dummyObj.rotation.set(p.life * 8, p.life * 10, 0);
          _dummyObj.scale.set(
            p.kind === 'blade' ? 1.8 : p.splashRadius > 0 ? 1.35 : 1.1,
            p.kind === 'blade' ? 0.5 : p.splashRadius > 0 ? 1.35 : 1.1,
            p.kind === 'blade' ? 1.8 : p.splashRadius > 0 ? 1.35 : 1.1
          );
          _dummyObj.updateMatrix();
          this.world.projectileMesh.setMatrixAt(i, _dummyObj.matrix);
          _tmpColor.setHex(p.colorHex);
          this.world.projectileMesh.setColorAt(i, _tmpColor);
          orbDirty = true;
          orbColorDirty = true;
        }
      }
    }

    if (orbDirty) this.world.projectileMesh.instanceMatrix.needsUpdate = true;
    if (orbColorDirty && this.world.projectileMesh.instanceColor) {
      this.world.projectileMesh.instanceColor.needsUpdate = true;
    }
    if (arrowDirty) this.world.arrowMesh.instanceMatrix.needsUpdate = true;
    if (arrowColorDirty && this.world.arrowMesh.instanceColor) {
      this.world.arrowMesh.instanceColor.needsUpdate = true;
    }
  }

  private stepSimulation(rawDt: number, elapsed: number) {
    let dt = rawDt;
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      dt = rawDt * 0.16;
    }

    if (this.storyBannerTimer > 0) {
      this.storyBannerTimer = Math.max(0, this.storyBannerTimer - rawDt);
      if (this.storyBannerTimer <= 0 && this.portalWarpTimer <= 0) {
        this.storyBanner = null;
        this.pushHud(true);
      }
    }

    // Sword slash arc animation
    if (this.slashAnimTimer > 0) {
      this.slashAnimTimer = Math.max(0, this.slashAnimTimer - dt);
      const t = 1 - this.slashAnimTimer / 0.22;
      this.world.slashMesh.position.set(
        this.playerPos.x,
        this.playerPos.y + 0.72,
        this.playerPos.z
      );
      if (this.whirlwindTimer > 0) {
        this.world.slashMesh.rotation.z += dt * 22;
      } else {
        this.world.slashMesh.rotation.z += dt * 9;
      }
      const slashMat = this.world.slashMesh.material as THREE.MeshBasicMaterial;
      slashMat.opacity = Math.max(0, (1 - t) * 0.95);
      if (this.slashAnimTimer <= 0) {
        this.world.slashMesh.visible = false;
      }
    }

    // Electric lightning arcs flicker decay
    for (let i = 0; i < this.lightningArcs.length; i++) {
      const arc = this.lightningArcs[i];
      if (!arc.active) continue;
      arc.timer -= dt;
      const line = this.world.lightningLines[i];
      if (arc.timer <= 0) {
        arc.active = false;
        line.visible = false;
      } else {
        const attr = line.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let s = 1; s < 5; s++) {
          const t = s / 5;
          attr.setXYZ(
            s,
            THREE.MathUtils.lerp(arc.x1, arc.x2, t) + (Math.random() - 0.5) * 0.36,
            THREE.MathUtils.lerp(arc.y1, arc.y2, t) + (Math.random() - 0.5) * 0.28,
            THREE.MathUtils.lerp(arc.z1, arc.z2, t) + (Math.random() - 0.5) * 0.36
          );
        }
        attr.needsUpdate = true;
      }
    }

    if (this.shockwaveAnim > 0) {
      this.shockwaveAnim = Math.max(0, this.shockwaveAnim - dt);
      const t = 1 - this.shockwaveAnim / 0.38;
      this.world.shockwaveMesh.scale.setScalar(0.5 + t * 5.8);
      const mat = this.world.shockwaveMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - t) * 0.85;
      if (this.shockwaveAnim <= 0) {
        this.world.shockwaveMesh.visible = false;
      }
    }

    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer <= 0 && this.comboCount > 0) {
        this.comboCount = 0;
        this.pushHud(true);
      }
    }

    let dustDirty = false;
    let dustColorDirty = false;
    for (let i = 0; i < this.dustPool.length; i++) {
      const p = this.dustPool[i];
      if (!p.active) continue;
      dustDirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummyObj.position.set(0, -50, 0);
        _dummyObj.scale.setScalar(0);
        _dummyObj.updateMatrix();
        this.world.dustMesh.setMatrixAt(i, _dummyObj.matrix);
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 3.5 * dt;
        const s = 1 - p.life / p.maxLife;
        _dummyObj.position.set(p.x, p.y, p.z);
        _dummyObj.rotation.set(p.life * 4, p.life * 3, 0);
        _dummyObj.scale.setScalar(s);
        _dummyObj.updateMatrix();
        this.world.dustMesh.setMatrixAt(i, _dummyObj.matrix);
        _tmpColor.setHex(p.colorHex);
        this.world.dustMesh.setColorAt(i, _tmpColor);
        dustColorDirty = true;
      }
    }
    if (dustDirty) {
      this.world.dustMesh.instanceMatrix.needsUpdate = true;
    }
    if (dustColorDirty && this.world.dustMesh.instanceColor) {
      this.world.dustMesh.instanceColor.needsUpdate = true;
    }

    if (this.realm === 'archipelago') {
      this.world.waterUniforms.uTime.value = elapsed;

      const shaderBeamBoost =
        this.graphics.shaderPack === 'bsl'
          ? 0.85
          : this.graphics.shaderPack === 'makeup'
          ? 0.75
          : 0.65;
      const beamScale = (this.graphics.waterWaves ? 1.0 : 0.45) * shaderBeamBoost;
      this.world.sunbeamMeshes.forEach((beam, idx) => {
        const mat = beam.material as THREE.MeshBasicMaterial;
        const base = (beam.userData.baseOpacity as number) || 0.045;
        mat.opacity =
          base * beamScale * (0.82 + 0.18 * Math.sin(elapsed * 1.15 + idx * 0.8));
      });

      this.world.campfireFlames.forEach((flame, idx) => {
        const flicker = 1.0 + Math.sin(elapsed * 12.0 + idx * 1.9) * 0.16;
        flame.scale.set(flicker, flicker * 1.25, flicker);
        flame.rotation.y = elapsed * 2.2 + idx;
      });

      // Volcano Crater Magma Pulse
      this.world.volcanoLavaMeshes.forEach((lava, idx) => {
        const mat = lava.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = 2.25 + Math.sin(elapsed * 2.9 + idx * 1.3) * 0.65;
        lava.rotation.y = elapsed * 0.18 * (idx % 2 === 0 ? 1 : -1);
      });

      // Animated Treasure Chests + Weapon Discovery
      this.world.chests.forEach((chest) => {
        if (!chest.opened) {
          chest.gemOrb.position.y = 0.74 + Math.sin(elapsed * 3.1 + chest.id) * 0.11;
          chest.gemOrb.rotation.y = elapsed * 2.2;
          const beamMat = chest.beaconBeam.material as THREE.MeshBasicMaterial;
          beamMat.opacity = 0.22 + Math.sin(elapsed * 3.4 + chest.id) * 0.08;

          if (
            this.phase === 'playing' &&
            Math.hypot(this.playerPos.x - chest.x, this.playerPos.z - chest.z) < 2.35
          ) {
            chest.opened = true;
            chest.beaconBeam.visible = false;
            chest.gemOrb.visible = false;
            this.openedChests += 1;
            this.hp = Math.min(this.maxHp, this.hp + 1);

            const prevTier = this.weaponTier;
            const nextTier = Math.min(3, Math.max(this.weaponTier + 1, chest.tier)) as WeaponTier;
            this.weaponTier = nextTier;
            const upgraded = nextTier > prevTier;
            this.score += upgraded ? 350 : 600;
            this.syncActiveWeaponVisual();

            gameAudio.playChestOpen();
            gameAudio.playWeaponUpgrade();
            this.spawnDustBurst(chest.x, chest.y + 0.85, chest.z, 22, 0xffd166);

            const newWeapon = getHeroWeaponSpec(this.heroId, this.weaponTier);
            this.storyBanner = {
              badgeAr: `فتح ${chest.nameAr} (${this.openedChests}/${this.world.chests.length})`,
              titleAr: upgraded ? `سلاح جديد: ${newWeapon.nameAr}!` : `مكافأة الكنز (+600 نقطة)`,
              subtitleAr: upgraded
                ? `المستوى ${this.weaponTier}/3 · ضرر +${newWeapon.damageBonus} وسرعة هجوم أعلى`
                : 'سلاحك في أقصى قوته — تمت استعادة صحتك!',
            };
            this.storyBannerTimer = 4.2;
            this.pushHud(true);
          }
        } else if (chest.openProgress < 1) {
          chest.openProgress = Math.min(1, chest.openProgress + dt * 4.5);
          chest.lidPivot.rotation.x = -chest.openProgress * 1.65;
        }
      });

      // Dynamic Fluctuating Weather & Biome Climate Cycle
      const biomeNow = getBiomeAt(this.playerPos.x, this.playerPos.z);
      const biomeChanged = biomeNow !== this.currentBiome;
      if (biomeChanged) {
        this.currentBiome = biomeNow;
      }

      if (this.autoWeather) {
        this.weatherTimer -= dt;
        if (this.weatherTimer <= 0 || (biomeChanged && this.weatherTimer < 16)) {
          const nextW = this.pickWeatherForBiome(biomeNow);
          this.weatherTimer = 24 + Math.random() * 14;
          if (nextW !== this.weather) {
            this.weather = nextW;
            if (nextW === 'thunderstorm') this.thunderCooldown = 2.4;
            this.applyRealmAtmosphere();
            this.pushHud(true);
          }
        }
      }
      if (biomeChanged) {
        this.pushHud(true);
      }

      if (this.weather === 'thunderstorm') {
        this.thunderCooldown -= dt;
        if (this.thunderCooldown <= 0) {
          this.thunderCooldown = 5.5 + Math.random() * 6.5;
          this.thunderFlash = 0.4;
          gameAudio.playThunder();
          this.triggerShake(0.14, 0.1);
          const ang = Math.random() * Math.PI * 2;
          const dist = 10 + Math.random() * 12;
          const lx = this.playerPos.x + Math.cos(ang) * dist;
          const lz = this.playerPos.z + Math.sin(ang) * dist;
          const ly = sampleGroundHeight(lx, lz).height;
          this.spawnLightningArc(lx, ly + 13, lz, lx, ly + 0.3, lz);
        }
      }
      if (this.thunderFlash > 0) {
        this.thunderFlash = Math.max(0, this.thunderFlash - dt * 2.2);
        this.applyRealmAtmosphere();
      }

      // Render 3D Weather Particles (Rain Streaks + Mist/Volcanic Ash)
      const isRaining = this.weather === 'rain' || this.weather === 'thunderstorm';
      const rainCount = this.weather === 'thunderstorm' ? 420 : this.weather === 'rain' ? 280 : 0;
      for (let i = 0; i < 420; i++) {
        if (isRaining && i < rainCount) {
          const drop = this.weatherDrops[i];
          drop.y -= drop.speed * dt;
          drop.x += (this.weather === 'thunderstorm' ? 3.8 : 1.4) * dt;
          if (drop.y < -1.0) {
            drop.y = 14 + Math.random() * 4;
            drop.x = (Math.random() - 0.5) * 38;
            drop.z = (Math.random() - 0.5) * 38;
          }
          _dummyObj.position.set(
            this.playerPos.x + drop.x,
            this.playerPos.y + drop.y,
            this.playerPos.z + drop.z
          );
          _dummyObj.rotation.set(0, 0, this.weather === 'thunderstorm' ? -0.18 : -0.07);
          _dummyObj.scale.setScalar(1);
          _dummyObj.updateMatrix();
          this.world.weatherRainMesh.setMatrixAt(i, _dummyObj.matrix);
        } else {
          _dummyObj.position.set(0, -80, 0);
          _dummyObj.scale.setScalar(0);
          _dummyObj.updateMatrix();
          this.world.weatherRainMesh.setMatrixAt(i, _dummyObj.matrix);
        }
      }
      this.world.weatherRainMesh.instanceMatrix.needsUpdate = true;

      const showWeatherMotes =
        this.weather === 'volcanic_ash' ||
        this.weather === 'mist' ||
        this.weather === 'thunderstorm';
      const moteColorHex =
        this.weather === 'volcanic_ash'
          ? 0xff7b24
          : this.weather === 'mist'
          ? 0xdbeafe
          : 0x7ef9ff;
      const moteScaleBase = this.weather === 'mist' ? 1.55 : 0.95;
      for (let i = 0; i < 220; i++) {
        if (showWeatherMotes) {
          const wm = this.weatherMotes[i];
          wm.y += (this.weather === 'volcanic_ash' ? 1.4 : 0.35) * wm.speed * dt;
          if (wm.y > 12) wm.y = 0.2;
          _dummyObj.position.set(
            this.playerPos.x + wm.x + Math.sin(elapsed * 1.2 + wm.phase) * 1.6,
            this.playerPos.y + wm.y,
            this.playerPos.z + wm.z + Math.cos(elapsed * 1.0 + wm.phase) * 1.6
          );
          _dummyObj.rotation.set(elapsed + wm.phase, elapsed * 0.8, 0);
          _dummyObj.scale.setScalar(moteScaleBase * (0.65 + 0.35 * Math.sin(elapsed * 2 + wm.phase)));
          _dummyObj.updateMatrix();
          this.world.weatherMoteMesh.setMatrixAt(i, _dummyObj.matrix);
          _tmpColor.setHex(
            this.weather === 'volcanic_ash' && i % 3 === 0 ? 0x6b7280 : moteColorHex
          );
          this.world.weatherMoteMesh.setColorAt(i, _tmpColor);
        } else {
          _dummyObj.position.set(0, -80, 0);
          _dummyObj.scale.setScalar(0);
          _dummyObj.updateMatrix();
          this.world.weatherMoteMesh.setMatrixAt(i, _dummyObj.matrix);
        }
      }
      this.world.weatherMoteMesh.instanceMatrix.needsUpdate = true;
      if (showWeatherMotes && this.world.weatherMoteMesh.instanceColor) {
        this.world.weatherMoteMesh.instanceColor.needsUpdate = true;
      }

      this.world.animatedTrees.forEach((tree, idx) => {
        if (tree.swayBoost > 0) {
          tree.swayBoost = Math.max(0, tree.swayBoost - dt * 2.2);
        }
        const canopy = tree.group.getObjectByName('canopy');
        if (canopy) {
          const boostAmp = 1 + tree.swayBoost * 3.5;
          const boostFreq = 1.4 + tree.swayBoost * 5.0;
          canopy.rotation.z = Math.sin(elapsed * boostFreq + idx) * 0.035 * boostAmp;
          canopy.rotation.x = Math.cos(elapsed * 1.1 + idx) * 0.025 * boostAmp;
        }
      });

      // Sunlit / bioluminescent archipelago floating motes
      for (let i = 0; i < this.world.worldMotes.length; i++) {
        const wm = this.world.worldMotes[i];
        _dummyObj.position.set(
          wm.x + Math.sin(elapsed * wm.speed + wm.phase) * 0.85,
          wm.y + Math.sin(elapsed * 1.6 + wm.phase) * 0.42,
          wm.z + Math.cos(elapsed * wm.speed + wm.phase) * 0.85
        );
        _dummyObj.rotation.set(elapsed * 1.8, elapsed * 1.4 + wm.phase, 0);
        const s = 0.75 + Math.sin(elapsed * 3.2 + wm.phase) * 0.35;
        _dummyObj.scale.setScalar(s);
        _dummyObj.updateMatrix();
        this.world.worldMoteMesh.setMatrixAt(i, _dummyObj.matrix);
      }
      this.world.worldMoteMesh.instanceMatrix.needsUpdate = true;

      this.world.coreObjects.forEach((core, idx) => {
        if (core.collected) return;
        core.crystal.rotation.y = elapsed * 2.1 + idx;
        core.ring.rotation.z = elapsed * 1.6 + idx;
        core.ring.rotation.x = Math.PI / 3 + Math.sin(elapsed * 2 + idx) * 0.25;
        core.group.position.y = core.baseY + Math.sin(elapsed * 2.6 + idx) * 0.14;
      });

      this.world.breakables.forEach((u, idx) => {
        if (u.broken) return;
        u.crystal.rotation.y = elapsed * 2.4 + idx;
        u.crystal.position.y = 0.82 + Math.sin(elapsed * 3.0 + idx) * 0.08;
      });

      this.world.butterflies.forEach((b) => {
        const a = elapsed * b.speed + b.phase;
        b.group.position.set(
          b.anchor.x + Math.cos(a) * b.radius,
          b.anchor.y + Math.sin(a * 2.2) * 0.22,
          b.anchor.z + Math.sin(a * 1.3) * b.radius
        );
        b.group.rotation.y = -a;
        const flap = Math.sin(elapsed * 16 + b.phase) * 0.85;
        b.wingL.rotation.y = flap;
        b.wingR.rotation.y = -flap;
      });

      const portalReady = this.collectedCount >= 12 || this.portalWarpTimer > 0;
      this.world.shrineBeacon.rotation.y = elapsed * (portalReady ? 3.5 : 0.9);
      this.world.shrineBeacon.position.y =
        (portalReady ? 1.95 : 1.55) + Math.sin(elapsed * 2.4) * 0.1;
      this.world.shrineHaloRing.rotation.z = elapsed * (portalReady ? 2.4 : 0.65);
      this.world.shrineOrbitRing.rotation.z = -elapsed * (portalReady ? 3.2 : 0.9);
      this.world.shrineHaloRing.scale.setScalar(
        (portalReady ? 1.25 : 1.0) + Math.sin(elapsed * 2.8) * 0.05
      );
      (this.world.shrineHaloRing.material as THREE.MeshBasicMaterial).opacity =
        portalReady ? 0.92 : 0.52;
      (this.world.shrineOrbitRing.material as THREE.MeshBasicMaterial).opacity =
        portalReady ? 0.85 : 0.4;

      const allIds: HeroId[] = ['archer', 'mage', 'knight', 'robot'];
      allIds.forEach((id, idx) => {
        if (id === this.heroId) return;
        const ally = this.world.heroes[id];
        ally.bodyPivot.position.y = Math.sin(elapsed * 2.4 + idx) * 0.028;
        if (id !== 'robot') {
          ally.accentPart.rotation.x = Math.sin(elapsed * 3.2 + idx) * 0.08;
          for (let s = 0; s < ally.secondaryParts.length; s++) {
            ally.secondaryParts[s].rotation.x = Math.sin(elapsed * 3.5 + idx - s * 0.9) * 0.1;
          }
        }
        if (ally.staffCrystal) {
          ally.staffCrystal.rotation.y += dt * 2.2;
        }
        // Subtle aura & friendly head glance toward player when nearby
        ally.auraRing.rotation.z = elapsed * 0.9 + idx;
        ally.auraInnerRing.rotation.z = -elapsed * 1.4;
        ally.auraOrbs.forEach((orb, oIdx) => {
          const oa = elapsed * 1.4 + (oIdx / ally.auraOrbs.length) * Math.PI * 2;
          orb.position.set(
            Math.cos(oa) * 0.68,
            0.78 + Math.sin(elapsed * 2.2 + oIdx) * 0.16,
            Math.sin(oa) * 0.68
          );
          orb.rotation.y = elapsed * 2;
        });
        const dAlly = Math.hypot(
          this.playerPos.x - ally.root.position.x,
          this.playerPos.z - ally.root.position.z
        );
        if (dAlly < 4.5 && this.phase === 'playing') {
          const lookYaw =
            Math.atan2(
              this.playerPos.x - ally.root.position.x,
              this.playerPos.z - ally.root.position.z
            ) - ally.root.rotation.y;
          let diff = lookYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ally.headGroup.rotation.y = THREE.MathUtils.clamp(diff, -0.7, 0.7);
        } else {
          ally.headGroup.rotation.y = THREE.MathUtils.damp(ally.headGroup.rotation.y, 0, 5, dt);
        }
      });

      this.stepAnimals(dt, elapsed);
      this.stepMonsters(dt, elapsed);
    } else {
      this.stepBossCombat(dt, elapsed);
    }

    this.stepProjectiles(dt);

    const activeHero = this.getActiveHero();
    // Always animate active hero aura & glow even on title/end screens
    activeHero.auraRing.rotation.z = elapsed * 1.3;
    activeHero.auraInnerRing.rotation.z = -elapsed * 1.9;
    activeHero.auraOrbs.forEach((orb, oIdx) => {
      const oa = elapsed * 2.1 + (oIdx / activeHero.auraOrbs.length) * Math.PI * 2;
      orb.position.set(
        Math.cos(oa) * 0.72,
        0.85 + Math.sin(elapsed * 2.8 + oIdx) * 0.18,
        Math.sin(oa) * 0.72
      );
      orb.rotation.y = elapsed * 3.0;
    });
    activeHero.glowMaterials.forEach((mat, idx) => {
      const base = this.attackSwingTimer > 0 || this.shockwaveAnim > 0 ? 2.05 : 1.25;
      mat.emissiveIntensity = base + Math.sin(elapsed * 4.2 + idx) * 0.25;
    });
    this.heroLight.color.setHex(activeHero.auraColor);
    this.heroLight.position.set(this.playerPos.x, this.playerPos.y + 1.35, this.playerPos.z);
    const targetHeroLight =
      this.portalWarpTimer > 0 || this.shockwaveAnim > 0
        ? 1.85
        : this.attackSwingTimer > 0 || this.dashTimer > 0
        ? 1.45
        : 0.85;
    this.heroLight.intensity = THREE.MathUtils.damp(this.heroLight.intensity, targetHeroLight, 10, dt);

    if (this.phase !== 'playing') {
      activeHero.bodyPivot.position.y = Math.sin(elapsed * 2.8) * 0.035;
      activeHero.torsoGroup.rotation.set(Math.sin(elapsed * 2.2) * 0.03, 0, 0);
      this.updateCameraTransform(dt);
      return;
    }

    // Handle Portal Warp countdown after collecting 12 gems!
    if (this.portalWarpTimer > 0) {
      this.portalWarpTimer -= dt;
      this.playerPos.y += Math.sin(elapsed * 14) * 0.015;
      activeHero.auraRing.rotation.z = elapsed * 5.2;
      activeHero.auraInnerRing.rotation.z = -elapsed * 6.8;
      if (Math.random() < 0.75) {
        this.spawnDustBurst(this.playerPos.x, this.playerPos.y + 0.6, this.playerPos.z, 2, 0x52f2ff);
      }
      if (this.portalWarpTimer <= 0) {
        this.enterBossArena(this.stageIndex);
        return;
      }
    }

    this.elapsedSeconds += dt;
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.attackSwingTimer > 0) this.attackSwingTimer = Math.max(0, this.attackSwingTimer - dt);
    if (this.whirlwindTimer > 0) this.whirlwindTimer = Math.max(0, this.whirlwindTimer - dt);
    if (this.shockwaveCooldown > 0)
      this.shockwaveCooldown = Math.max(0, this.shockwaveCooldown - dt);

    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      activeHero.root.visible = Math.floor(elapsed * 18) % 2 === 0;
    } else {
      activeHero.root.visible = true;
    }

    if (
      this.realm === 'archipelago' &&
      Math.hypot(this.playerPos.x, this.playerPos.z) < 3.2 &&
      this.hp < this.maxHp
    ) {
      this.shrineHealTimer += dt;
      if (this.shrineHealTimer > 1.2) {
        this.shrineHealTimer = 0;
        this.hp = Math.min(this.maxHp, this.hp + 1);
        gameAudio.playShrineHeal();
        this.pushHud(true);
      }
    } else {
      this.shrineHealTimer = 0;
    }

    let inputX = this.joystickVec.x;
    let inputZ = this.joystickVec.y;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) inputZ -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) inputZ += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) inputX -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) inputX += 1;

    const inputMag = Math.hypot(inputX, inputZ);
    if (inputMag > 1) {
      inputX /= inputMag;
      inputZ /= inputMag;
    }

    if (inputMag > 0.04) {
      this.clickMoveTarget = null;
      this.clickMarker.visible = false;
    }

    this.fpsMoveRight = inputMag > 0.04 ? inputX : 0;
    _moveVec.set(0, 0, 0);
    if (inputMag > 0.04) {
      if (this.isFirstPersonActive()) {
        _forward.set(Math.sin(this.fpsYaw), 0, Math.cos(this.fpsYaw));
        _right.set(-Math.cos(this.fpsYaw), 0, Math.sin(this.fpsYaw));
      } else if (this.isThirdPersonActive()) {
        _forward.set(Math.sin(this.tpsYaw), 0, Math.cos(this.tpsYaw));
        _right.set(-Math.cos(this.tpsYaw), 0, Math.sin(this.tpsYaw));
      } else {
        _forward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
        _right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
      }
      _moveVec.addScaledVector(_right, inputX).addScaledVector(_forward, -inputZ);
    } else if (this.clickMoveTarget && !this.is3dCameraActive()) {
      _moveVec.subVectors(this.clickMoveTarget, this.playerPos);
      _moveVec.y = 0;
      const dist = _moveVec.length();
      if (dist < 0.35) {
        this.clickMoveTarget = null;
        this.clickMarker.visible = false;
        _moveVec.set(0, 0, 0);
      } else {
        _moveVec.divideScalar(dist);
      }
    }

    const groundSample =
      this.realm === 'archipelago'
        ? sampleGroundHeight(this.playerPos.x, this.playerPos.z)
        : { height: 0.52, onWater: false };
    const heroSpeed = this.getHeroSpeed(activeHero.id);
    const baseSpeed = groundSample.onWater && this.isGrounded ? heroSpeed * 0.72 : heroSpeed;

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.playerPos.addScaledVector(this.dashDir, 15.2 * dt);
      this.heroTurnVel = 0;
      if (this.isFirstPersonActive()) {
        this.fpsBobPhase += dt * 13.5;
      }
      if (Math.random() < 0.7) {
        this.spawnDustBurst(this.playerPos.x, this.playerPos.y + 0.25, this.playerPos.z, 1, activeHero.auraColor);
      }
    } else if (_moveVec.lengthSq() > 0.001) {
      this.playerPos.addScaledVector(_moveVec, baseSpeed * dt);
      if (this.isFirstPersonActive()) {
        this.playerYaw = this.fpsYaw;
        this.fpsBobPhase += dt * 9.5;
        this.heroTurnVel = 0;
      } else {
        const targetYaw = Math.atan2(_moveVec.x, _moveVec.z);
        const diff = angleDiff(this.playerYaw, targetYaw);
        const stepYaw = diff * Math.min(1, 13 * dt);
        this.playerYaw += stepYaw;
        this.heroTurnVel = THREE.MathUtils.damp(this.heroTurnVel, THREE.MathUtils.clamp(diff, -0.8, 0.8), 10, dt);
      }
    } else {
      this.heroTurnVel = THREE.MathUtils.damp(this.heroTurnVel, 0, 10, dt);
    }

    const playerRadius = 0.42;
    const obstacles =
      this.realm === 'archipelago'
        ? this.world.obstacles
        : this.activeBoss
        ? this.activeBoss.arena.obstacles
        : [];
    for (const obs of obstacles) {
      const dx = this.playerPos.x - obs.x;
      const dz = this.playerPos.z - obs.z;
      const dist = Math.hypot(dx, dz);
      const minD = playerRadius + obs.radius;
      if (dist < minD && dist > 0.0001) {
        const push = (minD - dist) / dist;
        this.playerPos.x += dx * push;
        this.playerPos.z += dz * push;
      }
    }

    const playRadius =
      this.realm === 'archipelago' ? WORLD_PLAYABLE_RADIUS : BOSS_ARENA_RADIUS - 0.75;
    const radialDist = Math.hypot(this.playerPos.x, this.playerPos.z);
    if (radialDist > playRadius) {
      const scale = playRadius / radialDist;
      this.playerPos.x *= scale;
      this.playerPos.z *= scale;
    }

    const updatedGround =
      this.realm === 'archipelago'
        ? sampleGroundHeight(this.playerPos.x, this.playerPos.z)
        : { height: 0.52, onWater: false };
    if (!this.isGrounded) {
      this.playerVelY -= 21.0 * dt;
      this.playerPos.y += this.playerVelY * dt;
      if (this.playerPos.y <= updatedGround.height) {
        this.playerPos.y = updatedGround.height;
        this.playerVelY = 0;
        this.isGrounded = true;
        this.squashY = 0.8;
        if (!this.wasGroundedLastFrame) {
          this.fpsLandDipVel = -2.25;
        }
        gameAudio.playLand(updatedGround.onWater);
        this.spawnDustBurst(this.playerPos.x, this.playerPos.y + 0.05, this.playerPos.z, 4);
      }
    } else {
      this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, updatedGround.height, 16, dt);
    }
    this.wasGroundedLastFrame = this.isGrounded;

    const moving = _moveVec.lengthSq() > 0.005 || this.dashTimer > 0;
    if (moving && this.isGrounded) {
      this.walkPhase += dt * (this.dashTimer > 0 ? 18 : 12);
      gameAudio.playStep(updatedGround.onWater);
      if (updatedGround.onWater && Math.random() < 0.28) {
        this.spawnDustBurst(this.playerPos.x, 0.04, this.playerPos.z, 1, 0x9eefff);
      }
    } else {
      this.walkPhase = THREE.MathUtils.damp(
        this.walkPhase,
        Math.round(this.walkPhase / Math.PI) * Math.PI,
        8,
        dt
      );
    }

    const swing = moving && this.isGrounded ? Math.sin(this.walkPhase) * 0.65 : 0;
    if (!this.isGrounded) {
      activeHero.leftLeg.rotation.x = -0.35;
      activeHero.rightLeg.rotation.x = 0.42;
    } else {
      activeHero.leftLeg.rotation.x = swing;
      activeHero.rightLeg.rotation.x = -swing;
    }

    // Hero-specific Combat & Sprint Animations
    if (this.attackSwingTimer > 0) {
      const p = 1 - this.attackSwingTimer / 0.22;
      const swingDir = this.attackComboParity === 0 ? 1 : -1;
      if (activeHero.id === 'archer') {
        activeHero.leftArm.rotation.x = -1.35;
        activeHero.rightArm.rotation.x = -0.95 - Math.sin(p * Math.PI) * 0.4;
        activeHero.torsoGroup.rotation.y = 0.28 * swingDir;
        activeHero.weaponGroup.rotation.x = -0.15;
        activeHero.weaponGroup.rotation.z = 0.14 * swingDir;
      } else if (activeHero.id === 'mage') {
        activeHero.rightArm.rotation.x = -1.75 + Math.sin(p * Math.PI) * 0.45;
        activeHero.leftArm.rotation.x = -0.95;
        activeHero.weaponGroup.rotation.x = -0.25;
        activeHero.weaponGroup.rotation.z = 0.18 * swingDir * Math.sin(p * Math.PI);
        activeHero.torsoGroup.rotation.y = -0.22 * swingDir * Math.sin(p * Math.PI);
      } else if (activeHero.id === 'knight') {
        const slashSweep = (-1.15 + p * 2.3) * swingDir;
        activeHero.rightArm.rotation.x = -1.25;
        activeHero.rightArm.rotation.y = slashSweep;
        activeHero.leftArm.rotation.x = -0.5;
        activeHero.torsoGroup.rotation.y = slashSweep * 0.42;
      } else {
        activeHero.leftArm.rotation.x = -1.35;
        activeHero.rightArm.rotation.x = -1.35;
        activeHero.torsoGroup.rotation.y = 0.12 * swingDir;
      }
    } else {
      const idleArmWave = Math.sin(elapsed * 2.6) * 0.04;
      activeHero.leftArm.rotation.set(moving ? -swing * 0.85 : idleArmWave, 0, -0.04);
      activeHero.rightArm.rotation.set(moving ? swing * 0.85 : -idleArmWave, 0, 0.04);
      activeHero.weaponGroup.rotation.set(0, 0, 0);
      const sprintLean =
        this.dashTimer > 0
          ? 0.36
          : !this.isGrounded
          ? -0.08
          : moving
          ? 0.15
          : Math.sin(elapsed * 2.4) * 0.025;
      const counterTwist = moving && this.isGrounded ? Math.sin(this.walkPhase) * 0.09 : 0;
      activeHero.torsoGroup.rotation.x = THREE.MathUtils.damp(
        activeHero.torsoGroup.rotation.x,
        sprintLean,
        12,
        dt
      );
      activeHero.torsoGroup.rotation.y = THREE.MathUtils.damp(
        activeHero.torsoGroup.rotation.y,
        counterTwist,
        12,
        dt
      );
      activeHero.torsoGroup.rotation.z = THREE.MathUtils.damp(
        activeHero.torsoGroup.rotation.z,
        -this.heroTurnVel * 0.24,
        10,
        dt
      );
    }

    if (this.whirlwindTimer > 0) {
      activeHero.bodyPivot.rotation.y += dt * 22;
      if (Math.random() < 0.7) {
        this.spawnDustBurst(this.playerPos.x, this.playerPos.y + 0.7, this.playerPos.z, 2, 0xffd166);
      }
    } else {
      activeHero.bodyPivot.rotation.y = 0;
    }

    // Dynamic aura scale & spin boost when dashing / attacking / using special
    const auraBoost = this.shockwaveAnim > 0 || this.dashTimer > 0 || this.attackSwingTimer > 0;
    activeHero.auraRing.scale.setScalar(
      (auraBoost ? 1.18 : 1.0) + Math.sin(elapsed * 4.5) * 0.04
    );
    (activeHero.auraRing.material as THREE.MeshBasicMaterial).opacity = auraBoost ? 0.62 : 0.38;

    this.squashY = THREE.MathUtils.damp(this.squashY, 1.0, 12, dt);
    const invSquash = 1 / Math.sqrt(this.squashY);
    activeHero.bodyPivot.scale.set(invSquash, this.squashY, invSquash);
    activeHero.bodyPivot.position.y =
      moving && this.isGrounded
        ? Math.abs(Math.sin(this.walkPhase)) * 0.08
        : Math.sin(elapsed * 2.4) * 0.02;
    activeHero.headGroup.rotation.z =
      moving && this.isGrounded ? Math.sin(this.walkPhase) * 0.05 : 0;
    activeHero.headGroup.rotation.x = !this.isGrounded
      ? 0.08
      : this.dashTimer > 0
      ? -0.14
      : Math.sin(elapsed * 2.4) * 0.02;

    // Next-Gen Multi-Segment Cape / Headband Ribbon / Ponytail / Scarf Spring Animation
    const trailDrive = this.dashTimer > 0 ? 0.65 : !this.isGrounded ? 0.42 : moving ? 0.3 : 0.04;
    const waveFreq = this.dashTimer > 0 ? 15.0 : moving ? 9.5 : 4.2;
    if (activeHero.id !== 'robot') {
      activeHero.accentPart.rotation.x = trailDrive + Math.sin(elapsed * waveFreq) * 0.1;
      activeHero.accentPart.rotation.z = -this.heroTurnVel * 0.32;
      for (let s = 0; s < activeHero.secondaryParts.length; s++) {
        const seg = activeHero.secondaryParts[s];
        const phaseLag = elapsed * waveFreq - (s + 1) * 0.95;
        seg.rotation.x = trailDrive * 0.45 + Math.sin(phaseLag) * (moving ? 0.18 : 0.09);
        seg.rotation.z = -this.heroTurnVel * (0.25 + s * 0.08) + Math.cos(phaseLag * 0.7) * 0.05;
      }
    } else {
      const antennaPulse =
        this.attackSwingTimer > 0 || this.shockwaveAnim > 0
          ? 1.35
          : 1.0 + Math.sin(elapsed * 6) * 0.1;
      activeHero.accentPart.rotation.x =
        -trailDrive * 0.4 + Math.sin(elapsed * waveFreq) * 0.08;
      if (activeHero.secondaryParts[0]) {
        activeHero.secondaryParts[0].scale.setScalar(antennaPulse);
      }
    }

    if (activeHero.staffCrystal) {
      activeHero.staffCrystal.rotation.y +=
        dt * (this.attackSwingTimer > 0 || this.shockwaveAnim > 0 ? 11.0 : 2.8);
    }

    const airHeight = Math.max(0, this.playerPos.y - updatedGround.height);
    activeHero.contactShadow.position.y = -airHeight + 0.03;
    const shadowScale = Math.max(0.45, 1.0 - airHeight * 0.28);
    activeHero.contactShadow.scale.setScalar(shadowScale);

    activeHero.root.position.copy(this.playerPos);
    activeHero.root.rotation.y = this.playerYaw;

    // Collect 12 Gems in Archipelago -> Portal Warp to Stage Boss Realm!
    if (this.realm === 'archipelago' && this.portalWarpTimer <= 0) {
      for (const core of this.world.coreObjects) {
        if (core.collected) continue;
        const d = Math.hypot(
          this.playerPos.x - core.group.position.x,
          this.playerPos.z - core.group.position.z
        );
        if (d < 1.35 && Math.abs(this.playerPos.y - core.baseY) < 2.0) {
          core.collected = true;
          core.group.visible = false;
          this.collectedCount += 1;
          this.score += 200;
          this.hp = Math.min(this.maxHp, this.hp + 1);

          const socketGem = this.world.shrineSockets[core.id];
          if (socketGem) {
            const mat = socketGem.material as THREE.MeshStandardMaterial;
            mat.color.setHex(0x52f2ff);
            mat.emissive.setHex(0x18e0ff);
            mat.emissiveIntensity = 1.6;
          }

          gameAudio.playCollectCore(this.collectedCount);
          this.spawnDustBurst(core.group.position.x, core.baseY, core.group.position.z, 18, 0x52f2ff);

          if (this.collectedCount >= 12) {
            const nextBoss = getBossSpecByStage(this.stageIndex);
            this.portalWarpTimer = 1.9;
            this.triggerShake(0.4, 0.22);
            this.storyBanner = {
              badgeAr: `انفتحت البوابة — الفصل ${this.stageIndex} / 4`,
              titleAr: `انتقال إلى ${nextBoss.realmNameAr}`,
              subtitleAr: `استعد لمواجهة ${nextBoss.nameAr}!`,
            };
            this.storyBannerTimer = 2.0;
            gameAudio.playPortalWarp();
          }

          this.pushHud(true);
        }
      }
    }

    if (this.clickMarker.visible) {
      this.clickMarker.rotation.z = elapsed * 2.5;
    }

    this.updateCameraTransform(dt);
  }

  private pushHud(force = false) {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 100) return;
    this.lastHudPush = now;

    const spec = getBossSpecByStage(this.stageIndex);
    const realmNameAr =
      this.realm === 'archipelago'
        ? getZoneNameAr(this.playerPos.x, this.playerPos.z)
        : spec.realmNameAr;

    let nearPrompt: string | null = null;
    if (this.phase === 'playing') {
      if (this.portalWarpTimer > 0) {
        nearPrompt = `اكتملت الجواهر الـ 12! جارٍ نقلك إلى ${spec.realmNameAr}...`;
      } else if (this.realm !== 'archipelago' && this.activeBoss) {
        nearPrompt = 'اقفز لتفادي موجات الصدمة وابتعد عن دوائر التحذير!';
      } else if (this.hp <= 2 && this.collectedCount < 12) {
        nearPrompt = 'الطاقة منخفضة! عُد للمعبد أو حطّم الجرار الخضراء المتوهجة!';
      } else if (this.collectedCount === 0 && this.elapsedSeconds < 7) {
        nearPrompt = `اجمع 12 جوهرة لفتح بوابة ${spec.realmNameAr}`;
      } else if (
        this.collectedCount === 0 &&
        this.elapsedSeconds >= 8 &&
        this.elapsedSeconds < 13 &&
        this.score < 100
      ) {
        nearPrompt = 'اضرب الجرار الأثرية أو اقترب من الحيوانات الأليفة لنقاط إضافية!';
      }
    }

    const radiusNorm =
      this.realm === 'archipelago' ? WORLD_PLAYABLE_RADIUS : BOSS_ARENA_RADIUS;

    const radarDots: RadarDot[] = [];
    if (this.realm === 'archipelago') {
      radarDots.push({ x: 0, z: 0, kind: 'shrine' });
      for (const c of this.world.coreObjects) {
        if (!c.collected) {
          radarDots.push({
            x: c.group.position.x / radiusNorm,
            z: c.group.position.z / radiusNorm,
            kind: 'core',
          });
        }
      }
      for (const ch of this.world.chests) {
        if (!ch.opened) {
          radarDots.push({
            x: ch.x / radiusNorm,
            z: ch.z / radiusNorm,
            kind: 'chest',
          });
        }
      }
      for (const m of this.world.monsters) {
        if (m.alive) {
          radarDots.push({
            x: m.x / radiusNorm,
            z: m.z / radiusNorm,
            kind: 'monster',
          });
        }
      }
      for (const a of this.world.animals) {
        radarDots.push({
          x: a.x / radiusNorm,
          z: a.z / radiusNorm,
          kind: 'animal',
        });
      }
    } else if (this.activeBoss) {
      radarDots.push({
        x: this.activeBoss.x / radiusNorm,
        z: this.activeBoss.z / radiusNorm,
        kind: 'boss',
      });
    }

    const activeBiome = getBiomeAt(this.playerPos.x, this.playerPos.z);
    const activeWeapon = getHeroWeaponSpec(this.heroId, this.weaponTier);

    this.onHudUpdate({
      phase: this.phase,
      stageIndex: this.stageIndex,
      realm: this.realm,
      realmNameAr,
      biomeClimateAr:
        this.realm === 'archipelago' ? getBiomeClimateAr(activeBiome) : spec.realmNameAr,
      weather: this.realm === 'archipelago' ? this.weather : 'sunny',
      weatherNameAr:
        this.realm === 'archipelago' ? this.getWeatherNameAr(this.weather) : 'ساحة الزعيم',
      autoWeather: this.autoWeather,
      heroId: this.heroId,
      weaponTier: this.weaponTier,
      weaponNameAr: activeWeapon.nameAr,
      openedChests: this.openedChests,
      totalChests: this.world.chests.length,
      hp: this.hp,
      maxHp: this.maxHp,
      score: this.score,
      comboCount: this.comboCount,
      defeatedMonsters: this.defeatedMonsters,
      collectedCores: this.collectedCount,
      totalCores: 12,
      shrineReady: this.collectedCount >= 12,
      shrineActivated: this.shrineActivated,
      elapsedSeconds: this.elapsedSeconds,
      bestTimeSeconds: this.bestTimeSeconds,
      dashCooldownRatio: this.dashCooldown / (this.heroId === 'archer' ? 0.85 : 1.05),
      attackCooldownRatio: this.attackCooldown / this.attackCooldownMax,
      shockwaveCooldownRatio: this.shockwaveCooldown / 3.5,
      renderMode: this.graphics.renderMode,
      pixelScale: this.graphics.pixelScale,
      cameraMode: this.graphics.cameraMode,
      graphics: { ...this.graphics },
      soundEnabled: gameAudio.isEnabled(),
      musicEnabled: gameAudio.isMusicEnabled(),
      sfxVolume: gameAudio.getSfxVolume(),
      musicVolume: gameAudio.getMusicVolume(),
      nearPrompt,
      storyBanner: this.storyBanner,
      boss: this.activeBoss
        ? {
            id: this.activeBoss.spec.id,
            nameAr: this.activeBoss.spec.nameAr,
            titleAr: this.activeBoss.spec.titleAr,
            realmNameAr: this.activeBoss.spec.realmNameAr,
            hp: this.activeBoss.hp,
            maxHp: this.activeBoss.maxHp,
            currentMoveAr: this.activeBoss.currentMoveAr,
            enraged: this.activeBoss.hp <= this.activeBoss.maxHp * 0.5,
          }
        : null,
      playerNormX: this.playerPos.x / radiusNorm,
      playerNormZ: this.playerPos.z / radiusNorm,
      playerYaw: this.playerYaw,
      radarDots,
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    this.clock.start();
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.getElapsedTime();

      this.stepSimulation(dt, elapsed);
      this.pipeline.render(this.renderer, this.scene, this.getActiveRenderCamera());
      this.pushHud(false);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    this.frameId = requestAnimationFrame(tick);
  }

  public dispose() {
    this.disposed = true;
    gameAudio.setPlayingPhase(false);
    gameAudio.setBossMode(null);
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.resizeObserver.disconnect();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.toonGrad.dispose();
    this.shadowTex.dispose();
    this.envRT.dispose();
    this.pipeline.dispose();
    this.renderer.dispose();

    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
