import * as THREE from 'three';
import { BossId, RealmKind } from './types';

export const BOSS_ARENA_RADIUS = 16.5;

export interface BossStageSpec {
  stage: number;
  id: BossId;
  realm: RealmKind;
  nameAr: string;
  titleAr: string;
  realmNameAr: string;
  storyIntroAr: string;
  imageSrc: string;
  maxHp: number;
  skyHex: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  sunHex: number;
  rimHex: number;
  accentColorHex: number;
}

export const BOSS_CAMPAIGN: BossStageSpec[] = [
  {
    stage: 1,
    id: 'magma',
    realm: 'boss_magma',
    nameAr: 'عملاق الحمم',
    titleAr: 'سيد البراكين المنصهرة',
    realmNameAr: 'فوهة البركان المنصهرة',
    storyIntroAr: 'اتحدت الجواهر الـ 12 لتفتح صدعاً نحو فوهة البركان، حيث يستيقظ عملاق الحمم!',
    imageSrc: '/assets/aistudio/file_00000000dc8c8210ba9a0f31b5ee4d1e_bf3de2a7.png',
    maxHp: 32,
    skyHex: 0x2b100b,
    hemiSkyHex: 0xff8547,
    hemiGroundHex: 0x3b120c,
    sunHex: 0xffb366,
    rimHex: 0xff4500,
    accentColorHex: 0xff6b1a,
  },
  {
    stage: 2,
    id: 'frost',
    realm: 'boss_frost',
    nameAr: 'تنين الصقيع البلوري',
    titleAr: 'حارس الهاوية المتجمدة',
    realmNameAr: 'هاوية الجليد والبلور',
    storyIntroAr: 'تقودك البوابة إلى قمم الجليد الأبدي، حيث يحلّق التنين البلوري الأزرق!',
    imageSrc: '/assets/aistudio/file_000000001c94820ab55f41e89e24f77c_28798eb0.png',
    maxHp: 38,
    skyHex: 0x0b1f3a,
    hemiSkyHex: 0x7ae2ff,
    hemiGroundHex: 0x10294a,
    sunHex: 0xd6f6ff,
    rimHex: 0x29b6ff,
    accentColorHex: 0x38e8ff,
  },
  {
    stage: 3,
    id: 'forest',
    realm: 'boss_forest',
    nameAr: 'حارس الغابة العتيق',
    titleAr: 'عملاق الجذور والرونية',
    realmNameAr: 'معبد الغابة الملعون',
    storyIntroAr: 'تنفتح بوابة الزمرد وسط أطلال عتيقة يحرسها عملاق الغابة ذو القوى الرونية!',
    imageSrc: '/assets/aistudio/file_000000005bac820abc2e72b27275e09c_8dd33455.png',
    maxHp: 44,
    skyHex: 0x0c2419,
    hemiSkyHex: 0x8cff9e,
    hemiGroundHex: 0x163822,
    sunHex: 0xdfffd6,
    rimHex: 0x39ff6a,
    accentColorHex: 0x4ade80,
  },
  {
    stage: 4,
    id: 'reaper',
    realm: 'boss_reaper',
    nameAr: 'حاصد الدمار',
    titleAr: 'سيد الفناء صاحب المنجل',
    realmNameAr: 'عالم الدمار والفناء',
    storyIntroAr: 'المعركة الأخيرة! دخلت عالم الدمار لمواجهة سيد الظلام وحاصد الأرواح صاحب المنجل!',
    imageSrc: '/assets/aistudio/file_00000000ac148210ba39dc080cb86280_6779d77b.png',
    maxHp: 58,
    skyHex: 0x160926,
    hemiSkyHex: 0xc084fc,
    hemiGroundHex: 0x1b0b2e,
    sunHex: 0xe9d5ff,
    rimHex: 0xa855f7,
    accentColorHex: 0xd946ef,
  },
];

export function getBossSpecByStage(stage: number): BossStageSpec {
  const idx = Math.max(0, Math.min(BOSS_CAMPAIGN.length - 1, stage - 1));
  return BOSS_CAMPAIGN[idx];
}

export function getBossSpecById(id: BossId): BossStageSpec {
  return BOSS_CAMPAIGN.find((b) => b.id === id) ?? BOSS_CAMPAIGN[0];
}

export interface BossRig {
  id: BossId;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  tailGroup: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  weaponOrWingL: THREE.Object3D;
  weaponOrWingR: THREE.Object3D;
  auraRing: THREE.Mesh;
  auraOuterRing: THREE.Mesh;
  orbiters: THREE.Object3D[];
  glowMats: THREE.MeshStandardMaterial[];
  hitMeshes: THREE.Mesh[];
  contactShadow: THREE.Mesh;
}

export interface AmbientMote {
  x: number;
  y: number;
  z: number;
  speedY: number;
  phase: number;
  radius: number;
  scale: number;
}

export interface BossArenaInstance {
  id: BossId;
  group: THREE.Group;
  seaUniforms: { uTime: { value: number }; uWaveStrength: { value: number } };
  arenaGlowMat: THREE.MeshStandardMaterial;
  floatingDecor: Array<{ obj: THREE.Object3D; baseY: number; phase: number; orbitAngle?: number; orbitRadius?: number }>;
  skyRings: THREE.Mesh[];
  ambientMoteMesh: THREE.InstancedMesh;
  ambientMotes: AmbientMote[];
  obstacles: Array<{ x: number; z: number; radius: number }>;
  bossRig: BossRig;
}

export interface BossSystemBuild {
  rootGroup: THREE.Group;
  arenas: Record<BossId, BossArenaInstance>;
  bossProjMesh: THREE.InstancedMesh;
  bossRingMesh: THREE.Mesh;
  telegraphMeshes: THREE.Mesh[];
}

function addBossShadow(root: THREE.Group, shadowTex: THREE.CanvasTexture, size: number) {
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);
  return shadow;
}

function addBossGroundAura(root: THREE.Group, colorHex: number, radius: number) {
  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(radius * 0.78, radius, 28), ringMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.05;
  root.add(auraRing);

  const outerMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraOuterRing = new THREE.Mesh(new THREE.RingGeometry(radius * 1.15, radius * 1.32, 8), outerMat);
  auraOuterRing.rotation.x = -Math.PI / 2;
  auraOuterRing.position.y = 0.055;
  root.add(auraOuterRing);

  return { auraRing, auraOuterRing };
}

// 1. Magma Stone Titan Boss (Detailed Cracked Basalt + Molten V-Core + Articulated Jaw + Orbiting Boulders)
function createMagmaTitanBoss(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): BossRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const hitMeshes: THREE.Mesh[] = [];
  const rockMat = new THREE.MeshToonMaterial({ color: 0x3b353f, gradientMap: toonGrad });
  const darkRockMat = new THREE.MeshToonMaterial({ color: 0x221c26, gradientMap: toonGrad });
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x1b1521,
    roughness: 0.4,
    metalness: 0.45,
  });
  const lavaMat = new THREE.MeshStandardMaterial({
    color: 0xff7b1a,
    emissive: 0xff3d00,
    emissiveIntensity: 2.5,
    roughness: 0.15,
  });

  const reg = (m: THREE.Mesh) => {
    m.castShadow = true;
    m.receiveShadow = true;
    hitMeshes.push(m);
    return m;
  };

  // Massive Legs with glowing molten knee joints & magma toes
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.7, 1.2, 0);
    const thigh = reg(new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.75, 0.72), rockMat));
    thigh.position.y = -0.34;
    const lavaJoint = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 0.58), lavaMat);
    lavaJoint.position.y = -0.7;
    const shin = reg(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.68), darkRockMat));
    shin.position.y = -0.88;
    const foot = reg(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.36, 1.02), obsidianMat));
    foot.position.set(0, -1.04, 0.14);
    const lavaToe = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 0.24), lavaMat);
    lavaToe.position.set(0, -1.12, 0.62);
    leg.add(thigh, lavaJoint, shin, foot, lavaToe);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // Cracked Basalt Torso + Glowing Magma V-Core + Molten Belt
  const pelvis = reg(new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, 1.14), darkRockMat));
  pelvis.position.y = 1.28;
  const lavaCore = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.38, 1.08), lavaMat);
  lavaCore.position.y = 2.08;
  const chestLeft = reg(new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.28, 1.26), rockMat));
  chestLeft.position.set(-0.56, 2.15, 0.02);
  chestLeft.rotation.z = -0.06;
  const chestRight = reg(new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.28, 1.26), rockMat));
  chestRight.position.set(0.56, 2.15, 0.02);
  chestRight.rotation.z = 0.06;
  const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), lavaMat);
  chestGem.position.set(0, 2.18, 0.65);
  const backRidge = reg(new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.45, 0.85), obsidianMat));
  backRidge.position.set(0, 2.35, -0.35);
  bodyPivot.add(pelvis, lavaCore, chestLeft, chestRight, chestGem, backRidge);

  // Towering Glowing Dorsal Lava Crystals
  const crystalPositions: Array<[number, number, number, number, number]> = [
    [0, 3.45, -0.25, 0.56, 0],
    [-0.82, 3.2, -0.1, 0.42, 0.25],
    [0.82, 3.2, -0.1, 0.42, -0.25],
    [-0.45, 3.35, -0.45, 0.34, 0.14],
    [0.45, 3.35, -0.45, 0.34, -0.14],
  ];
  crystalPositions.forEach(([x, y, z, s, rz]) => {
    const cr = new THREE.Mesh(new THREE.ConeGeometry(s * 0.72, s * 2.35, 5), lavaMat);
    cr.position.set(x, y, z);
    cr.rotation.z = rz;
    bodyPivot.add(cr);
  });

  // Articulated Head + Roaring Lower Jaw + Glowing Magma Eyes
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.75, 0.38);
  bodyPivot.add(headGroup);

  const head = reg(new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.72, 1.02), rockMat));
  head.position.set(0, 0.15, 0.1);
  const brow = reg(new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.24, 1.06), obsidianMat));
  brow.position.set(0, 0.46, 0.12);
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.15, 0.14), lavaMat);
  eyeL.position.set(-0.26, 0.18, 0.6);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.26;
  headGroup.add(head, brow, eyeL, eyeR);

  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.15, 0.18);
  const jawRock = reg(new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.32, 0.94), darkRockMat));
  jawRock.position.set(0, -0.12, 0.08);
  const mouthGlow = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.22, 0.24), lavaMat);
  mouthGlow.position.set(0, 0.02, 0.48);
  jawGroup.add(jawRock, mouthGlow);
  headGroup.add(jawGroup);

  // Heavy Crag Arms with glowing molten knuckles & shoulder crystals
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 1.56, 2.58, 0.05);
    const shoulder = reg(new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.95, 1.02), rockMat));
    const shCrystal = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 5), lavaMat);
    shCrystal.position.set(side * 0.25, 0.72, -0.08);
    shCrystal.rotation.z = -side * 0.35;
    const upper = reg(new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.85, 0.72), darkRockMat));
    upper.position.y = -0.68;
    const lavaBand = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.24, 0.8), lavaMat);
    lavaBand.position.y = -1.04;
    const fist = reg(new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.98, 1.06), obsidianMat));
    fist.position.set(0, -1.52, 0.14);
    const knuckleGlow = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.26), lavaMat);
    knuckleGlow.position.set(0, -1.58, 0.62);
    arm.add(shoulder, shCrystal, upper, lavaBand, fist, knuckleGlow);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyPivot.add(leftArm, rightArm);

  // Orbiting Volcanic Rocks & Magma Shards
  const orbiters: THREE.Object3D[] = [];
  for (let i = 0; i < 8; i++) {
    const chunk = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.24 + (i % 3) * 0.08, 0),
      i % 2 === 0 ? rockMat : lavaMat
    );
    root.add(chunk);
    orbiters.push(chunk);
  }

  const aura = addBossGroundAura(root, 0xff5500, 2.65);
  const contactShadow = addBossShadow(root, shadowTex, 4.1);
  return {
    id: 'magma',
    root,
    bodyPivot,
    headGroup,
    jawGroup,
    tailGroup: new THREE.Group(),
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponOrWingL: new THREE.Group(),
    weaponOrWingR: new THREE.Group(),
    auraRing: aura.auraRing,
    auraOuterRing: aura.auraOuterRing,
    orbiters,
    glowMats: [lavaMat],
    hitMeshes,
    contactShadow,
  };
}

// 2. Frost Crystal Dragon Boss (Multi-ribbed glowing wings + articulated tail & jaw)
function createFrostDragonBoss(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): BossRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const hitMeshes: THREE.Mesh[] = [];
  const scaleMat = new THREE.MeshToonMaterial({ color: 0x2d3a5c, gradientMap: toonGrad });
  const darkScaleMat = new THREE.MeshToonMaterial({ color: 0x1a223b, gradientMap: toonGrad });
  const bellyMat = new THREE.MeshToonMaterial({ color: 0xdce2f0, gradientMap: toonGrad });
  const iceMat = new THREE.MeshStandardMaterial({
    color: 0x52f2ff,
    emissive: 0x0ea5e9,
    emissiveIntensity: 2.3,
    roughness: 0.12,
  });
  const brightCoreMat = new THREE.MeshStandardMaterial({
    color: 0xc2fbff,
    emissive: 0x38e8ff,
    emissiveIntensity: 2.8,
    roughness: 0.1,
  });

  const reg = (m: THREE.Mesh) => {
    m.castShadow = true;
    m.receiveShadow = true;
    hitMeshes.push(m);
    return m;
  };

  // Quadruped Armored Legs + Ice Spurs
  const makeLeg = (x: number, z: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, 1.04, z);
    const limb = reg(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.9, 0.58), scaleMat));
    limb.position.y = -0.4;
    const iceSpur = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), iceMat);
    iceSpur.position.set(x > 0 ? 0.34 : -0.34, -0.32, 0);
    const paw = reg(new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.36, 0.76), darkScaleMat));
    paw.position.set(0, -0.86, 0.14);
    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.28), bellyMat);
    claw.position.set(0, -0.92, 0.48);
    leg.add(limb, iceSpur, paw, claw);
    return leg;
  };
  const leftLeg = makeLeg(-0.82, 0.76);
  const rightLeg = makeLeg(0.82, 0.76);
  const backLegL = makeLeg(-0.82, -0.82);
  const backLegR = makeLeg(0.82, -0.82);
  bodyPivot.add(leftLeg, rightLeg, backLegL, backLegR);

  // Dragon Torso & Armored Belly + Chest Crystal
  const torso = reg(new THREE.Mesh(new THREE.BoxGeometry(1.46, 1.22, 2.38), scaleMat));
  torso.position.set(0, 1.42, 0);
  const belly = reg(new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.94, 2.08), bellyMat));
  belly.position.set(0, 1.18, 0.2);
  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), brightCoreMat);
  chestCore.position.set(0, 1.56, 1.16);
  bodyPivot.add(torso, belly, chestCore);

  // Neck + Articulated Dragon Head + Glowing Breath Jaw
  const neck = reg(new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.16, 0.88), scaleMat));
  neck.position.set(0, 2.2, 1.08);
  neck.rotation.x = 0.34;
  const neckBelly = reg(new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.0, 0.42), bellyMat));
  neckBelly.position.set(0, 2.15, 1.4);
  neckBelly.rotation.x = 0.34;
  bodyPivot.add(neck, neckBelly);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.82, 1.48);
  bodyPivot.add(headGroup);

  const head = reg(new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.58, 1.32), darkScaleMat));
  head.position.set(0, 0.08, 0.14);
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.2), brightCoreMat);
  eyeL.position.set(-0.44, 0.15, 0.38);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.44;
  const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.78, 5), iceMat);
  hornL.position.set(-0.38, 0.56, -0.25);
  hornL.rotation.x = -0.5;
  const hornR = hornL.clone();
  hornR.position.x = 0.38;
  const snoutCrown = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48, 4), iceMat);
  snoutCrown.position.set(0, 0.46, 0.46);
  snoutCrown.rotation.x = -0.3;
  headGroup.add(head, eyeL, eyeR, hornL, hornR, snoutCrown);

  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.18, 0.12);
  const jawBone = reg(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.24, 0.96), scaleMat));
  jawBone.position.set(0, -0.12, 0.16);
  const breathGlow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.78), brightCoreMat);
  breathGlow.position.set(0, 0.02, 0.25);
  jawGroup.add(jawBone, breathGlow);
  headGroup.add(jawGroup);

  // Articulated Tail + Glowing Ice Crystal Spines
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 1.32, -1.15);
  const tail1 = reg(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.68, 1.15), scaleMat));
  tail1.position.set(0, -0.05, -0.55);
  tail1.rotation.x = -0.2;
  const tail2 = reg(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.48, 1.15), darkScaleMat));
  tail2.position.set(0, -0.22, -1.48);
  const tailTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), brightCoreMat);
  tailTip.position.set(0, -0.12, -2.18);
  tailGroup.add(tail1, tail2, tailTip);
  for (let i = 0; i < 3; i++) {
    const tsp = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.52, 4), iceMat);
    tsp.position.set(0, 0.32 - i * 0.1, -0.45 - i * 0.62);
    tsp.rotation.x = -0.35;
    tailGroup.add(tsp);
  }
  bodyPivot.add(tailGroup);

  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.65, 4), iceMat);
    sp.position.set(0, 2.18 - i * 0.14, 0.68 - i * 0.52);
    sp.rotation.x = -0.35;
    bodyPivot.add(sp);
  }

  // Multi-Ribbed Glowing Dragon Wings
  const makeWing = (side: -1 | 1) => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.68, 2.08, -0.15);
    const armBone = reg(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 0.26), darkScaleMat));
    armBone.position.set(side * 0.92, 0.5, -0.1);
    armBone.rotation.z = side * 0.44;
    const ribA = reg(new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.45, 0.18), darkScaleMat));
    ribA.position.set(side * 1.15, -0.05, -0.16);
    ribA.rotation.z = side * 0.22;
    const ribB = reg(new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.3, 0.18), darkScaleMat));
    ribB.position.set(side * 1.72, 0.22, -0.18);
    ribB.rotation.z = side * 0.52;
    const membraneInner = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.32, 0.08), iceMat);
    membraneInner.position.set(side * 0.78, 0.02, -0.2);
    membraneInner.rotation.z = side * 0.22;
    const membraneOuter = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.12, 0.08), brightCoreMat);
    membraneOuter.position.set(side * 1.68, 0.28, -0.2);
    membraneOuter.rotation.z = side * 0.45;
    const tipCrystal = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.68, 4), brightCoreMat);
    tipCrystal.position.set(side * 2.1, 1.1, -0.1);
    wing.add(armBone, ribA, ribB, membraneInner, membraneOuter, tipCrystal);
    return wing;
  };
  const weaponOrWingL = makeWing(-1);
  const weaponOrWingR = makeWing(1);
  bodyPivot.add(weaponOrWingL, weaponOrWingR);

  // Orbiting Floating Ice Crystals
  const orbiters: THREE.Object3D[] = [];
  for (let i = 0; i < 8; i++) {
    const cr = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      i % 2 === 0 ? iceMat : brightCoreMat
    );
    root.add(cr);
    orbiters.push(cr);
  }

  const aura = addBossGroundAura(root, 0x38e8ff, 2.95);
  const contactShadow = addBossShadow(root, shadowTex, 4.4);
  return {
    id: 'frost',
    root,
    bodyPivot,
    headGroup,
    jawGroup,
    tailGroup,
    leftArm: backLegL,
    rightArm: backLegR,
    leftLeg,
    rightLeg,
    weaponOrWingL,
    weaponOrWingR,
    auraRing: aura.auraRing,
    auraOuterRing: aura.auraOuterRing,
    orbiters,
    glowMats: [iceMat, brightCoreMat],
    hitMeshes,
    contactShadow,
  };
}

// 3. Ancient Forest Guardian Boss (Layered Foliage Canopy + Spiral Emerald Runes + Antlers)
function createForestGuardianBoss(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): BossRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const hitMeshes: THREE.Mesh[] = [];
  const barkMat = new THREE.MeshToonMaterial({ color: 0x6b462b, gradientMap: toonGrad });
  const darkBarkMat = new THREE.MeshToonMaterial({ color: 0x4b2f1c, gradientMap: toonGrad });
  const stoneMat = new THREE.MeshToonMaterial({ color: 0x76828d, gradientMap: toonGrad });
  const leafMat = new THREE.MeshToonMaterial({ color: 0x56c93b, gradientMap: toonGrad });
  const brightLeafMat = new THREE.MeshToonMaterial({ color: 0x86ef4c, gradientMap: toonGrad });
  const runeMat = new THREE.MeshStandardMaterial({
    color: 0x5eff96,
    emissive: 0x22c55e,
    emissiveIntensity: 2.4,
    roughness: 0.15,
  });

  const reg = (m: THREE.Mesh) => {
    m.castShadow = true;
    m.receiveShadow = true;
    hitMeshes.push(m);
    return m;
  };

  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.68, 1.15, 0);
    const trunk = reg(new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.88, 0.64), barkMat));
    trunk.position.y = -0.4;
    const kneeRune = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.68), runeMat);
    kneeRune.position.y = -0.35;
    const foot = reg(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.38, 0.96), stoneMat));
    foot.position.set(0, -0.92, 0.14);
    const moss = reg(new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.24, 0.74), leafMat));
    moss.position.y = -0.64;
    leg.add(trunk, kneeRune, foot, moss);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  const torso = reg(new THREE.Mesh(new THREE.BoxGeometry(1.76, 1.52, 1.18), barkMat));
  torso.position.y = 2.0;
  const chestStone = reg(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.96, 1.28), stoneMat));
  chestStone.position.set(0, 2.08, 0.05);
  const chestRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.06, 6, 14), runeMat);
  chestRing.position.set(0, 2.08, 0.7);
  const chestRune = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), runeMat);
  chestRune.position.set(0, 2.08, 0.72);
  bodyPivot.add(torso, chestStone, chestRing, chestRune);

  // Lush Multi-Tier Back Tree Canopy + Glowing Rune Spores
  const canopyGroup = new THREE.Group();
  const canopyA = reg(new THREE.Mesh(new THREE.IcosahedronGeometry(1.18, 1), leafMat));
  canopyA.position.set(0, 3.45, -0.38);
  const canopyB = reg(new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 1), brightLeafMat));
  canopyB.position.set(-0.78, 3.18, -0.25);
  const canopyC = canopyB.clone();
  canopyC.position.x = 0.78;
  const canopyTop = reg(new THREE.Mesh(new THREE.IcosahedronGeometry(0.76, 1), brightLeafMat));
  canopyTop.position.set(0, 4.05, -0.28);
  canopyGroup.add(canopyA, canopyB, canopyC, canopyTop);
  bodyPivot.add(canopyGroup);

  // Articulated Head + Multi-Prong Stag Antlers + Glowing Emerald Eyes
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.75, 0.35);
  bodyPivot.add(headGroup);

  const head = reg(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.88, 0.9), barkMat));
  head.position.set(0, 0, 0.05);
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.12), runeMat);
  eyeL.position.set(-0.24, 0.08, 0.52);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.24;

  for (const side of [-1, 1]) {
    const antlerStem = reg(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.98, 0.18), darkBarkMat));
    antlerStem.position.set(side * 0.48, 0.68, 0);
    antlerStem.rotation.z = -side * 0.38;
    const antlerProng = reg(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.54, 0.14), darkBarkMat));
    antlerProng.position.set(side * 0.78, 0.92, 0.1);
    antlerProng.rotation.z = side * 0.22;
    const bud = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), runeMat);
    bud.position.set(side * 0.84, 1.22, 0.1);
    headGroup.add(antlerStem, antlerProng, bud);
  }
  headGroup.add(head, eyeL, eyeR);

  const jawGroup = new THREE.Group();
  headGroup.add(jawGroup);

  // Stone-Gauntlet Arms with Glowing Spiral Runes & Hanging Vines
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 1.44, 2.5, 0.05);
    const pauldron = reg(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.84, 0.98), stoneMat));
    const mossCap = reg(new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.22, 0.9), brightLeafMat));
    mossCap.position.y = 0.46;
    const runePlate = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.055, 6, 12), runeMat);
    runePlate.rotation.y = Math.PI / 2;
    runePlate.position.set(side * 0.5, 0, 0);
    const forearm = reg(new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.88, 0.68), barkMat));
    forearm.position.y = -0.7;
    const fist = reg(new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.9, 0.92), stoneMat));
    fist.position.set(0, -1.42, 0.12);
    const fistRune = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.42), runeMat);
    fistRune.position.set(side * 0.48, -1.42, 0.12);
    const knuckleRune = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.2, 0.22), runeMat);
    knuckleRune.position.set(0, -1.5, 0.56);
    arm.add(pauldron, mossCap, runePlate, forearm, fist, fistRune, knuckleRune);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyPivot.add(leftArm, rightArm);

  const orbiters: THREE.Object3D[] = [];
  for (let i = 0; i < 8; i++) {
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.25, 0),
      i % 2 === 0 ? runeMat : stoneMat
    );
    root.add(orb);
    orbiters.push(orb);
  }

  const aura = addBossGroundAura(root, 0x4ade80, 2.75);
  const contactShadow = addBossShadow(root, shadowTex, 4.1);
  return {
    id: 'forest',
    root,
    bodyPivot,
    headGroup,
    jawGroup,
    tailGroup: canopyGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponOrWingL: new THREE.Group(),
    weaponOrWingR: new THREE.Group(),
    auraRing: aura.auraRing,
    auraOuterRing: aura.auraOuterRing,
    orbiters,
    glowMats: [runeMat],
    hitMeshes,
    contactShadow,
  };
}

// 4. Final Boss: Void Reaper with Giant Crescent Scythe (صاحب المنجل)
function createVoidReaperBoss(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): BossRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const hitMeshes: THREE.Mesh[] = [];
  const armorMat = new THREE.MeshToonMaterial({ color: 0x3b384a, gradientMap: toonGrad });
  const darkArmorMat = new THREE.MeshToonMaterial({ color: 0x1b1729, gradientMap: toonGrad });
  const capeMat = new THREE.MeshToonMaterial({ color: 0x581c87, gradientMap: toonGrad });
  const chainMat = new THREE.MeshStandardMaterial({
    color: 0xb4b4c0,
    roughness: 0.3,
    metalness: 0.85,
  });
  const voidMat = new THREE.MeshStandardMaterial({
    color: 0xe879f9,
    emissive: 0xa855f7,
    emissiveIntensity: 2.6,
    roughness: 0.12,
  });
  const soulFlameMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xd946ef,
    emissiveIntensity: 2.9,
    roughness: 0.1,
  });

  const reg = (m: THREE.Mesh) => {
    m.castShadow = true;
    m.receiveShadow = true;
    hitMeshes.push(m);
    return m;
  };

  // Armored Greaves & Spiked Sabatons
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.58, 1.12, 0);
    const greave = reg(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.86, 0.58), armorMat));
    greave.position.y = -0.4;
    const kneeSpike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 4), voidMat);
    kneeSpike.rotation.x = Math.PI / 3;
    kneeSpike.position.set(0, -0.25, 0.34);
    const boot = reg(new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.36, 0.82), darkArmorMat));
    boot.position.set(0, -0.88, 0.12);
    leg.add(greave, kneeSpike, boot);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // Dread Armor Torso + Wrapped Chains + Blazing Purple Flame Core
  const torso = reg(new THREE.Mesh(new THREE.BoxGeometry(1.54, 1.44, 1.1), armorMat));
  torso.position.y = 1.92;
  const chestFrame = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 6, 8), darkArmorMat);
  chestFrame.position.set(0, 1.98, 0.56);
  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), soulFlameMat);
  chestCore.position.set(0, 1.98, 0.62);
  const chainBand1 = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.15, 1.18), chainMat);
  chainBand1.position.set(0, 2.26, 0);
  chainBand1.rotation.z = 0.25;
  const chainBand2 = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.15, 1.18), chainMat);
  chainBand2.position.set(0, 1.62, 0);
  chainBand2.rotation.z = -0.2;
  bodyPivot.add(torso, chestFrame, chestCore, chainBand1, chainBand2);

  // Layered Tattered Violet Flame Cloak (animated via tailGroup)
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 2.48, -0.62);
  const capeMain = reg(new THREE.Mesh(new THREE.BoxGeometry(1.78, 1.95, 0.18), capeMat));
  capeMain.position.set(0, -0.95, -0.14);
  capeMain.rotation.x = 0.24;
  const capeFlameHem = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.26, 0.16), voidMat);
  capeFlameHem.position.set(0, -1.85, -0.36);
  capeFlameHem.rotation.x = 0.24;
  tailGroup.add(capeMain, capeFlameHem);
  bodyPivot.add(tailGroup);

  // Horned Dread Helm + Glowing Eyes + Blazing Crown Flame
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.95, 0.12);
  bodyPivot.add(headGroup);

  const hood = reg(new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.9, 0.98), darkArmorMat));
  const helmRim = reg(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, 1.06), armorMat));
  helmRim.position.y = 0.36;
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.12), soulFlameMat);
  eyeL.position.set(-0.21, 0.0, 0.52);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.21;
  const hornL = reg(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.85, 0.24), armorMat));
  hornL.position.set(-0.5, 0.72, -0.04);
  hornL.rotation.z = 0.38;
  const hornTipL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 4), voidMat);
  hornTipL.position.set(-0.68, 1.15, -0.04);
  hornTipL.rotation.z = 0.38;
  const hornR = hornL.clone();
  hornR.position.x = 0.5;
  hornR.rotation.z = -0.38;
  const hornTipR = hornTipL.clone();
  hornTipR.position.x = 0.68;
  hornTipR.rotation.z = -0.38;
  const crownFlame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 5), soulFlameMat);
  crownFlame.position.set(0, 0.82, 0);
  headGroup.add(hood, helmRim, eyeL, eyeR, hornL, hornTipL, hornR, hornTipR, crownFlame);

  const jawGroup = new THREE.Group();
  headGroup.add(jawGroup);

  // Arms + Shoulder Void Flames
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 1.24, 2.42, 0.05);
    const pauldron = reg(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.74, 0.84), armorMat));
    const flameShoulder = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 4), soulFlameMat);
    flameShoulder.position.set(side * 0.22, 0.58, 0);
    const spikeShoulder = reg(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 4), armorMat));
    spikeShoulder.position.set(side * 0.52, 0.28, 0);
    spikeShoulder.rotation.z = -side * 0.85;
    const forearm = reg(new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.86, 0.54), darkArmorMat));
    forearm.position.y = -0.64;
    const chainWrist = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.62), chainMat);
    chainWrist.position.y = -0.92;
    const gauntlet = reg(new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.48, 0.66), armorMat));
    gauntlet.position.set(0, -1.16, 0.08);
    arm.add(pauldron, flameShoulder, spikeShoulder, forearm, chainWrist, gauntlet);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyPivot.add(leftArm, rightArm);

  // Left Hand Hanging Soul Lantern
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(0, -1.28, 0.25);
  const lanternChain = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 0.08), chainMat);
  lanternChain.position.y = -0.18;
  const lanternCage = reg(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.34), darkArmorMat));
  lanternCage.position.y = -0.45;
  const lanternSoul = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), soulFlameMat);
  lanternSoul.position.y = -0.45;
  lanternGroup.add(lanternChain, lanternCage, lanternSoul);
  leftArm.add(lanternGroup);

  // Colossal Curved Plasma Scythe (المنجل العملاق) attached to rightArm
  const scytheGroup = new THREE.Group();
  scytheGroup.position.set(0, -1.14, 0.38);
  const staff = reg(new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.2, 0.2), armorMat));
  staff.position.y = 0.95;
  const staffPommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), voidMat);
  staffPommel.position.y = -1.2;
  const collarCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), soulFlameMat);
  collarCore.position.set(0, 2.95, 0);
  const bladeSpine = reg(new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.38, 0.24), armorMat));
  bladeSpine.position.set(-0.92, 2.88, 0);
  bladeSpine.rotation.z = 0.26;
  const bladeGlow = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.54, 0.14), soulFlameMat);
  bladeGlow.position.set(-1.05, 2.58, 0);
  bladeGlow.rotation.z = 0.3;
  const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.35, 4), soulFlameMat);
  bladeTip.position.set(-2.12, 1.95, 0);
  bladeTip.rotation.z = 2.68;
  const backSpike = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.72, 4), voidMat);
  backSpike.position.set(0.42, 3.08, 0);
  backSpike.rotation.z = -1.3;
  scytheGroup.add(staff, staffPommel, collarCore, bladeSpine, bladeGlow, bladeTip, backSpike);
  scytheGroup.rotation.x = 0.38;
  rightArm.add(scytheGroup);

  const orbiters: THREE.Object3D[] = [];
  for (let i = 0; i < 8; i++) {
    const shard = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26, 0),
      i % 2 === 0 ? voidMat : soulFlameMat
    );
    root.add(shard);
    orbiters.push(shard);
  }

  const aura = addBossGroundAura(root, 0xd946ef, 3.0);
  const contactShadow = addBossShadow(root, shadowTex, 4.2);
  return {
    id: 'reaper',
    root,
    bodyPivot,
    headGroup,
    jawGroup,
    tailGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponOrWingL: scytheGroup,
    weaponOrWingR: lanternGroup,
    auraRing: aura.auraRing,
    auraOuterRing: aura.auraOuterRing,
    orbiters,
    glowMats: [voidMat, soulFlameMat],
    hitMeshes,
    contactShadow,
  };
}

function buildSingleArena(
  spec: BossStageSpec,
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): BossArenaInstance {
  const group = new THREE.Group();
  group.visible = false;

  const floatingDecor: BossArenaInstance['floatingDecor'] = [];
  const skyRings: THREE.Mesh[] = [];
  const obstacles: BossArenaInstance['obstacles'] = [];
  const seaUniforms = { uTime: { value: 0 }, uWaveStrength: { value: 1.0 } };

  const seaBaseColor =
    spec.id === 'magma'
      ? 0xc92b0c
      : spec.id === 'frost'
      ? 0x0a4269
      : spec.id === 'forest'
      ? 0x0e402c
      : 0x220a3d;
  const seaFoamVec =
    spec.id === 'magma'
      ? 'vec3(1.0, 0.78, 0.2)'
      : spec.id === 'frost'
      ? 'vec3(0.68, 0.98, 1.0)'
      : spec.id === 'forest'
      ? 'vec3(0.48, 0.98, 0.62)'
      : 'vec3(0.92, 0.48, 1.0)';

  const seaMat = new THREE.MeshToonMaterial({ color: seaBaseColor, gradientMap: toonGrad });
  seaMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = seaUniforms.uTime;
    shader.uniforms.uWaveStrength = seaUniforms.uWaveStrength;
    shader.vertexShader =
      `varying vec3 vWorldPos;\n` +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader =
      `uniform float uTime;\nuniform float uWaveStrength;\nvarying vec3 vWorldPos;\n` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float distR = length(vWorldPos.xz);
         float wave = sin(vWorldPos.x * 0.42 + uTime * 1.5) * cos(vWorldPos.z * 0.42 - uTime * 1.2);
         float swirl = sin(atan(vWorldPos.z, vWorldPos.x) * 6.0 + distR * 0.3 - uTime * 1.8);
         float glowStreak = step(0.45, wave * 0.7 + swirl * 0.35) * uWaveStrength;
         diffuseColor.rgb = mix(diffuseColor.rgb, ${seaFoamVec}, glowStreak * 0.65);
         float nearGlow = smoothstep(24.0, 14.5, distR);
         diffuseColor.rgb += ${seaFoamVec} * nearGlow * 0.16;
         float edgeDecay = smoothstep(15.0, 60.0, distR);
         diffuseColor.rgb *= (1.0 - edgeDecay * 0.48);
        `
      );
  };

  const seaPlane = new THREE.Mesh(new THREE.PlaneGeometry(240, 240, 1, 1), seaMat);
  seaPlane.rotation.x = -Math.PI / 2;
  seaPlane.position.y = -0.1;
  seaPlane.receiveShadow = true;
  group.add(seaPlane);

  const floorHex =
    spec.id === 'magma'
      ? 0x2b2028
      : spec.id === 'frost'
      ? 0x1e3557
      : spec.id === 'forest'
      ? 0x355931
      : 0x211730;
  const rimHex =
    spec.id === 'magma'
      ? 0x453740
      : spec.id === 'frost'
      ? 0x365b8c
      : spec.id === 'forest'
      ? 0x62736b
      : 0x3f3159;

  const floorMat = new THREE.MeshToonMaterial({ color: floorHex, gradientMap: toonGrad });
  const rimMat = new THREE.MeshToonMaterial({ color: rimHex, gradientMap: toonGrad });
  const glowMat = new THREE.MeshStandardMaterial({
    color: spec.accentColorHex,
    emissive: spec.accentColorHex,
    emissiveIntensity: 2.1,
    roughness: 0.15,
  });

  const cliff = new THREE.Mesh(
    new THREE.CylinderGeometry(BOSS_ARENA_RADIUS + 0.65, BOSS_ARENA_RADIUS + 1.35, 0.9, 24),
    rimMat
  );
  cliff.position.y = 0.05;
  cliff.receiveShadow = true;
  cliff.castShadow = true;
  group.add(cliff);

  const arenaDisk = new THREE.Mesh(
    new THREE.CylinderGeometry(BOSS_ARENA_RADIUS, BOSS_ARENA_RADIUS + 0.1, 0.26, 24),
    floorMat
  );
  arenaDisk.position.y = 0.4;
  arenaDisk.receiveShadow = true;
  group.add(arenaDisk);

  // Double Glowing Arena Rune Rings + Radial Spoke Stripes
  const runeRing = new THREE.Mesh(
    new THREE.RingGeometry(BOSS_ARENA_RADIUS - 1.15, BOSS_ARENA_RADIUS - 0.75, 32),
    glowMat
  );
  runeRing.rotation.x = -Math.PI / 2;
  runeRing.position.y = 0.54;
  group.add(runeRing);

  const innerSigil = new THREE.Mesh(
    new THREE.RingGeometry(4.4, 4.78, 16),
    glowMat
  );
  innerSigil.rotation.x = -Math.PI / 2;
  innerSigil.position.y = 0.54;
  group.add(innerSigil);

  const centerSeal = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 1.85, 8),
    glowMat
  );
  centerSeal.rotation.x = -Math.PI / 2;
  centerSeal.position.y = 0.54;
  group.add(centerSeal);

  // Sky Halo Ring high above the arena (especially dramatic in Reaper & Frost realms)
  const skyRing = new THREE.Mesh(
    new THREE.TorusGeometry(BOSS_ARENA_RADIUS + 4.0, 0.22, 6, 36),
    glowMat
  );
  skyRing.rotation.x = Math.PI / 2.2;
  skyRing.position.set(0, 12.5, -4);
  group.add(skyRing);
  skyRings.push(skyRing);

  // 8 Thematic Arena Pillars + 8 Shattered Floating Debris Islands outside perimeter
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(a) * (BOSS_ARENA_RADIUS - 1.3);
    const pz = Math.sin(a) * (BOSS_ARENA_RADIUS - 1.3);

    const pillarGroup = new THREE.Group();
    pillarGroup.position.set(px, 0.52, pz);

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, 1.5), rimMat);
    base.position.y = 1.25;
    base.castShadow = true;
    base.receiveShadow = true;
    pillarGroup.add(base);

    const band = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.24, 1.62), glowMat);
    band.position.y = 1.6;
    pillarGroup.add(band);

    const topCrystal = new THREE.Mesh(
      spec.id === 'forest'
        ? new THREE.IcosahedronGeometry(1.05, 1)
        : new THREE.ConeGeometry(0.68, 1.7, 5),
      spec.id === 'forest'
        ? new THREE.MeshToonMaterial({ color: 0x4fc938, gradientMap: toonGrad })
        : glowMat
    );
    topCrystal.position.y = 3.25;
    pillarGroup.add(topCrystal);

    group.add(pillarGroup);
    obstacles.push({ x: px, z: pz, radius: 1.0 });

    // Outer Giant Crystal Spires / Shattered Floating Rock Monoliths
    const outAngle = a + 0.2;
    const outRadius = BOSS_ARENA_RADIUS + 6.2 + (i % 2) * 2.5;
    const outX = Math.cos(outAngle) * outRadius;
    const outZ = Math.sin(outAngle) * outRadius;

    const decorGroup = new THREE.Group();
    const rockChunk = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.45 + (i % 3) * 0.4, 0),
      rimMat
    );
    decorGroup.add(rockChunk);

    const spire = new THREE.Mesh(
      spec.id === 'forest'
        ? new THREE.IcosahedronGeometry(1.1, 1)
        : new THREE.ConeGeometry(0.75, 2.6, 5),
      spec.id === 'forest'
        ? new THREE.MeshToonMaterial({ color: 0x5bd43b, gradientMap: toonGrad })
        : glowMat
    );
    spire.position.y = 1.75;
    decorGroup.add(spire);

    const baseY = 1.8 + (i % 3) * 1.1;
    decorGroup.position.set(outX, baseY, outZ);
    group.add(decorGroup);
    floatingDecor.push({
      obj: decorGroup,
      baseY,
      phase: i * 1.1,
      orbitAngle: outAngle,
      orbitRadius: outRadius,
    });
  }

  // Ambient Realm Particle System (Embers / Frost Crystals / Fireflies / Void Sparks)
  const moteCount = 42;
  const moteGeo =
    spec.id === 'frost'
      ? new THREE.OctahedronGeometry(0.22, 0)
      : new THREE.BoxGeometry(0.22, 0.22, 0.22);
  const moteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const ambientMoteMesh = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  ambientMoteMesh.frustumCulled = false;
  group.add(ambientMoteMesh);

  const motePalette =
    spec.id === 'magma'
      ? [0xff6b1a, 0xffd166, 0xff3d00]
      : spec.id === 'frost'
      ? [0x38e8ff, 0xe0faff, 0x7dd3fc]
      : spec.id === 'forest'
      ? [0x4ade80, 0xbef264, 0x86efac]
      : [0xe879f9, 0xa855f7, 0xf472b6];
  const moteColorTmp = new THREE.Color();
  const ambientMotes: AmbientMote[] = [];
  for (let i = 0; i < moteCount; i++) {
    const ang = (i / moteCount) * Math.PI * 2 + Math.random() * 0.4;
    const rad = 2.5 + Math.random() * (BOSS_ARENA_RADIUS + 2.2);
    ambientMotes.push({
      x: Math.cos(ang) * rad,
      y: 0.6 + Math.random() * 7.2,
      z: Math.sin(ang) * rad,
      speedY: spec.id === 'frost' ? -(0.65 + Math.random() * 0.7) : 0.75 + Math.random() * 0.9,
      phase: i * 0.7,
      radius: rad,
      scale: 0.65 + Math.random() * 0.8,
    });
    moteColorTmp.setHex(motePalette[i % motePalette.length]);
    ambientMoteMesh.setColorAt(i, moteColorTmp);
  }
  if (ambientMoteMesh.instanceColor) ambientMoteMesh.instanceColor.needsUpdate = true;

  const bossRig =
    spec.id === 'magma'
      ? createMagmaTitanBoss(toonGrad, shadowTex)
      : spec.id === 'frost'
      ? createFrostDragonBoss(toonGrad, shadowTex)
      : spec.id === 'forest'
      ? createForestGuardianBoss(toonGrad, shadowTex)
      : createVoidReaperBoss(toonGrad, shadowTex);

  bossRig.root.position.set(0, 0.52, -7.0);
  group.add(bossRig.root);

  return {
    id: spec.id,
    group,
    seaUniforms,
    arenaGlowMat: glowMat,
    floatingDecor,
    skyRings,
    ambientMoteMesh,
    ambientMotes,
    obstacles,
    bossRig,
  };
}

export function buildBossSystem(
  scene: THREE.Scene,
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): BossSystemBuild {
  const rootGroup = new THREE.Group();
  rootGroup.visible = false;
  scene.add(rootGroup);

  const arenas: Record<BossId, BossArenaInstance> = {
    magma: buildSingleArena(BOSS_CAMPAIGN[0], toonGrad, shadowTex),
    frost: buildSingleArena(BOSS_CAMPAIGN[1], toonGrad, shadowTex),
    forest: buildSingleArena(BOSS_CAMPAIGN[2], toonGrad, shadowTex),
    reaper: buildSingleArena(BOSS_CAMPAIGN[3], toonGrad, shadowTex),
  };

  Object.values(arenas).forEach((a) => rootGroup.add(a.group));

  // Shared Boss Hazard Projectiles Pool (48 instances)
  const bossProjGeo = new THREE.OctahedronGeometry(0.4, 0);
  const bossProjMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bossProjMesh = new THREE.InstancedMesh(bossProjGeo, bossProjMat, 48);
  bossProjMesh.frustumCulled = false;
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  const cTmp = new THREE.Color(0xff5500);
  for (let i = 0; i < 48; i++) {
    bossProjMesh.setMatrixAt(i, zeroMat);
    bossProjMesh.setColorAt(i, cTmp);
  }
  bossProjMesh.instanceMatrix.needsUpdate = true;
  if (bossProjMesh.instanceColor) bossProjMesh.instanceColor.needsUpdate = true;
  rootGroup.add(bossProjMesh);

  // Expanding Boss Shockwave Ring
  const bossRingMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1.18, 28),
    new THREE.MeshBasicMaterial({
      color: 0xff5500,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  bossRingMesh.rotation.x = -Math.PI / 2;
  bossRingMesh.visible = false;
  rootGroup.add(bossRingMesh);

  // 10 Ground Telegraph Warning Circles
  const telegraphMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const tMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.15, 1.0, 20),
      new THREE.MeshBasicMaterial({
        color: 0xff3b30,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      })
    );
    tMesh.rotation.x = -Math.PI / 2;
    tMesh.visible = false;
    rootGroup.add(tMesh);
    telegraphMeshes.push(tMesh);
  }

  return {
    rootGroup,
    arenas,
    bossProjMesh,
    bossRingMesh,
    telegraphMeshes,
  };
}
