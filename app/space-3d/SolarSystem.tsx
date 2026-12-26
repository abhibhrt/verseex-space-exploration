'use client';

import React, { useRef, useMemo, Suspense } from 'react';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export interface MoonData {
  name: string;
  distance: number;
  size: number;
  color: string;
  speed: number;
  tilt?: number;
  textureUrl?: string;
}

export interface CelestialData {
  name: string;
  wikiName: string;
  distance: number;
  size: number;
  color: string;
  speed: number;
  hasRing?: boolean;
  image: string;
  description: string;
  tilt?: number;
  rotationSpeed?: number;
  moons?: MoonData[];
  textureUrl?: string;
  roughness?: number;
  metalness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  atmosphereColor?: string;
  atmosphereOpacity?: number;
}

export interface FocusState {
  name: string | null;
  position: THREE.Vector3;
}

const TEX = {
  sun: 'https://upload.wikimedia.org/wikipedia/commons/a/a4/Solarsystemscope_texture_8k_sun.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=original',
  mercury: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQHIi0qfE80GzmdywGW6zm-rKJSP9tE5FqD12RKn8AtMQ&s=10',
  venus: 'https://upload.wikimedia.org/wikipedia/commons/6/63/Solarsystemscope_texture_2k_venus_atmosphere.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=original',
  earth: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Whole_world_-_land_and_oceans.jpg/1280px-Whole_world_-_land_and_oceans.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail',
  moon: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQxgSd-3aOqLNMBsk-sHtpfpHEaS3VLZkZd10b7LIoXlw&s=10',
  mars: 'https://upload.wikimedia.org/wikipedia/commons/7/70/Solarsystemscope_texture_8k_mars.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=original',
  jupiter: 'https://cdn.esahubble.org/archives/images/screen/heic1522a.jpg',
  saturn: 'https://upload.wikimedia.org/wikipedia/commons/1/1e/Solarsystemscope_texture_8k_saturn.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=original',
  saturnRing: 'https://images-wixmp-ed30a86b8c4ca887773594c2.wixmp.com/i/c1827fcd-9fde-48eb-8da3-489166bd8542/d6xt63j-169c5f5a-9033-417c-a48a-496ec8d05f77.jpg',
  uranus: 'https://upload.wikimedia.org/wikipedia/commons/9/95/Solarsystemscope_texture_2k_uranus.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=original',
  neptune: 'https://upload.wikimedia.org/wikipedia/commons/1/1e/Solarsystemscope_texture_2k_neptune.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=original',
};

export const celestialBodies: CelestialData[] = [
  {
    name: 'Sun', wikiName: 'Sun', distance: 0, size: 2.8, color: '#ffaa00', speed: 0,
    image: '', description: 'Loading from Wikipedia...', moons: [],
    textureUrl: TEX.sun, emissive: '#ffaa00', emissiveIntensity: 1.5,
  },
  {
    name: 'Mercury', wikiName: 'Mercury_(planet)', distance: 4.5, size: 0.25, color: '#a5a5a5',
    speed: 1.6, image: '', description: 'Loading from Wikipedia...', tilt: 0.03,
    rotationSpeed: 0.005, moons: [], textureUrl: TEX.mercury, roughness: 0.95, metalness: 0.0,
  },
  {
    name: 'Venus', wikiName: 'Venus', distance: 7, size: 0.45, color: '#e8cda0', speed: 1.2,
    image: '', description: 'Loading from Wikipedia...', tilt: 2.64, rotationSpeed: 0.003,
    moons: [], textureUrl: TEX.venus, roughness: 0.8, metalness: 0.0,
    atmosphereColor: '#ffd9a0', atmosphereOpacity: 0.15,
  },
  {
    name: 'Earth', wikiName: 'Earth', distance: 10, size: 0.5, color: '#4d9de0', speed: 1.0,
    image: '', description: 'Loading from Wikipedia...', tilt: 0.41, rotationSpeed: 0.02,
    moons: [{ name: 'Moon', distance: 0.8, size: 0.13, color: '#b0b0b0', speed: 0.8, tilt: 0.09, textureUrl: TEX.moon }],
    textureUrl: TEX.earth, roughness: 0.85, metalness: 0.05,
    atmosphereColor: '#4d9de0', atmosphereOpacity: 0.25,
  },
  {
    name: 'Mars', wikiName: 'Mars', distance: 13.2, size: 0.35, color: '#c1440e', speed: 0.8,
    image: '', description: 'Loading from Wikipedia...', tilt: 0.44, rotationSpeed: 0.019,
    moons: [
      { name: 'Phobos', distance: 0.5, size: 0.04, color: '#8a7a6a', speed: 2.5, tilt: 0.1 },
      { name: 'Deimos', distance: 0.7, size: 0.025, color: '#7a6a5a', speed: 1.8, tilt: 0.15 },
    ],
    textureUrl: TEX.mars, roughness: 0.9, metalness: 0.0,
    atmosphereColor: '#ff8866', atmosphereOpacity: 0.08,
  },
  {
    name: 'Jupiter', wikiName: 'Jupiter', distance: 19.5, size: 1.4, color: '#d4a06a', speed: 0.5,
    image: '', description: 'Loading from Wikipedia...', tilt: 0.05, rotationSpeed: 0.04,
    moons: [
      { name: 'Io', distance: 1.8, size: 0.15, color: '#e8c86a', speed: 2.0, tilt: 0.04 },
      { name: 'Europa', distance: 2.2, size: 0.13, color: '#b0c8d0', speed: 1.7, tilt: 0.01 },
      { name: 'Ganymede', distance: 2.7, size: 0.18, color: '#a0a0a0', speed: 1.3, tilt: 0.02 },
      { name: 'Callisto', distance: 3.3, size: 0.16, color: '#6a6a6a', speed: 1.0, tilt: 0.03 },
    ],
    textureUrl: TEX.jupiter, roughness: 0.85, metalness: 0.0,
  },
  {
    name: 'Saturn', wikiName: 'Saturn', distance: 24, size: 1.1, color: '#ead6b8', speed: 0.4,
    hasRing: true, image: '', description: 'Loading from Wikipedia...', tilt: 0.47,
    rotationSpeed: 0.038,
    moons: [
      { name: 'Titan', distance: 2.0, size: 0.2, color: '#d4a060', speed: 1.2, tilt: 0.03 },
      { name: 'Rhea', distance: 1.6, size: 0.12, color: '#a0a0a0', speed: 1.5, tilt: 0.02 },
      { name: 'Dione', distance: 1.3, size: 0.1, color: '#b0b0b0', speed: 1.8, tilt: 0.01 },
      { name: 'Tethys', distance: 1.1, size: 0.09, color: '#c0c0c0', speed: 2.1, tilt: 0.02 },
    ],
    textureUrl: TEX.saturn, roughness: 0.85, metalness: 0.0,
  },
  {
    name: 'Uranus', wikiName: 'Uranus', distance: 29.5, size: 0.9, color: '#7ec8e3', speed: 0.3,
    image: '', description: 'Loading from Wikipedia...', tilt: 1.71, rotationSpeed: 0.03,
    moons: [
      { name: 'Titania', distance: 1.5, size: 0.14, color: '#a0a0a0', speed: 1.5, tilt: 0.02 },
      { name: 'Oberon', distance: 1.8, size: 0.13, color: '#8a8a8a', speed: 1.2, tilt: 0.03 },
      { name: 'Umbriel', distance: 1.2, size: 0.1, color: '#6a6a6a', speed: 2.0, tilt: 0.01 },
      { name: 'Ariel', distance: 1.0, size: 0.11, color: '#b0b0b0', speed: 2.3, tilt: 0.02 },
    ],
    textureUrl: TEX.uranus, roughness: 0.7, metalness: 0.0,
    atmosphereColor: '#a0e0f0', atmosphereOpacity: 0.12,
  },
  {
    name: 'Neptune', wikiName: 'Neptune', distance: 34.5, size: 0.85, color: '#3b4cb0', speed: 0.2,
    image: '', description: 'Loading from Wikipedia...', tilt: 0.49, rotationSpeed: 0.032,
    moons: [
      { name: 'Triton', distance: 1.6, size: 0.18, color: '#c0c8d0', speed: 1.5, tilt: 2.2 },
      { name: 'Nereid', distance: 2.2, size: 0.08, color: '#8a8a8a', speed: 0.8, tilt: 0.5 },
      { name: 'Proteus', distance: 1.2, size: 0.1, color: '#7a7a7a', speed: 2.0, tilt: 0.1 },
    ],
    textureUrl: TEX.neptune, roughness: 0.7, metalness: 0.0,
    atmosphereColor: '#4d6de0', atmosphereOpacity: 0.15,
  },
];

function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/* ---------- Planet surface ---------- */
function PlanetSurface({ body }: { body: CelestialData }) {
  const mainTexture = useLoader(THREE.TextureLoader, body.textureUrl!);
  const isStar = body.distance === 0;

  useMemo(() => {
    mainTexture.colorSpace = THREE.SRGBColorSpace;
    mainTexture.anisotropy = 8;
  }, [mainTexture]);

  return (
    <meshStandardMaterial
      map={mainTexture}
      roughness={body.roughness ?? 0.85}
      metalness={body.metalness ?? 0.0}
      emissive={body.emissive ? new THREE.Color(body.emissive) : new THREE.Color('#000000')}
      emissiveIntensity={body.emissiveIntensity ?? 0}
      emissiveMap={isStar ? mainTexture : undefined}
    />
  );
}

function Atmosphere({ size, color, opacity }: { size: number; color: string; opacity: number }) {
  return (
    <mesh scale={1.15}>
      <sphereGeometry args={[size, 32, 32]} />
      <meshBasicMaterial color={color} transparent opacity={opacity}
        side={THREE.BackSide} depthWrite={false} />
    </mesh>
  );
}

function Moon({ data, parentSize }: { data: MoonData; parentSize: number }) {
  const moonRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const texture = data.textureUrl ? useLoader(THREE.TextureLoader, data.textureUrl) : null;

  // Irregular geometry for rough, non-spherical moons (Phobos/Deimos)
  const irregularGeometry = useMemo(() => {
    const isRough = data.name === 'Phobos' || data.name === 'Deimos';
    if (!isRough) return null;
    const geo = new THREE.IcosahedronGeometry(data.size, 1);
    const pos = geo.attributes.position;
    const random = createRandom(data.name === 'Phobos' ? 11 : 23);
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n = v.clone().normalize();
      // Elongated + lumpy shape
      const lump = 0.72 + random() * 0.45;
      v.x *= 1.35 * lump;
      v.y *= 0.85 * lump;
      v.z *= 1.1 * lump;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  }, [data.size, data.name]);

  useMemo(() => {
    if (texture) { texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4; }
  }, [texture]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (moonRef.current) {
      const angle = t * data.speed * 0.5;
      const distance = data.distance + parentSize * 0.5;
      moonRef.current.position.x = Math.cos(angle) * distance;
      moonRef.current.position.z = Math.sin(angle) * distance;
    }
    if (meshRef.current) meshRef.current.rotation.y += 0.01;
  });

  return (
    <group ref={moonRef}>
      <mesh ref={meshRef} rotation={[data.tilt || 0, 0, 0]} geometry={irregularGeometry ?? undefined}>
        {!irregularGeometry && <sphereGeometry args={[data.size, 24, 24]} />}
        <meshStandardMaterial map={texture ?? undefined}
          color={texture ? '#ffffff' : data.color} roughness={0.95} metalness={0.0} />
      </mesh>
    </group>
  );
}

function SaturnRing({ size }: { size: number }) {
  const ringTexture = useLoader(THREE.TextureLoader, TEX.saturnRing);
  useMemo(() => {
    ringTexture.colorSpace = THREE.SRGBColorSpace;
    ringTexture.anisotropy = 8;
  }, [ringTexture]);
  return (
    <mesh rotation={[Math.PI / 2, 0, 0]}>
      <ringGeometry args={[size * 1.35, size * 2.3, 128]} />
      <meshStandardMaterial map={ringTexture} transparent opacity={0.9}
        side={THREE.DoubleSide} alphaTest={0.05} depthWrite={false} />
    </mesh>
  );
}

function RealisticPlanet({
  body, isSelected, onSelect, focusRef, simSpeedRef,
}: {
  body: CelestialData;
  isSelected: boolean;
  onSelect: (body: CelestialData) => void;
  focusRef: React.MutableRefObject<FocusState>;
  simSpeedRef: React.MutableRefObject<number>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const worldPos = useRef(new THREE.Vector3());
  const isStar = body.distance === 0;
  const hasMoons = body.moons && body.moons.length > 0;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() * simSpeedRef.current;

    if (groupRef.current && body.distance > 0) {
      const orbitSpeed = body.speed * 0.3;
      groupRef.current.position.x = Math.cos(t * orbitSpeed) * body.distance;
      groupRef.current.position.z = Math.sin(t * orbitSpeed) * body.distance;
      groupRef.current.getWorldPosition(worldPos.current);
      if (isSelected) {
        focusRef.current.name = body.name;
        focusRef.current.position.copy(worldPos.current);
      }
    } else if (isStar) {
      worldPos.current.set(0, 0, 0);
      if (isSelected) {
        focusRef.current.name = body.name;
        focusRef.current.position.set(0, 0, 0);
      }
    }

    if (meshRef.current) meshRef.current.rotation.y += (body.rotationSpeed || 0.01) * simSpeedRef.current;
  });

  return (
    <group>
      {body.distance > 0 && (
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[body.distance - 0.02, body.distance + 0.02, 128]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.07} side={THREE.DoubleSide} />
        </mesh>
      )}

      <group ref={groupRef}>
        <group
          onClick={(e) => { e.stopPropagation(); if (!isStar) onSelect(body); }}
          onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }}
          onPointerOut={() => { document.body.style.cursor = 'auto'; }}
        >
          <mesh ref={meshRef} rotation={[body.tilt || 0, 0, 0]}>
            <sphereGeometry args={[body.size, 64, 64]} />
            <Suspense fallback={<meshBasicMaterial color={body.color} />}>
              <PlanetSurface body={body} />
            </Suspense>
          </mesh>

          {body.atmosphereColor && body.atmosphereOpacity && (
            <Atmosphere size={body.size} color={body.atmosphereColor} opacity={body.atmosphereOpacity} />
          )}

          {isStar && (
            <>
              <pointLight intensity={800} distance={200} decay={2} color="#ffaa00" />
              <mesh scale={1.35}>
                <sphereGeometry args={[body.size, 32, 32]} />
                <meshBasicMaterial color="#ffaa00" transparent opacity={0.15}
                  side={THREE.BackSide} depthWrite={false} />
              </mesh>
            </>
          )}

          {body.hasRing && (
            <Suspense fallback={null}><SaturnRing size={body.size} /></Suspense>
          )}

          {/* Name banner removed — no Html label when selected */}
        </group>

        {hasMoons && !isStar && (
          <group>
            {body.moons!.map((moon, i) => (
              <Moon key={i} data={moon} parentSize={body.size} />
            ))}
          </group>
        )}
      </group>
    </group>
  );
}

function AsteroidBelt({ simSpeedRef }: { simSpeedRef: React.MutableRefObject<number> }) {
  const beltRef = useRef<THREE.Group>(null);
  const asteroidGeometry = useMemo(() => {
    const count = 4000;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const random = createRandom(3);
    const innerRadius = 14.5, outerRadius = 17.5, height = 0.8;
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const angle = random() * Math.PI * 2;
      const radius = innerRadius + random() * (outerRadius - innerRadius);
      const y = (random() - 0.5) * height;
      positions[i3] = Math.cos(angle) * radius;
      positions[i3 + 1] = y;
      positions[i3 + 2] = Math.sin(angle) * radius;
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geometry;
  }, []);

  useFrame(({ clock }) => {
    if (beltRef.current) beltRef.current.rotation.y = clock.getElapsedTime() * 0.02 * simSpeedRef.current;
  });

  return (
    <group ref={beltRef}>
      <points geometry={asteroidGeometry}>
        <pointsMaterial color="#8B7D6B" size={0.05} transparent opacity={0.4} sizeAttenuation />
      </points>
    </group>
  );
}

/* ---------- Camera rig: ONLY acts when a planet is selected ---------- */
function CameraRig({ selectedName, focusRef }: {
  selectedName: string | null;
  focusRef: React.MutableRefObject<FocusState>;
}) {
  const { camera, controls } = useThree() as any;
  const desiredPos = useRef(new THREE.Vector3());
  const desiredTarget = useRef(new THREE.Vector3());

  useFrame(() => {
    // Free camera when nothing is selected — OrbitControls owns it completely
    if (!selectedName || focusRef.current.name !== selectedName) return;
    if (!controls) return;

    const p = focusRef.current.position;
    const body = celestialBodies.find((b) => b.name === selectedName);
    const dist = body ? Math.max(body.size * 4.5, 1.6) : 3;

    const camOffset = new THREE.Vector3(dist, dist * 0.45, dist);
    desiredPos.current.copy(p).add(camOffset);
    desiredTarget.current.copy(p);

    camera.position.lerp(desiredPos.current, 0.06);
    controls.target.lerp(desiredTarget.current, 0.08);
    controls.update();
  });

  return null;
}

/* ---------- Realistic space backdrop ---------- */
function SpaceBackdrop() {
  const { scene } = useThree();
  useMemo(() => {
    scene.fog = new THREE.FogExp2('#020204', 0.0015);
    scene.background = new THREE.Color('#020204');
  }, [scene]);
  return null;
}

/* ---------- Main group ---------- */
export default function SolarSystemGroup({
  selectedBody,
  onSelect,
  isGalacticView,
  simSpeedRef,
  focusRef,
}: {
  selectedBody: CelestialData | null;
  onSelect: (body: CelestialData) => void;
  isGalacticView: boolean;
  simSpeedRef: React.MutableRefObject<number>;
  focusRef: React.MutableRefObject<FocusState>;
}) {
  const systemRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (systemRef.current) systemRef.current.visible = !isGalacticView;
  });

  return (
    <group ref={systemRef}>
      <SpaceBackdrop />
      <Suspense fallback={null}>
        {celestialBodies.map((body) => (
          <RealisticPlanet
            key={body.name}
            body={body}
            isSelected={selectedBody?.name === body.name}
            onSelect={onSelect}
            focusRef={focusRef}
            simSpeedRef={simSpeedRef}
          />
        ))}
      </Suspense>
      <AsteroidBelt simSpeedRef={simSpeedRef} />
      <CameraRig selectedName={selectedBody?.name ?? null} focusRef={focusRef} />
    </group>
  );
}