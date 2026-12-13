'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  FaRedo,
  FaExpand,
  FaCompress,
  FaSignOutAlt,
  FaPlay,
  FaTachometerAlt,
  FaRoad,
  FaStar,
} from 'react-icons/fa';

type PosterSmashHighwayProps = {
  onExit: () => void;
};

type JeepEntity = {
  group: THREE.Group;
  wheels: THREE.Group[];
  cockpitAnchor: THREE.Object3D;
};

type PosterEntity = {
  id: number;
  group: THREE.Group;
  pivot: THREE.Group;
  x: number;
  z: number;
  side: -1 | 1;
  hit: boolean;
  fallProgress: number;
};

const MEDIA_BASE =
  'https://raw.githubusercontent.com/abhibhrt/VerseEx-Media/main/Poster-Smasher';

const ROAD_HALF_WIDTH = 4.5;
const FOOTPATH_EDGE = 0.75;
const POSTER_OFFSET = 8;
const LANE_CLAMP = 1.2;
const LANE_VEL_DECAY = 0.86;

const JEEP_BASE_SPEED = 8;
const JEEP_MAX_SPEED = 14;
const JEEP_MIN_SPEED = 3;

const CATCHER_BASE_SPEED = 7;
const CATCHER_SPAWN_OFFSET = 16;
const CATCHER_CATCH_GAP = 8;

const POSTER_CATALOG = [
  {
    headline: 'MEGA SALE!',
    sub: 'UP TO 90% OFF',
    bgTop: '#dc2626',
    bgBottom: '#7f1d1d',
    accent: '#facc15',
  },
  {
    headline: '50% OFF',
    sub: 'FAKE BRANDS',
    bgTop: '#2563eb',
    bgBottom: '#1e3a8a',
    accent: '#38bdf8',
  },
  {
    headline: 'BUY 1 GET 9',
    sub: 'TODAY ONLY!',
    bgTop: '#059669',
    bgBottom: '#064e3b',
    accent: '#a7f3d0',
  },
  {
    headline: 'FREE PHONE*',
    sub: '*CONDITIONS APPLY',
    bgTop: '#7c3aed',
    bgBottom: '#4c1d95',
    accent: '#f472b6',
  },
  {
    headline: 'ZERO COST!',
    sub: '100% SCAM DEAL',
    bgTop: '#d97706',
    bgBottom: '#78350f',
    accent: '#fef08a',
  },
  {
    headline: 'FLASH LOOT',
    sub: 'HURRY NOW!',
    bgTop: '#db2777',
    bgBottom: '#831843',
    accent: '#fde047',
  },
];

function createTShirtDoorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = '#ef4444';
    ctx.fillRect(0, 214, 256, 10);
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(0, 226, 256, 10);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 238, 256, 10);

    ctx.save();
    ctx.translate(128, 118);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-38, -52);
    ctx.lineTo(-76, -24);
    ctx.lineTo(-60, 2);
    ctx.lineTo(-38, -14);
    ctx.lineTo(-38, 60);
    ctx.lineTo(38, 60);
    ctx.lineTo(38, -14);
    ctx.lineTo(60, 2);
    ctx.lineTo(76, -24);
    ctx.lineTo(38, -52);
    ctx.quadraticCurveTo(0, -34, -38, -52);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -52, 18, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    ctx.fillStyle = '#2563eb';
    ctx.fillRect(-36, 4, 72, 10);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-36, 16, 72, 6);

    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createPosterTexture(
  entry: (typeof POSTER_CATALOG)[number]
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 640);
    grad.addColorStop(0, entry.bgTop);
    grad.addColorStop(1, entry.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 640);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    for (let i = -300; i < 800; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 28, 0);
      ctx.lineTo(i - 140, 640);
      ctx.lineTo(i - 168, 640);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = entry.accent;
    ctx.lineWidth = 18;
    ctx.strokeRect(20, 20, 472, 600);

    ctx.fillStyle = entry.accent;
    ctx.fillRect(36, 42, 440, 44);
    ctx.fillRect(36, 554, 440, 44);

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ LIMITED OFFER ★', 256, 72);
    ctx.fillText('SMASH FOR +10 PTS', 256, 584);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 72px sans-serif';
    const words = entry.headline.split(' ');
    const lines: string[] = [];
    let currentLine = '';

    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(testLine).width > 410 && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine);

    const startY = 265 - ((lines.length - 1) * 82) / 2;
    lines.forEach((line, idx) => {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillText(line, 260, startY + idx * 84 + 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(line, 256, startY + idx * 84);
    });

    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.roundRect(56, 420, 400, 74, 16);
    ctx.fill();

    ctx.fillStyle = entry.accent;
    ctx.font = '800 36px sans-serif';
    ctx.fillText(entry.sub, 256, 469);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function buildSkyDome(): THREE.Mesh {
  const skyGeo = new THREE.SphereGeometry(280, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color('#1d4ed8') },
      midColor: { value: new THREE.Color('#93c5fd') },
      horizonColor: { value: new THREE.Color('#fed7aa') },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPosition;
      void main() {
        float h = clamp(normalize(vWorldPosition).y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
        col = mix(col, topColor, smoothstep(0.28, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  return new THREE.Mesh(skyGeo, skyMat);
}

function buildOpenJeep(): JeepEntity {
  const group = new THREE.Group();

  const blackBodyMat = new THREE.MeshStandardMaterial({
    color: '#0a0a0a',
    roughness: 0.28,
    metalness: 0.65,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    roughness: 0.45,
    metalness: 0.5,
  });

  const doorDecalTex = createTShirtDoorTexture();
  const doorDecalMat = new THREE.MeshStandardMaterial({
    map: doorDecalTex,
    roughness: 0.32,
    metalness: 0.4,
  });

  // Lower chassis + open top cockpit (no solid roof)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.85, 2.1), blackBodyMat);
  chassis.position.set(0, 0.82, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Open side cockpit walls
  const tubWallGeo = new THREE.BoxGeometry(2.1, 0.42, 0.14);
  const nearWall = new THREE.Mesh(tubWallGeo, blackBodyMat);
  nearWall.position.set(-0.55, 1.36, 0.96);
  nearWall.castShadow = true;
  group.add(nearWall);

  const farWall = new THREE.Mesh(tubWallGeo, blackBodyMat);
  farWall.position.set(-0.55, 1.36, -0.96);
  farWall.castShadow = true;
  group.add(farWall);

  // Hood (+X)
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.55, 1.98), blackBodyMat);
  hood.position.set(1.35, 1.32, 0);
  hood.castShadow = true;
  hood.receiveShadow = true;
  group.add(hood);

  // Door decals with painted white T-shirt
  const doorGeo = new THREE.PlaneGeometry(1.55, 0.86);
  const nearDoor = new THREE.Mesh(doorGeo, doorDecalMat);
  nearDoor.position.set(-0.25, 1.02, 1.06);
  group.add(nearDoor);

  const farDoor = new THREE.Mesh(doorGeo, doorDecalMat);
  farDoor.position.set(-0.25, 1.02, -1.06);
  farDoor.rotation.y = Math.PI;
  group.add(farDoor);

  // Colorful trim stripes
  const stripeColors = ['#ef4444', '#3b82f6', '#facc15'];
  stripeColors.forEach((col, i) => {
    const stripeMat = new THREE.MeshStandardMaterial({
      color: col,
      roughness: 0.3,
      metalness: 0.4,
    });
    const hoodStripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.04, 0.16),
      stripeMat
    );
    hoodStripe.position.set(1.35, 1.61, -0.24 + i * 0.24);
    group.add(hoodStripe);
  });

  // Transparent open-top windshield
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: 0.35,
    roughness: 0.1,
  });
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 1.72), glassMat);
  windshield.position.set(0.56, 1.7, 0);
  windshield.rotation.z = -0.22;
  group.add(windshield);

  // Bumpers & spare tire
  const frontBumper = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.34, 2.24),
    darkTrimMat
  );
  frontBumper.position.set(2.26, 0.68, 0);
  frontBumper.castShadow = true;
  group.add(frontBumper);

  const rearBumper = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.34, 2.24),
    darkTrimMat
  );
  rearBumper.position.set(-2.26, 0.68, 0);
  rearBumper.castShadow = true;
  group.add(rearBumper);

  const spareTire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.26, 18),
    darkTrimMat
  );
  spareTire.rotation.z = Math.PI / 2;
  spareTire.position.set(-2.32, 1.32, 0);
  spareTire.castShadow = true;
  group.add(spareTire);

  // Headlights & taillights
  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#fef9c3',
    emissive: '#fef08a',
    emissiveIntensity: 2.2,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#dc2626',
    emissiveIntensity: 2.0,
  });

  [-0.68, 0.68].forEach((zPos) => {
    const hl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.1, 14),
      headlightMat
    );
    hl.rotation.z = Math.PI / 2;
    hl.position.set(2.15, 1.15, zPos);
    group.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.24), taillightMat);
    tl.position.set(-2.21, 1.12, zPos);
    group.add(tl);
  });

  // 4 Rotating wheels
  const wheels: THREE.Group[] = [];
  const tireMat = new THREE.MeshStandardMaterial({
    color: '#09090b',
    roughness: 0.85,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    roughness: 0.25,
    metalness: 0.85,
  });
  const spokeMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    roughness: 0.35,
    metalness: 0.7,
  });

  const wheelCoords: [number, number][] = [
    [1.42, 1.06],
    [1.42, -1.06],
    [-1.42, 1.06],
    [-1.42, -1.06],
  ];

  wheelCoords.forEach(([wx, wz]) => {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, 0.52, wz);

    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 0.52, 0.36, 22),
      tireMat
    );
    tire.rotation.x = Math.PI / 2;
    tire.castShadow = true;
    wheelGroup.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.31, 0.31, 0.38, 16),
      rimMat
    );
    rim.rotation.x = Math.PI / 2;
    wheelGroup.add(rim);

    for (let s = 0; s < 4; s++) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.54, 0.07, 0.4),
        spokeMat
      );
      spoke.rotation.z = (s * Math.PI) / 4;
      wheelGroup.add(spoke);
    }

    group.add(wheelGroup);
    wheels.push(wheelGroup);
  });

  // Anchor inside open cockpit where 2D driver body + driver.png face projects
  const cockpitAnchor = new THREE.Object3D();
  cockpitAnchor.position.set(-0.45, 1.55, 0.35);
  group.add(cockpitAnchor);

  return { group, wheels, cockpitAnchor };
}

function buildPoster(
  id: number,
  x: number,
  side: -1 | 1,
  catalogIdx: number
): PosterEntity {
  const group = new THREE.Group();
  const z = side * POSTER_OFFSET;
  group.position.set(x, 0, z);

  const pivot = new THREE.Group();
  group.add(pivot);

  const woodMat = new THREE.MeshStandardMaterial({
    color: '#78350f',
    roughness: 0.85,
  });

  const legGeo = new THREE.BoxGeometry(0.18, 2.5, 0.18);
  const leftLeg = new THREE.Mesh(legGeo, woodMat);
  leftLeg.position.set(-0.85, 1.25, 0);
  leftLeg.castShadow = true;
  leftLeg.receiveShadow = true;
  pivot.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, woodMat);
  rightLeg.position.set(0.85, 1.25, 0);
  rightLeg.castShadow = true;
  rightLeg.receiveShadow = true;
  pivot.add(rightLeg);

  const entry = POSTER_CATALOG[catalogIdx % POSTER_CATALOG.length];
  const tex = createPosterTexture(entry);
  const boardMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.45,
    metalness: 0.08,
  });

  const board = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.65, 0.16), boardMat);
  board.position.set(0, 2.55, 0);
  board.castShadow = true;
  board.receiveShadow = true;
  pivot.rotation.y = side === -1 ? -0.22 : 0.22;
  pivot.add(board);

  return {
    id,
    group,
    pivot,
    x,
    z,
    side,
    hit: false,
    fallProgress: 0,
  };
}

function addTrees(parent: THREE.Group, count = 80) {
  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#5c3a21',
    roughness: 0.9,
  });
  const foliageColors = ['#15803d', '#166534', '#16a34a', '#14532d'];

  for (let i = 0; i < count; i++) {
    const tree = new THREE.Group();
    const side = i % 2 === 0 ? -1 : 1;
    const x = -60 + (i / count) * 440 + (Math.random() - 0.5) * 14;
    const z = side * (12.5 + Math.random() * 44);
    const scale = 0.85 + Math.random() * 0.85;

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.36, 2.6, 8),
      trunkMat
    );
    trunk.position.y = 1.3;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    const fMat = new THREE.MeshStandardMaterial({
      color: foliageColors[i % foliageColors.length],
      roughness: 0.8,
      flatShading: true,
    });
    const foliage = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.75, 1),
      fMat
    );
    foliage.position.y = 3.4;
    foliage.castShadow = true;
    foliage.receiveShadow = true;
    tree.add(foliage);

    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);
    parent.add(tree);
  }
}

function addBuildings(parent: THREE.Group, count = 40) {
  const buildingPalette = [
    '#94a3b8',
    '#cbd5e1',
    '#d6d3d1',
    '#fed7aa',
    '#bae6fd',
    '#e2e8f0',
  ];

  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const w = 5 + Math.random() * 8;
    const h = 7 + Math.random() * 18;
    const d = 5 + Math.random() * 8;

    const mat = new THREE.MeshStandardMaterial({
      color: buildingPalette[i % buildingPalette.length],
      roughness: 0.85,
    });

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    const x = -50 + (i / count) * 430 + (Math.random() - 0.5) * 18;
    const z = side * (24 + Math.random() * 42);

    mesh.position.set(x, h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
  }
}

function draw2DDriver(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  imgDriver: HTMLImageElement | null
) {
  ctx.save();
  ctx.translate(screenX, screenY);

  // White T-shirt torso inside open jeep
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-12, -4, 24, 20, 4);
  ctx.fill();
  ctx.stroke();

  // Arm steering
  ctx.strokeStyle = '#d99b66';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, 2);
  ctx.lineTo(18, -3);
  ctx.stroke();

  // 2D driver.png face
  if (imgDriver && imgDriver.complete && imgDriver.naturalWidth > 0) {
    const size = 28;
    ctx.drawImage(imgDriver, -size / 2, -28, size, size);
  } else {
    ctx.fillStyle = '#d99b66';
    ctx.beginPath();
    ctx.arc(0, -14, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function draw2DCatcherOnDonkey(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  runCycle: number,
  imgCatcher: HTMLImageElement | null
) {
  const bob = Math.abs(Math.sin(runCycle)) * 6;
  const legSwing = Math.sin(runCycle) * 10;
  const armWave = Math.sin(runCycle * 1.4) * 5;

  ctx.save();
  ctx.translate(screenX, screenY - bob);

  // 2D Gray Donkey Legs + Hooves
  ctx.strokeStyle = '#52525b';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';

  // Back legs
  ctx.beginPath();
  ctx.moveTo(-16, 16);
  ctx.lineTo(-20 - legSwing * 0.6, 34);
  ctx.moveTo(-10, 16);
  ctx.lineTo(-12 + legSwing * 0.6, 34);
  ctx.stroke();

  // Front legs
  ctx.beginPath();
  ctx.moveTo(14, 16);
  ctx.lineTo(18 + legSwing * 0.6, 34);
  ctx.moveTo(20, 16);
  ctx.lineTo(16 - legSwing * 0.6, 34);
  ctx.stroke();

  // Hooves
  ctx.fillStyle = '#18181b';
  ctx.fillRect(-23 - legSwing * 0.6, 32, 6, 4);
  ctx.fillRect(-15 + legSwing * 0.6, 32, 6, 4);
  ctx.fillRect(15 + legSwing * 0.6, 32, 6, 4);
  ctx.fillRect(13 - legSwing * 0.6, 32, 6, 4);

  // Donkey Tail
  ctx.strokeStyle = '#27272a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-24, 4);
  ctx.lineTo(-33, -2 + legSwing * 0.4);
  ctx.stroke();

  // Donkey Capsule Torso
  ctx.fillStyle = '#71717a';
  ctx.beginPath();
  ctx.roundRect(-24, -4, 48, 22, 11);
  ctx.fill();

  // Donkey Neck, Head, Cone Ears & Muzzle
  ctx.fillStyle = '#71717a';
  ctx.beginPath();
  ctx.roundRect(16, -22, 18, 20, 6);
  ctx.fill();

  ctx.fillStyle = '#d4d4d8';
  ctx.beginPath();
  ctx.roundRect(30, -14, 10, 10, 4);
  ctx.fill();

  // Cone ears
  ctx.fillStyle = '#52525b';
  ctx.beginPath();
  ctx.moveTo(21, -22);
  ctx.lineTo(18, -35);
  ctx.lineTo(25, -22);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(26, -22);
  ctx.lineTo(29, -35);
  ctx.lineTo(32, -22);
  ctx.closePath();
  ctx.fill();

  // RIDER (2D Body + catcher.png Face)
  // White pajama legs
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-6, -12, 6, 12);
  ctx.fillRect(2, -12, 6, 12);

  // Orange kurta (#f97316) + darker orange button strip
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.roundRect(-10, -34, 20, 24, 5);
  ctx.fill();

  ctx.fillStyle = '#c2410c';
  ctx.fillRect(3, -32, 3, 16);

  // Raised angry arms
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-8, -28);
  ctx.lineTo(-16, -42 + armWave);
  ctx.moveTo(8, -28);
  ctx.lineTo(16, -42 - armWave);
  ctx.stroke();

  // Black topi (skull cap)
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.roundRect(-10, -64, 20, 8, [6, 6, 1, 1]);
  ctx.fill();

  // 2D catcher.png face
  if (imgCatcher && imgCatcher.complete && imgCatcher.naturalWidth > 0) {
    const faceSize = 30;
    ctx.drawImage(imgCatcher, -faceSize / 2, -59, faceSize, faceSize);
  } else {
    ctx.fillStyle = '#8d5524';
    ctx.beginPath();
    ctx.arc(0, -45, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Black beard & angry eyebrows on face
  ctx.fillStyle = '#09090b';
  ctx.fillRect(-7, -34, 14, 5);

  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-8, -51);
  ctx.lineTo(-2, -48);
  ctx.moveTo(8, -51);
  ctx.lineTo(2, -48);
  ctx.stroke();

  ctx.restore();
}

export default function PosterSmashHighway({ onExit }: PosterSmashHighwayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [phase, setPhase] = useState<'START' | 'PLAYING' | 'GAMEOVER'>('START');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const imgDriverRef = useRef<HTMLImageElement | null>(null);
  const imgCatcherRef = useRef<HTMLImageElement | null>(null);

  const speedFillRef = useRef<HTMLDivElement | null>(null);
  const speedTextRef = useRef<HTMLSpanElement | null>(null);
  const distanceTextRef = useRef<HTMLSpanElement | null>(null);
  const scoreTextRef = useRef<HTMLSpanElement | null>(null);
  const catcherAlertRef = useRef<HTMLDivElement | null>(null);
  const catcherDistTextRef = useRef<HTMLSpanElement | null>(null);
  const catcherBarFillRef = useRef<HTMLDivElement | null>(null);

  const finalStatsRef = useRef({ score: 0, distance: 0 });
  const [finalStats, setFinalStats] = useState({ score: 0, distance: 0 });

  const gameStateRef = useRef({
    status: 'START' as 'START' | 'PLAYING' | 'GAMEOVER',
    jeepX: 0,
    lane: 0,
    laneVel: 0,
    speed: JEEP_BASE_SPEED,
    score: 0,
    distance: 0,
    hitStopFrames: 0,
    screenShake: 0,
    catcherActive: false,
    catcherX: -CATCHER_SPAWN_OFFSET,
    catcherZ: 0,
    catcherSpeed: CATCHER_BASE_SPEED,
    nextPosterX: 28,
    nextPosterId: 1,
    wheelRotation: 0,
    runCycle: 0,
  });

  const inputRef = useRef({
    up: false,
    down: false,
    mouseSteerActive: false,
    mouseTargetLane: 0,
  });

  const sceneObjectsRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    jeep: JeepEntity;
    posters: PosterEntity[];
    roadGroup: THREE.Group;
    sceneryGroup: THREE.Group;
  } | null>(null);

  // Preload 2D face PNGs (driver.png & catcher.png)
  useEffect(() => {
    const loadPng = (fileName: string) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = `${MEDIA_BASE}/${fileName}`;
      return img;
    };

    imgDriverRef.current = loadPng('driver.png');
    imgCatcherRef.current = loadPng('catcher.png');
  }, []);

  const resetWorldState = useCallback(() => {
    const st = gameStateRef.current;
    st.jeepX = 0;
    st.lane = 0;
    st.laneVel = 0;
    st.speed = JEEP_BASE_SPEED;
    st.score = 0;
    st.distance = 0;
    st.hitStopFrames = 0;
    st.screenShake = 0;
    st.catcherActive = false;
    st.catcherX = -CATCHER_SPAWN_OFFSET;
    st.catcherZ = 0;
    st.catcherSpeed = CATCHER_BASE_SPEED;
    st.nextPosterX = 28;
    st.nextPosterId = 1;
    st.wheelRotation = 0;
    st.runCycle = 0;

    inputRef.current.mouseSteerActive = false;
    inputRef.current.mouseTargetLane = 0;

    const objs = sceneObjectsRef.current;
    if (objs) {
      objs.jeep.group.position.set(0, 0, 0);
      objs.jeep.group.rotation.set(0, 0, 0);

      objs.posters.forEach((p) => {
        objs.scene.remove(p.group);
      });
      objs.posters.length = 0;

      for (let i = 0; i < 26; i++) {
        const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
        const poster = buildPoster(st.nextPosterId++, st.nextPosterX, side, i);
        objs.scene.add(poster.group);
        objs.posters.push(poster);
        st.nextPosterX += 11 + Math.random() * 6;
      }

      objs.camera.position.set(0, 6.5, 13);
      objs.camera.lookAt(4.5, 1.2, 0);
    }

    if (catcherAlertRef.current) {
      catcherAlertRef.current.style.opacity = '0';
    }
  }, []);

  const startGame = useCallback(() => {
    resetWorldState();
    gameStateRef.current.status = 'PLAYING';
    setPhase('PLAYING');
  }, [resetWorldState]);

  useEffect(() => {
    const host = canvasHostRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    if (!host || !overlayCanvas) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog('#87b7d9', 80, 240);

    const width = host.clientWidth || window.innerWidth;
    const height = host.clientHeight || window.innerHeight;

    overlayCanvas.width = width;
    overlayCanvas.height = height;

    const camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 400);
    camera.position.set(0, 6.5, 13);
    camera.lookAt(4.5, 1.2, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    host.appendChild(renderer.domElement);

    const sky = buildSkyDome();
    scene.add(sky);

    const hemiLight = new THREE.HemisphereLight('#ffffff', '#15803d', 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fffbeb', 2.2);
    sunLight.position.set(28, 42, 24);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 140;
    sunLight.shadow.camera.left = -45;
    sunLight.shadow.camera.right = 45;
    sunLight.shadow.camera.top = 45;
    sunLight.shadow.camera.bottom = -45;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const fillLight = new THREE.DirectionalLight('#93c5fd', 0.35);
    fillLight.position.set(-22, 18, -26);
    scene.add(fillLight);

    const groundMat = new THREE.MeshStandardMaterial({
      color: '#2e7d32',
      roughness: 0.92,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 500), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const roadGroup = new THREE.Group();
    scene.add(roadGroup);

    const roadMat = new THREE.MeshStandardMaterial({
      color: '#1f2937',
      roughness: 0.82,
    });
    const roadMesh = new THREE.Mesh(
      new THREE.BoxGeometry(600, 0.14, ROAD_HALF_WIDTH * 2),
      roadMat
    );
    roadMesh.position.y = 0.05;
    roadMesh.receiveShadow = true;
    roadGroup.add(roadMesh);

    const edgeMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.5,
    });
    [-ROAD_HALF_WIDTH + 0.25, ROAD_HALF_WIDTH - 0.25].forEach((ez) => {
      const edgeLine = new THREE.Mesh(
        new THREE.BoxGeometry(600, 0.16, 0.18),
        edgeMat
      );
      edgeLine.position.set(0, 0.06, ez);
      edgeLine.receiveShadow = true;
      roadGroup.add(edgeLine);
    });

    const dashMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      roughness: 0.45,
    });
    for (let dx = -240; dx <= 240; dx += 8) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 0.2), dashMat);
      dash.position.set(dx, 0.06, 0);
      dash.receiveShadow = true;
      roadGroup.add(dash);
    }

    const footpathMat = new THREE.MeshStandardMaterial({
      color: '#d6bc94',
      roughness: 0.88,
    });
    const curbMat = new THREE.MeshStandardMaterial({
      color: '#9ca3af',
      roughness: 0.75,
    });

    [-1, 1].forEach((side) => {
      const fpWidth = 6.2;
      const fpZ = side * (ROAD_HALF_WIDTH + fpWidth / 2);
      const footpath = new THREE.Mesh(
        new THREE.BoxGeometry(600, 0.26, fpWidth),
        footpathMat
      );
      footpath.position.set(0, 0.12, fpZ);
      footpath.receiveShadow = true;
      roadGroup.add(footpath);

      const curb = new THREE.Mesh(new THREE.BoxGeometry(600, 0.3, 0.28), curbMat);
      curb.position.set(0, 0.14, side * (ROAD_HALF_WIDTH + 0.12));
      curb.receiveShadow = true;
      roadGroup.add(curb);
    });

    const sceneryGroup = new THREE.Group();
    scene.add(sceneryGroup);
    addTrees(sceneryGroup, 80);
    addBuildings(sceneryGroup, 40);

    const jeep = buildOpenJeep();
    scene.add(jeep.group);

    const posters: PosterEntity[] = [];

    sceneObjectsRef.current = {
      scene,
      camera,
      renderer,
      jeep,
      posters,
      roadGroup,
      sceneryGroup,
    };

    const st = gameStateRef.current;
    for (let i = 0; i < 26; i++) {
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const poster = buildPoster(st.nextPosterId++, st.nextPosterX, side, i);
      scene.add(poster.group);
      posters.push(poster);
      st.nextPosterX += 11 + Math.random() * 6;
    }

    let viewW = width;
    let viewH = height;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width: newW, height: newH } = entry.contentRect;
        if (newW > 0 && newH > 0) {
          viewW = newW;
          viewH = newH;
          overlayCanvas.width = newW;
          overlayCanvas.height = newH;
          camera.aspect = newW / newH;
          camera.updateProjectionMatrix();
          renderer.setSize(newW, newH);
        }
      }
    });
    resizeObserver.observe(host);

    const projVec = new THREE.Vector3();
    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const state = gameStateRef.current;

      if (state.status === 'PLAYING') {
        if (state.hitStopFrames > 0) {
          state.hitStopFrames--;
        } else {
          const inp = inputRef.current;
          const steerAccel = 0.048;

          if (inp.up) {
            state.laneVel -= steerAccel;
            inp.mouseSteerActive = false;
          } else if (inp.down) {
            state.laneVel += steerAccel;
            inp.mouseSteerActive = false;
          } else if (inp.mouseSteerActive) {
            const diff = inp.mouseTargetLane - state.lane;
            state.laneVel += diff * 0.045;
          } else {
            state.laneVel += -state.lane * 0.032;
          }

          state.laneVel *= LANE_VEL_DECAY;
          state.lane = Math.max(
            -LANE_CLAMP,
            Math.min(LANE_CLAMP, state.lane + state.laneVel)
          );

          state.speed += (JEEP_BASE_SPEED - state.speed) * 0.02;
          state.speed = Math.max(
            JEEP_MIN_SPEED,
            Math.min(JEEP_MAX_SPEED, state.speed)
          );

          const dx = state.speed * dt * 3.2;
          state.jeepX += dx;
          state.distance += dx * 0.5;
          state.wheelRotation -= dx / 0.52;

          const worldZ = state.lane * 6.8;
          jeep.group.position.set(state.jeepX, 0, worldZ);
          jeep.group.rotation.y = -state.laneVel * 1.4;
          jeep.group.rotation.x = state.laneVel * 0.45;

          jeep.wheels.forEach((w) => {
            w.rotation.z = state.wheelRotation;
          });

          while (state.nextPosterX < state.jeepX + 180) {
            const side: -1 | 1 = Math.random() < 0.5 ? -1 : 1;
            const p = buildPoster(
              state.nextPosterId++,
              state.nextPosterX,
              side,
              state.nextPosterId
            );
            scene.add(p.group);
            posters.push(p);
            state.nextPosterX += 10 + Math.random() * 7;
          }

          for (let i = posters.length - 1; i >= 0; i--) {
            const p = posters[i];
            if (p.hit && p.fallProgress < 1) {
              p.fallProgress = Math.min(1, p.fallProgress + dt * 5.2);
              p.pivot.rotation.z = -p.fallProgress * (Math.PI / 2);
            }
            if (p.x < state.jeepX - 55) {
              scene.remove(p.group);
              posters.splice(i, 1);
            }
          }

          // First hit immediately activates catcher behind jeep
          if (Math.abs(state.lane) > FOOTPATH_EDGE) {
            for (const p of posters) {
              if (p.hit) continue;
              const distX = Math.abs(p.x - state.jeepX);
              const distZ = Math.abs(p.z - worldZ);
              if (distX < 3 && distZ < 2.2) {
                p.hit = true;
                state.score += 10;
                state.speed = Math.max(JEEP_MIN_SPEED, state.speed - 2.5);
                state.screenShake = 0.65;
                state.hitStopFrames = 3;

                if (!state.catcherActive) {
                  state.catcherActive = true;
                  state.catcherX = state.jeepX - CATCHER_SPAWN_OFFSET;
                  state.catcherZ = worldZ;
                  state.catcherSpeed = CATCHER_BASE_SPEED + 1.5;
                }
              }
            }
          }

          if (state.catcherActive) {
            const gap = state.jeepX - state.catcherX;
            const adaptiveTargetSpeed =
              CATCHER_BASE_SPEED +
              Math.max(-0.5, Math.min(4.2, (gap - 14) * 0.095));
            state.catcherSpeed += (adaptiveTargetSpeed - state.catcherSpeed) * 0.05;
            state.catcherX += state.catcherSpeed * dt * 3.2;
            state.catcherZ += (worldZ - state.catcherZ) * 0.08;
            state.runCycle += dt * (11 + state.catcherSpeed * 0.7);

            const updatedGap = state.jeepX - state.catcherX;
            if (updatedGap <= CATCHER_CATCH_GAP) {
              state.status = 'GAMEOVER';
              finalStatsRef.current = {
                score: state.score,
                distance: Math.floor(state.distance),
              };
              setFinalStats({ ...finalStatsRef.current });
              setPhase('GAMEOVER');
            }
          }
        }
      } else if (state.status === 'START') {
        state.jeepX += 3.5 * dt;
        state.wheelRotation -= (3.5 * dt) / 0.52;
        jeep.group.position.set(state.jeepX, 0, 0);
        jeep.wheels.forEach((w) => {
          w.rotation.z = state.wheelRotation;
        });
      }

      sky.position.x = state.jeepX;
      roadGroup.position.x = Math.floor(state.jeepX / 8) * 8;

      sunLight.position.set(state.jeepX + 28, 42, 24);
      sunLight.target.position.set(state.jeepX, 0, 0);
      sunLight.target.updateMatrixWorld();

      sceneryGroup.children.forEach((child) => {
        if (child.position.x < state.jeepX - 80) {
          child.position.x += 440;
        }
      });

      const shakeX =
        state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake : 0;
      const shakeY =
        state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake : 0;
      state.screenShake *= 0.85;
      if (state.screenShake < 0.01) state.screenShake = 0;

      const desiredCamX = state.catcherActive ? state.jeepX - 2.2 : state.jeepX + 1.8;
      const desiredCamY = state.catcherActive ? 7.2 : 6.5;
      const desiredCamZ = state.catcherActive
        ? 16.5 + state.lane * 1.1
        : 13 + state.lane * 1.15;

      camera.position.x += (desiredCamX - camera.position.x) * 0.08 + shakeX;
      camera.position.y += (desiredCamY - camera.position.y) * 0.08 + shakeY;
      camera.position.z += (desiredCamZ - camera.position.z) * 0.08;
      camera.lookAt(state.jeepX + 2.5, 1.25, state.lane * 2.5);

      renderer.render(scene, camera);

      // Render 2D bodies + 2D faces (driver.png & catcher.png) aligned to 3D world
      const oCtx = overlayCanvas.getContext('2d');
      if (oCtx) {
        oCtx.clearRect(0, 0, viewW, viewH);

        // 2D Driver body + driver.png face inside open jeep
        jeep.cockpitAnchor.getWorldPosition(projVec);
        projVec.project(camera);
        if (projVec.z < 1) {
          const sx = (projVec.x * 0.5 + 0.5) * viewW;
          const sy = (-projVec.y * 0.5 + 0.5) * viewH;
          draw2DDriver(oCtx, sx, sy, imgDriverRef.current);
        }

        // 2D Catcher body + catcher.png face on donkey when active
        if (state.catcherActive) {
          projVec.set(state.catcherX, 0.3, state.catcherZ);
          projVec.project(camera);
          if (projVec.z < 1) {
            const cx = (projVec.x * 0.5 + 0.5) * viewW;
            const cy = (-projVec.y * 0.5 + 0.5) * viewH;
            draw2DCatcherOnDonkey(
              oCtx,
              cx,
              cy,
              state.runCycle,
              imgCatcherRef.current
            );
          }
        }
      }

      // HUD updates
      const speedPct = Math.round(
        ((state.speed - JEEP_MIN_SPEED) / (JEEP_MAX_SPEED - JEEP_MIN_SPEED)) * 100
      );
      if (speedFillRef.current) {
        speedFillRef.current.style.width = `${Math.max(8, Math.min(100, speedPct))}%`;
      }
      if (speedTextRef.current) {
        speedTextRef.current.textContent = `${Math.max(0, speedPct)}%`;
      }
      if (distanceTextRef.current) {
        distanceTextRef.current.textContent = `${Math.floor(state.distance)} m`;
      }
      if (scoreTextRef.current) {
        scoreTextRef.current.textContent = `${state.score}`;
      }

      if (catcherAlertRef.current) {
        if (state.catcherActive && state.status === 'PLAYING') {
          const gapMeters = Math.max(
            0,
            Math.round(state.jeepX - state.catcherX - CATCHER_CATCH_GAP)
          );
          catcherAlertRef.current.style.opacity = '1';
          if (catcherDistTextRef.current) {
            catcherDistTextRef.current.textContent = `🐴 CATCHER ${gapMeters} m BEHIND!`;
          }
          if (catcherBarFillRef.current) {
            const dangerPct = Math.max(
              8,
              Math.min(100, 100 - (gapMeters / CATCHER_SPAWN_OFFSET) * 100)
            );
            catcherBarFillRef.current.style.width = `${dangerPct}%`;
          }
        } else {
          catcherAlertRef.current.style.opacity = '0';
        }
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      if (host.contains(renderer.domElement)) {
        host.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowUp') {
        inputRef.current.up = true;
      }
      if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowDown') {
        inputRef.current.down = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowUp') {
        inputRef.current.up = false;
      }
      if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowDown') {
        inputRef.current.down = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    const next = !isFullscreen;
    setIsFullscreen(next);
    try {
      if (next && containerRef.current && !document.fullscreenElement) {
        await containerRef.current.requestFullscreen?.();
      } else if (!next && document.fullscreenElement) {
        await document.exitFullscreen?.();
      }
    } catch {
      // CSS fixed fallback handles Safari
    }
  };

  const handleExit = async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // Ignore exit error
      }
    }
    onExit();
  };

  const handlePointerSteer = (clientY: number, target: HTMLElement) => {
    if (gameStateRef.current.status !== 'PLAYING') return;
    const rect = target.getBoundingClientRect();
    if (rect.height === 0) return;
    const normY = ((clientY - rect.top) / rect.height) * 2 - 1;
    inputRef.current.mouseSteerActive = true;
    inputRef.current.mouseTargetLane = Math.max(
      -LANE_CLAMP,
      Math.min(LANE_CLAMP, normY * LANE_CLAMP)
    );
  };

  return (
    <div
      ref={containerRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 w-screen h-dvh bg-slate-950 select-none overflow-hidden'
          : 'relative w-full h-dvh min-h-[540px] bg-slate-950 select-none overflow-hidden'
      }
    >
      {/* 3D WebGL Canvas Host + 2D Character/Face Overlay */}
      <div
        onPointerMove={(e) => handlePointerSteer(e.clientY, e.currentTarget)}
        onPointerDown={(e) => handlePointerSteer(e.clientY, e.currentTarget)}
        className="relative w-full h-full cursor-ns-resize touch-none"
      >
        <div ref={canvasHostRef} className="w-full h-full" />
        <canvas
          ref={overlayCanvasRef}
          className="pointer-events-none absolute inset-0 w-full h-full"
        />
      </div>

      {/* TOP-LEFT: SPEED PANEL */}
      <div className="pointer-events-none absolute top-3 left-3 sm:top-5 sm:left-5 z-20 flex flex-col gap-1.5 bg-slate-950/80 backdrop-blur-md border border-slate-700/80 rounded-xl px-3.5 py-2.5 shadow-xl min-w-[165px] sm:min-w-[205px]">
        <div className="flex items-center justify-between text-xs font-extrabold tracking-wider text-slate-300">
          <span className="flex items-center gap-1.5">
            <FaTachometerAlt className="text-amber-400" />
            SPEED
          </span>
          <span ref={speedTextRef} className="text-white tabular-nums">
            45%
          </span>
        </div>
        <div className="w-full h-3 bg-slate-900 rounded-full p-0.5 border border-slate-700 overflow-hidden">
          <div
            ref={speedFillRef}
            style={{ width: '45%' }}
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-yellow-400 to-rose-500 transition-[width] duration-75"
          />
        </div>
      </div>

      {/* TOP-CENTER: CATCHER WARNING */}
      <div
        ref={catcherAlertRef}
        style={{ opacity: 0 }}
        className="pointer-events-none absolute top-16 sm:top-5 left-1/2 -translate-x-1/2 z-20 transition-opacity duration-200"
      >
        <div className="bg-rose-950/90 border-2 border-rose-500 rounded-xl px-4 py-2 shadow-[0_0_24px_rgba(239,68,68,0.65)] animate-pulse flex flex-col items-center gap-1.5 min-w-[230px]">
          <span
            ref={catcherDistTextRef}
            className="text-xs sm:text-sm font-black tracking-wide text-rose-200 whitespace-nowrap"
          >
            🐴 CATCHER 16 m BEHIND!
          </span>
          <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden border border-rose-500/50">
            <div
              ref={catcherBarFillRef}
              style={{ width: '15%' }}
              className="h-full bg-gradient-to-r from-amber-400 to-rose-500"
            />
          </div>
        </div>
      </div>

      {/* TOP-RIGHT: DISTANCE + SCORE + FULLSCREEN/EXIT */}
      <div className="absolute top-3 right-3 sm:top-5 sm:right-5 z-20 flex items-center gap-2">
        <div className="pointer-events-none flex items-center gap-3 sm:gap-4 bg-slate-950/80 backdrop-blur-md border border-slate-700/80 rounded-xl px-3.5 py-2 shadow-xl">
          <div className="flex flex-col">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <FaRoad className="text-sky-400" />
              Distance
            </span>
            <span
              ref={distanceTextRef}
              className="text-sm sm:text-base font-black text-white tabular-nums"
            >
              0 m
            </span>
          </div>

          <div className="h-7 w-px bg-slate-700" />

          <div className="flex flex-col">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <FaStar className="text-yellow-400" />
              Score
            </span>
            <span
              ref={scoreTextRef}
              className="text-sm sm:text-base font-black text-yellow-400 tabular-nums"
            >
              0
            </span>
          </div>
        </div>

        <button
          onClick={toggleFullscreen}
          aria-label="Toggle Fullscreen"
          title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          className="cursor-pointer w-10 h-10 flex items-center justify-center bg-slate-900/90 hover:bg-slate-800 border border-slate-700 rounded-xl text-slate-200 transition active:scale-95"
        >
          {isFullscreen ? <FaCompress /> : <FaExpand />}
        </button>

        <button
          onClick={handleExit}
          aria-label="Exit Game"
          title="Exit"
          className="cursor-pointer w-10 h-10 flex items-center justify-center bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/40 rounded-xl text-rose-300 transition active:scale-95"
        >
          <FaSignOutAlt className="rotate-180" />
        </button>
      </div>

      {/* BOTTOM-CENTER: CONTROLS HINT BAR */}
      {phase === 'PLAYING' && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-20 bg-slate-950/75 backdrop-blur border border-slate-700/70 rounded-full px-4 py-1.5 text-[11px] sm:text-xs font-semibold text-slate-300 whitespace-nowrap shadow-lg">
          <span className="text-amber-400 font-bold">[A / ↑]</span> Far Footpath •{' '}
          <span className="text-amber-400 font-bold">[D / ↓]</span> Near Footpath •{' '}
          <span className="text-sky-400 font-bold">Mouse Y</span> Analog Steer • Smash Posters for{' '}
          <span className="text-emerald-400 font-bold">+10</span>
        </div>
      )}

      {/* START SCREEN MODAL */}
      {phase === 'START' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-slate-900/95 border border-slate-700 rounded-2xl p-6 sm:p-8 text-white shadow-2xl">
            <div className="inline-block px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-extrabold tracking-wider uppercase mb-3">
              3D Highway Arcade
            </div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white mb-2">
              Poster Smash Highway
            </h1>
            <p className="text-sm text-slate-300 mb-6">
              Swerve onto both footpaths to smash fake sale posters with your open black jeep—but watch your speed so the angry donkey rider doesn&apos;t catch you!
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-7 text-xs sm:text-sm">
              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5">
                <div className="font-bold text-amber-400 mb-1">Steering Controls</div>
                <p className="text-slate-300">
                  Press <span className="font-bold text-white">A / ↑</span> (up),{' '}
                  <span className="font-bold text-white">D / ↓</span> (down), or move{' '}
                  <span className="font-bold text-white">Mouse Y</span>.
                </p>
              </div>
              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5">
                <div className="font-bold text-emerald-400 mb-1">Smash &amp; Escape</div>
                <p className="text-slate-300">
                  Hit footpath posters for <span className="font-bold text-yellow-400">+10 pts</span>. First hit spawns the catcher—keep your speed up!
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                onClick={handleExit}
                className="cursor-pointer px-5 py-3 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-xl font-bold text-sm sm:text-base transition flex items-center gap-2"
              >
                <FaSignOutAlt className="rotate-180" />
                <span>Back</span>
              </button>
              <button
                onClick={startGame}
                className="cursor-pointer px-6 py-3 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 rounded-xl font-black text-sm sm:text-base shadow-lg shadow-orange-600/30 transition active:scale-95 flex items-center gap-2"
              >
                <FaPlay />
                <span>Start Engine</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL */}
      {phase === 'GAMEOVER' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900/95 border border-rose-500/50 rounded-2xl p-6 sm:p-8 text-center text-white shadow-2xl">
            <div className="text-4xl mb-2">🐴💥</div>
            <h2 className="text-3xl font-black text-rose-500 mb-1">Caught!</h2>
            <p className="text-sm text-slate-300 mb-6">
              The angry kurta rider caught up to your jeep!
            </p>

            <div className="grid grid-cols-2 gap-3 mb-7">
              <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5">
                <div className="text-xs uppercase font-bold text-slate-400">
                  Final Distance
                </div>
                <div className="text-2xl font-black text-sky-400 tabular-nums mt-0.5">
                  {finalStats.distance} m
                </div>
              </div>
              <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5">
                <div className="text-xs uppercase font-bold text-slate-400">
                  Final Score
                </div>
                <div className="text-2xl font-black text-yellow-400 tabular-nums mt-0.5">
                  {finalStats.score}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                onClick={handleExit}
                className="cursor-pointer px-5 py-3 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-xl font-bold text-sm sm:text-base transition flex items-center gap-2"
              >
                <FaSignOutAlt className="rotate-180" />
                <span>Exit</span>
              </button>
              <button
                onClick={startGame}
                className="cursor-pointer px-6 py-3 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold text-sm sm:text-base transition active:scale-95 flex items-center gap-2"
              >
                <FaRedo />
                <span>Run Again</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}