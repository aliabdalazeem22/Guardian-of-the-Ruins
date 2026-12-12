import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  AnimalEntity,
  createEmberFiend,
  createLagoonSlime,
  createLightningBeastMonster,
  createPixelBunny,
  createPixelDeer,
  createPixelFox,
  createRuinWraith,
  createShadowBeetle,
  createSpiritMonster,
  createStoneGolem,
  createVoidKnightMonster,
  MonsterEntity,
} from './creatures';
import { createHeroById, HeroRig } from './heroes';
import { CoreItemData, HeroId } from './types';

export const WORLD_PLAYABLE_RADIUS = 175;

export type BiomeId =
  | 'sanctuary'
  | 'meadow'
  | 'deepwoods'
  | 'ruins'
  | 'volcano'
  | 'stormplains';

export interface ObstacleCircle {
  x: number;
  z: number;
  radius: number;
}

export interface VolcanoSpec {
  x: number;
  z: number;
  baseR: number;
  height: number;
  craterR: number;
}

export const VOLCANO_SPOTS: VolcanoSpec[] = [
  { x: 68, z: 72, baseR: 17, height: 13.0, craterR: 4.5 },
  { x: 115, z: 46, baseR: 15, height: 11.2, craterR: 4.0 },
  { x: 46, z: 118, baseR: 15.5, height: 11.6, craterR: 4.2 },
  { x: 118, z: 110, baseR: 18.5, height: 14.8, craterR: 4.9 },
];

export function getBiomeAt(x: number, z: number): BiomeId {
  const distCenter = Math.hypot(x, z);
  if (distCenter < 18.0) return 'sanctuary';
  if (x >= 14 && z < 12) return 'deepwoods';
  if (x >= 15 && z >= 12) return 'volcano';
  if (x < 15 && z >= 16) return 'stormplains';
  if (x < 14 && z < -16) return 'ruins';
  return 'meadow';
}

export function getBiomeClimateAr(biome: BiomeId): string {
  switch (biome) {
    case 'sanctuary':
      return 'مناخ معتدل صافي';
    case 'meadow':
      return 'مناخ ربيعي مشمس';
    case 'deepwoods':
      return 'مناخ رطب غزير الخضرة';
    case 'ruins':
      return 'مناخ غائم وضبابي';
    case 'volcano':
      return 'مناخ بركاني حار ورمادي';
    case 'stormplains':
      return 'مناخ عاصف وممطر بالبرق';
  }
}

export function getZoneNameAr(x: number, z: number): string {
  const d = Math.hypot(x, z);
  if (d < 18.0) return 'ساحة المعبد المركزي';
  if (Math.hypot(x + 92, z + 10) < 26) return 'بلدة المروج والحشائش';
  if (Math.hypot(x + 54, z + 100) < 28) return 'وادي الأطلال والضباب';
  if (Math.hypot(x - 96, z + 48) < 28) return 'غابات السنديان الكثيفة';
  if (Math.hypot(x - 82, z - 82) < 46) return 'براكين اللهب والصهارة';
  if (Math.hypot(x + 68, z - 88) < 34) return 'سهول العواصف والبرق';

  switch (getBiomeAt(x, z)) {
    case 'sanctuary':
      return 'ساحة المعبد المركزي';
    case 'meadow':
      return 'سهول المروج والحشائش';
    case 'deepwoods':
      return 'الغابات العريقة الكثيفة';
    case 'ruins':
      return 'وادي الأطلال والضباب';
    case 'volcano':
      return 'أرض البراكين والصهارة';
    case 'stormplains':
      return 'سهول العواصف والبرق';
  }
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function safeMergeBoxes(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  if (merged) return merged;
  return parts[0];
}

/**
 * Organized multi-biome continuous terrain across a rich 175m-radius continent — zero water anywhere.
 */
export function sampleGroundHeight(x: number, z: number): { height: number; onWater: boolean } {
  const r = Math.hypot(x, z);

  // Organized gentle rolling terrain base
  let h =
    0.45 +
    0.22 * Math.sin(x * 0.032) * Math.cos(z * 0.032) +
    0.08 * Math.sin((x - z) * 0.068);

  // Deepwoods lush elevated forest terrace (Northeast)
  const woodsWeight = smoothstep(14, 42, x) * (1 - smoothstep(8, 30, z));
  h += woodsWeight * (0.42 + 0.12 * Math.sin(x * 0.08));

  // Mossy Ruins flat stepped stone courtyards (Northwest)
  const ruinsWeight = smoothstep(-16, -40, z) * (1 - smoothstep(10, 34, x));
  h = THREE.MathUtils.lerp(h, 0.68 + 0.06 * Math.cos(x * 0.09), ruinsWeight * 0.78);

  // Stormplains elevated thunder ridge (Southwest)
  const stormWeight = smoothstep(16, 44, z) * (1 - smoothstep(10, 34, x));
  h += stormWeight * (0.76 + 0.18 * Math.sin(x * 0.065 + z * 0.065));

  // Volcanic Obsidian Plateau + Conical Volcano Slopes (Southeast)
  const volcanoWeight = smoothstep(15, 46, x) * smoothstep(12, 44, z);
  h += volcanoWeight * 1.25;
  for (const v of VOLCANO_SPOTS) {
    const vd = Math.hypot(x - v.x, z - v.z);
    if (vd < v.baseR) {
      const slope = 1 - smoothstep(v.craterR, v.baseR, vd);
      h += slope * (v.height * 0.34);
    }
  }

  // Gentle Meadow town hill crest in West
  const meadowHill = 1 - smoothstep(18, 52, Math.hypot(x + 92, z + 10));
  h += meadowHill * 0.56;

  // Smoothly flatten distant town plazas so distant buildings & cobble plazas sit level
  const meadowPlaza = 1 - smoothstep(9.0, 17.5, Math.hypot(x + 92, z + 10));
  h = THREE.MathUtils.lerp(h, 1.02, meadowPlaza);

  const ruinsPlaza = 1 - smoothstep(8.5, 16.5, Math.hypot(x + 54, z + 100));
  h = THREE.MathUtils.lerp(h, 0.72, ruinsPlaza);

  const woodsPlaza = 1 - smoothstep(8.5, 16.5, Math.hypot(x - 96, z + 48));
  h = THREE.MathUtils.lerp(h, 1.02, woodsPlaza);

  const stormPlaza = 1 - smoothstep(8.0, 15.5, Math.hypot(x + 76, z - 102));
  h = THREE.MathUtils.lerp(h, 1.38, stormPlaza);

  // Central Sanctuary plaza & stepped dais
  if (r < 18.5) {
    const blend = smoothstep(11.5, 18.5, r);
    let sanctuaryH = 0.54;
    if (r < 2.4) sanctuaryH = 1.02;
    else if (r < 5.6) sanctuaryH = 0.76;
    else if (r < 8.4) sanctuaryH = 0.68;
    h = THREE.MathUtils.lerp(sanctuaryH, h, blend);
  }

  // Towering outer mountain/cliff ridge enclosing the horizon outside playable radius
  if (r > WORLD_PLAYABLE_RADIUS - 3.0) {
    const rim = smoothstep(WORLD_PLAYABLE_RADIUS - 3.0, WORLD_PLAYABLE_RADIUS + 26.0, r);
    h += rim * (8.2 + 1.8 * Math.sin(x * 0.14 + z * 0.12) + 0.8 * Math.cos(x * 0.24));
  }

  return { height: h, onWater: false };
}

// 12 Landmark Gems across the 5 outer biomes (compact, rich exploration)
export const INITIAL_CORES: Omit<CoreItemData, 'collected'>[] = [
  // Meadowlands (West) — 2 Gems
  { id: 0, nameAr: 'زمردة المروج الأولى', x: -46.0, y: 1.4, z: -6.0 },
  { id: 1, nameAr: 'زهرة البلدة القرميدية', x: -92.0, y: 2.0, z: -10.0 },

  // Mossy Ruins (Northwest) — 3 Gems
  { id: 2, nameAr: 'بلورة البوابة المنسية', x: -28.0, y: 1.4, z: -50.0 },
  { id: 3, nameAr: 'قلب قلعة الضباب', x: -54.0, y: 1.4, z: -100.0 },
  { id: 4, nameAr: 'نجمة الرواق الشمالي', x: -14.0, y: 1.4, z: -134.0 },

  // Ancient Deepwoods (Northeast) — 3 Gems
  { id: 5, nameAr: 'جوهرة السنديان الأولى', x: 48.0, y: 1.6, z: -22.0 },
  { id: 6, nameAr: 'ومضة حصن الغابة', x: 96.0, y: 1.7, z: -48.0 },
  { id: 7, nameAr: 'شظية الخلوة الكثيفة', x: 132.0, y: 1.6, z: -16.0 },

  // Volcanoes (Southeast) — 2 Gems
  { id: 8, nameAr: 'جمرة سفح البركان', x: 50.0, y: 2.4, z: 52.0 },
  { id: 9, nameAr: 'قلب الصهارة المتوهج', x: 94.0, y: 2.8, z: 90.0 },

  // Stormplains (Southwest) — 2 Gems
  { id: 10, nameAr: 'درة السهول الرعدية', x: -42.0, y: 2.0, z: 60.0 },
  { id: 11, nameAr: 'شرارة مسلة البرق', x: -76.0, y: 2.2, z: 102.0 },
];

export function createToonGradientMap(): THREE.DataTexture {
  const colors = new Uint8Array([102, 168, 224, 255]);
  const tex = new THREE.DataTexture(colors, 4, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(18, 26, 48, 0.52)');
  grad.addColorStop(0.6, 'rgba(18, 26, 48, 0.22)');
  grad.addColorStop(1, 'rgba(18, 26, 48, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMedievalCobbleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#626878';
  ctx.fillRect(0, 0, 128, 128);

  const stonePalette = ['#9aa0ad', '#888f9e', '#abb1bd', '#7c8290', '#9298a6'];
  const rows = 4;
  const cols = 4;
  const cw = 128 / cols;
  const ch = 128 / rows;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset + 2;
      const y = r * ch + 2;
      const idx = Math.abs(r * 7 + c * 3) % stonePalette.length;
      ctx.fillStyle = stonePalette[idx];
      ctx.fillRect(x, y, cw - 4, ch - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x, y, cw - 4, 3);
      if ((r + c) % 5 === 0) {
        ctx.fillStyle = 'rgba(108,196,74,0.45)';
        ctx.fillRect(x + 2, y + ch - 8, 8, 4);
      }
    }
  }

  ctx.fillStyle = '#b45238';
  ctx.fillRect(0, 0, 10, 128);
  ctx.fillRect(118, 0, 10, 128);
  ctx.fillStyle = '#d46b4c';
  for (let y = 0; y < 128; y += 16) {
    ctx.fillRect(1, y + 1, 8, 13);
    ctx.fillRect(119, y + 1, 8, 13);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

function createTerracottaBrickTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7c3324';
  ctx.fillRect(0, 0, 128, 128);

  const brickTones = ['#c45438', '#d66848', '#b04830', '#e07854'];
  const rows = 8;
  const cols = 4;
  const bw = 128 / cols;
  const bh = 128 / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      ctx.fillStyle = brickTones[Math.abs(r * 5 + c * 3) % brickTones.length];
      ctx.fillRect(c * bw + off + 1.5, r * bh + 1.5, bw - 3, bh - 3);
      ctx.fillStyle = 'rgba(255,228,195,0.18)';
      ctx.fillRect(c * bw + off + 1.5, r * bh + 1.5, bw - 3, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

interface SharedWorldMaterials {
  trunkMat: THREE.MeshToonMaterial;
  barkRidgeMat: THREE.MeshToonMaterial;
  pineTrunkMat: THREE.MeshToonMaterial;
  leafMats: Record<'lush' | 'autumn' | 'dark' | 'pine', [THREE.Material, THREE.Material, THREE.Material]>;
  stoneLightMat: THREE.MeshToonMaterial;
  stoneMidMat: THREE.MeshToonMaterial;
  stoneDarkMat: THREE.MeshToonMaterial;
  mossMat: THREE.MeshToonMaterial;
  woodMat: THREE.MeshToonMaterial;
  woodLightMat: THREE.MeshToonMaterial;
  plasterMat: THREE.MeshToonMaterial;
  terracottaMat: THREE.MeshToonMaterial;
  awningRedMat: THREE.MeshToonMaterial;
  awningWhiteMat: THREE.MeshToonMaterial;
  cobbleMat: THREE.MeshToonMaterial;
  basaltMat: THREE.MeshToonMaterial;
  volcanoRockMat: THREE.MeshToonMaterial;
  emberMat: THREE.MeshStandardMaterial;
  lavaPoolMat: THREE.MeshStandardMaterial;
  stormCrystalMat: THREE.MeshStandardMaterial;
  portalRuneMat: THREE.MeshStandardMaterial;
  portalFieldMat: THREE.MeshBasicMaterial;
  bannerCrimsonMat: THREE.MeshToonMaterial;
  bannerGoldMat: THREE.MeshStandardMaterial;
  chestWoodMat: THREE.MeshToonMaterial;
  chestGoldMat: THREE.MeshStandardMaterial;
  lanternGlowMat: THREE.MeshStandardMaterial;
  windowGlowMat: THREE.MeshStandardMaterial;
}

function createSharedMaterials(toonGrad: THREE.DataTexture): SharedWorldMaterials {
  const cobbleTex = createMedievalCobbleTexture();
  cobbleTex.repeat.set(1, 2.2);
  const brickTex = createTerracottaBrickTexture();
  brickTex.repeat.set(2, 2);

  return {
    trunkMat: new THREE.MeshToonMaterial({ color: 0x8d523c, gradientMap: toonGrad }),
    barkRidgeMat: new THREE.MeshToonMaterial({ color: 0x6e3d2b, gradientMap: toonGrad }),
    pineTrunkMat: new THREE.MeshToonMaterial({ color: 0x683d2b, gradientMap: toonGrad }),
    leafMats: {
      lush: [
        new THREE.MeshToonMaterial({ color: 0x5bc23c, gradientMap: toonGrad }),
        new THREE.MeshToonMaterial({ color: 0x8de24a, gradientMap: toonGrad }),
        new THREE.MeshToonMaterial({ color: 0x3b9630, gradientMap: toonGrad }),
      ],
      autumn: [
        new THREE.MeshToonMaterial({ color: 0xdf8234, gradientMap: toonGrad }),
        new THREE.MeshToonMaterial({ color: 0xf7b23c, gradientMap: toonGrad }),
        new THREE.MeshToonMaterial({ color: 0xb0522a, gradientMap: toonGrad }),
      ],
      dark: [
        new THREE.MeshToonMaterial({ color: 0x388e42, gradientMap: toonGrad }),
        new THREE.MeshToonMaterial({ color: 0x5ab84e, gradientMap: toonGrad }),
        new THREE.MeshToonMaterial({ color: 0x256834, gradientMap: toonGrad }),
      ],
      pine: [
        new THREE.MeshToonMaterial({ color: 0x2e8246, gradientMap: toonGrad }),
        new THREE.MeshToonMaterial({ color: 0x4aa856, gradientMap: toonGrad }),
        new THREE.MeshToonMaterial({ color: 0x1f5c35, gradientMap: toonGrad }),
      ],
    },
    stoneLightMat: new THREE.MeshToonMaterial({ color: 0xb6bcc6, gradientMap: toonGrad }),
    stoneMidMat: new THREE.MeshToonMaterial({ color: 0x9097a6, gradientMap: toonGrad }),
    stoneDarkMat: new THREE.MeshToonMaterial({ color: 0x6b7282, gradientMap: toonGrad }),
    mossMat: new THREE.MeshToonMaterial({ color: 0x6cd146, gradientMap: toonGrad }),
    woodMat: new THREE.MeshToonMaterial({ color: 0x8a5432, gradientMap: toonGrad }),
    woodLightMat: new THREE.MeshToonMaterial({ color: 0xb06f42, gradientMap: toonGrad }),
    plasterMat: new THREE.MeshToonMaterial({ color: 0xf0e6d2, gradientMap: toonGrad }),
    terracottaMat: new THREE.MeshToonMaterial({
      color: 0xffffff,
      map: brickTex,
      gradientMap: toonGrad,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    awningRedMat: new THREE.MeshToonMaterial({ color: 0xe6413b, gradientMap: toonGrad }),
    awningWhiteMat: new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: toonGrad }),
    cobbleMat: new THREE.MeshToonMaterial({
      color: 0xffffff,
      map: cobbleTex,
      gradientMap: toonGrad,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    basaltMat: new THREE.MeshToonMaterial({ color: 0x2f283d, gradientMap: toonGrad }),
    volcanoRockMat: new THREE.MeshToonMaterial({ color: 0x241c2b, gradientMap: toonGrad }),
    emberMat: new THREE.MeshStandardMaterial({
      color: 0xff8a2b,
      emissive: 0xff3b0a,
      emissiveIntensity: 2.2,
      roughness: 0.15,
    }),
    lavaPoolMat: new THREE.MeshStandardMaterial({
      color: 0xffa62b,
      emissive: 0xff4500,
      emissiveIntensity: 2.75,
      roughness: 0.1,
    }),
    stormCrystalMat: new THREE.MeshStandardMaterial({
      color: 0x67f3ff,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.1,
      roughness: 0.12,
    }),
    portalRuneMat: new THREE.MeshStandardMaterial({
      color: 0x67f5ff,
      emissive: 0x16d2ff,
      emissiveIntensity: 2.35,
      roughness: 0.1,
      metalness: 0.1,
    }),
    portalFieldMat: new THREE.MeshBasicMaterial({
      color: 0x4df0ff,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    bannerCrimsonMat: new THREE.MeshToonMaterial({ color: 0xc8282d, gradientMap: toonGrad }),
    bannerGoldMat: new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xb45309,
      emissiveIntensity: 0.35,
      metalness: 0.65,
      roughness: 0.25,
    }),
    chestWoodMat: new THREE.MeshToonMaterial({ color: 0x7a462a, gradientMap: toonGrad }),
    chestGoldMat: new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xb45309,
      emissiveIntensity: 0.55,
      metalness: 0.72,
      roughness: 0.24,
    }),
    lanternGlowMat: new THREE.MeshStandardMaterial({
      color: 0xffe48f,
      emissive: 0xff9d2e,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    }),
    windowGlowMat: new THREE.MeshStandardMaterial({
      color: 0xffda75,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    }),
  };
}

/**
 * Handcrafted Cubic Voxel Oak Tree matching Image 2 (blocky flared roots + stepped voxel canopy clusters)
 */
function createBroadleafOakTree(
  mats: SharedWorldMaterials,
  scale: number,
  variant: 'lush' | 'autumn' | 'dark' = 'lush'
): THREE.Group {
  const tree = new THREE.Group();
  const [leafMatA, leafMatB, leafMatC] = mats.leafMats[variant];

  // Stepped voxel trunk
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.9, 0.68), mats.trunkMat);
  trunk.position.y = 0.95;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const barkFront = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.4, 0.78), mats.barkRidgeMat);
  barkFront.position.y = 0.72;
  barkFront.castShadow = true;
  tree.add(barkFront);

  // Flared voxel roots at 4 cardinal angles
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const root = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.42, 0.48),
      i % 2 === 0 ? mats.trunkMat : mats.barkRidgeMat
    );
    root.position.set(Math.cos(a) * 0.44, 0.2, Math.sin(a) * 0.44);
    root.rotation.y = -a + Math.PI / 2;
    root.castShadow = true;
    root.receiveShadow = true;
    tree.add(root);
  }

  const canopyGroup = new THREE.Group();
  canopyGroup.position.y = 1.95;
  canopyGroup.name = 'canopy';
  tree.add(canopyGroup);

  const cubes: Array<{ pos: [number, number, number]; size: [number, number, number]; mat: THREE.Material }> = [
    { pos: [0, 0.65, 0], size: [2.2, 1.3, 2.2], mat: leafMatA },
    { pos: [0, 1.45, 0], size: [1.55, 0.75, 1.55], mat: leafMatB },
    { pos: [-0.95, 0.35, 0.35], size: [1.05, 0.88, 1.05], mat: leafMatC },
    { pos: [0.98, 0.42, -0.25], size: [1.08, 0.92, 1.08], mat: leafMatB },
    { pos: [0.22, 0.38, 0.96], size: [1.02, 0.84, 0.98], mat: leafMatB },
    { pos: [-0.28, 0.42, -0.98], size: [1.1, 0.88, 0.95], mat: leafMatC },
    { pos: [0.45, 1.12, 0.48], size: [0.85, 0.65, 0.85], mat: leafMatB },
  ];

  cubes.forEach((c) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...c.size), c.mat);
    mesh.position.set(...c.pos);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    canopyGroup.add(mesh);
  });

  tree.scale.setScalar(scale);
  return tree;
}

/**
 * Handcrafted Stepped Voxel Pine Tree matching Image 2
 */
function createPineTree(mats: SharedWorldMaterials, scale: number): THREE.Group {
  const tree = new THREE.Group();
  const [pA, pB, pC] = mats.leafMats.pine;

  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.65, 0.54), mats.pineTrunkMat);
  trunk.position.y = 0.82;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const canopy = new THREE.Group();
  canopy.name = 'canopy';
  canopy.position.y = 1.25;
  tree.add(canopy);

  const tiers: Array<{ y: number; w: number; h: number; mat: THREE.Material; rot: number }> = [
    { y: 0.38, w: 2.25, h: 0.78, mat: pC, rot: 0 },
    { y: 1.04, w: 1.78, h: 0.74, mat: pA, rot: 0.14 },
    { y: 1.68, w: 1.28, h: 0.68, mat: pB, rot: -0.1 },
    { y: 2.26, w: 0.74, h: 0.64, mat: pB, rot: 0.08 },
  ];

  tiers.forEach((tr) => {
    const tierMesh = new THREE.Mesh(new THREE.BoxGeometry(tr.w, tr.h, tr.w), tr.mat);
    tierMesh.position.y = tr.y;
    tierMesh.rotation.y = tr.rot;
    tierMesh.castShadow = true;
    tierMesh.receiveShadow = true;
    canopy.add(tierMesh);
  });

  tree.scale.setScalar(scale);
  return tree;
}

/**
 * Glowing Cyan Rune Portal Gate + Crystal Pedestals + Banners matching Image 2!
 */
function createRunePortalGate(mats: SharedWorldMaterials, rotY = 0): THREE.Group {
  const gate = new THREE.Group();

  const gateFooting = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.85, 2.8), mats.stoneDarkMat);
  gateFooting.position.set(0, -0.4, 0.15);
  gateFooting.receiveShadow = true;
  gate.add(gateFooting);

  // Wide stone stepped stairs in front
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(4.4 - s * 0.2, 0.18, 1.4 - s * 0.36),
      s % 2 === 0 ? mats.stoneLightMat : mats.stoneMidMat
    );
    step.position.set(0, 0.09 + s * 0.16, 1.05 - s * 0.34);
    step.castShadow = true;
    step.receiveShadow = true;
    gate.add(step);
  }

  // Left & Right Stone Masonry Pillars
  for (const sx of [-2.05, 2.05]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.55, 1.55), mats.stoneDarkMat);
    base.position.set(sx, 0.28, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    gate.add(base);

    const col = new THREE.Mesh(new THREE.BoxGeometry(1.24, 3.6, 1.24), mats.stoneMidMat);
    col.position.set(sx, 2.35, 0);
    col.castShadow = true;
    col.receiveShadow = true;
    gate.add(col);

    // Protruding masonry voxel blocks for handcrafted texture
    const blockA = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.64, 0.9), mats.stoneLightMat);
    blockA.position.set(sx, 1.45, 0.1);
    blockA.castShadow = true;
    const blockB = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.58, 1.38), mats.stoneDarkMat);
    blockB.position.set(sx, 2.95, -0.04);
    blockB.castShadow = true;
    gate.add(blockA, blockB);
  }

  // Stepped Stone Arch Lintel & Battlements
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.92, 1.36), mats.stoneMidMat);
  lintel.position.set(0, 4.35, 0);
  lintel.castShadow = true;
  lintel.receiveShadow = true;
  gate.add(lintel);

  const capRow = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.45, 1.1), mats.stoneLightMat);
  capRow.position.set(0, 5.02, 0);
  capRow.castShadow = true;
  gate.add(capRow);

  for (const mx of [-2.1, -0.7, 0.7, 2.1]) {
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.48, 0.9), mats.stoneDarkMat);
    merlon.position.set(mx, 5.38, 0);
    merlon.castShadow = true;
    gate.add(merlon);
  }

  // Glowing Cyan Inner Rune Arch Frame + Translucent Energy Curtain
  const innerL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.45, 0.34), mats.portalRuneMat);
  innerL.position.set(-1.32, 2.15, 0);
  const innerR = innerL.clone();
  innerR.position.x = 1.32;
  const innerTop = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.26, 0.34), mats.portalRuneMat);
  innerTop.position.set(0, 3.82, 0);
  const innerBot = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.14, 0.55), mats.portalRuneMat);
  innerBot.position.set(0, 0.48, 0);
  const portalField = new THREE.Mesh(new THREE.PlaneGeometry(2.45, 3.25), mats.portalFieldMat);
  portalField.position.set(0, 2.15, 0);
  gate.add(innerL, innerR, innerTop, innerBot, portalField);

  // Two Hanging Crimson & Gold Medieval Banners on Front Pillars
  for (const sx of [-2.05, 2.05]) {
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.1, 0.1), mats.woodMat);
    rod.position.set(sx, 3.42, 0.72);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.15, 0.06), mats.bannerCrimsonMat);
    cloth.position.set(sx, 2.78, 0.74);
    cloth.castShadow = true;
    const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.08), mats.bannerGoldMat);
    emblem.position.set(sx, 2.86, 0.75);
    gate.add(rod, cloth, emblem);
  }

  // Two Flanking Crystal Pedestals
  for (const sx of [-3.35, 3.35]) {
    const pedBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 1.1), mats.stoneDarkMat);
    pedBase.position.set(sx, 0.22, 0.72);
    pedBase.castShadow = true;
    pedBase.receiveShadow = true;
    const pedMid = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.72, 0.84), mats.stoneLightMat);
    pedMid.position.set(sx, 0.8, 0.72);
    pedMid.castShadow = true;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), mats.portalRuneMat);
    crystal.position.set(sx, 1.56, 0.72);
    gate.add(pedBase, pedMid, crystal);
  }

  gate.rotation.y = rotY;
  return gate;
}

/**
 * Market Stall with Red-and-White Striped Awning & Hanging Lantern matching Image 2!
 */
function createMarketStall(
  mats: SharedWorldMaterials,
  rotY: number,
  flameOut: THREE.Mesh[]
): THREE.Group {
  const stall = new THREE.Group();

  const stallFooting = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.85, 2.85), mats.stoneDarkMat);
  stallFooting.position.set(0, -0.4, 0.05);
  stallFooting.receiveShadow = true;
  stall.add(stallFooting);

  // Wooden base deck & counter
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.2, 2.5), mats.woodMat);
  deck.position.y = 0.1;
  deck.receiveShadow = true;
  stall.add(deck);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.78, 0.85), mats.woodLightMat);
  counter.position.set(0, 0.56, 0.72);
  counter.castShadow = true;
  counter.receiveShadow = true;
  stall.add(counter);

  // Corner timber posts
  for (const sx of [-1.45, 1.45]) {
    for (const sz of [-1.02, 1.02]) {
      const h = sz < 0 ? 2.55 : 2.15;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, h, 0.2), mats.woodMat);
      post.position.set(sx, h / 2 + 0.15, sz);
      post.castShadow = true;
      stall.add(post);
    }
  }

  // Alternating Red & White Striped Awning Roof
  const stripes = 6;
  const stripeW = 3.45 / stripes;
  for (let i = 0; i < stripes; i++) {
    const x = -3.45 / 2 + stripeW * (i + 0.5);
    const mat = i % 2 === 0 ? mats.awningRedMat : mats.awningWhiteMat;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(stripeW + 0.01, 0.14, 2.65), mat);
    panel.position.set(x, 2.48, 0.05);
    panel.rotation.x = 0.22;
    panel.castShadow = true;
    panel.receiveShadow = true;
    stall.add(panel);

    const valance = new THREE.Mesh(new THREE.BoxGeometry(stripeW + 0.01, 0.28, 0.12), mat);
    valance.position.set(x, 2.08, 1.3);
    valance.castShadow = true;
    stall.add(valance);
  }

  // Hanging lantern on left corner pole
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.14), mats.woodMat);
  arm.position.set(-1.72, 2.12, 1.02);
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.24), mats.lanternGlowMat);
  lantern.position.set(-1.95, 1.88, 1.02);
  flameOut.push(lantern);
  stall.add(arm, lantern);

  // Merchandise crates on & beside counter
  const crateA = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.54, 0.58), mats.woodLightMat);
  crateA.position.set(-1.95, 0.28, 0.65);
  crateA.castShadow = true;
  const crateB = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.46, 0.5), mats.woodMat);
  crateB.position.set(-1.88, 0.78, 0.62);
  crateB.rotation.y = 0.22;
  crateB.castShadow = true;
  const jar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.32), mats.mossMat);
  jar.position.set(0.6, 1.12, 0.72);
  stall.add(crateA, crateB, jar);

  stall.rotation.y = rotY;
  return stall;
}

/**
 * Wooden Rail Fence Segment matching Image 2
 */
function createWoodenFenceSegment(mats: SharedWorldMaterials, rotY: number, posts = 3): THREE.Group {
  const fence = new THREE.Group();
  const span = 1.45;
  const totalW = (posts - 1) * span;

  for (let i = 0; i < posts; i++) {
    const x = -totalW / 2 + i * span;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.96, 0.2), mats.woodMat);
    post.position.set(x, 0.48, 0);
    post.castShadow = true;
    post.receiveShadow = true;
    fence.add(post);
  }

  for (const ry of [0.36, 0.72]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.18, 0.12, 0.1), mats.woodLightMat);
    rail.position.set(0, ry, 0);
    rail.castShadow = true;
    fence.add(rail);
  }

  fence.rotation.y = rotY;
  return fence;
}

/**
 * Stacked Wooden Cargo Crates matching Image 2
 */
function createCrateStack(mats: SharedWorldMaterials, rotY: number): THREE.Group {
  const stack = new THREE.Group();
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.72), mats.woodLightMat);
  c1.position.set(-0.38, 0.36, 0);
  c1.castShadow = true;
  c1.receiveShadow = true;
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.68), mats.woodMat);
  c2.position.set(0.42, 0.34, 0.14);
  c2.rotation.y = 0.25;
  c2.castShadow = true;
  c2.receiveShadow = true;
  const c3 = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.54), mats.woodLightMat);
  c3.position.set(-0.18, 0.98, 0.05);
  c3.rotation.y = -0.18;
  c3.castShadow = true;
  stack.add(c1, c2, c3);
  stack.rotation.y = rotY;
  return stack;
}

/**
 * Terraced Voxel Stone Cliff Ledge with Grass Cap matching Image 2 background terraces
 */
function createTerracedStoneLedge(mats: SharedWorldMaterials, rotY: number, width = 5.4): THREE.Group {
  const ledge = new THREE.Group();
  const blocks = Math.max(3, Math.round(width / 1.35));
  const footing = new THREE.Mesh(new THREE.BoxGeometry(blocks * 1.38 + 0.25, 0.85, 1.9), mats.stoneDarkMat);
  footing.position.set(0, -0.4, 0.04);
  footing.receiveShadow = true;
  ledge.add(footing);

  for (let i = 0; i < blocks; i++) {
    const t = i - (blocks - 1) / 2;
    const h = 1.65 + (i % 2 === 0 ? 0.55 : 0.0);
    const stone = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, h, 1.65),
      i % 2 === 0 ? mats.stoneMidMat : mats.stoneDarkMat
    );
    stone.position.set(t * 1.32, h / 2, (i % 2) * 0.12);
    stone.castShadow = true;
    stone.receiveShadow = true;
    ledge.add(stone);

    const grassCap = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.26, 1.7), mats.mossMat);
    grassCap.position.set(t * 1.32, h + 0.12, (i % 2) * 0.12);
    grassCap.castShadow = true;
    grassCap.receiveShadow = true;
    ledge.add(grassCap);
  }
  ledge.rotation.y = rotY;
  return ledge;
}

function createRuinPillar(mats: SharedWorldMaterials, heightUnits = 3.4, broken = false): THREE.Group {
  const pillar = new THREE.Group();

  const subPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.85, 1.38), mats.stoneDarkMat);
  subPlinth.position.y = -0.4;
  subPlinth.receiveShadow = true;
  pillar.add(subPlinth);

  const plinth1 = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.3, 1.24), mats.stoneDarkMat);
  plinth1.position.y = 0.15;
  plinth1.castShadow = true;
  plinth1.receiveShadow = true;
  pillar.add(plinth1);

  const plinth2 = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.24, 0.96), mats.stoneLightMat);
  plinth2.position.y = 0.42;
  plinth2.castShadow = true;
  plinth2.receiveShadow = true;
  pillar.add(plinth2);

  const blockCount = broken ? 2 : Math.max(3, Math.round(heightUnits / 0.72));
  let curY = 0.54;
  for (let i = 0; i < blockCount; i++) {
    const w = i % 2 === 0 ? 0.72 : 0.64;
    const h = 0.68;
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, w),
      i % 2 === 0 ? mats.stoneLightMat : mats.stoneDarkMat
    );
    block.position.set((i % 2 === 0 ? 1 : -1) * 0.02, curY + h / 2, 0);
    block.rotation.y = i * 0.08;
    block.castShadow = true;
    block.receiveShadow = true;
    pillar.add(block);
    curY += h;
  }

  if (!broken) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.28, 1.04), mats.stoneLightMat);
    cap.position.y = curY + 0.14;
    cap.castShadow = true;
    cap.receiveShadow = true;
    pillar.add(cap);

    const moss = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.1, 0.88), mats.mossMat);
    moss.position.y = curY + 0.32;
    moss.castShadow = true;
    pillar.add(moss);
  } else {
    const jagged = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.26, 0.52), mats.stoneLightMat);
    jagged.position.set(-0.1, curY + 0.12, 0.05);
    jagged.rotation.z = 0.18;
    jagged.castShadow = true;
    pillar.add(jagged);
  }

  return pillar;
}

function createMossyRuinWall(mats: SharedWorldMaterials, rotY: number, length = 4.2): THREE.Group {
  const wall = new THREE.Group();
  const segCount = Math.max(3, Math.round(length / 1.05));
  const wallFooting = new THREE.Mesh(new THREE.BoxGeometry(segCount * 1.05 + 0.2, 0.85, 0.82), mats.stoneDarkMat);
  wallFooting.position.y = -0.4;
  wallFooting.receiveShadow = true;
  wall.add(wallFooting);

  for (let i = 0; i < segCount; i++) {
    const t = i - (segCount - 1) / 2;
    const h = i === 0 || i === segCount - 1 ? 1.65 : 0.84 + (i % 2) * 0.38;
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(1.08, h, 0.64),
      i % 2 === 0 ? mats.stoneLightMat : mats.stoneDarkMat
    );
    seg.position.set(t * 0.98, h / 2, (i % 2 === 0 ? 1 : -1) * 0.03);
    seg.castShadow = true;
    seg.receiveShadow = true;
    wall.add(seg);

    if (i % 2 === 0) {
      const moss = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.12, 0.5), mats.mossMat);
      moss.position.set(t * 0.98, h + 0.05, 0);
      moss.castShadow = true;
      wall.add(moss);
    }
  }
  wall.rotation.y = rotY;
  return wall;
}

function createRuinArchway(mats: SharedWorldMaterials, rotY: number, scale = 1.0): THREE.Group {
  const arch = new THREE.Group();

  const colL = createRuinPillar(mats, 3.6, false);
  colL.position.set(-2.35, 0, 0);
  const colR = createRuinPillar(mats, 3.6, false);
  colR.position.set(2.35, 0, 0);

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.68, 1.1), mats.stoneMidMat);
  lintel.position.set(0, 3.65, 0);
  lintel.castShadow = true;
  lintel.receiveShadow = true;

  const lintelMoss = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.16, 0.92), mats.mossMat);
  lintelMoss.position.set(0, 4.05, 0);
  lintelMoss.castShadow = true;

  arch.add(colL, colR, lintel, lintelMoss);
  arch.rotation.y = rotY;
  arch.scale.setScalar(scale);
  return arch;
}

function createMedievalBrickHouse(mats: SharedWorldMaterials, rotY: number): THREE.Group {
  const house = new THREE.Group();

  const subPlinth = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.95, 4.8), mats.stoneDarkMat);
  subPlinth.position.y = -0.45;
  subPlinth.receiveShadow = true;
  house.add(subPlinth);

  const base = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 4.4), mats.stoneDarkMat);
  base.position.y = 0.22;
  base.castShadow = true;
  base.receiveShadow = true;
  house.add(base);

  const lower = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.5, 3.8), mats.stoneLightMat);
  lower.position.y = 1.15;
  lower.castShadow = true;
  lower.receiveShadow = true;
  house.add(lower);

  const upper = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.55, 4.0), mats.plasterMat);
  upper.position.y = 2.65;
  upper.castShadow = true;
  upper.receiveShadow = true;
  house.add(upper);

  for (const sx of [-2.35, 2.35]) {
    for (const sz of [-1.95, 1.95]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.1, 0.24), mats.woodMat);
      beam.position.set(sx, 1.9, sz);
      beam.castShadow = true;
      house.add(beam);
    }
  }

  const roofL = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.26, 2.75), mats.terracottaMat);
  roofL.position.set(0, 4.08, -1.05);
  roofL.rotation.x = 0.56;
  roofL.castShadow = true;
  roofL.receiveShadow = true;

  const roofR = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.26, 2.75), mats.terracottaMat);
  roofR.position.set(0, 4.08, 1.05);
  roofR.rotation.x = -0.56;
  roofR.castShadow = true;
  roofR.receiveShadow = true;

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(5.45, 0.26, 0.34), mats.stoneDarkMat);
  ridge.position.set(0, 4.78, 0);
  ridge.castShadow = true;
  house.add(roofL, roofR, ridge);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.75, 0.68), mats.stoneMidMat);
  chimney.position.set(1.65, 4.75, -0.7);
  chimney.castShadow = true;
  house.add(chimney);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.45, 0.2), mats.woodMat);
  door.position.set(0, 1.12, 1.92);
  house.add(door);

  const win1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.16), mats.windowGlowMat);
  win1.position.set(-1.35, 2.68, 2.02);
  const win2 = win1.clone();
  win2.position.x = 1.35;
  house.add(win1, win2);

  house.rotation.y = rotY;
  return house;
}

function createMedievalCart(mats: SharedWorldMaterials, rotY: number): THREE.Group {
  const cart = new THREE.Group();

  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.22, 2.2), mats.woodMat);
  bed.position.y = 0.52;
  bed.castShadow = true;
  cart.add(bed);

  for (const sx of [-0.66, 0.66]) {
    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 2.15), mats.woodMat);
    sideRail.position.set(sx, 0.82, 0);
    sideRail.castShadow = true;
    cart.add(sideRail);

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 10), mats.trunkMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(sx * 1.18, 0.42, -0.2);
    wheel.castShadow = true;
    cart.add(wheel);
  }

  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.62, 0.75), mats.plasterMat);
  crate.position.set(-0.18, 0.92, -0.25);
  crate.castShadow = true;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.64, 8), mats.barkRidgeMat);
  barrel.position.set(0.26, 0.94, 0.45);
  barrel.castShadow = true;
  cart.add(crate, barrel);

  cart.rotation.y = rotY;
  return cart;
}

function createMedievalWell(mats: SharedWorldMaterials): THREE.Group {
  const well = new THREE.Group();

  const subPlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.45, 0.85, 10), mats.stoneDarkMat);
  subPlinth.position.y = -0.4;
  subPlinth.receiveShadow = true;
  well.add(subPlinth);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.72, 10), mats.stoneMidMat);
  rim.position.y = 0.36;
  rim.castShadow = true;
  rim.receiveShadow = true;

  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(0.84, 0.84, 0.74, 10),
    new THREE.MeshStandardMaterial({
      color: 0x38e8ff,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.15,
      roughness: 0.25,
    })
  );
  core.position.y = 0.32;

  for (const sx of [-0.92, 0.92]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.85, 0.18), mats.woodMat);
    post.position.set(sx, 1.25, 0);
    post.castShadow = true;
    well.add(post);
  }

  const roofA = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.18, 1.35), mats.terracottaMat);
  roofA.position.set(0, 2.38, -0.48);
  roofA.rotation.x = 0.54;
  roofA.castShadow = true;
  const roofB = roofA.clone();
  roofB.position.z = 0.48;
  roofB.rotation.x = -0.54;

  well.add(rim, core, roofA, roofB);
  return well;
}

function createMedievalBanner(mats: SharedWorldMaterials, colorHex: number): THREE.Group {
  const b = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 6), mats.woodMat);
  pole.position.y = 1.6;
  pole.castShadow = true;

  const cross = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.09, 0.09), mats.woodMat);
  cross.position.set(0, 2.95, 0);

  const cloth = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 1.45, 0.05),
    new THREE.MeshToonMaterial({ color: colorHex, gradientMap: mats.stoneDarkMat.gradientMap })
  );
  cloth.position.set(0, 2.2, 0.05);
  cloth.castShadow = true;

  b.add(pole, cross, cloth);
  return b;
}

function createStoneLanternPost(
  mats: SharedWorldMaterials,
  flameOut: THREE.Mesh[]
): THREE.Group {
  const g = new THREE.Group();

  const subPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.75, 0.66), mats.stoneDarkMat);
  subPlinth.position.y = -0.35;
  subPlinth.receiveShadow = true;
  g.add(subPlinth);

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.56), mats.stoneDarkMat);
  base.position.y = 0.14;
  base.castShadow = true;
  base.receiveShadow = true;

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.65, 0.24), mats.woodMat);
  post.position.y = 1.1;
  post.castShadow = true;

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.18), mats.woodMat);
  arm.position.set(0.18, 1.9, 0);
  arm.castShadow = true;

  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.42), mats.stoneDarkMat);
  cap.position.set(0.36, 1.82, 0);
  cap.castShadow = true;

  const flame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), mats.lanternGlowMat);
  flame.position.set(0.36, 1.64, 0);
  flameOut.push(flame);

  g.add(base, post, arm, cap, flame);
  return g;
}

function createCampfire(mats: SharedWorldMaterials, flameOut: THREE.Mesh[]): THREE.Group {
  const cf = new THREE.Group();

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.28), mats.stoneDarkMat);
    stone.position.set(Math.cos(a) * 0.52, 0.11, Math.sin(a) * 0.52);
    stone.rotation.y = a;
    stone.castShadow = true;
    cf.add(stone);
  }

  for (let i = 0; i < 2; i++) {
    const log = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 0.14), mats.woodMat);
    log.position.y = 0.12;
    log.rotation.y = (i * Math.PI) / 2 + 0.3;
    log.castShadow = true;
    cf.add(log);
  }

  const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), mats.lanternGlowMat);
  flame.position.y = 0.36;
  flame.scale.set(1, 1.45, 1);
  flameOut.push(flame);
  cf.add(flame);

  return cf;
}

function createWatchtowerOutpost(mats: SharedWorldMaterials, rotY: number): THREE.Group {
  const tower = new THREE.Group();

  const subPlinth = new THREE.Mesh(new THREE.BoxGeometry(4.85, 0.95, 4.85), mats.stoneDarkMat);
  subPlinth.position.y = -0.45;
  subPlinth.receiveShadow = true;
  tower.add(subPlinth);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.65, 4.4), mats.stoneDarkMat);
  plinth.position.y = 0.32;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  tower.add(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(3.3, 3.5, 3.3), mats.stoneMidMat);
  body.position.y = 2.4;
  body.castShadow = true;
  body.receiveShadow = true;
  tower.add(body);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.45, 4.0), mats.stoneLightMat);
  deck.position.y = 4.35;
  deck.castShadow = true;
  deck.receiveShadow = true;
  tower.add(deck);

  for (const sx of [-1.62, 1.62]) {
    for (const sz of [-1.62, 1.62]) {
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.58, 0.65), mats.stoneDarkMat);
      merlon.position.set(sx, 4.85, sz);
      merlon.castShadow = true;
      tower.add(merlon);
    }
  }

  const spireRoof = new THREE.Mesh(new THREE.ConeGeometry(2.65, 2.1, 4), mats.terracottaMat);
  spireRoof.position.y = 5.95;
  spireRoof.rotation.y = Math.PI / 4;
  spireRoof.castShadow = true;
  tower.add(spireRoof);

  tower.rotation.y = rotY;
  return tower;
}

function createObsidianObelisk(mats: SharedWorldMaterials, scale = 1.0): THREE.Group {
  const obelisk = new THREE.Group();

  const subPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.85, 1.6), mats.basaltMat);
  subPlinth.position.y = -0.4;
  subPlinth.receiveShadow = true;

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 1.4), mats.basaltMat);
  base.position.y = 0.25;
  base.castShadow = true;
  base.receiveShadow = true;

  const spire = new THREE.Mesh(new THREE.BoxGeometry(0.78, 2.9, 0.78), mats.basaltMat);
  spire.position.y = 1.85;
  spire.castShadow = true;

  const runeBand = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.24, 0.86), mats.emberMat);
  runeBand.position.y = 1.95;

  const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), mats.emberMat);
  tip.position.y = 3.75;

  obelisk.add(subPlinth, base, spire, runeBand, tip);
  obelisk.scale.setScalar(scale);
  return obelisk;
}

function createVolcano(
  mats: SharedWorldMaterials,
  spec: VolcanoSpec,
  lavaOut: THREE.Mesh[]
): THREE.Group {
  const vGroup = new THREE.Group();

  const tierCount = 5;
  const tierH = spec.height / tierCount;
  for (let i = 0; i < tierCount; i++) {
    const t = i / tierCount;
    const rBot = THREE.MathUtils.lerp(spec.baseR * 0.72, spec.craterR + 1.4, t);
    const rTop = THREE.MathUtils.lerp(spec.baseR * 0.58, spec.craterR, t);
    const tier = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, tierH + 0.6, 10),
      i % 2 === 0 ? mats.volcanoRockMat : mats.basaltMat
    );
    tier.position.y = i * tierH + tierH * 0.5;
    tier.rotation.y = i * 0.31;
    tier.castShadow = true;
    tier.receiveShadow = true;
    vGroup.add(tier);
  }

  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const tooth = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.9 + (i % 3) * 0.65, 2.0),
      i % 2 === 0 ? mats.volcanoRockMat : mats.basaltMat
    );
    tooth.position.set(
      Math.cos(a) * spec.craterR,
      spec.height + 0.5,
      Math.sin(a) * spec.craterR
    );
    tooth.rotation.y = -a;
    tooth.castShadow = true;
    vGroup.add(tooth);
  }

  const lavaPool = new THREE.Mesh(
    new THREE.CylinderGeometry(spec.craterR * 0.88, spec.craterR * 0.72, 0.8, 12),
    mats.lavaPoolMat
  );
  lavaPool.position.y = spec.height - 0.15;
  lavaOut.push(lavaPool);
  vGroup.add(lavaPool);

  for (let v = 0; v < 4; v++) {
    const va = (v / 4) * Math.PI * 2 + 0.4;
    const vein = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, spec.height * 0.78, 0.75),
      mats.emberMat
    );
    vein.position.set(
      Math.cos(va) * (spec.craterR + spec.baseR * 0.25),
      spec.height * 0.45,
      Math.sin(va) * (spec.craterR + spec.baseR * 0.25)
    );
    vein.rotation.y = -va + Math.PI / 2;
    vein.rotation.x = 0.58;
    vGroup.add(vein);
  }

  return vGroup;
}

function createStormPylon(mats: SharedWorldMaterials): THREE.Group {
  const pylon = new THREE.Group();
  const subPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.85, 1.6), mats.stoneDarkMat);
  subPlinth.position.y = -0.4;
  subPlinth.receiveShadow = true;
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.6, 1.4), mats.stoneDarkMat);
  base.position.y = 0.3;
  base.castShadow = true;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.68, 3.2, 0.68), mats.stoneMidMat);
  shaft.position.y = 2.0;
  shaft.castShadow = true;
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.09, 6, 12), mats.stormCrystalMat);
  coil.rotation.x = Math.PI / 2;
  coil.position.y = 3.1;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), mats.stormCrystalMat);
  gem.position.y = 4.05;
  pylon.add(subPlinth, base, shaft, coil, gem);
  return pylon;
}

export interface WorldMote {
  x: number;
  y: number;
  z: number;
  phase: number;
  speed: number;
}

export interface BreakableUrn {
  id: number;
  group: THREE.Group;
  crystal: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  broken: boolean;
  heals: boolean;
  colorHex: number;
}

export interface TreasureChestEntity {
  id: number;
  nameAr: string;
  tier: 1 | 2 | 3;
  x: number;
  y: number;
  z: number;
  group: THREE.Group;
  lidPivot: THREE.Group;
  beaconBeam: THREE.Mesh;
  gemOrb: THREE.Mesh;
  opened: boolean;
  openProgress: number;
}

export interface WorldBuildResult {
  worldGroup: THREE.Group;
  sunbeamGroup: THREE.Group;
  nonOutlinedGround: THREE.Object3D[];
  sunbeamMeshes: THREE.Mesh[];
  campfireFlames: THREE.Mesh[];
  volcanoLavaMeshes: THREE.Mesh[];
  heroes: Record<HeroId, HeroRig>;
  obstacles: ObstacleCircle[];
  coreObjects: Array<{
    id: number;
    group: THREE.Group;
    crystal: THREE.Mesh;
    ring: THREE.Mesh;
    baseY: number;
    collected: boolean;
  }>;
  chests: TreasureChestEntity[];
  breakables: BreakableUrn[];
  shrineSockets: THREE.Mesh[];
  shrineBeacon: THREE.Mesh;
  shrineHaloRing: THREE.Mesh;
  shrineOrbitRing: THREE.Mesh;
  animals: AnimalEntity[];
  monsters: MonsterEntity[];
  butterflies: Array<{
    group: THREE.Group;
    wingL: THREE.Mesh;
    wingR: THREE.Mesh;
    anchor: THREE.Vector3;
    phase: number;
    radius: number;
    speed: number;
  }>;
  animatedTrees: Array<{ group: THREE.Group; swayBoost: number }>;
  worldMoteMesh: THREE.InstancedMesh;
  worldMotes: WorldMote[];
  weatherRainMesh: THREE.InstancedMesh;
  weatherMoteMesh: THREE.InstancedMesh;
  grassInst: THREE.InstancedMesh;
  grassMaxCount: number;
  flowerInst: THREE.InstancedMesh;
  flowerMaxCount: number;
  waterUniforms: {
    uTime: { value: number };
    uWaveStrength: { value: number };
    uGrassLength: { value: number };
  };
  dustMesh: THREE.InstancedMesh;
  projectileMesh: THREE.InstancedMesh;
  arrowMesh: THREE.InstancedMesh;
  slashMesh: THREE.Mesh;
  lightningLines: THREE.Line[];
  shockwaveMesh: THREE.Mesh;
}

export function buildGameWorld(
  scene: THREE.Scene,
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): WorldBuildResult {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const mats = createSharedMaterials(toonGrad);
  const obstacles: ObstacleCircle[] = [];
  const animatedTrees: Array<{ group: THREE.Group; swayBoost: number }> = [];
  const campfireFlames: THREE.Mesh[] = [];
  const volcanoLavaMeshes: THREE.Mesh[] = [];
  const waterUniforms = {
    uTime: { value: 0 },
    uWaveStrength: { value: 1.0 },
    uGrassLength: { value: 1.32 },
  };

  // 1. Crisp 6-Biome Continuous Terrain (440 x 440, 300 x 300 segments — Image-2 grass & sandy dirt trails)
  const terrainSize = 440;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, 300, 300);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);

  const cMeadow = new THREE.Color(0x5ed344);
  const cMeadowWarm = new THREE.Color(0x8ce54c);
  const cRuins = new THREE.Color(0x70b454);
  const cDeepwoods = new THREE.Color(0x3b8e40);
  const cDeepwoodsMoss = new THREE.Color(0x52aa4a);
  const cVolcano = new THREE.Color(0x3a2c42);
  const cVolcanoAsh = new THREE.Color(0x251c2c);
  const cStorm = new THREE.Color(0x4e7060);
  const cStormSlate = new THREE.Color(0x3f5a6a);
  const cDirtPath = new THREE.Color(0xd9a85e);
  const cDirtEdge = new THREE.Color(0xc28f48);
  const cStonePath = new THREE.Color(0x9ca2ae);
  const cCliff = new THREE.Color(0x586070);
  const tmpCol = new THREE.Color();
  const cBlend = new THREE.Color();

  // 5 Organized Medieval Dirt & Stepping-Stone Highways connecting Sanctuary to each Biome
  const roadAxes: Array<{ x1: number; z1: number; x2: number; z2: number }> = [
    { x1: -8, z1: -1, x2: -112, z2: -10 }, // West Meadowlands Royal Road
    { x1: 0, z1: -2, x2: -58, z2: -124 }, // North Mossy Ruins Road
    { x1: 8, z1: -3, x2: 118, z2: -54 }, // East Deepwoods Timber Road
    { x1: 6, z1: 6, x2: 92, z2: 94 }, // Southeast Volcano Obsidian Road
    { x1: -6, z1: 6, x2: -82, z2: 108 }, // Southwest Stormplains Road
  ];

  const distToSegment = (px: number, pz: number, x1: number, z1: number, x2: number, z2: number) => {
    const vx = x2 - x1;
    const vz = z2 - z1;
    const lenSq = vx * vx + vz * vz;
    const t = THREE.MathUtils.clamp(((px - x1) * vx + (pz - z1) * vz) / (lenSq || 1), 0, 1);
    const cx = x1 + t * vx;
    const cz = z1 + t * vz;
    return Math.hypot(px - cx, pz - cz);
  };

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const g = sampleGroundHeight(vx, vz);
    posAttr.setY(i, g.height);

    const r = Math.hypot(vx, vz);

    const wSanctuary = 1 - smoothstep(10, 20, r);
    const wWoods = smoothstep(4, 24, vx) * (1 - smoothstep(2, 22, vz));
    const wVolcano = smoothstep(4, 26, vx) * smoothstep(3, 24, vz);
    const wStorm = (1 - smoothstep(3, 24, vx)) * smoothstep(8, 30, vz);
    const wRuins = (1 - smoothstep(3, 24, vx)) * (1 - smoothstep(-4, -26, vz));

    const sunPatch = 0.5 + 0.5 * Math.sin(vx * 0.08 + 1.0) * Math.cos(vz * 0.08);
    tmpCol.copy(cMeadow).lerp(cMeadowWarm, sunPatch * 0.54);

    if (wWoods > 0.001) {
      const dapple = 0.5 + 0.5 * Math.sin(vx * 0.1 + vz * 0.09);
      cBlend.copy(cDeepwoods).lerp(cDeepwoodsMoss, dapple * 0.58);
      tmpCol.lerp(cBlend, wWoods);
    }
    if (wRuins > 0.001) {
      const patch = 0.5 + 0.5 * Math.sin(vx * 0.11) * Math.cos(vz * 0.11);
      cBlend.copy(cRuins).lerp(cStonePath, patch * 0.28);
      tmpCol.lerp(cBlend, wRuins);
    }
    if (wStorm > 0.001) {
      const stormMix = smoothstep(0.7, 1.5, g.height);
      const streak = 0.5 + 0.5 * Math.sin(vx * 0.09 - vz * 0.08);
      cBlend.copy(cStorm).lerp(cStormSlate, stormMix * streak * 0.52);
      tmpCol.lerp(cBlend, wStorm);
    }
    if (wVolcano > 0.001) {
      const lavaTint = smoothstep(1.0, 2.0, g.height);
      const ashPatch = 0.5 + 0.5 * Math.cos(vx * 0.11 - vz * 0.1);
      cBlend.copy(cMeadow).lerp(cVolcano, lavaTint).lerp(cVolcanoAsh, lavaTint * ashPatch * 0.45);
      tmpCol.lerp(cBlend, wVolcano);
    }
    if (wSanctuary > 0.001) {
      cBlend.copy(r < 5.5 ? cDirtPath : cMeadowWarm);
      tmpCol.lerp(cBlend, wSanctuary * 0.72);
    }

    const cliffBlend = smoothstep(WORLD_PLAYABLE_RADIUS - 1.5, WORLD_PLAYABLE_RADIUS + 7.0, r);
    if (cliffBlend > 0.001) {
      tmpCol.lerp(cCliff, cliffBlend);
    }

    // Warm sandy-ochre dirt roads (matching Image 2!) with slight organic wobble
    let minRoadD = Math.abs(r - 12.8);
    for (const seg of roadAxes) {
      minRoadD = Math.min(minRoadD, distToSegment(vx, vz, seg.x1, seg.z1, seg.x2, seg.z2));
    }
    const edgeWobble = Math.sin(vx * 0.45) * 0.26 + Math.cos(vz * 0.45) * 0.26;
    const roadDist = minRoadD + edgeWobble;
    if (roadDist < 1.85 && r < WORLD_PLAYABLE_RADIUS) {
      tmpCol.lerp(wVolcano > 0.58 ? cVolcanoAsh : cDirtPath, 0.86);
    } else if (roadDist < 2.55 && r < WORLD_PLAYABLE_RADIUS) {
      tmpCol.lerp(wVolcano > 0.58 ? cVolcano : cDirtEdge, 0.48);
    }

    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });

  // Crisp 1.15m Voxel Checkerboard Grass Tile Grid + Soft Sunlit Macro Patches (Image 2 signature ground!)
  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.uniforms.uWaveStrength = waterUniforms.uWaveStrength;
    shader.vertexShader =
      `varying vec3 vTerrainWorldPos;\n` +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader =
      `uniform float uTime;\nuniform float uWaveStrength;\nvarying vec3 vTerrainWorldPos;\n
       float terrainHash(vec2 p) {
         return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
       }
       float terrainSmoothNoise(vec2 p) {
         vec2 i = floor(p);
         vec2 f = fract(p);
         vec2 u = f * f * (3.0 - 2.0 * f);
         return mix(
           mix(terrainHash(i), terrainHash(i + vec2(1.0, 0.0)), u.x),
           mix(terrainHash(i + vec2(0.0, 1.0)), terrainHash(i + vec2(1.0, 1.0)), u.x),
           u.y
         );
       }\n` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec2 voxelCell = floor(vTerrainWorldPos.xz / 1.15);
         float checker = mod(voxelCell.x + voxelCell.y, 2.0) * 2.0 - 1.0;
         float cellJitter = (terrainHash(voxelCell) - 0.5) * 0.045;
         float macroPatch = terrainSmoothNoise(vTerrainWorldPos.xz * 0.16);
         float windWave = 0.5 + 0.5 * sin(vTerrainWorldPos.x * 0.14 + vTerrainWorldPos.z * 0.12 + uTime * 1.25 * uWaveStrength);
         diffuseColor.rgb *= (0.95 + checker * 0.042 + cellJitter + macroPatch * 0.08);
         diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.045, windWave * 0.28);
        `
      );
  };

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  worldGroup.add(terrainMesh);

  // 2. Central Sanctuary Dais + Hero Spawn Plaza + North Rune Portal Gate (Image 2 centerpiece!)
  const shrineGroup = new THREE.Group();
  shrineGroup.position.set(0, 0.54, 0);
  worldGroup.add(shrineGroup);

  const outerOct = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.2, 0.22, 8), mats.stoneMidMat);
  outerOct.position.y = 0.06;
  outerOct.rotation.y = Math.PI / 8;
  outerOct.receiveShadow = true;
  outerOct.castShadow = true;
  shrineGroup.add(outerOct);

  const daisBase = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.75, 0.36, 8), mats.stoneDarkMat);
  daisBase.position.y = 0.32;
  daisBase.rotation.y = Math.PI / 8;
  daisBase.castShadow = true;
  daisBase.receiveShadow = true;
  shrineGroup.add(daisBase);

  const altarPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 1.05, 0.68, 8), mats.stoneLightMat);
  altarPedestal.position.y = 0.82;
  altarPedestal.castShadow = true;
  altarPedestal.receiveShadow = true;
  shrineGroup.add(altarPedestal);
  obstacles.push({ x: 0, z: 0, radius: 1.05 });

  const shrineBeaconMat = new THREE.MeshStandardMaterial({
    color: 0x52f2ff,
    emissive: 0x16b9ff,
    emissiveIntensity: 1.75,
    roughness: 0.14,
    metalness: 0.2,
  });
  const shrineBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.65), shrineBeaconMat);
  shrineBeacon.position.y = 1.82;
  shrineBeacon.rotation.set(0.35, 0.7, 0.2);
  shrineBeacon.castShadow = true;
  shrineGroup.add(shrineBeacon);

  const shrineOrbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.98, 0.06, 6, 20),
    shrineBeaconMat
  );
  shrineOrbitRing.position.y = 1.82;
  shrineOrbitRing.rotation.x = Math.PI / 3;
  shrineGroup.add(shrineOrbitRing);

  const shrineHaloRing = new THREE.Mesh(
    new THREE.RingGeometry(2.45, 2.85, 24),
    new THREE.MeshBasicMaterial({
      color: 0x38e8ff,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  shrineHaloRing.rotation.x = -Math.PI / 2;
  shrineHaloRing.position.y = 0.24;
  shrineGroup.add(shrineHaloRing);

  const shrineSockets: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const sx = Math.cos(angle) * 2.02;
    const sz = Math.sin(angle) * 2.02;

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.28), mats.stoneMidMat);
    post.position.set(sx, 0.64, sz);
    post.castShadow = true;
    shrineGroup.add(post);

    const gem = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.18, 0.18),
      new THREE.MeshStandardMaterial({
        color: 0x3b4859,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.3,
      })
    );
    gem.position.set(sx, 0.96, sz);
    gem.rotation.set(0.5, 0.6, 0);
    shrineGroup.add(gem);
    shrineSockets.push(gem);
  }

  // Iconic Glowing Cyan Rune Portal Gates (North Sanctuary Gate + Biome Entrances)
  const portalSpots: Array<[number, number, number]> = [
    [0, -9.8, 0], // Main Sanctuary North Gate (visible immediately in spawn frame!)
    [24, -10.5, -Math.PI * 0.36], // East Deepwoods Gateway
    [-24, -2.5, Math.PI * 0.48], // West Meadowlands Gateway
  ];
  portalSpots.forEach(([px, pz, ry]) => {
    const gh = sampleGroundHeight(px, pz).height;
    const gate = createRunePortalGate(mats, ry);
    gate.position.set(px, gh - 0.04, pz);
    worldGroup.add(gate);
    const cosR = Math.cos(ry);
    const sinR = Math.sin(ry);
    // Only collide with the left/right pillars & crystal pedestals, leaving center portal passable!
    obstacles.push({ x: px - cosR * 2.1, z: pz + sinR * 2.1, radius: 0.95 });
    obstacles.push({ x: px + cosR * 2.1, z: pz - sinR * 2.1, radius: 0.95 });
  });

  // Terraced Voxel Cliff Ledges framing Sanctuary & Biome hills (Image 2 stepped cliffs!)
  const terraceSpots: Array<[number, number, number, number]> = [
    [-9.5, -10.8, 0.22, 6.8],
    [9.5, -10.8, -0.22, 6.8],
    [-16.5, -14.5, 0.72, 6.4],
    [16.5, -14.5, -0.72, 6.4],
    [-86, -24, 0.35, 6.8],
    [-58, -112, -0.2, 6.8],
    [96, -62, 0.4, 6.8],
  ];
  terraceSpots.forEach(([tx, tz, ry, w]) => {
    const gh = sampleGroundHeight(tx, tz).height;
    const ledge = createTerracedStoneLedge(mats, ry, w);
    ledge.position.set(tx, gh - 0.08, tz);
    worldGroup.add(ledge);
    obstacles.push({ x: tx, z: tz, radius: 1.45 });
  });

  // 3. Spaced Flat Stepping Stone Slabs + Medieval Cobble Plazas
  const steppingSlabGeo = new THREE.BoxGeometry(1.5, 0.1, 1.0);
  const steppingSlabTransforms: Array<{ x: number; z: number; ry: number; sx: number; sz: number }> = [];

  roadAxes.forEach((seg) => {
    const dx = seg.x2 - seg.x1;
    const dz = seg.z2 - seg.z1;
    const len = Math.hypot(dx, dz);
    const ry = Math.atan2(dx, dz);
    const px = -dz / len;
    const pz = dx / len;
    const steps = Math.floor(len / 3.1);

    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const side = (i % 2 === 0 ? 1 : -1) * 0.42;
      const cx = THREE.MathUtils.lerp(seg.x1, seg.x2, t) + px * side;
      const cz = THREE.MathUtils.lerp(seg.z1, seg.z2, t) + pz * side;
      steppingSlabTransforms.push({
        x: cx,
        z: cz,
        ry: ry + ((i % 3) - 1) * 0.08,
        sx: 0.92 + (i % 3) * 0.14,
        sz: 0.88 + (i % 2) * 0.18,
      });
    }
  });

  // Stepping slabs around the hero's starting courtyard (visible right next to player like Image 2)
  const localSlabs: Array<[number, number, number]> = [
    [-1.4, 1.8, 0.1],
    [1.6, 2.2, -0.18],
    [2.6, 4.8, 0.35],
    [-2.8, 5.2, -0.28],
    [0.2, -5.2, 0.05],
    [-0.7, -6.6, -0.1],
    [4.4, -1.6, 1.45],
    [-4.6, -1.4, 1.5],
  ];
  localSlabs.forEach(([sx, sz, ry]) => {
    steppingSlabTransforms.push({ x: sx, z: sz, ry, sx: 1.05, sz: 0.95 });
  });

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const _upVec = new THREE.Vector3(0, 1, 0);
  const _slopeNormal = new THREE.Vector3();
  const _slopeQuat = new THREE.Quaternion();
  const _yawQuat = new THREE.Quaternion();

  const orientDummyToTerrain = (
    x: number,
    z: number,
    yOffset: number,
    yaw: number,
    sx: number,
    sy: number,
    sz: number
  ) => {
    const gh = sampleGroundHeight(x, z).height;
    const hL = sampleGroundHeight(x - 0.55, z).height;
    const hR = sampleGroundHeight(x + 0.55, z).height;
    const hB = sampleGroundHeight(x, z - 0.55).height;
    const hF = sampleGroundHeight(x, z + 0.55).height;
    _slopeNormal.set(hL - hR, 1.1, hB - hF).normalize();
    _slopeQuat.setFromUnitVectors(_upVec, _slopeNormal);
    _yawQuat.setFromAxisAngle(_upVec, yaw);
    dummy.quaternion.copy(_slopeQuat).multiply(_yawQuat);
    dummy.position.set(x, gh + yOffset, z);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
  };

  const steppingSlabInst = new THREE.InstancedMesh(
    steppingSlabGeo,
    mats.stoneMidMat,
    steppingSlabTransforms.length
  );
  steppingSlabInst.receiveShadow = true;
  steppingSlabInst.castShadow = true;
  steppingSlabTransforms.forEach((st, i) => {
    orientDummyToTerrain(st.x, st.z, 0.035, st.ry, st.sx, 1, st.sz);
    steppingSlabInst.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(i % 2 === 0 ? 0xa3aab8 : 0x8e95a4);
    steppingSlabInst.setColorAt(i, cTmp);
  });
  steppingSlabInst.instanceMatrix.needsUpdate = true;
  if (steppingSlabInst.instanceColor) steppingSlabInst.instanceColor.needsUpdate = true;
  steppingSlabInst.computeBoundingSphere();
  worldGroup.add(steppingSlabInst);

  // Town & Ruin Fortress Paved Cobblestone Plazas (Meadow, Ruins, Deepwoods, Stormplains)
  const cobbleSlabGeo = new THREE.BoxGeometry(3.4, 0.14, 3.4);
  const brickCurbGeo = new THREE.BoxGeometry(0.5, 0.18, 1.5);
  const cobbleTransforms: Array<{ x: number; z: number; ry: number; sx: number; sz: number }> = [];
  const brickCurbTransforms: Array<{ x: number; z: number; ry: number }> = [];

  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const r = 3.2 + (i % 4) * 3.4;
    // Ruins courtyard (-54, -100)
    cobbleTransforms.push({
      x: -54 + Math.cos(a) * r,
      z: -100 + Math.sin(a) * r * 0.85,
      ry: a,
      sx: 0.86,
      sz: 0.86,
    });
    // Meadow town (-92, -10)
    cobbleTransforms.push({
      x: -92 + Math.cos(a) * r,
      z: -10 + Math.sin(a) * r * 0.85,
      ry: a,
      sx: 0.86,
      sz: 0.86,
    });
    // Deepwoods village (96, -48)
    cobbleTransforms.push({
      x: 96 + Math.cos(a) * (r * 0.92),
      z: -48 + Math.sin(a) * (r * 0.82),
      ry: a,
      sx: 0.84,
      sz: 0.84,
    });
    // Stormplains bastion (-76, 102)
    if (i % 2 === 0) {
      cobbleTransforms.push({
        x: -76 + Math.cos(a) * (r * 0.88),
        z: 102 + Math.sin(a) * (r * 0.78),
        ry: a,
        sx: 0.84,
        sz: 0.84,
      });
    }
    if (i % 2 === 0) {
      brickCurbTransforms.push({
        x: -92 + Math.cos(a) * 14.2,
        z: -10 + Math.sin(a) * 12.4,
        ry: -a,
      });
      brickCurbTransforms.push({
        x: 96 + Math.cos(a) * 13.4,
        z: -48 + Math.sin(a) * 11.8,
        ry: -a,
      });
    }
  }

  const cobbleInst = new THREE.InstancedMesh(cobbleSlabGeo, mats.cobbleMat, cobbleTransforms.length);
  cobbleInst.receiveShadow = true;
  cobbleTransforms.forEach((ct, i) => {
    orientDummyToTerrain(ct.x, ct.z, 0.04, ct.ry, ct.sx, 1, ct.sz);
    cobbleInst.setMatrixAt(i, dummy.matrix);
  });
  cobbleInst.instanceMatrix.needsUpdate = true;
  cobbleInst.computeBoundingSphere();
  worldGroup.add(cobbleInst);

  const brickCurbInst = new THREE.InstancedMesh(
    brickCurbGeo,
    mats.terracottaMat,
    brickCurbTransforms.length
  );
  brickCurbInst.receiveShadow = true;
  brickCurbInst.castShadow = true;
  brickCurbTransforms.forEach((bc, i) => {
    orientDummyToTerrain(bc.x, bc.z, 0.055, bc.ry, 1, 1, 1.8);
    brickCurbInst.setMatrixAt(i, dummy.matrix);
  });
  brickCurbInst.instanceMatrix.needsUpdate = true;
  brickCurbInst.computeBoundingSphere();
  worldGroup.add(brickCurbInst);

  // 4. Market Stalls (Red/White Striped Awnings), Wooden Fences, Crates, Brick Houses, Wells, Lanterns
  const stallSpots: Array<[number, number, number]> = [
    [6.8, 3.2, -0.58], // Right edge of starting Sanctuary plaza
    [-83, -6, 0.45],
    [90, -40, -0.75],
  ];
  stallSpots.forEach(([sx, sz, ry]) => {
    const gh = sampleGroundHeight(sx, sz).height;
    const stall = createMarketStall(mats, ry, campfireFlames);
    stall.position.set(sx, gh - 0.02, sz);
    worldGroup.add(stall);
    obstacles.push({ x: sx, z: sz, radius: 1.75 });
  });

  const fenceSpots: Array<[number, number, number, number]> = [
    [-7.6, -2.5, 0.25, 3],
    [7.4, -3.5, -0.35, 3],
    [-6.8, 6.2, -0.45, 3],
    [5.8, 7.6, 0.42, 3],
    [-19, -4.5, 0.1, 3],
    [-84, -18, 0.35, 4],
    [32, -16, -0.4, 3],
    [86, -54, 0.6, 4],
  ];
  fenceSpots.forEach(([fx, fz, ry, posts]) => {
    const gh = sampleGroundHeight(fx, fz).height;
    const fence = createWoodenFenceSegment(mats, ry, posts);
    fence.position.set(fx, gh - 0.04, fz);
    worldGroup.add(fence);
    obstacles.push({ x: fx, z: fz, radius: 1.1 });
  });

  const crateSpots: Array<[number, number, number]> = [
    [5.4, -4.2, 0.2],
    [-5.8, 2.2, -0.3],
    [-80, -9, 0.5],
    [87, -37, -0.4],
    [-46, -96, 0.8],
  ];
  crateSpots.forEach(([cx, cz, ry]) => {
    const gh = sampleGroundHeight(cx, cz).height;
    const crates = createCrateStack(mats, ry);
    crates.position.set(cx, gh - 0.02, cz);
    worldGroup.add(crates);
    obstacles.push({ x: cx, z: cz, radius: 0.72 });
  });

  const houseCoords: Array<[number, number, number]> = [
    [-86, -1.5, -0.45],
    [-100, -16, 0.8],
    [-44, -92, 0.35],
    [98, -38, -0.85],
  ];
  houseCoords.forEach(([hx, hz, ry]) => {
    const gh = sampleGroundHeight(hx, hz).height;
    const h = createMedievalBrickHouse(mats, ry);
    h.position.set(hx, gh - 0.04, hz);
    worldGroup.add(h);
    obstacles.push({ x: hx, z: hz, radius: 2.85 });
  });

  const wellCoords: Array<[number, number]> = [
    [-92, -10],
    [-9.2, 7.6],
    [96, -48],
  ];
  wellCoords.forEach(([wx, wz]) => {
    const gh = sampleGroundHeight(wx, wz).height;
    const w = createMedievalWell(mats);
    w.position.set(wx, gh - 0.02, wz);
    worldGroup.add(w);
    obstacles.push({ x: wx, z: wz, radius: 1.3 });
  });

  const cartCoords: Array<[number, number, number]> = [
    [-38, -3, 0.4],
    [-78, -9, -0.5],
    [-28, -54, 1.1],
    [48, -20, -0.3],
    [34, 36, 0.8],
    [-36, 48, -0.6],
  ];
  cartCoords.forEach(([cx, cz, ry]) => {
    const gh = sampleGroundHeight(cx, cz).height;
    const cart = createMedievalCart(mats, ry);
    cart.position.set(cx, gh, cz);
    worldGroup.add(cart);
    obstacles.push({ x: cx, z: cz, radius: 1.1 });
  });

  const bannerCoords: Array<[number, number, number]> = [
    [-10, 5.5, 0x22c55e],
    [10, 5.5, 0xf97316],
    [-88, -8, 0xeab308],
    [-50, -96, 0xa855f7],
    [92, -44, 0x14b8a6],
    [48, 50, 0xef4444],
    [-70, 90, 0x38bdf8],
  ];
  bannerCoords.forEach(([bx, bz, col]) => {
    const gh = sampleGroundHeight(bx, bz).height;
    const banner = createMedievalBanner(mats, col);
    banner.position.set(bx, gh - 0.04, bz);
    worldGroup.add(banner);
    obstacles.push({ x: bx, z: bz, radius: 0.35 });
  });

  const lanternCoords: Array<[number, number, number]> = [
    [-14, -1.5, 0.2], [-42, -5, -0.3], [-72, -8, 0.4],
    [-8, -16, 1.2], [-24, -48, 1.4], [-42, -86, 1.1],
    [14, -7, -0.4], [42, -18, -0.2], [72, -32, -0.5],
    [14, 14, 2.2], [36, 36, 2.0], [54, 54, 2.4],
    [-16, 18, 1.9], [-38, 46, 2.1], [-62, 78, 1.8],
  ];
  lanternCoords.forEach(([lx, lz, ry]) => {
    const gh = sampleGroundHeight(lx, lz).height;
    const post = createStoneLanternPost(mats, campfireFlames);
    post.position.set(lx, gh - 0.03, lz);
    post.rotation.y = ry;
    worldGroup.add(post);
    obstacles.push({ x: lx, z: lz, radius: 0.4 });
  });

  const campfireCoords: Array<[number, number]> = [
    [-89, -7],
    [-50, -98],
    [93, -45],
    [44, 46],
    [-42, 54],
  ];
  campfireCoords.forEach(([cx, cz]) => {
    const gh = sampleGroundHeight(cx, cz).height;
    const cf = createCampfire(mats, campfireFlames);
    cf.position.set(cx, gh, cz);
    worldGroup.add(cf);
    obstacles.push({ x: cx, z: cz, radius: 0.7 });
  });

  // 4b. 4 Towering Volcanoes in the Volcanic Highlands
  VOLCANO_SPOTS.forEach((v) => {
    const baseSample = sampleGroundHeight(v.x + v.baseR * 0.78, v.z + v.baseR * 0.78);
    const volcano = createVolcano(mats, v, volcanoLavaMeshes);
    volcano.position.set(v.x, baseSample.height - 0.35, v.z);
    worldGroup.add(volcano);
    obstacles.push({ x: v.x, z: v.z, radius: v.baseR * 0.56 });
  });

  // Storm Pylons in Stormplains
  const stormPylonSpots: Array<[number, number]> = [
    [-30, 42], [-56, 68], [-76, 94], [-48, 110], [-98, 64], [-106, 108],
  ];
  stormPylonSpots.forEach(([px, pz]) => {
    const gh = sampleGroundHeight(px, pz).height;
    const pylon = createStormPylon(mats);
    pylon.position.set(px, gh - 0.05, pz);
    worldGroup.add(pylon);
    obstacles.push({ x: px, z: pz, radius: 0.78 });
  });

  // 5. Dense Handcrafted Voxel Forests (Oak + Pine) across the 175m World (230+ Trees!)
  const treeSpecs: Array<{
    x: number;
    z: number;
    sc: number;
    kind: 'oak' | 'pine';
    variant: 'lush' | 'autumn' | 'dark';
  }> = [
    // Immediate Sanctuary frame trees matching Image 2 corners!
    { x: -11.5, z: -4.8, sc: 1.08, kind: 'pine', variant: 'lush' },
    { x: -12.0, z: 3.5, sc: 1.05, kind: 'pine', variant: 'lush' },
    { x: -4.8, z: -13.5, sc: 1.18, kind: 'oak', variant: 'lush' },
    { x: 11.8, z: -5.2, sc: 1.12, kind: 'oak', variant: 'lush' },
    { x: 11.4, z: 8.6, sc: 1.06, kind: 'pine', variant: 'lush' },
    { x: -10.8, z: 10.2, sc: 1.1, kind: 'oak', variant: 'lush' },
  ];

  const chestSpots: Array<{
    x: number;
    z: number;
    tier: 1 | 2 | 3;
    nameAr: string;
  }> = [
    { x: -19, z: -3.5, tier: 1, nameAr: 'صندوق طلائع المروج' },
    { x: -76, z: 11, tier: 1, nameAr: 'صندوق القرية الغربية' },
    { x: 36, z: -9, tier: 1, nameAr: 'صندوق حافة الغابة' },
    { x: 104, z: -60, tier: 2, nameAr: 'صندوق السنديان العتيق' },
    { x: -32, z: -62, tier: 2, nameAr: 'صندوق الرواق المنسي' },
    { x: -62, z: -114, tier: 2, nameAr: 'صندوق حصن الضباب' },
    { x: -54, z: 76, tier: 2, nameAr: 'صندوق العواصف الرعدية' },
    { x: 56, z: 48, tier: 2, nameAr: 'صندوق بوابة الصهارة' },
    { x: 100, z: 82, tier: 3, nameAr: 'صندوق فوهة البركان الأسطوري' },
    { x: -96, z: 112, tier: 3, nameAr: 'صندوق الصاعقة الملكي' },
  ];

  const isNearReservedSpot = (x: number, z: number) => {
    if (Math.hypot(x, z) < 15.5) return true;
    for (const v of VOLCANO_SPOTS) {
      if (Math.hypot(x - v.x, z - v.z) < v.baseR + 2.5) return true;
    }
    for (const c of INITIAL_CORES) {
      if (Math.hypot(x - c.x, z - c.z) < 4.5) return true;
    }
    for (const ch of chestSpots) {
      if (Math.hypot(x - ch.x, z - ch.z) < 4.2) return true;
    }
    for (const [hx, hz] of houseCoords) {
      if (Math.hypot(x - hx, z - hz) < 6.5) return true;
    }
    for (const seg of roadAxes) {
      if (distToSegment(x, z, seg.x1, seg.z1, seg.x2, seg.z2) < 4.6) return true;
    }
    return false;
  };

  for (let i = 0; i < 215; i++) {
    const a = i * 2.399963;
    const r = 16 + Math.sqrt((i + 1) / 215) * (WORLD_PLAYABLE_RADIUS - 20);
    const tx = Math.cos(a) * r;
    const tz = Math.sin(a) * r;
    if (isNearReservedSpot(tx, tz)) continue;

    const biome = getBiomeAt(tx, tz);
    if (biome === 'volcano') continue;
    if (biome === 'stormplains') {
      if (i % 3 !== 0) continue;
      treeSpecs.push({ x: tx, z: tz, sc: 1.05 + (i % 3) * 0.14, kind: 'pine', variant: 'dark' });
    } else if (biome === 'deepwoods') {
      treeSpecs.push({
        x: tx,
        z: tz,
        sc: 1.18 + (i % 4) * 0.16,
        kind: i % 3 === 0 ? 'pine' : 'oak',
        variant: i % 7 === 0 ? 'autumn' : i % 2 === 0 ? 'dark' : 'lush',
      });
    } else if (biome === 'ruins') {
      if (i % 2 === 0) continue;
      treeSpecs.push({
        x: tx,
        z: tz,
        sc: 1.08 + (i % 3) * 0.14,
        kind: i % 3 === 0 ? 'pine' : 'oak',
        variant: 'dark',
      });
    } else {
      treeSpecs.push({
        x: tx,
        z: tz,
        sc: 1.05 + (i % 3) * 0.15,
        kind: i % 4 === 0 ? 'pine' : 'oak',
        variant: i % 8 === 0 ? 'autumn' : 'lush',
      });
    }
  }

  for (let i = 0; i < 52; i++) {
    const a = (i / 52) * Math.PI * 2 + 0.08;
    const r = WORLD_PLAYABLE_RADIUS + 4.5 + (i % 3) * 4.2;
    const tx = Math.cos(a) * r;
    const tz = Math.sin(a) * r;
    if (getBiomeAt(tx, tz) === 'volcano') continue;
    treeSpecs.push({
      x: tx,
      z: tz,
      sc: 1.45 + (i % 3) * 0.2,
      kind: i % 2 === 0 ? 'oak' : 'pine',
      variant: i % 3 === 0 ? 'dark' : 'lush',
    });
  }

  treeSpecs.forEach((sp) => {
    const g = sampleGroundHeight(sp.x, sp.z);
    const t = sp.kind === 'pine' ? createPineTree(mats, sp.sc) : createBroadleafOakTree(mats, sp.sc, sp.variant);
    t.position.set(sp.x, g.height - 0.05, sp.z);
    worldGroup.add(t);
    animatedTrees.push({ group: t, swayBoost: 0 });
    if (Math.hypot(sp.x, sp.z) < WORLD_PLAYABLE_RADIUS) {
      obstacles.push({ x: sp.x, z: sp.z, radius: 0.62 * sp.sc });
    }
  });

  // 6. Regional Landmarks: Watchtowers, Archways, Mossy Walls & Pillars
  const watchtowers: Array<[number, number, number]> = [
    [-102, -3, 0.4],
    [-64, -108, -0.5],
    [105, -52, 0.9],
    [-84, 106, 0.2],
    [92, 98, -0.8],
  ];
  watchtowers.forEach(([wx, wz, ry]) => {
    const gh = sampleGroundHeight(wx, wz).height;
    const wt = createWatchtowerOutpost(mats, ry);
    wt.position.set(wx, gh - 0.04, wz);
    worldGroup.add(wt);
    obstacles.push({ x: wx, z: wz, radius: 2.3 });
  });

  const archways: Array<[number, number, number, number]> = [
    [-24, -46, 0.35, 1.02],
    [-54, -88, -0.25, 1.15],
    [-14, -126, 0.1, 1.05],
    [44, -20, 1.15, 0.98],
    [-42, -4, 1.85, 1.02],
  ];
  archways.forEach(([ax, az, ry, sc]) => {
    const gh = sampleGroundHeight(ax, az).height;
    const ar = createRuinArchway(mats, ry, sc);
    ar.position.set(ax, gh - 0.04, az);
    worldGroup.add(ar);
    const cosR = Math.cos(ry) * 2.35 * sc;
    const sinR = Math.sin(ry) * 2.35 * sc;
    obstacles.push({ x: ax - cosR, z: az + sinR, radius: 0.78 * sc });
    obstacles.push({ x: ax + cosR, z: az - sinR, radius: 0.78 * sc });
  });

  const ruinWallSpots: Array<[number, number, number, number]> = [
    [-28, -34, 0.32, 4.4],
    [-38, -56, 1.85, 4.4],
    [-66, -76, -0.25, 4.6],
    [-44, -110, 0.8, 4.2],
    [-18, -104, 0.1, 4.4],
    [8, -118, -0.5, 4.2],
    [-86, -54, 1.2, 4.4],
    [-106, -18, 0.65, 3.8],
    [70, -34, 0.75, 3.8],
  ];
  ruinWallSpots.forEach(([x, z, rot, len]) => {
    const g = sampleGroundHeight(x, z);
    const w = createMossyRuinWall(mats, rot, len);
    w.position.set(x, g.height - 0.04, z);
    worldGroup.add(w);
    obstacles.push({ x, z, radius: 1.05 });
  });

  const ruinPillarSpots: Array<[number, number, number, boolean]> = [
    [-18, -28, 3.2, false],
    [-42, -30, 3.4, true],
    [-38, -74, 3.6, false],
    [-70, -86, 3.3, true],
    [-8, -92, 3.2, true],
    [-22, -118, 3.5, false],
    [78, -40, 3.0, true],
    [-66, 10, 2.8, true],
  ];
  ruinPillarSpots.forEach(([x, z, h, br]) => {
    const g = sampleGroundHeight(x, z);
    const p = createRuinPillar(mats, h, br);
    p.position.set(x, g.height - 0.05, z);
    worldGroup.add(p);
    obstacles.push({ x, z, radius: 0.7 });
  });

  // 7. Volcanic Obsidian Obelisks & Molten Fissures
  const obeliskSpots: Array<[number, number, number]> = [
    [28, 30, 1.05],
    [44, 44, 1.15],
    [92, 70, 1.22],
    [92, 94, 1.18],
    [42, 92, 1.05],
    [104, 32, 1.12],
    [76, 106, 1.18],
    [144, 82, 1.22],
  ];
  obeliskSpots.forEach(([x, z, sc]) => {
    const g = sampleGroundHeight(x, z);
    const ob = createObsidianObelisk(mats, sc);
    ob.position.set(x, g.height - 0.05, z);
    worldGroup.add(ob);
    obstacles.push({ x, z, radius: 0.76 * sc });
  });

  const fissureSpots: Array<[number, number, number, number]> = [
    [36, 40, 0.4, 4.8],
    [54, 60, -0.7, 5.2],
    [88, 64, 1.1, 4.4],
    [86, 86, 0.2, 5.0],
    [100, 50, -0.4, 4.6],
    [60, 98, 0.85, 4.8],
    [110, 96, -0.35, 5.2],
  ];
  fissureSpots.forEach(([fx, fz, ry, len]) => {
    const g = sampleGroundHeight(fx, fz);
    const crack = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.48), mats.lavaPoolMat);
    crack.position.set(fx, g.height + 0.03, fz);
    crack.rotation.y = ry;
    volcanoLavaMeshes.push(crack);
    worldGroup.add(crack);
  });

  // 8. Stacked Handcrafted Voxel Boulders & Towering Perimeter Cliffs
  const rPart1 = new THREE.BoxGeometry(0.95, 0.68, 0.9);
  const rPart2 = new THREE.BoxGeometry(0.62, 0.46, 0.62);
  rPart2.translate(0.18, 0.42, -0.1);
  const rPart3 = new THREE.BoxGeometry(0.42, 0.34, 0.46);
  rPart3.translate(-0.28, -0.08, 0.26);
  const rockGeo = safeMergeBoxes([rPart1, rPart2, rPart3]);
  const rockMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonGrad });

  const rockSpecs: Array<{
    x: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    ry: number;
    col: number;
    solid: boolean;
  }> = [
    // Foreground & plaza voxel boulders matching Image 2
    { x: 4.5, z: -6.2, sx: 0.9, sy: 0.85, sz: 0.85, ry: 0.4, col: 0x9ca2b0, solid: true },
    { x: -5.2, z: -2.0, sx: 0.72, sy: 0.65, sz: 0.72, ry: 1.1, col: 0xa2a9b8, solid: true },
    { x: -4.2, z: 7.4, sx: 1.05, sy: 0.9, sz: 0.95, ry: 0.8, col: 0x9097a6, solid: true },
  ];

  for (let i = 0; i < 125; i++) {
    const a = i * 2.39996 + 0.7;
    const r = 17 + ((i * 23) % (WORLD_PLAYABLE_RADIUS - 24));
    const rx = Math.cos(a) * r;
    const rz = Math.sin(a) * r;
    if (isNearReservedSpot(rx, rz)) continue;
    const biome = getBiomeAt(rx, rz);
    const col =
      biome === 'volcano'
        ? 0x33273d
        : biome === 'stormplains'
        ? 0x526174
        : biome === 'ruins'
        ? 0x6f7685
        : biome === 'deepwoods'
        ? 0x7e8796
        : 0x969dab;
    const sc = 0.88 + (i % 4) * 0.22;
    rockSpecs.push({
      x: rx,
      z: rz,
      sx: sc,
      sy: sc * (0.8 + (i % 3) * 0.2),
      sz: sc * 0.92,
      ry: i * 0.8,
      col,
      solid: true,
    });
  }

  for (let i = 0; i < 140; i++) {
    const a = (i / 140) * Math.PI * 2;
    const r = WORLD_PLAYABLE_RADIUS + 5.0 + (i % 4) * 5.0;
    const sc = 4.5 + (i % 4) * 1.4;
    rockSpecs.push({
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      sx: sc,
      sy: sc * (1.15 + (i % 3) * 0.42),
      sz: sc * 0.95,
      ry: i * 0.65,
      col: i % 3 === 0 ? 0x565d6e : 0x727a8a,
      solid: false,
    });
  }

  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockSpecs.length);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  rockSpecs.forEach((rk, i) => {
    const gh = sampleGroundHeight(rk.x, rk.z).height;
    dummy.position.set(rk.x, gh + rk.sy * 0.24, rk.z);
    dummy.rotation.set(0, rk.ry, 0);
    dummy.scale.set(rk.sx, rk.sy, rk.sz);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(rk.col);
    rockInst.setColorAt(i, cTmp);
    if (rk.solid) {
      obstacles.push({ x: rk.x, z: rk.z, radius: 0.68 * Math.max(rk.sx, rk.sz) });
    }
  });
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  worldGroup.add(rockInst);

  // 8b. 650+ Multi-Cube Voxel Bushes (Image 2 lush leafy shrubs lining paths & clearings!)
  const b1 = new THREE.BoxGeometry(0.66, 0.5, 0.66);
  const b2 = new THREE.BoxGeometry(0.46, 0.38, 0.46);
  b2.translate(0.24, 0.16, 0.16);
  const b3 = new THREE.BoxGeometry(0.42, 0.34, 0.42);
  b3.translate(-0.22, 0.1, -0.16);
  const bushGeo = safeMergeBoxes([b1, b2, b3]);
  const bushMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonGrad });

  const bushSpecs: Array<{ x: number; y: number; z: number; col: number; sc: number; ry: number }> = [
    { x: -3.2, y: 0, z: -2.6, col: 0x57bf3b, sc: 0.92, ry: 0.4 },
    { x: 3.4, y: 0, z: -3.2, col: 0x72d445, sc: 0.85, ry: 1.2 },
    { x: 4.8, y: 0, z: 5.4, col: 0x4fb336, sc: 0.98, ry: 2.1 },
    { x: -6.4, y: 0, z: 4.6, col: 0x67cc42, sc: 0.95, ry: 0.8 },
  ];
  bushSpecs.forEach((bs) => {
    bs.y = sampleGroundHeight(bs.x, bs.z).height + 0.22;
  });

  for (let i = 0; i < 660; i++) {
    const a = i * 2.39996 + 0.35;
    const r = 9.5 + Math.sqrt(i / 660) * (WORLD_PLAYABLE_RADIUS - 14);
    const bx = Math.cos(a) * r;
    const bz = Math.sin(a) * r;
    const biome = getBiomeAt(bx, bz);
    if (biome === 'volcano') continue;
    let onRoad = false;
    for (const seg of roadAxes) {
      if (distToSegment(bx, bz, seg.x1, seg.z1, seg.x2, seg.z2) < 2.8) {
        onRoad = true;
        break;
      }
    }
    if (onRoad || Math.hypot(bx, bz) < 6.4) continue;
    const gh = sampleGroundHeight(bx, bz).height;
    const col =
      biome === 'deepwoods'
        ? i % 2 === 0
          ? 0x358c3e
          : 0x4dad48
        : biome === 'stormplains'
        ? 0x457360
        : biome === 'ruins'
        ? 0x5bb244
        : i % 3 === 0
        ? 0x7ae04b
        : i % 2 === 0
        ? 0x5ec940
        : 0x46ab34;
    bushSpecs.push({
      x: bx,
      y: gh + 0.22,
      z: bz,
      col,
      sc: 0.78 + (i % 4) * 0.16,
      ry: i * 0.7,
    });
  }

  const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, bushSpecs.length);
  bushInst.castShadow = true;
  bushInst.receiveShadow = true;
  bushSpecs.forEach((bs, i) => {
    dummy.position.set(bs.x, bs.y, bs.z);
    dummy.rotation.set(0, bs.ry, 0);
    dummy.scale.setScalar(bs.sc);
    dummy.updateMatrix();
    bushInst.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(bs.col);
    bushInst.setColorAt(i, cTmp);
  });
  bushInst.instanceMatrix.needsUpdate = true;
  if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
  bushInst.computeBoundingSphere();
  worldGroup.add(bushInst);

  // 9. Instanced Wildflowers (1800) & Crossed-Blade Grass Tufts (5600 Blades with adjustable length!)
  const flStem = new THREE.BoxGeometry(0.08, 0.14, 0.08);
  const flBloom = new THREE.BoxGeometry(0.24, 0.09, 0.24);
  flBloom.translate(0, 0.08, 0);
  const flowerGeo = safeMergeBoxes([flStem, flBloom]);
  const flowerMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonGrad });
  const flowerPositions: Array<{ x: number; y: number; z: number; color: number }> = [];

  for (let i = 0; i < 1800; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const r = 6.2 + Math.sqrt(i / 1800) * (WORLD_PLAYABLE_RADIUS - 14);
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r;
    const biome = getBiomeAt(fx, fz);
    if (biome === 'volcano') continue;
    let onRoad = false;
    for (const seg of roadAxes) {
      if (distToSegment(fx, fz, seg.x1, seg.z1, seg.x2, seg.z2) < 2.2) {
        onRoad = true;
        break;
      }
    }
    if (onRoad) continue;
    const gh = sampleGroundHeight(fx, fz).height;
    let col = 0xffffff;
    if (biome === 'ruins') col = i % 3 === 0 ? 0xfbe375 : 0xd37aff;
    else if (biome === 'deepwoods') col = i % 4 === 0 ? 0x62f6ff : 0xf7fbe8;
    else if (biome === 'stormplains') col = i % 3 === 0 ? 0x7ef9ff : 0xfacc15;
    else col = i % 4 === 0 ? 0xff7eb6 : i % 3 === 0 ? 0xffe066 : 0xffffff;
    flowerPositions.push({ x: fx, y: gh + 0.06, z: fz, color: col });
  }

  const flowerMaxCount = flowerPositions.length;
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerMaxCount);
  flowerPositions.forEach((fp, i) => {
    dummy.position.set(fp.x, fp.y, fp.z);
    dummy.rotation.set(0, i * 0.6, 0);
    dummy.scale.set(1, 0.8 + (i % 3) * 0.25, 1);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(fp.color);
    flowerInst.setColorAt(i, cTmp);
  });
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  flowerInst.computeBoundingSphere();
  worldGroup.add(flowerInst);

  // 5600 Crossed-Blade Grass Tufts with Wind Sway & uGrassLength Shader Control
  const gb1 = new THREE.BoxGeometry(0.08, 0.34, 0.08);
  gb1.translate(-0.07, 0.1, 0);
  gb1.rotateZ(0.24);
  const gb2 = new THREE.BoxGeometry(0.08, 0.34, 0.08);
  gb2.translate(0.07, 0.1, 0);
  gb2.rotateZ(-0.24);
  const gb3 = new THREE.BoxGeometry(0.08, 0.38, 0.08);
  gb3.translate(0, 0.12, 0.06);
  gb3.rotateX(0.18);
  const grassGeo = safeMergeBoxes([gb1, gb2, gb3]);

  const grassMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonGrad });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.uniforms.uWaveStrength = waterUniforms.uWaveStrength;
    shader.uniforms.uGrassLength = waterUniforms.uGrassLength;
    shader.vertexShader =
      `uniform float uTime;\nuniform float uWaveStrength;\nuniform float uGrassLength;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         transformed.y *= uGrassLength;
         vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float bend = max(0.0, transformed.y) * 0.32 * uWaveStrength;
         transformed.x += sin(uTime * 2.2 + wp.x * 0.3 + wp.z * 0.22) * bend;
        `
      );
  };

  const grassSpecs: Array<{ x: number; y: number; z: number; col: number; sc: number }> = [];
  for (let i = 0; i < 5600; i++) {
    const a = i * 2.39996 + 1.1;
    const r = 6.5 + Math.sqrt(i / 5600) * (WORLD_PLAYABLE_RADIUS - 12);
    const gx = Math.cos(a) * r;
    const gz = Math.sin(a) * r;
    const biome = getBiomeAt(gx, gz);
    if (biome === 'volcano') continue;
    let onRoad = false;
    for (const seg of roadAxes) {
      if (distToSegment(gx, gz, seg.x1, seg.z1, seg.x2, seg.z2) < 2.35) {
        onRoad = true;
        break;
      }
    }
    if (onRoad) continue;
    const gh = sampleGroundHeight(gx, gz).height;
    const col =
      biome === 'deepwoods'
        ? i % 2 === 0
          ? 0x3b9642
          : 0x52b04d
        : biome === 'stormplains'
        ? 0x4f7868
        : biome === 'ruins'
        ? 0x6ab84a
        : i % 3 === 0
        ? 0x86db52
        : i % 2 === 0
        ? 0x67cc48
        : 0x4fb83d;
    grassSpecs.push({ x: gx, y: gh + 0.04, z: gz, col, sc: 0.88 + (i % 4) * 0.18 });
  }
  const grassMaxCount = grassSpecs.length;
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassMaxCount);
  grassSpecs.forEach((gs, i) => {
    dummy.position.set(gs.x, gs.y, gs.z);
    dummy.rotation.set(0, i * 0.9, 0);
    dummy.scale.set(gs.sc, gs.sc * (0.85 + (i % 3) * 0.15), gs.sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(gs.col);
    grassInst.setColorAt(i, cTmp);
  });
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  worldGroup.add(grassInst);

  // Glowing Deepwoods Teal Mushrooms
  const mushCapMat = new THREE.MeshStandardMaterial({
    color: 0x52f2ff,
    emissive: 0x10b981,
    emissiveIntensity: 1.6,
  });
  const mushStemMat = new THREE.MeshToonMaterial({ color: 0xefe9d5, gradientMap: toonGrad });
  const mushSpots: Array<[number, number]> = [
    [28, -18], [48, -12], [70, -28], [82, -30], [108, -38],
    [108, -20], [66, -64], [48, -54], [124, -26], [88, -74],
  ];
  mushSpots.forEach(([mx, mz]) => {
    const gh = sampleGroundHeight(mx, mz).height;
    const mg = new THREE.Group();
    mg.position.set(mx, gh, mz);
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 0.16), mushStemMat);
    stem.position.y = 0.15;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.44), mushCapMat);
    cap.position.y = 0.32;
    mg.add(stem, cap);
    worldGroup.add(mg);
  });

  // 10. Subtle Soft Sunbeams (low opacity so there is zero harsh glare)
  const sunbeamGroup = new THREE.Group();
  worldGroup.add(sunbeamGroup);
  const sunbeamMeshes: THREE.Mesh[] = [];
  const beamGeo = new THREE.PlaneGeometry(5.5, 34);

  const sunbeamCoords: Array<[number, number, number, number]> = [
    [-2, 12, -2, 0.04],
    [44, 13, -18, 0.045],
    [94, 13, -46, 0.045],
    [-54, 13, -98, 0.038],
  ];

  sunbeamCoords.forEach(([bx, by, bz, op], idx) => {
    const mat = new THREE.MeshBasicMaterial({
      color: idx % 2 === 0 ? 0xfff3b8 : 0xffe49e,
      transparent: true,
      opacity: op,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beam = new THREE.Mesh(beamGeo, mat);
    beam.position.set(bx, by, bz);
    beam.rotation.set(0.25, 0.55, -0.52);
    beam.userData.baseOpacity = op;
    sunbeamGroup.add(beam);
    sunbeamMeshes.push(beam);
  });

  // 11. 12 Collectible Energy Cores
  const coreObjects: WorldBuildResult['coreObjects'] = [];
  const coreGeo = new THREE.OctahedronGeometry(0.46, 0);
  const ringGeo = new THREE.TorusGeometry(0.66, 0.065, 6, 12);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x52f2ff,
    emissive: 0x14d6ff,
    emissiveIntensity: 1.75,
    roughness: 0.15,
    metalness: 0.3,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xffb84d,
    emissive: 0xd97706,
    emissiveIntensity: 0.85,
    roughness: 0.3,
    metalness: 0.75,
  });

  INITIAL_CORES.forEach((c) => {
    const gh = sampleGroundHeight(c.x, c.z).height;
    const baseY = gh + 0.98;
    const g = new THREE.Group();
    g.position.set(c.x, baseY, c.z);

    const crystal = new THREE.Mesh(coreGeo, coreMat);
    crystal.castShadow = true;
    g.add(crystal);

    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 3;
    g.add(ring);

    const groundShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 1.1),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      })
    );
    groundShadow.rotation.x = -Math.PI / 2;
    groundShadow.position.y = -0.9;
    g.add(groundShadow);

    worldGroup.add(g);
    coreObjects.push({
      id: c.id,
      group: g,
      crystal,
      ring,
      baseY,
      collected: false,
    });
  });

  // 11b. 10 Interactive 3D Treasure Chests with Collectible Weapons Inside!
  const chests: TreasureChestEntity[] = [];
  chestSpots.forEach((cs, idx) => {
    const gh = sampleGroundHeight(cs.x, cs.z).height;
    const chestGroup = new THREE.Group();
    chestGroup.position.set(cs.x, gh, cs.z);

    const tierColor = cs.tier === 3 ? 0xf43f5e : cs.tier === 2 ? 0x38e8ff : 0xfbbf24;
    const tierGemMat = new THREE.MeshStandardMaterial({
      color: tierColor,
      emissive: tierColor,
      emissiveIntensity: 2.2,
      roughness: 0.12,
    });

    const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 0.82), mats.chestWoodMat);
    bodyMesh.position.y = 0.28;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    chestGroup.add(bodyMesh);

    for (const sx of [-0.46, 0.46]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.58, 0.86), mats.chestGoldMat);
      band.position.set(sx, 0.29, 0);
      chestGroup.add(band);
    }

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.56, -0.4);
    const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.28, 0.86), mats.chestWoodMat);
    lidMesh.position.set(0, 0.14, 0.4);
    lidMesh.castShadow = true;
    const lidTrim = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.1, 0.88), mats.chestGoldMat);
    lidTrim.position.set(0, 0.06, 0.4);
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.14), tierGemMat);
    clasp.position.set(0, 0.04, 0.84);
    lidPivot.add(lidMesh, lidTrim, clasp);
    chestGroup.add(lidPivot);

    const gemOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), tierGemMat);
    gemOrb.position.set(0, 0.72, 0);
    chestGroup.add(gemOrb);

    const beaconBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.34, 4.2, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: tierColor,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    beaconBeam.position.set(0, 2.2, 0);
    chestGroup.add(beaconBeam);

    worldGroup.add(chestGroup);
    chests.push({
      id: idx,
      nameAr: cs.nameAr,
      tier: cs.tier,
      x: cs.x,
      y: gh,
      z: cs.z,
      group: chestGroup,
      lidPivot,
      beaconBeam,
      gemOrb,
      opened: false,
      openProgress: 0,
    });
  });

  // 12. 30 Interactive Breakable Ancient Rune Urns
  const breakables: BreakableUrn[] = [];
  const urnSpots: Array<[number, number, boolean]> = [
    [-6.5, 2.5, true], [6.5, -1.8, false],
    [-30, -1.5, true], [-72, -10, false], [-94, -14, true], [-100, 22, false],
    [-25, -44, true], [-48, -90, false], [-14, -120, true], [-72, -70, false],
    [40, -17, true], [86, -40, false], [114, -14, true], [62, -56, false],
    [28, 28, true], [48, 56, false], [84, 86, true], [96, 34, false],
    [-30, 38, true], [-52, 70, false], [-72, 94, true], [-92, 54, false],
    [-108, -8, true], [-28, -136, false], [126, -34, true], [74, 112, false],
    [-64, 108, true], [32, 114, false], [138, 14, true], [-126, 40, false],
  ];
  const urnStoneMat = new THREE.MeshToonMaterial({ color: 0x4b5563, gradientMap: toonGrad });
  const urnGoldBandMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xd97706,
    emissiveIntensity: 0.9,
    metalness: 0.7,
    roughness: 0.25,
  });
  const urnHealGemMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 1.9,
    roughness: 0.15,
  });
  const urnScoreGemMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.9,
    roughness: 0.15,
  });

  urnSpots.forEach(([ux, uz, heals], idx) => {
    const g = sampleGroundHeight(ux, uz);
    const urnGroup = new THREE.Group();
    urnGroup.position.set(ux, g.height, uz);

    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.56, 7), urnStoneMat);
    pot.position.y = 0.28;
    pot.castShadow = true;
    pot.receiveShadow = true;

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.1, 7), urnGoldBandMat);
    band.position.y = 0.42;

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.1, 7), urnStoneMat);
    rim.position.y = 0.58;

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      heals ? urnHealGemMat : urnScoreGemMat
    );
    crystal.position.y = 0.82;

    urnGroup.add(pot, band, rim, crystal);
    worldGroup.add(urnGroup);

    breakables.push({
      id: idx,
      group: urnGroup,
      crystal,
      x: ux,
      y: g.height,
      z: uz,
      broken: false,
      heals,
      colorHex: heals ? 0x34d399 : 0xffd166,
    });
  });

  // 13. Rich Biome Wildlife Herds (32 Animals)
  const animals: AnimalEntity[] = [];
  const animalSpawns: Array<{ kind: 'bunny' | 'deer' | 'fox'; x: number; z: number; roam: number }> = [
    { kind: 'bunny', x: -4.8, z: -2.0, roam: 4.5 },
    { kind: 'bunny', x: 4.5, z: 2.6, roam: 4.5 },
    { kind: 'bunny', x: -32, z: -5, roam: 7.5 },
    { kind: 'bunny', x: -64, z: -8, roam: 7.5 },
    { kind: 'bunny', x: -82, z: 12, roam: 7.0 },
    { kind: 'fox', x: -28, z: 11, roam: 7.5 },
    { kind: 'fox', x: -54, z: -18, roam: 8.0 },
    { kind: 'fox', x: -88, z: -20, roam: 7.5 },
    { kind: 'deer', x: -62, z: 16, roam: 8.0 },
    { kind: 'deer', x: -102, z: 6, roam: 7.5 },
    { kind: 'fox', x: -22, z: -38, roam: 7.5 },
    { kind: 'fox', x: -46, z: -74, roam: 7.5 },
    { kind: 'bunny', x: -34, z: -28, roam: 6.5 },
    { kind: 'bunny', x: -18, z: -94, roam: 6.5 },
    { kind: 'deer', x: 36, z: -14, roam: 8.0 },
    { kind: 'deer', x: 66, z: -28, roam: 8.5 },
    { kind: 'deer', x: 88, z: -20, roam: 7.5 },
    { kind: 'deer', x: 104, z: -42, roam: 8.0 },
    { kind: 'fox', x: 56, z: -46, roam: 7.5 },
    { kind: 'fox', x: 114, z: -9, roam: 8.0 },
    { kind: 'bunny', x: 30, z: -24, roam: 6.5 },
    { kind: 'bunny', x: 76, z: -10, roam: 6.5 },
    { kind: 'fox', x: 74, z: 4, roam: 7.5 },
    { kind: 'deer', x: 48, z: -70, roam: 7.5 },
    { kind: 'deer', x: -112, z: -28, roam: 8.0 },
    { kind: 'fox', x: -98, z: -50, roam: 7.5 },
    { kind: 'bunny', x: 128, z: -34, roam: 6.5 },
    { kind: 'deer', x: 118, z: -64, roam: 8.0 },
    { kind: 'fox', x: -38, z: -116, roam: 7.5 },
    { kind: 'bunny', x: -120, z: 14, roam: 7.0 },
    { kind: 'fox', x: -30, z: 36, roam: 7.5 },
    { kind: 'deer', x: -80, z: 28, roam: 7.5 },
  ];

  animalSpawns.forEach((sp, idx) => {
    const g = sampleGroundHeight(sp.x, sp.z);
    const created =
      sp.kind === 'bunny'
        ? createPixelBunny(toonGrad, shadowTex, idx)
        : sp.kind === 'deer'
        ? createPixelDeer(toonGrad, shadowTex)
        : createPixelFox(toonGrad, shadowTex);

    created.root.position.set(sp.x, g.height, sp.z);
    worldGroup.add(created.root);

    animals.push({
      id: idx,
      kind: sp.kind,
      root: created.root,
      body: created.body,
      headGroup: created.headGroup,
      parts: created.parts,
      homeX: sp.x,
      homeZ: sp.z,
      x: sp.x,
      y: g.height,
      z: sp.z,
      yaw: Math.random() * Math.PI * 2,
      wanderTargetX: sp.x,
      wanderTargetZ: sp.z,
      waitTimer: Math.random() * 2,
      scaredTimer: 0,
      curiousTimer: 0,
      petCooldown: 0,
      phase: idx * 1.1,
      speed: sp.kind === 'deer' ? 2.6 : sp.kind === 'fox' ? 2.45 : 2.1,
      roamRadius: sp.roam,
    });
  });

  // 14. 56 Smart Biome-Exclusive Monsters
  const monsters: MonsterEntity[] = [];
  const monsterSpawns: Array<{
    kind: MonsterEntity['kind'];
    x: number;
    z: number;
  }> = [
    // Meadowlands (Slimes & Beetles) — 10
    { kind: 'slime', x: -28, z: -3 },
    { kind: 'slime', x: -50, z: 4 },
    { kind: 'beetle', x: -72, z: -8 },
    { kind: 'slime', x: -86, z: -2 },
    { kind: 'beetle', x: -102, z: -16 },
    { kind: 'slime', x: -58, z: -20 },
    { kind: 'beetle', x: -112, z: 8 },
    { kind: 'slime', x: -78, z: 9 },
    { kind: 'beetle', x: -42, z: -16 },
    { kind: 'slime', x: -124, z: -10 },

    // Deepwoods (Golems & Spirits) — 11
    { kind: 'golem', x: 38, z: -14 },
    { kind: 'spirit', x: 54, z: -24 },
    { kind: 'golem', x: 82, z: -42 },
    { kind: 'spirit', x: 100, z: -54 },
    { kind: 'golem', x: 118, z: -16 },
    { kind: 'spirit', x: 72, z: -66 },
    { kind: 'spirit', x: 126, z: -28 },
    { kind: 'golem', x: 62, z: -8 },
    { kind: 'spirit', x: 92, z: -80 },
    { kind: 'golem', x: 136, z: -44 },
    { kind: 'spirit', x: 42, z: -48 },

    // Mossy Ruins (Wraiths, Spirits & Void Knights) — 11
    { kind: 'wraith', x: -25, z: -42 },
    { kind: 'spirit', x: -38, z: -60 },
    { kind: 'wraith', x: -50, z: -88 },
    { kind: 'void_knight', x: -56, z: -104 },
    { kind: 'spirit', x: -16, z: -120 },
    { kind: 'wraith', x: -44, z: -112 },
    { kind: 'spirit', x: -74, z: -68 },
    { kind: 'void_knight', x: -28, z: -84 },
    { kind: 'wraith', x: -12, z: -136 },
    { kind: 'void_knight', x: -78, z: -96 },
    { kind: 'spirit', x: -92, z: -46 },

    // Volcanoes (Embers, Stone/Lava Golems & Void Knights) — 12
    { kind: 'ember', x: 34, z: 32 },
    { kind: 'ember', x: 48, z: 52 },
    { kind: 'golem', x: 88, z: 62 },
    { kind: 'ember', x: 94, z: 88 },
    { kind: 'void_knight', x: 102, z: 78 },
    { kind: 'ember', x: 98, z: 34 },
    { kind: 'golem', x: 46, z: 94 },
    { kind: 'ember', x: 74, z: 104 },
    { kind: 'void_knight', x: 108, z: 94 },
    { kind: 'ember', x: 142, z: 76 },
    { kind: 'golem', x: 102, z: 20 },
    { kind: 'ember', x: 88, z: 120 },

    // Stormplains (Lightning Beasts, Void Knights & Beetles) — 12
    { kind: 'lightning_beast', x: -32, z: 38 },
    { kind: 'lightning_beast', x: -44, z: 60 },
    { kind: 'void_knight', x: -56, z: 76 },
    { kind: 'lightning_beast', x: -74, z: 98 },
    { kind: 'beetle', x: -46, z: 94 },
    { kind: 'lightning_beast', x: -92, z: 66 },
    { kind: 'void_knight', x: -96, z: 110 },
    { kind: 'lightning_beast', x: -22, z: 82 },
    { kind: 'beetle', x: -114, z: 48 },
    { kind: 'lightning_beast', x: -66, z: 124 },
    { kind: 'void_knight', x: -116, z: 86 },
    { kind: 'lightning_beast', x: -80, z: 44 },
  ];

  monsterSpawns.forEach((sp, idx) => {
    const g = sampleGroundHeight(sp.x, sp.z);
    const created =
      sp.kind === 'slime'
        ? createLagoonSlime(toonGrad, shadowTex)
        : sp.kind === 'golem'
        ? createStoneGolem(toonGrad, shadowTex)
        : sp.kind === 'beetle'
        ? createShadowBeetle(toonGrad, shadowTex)
        : sp.kind === 'wraith'
        ? createRuinWraith(toonGrad, shadowTex)
        : sp.kind === 'ember'
        ? createEmberFiend(toonGrad, shadowTex)
        : sp.kind === 'spirit'
        ? createSpiritMonster(toonGrad, shadowTex)
        : sp.kind === 'void_knight'
        ? createVoidKnightMonster(toonGrad, shadowTex)
        : createLightningBeastMonster(toonGrad, shadowTex);

    created.root.position.set(sp.x, g.height, sp.z);
    worldGroup.add(created.root);

    const maxHp =
      sp.kind === 'void_knight'
        ? 6
        : sp.kind === 'golem'
        ? 5
        : sp.kind === 'lightning_beast'
        ? 4
        : sp.kind === 'ember' || sp.kind === 'wraith'
        ? 4
        : sp.kind === 'spirit' || sp.kind === 'beetle'
        ? 3
        : 2;

    monsters.push({
      id: idx,
      kind: sp.kind,
      root: created.root,
      body: created.body,
      headGroup: created.headGroup,
      parts: created.parts,
      meshes: created.meshes,
      glowCore: created.glowCore,
      homeX: sp.x,
      homeZ: sp.z,
      x: sp.x,
      y: g.height,
      z: sp.z,
      vx: 0,
      vz: 0,
      yaw: Math.random() * Math.PI * 2,
      turnVel: 0,
      hp: maxHp,
      maxHp,
      radius:
        sp.kind === 'golem'
          ? 0.88
          : sp.kind === 'void_knight'
          ? 0.74
          : sp.kind === 'lightning_beast' || sp.kind === 'ember'
          ? 0.68
          : 0.56,
      speed:
        sp.kind === 'lightning_beast'
          ? 4.35
          : sp.kind === 'beetle'
          ? 3.8
          : sp.kind === 'spirit'
          ? 3.4
          : sp.kind === 'wraith'
          ? 3.05
          : sp.kind === 'void_knight'
          ? 2.75
          : sp.kind === 'ember'
          ? 2.85
          : sp.kind === 'slime'
          ? 2.45
          : 1.85,
      aggroRange:
        sp.kind === 'lightning_beast'
          ? 16.0
          : sp.kind === 'wraith' || sp.kind === 'spirit'
          ? 15.0
          : sp.kind === 'void_knight' || sp.kind === 'ember'
          ? 14.0
          : 12.0,
      patrolRadius: 10.5,
      wanderX: sp.x,
      wanderZ: sp.z,
      patrolWaitTimer: (idx % 3) * 0.45,
      roarTimer: 0,
      attackCooldown: 0,
      windupTimer: 0,
      lungeTimer: 0,
      lungeDirX: 0,
      lungeDirZ: 1,
      wasChasing: false,
      hitFlashTimer: 0,
      stunTimer: 0,
      slowTimer: 0,
      alive: true,
      respawnTimer: 0,
      phase: idx * 0.9,
      strafeDir: idx % 2 === 0 ? 1 : -1,
      alertTimer: 0,
      specialCooldown: 1.2 + (idx % 3) * 0.5,
      guardTimer: 0,
    });
  });

  // 15. Butterflies & Sunlit Floating Motes + Dynamic 3D Weather Particles
  const butterflies: WorldBuildResult['butterflies'] = [];
  const wingGeo = new THREE.PlaneGeometry(0.18, 0.24);
  const butterflyColors = [0xc97bff, 0xe89eff, 0xffd166, 0xba68ff];
  const butterflyAnchors = [
    new THREE.Vector3(-4.2, 1.9, -2.5),
    new THREE.Vector3(4.2, 1.9, 3.2),
    new THREE.Vector3(-42, 1.9, -4),
    new THREE.Vector3(-88, 2.2, -10),
    new THREE.Vector3(-28, 1.9, -48),
    new THREE.Vector3(-54, 2.0, -98),
    new THREE.Vector3(44, 2.0, -20),
    new THREE.Vector3(92, 2.1, -46),
    new THREE.Vector3(118, 2.0, -16),
    new THREE.Vector3(64, 2.0, -56),
  ];

  butterflyAnchors.forEach((anchor, i) => {
    const gh = sampleGroundHeight(anchor.x, anchor.z).height;
    anchor.y = gh + 1.25;
    const bg = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: butterflyColors[i % butterflyColors.length],
      side: THREE.DoubleSide,
    });
    const wingL = new THREE.Mesh(wingGeo, mat);
    wingL.position.x = -0.09;
    const wingR = new THREE.Mesh(wingGeo, mat);
    wingR.position.x = 0.09;
    bg.add(wingL, wingR);
    bg.position.copy(anchor);
    worldGroup.add(bg);

    butterflies.push({
      group: bg,
      wingL,
      wingR,
      anchor,
      phase: i * 1.4,
      radius: 1.8 + (i % 3) * 0.55,
      speed: 0.95 + (i % 2) * 0.35,
    });
  });

  const worldMotes: WorldMote[] = [];
  const moteCount = 240;
  const worldMoteMesh = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.12, 0),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    moteCount
  );
  worldMoteMesh.frustumCulled = false;
  for (let i = 0; i < moteCount; i++) {
    const a = i * 2.39996;
    const r = 6.0 + Math.sqrt(i / moteCount) * (WORLD_PLAYABLE_RADIUS - 12);
    const mx = Math.cos(a) * r;
    const mz = Math.sin(a) * r;
    const gh = sampleGroundHeight(mx, mz).height;
    worldMotes.push({
      x: mx,
      y: gh + 1.5 + (i % 4) * 0.65,
      z: mz,
      phase: i * 0.7,
      speed: 0.65 + (i % 3) * 0.25,
    });
  }
  const moteColors = [0xfff099, 0x62f6ff, 0xd8a8ff];
  for (let i = 0; i < moteCount; i++) {
    cTmp.setHex(moteColors[i % moteColors.length]);
    worldMoteMesh.setColorAt(i, cTmp);
  }
  if (worldMoteMesh.instanceColor) worldMoteMesh.instanceColor.needsUpdate = true;
  worldGroup.add(worldMoteMesh);

  // Weather InstancedMeshes
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  const weatherRainMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.032, 0.85, 0.032),
    new THREE.MeshBasicMaterial({
      color: 0xa5e4ff,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
    420
  );
  weatherRainMesh.frustumCulled = false;
  for (let i = 0; i < 420; i++) {
    weatherRainMesh.setMatrixAt(i, zeroMat);
  }
  weatherRainMesh.instanceMatrix.needsUpdate = true;

  const weatherMoteMesh = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.11, 0),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
    220
  );
  weatherMoteMesh.frustumCulled = false;
  for (let i = 0; i < 220; i++) {
    weatherMoteMesh.setMatrixAt(i, zeroMat);
    cTmp.setHex(i % 2 === 0 ? 0xff9233 : 0xd8e2f0);
    weatherMoteMesh.setColorAt(i, cTmp);
  }
  weatherMoteMesh.instanceMatrix.needsUpdate = true;
  if (weatherMoteMesh.instanceColor) weatherMoteMesh.instanceColor.needsUpdate = true;
  scene.add(weatherRainMesh, weatherMoteMesh);

  // 16. Instanced FX Pools
  const dustGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
  const dustMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, 96);
  dustMesh.frustumCulled = false;

  const projGeo = new THREE.OctahedronGeometry(0.24, 0);
  const projMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const projectileMesh = new THREE.InstancedMesh(projGeo, projMat, 24);
  projectileMesh.frustumCulled = false;

  const arrowGeo = new THREE.BoxGeometry(0.11, 0.11, 0.72);
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0xff7b24 });
  const arrowMesh = new THREE.InstancedMesh(arrowGeo, arrowMat, 24);
  arrowMesh.frustumCulled = false;

  cTmp.setHex(0xe6fbff);
  for (let i = 0; i < 96; i++) {
    dustMesh.setMatrixAt(i, zeroMat);
    dustMesh.setColorAt(i, cTmp);
  }
  for (let i = 0; i < 24; i++) {
    projectileMesh.setMatrixAt(i, zeroMat);
    arrowMesh.setMatrixAt(i, zeroMat);
  }
  dustMesh.instanceMatrix.needsUpdate = true;
  if (dustMesh.instanceColor) dustMesh.instanceColor.needsUpdate = true;
  projectileMesh.instanceMatrix.needsUpdate = true;
  arrowMesh.instanceMatrix.needsUpdate = true;
  scene.add(dustMesh, projectileMesh, arrowMesh);

  const slashMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 2.55, 18, 1, -Math.PI * 0.45, Math.PI * 0.9),
    new THREE.MeshBasicMaterial({
      color: 0xffe066,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  slashMesh.rotation.x = -Math.PI / 2;
  slashMesh.visible = false;
  scene.add(slashMesh);

  const lightningLines: THREE.Line[] = [];
  for (let i = 0; i < 6; i++) {
    const pts = new Float32Array(6 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    const mat = new THREE.LineBasicMaterial({
      color: i % 2 === 0 ? 0x52f2ff : 0xfff07a,
      transparent: true,
      opacity: 0.95,
    });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    line.visible = false;
    scene.add(line);
    lightningLines.push(line);
  }

  const shockwaveMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 1.05, 20),
    new THREE.MeshBasicMaterial({
      color: 0x64f5ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  shockwaveMesh.rotation.x = -Math.PI / 2;
  shockwaveMesh.visible = false;
  scene.add(shockwaveMesh);

  // 17. Build all 4 Playable Heroes
  const heroes: Record<HeroId, HeroRig> = {
    archer: createHeroById('archer', toonGrad, shadowTex),
    mage: createHeroById('mage', toonGrad, shadowTex),
    knight: createHeroById('knight', toonGrad, shadowTex),
    robot: createHeroById('robot', toonGrad, shadowTex),
  };

  Object.values(heroes).forEach((h) => {
    scene.add(h.root);
  });

  return {
    worldGroup,
    sunbeamGroup,
    nonOutlinedGround: [
      terrainMesh,
      steppingSlabInst,
      cobbleInst,
      brickCurbInst,
      grassInst,
      flowerInst,
    ],
    sunbeamMeshes,
    campfireFlames,
    volcanoLavaMeshes,
    heroes,
    obstacles,
    coreObjects,
    chests,
    breakables,
    shrineSockets,
    shrineBeacon,
    shrineHaloRing,
    shrineOrbitRing,
    animals,
    monsters,
    butterflies,
    animatedTrees,
    worldMoteMesh,
    worldMotes,
    weatherRainMesh,
    weatherMoteMesh,
    grassInst,
    grassMaxCount,
    flowerInst,
    flowerMaxCount,
    waterUniforms,
    dustMesh,
    projectileMesh,
    arrowMesh,
    slashMesh,
    lightningLines,
    shockwaveMesh,
  };
}
