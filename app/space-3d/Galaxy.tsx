'use client';

import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/*  Sagittarius A* — rotating accretion disk + black event horizon     */
/* ------------------------------------------------------------------ */
function SagittariusAStar() {
  const diskRef = useRef<THREE.Mesh>(null);
  const innerDiskRef = useRef<THREE.Mesh>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const photonRingRef = useRef<THREE.Mesh>(null);

  // Procedural accretion-disk texture (hot white/orange inner → red outer)
  const diskTexture = useMemo(() => {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const cx = size / 2;
    const cy = size / 2;

    ctx.clearRect(0, 0, size, size);

    // Radial heat gradient: inner = white-hot, mid = orange, outer = deep red
    const g = ctx.createRadialGradient(cx, cy, size * 0.18, cx, cy, size * 0.5);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.15, 'rgba(255, 240, 200, 0.95)');
    g.addColorStop(0.32, 'rgba(255, 200, 110, 0.85)');
    g.addColorStop(0.55, 'rgba(255, 130, 50, 0.6)');
    g.addColorStop(0.78, 'rgba(180, 60, 20, 0.3)');
    g.addColorStop(1.0, 'rgba(80, 20, 5, 0)');
    ctx.fillStyle = g;

    // Cut out the center (event horizon) so the ring is hollow
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.5, 0, Math.PI * 2);
    ctx.arc(cx, cy, size * 0.16, 0, Math.PI * 2, true);
    ctx.fill();

    // Swirling streaks for motion feel
    const random = createRandom(77);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 400; i++) {
      const r = size * (0.17 + random() * 0.32);
      const a0 = random() * Math.PI * 2;
      const len = 0.3 + random() * 0.8;
      const w = 0.6 + random() * 2.2;
      ctx.strokeStyle = `rgba(255, ${180 + Math.floor(random() * 70)}, ${100 + Math.floor(random() * 80)}, ${0.05 + random() * 0.12})`;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.arc(cx, cy, r, a0, a0 + len);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (diskRef.current) diskRef.current.rotation.z = t * 0.35;
    if (innerDiskRef.current) innerDiskRef.current.rotation.z = -t * 0.6;
    if (photonRingRef.current) {
      const s = 1 + Math.sin(t * 3) * 0.04;
      photonRingRef.current.scale.setScalar(s);
    }
    if (haloRef.current) {
      haloRef.current.rotation.z = t * 0.12;
    }
  });

  return (
    <group>
      {/* Event horizon — pitch black sphere */}
      <mesh>
        <sphereGeometry args={[1.0, 48, 48]} />
        <meshBasicMaterial color="#000000" />
      </mesh>

      {/* Photon ring — thin bright shell hugging the horizon */}
      <mesh ref={photonRingRef} scale={1.04}>
        <sphereGeometry args={[1.0, 48, 48]} />
        <meshBasicMaterial
          color="#ffd9a0"
          transparent
          opacity={0.55}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.BackSide}
        />
      </mesh>

      {/* Accretion disk (main) — tilted so we see it edge-on-ish from most angles */}
      <mesh ref={diskRef} rotation={[Math.PI / 2.15, 0, 0]}>
        <ringGeometry args={[1.35, 5.2, 128]} />
        <meshBasicMaterial
          map={diskTexture}
          transparent
          opacity={0.95}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Inner hot disk — counter-rotating, smaller */}
      <mesh ref={innerDiskRef} rotation={[Math.PI / 2.15, 0, 0]} scale={0.65}>
        <ringGeometry args={[1.35, 5.2, 128]} />
        <meshBasicMaterial
          map={diskTexture}
          transparent
          opacity={0.7}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
          color="#ffcc88"
        />
      </mesh>

      {/* Soft outer halo glow */}
      <mesh ref={haloRef} rotation={[Math.PI / 2.15, 0, 0]} scale={1.5}>
        <ringGeometry args={[1.35, 5.2, 64]} />
        <meshBasicMaterial
          color="#ff8844"
          transparent
          opacity={0.12}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Warm point light from the accretion disk */}
      <pointLight position={[0, 0, 0]} intensity={350} distance={45} decay={2} color="#ffbb77" />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Main galaxy component                                              */
/* ------------------------------------------------------------------ */
export default function RealisticSpiralGalaxy({
  isGalacticView,
}: {
  isGalacticView: boolean;
}) {
  const galaxyRef = useRef<THREE.Group>(null);

  // ---- STARS: bulge + 4 spiral arms + outer halo ----
  const starGeometry = useMemo(() => {
    if (!isGalacticView) return null;

    const random = createRandom(1);
    const BULGE = 20000;
    const ARMS = 60000;
    const HALO = 8000;
    const TOTAL = BULGE + ARMS + HALO;

    const positions = new Float32Array(TOTAL * 3);
    const colors = new Float32Array(TOTAL * 3);
    const sizes = new Float32Array(TOTAL);
    let idx = 0;

    const push = (x: number, y: number, z: number, c: THREE.Color, s: number) => {
      const i3 = idx * 3;
      positions[i3] = x; positions[i3 + 1] = y; positions[i3 + 2] = z;
      colors[i3] = c.r; colors[i3 + 1] = c.g; colors[i3 + 2] = c.b;
      sizes[idx] = s;
      idx++;
    };

    // 1. Dense bulge — old yellow/orange stars
    for (let i = 0; i < BULGE; i++) {
      const r = Math.pow(random(), 2.1) * 9;
      const theta = random() * Math.PI * 2;
      const phi = Math.acos(2 * random() - 1);
      const y = Math.cos(phi) * r * 0.45;
      const x = Math.sin(phi) * Math.cos(theta) * r;
      const z = Math.sin(phi) * Math.sin(theta) * r;
      const c = new THREE.Color().setHSL(
        0.09 + random() * 0.05,
        0.8 + random() * 0.2,
        0.6 + random() * 0.35
      );
      push(x, y, z, c, 0.12 + random() * 0.4);
    }

    // 2. Spiral arms — blue/white young stars + occasional pink HII
    const ARM_COUNT = 4;
    for (let i = 0; i < ARMS; i++) {
      const armIndex = Math.floor(random() * ARM_COUNT);
      const armAngle = (armIndex / ARM_COUNT) * Math.PI * 2;

      const r = 3 + Math.pow(random(), 0.72) * 52;
      const pitch = 0.25;
      const scatterAmount = 0.35 + (r / 55) * 0.55;
      const scatter = (random() - 0.5) * scatterAmount * 2;
      const angle = r * pitch + armAngle + scatter;

      const heightScale = 0.04 + (1 - r / 55) * 0.09;
      const y = (random() - 0.5) * heightScale * r;

      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;

      let c: THREE.Color;
      let s = 0.1 + random() * 0.5;

      if (r < 10) {
        c = new THREE.Color().setHSL(0.58 + random() * 0.08, 0.55, 0.75 + random() * 0.25);
      } else if (r < 28) {
        c = new THREE.Color().setHSL(0.6 + random() * 0.1, 0.45 + random() * 0.25, 0.7 + random() * 0.3);
      } else {
        c = new THREE.Color().setHSL(0.65 + random() * 0.15, 0.5 + random() * 0.25, 0.55 + random() * 0.3);
      }

      // Pink HII star-forming knots
      if (random() < 0.012) {
        c = new THREE.Color().setHSL(0.93, 0.85, 0.7);
        s = 0.6 + random() * 0.8;
      }

      push(x, y, z, c, s);
    }

    // 3. Outer halo — sparse old red stars
    for (let i = 0; i < HALO; i++) {
      const r = 12 + Math.pow(random(), 0.6) * 62;
      const theta = random() * Math.PI * 2;
      const phi = Math.acos(2 * random() - 1);
      const x = Math.sin(phi) * Math.cos(theta) * r;
      const y = Math.cos(phi) * r * 0.75;
      const z = Math.sin(phi) * Math.sin(theta) * r;
      const c = new THREE.Color().setHSL(0.05 + random() * 0.04, 0.6, 0.32 + random() * 0.2);
      push(x, y, z, c, 0.08 + random() * 0.15);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    return geometry;
  }, [isGalacticView]);

  // ---- DUST: dark lanes tracking the spiral arms ----
  const dustGeometry = useMemo(() => {
    if (!isGalacticView) return null;

    const count = 14000;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const random = createRandom(2);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const armIndex = Math.floor(random() * 4);
      const armAngle = (armIndex / 4) * Math.PI * 2;
      const r = 4 + Math.pow(random(), 0.7) * 48;
      const scatter = (random() - 0.5) * (0.25 + (r / 55) * 0.4) * 2;
      const angle = r * 0.25 + armAngle - 0.12 + scatter;
      const y = (random() - 0.5) * (0.2 + (1 - r / 55) * 0.5);

      positions[i3] = Math.cos(angle) * r;
      positions[i3 + 1] = y;
      positions[i3 + 2] = Math.sin(angle) * r;

      const c = new THREE.Color().setHSL(0.08, 0.55, 0.16 + random() * 0.14);
      colors[i3] = c.r; colors[i3 + 1] = c.g; colors[i3 + 2] = c.b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geometry;
  }, [isGalacticView]);

  useFrame(({ clock }) => {
    if (galaxyRef.current) {
      galaxyRef.current.rotation.y = clock.getElapsedTime() * 0.006;
    }
  });

  if (!isGalacticView || !starGeometry || !dustGeometry) return null;

  return (
    <group ref={galaxyRef}>

      {/* ---- Sagittarius A* black hole at the center ---- */}
      <SagittariusAStar />

      {/* ---- Stars ---- */}
      <points geometry={starGeometry}>
        <pointsMaterial
          size={0.2}
          vertexColors
          transparent
          opacity={0.92}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          sizeAttenuation
        />
      </points>

      {/* ---- Dust lanes ---- */}
      <points geometry={dustGeometry}>
        <pointsMaterial
          size={0.55}
          vertexColors
          transparent
          opacity={0.22}
          blending={THREE.NormalBlending}
          depthWrite={false}
          sizeAttenuation
        />
      </points>

      {/* ---- Solar System marker on an outer arm ---- */}
      <group position={[26, 0.5, 12]}>
        <mesh>
          <sphereGeometry args={[0.35, 16, 16]} />
          <meshBasicMaterial color="#66ccff" />
        </mesh>
        <pointLight intensity={20} distance={6} color="#66ccff" />
        <Html center distanceFactor={25}>
          <div className="flex flex-col items-center pointer-events-none select-none">
            <span className="bg-amber-500 text-black text-[10px] font-black px-2 py-0.5 rounded-full shadow-[0_0_15px_#f59e0b] uppercase tracking-widest whitespace-nowrap border border-white/40">
              ☀️ Solar System
            </span>
          </div>
        </Html>
      </group>
    </group>
  );
}