'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import SolarSystemGroup, { celestialBodies, CelestialData, FocusState } from './SolarSystem';
import RealisticSpiralGalaxy from './Galaxy';

const BGM_URL = 'https://raw.githubusercontent.com/abhibhrt/VerseEx-Media/main/3d-space/bgm.mp3';

export default function SolarSystemApp() {
  const [selectedBody, setSelectedBody] = useState<CelestialData | null>(null);
  const [isGalacticView, setIsGalacticView] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [simSpeed, setSimSpeed] = useState<number>(1);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const simSpeedRef = useRef<number>(1);
  const focusRef = useRef<FocusState>({
    name: null,
    position: new THREE.Vector3(),
  });

  useEffect(() => {
    simSpeedRef.current = simSpeed;
  }, [simSpeed]);

  useEffect(() => {
    const audio = new Audio(BGM_URL);
    audio.loop = true;
    audio.volume = 0.4;
    audio.preload = 'auto';
    audioRef.current = audio;

    let disposed = false;

    const tryPlay = () => {
      if (disposed || !audioRef.current) return;
      if (audioRef.current.muted) return;
      if (audioRef.current.paused) {
        audioRef.current.play().catch((err) => {
          console.warn('Audio play blocked/failed:', err?.name, err?.message);
        });
      }
    };

    audio.addEventListener('canplaythrough', tryPlay, { once: true });
    tryPlay();
    window.addEventListener('pointerdown', tryPlay);
    window.addEventListener('keydown', tryPlay);

    return () => {
      disposed = true;
      window.removeEventListener('pointerdown', tryPlay);
      window.removeEventListener('keydown', tryPlay);
      audio.removeEventListener('canplaythrough', tryPlay);
      audio.pause();
      audioRef.current = null;
    };
  }, []);

  const toggleMute = () => {
    const audio = audioRef.current;
    if (!audio) return;
    const nextMuted = !audio.muted;
    audio.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && audio.paused) {
      audio.play().catch((err) => console.warn('Audio resume failed:', err));
    }
  };

  useEffect(() => {
    if (!selectedBody) return;
    fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${selectedBody.wikiName}`)
      .then((res) => res.json())
      .then((data) => {
        setSelectedBody((prev) => {
          if (!prev || prev.name !== selectedBody.name) return prev;
          return {
            ...prev,
            image: data.originalimage?.source || data.thumbnail?.source || '',
            description: data.extract || 'No information available from Wikipedia.',
          };
        });
      })
      .catch((err) => console.error('Wikipedia fetch error:', err));
  }, [selectedBody?.name]);

  return (
    <div className="relative w-full h-screen bg-[#020204] text-white font-sans overflow-hidden select-none">

      {/* Wikipedia info panel — cursive text, transparent panel, only paragraph gets 50% bg */}
      {selectedBody && (
        <div className="absolute top-4 right-4 md:top-6 md:right-6 z-40 w-[calc(100vw-32px)] sm:w-80 max-h-[calc(100vh-160px)] overflow-y-auto p-4 md:p-5 rounded-2xl flex flex-col gap-3.5 mt-20"
          style={{ fontFamily: "'Segoe Script', 'Brush Script MT', 'Lucida Handwriting', cursive" }}
        >
          {/* Image — no background container */}
          {selectedBody.image && (
            <div className="w-full h-32 md:h-40 rounded-xl overflow-hidden border border-white/20 shadow-2xl">
              <img
                src={selectedBody.image}
                alt={selectedBody.name}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          {/* Title — no bg */}
          <div className="flex justify-between items-center">
            <h2 className="text-lg md:text-2xl font-bold text-cyan-300 drop-shadow-[0_0_8px_rgba(34,211,238,0.8)]">
              {selectedBody.name}
            </h2>
            <span className="text-[10px] text-cyan-200/90 uppercase tracking-widest">
              Wikipedia
            </span>
          </div>

          {/* Moons — no bg */}
          {selectedBody.moons && selectedBody.moons.length > 0 && (
            <div className="flex flex-wrap gap-1">
              <span className="text-[11px] text-white/70">Moons:</span>
              {selectedBody.moons.map((moon, idx) => (
                <span key={idx} className="text-[11px] text-white/90">
                  {moon.name}{idx < selectedBody.moons!.length - 1 ? ',' : ''}
                </span>
              ))}
            </div>
          )}

          {/* Description — ONLY this gets 50% background */}
          <p className="text-xs md:text-sm text-white/95 leading-relaxed bg-black/50 rounded-xl p-3 backdrop-blur-sm">
            {selectedBody.description}
          </p>
        </div>
      )}

      {/* Bottom toolbar with integrated speed control */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40 px-3 py-2 rounded-2xl flex items-center gap-2 shadow-2xl overflow-x-auto max-w-[95vw] bg-black/30 backdrop-blur-sm border border-white/5">
        {/* Mute button */}
        <button
          onClick={toggleMute}
          title={isMuted ? 'Unmute Music' : 'Mute Music'}
          aria-label={isMuted ? 'Unmute Music' : 'Mute Music'}
          className={`p-1.5 rounded-xl transition-all flex items-center justify-center cursor-pointer flex-shrink-0 ${
            isMuted
              ? 'bg-white/5 text-white/40 hover:bg-white/10 hover:text-white'
              : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/30'
          }`}
        >
          {isMuted ? (
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" />
            </svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </svg>
          )}
        </button>

        <button
          onClick={() => setSelectedBody(null)}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
            selectedBody === null
              ? 'bg-red-500/20 text-red-400 border border-red-500/30'
              : 'bg-white/5 text-white/50 hover:bg-white/10 hover:text-white'
          }`}
        >
          Clear
        </button>

        {celestialBodies.map((body) => (
          <button
            key={body.name}
            onClick={() => { setIsGalacticView(false); setSelectedBody(body); }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
              selectedBody?.name === body.name && !isGalacticView
                ? 'bg-cyan-500 text-black'
                : 'bg-white/5 text-white/70 hover:bg-white/10'
            }`}
          >
            {body.name}
            {body.moons && body.moons.length > 0 && (
              <span className="ml-1 text-[8px] opacity-50">({body.moons.length})</span>
            )}
          </button>
        ))}

        <div className="w-[1px] h-5 bg-white/20 mx-1"></div>

        {/* Speed control — moved to bottom toolbar */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <span className="text-[10px] uppercase tracking-widest text-cyan-300 font-bold whitespace-nowrap">
            Speed
          </span>
          <input
            type="range"
            min={0.1}
            max={5}
            step={0.1}
            value={simSpeed}
            onChange={(e) => setSimSpeed(parseFloat(e.target.value))}
            className="w-24 accent-cyan-400 cursor-pointer"
          />
          <span className="text-[10px] font-mono text-white/80 w-8 text-right">
            {simSpeed.toFixed(1)}×
          </span>
        </div>

        <div className="w-[1px] h-5 bg-white/20 mx-1"></div>

        {/* Galactic toggle */}
        <button
          onClick={() => { setIsGalacticView(!isGalacticView); setSelectedBody(null); }}
          className="relative w-14 h-6 rounded-full transition-colors duration-300 cursor-pointer flex-shrink-0"
          style={{
            backgroundColor: isGalacticView ? '#a855f7' : 'rgba(168, 85, 247, 0.2)',
            border: isGalacticView ? 'none' : '1px solid rgba(168, 85, 247, 0.3)',
          }}
        >
          <span
            className="absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform duration-300 shadow-md"
            style={{ transform: isGalacticView ? 'translateX(30px)' : 'translateX(0)' }}
          />
        </button>
      </div>

      {/* 3D Canvas */}
      <Canvas
        camera={{ position: [0, 20, 35], fov: 50 }}
        className="w-full h-full"
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={0.12} />
        <directionalLight position={[10, 10, 10]} intensity={0.15} />

        <RealisticSpiralGalaxy isGalacticView={isGalacticView} />

        <SolarSystemGroup
          selectedBody={selectedBody}
          onSelect={setSelectedBody}
          isGalacticView={isGalacticView}
          simSpeedRef={simSpeedRef}
          focusRef={focusRef}
        />

        <Stars radius={300} depth={100} count={7000} factor={4} saturation={0} fade speed={0.5} />

        <OrbitControls
          makeDefault
          enablePan={true}
          enableZoom={true}
          enableRotate={true}
          maxDistance={isGalacticView ? 300 : 80}
          minDistance={isGalacticView ? 20 : 0.5}
          autoRotate={false}
        />
      </Canvas>
    </div>
  );
}