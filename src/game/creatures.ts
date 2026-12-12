import * as THREE from 'three';
import { CreatureKind } from './types';

export interface AnimalEntity {
  id: number;
  kind: 'bunny' | 'deer' | 'fox';
  root: THREE.Group;
  body: THREE.Group;
  headGroup: THREE.Object3D | null;
  parts: THREE.Object3D[];
  homeX: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  wanderTargetX: number;
  wanderTargetZ: number;
  waitTimer: number;
  scaredTimer: number;
  curiousTimer: number;
  petCooldown: number;
  phase: number;
  speed: number;
  roamRadius: number;
}

export interface MonsterEntity {
  id: number;
  kind:
    | 'slime'
    | 'golem'
    | 'beetle'
    | 'wraith'
    | 'ember'
    | 'spirit'
    | 'void_knight'
    | 'lightning_beast';
  root: THREE.Group;
  body: THREE.Group;
  headGroup: THREE.Object3D | null;
  parts: THREE.Object3D[];
  meshes: THREE.Mesh[];
  glowCore: THREE.Object3D | null;
  homeX: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  turnVel: number;
  hp: number;
  maxHp: number;
  radius: number;
  speed: number;
  aggroRange: number;
  patrolRadius: number;
  wanderX: number;
  wanderZ: number;
  patrolWaitTimer: number;
  roarTimer: number;
  attackCooldown: number;
  windupTimer: number;
  lungeTimer: number;
  lungeDirX: number;
  lungeDirZ: number;
  wasChasing: boolean;
  hitFlashTimer: number;
  stunTimer: number;
  slowTimer: number;
  alive: boolean;
  respawnTimer: number;
  phase: number;
  strafeDir: -1 | 1;
  alertTimer: number;
  specialCooldown: number;
  guardTimer: number;
}

function addContactShadow(
  parent: THREE.Group,
  shadowTex: THREE.CanvasTexture,
  size: number
) {
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  parent.add(shadow);
  return shadow;
}

export function createPixelBunny(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture,
  variant: number
): { root: THREE.Group; body: THREE.Group; headGroup: THREE.Group; parts: THREE.Object3D[] } {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const furColors = [0xf7f1e8, 0xebd2b5, 0xdec8bd];
  const furMat = new THREE.MeshToonMaterial({
    color: furColors[variant % furColors.length],
    gradientMap: toonGrad,
  });
  const pinkMat = new THREE.MeshToonMaterial({ color: 0xff8fab, gradientMap: toonGrad });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1b2230 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.52), furMat);
  torso.position.set(0, 0.22, 0);
  torso.castShadow = true;
  body.add(torso);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.44, 0.2);
  body.add(headGroup);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.36), furMat);
  head.castShadow = true;
  headGroup.add(head);

  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.1), furMat);
  earL.position.set(-0.1, 0.26, -0.06);
  earL.rotation.x = -0.15;
  earL.castShadow = true;
  const earInnerL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.04), pinkMat);
  earInnerL.position.set(0, 0, 0.04);
  earL.add(earInnerL);
  headGroup.add(earL);

  const earR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.1), furMat);
  earR.position.set(0.1, 0.26, -0.06);
  earR.rotation.x = -0.15;
  earR.castShadow = true;
  const earInnerR = earInnerL.clone();
  earR.add(earInnerR);
  headGroup.add(earR);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.06), pinkMat);
  nose.position.set(0, 0.0, 0.19);
  headGroup.add(nose);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.05), eyeMat);
  eyeL.position.set(-0.1, 0.05, 0.17);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.1;
  headGroup.add(eyeL, eyeR);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 0.17), furMat);
  tail.position.set(0, 0.24, -0.3);
  body.add(tail);

  addContactShadow(root, shadowTex, 0.65);
  return { root, body, headGroup, parts: [earL, earR, tail] };
}

export function createPixelDeer(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): { root: THREE.Group; body: THREE.Group; headGroup: THREE.Group; parts: THREE.Object3D[] } {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const coatMat = new THREE.MeshToonMaterial({ color: 0xc97b42, gradientMap: toonGrad });
  const creamMat = new THREE.MeshToonMaterial({ color: 0xf4e3c8, gradientMap: toonGrad });
  const antlerMat = new THREE.MeshToonMaterial({ color: 0x6b4c35, gradientMap: toonGrad });
  const runeTipMat = new THREE.MeshStandardMaterial({
    color: 0xa7f3d0,
    emissive: 0x34d399,
    emissiveIntensity: 1.4,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1b2230 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.46, 0.96), coatMat);
  torso.position.set(0, 0.72, 0);
  torso.castShadow = true;
  body.add(torso);

  const spot1 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.14), creamMat);
  spot1.position.set(0, 0.84, -0.15);
  const spot2 = spot1.clone();
  spot2.position.set(0, 0.82, 0.15);
  body.add(spot1, spot2);

  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.76), creamMat);
  belly.position.set(0, 0.5, 0);
  body.add(belly);

  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 0.3), coatMat);
  neck.position.set(0, 1.06, 0.36);
  neck.rotation.x = 0.2;
  neck.castShadow = true;
  body.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.32, 0.48);
  body.add(headGroup);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.46), coatMat);
  head.position.set(0, 0, 0.12);
  head.castShadow = true;
  headGroup.add(head);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.18), creamMat);
  snout.position.set(0, -0.04, 0.36);
  headGroup.add(snout);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.06), eyeMat);
  eyeL.position.set(-0.16, 0.05, 0.22);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.16;
  headGroup.add(eyeL, eyeR);

  for (const side of [-1, 1]) {
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.38, 0.07), antlerMat);
    stem.position.set(side * 0.12, 0.28, 0.02);
    stem.rotation.z = -side * 0.22;
    headGroup.add(stem);

    const branch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.06), antlerMat);
    branch.position.set(side * 0.2, 0.36, 0.06);
    const bud = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), runeTipMat);
    bud.position.set(side * 0.18, 0.48, 0.02);
    headGroup.add(branch, bud);
  }

  const legs: THREE.Mesh[] = [];
  const legOffsets: Array<[number, number]> = [
    [-0.18, 0.32],
    [0.18, 0.32],
    [-0.18, -0.32],
    [0.18, -0.32],
  ];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.52, 0.13), coatMat);
    leg.position.set(lx, 0.26, lz);
    leg.castShadow = true;
    body.add(leg);
    legs.push(leg);
  });

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.14), creamMat);
  tail.position.set(0, 0.88, -0.5);
  body.add(tail);

  addContactShadow(root, shadowTex, 1.15);
  return { root, body, headGroup, parts: [...legs, headGroup, tail] };
}

export function createPixelFox(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): { root: THREE.Group; body: THREE.Group; headGroup: THREE.Group; parts: THREE.Object3D[] } {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const furMat = new THREE.MeshToonMaterial({ color: 0xe86b2c, gradientMap: toonGrad });
  const creamMat = new THREE.MeshToonMaterial({ color: 0xf7efe4, gradientMap: toonGrad });
  const darkMat = new THREE.MeshToonMaterial({ color: 0x2c242b, gradientMap: toonGrad });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x161822 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.68), furMat);
  torso.position.set(0, 0.42, 0);
  torso.castShadow = true;
  body.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.22), creamMat);
  chest.position.set(0, 0.42, 0.28);
  body.add(chest);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.62, 0.36);
  body.add(headGroup);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.34, 0.36), furMat);
  head.castShadow = true;
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.2), creamMat);
  muzzle.position.set(0, -0.06, 0.24);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.06), darkMat);
  nose.position.set(0, -0.02, 0.34);
  headGroup.add(head, muzzle, nose);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.05), eyeMat);
  eyeL.position.set(-0.12, 0.04, 0.19);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.12;
  headGroup.add(eyeL, eyeR);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.2, 0.09), furMat);
    ear.position.set(side * 0.14, 0.24, 0.0);
    ear.rotation.z = -side * 0.15;
    const earTip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.09), darkMat);
    earTip.position.y = 0.11;
    ear.add(earTip);
    headGroup.add(ear);
  }

  const legs: THREE.Mesh[] = [];
  const legOffsets: Array<[number, number]> = [
    [-0.14, 0.22],
    [0.14, 0.22],
    [-0.14, -0.22],
    [0.14, -0.22],
  ];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.1), darkMat);
    leg.position.set(lx, 0.14, lz);
    leg.castShadow = true;
    body.add(leg);
    legs.push(leg);
  });

  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.44, -0.34);
  const tailBase = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.46), furMat);
  tailBase.position.set(0, 0.06, -0.22);
  tailBase.rotation.x = 0.28;
  tailBase.castShadow = true;
  const tailTip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.18), creamMat);
  tailTip.position.set(0, 0.14, -0.46);
  tailGroup.add(tailBase, tailTip);
  body.add(tailGroup);

  addContactShadow(root, shadowTex, 0.92);
  return { root, body, headGroup, parts: [...legs, tailGroup] };
}

export interface MonsterBuildOutput {
  root: THREE.Group;
  body: THREE.Group;
  headGroup: THREE.Object3D | null;
  parts: THREE.Object3D[];
  meshes: THREE.Mesh[];
  glowCore: THREE.Object3D;
}

export function createLagoonSlime(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): MonsterBuildOutput {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const slimeMat = new THREE.MeshToonMaterial({
    color: 0x2ec973,
    gradientMap: toonGrad,
    transparent: true,
    opacity: 0.86,
  });
  const crestMat = new THREE.MeshToonMaterial({ color: 0x6ef09c, gradientMap: toonGrad });
  const leafMat = new THREE.MeshToonMaterial({ color: 0xb7f863, gradientMap: toonGrad });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x4df4ff,
    emissive: 0x06b6d4,
    emissiveIntensity: 2.3,
    roughness: 0.1,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xffe459,
    emissive: 0xff9f1c,
    emissiveIntensity: 2.0,
  });

  const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.2, 1.04), slimeMat);
  skirt.position.y = 0.1;
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  body.add(skirt);

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.52, 0.92), slimeMat);
  base.position.y = 0.36;
  base.castShadow = true;
  base.receiveShadow = true;
  body.add(base);

  const glowCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), coreMat);
  glowCore.position.y = 0.38;
  body.add(glowCore);

  // Floating inner gel bubbles
  for (const [bx, by, bz] of [
    [-0.24, 0.48, -0.18],
    [0.25, 0.3, -0.22],
    [0.16, 0.56, 0.16],
  ]) {
    const bub = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), coreMat);
    bub.position.set(bx, by, bz);
    body.add(bub);
  }

  const topDome = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.3, 0.68), crestMat);
  topDome.position.y = 0.72;
  topDome.castShadow = true;
  body.add(topDome);

  // Side slime fins
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.42), crestMat);
    fin.position.set(side * 0.48, 0.32, -0.04);
    fin.rotation.z = side * 0.32;
    body.add(fin);
  }

  const leafCrown = new THREE.Group();
  leafCrown.position.y = 0.94;
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.08), leafMat);
  const leafA = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.16), leafMat);
  leafA.position.set(0.14, 0.09, 0);
  leafA.rotation.z = 0.38;
  const leafB = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.14), leafMat);
  leafB.position.set(-0.12, 0.08, 0.05);
  leafB.rotation.z = -0.42;
  const bud = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), eyeMat);
  bud.position.y = 0.14;
  leafCrown.add(stem, leafA, leafB, bud);
  body.add(leafCrown);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.44, 0.42);
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.09), crestMat);
  brow.position.set(0, 0.08, 0.02);
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.08), eyeMat);
  eyeL.position.set(-0.18, -0.01, 0.04);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.18;
  headGroup.add(brow, eyeL, eyeR);
  body.add(headGroup);

  addContactShadow(root, shadowTex, 1.2);
  return {
    root,
    body,
    headGroup,
    parts: [topDome, leafCrown],
    meshes: [base, topDome, skirt],
    glowCore,
  };
}

export function createStoneGolem(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): MonsterBuildOutput {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const stoneMat = new THREE.MeshToonMaterial({ color: 0x6b7685, gradientMap: toonGrad });
  const darkStoneMat = new THREE.MeshToonMaterial({ color: 0x434c59, gradientMap: toonGrad });
  const mossMat = new THREE.MeshToonMaterial({ color: 0x5ea342, gradientMap: toonGrad });
  const coreEyeMat = new THREE.MeshStandardMaterial({
    color: 0x52f2ff,
    emissive: 0x06b6d4,
    emissiveIntensity: 2.3,
  });

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.28, 0.64), darkStoneMat);
  pelvis.position.y = 0.6;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.98, 0.84), stoneMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  torso.receiveShadow = true;
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.62, 0.16), darkStoneMat);
  chestPlate.position.set(0, 1.16, 0.42);
  body.add(pelvis, torso, chestPlate);

  const glowCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.25, 0), coreEyeMat);
  glowCore.position.set(0, 1.16, 0.53);
  body.add(glowCore);

  const mossCap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.16, 0.8), mossMat);
  mossCap.position.y = 1.65;
  mossCap.castShadow = true;
  body.add(mossCap);

  // Back monolith shards
  for (const sx of [-0.32, 0, 0.32]) {
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, sx === 0 ? 0.54 : 0.4, 4),
      sx === 0 ? coreEyeMat : darkStoneMat
    );
    spike.position.set(sx, 1.48, -0.45);
    spike.rotation.x = -0.35;
    body.add(spike);
  }

  // Articulated Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.82, 0.08);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.48, 0.62), darkStoneMat);
  head.castShadow = true;
  const browRidge = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.66), stoneMat);
  browRidge.position.y = 0.16;
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.56), stoneMat);
  jaw.position.set(0, -0.22, 0.06);
  const eyeCore = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.08), coreEyeMat);
  eyeCore.position.set(0, 0.02, 0.32);
  const crestHorn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 4), coreEyeMat);
  crestHorn.position.set(0, 0.36, -0.04);
  headGroup.add(head, browRidge, jaw, eyeCore, crestHorn);
  body.add(headGroup);

  const armL = new THREE.Group();
  armL.position.set(-0.84, 1.36, 0);
  const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.5), darkStoneMat);
  const mossShoulderL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.48), mossMat);
  mossShoulderL.position.y = 0.25;
  const shardL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.44, 4), coreEyeMat);
  shardL.position.set(-0.14, 0.44, 0);
  const forearmL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.34), darkStoneMat);
  forearmL.position.y = -0.32;
  const fistL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.44), stoneMat);
  fistL.position.y = -0.66;
  const knuckleL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.12), coreEyeMat);
  knuckleL.position.set(0, -0.78, 0.23);
  pauldronL.castShadow = true;
  fistL.castShadow = true;
  armL.add(pauldronL, mossShoulderL, shardL, forearmL, fistL, knuckleL);

  const armR = new THREE.Group();
  armR.position.set(0.84, 1.36, 0);
  const pauldronR = pauldronL.clone();
  const mossShoulderR = mossShoulderL.clone();
  const shardR = shardL.clone();
  shardR.position.x = 0.14;
  const forearmR = forearmL.clone();
  const fistR = fistL.clone();
  const knuckleR = knuckleL.clone();
  armR.add(pauldronR, mossShoulderR, shardR, forearmR, fistR, knuckleR);
  body.add(armL, armR);

  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.58, 0.46), darkStoneMat);
  legL.position.set(-0.3, 0.29, 0);
  legL.castShadow = true;
  const legR = legL.clone();
  legR.position.x = 0.3;
  body.add(legL, legR);

  addContactShadow(root, shadowTex, 1.78);
  return {
    root,
    body,
    headGroup,
    parts: [armL, armR, legL, legR],
    meshes: [torso, head, pauldronL, fistL, pauldronR, fistR, legL, legR],
    glowCore,
  };
}

export function createShadowBeetle(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): MonsterBuildOutput {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const shellMat = new THREE.MeshToonMaterial({ color: 0x2b264a, gradientMap: toonGrad });
  const trimMat = new THREE.MeshToonMaterial({ color: 0x5c5296, gradientMap: toonGrad });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xd966ff,
    emissive: 0xa855f7,
    emissiveIntensity: 2.15,
  });

  const shell = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.42, 0.96), shellMat);
  shell.position.y = 0.36;
  shell.castShadow = true;
  body.add(shell);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.72), trimMat);
  ridge.position.y = 0.62;
  ridge.castShadow = true;
  body.add(ridge);

  const tailSeg = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.28), trimMat);
  tailSeg.position.set(0, 0.32, -0.58);
  const tailOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), glowMat);
  tailOrb.position.set(0, 0.4, -0.74);
  body.add(tailSeg, tailOrb);

  const glowCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), glowMat);
  glowCore.position.set(0, 0.74, -0.06);
  body.add(glowCore);

  // Pivoted elytra wing shields
  const wingL = new THREE.Group();
  wingL.position.set(-0.18, 0.56, 0.28);
  const wingMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.78), trimMat);
  wingMeshL.position.set(-0.08, 0.02, -0.34);
  wingL.add(wingMeshL);

  const wingR = new THREE.Group();
  wingR.position.set(0.18, 0.56, 0.28);
  const wingMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.78), trimMat);
  wingMeshR.position.set(0.08, 0.02, -0.34);
  wingR.add(wingMeshR);
  body.add(wingL, wingR);

  // Articulated Head + Mandibles + Antennae
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.38, 0.5);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.34), trimMat);
  head.castShadow = true;
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.08), glowMat);
  eyeL.position.set(-0.19, 0.05, 0.15);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.19;

  const jawL = new THREE.Group();
  jawL.position.set(-0.16, -0.06, 0.16);
  const jawMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.36), glowMat);
  jawMeshL.position.set(0.02, 0, 0.16);
  jawMeshL.rotation.y = 0.22;
  jawL.add(jawMeshL);

  const jawR = new THREE.Group();
  jawR.position.set(0.16, -0.06, 0.16);
  const jawMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.36), glowMat);
  jawMeshR.position.set(-0.02, 0, 0.16);
  jawMeshR.rotation.y = -0.22;
  jawR.add(jawMeshR);

  for (const side of [-1, 1]) {
    const ant = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.05), glowMat);
    ant.position.set(side * 0.16, 0.24, 0.1);
    ant.rotation.set(0.4, 0, -side * 0.35);
    headGroup.add(ant);
  }
  headGroup.add(head, eyeL, eyeR, jawL, jawR);
  body.add(headGroup);

  const legs: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const z = -0.28 + i * 0.28;
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.09), trimMat);
    legL.position.set(-0.48, 0.16, z);
    const legR = legL.clone();
    legR.position.x = 0.48;
    body.add(legL, legR);
    legs.push(legL, legR);
  }

  addContactShadow(root, shadowTex, 1.14);
  return {
    root,
    body,
    headGroup,
    parts: [...legs, wingL, wingR, jawL, jawR],
    meshes: [shell, ridge, head],
    glowCore,
  };
}

export function createRuinWraith(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): MonsterBuildOutput {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const cloakMat = new THREE.MeshToonMaterial({ color: 0x32284a, gradientMap: toonGrad });
  const stoneMat = new THREE.MeshToonMaterial({ color: 0x768291, gradientMap: toonGrad });
  const mossMat = new THREE.MeshToonMaterial({ color: 0x62a847, gradientMap: toonGrad });
  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: 0x7df9ff,
    emissive: 0x22d3ee,
    emissiveIntensity: 2.35,
    roughness: 0.1,
  });

  const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.94, 0.62), cloakMat);
  cloak.position.y = 0.96;
  cloak.castShadow = true;
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.18, 0.7), stoneMat);
  collar.position.y = 1.38;
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.66), stoneMat);
  belt.position.y = 0.72;
  body.add(cloak, collar, belt);

  const tatters = new THREE.Group();
  tatters.position.set(0, 0.48, 0);
  const tCenter = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.38, 0.5), cloakMat);
  tCenter.position.y = -0.14;
  const tTail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.2), cloakMat);
  tTail.position.set(0, -0.22, -0.24);
  tTail.rotation.x = 0.28;
  tatters.add(tCenter, tTail);
  body.add(tatters);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.62, 0.04);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.58), stoneMat);
  hood.castShadow = true;
  const hoodMoss = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.48), mossMat);
  hoodMoss.position.set(0, 0.28, -0.02);
  const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 5, 12), eyeGlowMat);
  crownRing.rotation.x = Math.PI / 2;
  crownRing.position.set(0, 0.34, 0);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.13, 0.09), eyeGlowMat);
  visor.position.set(0, -0.04, 0.29);
  headGroup.add(hood, hoodMoss, crownRing, visor);
  body.add(headGroup);

  const glowCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), eyeGlowMat);
  glowCore.position.set(0, 1.02, 0.35);
  body.add(glowCore);

  const shardL = new THREE.Group();
  shardL.position.set(-0.68, 1.18, 0.08);
  const sLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.24), stoneMat);
  sLMesh.castShadow = true;
  const sLGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), eyeGlowMat);
  sLGem.position.y = 0.32;
  shardL.add(sLMesh, sLGem);

  const shardR = new THREE.Group();
  shardR.position.set(0.68, 1.18, 0.08);
  shardR.add(sLMesh.clone(), sLGem.clone());
  body.add(shardL, shardR);

  addContactShadow(root, shadowTex, 1.2);
  return {
    root,
    body,
    headGroup,
    parts: [shardL, shardR, tatters],
    meshes: [cloak, hood, sLMesh],
    glowCore,
  };
}

export function createEmberFiend(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): MonsterBuildOutput {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const basaltMat = new THREE.MeshToonMaterial({ color: 0x332934, gradientMap: toonGrad });
  const darkMat = new THREE.MeshToonMaterial({ color: 0x1d1620, gradientMap: toonGrad });
  const magmaMat = new THREE.MeshStandardMaterial({
    color: 0xff8c2b,
    emissive: 0xff3b0a,
    emissiveIntensity: 2.35,
    roughness: 0.15,
  });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.74, 0.64), basaltMat);
  torso.position.y = 0.8;
  torso.castShadow = true;
  body.add(torso);

  const glowCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), magmaMat);
  glowCore.position.set(0, 0.84, 0.35);
  body.add(glowCore);

  const rib = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.67), magmaMat);
  rib.position.y = 0.65;
  const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.67), magmaMat);
  rib2.position.y = 0.96;
  body.add(rib, rib2);

  for (let i = 0; i < 3; i++) {
    const spine = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 4), magmaMat);
    spine.position.set(0, 1.15 - i * 0.22, -0.38);
    spine.rotation.x = -0.9;
    body.add(spine);
  }

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.38, 0.08);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.56), darkMat);
  head.castShadow = true;
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.22), basaltMat);
  snout.position.set(0, -0.1, 0.3);
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.08), magmaMat);
  eyeL.position.set(-0.16, 0.06, 0.28);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.16;
  headGroup.add(head, snout, eyeL, eyeR);

  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.38, 0.13), magmaMat);
    horn.position.set(side * 0.25, 0.36, -0.04);
    horn.rotation.z = -side * 0.32;
    const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 4), darkMat);
    hornTip.position.set(side * 0.34, 0.56, -0.04);
    hornTip.rotation.z = -side * 0.32;
    headGroup.add(horn, hornTip);
  }
  body.add(headGroup);

  const armL = new THREE.Group();
  armL.position.set(-0.64, 1.04, 0);
  const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.36), darkMat);
  pauldronL.position.y = 0.04;
  const armMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.54, 0.3), basaltMat);
  armMeshL.position.y = -0.24;
  armMeshL.castShadow = true;
  const clawL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.28), magmaMat);
  clawL.position.set(0, -0.54, 0.12);
  armL.add(pauldronL, armMeshL, clawL);

  const armR = new THREE.Group();
  armR.position.set(0.64, 1.04, 0);
  armR.add(pauldronL.clone(), armMeshL.clone(), clawL.clone());
  body.add(armL, armR);

  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.44, 0.32), darkMat);
  legL.position.set(-0.23, 0.22, 0);
  legL.castShadow = true;
  const legR = legL.clone();
  legR.position.x = 0.23;
  body.add(legL, legR);

  const tail = new THREE.Group();
  tail.position.set(0, 0.48, -0.32);
  const tailSeg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.52), basaltMat);
  tailSeg.position.set(0, -0.04, -0.24);
  tailSeg.rotation.x = -0.25;
  const tailFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), magmaMat);
  tailFlame.position.set(0, 0.04, -0.52);
  tail.add(tailSeg, tailFlame);
  body.add(tail);

  addContactShadow(root, shadowTex, 1.32);
  return {
    root,
    body,
    headGroup,
    parts: [armL, armR, legL, legR, tail],
    meshes: [torso, head, legL, legR],
    glowCore,
  };
}

export function createSpiritMonster(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): MonsterBuildOutput {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const shroudMat = new THREE.MeshToonMaterial({
    color: 0x1b6d75,
    gradientMap: toonGrad,
    transparent: true,
    opacity: 0.9,
  });
  const veilMat = new THREE.MeshToonMaterial({
    color: 0x0f3b4a,
    gradientMap: toonGrad,
  });
  const soulGlowMat = new THREE.MeshStandardMaterial({
    color: 0xa7fff8,
    emissive: 0x22e8d8,
    emissiveIntensity: 2.4,
    roughness: 0.12,
  });

  const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.15, 7), shroudMat);
  cloak.position.y = 0.78;
  cloak.castShadow = true;
  const shawl = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.22, 0.58), veilMat);
  shawl.position.y = 1.24;
  body.add(cloak, shawl);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.48, 0.02);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.44, 0.52), veilMat);
  hood.castShadow = true;
  const mask = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.1), soulGlowMat);
  mask.position.set(0, -0.02, 0.24);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 5, 14), soulGlowMat);
  halo.position.set(0, 0.28, -0.08);
  halo.rotation.x = 0.45;
  headGroup.add(hood, mask, halo);
  body.add(headGroup);

  const glowCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), soulGlowMat);
  glowCore.position.set(0, 0.96, 0.29);
  body.add(glowCore);

  const wispL = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), soulGlowMat);
  wispL.position.set(-0.58, 1.1, 0.12);
  const wispR = wispL.clone();
  wispR.position.set(0.58, 1.1, 0.12);
  body.add(wispL, wispR);

  const tail = new THREE.Group();
  tail.position.set(0, 0.4, -0.2);
  const tailUpper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.18), shroudMat);
  tailUpper.position.set(0, -0.14, -0.08);
  tailUpper.rotation.x = 0.35;
  const tailTip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.12), soulGlowMat);
  tailTip.position.set(0, -0.34, -0.2);
  tail.add(tailUpper, tailTip);
  body.add(tail);

  addContactShadow(root, shadowTex, 0.98);
  return {
    root,
    body,
    headGroup,
    parts: [wispL, wispR, tail],
    meshes: [cloak, hood],
    glowCore,
  };
}

export function createVoidKnightMonster(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): MonsterBuildOutput {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const armorMat = new THREE.MeshToonMaterial({ color: 0x1d1830, gradientMap: toonGrad });
  const plateMat = new THREE.MeshToonMaterial({ color: 0x33274d, gradientMap: toonGrad });
  const trimMat = new THREE.MeshToonMaterial({ color: 0xdba94b, gradientMap: toonGrad });
  const voidGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf472ff,
    emissive: 0xc026d3,
    emissiveIntensity: 2.35,
    roughness: 0.15,
  });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.78, 0.48), armorMat);
  torso.position.y = 0.94;
  torso.castShadow = true;
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.48, 0.14), plateMat);
  chestPlate.position.set(0, 0.98, 0.22);
  const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.14, 0.52), trimMat);
  chestTrim.position.y = 1.18;
  const tassets = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.24, 0.48), trimMat);
  tassets.position.y = 0.54;
  body.add(torso, chestPlate, chestTrim, tassets);

  const glowCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), voidGlowMat);
  glowCore.position.set(0, 0.96, 0.3);
  body.add(glowCore);

  // Articulated Helm HeadGroup
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.56, 0);
  const helm = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), plateMat);
  helm.castShadow = true;
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.46), voidGlowMat);
  crest.position.set(0, 0.3, -0.04);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.1), voidGlowMat);
  visor.position.set(0, 0.0, 0.23);
  headGroup.add(helm, crest, visor);

  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.36, 0.1), trimMat);
    horn.position.set(side * 0.24, 0.32, 0);
    horn.rotation.z = -side * 0.34;
    headGroup.add(horn);
  }
  body.add(headGroup);

  // Left arm + Beveled Void Kite Shield
  const armL = new THREE.Group();
  armL.position.set(-0.56, 1.2, 0);
  const paulL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.38), plateMat);
  paulL.castShadow = true;
  const paulTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.4), trimMat);
  paulTrimL.position.y = 0.12;
  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.58), armorMat);
  shield.position.set(-0.14, -0.26, 0.18);
  shield.castShadow = true;
  const shieldFrame = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.82, 0.12), trimMat);
  shieldFrame.position.set(-0.14, -0.26, 0.18);
  const shieldRim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.24), voidGlowMat);
  shieldRim.position.set(-0.14, -0.26, 0.18);
  armL.add(paulL, paulTrimL, shield, shieldFrame, shieldRim);
  body.add(armL);

  // Right arm + Crossguard Void Greatsword
  const armR = new THREE.Group();
  armR.position.set(0.56, 1.2, 0);
  const paulR = paulL.clone();
  const paulTrimR = paulTrimL.clone();
  const swordPivot = new THREE.Group();
  swordPivot.position.set(0.06, -0.4, 0.22);
  swordPivot.rotation.x = Math.PI / 3;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.12), trimMat);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.08), voidGlowMat);
  blade.position.y = 0.58;
  blade.castShadow = true;
  const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.88, 0.11), armorMat);
  fuller.position.y = 0.5;
  swordPivot.add(guard, blade, fuller);
  armR.add(paulR, paulTrimR, swordPivot);
  body.add(armR);

  // Pivoted cape from shoulders
  const cape = new THREE.Group();
  cape.position.set(0, 1.28, -0.24);
  const capeMain = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.86, 0.08), plateMat);
  capeMain.position.set(0, -0.43, -0.06);
  capeMain.rotation.x = 0.14;
  capeMain.castShadow = true;
  const capeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.09), trimMat);
  capeTrim.position.set(0, -0.84, -0.12);
  capeTrim.rotation.x = 0.14;
  cape.add(capeMain, capeTrim);
  body.add(cape);

  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.26), armorMat);
  legL.position.set(-0.2, 0.26, 0);
  legL.castShadow = true;
  const legR = legL.clone();
  legR.position.x = 0.2;
  body.add(legL, legR);

  addContactShadow(root, shadowTex, 1.24);
  return {
    root,
    body,
    headGroup,
    parts: [armL, armR, cape, legL, legR],
    meshes: [torso, helm, legL, legR],
    glowCore,
  };
}

export function createLightningBeastMonster(
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture
): MonsterBuildOutput {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const hideMat = new THREE.MeshToonMaterial({ color: 0x1e2c4a, gradientMap: toonGrad });
  const plateMat = new THREE.MeshToonMaterial({ color: 0x2f436e, gradientMap: toonGrad });
  const stormMat = new THREE.MeshStandardMaterial({
    color: 0x7ef9ff,
    emissive: 0x0ea5e9,
    emissiveIntensity: 2.35,
    roughness: 0.12,
  });
  const sparkGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfff066,
    emissive: 0xfacc15,
    emissiveIntensity: 2.2,
    roughness: 0.12,
  });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.54, 1.12), hideMat);
  torso.position.y = 0.64;
  torso.castShadow = true;
  const shoulderArmor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.36, 0.44), plateMat);
  shoulderArmor.position.set(0, 0.72, 0.26);
  const collarRing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.14), stormMat);
  collarRing.position.set(0, 0.84, 0.5);
  body.add(torso, shoulderArmor, collarRing);

  const crest = new THREE.Group();
  crest.position.set(0, 0.98, 0);
  for (let i = 0; i < 4; i++) {
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.44, 4),
      i % 2 === 0 ? stormMat : sparkGoldMat
    );
    spike.position.set(0, 0.08, 0.28 - i * 0.25);
    spike.rotation.x = -0.35;
    crest.add(spike);
  }
  body.add(crest);

  const glowCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), sparkGoldMat);
  glowCore.position.set(0, 0.66, 0.58);
  body.add(glowCore);

  // Articulated Beast Head + Snout + Twin Storm Horns
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.94, 0.68);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.52), plateMat);
  head.castShadow = true;
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.26), hideMat);
  muzzle.position.set(0, -0.08, 0.32);
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.08), sparkGoldMat);
  eyeL.position.set(-0.16, 0.05, 0.26);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.16;
  headGroup.add(head, muzzle, eyeL, eyeR);

  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.12), stormMat);
    horn.position.set(side * 0.22, 0.26, -0.1);
    horn.rotation.z = -side * 0.4;
    horn.rotation.x = -0.32;
    headGroup.add(horn);
  }
  body.add(headGroup);

  const legs: THREE.Mesh[] = [];
  const legPos: Array<[number, number]> = [
    [-0.25, 0.36],
    [0.25, 0.36],
    [-0.25, -0.38],
    [0.25, -0.38],
  ];
  legPos.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.48, 0.22), plateMat);
    leg.position.set(lx, 0.24, lz);
    leg.castShadow = true;
    body.add(leg);
    legs.push(leg);
  });

  const tail = new THREE.Group();
  tail.position.set(0, 0.72, -0.56);
  const tailSegA = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.42), stormMat);
  tailSegA.position.set(0, 0.06, -0.2);
  tailSegA.rotation.x = 0.28;
  const tailFork = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.34), sparkGoldMat);
  tailFork.position.set(0, 0.18, -0.46);
  tailFork.rotation.x = 0.65;
  tail.add(tailSegA, tailFork);
  body.add(tail);

  addContactShadow(root, shadowTex, 1.28);
  return {
    root,
    body,
    headGroup,
    parts: [...legs, tail, crest],
    meshes: [torso, head, ...legs],
    glowCore,
  };
}

export function createCreatureMesh(
  kind: CreatureKind,
  toonGrad: THREE.DataTexture,
  shadowTex: THREE.CanvasTexture,
  variant = 0
) {
  switch (kind) {
    case 'bunny':
      return createPixelBunny(toonGrad, shadowTex, variant);
    case 'deer':
      return createPixelDeer(toonGrad, shadowTex);
    case 'fox':
      return createPixelFox(toonGrad, shadowTex);
    case 'slime':
      return createLagoonSlime(toonGrad, shadowTex);
    case 'golem':
      return createStoneGolem(toonGrad, shadowTex);
    case 'beetle':
      return createShadowBeetle(toonGrad, shadowTex);
    case 'wraith':
      return createRuinWraith(toonGrad, shadowTex);
    case 'ember':
      return createEmberFiend(toonGrad, shadowTex);
    case 'spirit':
      return createSpiritMonster(toonGrad, shadowTex);
    case 'void_knight':
      return createVoidKnightMonster(toonGrad, shadowTex);
    case 'lightning_beast':
      return createLightningBeastMonster(toonGrad, shadowTex);
  }
}
