import * as THREE from 'three';
import { HeroId, WeaponSpec, WeaponTier } from './types';

export interface HeroRig {
  id: HeroId;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  accentPart: THREE.Object3D; // primary cape/cloak/scarf/antenna root
  secondaryParts: THREE.Object3D[]; // chained articulated segments (cape tails, headband ribbons, ponytail segments)
  staffCrystal: THREE.Object3D | null; // optional rotating crystal on mage staff / weapon gem
  weaponGroup: THREE.Group;
  auraGroup: THREE.Group;
  auraRing: THREE.Mesh;
  auraInnerRing: THREE.Mesh;
  auraOrbs: THREE.Mesh[];
  glowMaterials: THREE.MeshStandardMaterial[];
  contactShadow: THREE.Mesh;
  projectileColor: number;
  auraColor: number;
}

function addContactShadow(root: THREE.Group, shadowTex: THREE.CanvasTexture): THREE.Mesh {
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.28, 1.28),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);
  return contactShadow;
}

function createHeroAura(
  root: THREE.Group,
  colorHex: number,
  secondaryHex: number
): {
  auraGroup: THREE.Group;
  auraRing: THREE.Mesh;
  auraInnerRing: THREE.Mesh;
  auraOrbs: THREE.Mesh[];
  glowMats: THREE.MeshStandardMaterial[];
} {
  const auraGroup = new THREE.Group();
  root.add(auraGroup);

  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.69, 24), ringMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.04;
  auraGroup.add(auraRing);

  const innerMat = new THREE.MeshBasicMaterial({
    color: secondaryHex,
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraInnerRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.42, 6), innerMat);
  auraInnerRing.rotation.x = -Math.PI / 2;
  auraInnerRing.position.y = 0.05;
  auraGroup.add(auraInnerRing);

  const orbMat = new THREE.MeshStandardMaterial({
    color: secondaryHex,
    emissive: colorHex,
    emissiveIntensity: 2.3,
    roughness: 0.1,
    metalness: 0.1,
  });
  const auraOrbs: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), orbMat);
    auraGroup.add(orb);
    auraOrbs.push(orb);
  }

  return { auraGroup, auraRing, auraInnerRing, auraOrbs, glowMats: [orbMat] };
}

export function createFlameArcher(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): HeroRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const torsoGroup = new THREE.Group();
  bodyPivot.add(torsoGroup);

  const skinMat = new THREE.MeshToonMaterial({ color: 0xf4c7a1, gradientMap: toonGrad });
  const hairMat = new THREE.MeshToonMaterial({ color: 0xe6eaf7, gradientMap: toonGrad });
  const hairShadeMat = new THREE.MeshToonMaterial({ color: 0xc5cde3, gradientMap: toonGrad });
  const redMat = new THREE.MeshToonMaterial({ color: 0xd92638, gradientMap: toonGrad });
  const darkRedMat = new THREE.MeshToonMaterial({ color: 0xa6192a, gradientMap: toonGrad });
  const darkArmorMat = new THREE.MeshToonMaterial({ color: 0x222638, gradientMap: toonGrad });
  const goldMat = new THREE.MeshToonMaterial({ color: 0xf5b942, gradientMap: toonGrad });
  const leatherMat = new THREE.MeshToonMaterial({ color: 0x7a4e32, gradientMap: toonGrad });
  const fireMat = new THREE.MeshStandardMaterial({
    color: 0xff8a2b,
    emissive: 0xff4500,
    emissiveIntensity: 2.35,
    roughness: 0.15,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xff3048,
    emissive: 0xff1a33,
    emissiveIntensity: 1.9,
  });

  // Legs with armored shin greaves, gold knee guards and boots
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.17, 0.42, 0);
    const pants = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.24, 0.17), darkArmorMat);
    pants.position.y = -0.12;
    pants.castShadow = true;
    const kneeGuard = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.21), goldMat);
    kneeGuard.position.set(0, -0.2, 0.02);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.19), darkRedMat);
    shin.position.set(0, -0.27, 0.01);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.27), leatherMat);
    boot.position.set(0, -0.35, 0.04);
    boot.castShadow = true;
    const toeCap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.11), goldMat);
    toeCap.position.set(0, -0.39, 0.15);
    leg.add(pants, kneeGuard, shin, boot, toeCap);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // Layered Torso Cuirass + Diagonal Gold Bandolier + Belt + Crimson Hip Tassets + Collar Scarf
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.5, 0.38), darkArmorMat);
  torso.position.y = 0.69;
  torso.castShadow = true;
  torsoGroup.add(torso);

  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.41), darkRedMat);
  chestPlate.position.set(0, 0.74, 0.01);
  chestPlate.castShadow = true;
  torsoGroup.add(chestPlate);

  const diagStrap = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.09, 0.43), goldMat);
  diagStrap.position.set(0, 0.73, 0);
  diagStrap.rotation.z = -0.62;
  torsoGroup.add(diagStrap);

  const chestEmblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), fireMat);
  chestEmblem.position.set(0, 0.74, 0.23);
  torsoGroup.add(chestEmblem);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.11, 0.42), leatherMat);
  belt.position.y = 0.47;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.08), goldMat);
  buckle.position.set(0, 0.47, 0.22);
  torsoGroup.add(belt, buckle);

  [-1, 1].forEach((side) => {
    const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.3), redMat);
    tasset.position.set(side * 0.27, 0.38, 0.02);
    tasset.rotation.z = side * -0.14;
    const tassetTrim = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.05, 0.31), goldMat);
    tassetTrim.position.set(side * 0.28, 0.27, 0.02);
    tassetTrim.rotation.z = side * -0.14;
    torsoGroup.add(tasset, tassetTrim);
  });

  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.2, 0.48), redMat);
  scarf.position.y = 0.95;
  scarf.castShadow = true;
  const scarfFold = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.5), darkRedMat);
  scarfFold.position.set(0, 0.89, 0.02);
  const claspL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), goldMat);
  claspL.position.set(-0.24, 0.9, 0.23);
  const claspR = claspL.clone();
  claspR.position.x = 0.24;
  torsoGroup.add(scarf, scarfFold, claspL, claspR);

  // Articulated 3-Segment Flowing Crimson Cape with Gold Shoulder Mantle & Tattered Hem + Quiver
  const capeGroup = new THREE.Group();
  capeGroup.position.set(0, 0.92, -0.21);

  const capeMantle = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.16), goldMat);
  capeMantle.position.set(0, -0.02, -0.03);
  capeGroup.add(capeMantle);

  const capeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.34, 0.07), redMat);
  capeUpper.position.set(0, -0.18, -0.06);
  capeUpper.rotation.x = 0.18;
  capeUpper.castShadow = true;
  capeGroup.add(capeUpper);

  const capeMid = new THREE.Group();
  capeMid.position.set(0, -0.34, -0.09);
  const capeMidMesh = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.3, 0.065), redMat);
  capeMidMesh.position.set(0, -0.15, -0.02);
  capeMidMesh.rotation.x = 0.18;
  capeMidMesh.castShadow = true;
  const capeMidStripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.075), goldMat);
  capeMidStripe.position.set(0, -0.15, -0.02);
  capeMidStripe.rotation.x = 0.18;
  capeMid.add(capeMidMesh, capeMidStripe);
  capeGroup.add(capeMid);

  const capeTip = new THREE.Group();
  capeTip.position.set(0, -0.3, -0.05);
  const tatterL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.05), darkRedMat);
  tatterL.position.set(-0.18, -0.12, -0.02);
  tatterL.rotation.z = 0.16;
  const tatterC = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.05), fireMat);
  tatterC.position.set(0, -0.15, -0.02);
  const tatterR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.05), redMat);
  tatterR.position.set(0.18, -0.12, -0.02);
  tatterR.rotation.z = -0.14;
  capeTip.add(tatterL, tatterC, tatterR);
  capeMid.add(capeTip);

  const quiver = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.46, 0.18), leatherMat);
  quiver.position.set(-0.22, -0.06, -0.16);
  quiver.rotation.z = 0.32;
  const quiverTrim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.2), goldMat);
  quiverTrim.position.set(-0.27, 0.1, -0.16);
  quiverTrim.rotation.z = 0.32;
  capeGroup.add(quiver, quiverTrim);
  for (let i = 0; i < 3; i++) {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.03), goldMat);
    shaft.position.set(-0.28 + i * 0.05, 0.21, -0.16);
    shaft.rotation.z = 0.32;
    const fletch = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.11, 0.065), i === 1 ? fireMat : redMat);
    fletch.position.set(-0.31 + i * 0.05, 0.28, -0.16);
    fletch.rotation.z = 0.32;
    capeGroup.add(shaft, fletch);
  }
  torsoGroup.add(capeGroup);

  // Arms with layered gold & crimson pauldrons + gauntlets
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.39, 0.85, 0);
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.17, 0.26), darkRedMat);
    const pauldronRidge = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.06, 0.28), goldMat);
    pauldronRidge.position.y = 0.08;
    const pauldronTip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.16), fireMat);
    pauldronTip.position.set(side * 0.08, 0.11, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.17), darkArmorMat);
    sleeve.position.y = -0.17;
    const bracer = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.2), goldMat);
    bracer.position.y = -0.26;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.15), skinMat);
    hand.position.y = -0.36;
    pauldron.castShadow = true;
    sleeve.castShadow = true;
    arm.add(pauldron, pauldronRidge, pauldronTip, sleeve, bracer, hand);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torsoGroup.add(leftArm, rightArm);

  // Curved Dark/Fiery Recurve Bow with glowing nocked arrow
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.34, 0.18);
  const bowGrip = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.36, 0.12), goldMat);
  const bowTop = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.36, 0.12), darkArmorMat);
  bowTop.position.set(0, 0.29, -0.07);
  bowTop.rotation.x = -0.45;
  const bowTopTip = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.2, 0.14), fireMat);
  bowTopTip.position.set(0, 0.5, -0.15);
  bowTopTip.rotation.x = -0.15;
  const bowBot = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.36, 0.12), darkArmorMat);
  bowBot.position.set(0, -0.29, -0.07);
  bowBot.rotation.x = 0.45;
  const bowBotTip = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.2, 0.14), fireMat);
  bowBotTip.position.set(0, -0.5, -0.15);
  bowBotTip.rotation.x = 0.15;
  const bowArrow = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.52), fireMat);
  bowArrow.position.set(0, 0, 0.2);
  weaponGroup.add(bowGrip, bowTop, bowTopTip, bowBot, bowBotTip, bowArrow);
  rightArm.add(weaponGroup);

  // Head + Jagged Spiky Silver Hair + Red Headband with Twin Flowing Tails
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.05, 0);
  torsoGroup.add(headGroup);

  const face = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.48, 0.5), skinMat);
  face.position.y = 0.24;
  face.castShadow = true;
  headGroup.add(face);

  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.115, 0.05), eyeMat);
  eyeL.position.set(-0.13, 0.22, 0.25);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.13;
  const glintL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.036, 0.02), glintMat);
  glintL.position.set(-0.105, 0.255, 0.272);
  const glintR = glintL.clone();
  glintR.position.x = 0.105;
  headGroup.add(eyeL, eyeR, glintL, glintR);

  const headband = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.13, 0.54), redMat);
  headband.position.y = 0.39;
  const headbandCrest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.06), goldMat);
  headbandCrest.position.set(0, 0.4, 0.28);
  headGroup.add(headband, headbandCrest);

  // Twin headband tails
  const ribbonL = new THREE.Group();
  ribbonL.position.set(-0.14, 0.42, -0.28);
  const ribbonLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.46), redMat);
  ribbonLMesh.position.set(0, 0.02, -0.21);
  ribbonLMesh.rotation.x = 0.24;
  ribbonL.add(ribbonLMesh);

  const ribbonR = new THREE.Group();
  ribbonR.position.set(0.06, 0.4, -0.28);
  const ribbonRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.4), darkRedMat);
  ribbonRMesh.position.set(0.04, -0.04, -0.18);
  ribbonRMesh.rotation.x = 0.38;
  ribbonR.add(ribbonRMesh);
  headGroup.add(ribbonL, ribbonR);

  const hairCrown = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.56), hairMat);
  hairCrown.position.y = 0.54;
  hairCrown.castShadow = true;
  headGroup.add(hairCrown);

  const spikeCoords: Array<[number, number, number, number, number, number, boolean]> = [
    [-0.2, 0.72, 0.04, 0.22, -0.4, 0.1, false],
    [0.2, 0.74, -0.02, 0.23, 0.38, -0.1, false],
    [0.0, 0.78, -0.06, 0.26, 0.05, -0.18, false],
    [0.14, 0.48, 0.3, 0.19, 0.26, 0.2, false],
    [-0.16, 0.47, 0.28, 0.18, -0.28, 0.18, false],
    [0.0, 0.64, -0.28, 0.25, 0.0, -0.45, true],
    [-0.26, 0.58, -0.2, 0.21, -0.45, -0.3, true],
    [0.26, 0.58, -0.2, 0.21, 0.45, -0.3, true],
  ];
  spikeCoords.forEach(([x, y, z, s, rz, rx, back]) => {
    const sp = new THREE.Mesh(
      new THREE.BoxGeometry(s, s * 1.45, s),
      back ? hairShadeMat : hairMat
    );
    sp.position.set(x, y, z);
    sp.rotation.set(rx, 0, rz);
    sp.castShadow = true;
    headGroup.add(sp);
  });

  const aura = createHeroAura(root, 0xff5a1f, 0xffc145);
  const contactShadow = addContactShadow(root, shadowTex);
  return {
    id: 'archer',
    root,
    bodyPivot,
    torsoGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    accentPart: capeGroup,
    secondaryParts: [capeMid, capeTip, ribbonL, ribbonR],
    staffCrystal: bowArrow,
    weaponGroup,
    auraGroup: aura.auraGroup,
    auraRing: aura.auraRing,
    auraInnerRing: aura.auraInnerRing,
    auraOrbs: aura.auraOrbs,
    glowMaterials: [fireMat, eyeMat, ...aura.glowMats],
    contactShadow,
    projectileColor: 0xff6b1a,
    auraColor: 0xff6b1a,
  };
}

export function createCrystalMage(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): HeroRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const torsoGroup = new THREE.Group();
  bodyPivot.add(torsoGroup);

  const skinMat = new THREE.MeshToonMaterial({ color: 0xf6cfb2, gradientMap: toonGrad });
  const hairMat = new THREE.MeshToonMaterial({ color: 0xe8e4f8, gradientMap: toonGrad });
  const hairShadeMat = new THREE.MeshToonMaterial({ color: 0xd0c9eb, gradientMap: toonGrad });
  const robeMat = new THREE.MeshToonMaterial({ color: 0x261c3d, gradientMap: toonGrad });
  const violetMat = new THREE.MeshToonMaterial({ color: 0x763ae0, gradientMap: toonGrad });
  const goldMat = new THREE.MeshToonMaterial({ color: 0xedb745, gradientMap: toonGrad });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x6bf4ff,
    emissive: 0x19d9ff,
    emissiveIntensity: 2.5,
    roughness: 0.1,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xa855f7,
    emissive: 0x8d3eff,
    emissiveIntensity: 1.7,
  });

  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.15, 0.4, 0);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.25), robeMat);
    boot.position.set(0, -0.22, 0.03);
    boot.castShadow = true;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.08, 0.26), violetMat);
    trim.position.set(0, -0.14, 0.03);
    const toeGold = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.07, 0.1), goldMat);
    toeGold.position.set(0, -0.35, 0.13);
    leg.add(boot, trim, toeGold);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.29, 0.52), robeMat);
  skirt.position.y = 0.44;
  skirt.castShadow = true;
  const skirtTrim = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.07, 0.54), violetMat);
  skirtTrim.position.y = 0.33;
  const skirtGold = new THREE.Mesh(new THREE.BoxGeometry(0.73, 0.035, 0.55), goldMat);
  skirtGold.position.y = 0.29;
  const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.06), violetMat);
  tabard.position.set(0, 0.42, 0.26);
  const tabardTrim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.07), goldMat);
  tabardTrim.position.set(0, 0.26, 0.26);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.39), robeMat);
  torso.position.y = 0.72;
  torso.castShadow = true;
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.15, 0.48), violetMat);
  collar.position.y = 0.92;
  const collarTrim = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.5), goldMat);
  collarTrim.position.y = 0.99;
  const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), crystalMat);
  chestGem.position.set(0, 0.79, 0.23);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.09, 0.43), goldMat);
  belt.position.y = 0.56;
  const beltGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), crystalMat);
  beltGem.position.set(0, 0.56, 0.25);
  torsoGroup.add(
    skirt,
    skirtTrim,
    skirtGold,
    tabard,
    tabardTrim,
    torso,
    collar,
    collarTrim,
    chestGem,
    belt,
    beltGem
  );

  // Grand Split Astral Cloak Wings + Articulated Trailing Center Mantle
  const cloakGroup = new THREE.Group();
  cloakGroup.position.set(0, 0.9, -0.2);

  const wingL = new THREE.Group();
  wingL.position.set(-0.23, -0.05, -0.02);
  const wingLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.66, 0.07), robeMat);
  wingLMesh.position.set(-0.11, -0.3, -0.04);
  wingLMesh.rotation.set(0.24, 0, -0.22);
  wingLMesh.castShadow = true;
  const wingLTrim = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.1, 0.085), violetMat);
  wingLTrim.position.set(-0.17, -0.59, -0.11);
  wingLTrim.rotation.set(0.24, 0, -0.22);
  const wingLGold = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.09), goldMat);
  wingLGold.position.set(-0.18, -0.64, -0.12);
  wingLGold.rotation.set(0.24, 0, -0.22);
  const wingLGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), crystalMat);
  wingLGem.position.set(-0.08, -0.02, 0.07);
  wingL.add(wingLMesh, wingLTrim, wingLGold, wingLGem);

  const wingR = new THREE.Group();
  wingR.position.set(0.23, -0.05, -0.02);
  const wingRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.66, 0.07), robeMat);
  wingRMesh.position.set(0.11, -0.3, -0.04);
  wingRMesh.rotation.set(0.24, 0, 0.22);
  wingRMesh.castShadow = true;
  const wingRTrim = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.1, 0.085), violetMat);
  wingRTrim.position.set(0.17, -0.59, -0.11);
  wingRTrim.rotation.set(0.24, 0, 0.22);
  const wingRGold = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.09), goldMat);
  wingRGold.position.set(0.18, -0.64, -0.12);
  wingRGold.rotation.set(0.24, 0, 0.22);
  const wingRGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), crystalMat);
  wingRGem.position.set(0.08, -0.02, 0.07);
  wingR.add(wingRMesh, wingRTrim, wingRGold, wingRGem);

  const cloakCenter = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.07), violetMat);
  cloakCenter.position.set(0, -0.25, -0.05);
  cloakCenter.rotation.x = 0.22;
  const cloakTail = new THREE.Group();
  cloakTail.position.set(0, -0.48, -0.12);
  const cloakTailMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.06), robeMat);
  cloakTailMesh.position.set(0, -0.18, -0.03);
  cloakTailMesh.rotation.x = 0.2;
  const cloakTailTip = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.07), goldMat);
  cloakTailTip.position.set(0, -0.36, -0.07);
  cloakTailTip.rotation.x = 0.2;
  cloakTail.add(cloakTailMesh, cloakTailTip);

  cloakGroup.add(wingL, wingR, cloakCenter, cloakTail);
  torsoGroup.add(cloakGroup);

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.38, 0.85, 0);
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.24), violetMat);
    pauldron.position.y = 0.05;
    const pGold = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.26), goldMat);
    pGold.position.y = 0.11;
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.18), robeMat);
    sleeve.position.y = -0.15;
    sleeve.castShadow = true;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), crystalMat);
    gem.position.set(side * 0.06, -0.06, 0.11);
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.08, 0.21), goldMat);
    cuff.position.y = -0.26;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, 0.13), skinMat);
    hand.position.y = -0.34;
    arm.add(pauldron, pGold, sleeve, gem, cuff, hand);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torsoGroup.add(leftArm, rightArm);

  // Ornate Gold Diamond-Cradle Staff holding Floating Crystal + Astral Halo
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.3, 0.18);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.075, 1.24, 0.075), goldMat);
  shaft.position.y = 0.26;
  shaft.castShadow = true;

  const cradleL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.3, 0.095), goldMat);
  cradleL.position.set(-0.15, 0.95, 0);
  cradleL.rotation.z = 0.42;
  const cradleR = cradleL.clone();
  cradleR.position.x = 0.15;
  cradleR.rotation.z = -0.42;
  const cradleTopL = cradleL.clone();
  cradleTopL.position.set(-0.15, 1.16, 0);
  cradleTopL.rotation.z = -0.42;
  const cradleTopR = cradleR.clone();
  cradleTopR.position.set(0.15, 1.16, 0);
  cradleTopR.rotation.z = 0.42;

  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.21, 0), crystalMat);
  orb.position.y = 1.05;
  const staffHalo = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.028, 6, 18), crystalMat);
  staffHalo.position.y = 1.05;
  weaponGroup.add(shaft, cradleL, cradleR, cradleTopL, cradleTopR, orb, staffHalo);
  rightArm.add(weaponGroup);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.04, 0);
  torsoGroup.add(headGroup);

  const face = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.46, 0.48), skinMat);
  face.position.y = 0.24;
  face.castShadow = true;
  headGroup.add(face);

  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.105, 0.05), eyeMat);
  eyeL.position.set(-0.12, 0.22, 0.24);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.12;
  const glintL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.02), glintMat);
  glintL.position.set(-0.095, 0.255, 0.262);
  const glintR = glintL.clone();
  glintR.position.x = 0.095;
  headGroup.add(eyeL, eyeR, glintL, glintR);

  const hairCap = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.26, 0.56), hairMat);
  hairCap.position.y = 0.5;
  hairCap.castShadow = true;
  const bangsL = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.34, 0.15), hairMat);
  bangsL.position.set(-0.23, 0.3, 0.24);
  const bangsR = bangsL.clone();
  bangsR.position.x = 0.23;
  const frontWave = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.14), hairMat);
  frontWave.position.set(0.05, 0.44, 0.27);
  frontWave.rotation.z = -0.18;
  const crownCirclet = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.54), goldMat);
  crownCirclet.position.y = 0.45;
  const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), crystalMat);
  crownGem.position.set(0, 0.48, 0.28);
  headGroup.add(hairCap, bangsL, bangsR, frontWave, crownCirclet, crownGem);

  const hairGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), crystalMat);
  hairGem.position.set(-0.3, 0.46, 0.08);
  headGroup.add(hairGem);

  // Articulated 2-segment high ponytail
  const hairBand = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.24), goldMat);
  hairBand.position.set(0, 0.62, -0.2);
  headGroup.add(hairBand);

  const ponytailMid = new THREE.Group();
  ponytailMid.position.set(0, 0.6, -0.28);
  const ponyUpper = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.38, 0.26), hairMat);
  ponyUpper.position.set(0, -0.14, -0.12);
  ponyUpper.rotation.x = 0.35;
  ponyUpper.castShadow = true;
  ponytailMid.add(ponyUpper);

  const ponytailTip = new THREE.Group();
  ponytailTip.position.set(0, -0.32, -0.18);
  const ponyLower = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.36, 0.22), hairShadeMat);
  ponyLower.position.set(0, -0.16, -0.08);
  ponyLower.rotation.x = 0.25;
  ponyLower.castShadow = true;
  ponytailTip.add(ponyLower);
  ponytailMid.add(ponytailTip);
  headGroup.add(ponytailMid);

  const aura = createHeroAura(root, 0x38e8ff, 0xc084fc);
  const contactShadow = addContactShadow(root, shadowTex);
  return {
    id: 'mage',
    root,
    bodyPivot,
    torsoGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    accentPart: cloakGroup,
    secondaryParts: [wingL, wingR, cloakTail, ponytailMid, ponytailTip],
    staffCrystal: orb,
    weaponGroup,
    auraGroup: aura.auraGroup,
    auraRing: aura.auraRing,
    auraInnerRing: aura.auraInnerRing,
    auraOrbs: aura.auraOrbs,
    glowMaterials: [crystalMat, eyeMat, ...aura.glowMats],
    contactShadow,
    projectileColor: 0x4df0ff,
    auraColor: 0x4df0ff,
  };
}

export function createBladeKnight(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): HeroRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const torsoGroup = new THREE.Group();
  bodyPivot.add(torsoGroup);

  const skinMat = new THREE.MeshToonMaterial({ color: 0xf4c7a1, gradientMap: toonGrad });
  const hairMat = new THREE.MeshToonMaterial({ color: 0x4b3532, gradientMap: toonGrad });
  const hairDarkMat = new THREE.MeshToonMaterial({ color: 0x382624, gradientMap: toonGrad });
  const redMat = new THREE.MeshToonMaterial({ color: 0xd92e3a, gradientMap: toonGrad });
  const darkRedMat = new THREE.MeshToonMaterial({ color: 0xa61d28, gradientMap: toonGrad });
  const tunicMat = new THREE.MeshToonMaterial({ color: 0x2b3140, gradientMap: toonGrad });
  const leatherMat = new THREE.MeshToonMaterial({ color: 0x6b4735, gradientMap: toonGrad });
  const goldMat = new THREE.MeshToonMaterial({ color: 0xf4bd42, gradientMap: toonGrad });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xedf2fa,
    roughness: 0.22,
    metalness: 0.72,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x8f9bb0,
    roughness: 0.35,
    metalness: 0.65,
  });
  const silverEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x99d6ff,
    emissiveIntensity: 0.55,
    roughness: 0.15,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1b1e29 });

  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.17, 0.42, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.24, 0.19), tunicMat);
    thigh.position.y = -0.12;
    thigh.castShadow = true;
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.22), goldMat);
    knee.position.set(0, -0.2, 0.02);
    const greave = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.15, 0.21), steelMat);
    greave.position.set(0, -0.28, 0.01);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.28), leatherMat);
    boot.position.set(0, -0.35, 0.04);
    boot.castShadow = true;
    leg.add(thigh, knee, greave, boot);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // Full Paladin Breastplate, Golden Crest, Tassets & Layered Scarf
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.48, 0.4), tunicMat);
  torso.position.y = 0.68;
  torso.castShadow = true;
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.43), steelMat);
  chestPlate.position.y = 0.73;
  chestPlate.castShadow = true;
  const chestCrest = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.06), goldMat);
  chestCrest.position.set(0, 0.74, 0.22);
  const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), silverEdgeMat);
  chestGem.position.set(0, 0.74, 0.26);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.11, 0.44), leatherMat);
  belt.position.y = 0.48;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.14, 0.08), goldMat);
  buckle.position.set(0, 0.48, 0.23);
  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.2, 0.5), redMat);
  scarf.position.y = 0.95;
  scarf.castShadow = true;
  const scarfFold = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.52), darkRedMat);
  scarfFold.position.set(0, 0.89, 0.02);
  torsoGroup.add(torso, chestPlate, chestCrest, chestGem, belt, buckle, scarf, scarfFold);

  [-1, 1].forEach((side) => {
    const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.32), darkSteelMat);
    tasset.position.set(side * 0.29, 0.39, 0.01);
    tasset.rotation.z = side * -0.15;
    const tassetRim = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.05, 0.33), goldMat);
    tassetRim.position.set(side * 0.3, 0.29, 0.01);
    tassetRim.rotation.z = side * -0.15;
    torsoGroup.add(tasset, tassetRim);
  });

  // Royal Knight Crimson War-Cloak + Forked Scarf Tail
  const capeGroup = new THREE.Group();
  capeGroup.position.set(0, 0.92, -0.22);

  const cloakUpper = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.38, 0.07), darkRedMat);
  cloakUpper.position.set(0, -0.19, -0.05);
  cloakUpper.rotation.x = 0.16;
  cloakUpper.castShadow = true;
  capeGroup.add(cloakUpper);

  const cloakMid = new THREE.Group();
  cloakMid.position.set(0, -0.36, -0.08);
  const cloakMidMesh = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.36, 0.065), redMat);
  cloakMidMesh.position.set(0, -0.18, -0.02);
  cloakMidMesh.rotation.x = 0.16;
  cloakMidMesh.castShadow = true;
  const cloakGoldHem = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.075), goldMat);
  cloakGoldHem.position.set(0, -0.34, -0.05);
  cloakGoldHem.rotation.x = 0.16;
  cloakMid.add(cloakMidMesh, cloakGoldHem);
  capeGroup.add(cloakMid);

  const scarfSeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.46), redMat);
  scarfSeg1.position.set(0.08, -0.02, -0.2);
  scarfSeg1.rotation.set(-0.14, 0.18, 0);
  scarfSeg1.castShadow = true;
  capeGroup.add(scarfSeg1);

  const scarfSeg2 = new THREE.Group();
  scarfSeg2.position.set(0.12, -0.06, -0.4);
  const tailForkA = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.38), redMat);
  tailForkA.position.set(-0.07, 0.04, -0.17);
  tailForkA.rotation.set(-0.12, -0.15, 0);
  const tailForkB = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.36), darkRedMat);
  tailForkB.position.set(0.09, -0.05, -0.15);
  tailForkB.rotation.set(0.12, 0.18, 0);
  scarfSeg2.add(tailForkA, tailForkB);
  capeGroup.add(scarfSeg2);
  torsoGroup.add(capeGroup);

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.4, 0.85, 0);
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.27), steelMat);
    pauldron.position.y = 0.05;
    pauldron.castShadow = true;
    const pGold = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.29), goldMat);
    pGold.position.y = 0.12;
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.26, 0.17), tunicMat);
    sleeve.position.y = -0.14;
    sleeve.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.2), steelMat);
    cuff.position.y = -0.26;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.15), goldMat);
    hand.position.y = -0.36;
    arm.add(pauldron, pGold, sleeve, cuff, hand);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torsoGroup.add(leftArm, rightArm);

  // Kite Shield mounted on Knight's Left Arm
  const shieldGroup = new THREE.Group();
  shieldGroup.position.set(-0.11, -0.25, 0.08);
  shieldGroup.rotation.y = -0.32;
  const shieldBody = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.46, 0.36), steelMat);
  shieldBody.castShadow = true;
  const shieldBorder = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.28), darkSteelMat);
  const shieldBoss = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.16), goldMat);
  const shieldCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), silverEdgeMat);
  shieldCore.position.x = -0.05;
  shieldGroup.add(shieldBody, shieldBorder, shieldBoss, shieldCore);
  leftArm.add(shieldGroup);

  // Stepped Pixel-Voxel Silver Broadsword with Golden Crescent Guard
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.36, 0.14);
  const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, 0.13), goldMat);
  pommel.position.y = -0.12;
  const guardCenter = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.13), goldMat);
  const guardTipL = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.16, 0.12), goldMat);
  guardTipL.position.set(-0.22, 0.05, 0);
  const guardTipR = guardTipL.clone();
  guardTipR.position.x = 0.22;

  const bladeCore = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.66, 0.08), darkSteelMat);
  bladeCore.position.y = 0.38;
  bladeCore.castShadow = true;
  weaponGroup.add(pommel, guardCenter, guardTipL, guardTipR, bladeCore);

  const bladeSteps: Array<[number, number, number, number, boolean]> = [
    [-0.03, 0.15, 0.22, 0.15, false],
    [0.02, 0.28, 0.23, 0.15, true],
    [-0.02, 0.41, 0.22, 0.15, false],
    [0.02, 0.54, 0.21, 0.15, true],
    [-0.01, 0.67, 0.19, 0.14, false],
    [0.0, 0.8, 0.15, 0.13, true],
    [0.0, 0.91, 0.09, 0.11, true],
  ];
  bladeSteps.forEach(([sx, sy, sw, sh, bright]) => {
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(sw, sh, 0.096),
      bright ? silverEdgeMat : steelMat
    );
    seg.position.set(sx, sy, 0);
    seg.castShadow = true;
    weaponGroup.add(seg);
  });

  weaponGroup.rotation.x = Math.PI / 2.55;
  rightArm.add(weaponGroup);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.04, 0);
  torsoGroup.add(headGroup);

  const face = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.46, 0.48), skinMat);
  face.position.y = 0.24;
  face.castShadow = true;
  headGroup.add(face);

  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.125, 0.05), eyeMat);
  eyeL.position.set(-0.12, 0.22, 0.25);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.12;
  const glintL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.038, 0.02), glintMat);
  glintL.position.set(-0.098, 0.258, 0.272);
  const glintR = glintL.clone();
  glintR.position.x = 0.098;
  headGroup.add(eyeL, eyeR, glintL, glintR);

  const circlet = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.07, 0.52), goldMat);
  circlet.position.y = 0.4;
  const circletGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), silverEdgeMat);
  circletGem.position.set(0, 0.41, 0.27);
  headGroup.add(circlet, circletGem);

  const hairBase = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.3, 0.6), hairMat);
  hairBase.position.y = 0.54;
  hairBase.castShadow = true;
  headGroup.add(hairBase);

  const spikes: Array<[number, number, number, number, number, boolean]> = [
    [-0.24, 0.76, 0.08, 0.28, -0.28, false],
    [0.24, 0.78, -0.02, 0.3, 0.3, false],
    [0.0, 0.84, 0.05, 0.32, 0.0, false],
    [-0.1, 0.88, -0.08, 0.24, -0.14, false],
    [0.14, 0.85, 0.1, 0.24, 0.18, false],
    [-0.16, 0.69, -0.24, 0.27, -0.22, true],
    [0.18, 0.69, -0.24, 0.27, 0.22, true],
    [0.09, 0.47, 0.29, 0.22, 0.2, false],
    [-0.18, 0.45, 0.25, 0.19, -0.22, false],
    [-0.33, 0.4, 0.02, 0.2, -0.12, true],
    [0.33, 0.4, 0.02, 0.2, 0.12, true],
  ];
  spikes.forEach(([x, y, z, s, rz, dark]) => {
    const sp = new THREE.Mesh(
      new THREE.BoxGeometry(s, s * 1.32, s),
      dark ? hairDarkMat : hairMat
    );
    sp.position.set(x, y, z);
    sp.rotation.z = rz;
    sp.castShadow = true;
    headGroup.add(sp);
  });

  const aura = createHeroAura(root, 0xffd166, 0xff9f1c);
  const contactShadow = addContactShadow(root, shadowTex);
  return {
    id: 'knight',
    root,
    bodyPivot,
    torsoGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    accentPart: capeGroup,
    secondaryParts: [cloakMid, scarfSeg2],
    staffCrystal: shieldCore,
    weaponGroup,
    auraGroup: aura.auraGroup,
    auraRing: aura.auraRing,
    auraInnerRing: aura.auraInnerRing,
    auraOrbs: aura.auraOrbs,
    glowMaterials: [silverEdgeMat, ...aura.glowMats],
    contactShadow,
    projectileColor: 0xffd166,
    auraColor: 0xffd166,
  };
}

export function createExplorerRobotRig(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): HeroRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const torsoGroup = new THREE.Group();
  bodyPivot.add(torsoGroup);

  const sandMat = new THREE.MeshToonMaterial({ color: 0xe3c898, gradientMap: toonGrad });
  const orangeMat = new THREE.MeshToonMaterial({ color: 0xd96128, gradientMap: toonGrad });
  const tealMat = new THREE.MeshToonMaterial({ color: 0x208f96, gradientMap: toonGrad });
  const slateMat = new THREE.MeshToonMaterial({ color: 0x455166, gradientMap: toonGrad });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x232a38,
    roughness: 0.4,
    metalness: 0.65,
  });
  const cyanLensMat = new THREE.MeshStandardMaterial({
    color: 0x62f6ff,
    emissive: 0x1fd8ff,
    emissiveIntensity: 2.35,
    roughness: 0.1,
    metalness: 0.2,
  });
  const pinkBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xff4d9a,
    emissive: 0xff2178,
    emissiveIntensity: 2.25,
    roughness: 0.2,
    metalness: 0.1,
  });

  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.2, 0.42, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.26, 0.17), slateMat);
    thigh.position.y = -0.13;
    thigh.castShadow = true;
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.2), darkMetalMat);
    knee.position.y = -0.18;
    const shinCoil = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.18), cyanLensMat);
    shinCoil.position.y = -0.25;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.17, 0.3), orangeMat);
    boot.position.set(0, -0.34, 0.05);
    boot.castShadow = true;
    leg.add(thigh, knee, shinCoil, boot);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.44), darkMetalMat);
  pelvis.position.set(0, 0.46, 0);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.48, 0.54), orangeMat);
  torso.position.set(0, 0.74, 0);
  torso.castShadow = true;
  const chestTeal = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.2, 0.5), tealMat);
  chestTeal.position.set(0, 0.89, 0);
  const chestCore = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.09, 12), cyanLensMat);
  chestCore.rotation.x = Math.PI / 2;
  chestCore.position.set(0, 0.76, 0.27);
  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 6, 14), darkMetalMat);
  coreRing.position.set(0, 0.76, 0.28);
  torsoGroup.add(pelvis, torso, chestTeal, chestCore, coreRing);

  for (let i = 0; i < 2; i++) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.06), darkMetalMat);
    vent.position.set(0, 0.56 + i * 0.08, 0.27);
    torsoGroup.add(vent);
  }

  // Heavy Jetpack + Twin Plasma Thrusters
  const packBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.3), slateMat);
  packBase.position.set(0, 0.78, -0.35);
  packBase.castShadow = true;
  const packTank = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.4, 10), tealMat);
  packTank.position.set(0, 0.82, -0.45);
  const packCore = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.3, 0.09), cyanLensMat);
  packCore.position.set(0, 0.82, -0.57);
  torsoGroup.add(packBase, packTank, packCore);

  [-1, 1].forEach((side) => {
    const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.22, 8), darkMetalMat);
    thruster.position.set(side * 0.24, 0.64, -0.42);
    thruster.rotation.x = 0.24;
    const nozzle = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), cyanLensMat);
    nozzle.position.set(side * 0.24, 0.51, -0.45);
    torsoGroup.add(thruster, nozzle);
  });

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.45, 0.86, 0);
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.27), tealMat);
    pauldron.position.y = 0.05;
    const pauldronStripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.28), orangeMat);
    pauldronStripe.position.y = 0.12;
    const elbow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.18), darkMetalMat);
    elbow.position.y = -0.09;
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.17), slateMat);
    forearm.position.y = -0.2;
    const coil = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.075, 0.19), cyanLensMat);
    coil.position.y = -0.27;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.19), orangeMat);
    hand.position.set(0, -0.36, 0.02);
    pauldron.castShadow = true;
    forearm.castShadow = true;
    arm.add(pauldron, pauldronStripe, elbow, forearm, coil, hand);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torsoGroup.add(leftArm, rightArm);

  const weaponGroup = new THREE.Group();
  const teslaEmit = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), cyanLensMat);
  teslaEmit.position.set(0, -0.44, 0.15);
  weaponGroup.add(teslaEmit);
  rightArm.add(weaponGroup);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.02, 0);
  torsoGroup.add(headGroup);

  const headMain = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.46, 0.56), sandMat);
  headMain.position.y = 0.24;
  headMain.castShadow = true;
  const headDome = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.46), sandMat);
  headDome.position.y = 0.51;
  const earPodL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.24), tealMat);
  earPodL.position.set(-0.37, 0.24, 0);
  const earPodR = earPodL.clone();
  earPodR.position.x = 0.37;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, 0.22), orangeMat);
  visor.position.set(0, 0.41, 0.26);
  const eyeRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.23, 0.17, 12),
    darkMetalMat
  );
  eyeRing.rotation.x = Math.PI / 2;
  eyeRing.position.set(0, 0.22, 0.31);
  const eyeLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 0.06, 12),
    cyanLensMat
  );
  eyeLens.rotation.x = Math.PI / 2;
  eyeLens.position.set(0, 0.22, 0.38);
  const eyeGlint = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.055, 0.03),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  eyeGlint.position.set(0.055, 0.275, 0.405);

  const antennaPivot = new THREE.Group();
  antennaPivot.position.set(-0.22, 0.52, -0.1);
  const antennaMast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.045, 0.34, 6),
    slateMat
  );
  antennaMast.position.y = 0.15;
  const antennaTip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), pinkBeaconMat);
  antennaTip.position.y = 0.34;
  antennaPivot.add(antennaMast, antennaTip);

  headGroup.add(headMain, headDome, earPodL, earPodR, visor, eyeRing, eyeLens, eyeGlint, antennaPivot);

  const aura = createHeroAura(root, 0x52f2ff, 0xfff07a);
  const contactShadow = addContactShadow(root, shadowTex);
  return {
    id: 'robot',
    root,
    bodyPivot,
    torsoGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    accentPart: antennaPivot,
    secondaryParts: [antennaTip],
    staffCrystal: teslaEmit,
    weaponGroup,
    auraGroup: aura.auraGroup,
    auraRing: aura.auraRing,
    auraInnerRing: aura.auraInnerRing,
    auraOrbs: aura.auraOrbs,
    glowMaterials: [cyanLensMat, pinkBeaconMat, ...aura.glowMats],
    contactShadow,
    projectileColor: 0x52f2ff,
    auraColor: 0x52f2ff,
  };
}

export function createHeroById(
  id: HeroId,
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): HeroRig {
  switch (id) {
    case 'archer':
      return createFlameArcher(toonGrad, shadowTex);
    case 'mage':
      return createCrystalMage(toonGrad, shadowTex);
    case 'knight':
      return createBladeKnight(toonGrad, shadowTex);
    case 'robot':
      return createExplorerRobotRig(toonGrad, shadowTex);
  }
}

export interface FirstPersonViewRig {
  root: THREE.Group;
  leftHand: THREE.Group;
  rightHand: THREE.Group;
  weapon: THREE.Group;
  crystal: THREE.Object3D | null;
  drawPart?: THREE.Object3D;
  offhandOrb?: THREE.Object3D;
}

export function createFirstPersonViewmodels(
  toonGrad: THREE.DataTexture
): Record<HeroId, FirstPersonViewRig> {
  const skinMat = new THREE.MeshToonMaterial({ color: 0xf4c7a1, gradientMap: toonGrad });
  const darkArmor = new THREE.MeshToonMaterial({ color: 0x23283b, gradientMap: toonGrad });
  const goldMat = new THREE.MeshToonMaterial({ color: 0xf5b942, gradientMap: toonGrad });
  const redMat = new THREE.MeshToonMaterial({ color: 0xd92638, gradientMap: toonGrad });
  const leatherMat = new THREE.MeshToonMaterial({ color: 0x6b452d, gradientMap: toonGrad });
  const fireMat = new THREE.MeshStandardMaterial({
    color: 0xff8a2b,
    emissive: 0xff4500,
    emissiveIntensity: 2.35,
    roughness: 0.15,
  });

  // 1. Archer First-Person Arms, Gauntlets & Ornate Recurve Bow + Nocked Arrow
  const buildArcher = (): FirstPersonViewRig => {
    const root = new THREE.Group();
    const leftHand = new THREE.Group();
    leftHand.position.set(-0.27, -0.22, -0.46);
    const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.115, 0.36), darkArmor);
    lSleeve.position.set(0, -0.02, 0.1);
    const lBracer = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.132, 0.11), leatherMat);
    lBracer.position.set(0, -0.01, -0.03);
    const lTrim = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.138, 0.035), goldMat);
    lTrim.position.set(0, -0.01, -0.08);
    const lFist = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.11), skinMat);
    lFist.position.set(0, 0, -0.12);
    const lThumb = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.05, 0.07), skinMat);
    lThumb.position.set(0.045, 0.035, -0.11);
    leftHand.add(lSleeve, lBracer, lTrim, lFist, lThumb);

    const weapon = new THREE.Group();
    weapon.position.set(0.02, 0.02, -0.15);
    const bowRiser = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.25, 0.055), goldMat);
    const limbTop = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.24, 0.048), darkArmor);
    limbTop.position.set(0, 0.21, 0.045);
    limbTop.rotation.x = 0.38;
    const limbBot = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.24, 0.048), darkArmor);
    limbBot.position.set(0, -0.21, 0.045);
    limbBot.rotation.x = -0.38;
    const tipTop = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.055), fireMat);
    tipTop.position.set(0, 0.35, 0.12);
    const tipBot = tipTop.clone();
    tipBot.position.y = -0.35;
    const stringTop = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.34, 0.01), goldMat);
    stringTop.position.set(0, 0.18, 0.14);
    stringTop.rotation.x = -0.12;
    const stringBot = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.34, 0.01), goldMat);
    stringBot.position.set(0, -0.18, 0.14);
    stringBot.rotation.x = 0.12;
    weapon.add(bowRiser, limbTop, limbBot, tipTop, tipBot, stringTop, stringBot);
    leftHand.add(weapon);

    const rightHand = new THREE.Group();
    rightHand.position.set(0.24, -0.22, -0.42);
    const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.115, 0.36), redMat);
    rSleeve.position.set(0, -0.02, 0.1);
    const rCuff = lTrim.clone();
    const rBracer = lBracer.clone();
    const rFist = lFist.clone();

    const drawPart = new THREE.Group();
    const arrowShaft = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.42), goldMat);
    arrowShaft.position.set(-0.08, 0.04, -0.18);
    arrowShaft.rotation.y = 0.22;
    const arrowFletch = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.08), redMat);
    arrowFletch.position.set(-0.04, 0.04, 0.01);
    arrowFletch.rotation.y = 0.22;
    const arrowTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), fireMat);
    arrowTip.position.set(-0.13, 0.04, -0.38);
    drawPart.add(arrowShaft, arrowFletch, arrowTip);
    rightHand.add(rSleeve, rBracer, rCuff, rFist, drawPart);

    root.add(leftHand, rightHand);
    return { root, leftHand, rightHand, weapon, crystal: arrowTip, drawPart };
  };

  // 2. Mage First-Person Arms, Rune Ring & Crystal Prism Staff
  const buildMage = (): FirstPersonViewRig => {
    const root = new THREE.Group();
    const robeMat = new THREE.MeshToonMaterial({ color: 0x3b2d6e, gradientMap: toonGrad });
    const violetMat = new THREE.MeshToonMaterial({ color: 0x763ae0, gradientMap: toonGrad });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x52f2ff,
      emissive: 0x10d8ff,
      emissiveIntensity: 2.35,
      roughness: 0.12,
    });
    const leftHand = new THREE.Group();
    leftHand.position.set(-0.28, -0.24, -0.46);
    const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.34), robeMat);
    lArm.position.set(0, -0.02, 0.09);
    const lTrim = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.145, 0.06), goldMat);
    lTrim.position.set(0, -0.01, -0.04);
    const lBand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.05), violetMat);
    lBand.position.set(0, -0.01, 0.02);
    const lFist = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, 0.11), skinMat);
    lFist.position.set(0, 0, -0.11);

    const offhandOrb = new THREE.Group();
    offhandOrb.position.set(0.03, 0.12, -0.14);
    const spellOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), crystalMat);
    const spellRing = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 18), crystalMat);
    spellRing.rotation.x = Math.PI / 2.6;
    offhandOrb.add(spellOrb, spellRing);
    leftHand.add(lArm, lTrim, lBand, lFist, offhandOrb);

    const rightHand = new THREE.Group();
    rightHand.position.set(0.28, -0.24, -0.46);
    const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.34), robeMat);
    rArm.position.set(0, -0.02, 0.09);
    const rTrim = lTrim.clone();
    const rFist = lFist.clone();
    const weapon = new THREE.Group();
    weapon.position.set(-0.02, 0.04, -0.13);
    weapon.rotation.x = -0.32;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.58, 6), goldMat);
    shaft.position.y = 0.08;
    const cradleL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.1, 0.032), goldMat);
    cradleL.position.set(-0.05, 0.38, 0);
    cradleL.rotation.z = 0.45;
    const cradleR = cradleL.clone();
    cradleR.position.x = 0.05;
    cradleR.rotation.z = -0.45;
    const staffGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), crystalMat);
    staffGem.position.y = 0.43;
    weapon.add(shaft, cradleL, cradleR, staffGem);
    rightHand.add(rArm, rTrim, rFist, weapon);

    root.add(leftHand, rightHand);
    return { root, leftHand, rightHand, weapon, crystal: staffGem, offhandOrb };
  };

  // 3. Knight First-Person Kite Shield Arm & Golden Greatsword Arm
  const buildKnight = (): FirstPersonViewRig => {
    const root = new THREE.Group();
    const plateMat = new THREE.MeshToonMaterial({ color: 0x3b445e, gradientMap: toonGrad });
    const redCloakMat = new THREE.MeshToonMaterial({ color: 0xd92e3a, gradientMap: toonGrad });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0xffe066,
      emissiveIntensity: 0.45,
      metalness: 0.72,
      roughness: 0.25,
    });

    const leftHand = new THREE.Group();
    leftHand.position.set(-0.31, -0.25, -0.45);
    const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.135, 0.34), plateMat);
    lArm.position.set(0, -0.02, 0.09);
    const lCuff = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.145, 0.06), goldMat);
    lCuff.position.set(0, -0.01, -0.04);

    const offhandOrb = new THREE.Group();
    offhandOrb.position.set(0.05, 0.05, -0.15);
    offhandOrb.rotation.y = 0.35;
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.37, 0.055), plateMat);
    const shieldRim = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.39, 0.04), goldMat);
    const shieldCrest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.065), redCloakMat);
    const shieldBoss = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), goldMat);
    shieldBoss.position.z = -0.04;
    offhandOrb.add(shieldRim, shield, shieldCrest, shieldBoss);
    leftHand.add(lArm, lCuff, offhandOrb);

    const rightHand = new THREE.Group();
    rightHand.position.set(0.29, -0.24, -0.45);
    const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.135, 0.34), plateMat);
    rArm.position.set(0, -0.02, 0.09);
    const rCuff = lCuff.clone();
    const rFist = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.115, 0.115), goldMat);
    rFist.position.set(0, 0, -0.11);
    const weapon = new THREE.Group();
    weapon.position.set(-0.02, 0.04, -0.13);
    weapon.rotation.set(-0.42, 0, 0.18);
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.042, 0.052), goldMat);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.52, 0.032), steelMat);
    blade.position.y = 0.27;
    const tipStepA = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.1, 0.036), steelMat);
    tipStepA.position.set(-0.012, 0.19, 0);
    const tipStepB = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.1, 0.036), steelMat);
    tipStepB.position.set(0.012, 0.33, 0);
    const tipStepC = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.095, 0.028), steelMat);
    tipStepC.position.y = 0.55;
    weapon.add(hilt, blade, tipStepA, tipStepB, tipStepC);
    rightHand.add(rArm, rCuff, rFist, weapon);

    root.add(leftHand, rightHand);
    return { root, leftHand, rightHand, weapon, crystal: tipStepC, offhandOrb };
  };

  // 4. Robot First-Person Dual Plasma Emitters & Hydraulic Arms
  const buildRobot = (): FirstPersonViewRig => {
    const root = new THREE.Group();
    const orangeMat = new THREE.MeshToonMaterial({ color: 0xd96128, gradientMap: toonGrad });
    const tealMat = new THREE.MeshToonMaterial({ color: 0x208f96, gradientMap: toonGrad });
    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x232a38,
      metalness: 0.65,
      roughness: 0.35,
    });
    const cyanGlow = new THREE.MeshStandardMaterial({
      color: 0x62f6ff,
      emissive: 0x1fd8ff,
      emissiveIntensity: 2.45,
      roughness: 0.1,
    });

    const makeRoboHand = (side: -1 | 1) => {
      const h = new THREE.Group();
      h.position.set(side * 0.29, -0.24, -0.45);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.135, 0.34), tealMat);
      arm.position.set(0, -0.02, 0.09);
      const piston = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.24), darkMetal);
      piston.position.set(side * -0.06, 0.05, 0.04);
      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.155, 0.09), orangeMat);
      cuff.position.set(0, 0, -0.06);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 6, 14), cyanGlow);
      ring.position.set(0, 0.02, -0.14);
      const emitter = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), cyanGlow);
      emitter.position.set(0, 0.02, -0.19);
      h.add(arm, piston, cuff, ring, emitter);
      return { h, emitter };
    };

    const l = makeRoboHand(-1);
    const r = makeRoboHand(1);
    const weapon = new THREE.Group();
    r.h.add(weapon);
    root.add(l.h, r.h);
    return { root, leftHand: l.h, rightHand: r.h, weapon, crystal: r.emitter, offhandOrb: l.emitter };
  };

  return {
    archer: buildArcher(),
    mage: buildMage(),
    knight: buildKnight(),
    robot: buildRobot(),
  };
}

const WEAPON_SPECS: Record<HeroId, Record<WeaponTier, WeaponSpec>> = {
  archer: {
    0: { tier: 0, nameAr: 'قوس اللهب المبتدئ', damageBonus: 0, speedMult: 1.0, cooldownMult: 1.0, glowHex: 0xff6b1a },
    1: { tier: 1, nameAr: 'قوس الجمر المصقول', damageBonus: 1, speedMult: 1.12, cooldownMult: 0.9, glowHex: 0xff8a2b },
    2: { tier: 2, nameAr: 'قوس الشمس المشتعل', damageBonus: 2, speedMult: 1.24, cooldownMult: 0.8, glowHex: 0xffb703 },
    3: { tier: 3, nameAr: 'قوس العنقاء الأسطوري', damageBonus: 3, speedMult: 1.38, cooldownMult: 0.72, glowHex: 0xffe066 },
  },
  mage: {
    0: { tier: 0, nameAr: 'صولجان البلور الأولي', damageBonus: 0, speedMult: 1.0, cooldownMult: 1.0, glowHex: 0x4df0ff },
    1: { tier: 1, nameAr: 'صولجان الصقيع النقي', damageBonus: 1, speedMult: 1.12, cooldownMult: 0.9, glowHex: 0x38bdf8 },
    2: { tier: 2, nameAr: 'صولجان السديم المتوهج', damageBonus: 2, speedMult: 1.24, cooldownMult: 0.8, glowHex: 0xa855f7 },
    3: { tier: 3, nameAr: 'صولجان النجوم الأبدي', damageBonus: 3, speedMult: 1.38, cooldownMult: 0.72, glowHex: 0xf0abfc },
  },
  knight: {
    0: { tier: 0, nameAr: 'نصل الفولاذ الكلاسيكي', damageBonus: 0, speedMult: 1.0, cooldownMult: 1.0, glowHex: 0x99d6ff },
    1: { tier: 1, nameAr: 'سيف الفرسان المصفّح', damageBonus: 1, speedMult: 1.12, cooldownMult: 0.9, glowHex: 0x60a5fa },
    2: { tier: 2, nameAr: 'سيف الفجر الذهبي', damageBonus: 2, speedMult: 1.24, cooldownMult: 0.8, glowHex: 0xffd166 },
    3: { tier: 3, nameAr: 'نصل الملك القاطع', damageBonus: 3, speedMult: 1.38, cooldownMult: 0.72, glowHex: 0xfff3b0 },
  },
  robot: {
    0: { tier: 0, nameAr: 'ملف الصعق الأساسي', damageBonus: 0, speedMult: 1.0, cooldownMult: 1.0, glowHex: 0x52f2ff },
    1: { tier: 1, nameAr: 'مولد البلازما المطور', damageBonus: 1, speedMult: 1.12, cooldownMult: 0.9, glowHex: 0x22d3ee },
    2: { tier: 2, nameAr: 'مدفع الأيونات الفائق', damageBonus: 2, speedMult: 1.24, cooldownMult: 0.8, glowHex: 0x34d399 },
    3: { tier: 3, nameAr: 'نواة الصاعقة المطلقة', damageBonus: 3, speedMult: 1.38, cooldownMult: 0.72, glowHex: 0xfde047 },
  },
};

export function getHeroWeaponSpec(heroId: HeroId, tier: WeaponTier): WeaponSpec {
  return WEAPON_SPECS[heroId][tier];
}

export function applyHeroWeaponVisual(
  rig: HeroRig,
  fpsRig: FirstPersonViewRig,
  heroId: HeroId,
  tier: WeaponTier
) {
  const spec = getHeroWeaponSpec(heroId, tier);
  rig.weaponGroup.scale.setScalar(1 + tier * 0.11);
  fpsRig.weapon.scale.setScalar(1 + tier * 0.08);
  rig.projectileColor = spec.glowHex;

  if (rig.glowMaterials[0]) {
    rig.glowMaterials[0].emissive.setHex(spec.glowHex);
    rig.glowMaterials[0].emissiveIntensity = 1.6 + tier * 0.65;
  }
  if (fpsRig.crystal && (fpsRig.crystal as THREE.Mesh).material) {
    const mat = (fpsRig.crystal as THREE.Mesh).material as THREE.MeshStandardMaterial;
    if (mat.emissive) {
      mat.emissive.setHex(spec.glowHex);
      mat.emissiveIntensity = 1.5 + tier * 0.65;
    }
  }
}
