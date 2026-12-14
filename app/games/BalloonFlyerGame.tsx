'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FaExpand } from 'react-icons/fa';
import GameShell, { Dimensions } from './GameShell';

const MEDIA_BASE =
  'https://raw.githubusercontent.com/abhibhrt/VerseEx-Media/main/Baloon-Flyer';

const INITIAL_SCORE = 0;

type Balloon = {
  id: number;
  offsetX: number;
  offsetY: number;
  color: string;
  highlight: string;
  shadow: string;
  popped: boolean;
  swayPhase: number;
  swaySpeed: number;
};

type Villain = {
  id: number;
  type: 'SHAKA' | 'RAKA';
  x: number;
  y: number;
  vx: number;
  vy: number;
  soundPlayed: boolean;
  wingPhase: number;
  trail: { x: number; y: number; alpha: number }[];
  state: 'approach' | 'windup' | 'thrown' | 'retreat';
  stateTimer: number;
  throwCooldown: number;
};

type Pin = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  rotationSpeed: number;
  active: boolean;
  type: 'SHAKA' | 'RAKA';
  trail: { x: number; y: number; alpha: number }[];
};

type Cloud = {
  x: number;
  y: number;
  scale: number;
  speed: number;
  opacity: number;
  layers: number;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  gravity: number;
  type: 'spark' | 'fragment' | 'smoke';
};

type FloatingText = {
  id: number;
  text: string;
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
  vy: number;
};

type BalloonFlyerGameProps = {
  onExit: () => void;
};

export default function BalloonFlyerGame({ onExit }: BalloonFlyerGameProps) {
  const [score, setScore] = useState(INITIAL_SCORE);
  const [health, setHealth] = useState(100);
  const [gameOver, setGameOver] = useState(false);

  const playSoundRef = useRef<(fileName: string, volume?: number) => void>(() => {});
  const isMutedRef = useRef(false);

  const flyingAudioRef = useRef<HTMLAudioElement | null>(null);
  const villainAudioRef = useRef<{
    type: 'SHAKA' | 'RAKA' | null;
    audio: HTMLAudioElement | null;
  }>({ type: null, audio: null });

  const preloadedSakaRef = useRef<HTMLAudioElement | null>(null);
  const preloadedRakaRef = useRef<HTMLAudioElement | null>(null);
  const preloadedHitRef = useRef<HTMLAudioElement | null>(null);

  const imgFlyerRef = useRef<HTMLImageElement | null>(null);
  const imgShakaRef = useRef<HTMLImageElement | null>(null);
  const imgRakaRef = useRef<HTMLImageElement | null>(null);

  const dimsRef = useRef<Dimensions>({ width: 800, height: 500 });
  const flyerRef = useRef({
    x: 200,
    y: 260,
    vy: 0,
    falling: false,
    rotation: 0,
    handSwing: 0,
    legSwing: 0,
    leanX: 0,
  });
  const targetRef = useRef({ x: 200, y: 260 });

  const balloonsRef = useRef<Balloon[]>([
    {
      id: 0,
      offsetX: -30,
      offsetY: -94,
      color: '#dc2626',
      highlight: '#fca5a5',
      shadow: '#991b1b',
      popped: false,
      swayPhase: 0,
      swaySpeed: 0.05,
    },
    {
      id: 1,
      offsetX: 0,
      offsetY: -110,
      color: '#eab308',
      highlight: '#fef08a',
      shadow: '#a16207',
      popped: false,
      swayPhase: 2.1,
      swaySpeed: 0.048,
    },
    {
      id: 2,
      offsetX: 30,
      offsetY: -94,
      color: '#2563eb',
      highlight: '#93c5fd',
      shadow: '#1e40af',
      popped: false,
      swayPhase: 4.2,
      swaySpeed: 0.052,
    },
  ]);

  const villainsRef = useRef<Villain[]>([]);
  const pinsRef = useRef<Pin[]>([]);
  const spawnTimerRef = useRef(70);

  const cloudsRef = useRef<Cloud[]>([
    { x: 140, y: 80, scale: 1.0, speed: 0.7, opacity: 0.85, layers: 4 },
    { x: 420, y: 150, scale: 0.75, speed: 0.5, opacity: 0.65, layers: 3 },
    { x: 680, y: 95, scale: 1.15, speed: 0.85, opacity: 0.9, layers: 5 },
    { x: 860, y: 210, scale: 0.8, speed: 0.6, opacity: 0.7, layers: 3 },
  ]);

  const particlesRef = useRef<Particle[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);

  const scoreRef = useRef(INITIAL_SCORE);
  const healthRef = useRef(100);
  const gameOverRef = useRef(false);
  const frameCountRef = useRef(0);
  const shakeRef = useRef(0);

  const stopVillainAudio = useCallback(() => {
    if (villainAudioRef.current.audio) {
      try {
        villainAudioRef.current.audio.pause();
        villainAudioRef.current.audio.currentTime = 0;
      } catch {
        // Ignore
      }
    }
    villainAudioRef.current = { type: null, audio: null };
  }, []);

  const stopFlyingAudio = useCallback(() => {
    if (flyingAudioRef.current) {
      try {
        flyingAudioRef.current.pause();
        flyingAudioRef.current.currentTime = 0;
      } catch {
        // Ignore
      }
      flyingAudioRef.current = null;
    }
  }, []);

  const stopAllLoopAndVillainAudio = useCallback(() => {
    stopFlyingAudio();
    stopVillainAudio();
  }, [stopFlyingAudio, stopVillainAudio]);

  // Same villain playing -> keep playing; opposite villain appears -> switch immediately
  const playVillainVoice = useCallback(
    (type: 'SHAKA' | 'RAKA') => {
      if (isMutedRef.current || gameOverRef.current || flyerRef.current.falling) {
        return;
      }

      const active = villainAudioRef.current;
      const isPlaying =
        active.audio !== null && !active.audio.paused && !active.audio.ended;

      // Same villain sound is already playing -> do not restart or overlap
      if (isPlaying && active.type === type) {
        return;
      }

      // Opposite villain sound is playing -> stop it and switch to the new villain's sound
      if (isPlaying && active.type !== type) {
        stopVillainAudio();
      }

      const fileName = type === 'SHAKA' ? 'acp-mc.mp3' : 'raga-aalu.mp3';
      const baseAudio =
        type === 'SHAKA' ? preloadedSakaRef.current : preloadedRakaRef.current;

      try {
        const audio = baseAudio || new Audio(`${MEDIA_BASE}/${fileName}`);
        audio.currentTime = 0;
        audio.volume = 0.9;
        audio.onended = () => {
          if (villainAudioRef.current.audio === audio) {
            villainAudioRef.current = { type: null, audio: null };
          }
        };
        villainAudioRef.current = { type, audio };
        audio.play().catch(() => {
          // Fallback to GameShell sound player if direct Audio play is blocked
          playSoundRef.current(fileName, 0.9);
          if (villainAudioRef.current.audio === audio) {
            villainAudioRef.current = { type: null, audio: null };
          }
        });
      } catch {
        playSoundRef.current(fileName, 0.9);
      }
    },
    [stopVillainAudio]
  );

  const ensureFlyingAudio = useCallback(() => {
    if (isMutedRef.current || gameOverRef.current || flyerRef.current.falling) {
      if (flyingAudioRef.current) stopFlyingAudio();
      return;
    }
    if (flyingAudioRef.current) {
      if (flyingAudioRef.current.paused) {
        flyingAudioRef.current.play().catch(() => {});
      }
      return;
    }
    try {
      const audio = new Audio(`${MEDIA_BASE}/Audios/md-udta.mp3`);
      audio.loop = true;
      audio.volume = 0.45;
      flyingAudioRef.current = audio;
      audio.play().catch(() => {});
    } catch (err) {
      console.error('Flying audio failed:', err);
    }
  }, [stopFlyingAudio]);

  const handleMuteChange = useCallback((muted: boolean) => {
    isMutedRef.current = muted;
    if (muted) {
      if (flyingAudioRef.current) flyingAudioRef.current.pause();
      if (villainAudioRef.current.audio) villainAudioRef.current.audio.pause();
    } else if (!gameOverRef.current && !flyerRef.current.falling) {
      if (flyingAudioRef.current) {
        flyingAudioRef.current.play().catch(() => {});
      }
      if (villainAudioRef.current.audio && !villainAudioRef.current.audio.ended) {
        villainAudioRef.current.audio.play().catch(() => {});
      }
    }
  }, []);

  // Play hit sound when a mace bullet strikes a balloon
  const playHitSound = useCallback(() => {
    if (isMutedRef.current) return;
    try {
      const base = preloadedHitRef.current;
      const audio = base || new Audio(`${MEDIA_BASE}/Audios/md-bkl.mp3`);
      audio.currentTime = 0;
      audio.volume = 0.9;
      audio.play().catch(() => {
        playSoundRef.current('md-bkl.mp3', 0.9);
      });
    } catch {
      playSoundRef.current('md-bkl.mp3', 0.9);
    }
  }, []);

  useEffect(() => {
    const loadImg = (fileName: string) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = `${MEDIA_BASE}/Images/${fileName}`;
      return img;
    };
    imgFlyerRef.current = loadImg('md-smile.png');
    imgShakaRef.current = loadImg('raga-laugh.png');
    imgRakaRef.current = loadImg('acp-angry.png');

    const loadAudio = (fileName: string) => {
      const audio = new Audio(`${MEDIA_BASE}/${fileName}`);
      audio.preload = 'auto';
      return audio;
    };
    preloadedSakaRef.current = loadAudio('acp-mc.mp3');
    preloadedRakaRef.current = loadAudio('raga-aalu.mp3');
    preloadedHitRef.current = loadAudio('md-bkl.mp3');

    return () => stopAllLoopAndVillainAudio();
  }, [stopAllLoopAndVillainAudio]);

  const addFloatingText = (
    text: string,
    x: number,
    y: number,
    color: string,
    scale = 1
  ) => {
    floatingTextsRef.current.push({
      id: Math.random(),
      text,
      x,
      y,
      color,
      life: 44,
      maxLife: 44,
      scale,
      vy: -1.1,
    });
  };

  const createParticles = (
    x: number,
    y: number,
    color: string,
    count = 14,
    type: 'spark' | 'fragment' | 'smoke' = 'spark'
  ) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed =
        type === 'fragment' ? 2 + Math.random() * 5 : 1.5 + Math.random() * 4.5;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.8,
        life: type === 'smoke' ? 40 : 26,
        maxLife: type === 'smoke' ? 40 : 26,
        color,
        size:
          type === 'fragment' ? 2 + Math.random() * 3 : 2 + Math.random() * 2,
        gravity: type === 'smoke' ? -0.05 : 0.14,
        type,
      });
    }
  };

  const triggerGameOver = useCallback(() => {
    if (gameOverRef.current) return;
    gameOverRef.current = true;
    stopAllLoopAndVillainAudio();
    setGameOver(true);
  }, [stopAllLoopAndVillainAudio]);

  const resetGame = useCallback(() => {
    stopAllLoopAndVillainAudio();
    const { width, height } = dimsRef.current;
    const startX = Math.max(110, width * 0.25);
    const startY = Math.max(150, height * 0.52);

    flyerRef.current = {
      x: startX,
      y: startY,
      vy: 0,
      falling: false,
      rotation: 0,
      handSwing: 0,
      legSwing: 0,
      leanX: 0,
    };
    targetRef.current = { x: startX, y: startY };

    balloonsRef.current = [
      {
        id: 0,
        offsetX: -30,
        offsetY: -94,
        color: '#dc2626',
        highlight: '#fca5a5',
        shadow: '#991b1b',
        popped: false,
        swayPhase: 0,
        swaySpeed: 0.05,
      },
      {
        id: 1,
        offsetX: 0,
        offsetY: -110,
        color: '#eab308',
        highlight: '#fef08a',
        shadow: '#a16207',
        popped: false,
        swayPhase: 2.1,
        swaySpeed: 0.048,
      },
      {
        id: 2,
        offsetX: 30,
        offsetY: -94,
        color: '#2563eb',
        highlight: '#93c5fd',
        shadow: '#1e40af',
        popped: false,
        swayPhase: 4.2,
        swaySpeed: 0.052,
      },
    ];

    villainsRef.current = [];
    pinsRef.current = [];
    particlesRef.current = [];
    floatingTextsRef.current = [];
    spawnTimerRef.current = 70;
    scoreRef.current = INITIAL_SCORE;
    healthRef.current = 100;
    gameOverRef.current = false;
    frameCountRef.current = 0;
    shakeRef.current = 0;

    setScore(INITIAL_SCORE);
    setHealth(100);
    setGameOver(false);
  }, [stopAllLoopAndVillainAudio]);

  const handleDimensionsChange = useCallback((dims: Dimensions) => {
    dimsRef.current = dims;
    if (!flyerRef.current.falling) {
      const clampedX = Math.max(
        55,
        Math.min(dims.width - 55, flyerRef.current.x)
      );
      const clampedY = Math.max(
        130,
        Math.min(dims.height - 45, flyerRef.current.y)
      );
      flyerRef.current.x = clampedX;
      flyerRef.current.y = clampedY;
      targetRef.current = { x: clampedX, y: clampedY };
    }
  }, []);

  const applyCursorTarget = useCallback(
    (clientX: number, clientY: number, rect: DOMRect, dims: Dimensions) => {
      if (gameOverRef.current || flyerRef.current.falling) return;
      const lx = ((clientX - rect.left) / rect.width) * dims.width;
      const ly = ((clientY - rect.top) / rect.height) * dims.height;
      targetRef.current = {
        x: Math.max(55, Math.min(dims.width - 55, lx)),
        y: Math.max(130, Math.min(dims.height - 45, ly)),
      };
    },
    []
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>, dims: Dimensions) => {
      applyCursorTarget(
        e.clientX,
        e.clientY,
        e.currentTarget.getBoundingClientRect(),
        dims
      );
    },
    [applyCursorTarget]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>, dims: Dimensions) => {
      applyCursorTarget(
        e.clientX,
        e.clientY,
        e.currentTarget.getBoundingClientRect(),
        dims
      );
    },
    [applyCursorTarget]
  );

  useEffect(() => {
    const keys = { left: false, right: false, up: false, down: false };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A')
        keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D')
        keys.right = true;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = true;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S')
        keys.down = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A')
        keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D')
        keys.right = false;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W')
        keys.up = false;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S')
        keys.down = false;
    };
    const interval = setInterval(() => {
      if (gameOverRef.current || flyerRef.current.falling) return;
      const { width, height } = dimsRef.current;
      const step = 9;
      if (keys.left)
        targetRef.current.x = Math.max(55, targetRef.current.x - step);
      if (keys.right)
        targetRef.current.x = Math.min(width - 55, targetRef.current.x + step);
      if (keys.up)
        targetRef.current.y = Math.max(130, targetRef.current.y - step);
      if (keys.down)
        targetRef.current.y = Math.min(height - 45, targetRef.current.y + step);
    }, 16);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      clearInterval(interval);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const renderCanvas = useCallback(
    (ctx: CanvasRenderingContext2D, dims: Dimensions) => {
      const { width, height } = dims;
      frameCountRef.current++;

      if (shakeRef.current > 0) {
        shakeRef.current *= 0.9;
        if (shakeRef.current < 0.1) shakeRef.current = 0;
      }
      const shakeX = (Math.random() - 0.5) * shakeRef.current;
      const shakeY = (Math.random() - 0.5) * shakeRef.current;

      const drawFaceSprite = (
        img: HTMLImageElement | null,
        centerX: number,
        centerY: number,
        maxSize: number,
        fallbackColor: string
      ) => {
        if (img && img.complete && img.naturalWidth > 0) {
          const aspect = img.naturalWidth / img.naturalHeight;
          let drawW = maxSize;
          let drawH = maxSize;
          if (aspect > 1) drawH = maxSize / aspect;
          else drawW = maxSize * aspect;
          ctx.drawImage(
            img,
            centerX - drawW / 2,
            centerY - drawH / 2,
            drawW,
            drawH
          );
        } else {
          ctx.fillStyle = fallbackColor;
          ctx.beginPath();
          ctx.arc(centerX, centerY, maxSize * 0.38, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      // ==================== 1. REALISTIC SKY & ATMOSPHERE ====================
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, '#061a2e');
      skyGrad.addColorStop(0.28, '#0b3b5e');
      skyGrad.addColorStop(0.55, '#1c6fa3');
      skyGrad.addColorStop(0.78, '#63b3e0');
      skyGrad.addColorStop(1, '#cfe9f7');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Atmospheric haze near horizon
      const hazeGrad = ctx.createLinearGradient(0, height * 0.6, 0, height);
      hazeGrad.addColorStop(0, 'rgba(255,255,255,0)');
      hazeGrad.addColorStop(1, 'rgba(255,255,255,0.28)');
      ctx.fillStyle = hazeGrad;
      ctx.fillRect(0, height * 0.6, width, height * 0.4);

      // Sun with realistic layered bloom
      const sunX = width - 88;
      const sunY = 74;
      for (let i = 6; i >= 1; i--) {
        const glow = ctx.createRadialGradient(
          sunX,
          sunY,
          i * 6,
          sunX,
          sunY,
          i * 34
        );
        glow.addColorStop(0, `rgba(255, 246, 214, ${0.14 / i})`);
        glow.addColorStop(0.45, `rgba(255, 236, 170, ${0.07 / i})`);
        glow.addColorStop(1, 'rgba(255, 236, 170, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(sunX, sunY, i * 34, 0, Math.PI * 2);
        ctx.fill();
      }
      const sunBody = ctx.createRadialGradient(
        sunX - 7,
        sunY - 7,
        2,
        sunX,
        sunY,
        28
      );
      sunBody.addColorStop(0, '#fffdf5');
      sunBody.addColorStop(0.55, '#fff3c4');
      sunBody.addColorStop(0.85, '#ffe28a');
      sunBody.addColorStop(1, '#f8c94a');
      ctx.fillStyle = sunBody;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
      ctx.fill();

      // Soft lens flare
      const flare = ctx.createRadialGradient(
        sunX - 48,
        sunY + 40,
        2,
        sunX - 48,
        sunY + 40,
        90
      );
      flare.addColorStop(0, 'rgba(255, 240, 200, 0.16)');
      flare.addColorStop(0.4, 'rgba(255, 220, 160, 0.06)');
      flare.addColorStop(1, 'rgba(255, 220, 160, 0)');
      ctx.fillStyle = flare;
      ctx.beginPath();
      ctx.arc(sunX - 48, sunY + 40, 90, 0, Math.PI * 2);
      ctx.fill();

      // ==================== 2. REALISTIC CLOUDS ====================
      for (const c of cloudsRef.current) {
        c.x -= c.speed;
        if (c.x < -140) {
          c.x = width + 140;
          c.y = 50 + Math.random() * (height * 0.55);
        }
        ctx.save();
        ctx.translate(c.x + shakeX * 0.3, c.y + shakeY * 0.3);
        ctx.scale(c.scale, c.scale);

        // Cloud base shadow
        ctx.fillStyle = `rgba(70, 96, 128, ${c.opacity * 0.32})`;
        ctx.beginPath();
        ctx.ellipse(6, 10, 62, 20, 0, 0, Math.PI * 2);
        ctx.fill();

        const puffs = [
          { dx: 0, dy: 0, r: 28 },
          { dx: 26, dy: -9, r: 33 },
          { dx: 54, dy: 0, r: 27 },
          { dx: 28, dy: 13, r: 27 },
          { dx: 12, dy: -19, r: 21 },
          { dx: 42, dy: -15, r: 23 },
        ];

        // Mid-tone cloud mass
        for (const p of puffs.slice(0, c.layers)) {
          ctx.fillStyle = `rgba(214, 228, 242, ${c.opacity * 0.72})`;
          ctx.beginPath();
          ctx.arc(p.dx + 2, p.dy + 4, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        // Soft lit tops with gradient
        for (const p of puffs.slice(0, c.layers)) {
          const cg = ctx.createRadialGradient(
            p.dx - p.r * 0.3,
            p.dy - p.r * 0.4,
            p.r * 0.15,
            p.dx,
            p.dy,
            p.r
          );
          cg.addColorStop(0, `rgba(255, 255, 255, ${c.opacity})`);
          cg.addColorStop(0.55, `rgba(244, 250, 255, ${c.opacity * 0.9})`);
          cg.addColorStop(1, `rgba(214, 228, 242, ${c.opacity * 0.55})`);
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.arc(p.dx, p.dy, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // ==================== 3. FLYER STATE & PHYSICS ====================
      const flyer = flyerRef.current;

      if (!gameOverRef.current && !flyer.falling) {
        ensureFlyingAudio();
        if (frameCountRef.current % 15 === 0) {
          scoreRef.current += 1;
          setScore(scoreRef.current);
        }
        const bobOffset = Math.sin(frameCountRef.current * 0.06) * 2.5;
        const dx = targetRef.current.x - flyer.x;
        flyer.x += dx * 0.16;
        flyer.y += (targetRef.current.y + bobOffset - flyer.y) * 0.16;
        flyer.leanX += (dx * 0.008 - flyer.leanX) * 0.1;
        flyer.rotation = flyer.leanX;
        flyer.handSwing = Math.sin(frameCountRef.current * 0.08) * 2 + dx * 0.12;
        flyer.legSwing = Math.sin(frameCountRef.current * 0.12) * 4 + dx * 0.2;
      } else if (flyer.falling) {
        flyer.vy += 0.42;
        flyer.y += flyer.vy;
        flyer.rotation += 0.08;
        flyer.handSwing += 0.25;
        flyer.legSwing += 0.18;
        if (flyer.y > height + 90) triggerGameOver();
      }

      const activeBalloons = balloonsRef.current.filter((b) => !b.popped);

      // Compute exact world positions of flyer's left & right hands holding the strings
      const cosR = Math.cos(flyer.rotation);
      const sinR = Math.sin(flyer.rotation);
      const toFlyerWorld = (lx: number, ly: number) => ({
        x: flyer.x + shakeX + lx * cosR - ly * sinR,
        y: flyer.y + shakeY + lx * sinR + ly * cosR,
      });

      const leftHandLocal = { x: -16 + flyer.handSwing * 0.25, y: -32 };
      const rightHandLocal = { x: 16 + flyer.handSwing * 0.25, y: -32 };
      const leftHandWorld = toFlyerWorld(leftHandLocal.x, leftHandLocal.y);
      const rightHandWorld = toFlyerWorld(rightHandLocal.x, rightHandLocal.y);

      const getBalloonPos = (b: Balloon) => {
        const swayX =
          Math.sin(frameCountRef.current * b.swaySpeed + b.swayPhase) * 5;
        const bobY =
          Math.cos(frameCountRef.current * b.swaySpeed * 0.7 + b.swayPhase) * 3;
        return {
          x: flyer.x + b.offsetX + swayX,
          y: flyer.y + b.offsetY + bobY,
        };
      };

      // ==================== 4. SPAWN & UPDATE VILLAINS ====================
      if (!gameOverRef.current && !flyer.falling) {
        spawnTimerRef.current--;
        if (spawnTimerRef.current <= 0) {
          const difficultyBoost = Math.min(3.2, scoreRef.current / 120);
          const type: 'SHAKA' | 'RAKA' = Math.random() < 0.5 ? 'SHAKA' : 'RAKA';
          const fromLeft = Math.random() < 0.35;
          const spawnX = fromLeft ? -70 : width + 70;
          const spawnY = 75 + Math.random() * (height - 150);
          const speed =
            (2.4 + Math.random() * 1.2 + difficultyBoost) * (fromLeft ? 1 : -1);
          const targetBalloonY = flyer.y - 85;
          const travelFrames = Math.max(40, Math.abs((flyer.x - spawnX) / speed));
          const vy = Math.max(
            -2.4,
            Math.min(2.4, (targetBalloonY - spawnY) / travelFrames)
          );

          villainsRef.current.push({
            id: Math.random(),
            type,
            x: spawnX,
            y: spawnY,
            vx: speed,
            vy,
            soundPlayed: false,
            wingPhase: Math.random() * Math.PI * 2,
            trail: [],
            state: 'approach',
            stateTimer: 0,
            throwCooldown: 0,
          });

          // Trigger villain voice on arrival into screen (switches if opposite villain is speaking)
          playVillainVoice(type);

          spawnTimerRef.current = Math.max(
            52,
            130 - Math.floor(scoreRef.current * 0.4) + Math.floor(Math.random() * 45)
          );
        }
      }

      villainsRef.current = villainsRef.current.filter((v) => {
        v.wingPhase += 0.35;
        v.trail.push({ x: v.x, y: v.y, alpha: 0.5 });
        if (v.trail.length > 8) v.trail.shift();
        v.trail.forEach((t) => (t.alpha *= 0.82));

        if (v.state === 'approach') {
          v.x += v.vx;
          v.y += v.vy;

          const isApproaching =
            (v.vx > 0 && v.x < flyer.x) || (v.vx < 0 && v.x > flyer.x);
          if (isApproaching) {
            const desiredY = flyer.y - 85;
            v.vy += (desiredY - v.y) * 0.0022;
            v.vy = Math.max(-2.6, Math.min(2.6, v.vy));
          }

          const distToFlyer = Math.hypot(v.x - flyer.x, v.y - (flyer.y - 50));
          if (
            !v.soundPlayed &&
            distToFlyer <= 280 &&
            !flyer.falling &&
            !gameOverRef.current
          ) {
            v.soundPlayed = true;
            playVillainVoice(v.type);
            addFloatingText(
              v.type === 'SHAKA' ? 'SHAKA!' : 'RAKA!',
              v.x,
              v.y - 46,
              v.type === 'SHAKA' ? '#f87171' : '#c084fc',
              1.1
            );
          }

          if (activeBalloons.length > 0 && distToFlyer < 300) {
            v.state = 'windup';
            v.stateTimer = 22;
            v.vx *= 0.15;
            v.vy *= 0.15;
          }
        } else if (v.state === 'windup') {
          v.stateTimer--;
          v.y += Math.sin(frameCountRef.current * 0.2) * 0.3;

          if (v.stateTimer <= 0 && activeBalloons.length > 0) {
            let best: Balloon | null = null;
            let bestDist = Infinity;
            for (const b of activeBalloons) {
              const pos = getBalloonPos(b);
              const d = Math.hypot(pos.x - v.x, pos.y - v.y);
              if (d < bestDist) {
                bestDist = d;
                best = b;
              }
            }

            if (best) {
              const targetPos = getBalloonPos(best);
              const flyerVx = targetRef.current.x - flyer.x;
              const leadX = targetPos.x + flyerVx * 6;
              const leadY = targetPos.y;

              const dx = leadX - v.x;
              const dy = leadY - v.y;
              const dist = Math.max(1, Math.hypot(dx, dy));
              const pinSpeed = 9 + Math.min(4, scoreRef.current / 150);
              const travelTime = dist / pinSpeed;
              const gravity = 0.18;
              const aimY = dy - 0.5 * gravity * travelTime * travelTime;
              const norm = Math.max(1, Math.hypot(dx, aimY));

              pinsRef.current.push({
                id: Math.random(),
                x: v.x + (v.vx >= 0 ? 24 : -24),
                y: v.y - 6,
                vx: (dx / norm) * pinSpeed,
                vy: (aimY / norm) * pinSpeed,
                rotation: Math.atan2(aimY, dx),
                rotationSpeed: (v.vx >= 0 ? 1 : -1) * 0.25,
                active: true,
                type: v.type,
                trail: [],
              });

              createParticles(
                v.x + (v.vx >= 0 ? 26 : -26),
                v.y - 6,
                '#fef08a',
                5,
                'spark'
              );
            }

            v.state = 'thrown';
            v.stateTimer = 30;
          } else if (activeBalloons.length === 0) {
            v.state = 'retreat';
          }
        } else if (v.state === 'thrown') {
          v.stateTimer--;
          v.x += v.vx * 0.4;
          v.y += v.vy * 0.4;
          if (v.stateTimer <= 0) {
            v.state = 'retreat';
            v.vx =
              v.vx >= 0
                ? Math.max(3, Math.abs(v.vx))
                : -Math.max(3, Math.abs(v.vx));
            v.vy *= 0.5;
          }
        } else if (v.state === 'retreat') {
          v.x += v.vx * 1.3;
          v.y += v.vy * 0.5;
        }

        return v.x > -180 && v.x < width + 180;
      });

      // ==================== 5. UPDATE PINS (MACE PROJECTILES) ====================
      pinsRef.current = pinsRef.current.filter((pin) => {
        pin.x += pin.vx;
        pin.y += pin.vy;
        pin.vy += 0.18;
        pin.rotation += pin.rotationSpeed;

        pin.trail.push({ x: pin.x, y: pin.y, alpha: 0.7 });
        if (pin.trail.length > 6) pin.trail.shift();
        pin.trail.forEach((t) => (t.alpha *= 0.78));

        if (pin.active && !flyer.falling && !gameOverRef.current) {
          for (const b of activeBalloons) {
            const pos = getBalloonPos(b);
            const dist = Math.hypot(pin.x - pos.x, pin.y - pos.y);
            if (dist <= 24) {
              b.popped = true;
              pin.active = false;
              shakeRef.current = 9;

              // Play hit sound when mace bullet hits a balloon
              playHitSound();

              createParticles(pos.x, pos.y, b.color, 18, 'fragment');
              createParticles(pos.x, pos.y, b.highlight, 8, 'spark');
              createParticles(
                pos.x,
                pos.y,
                'rgba(200,200,200,0.6)',
                5,
                'smoke'
              );

              const remainingCount = balloonsRef.current.filter(
                (i) => !i.popped
              ).length;
              const newHealth = Math.round((remainingCount / 3) * 100);
              healthRef.current = newHealth;
              setHealth(newHealth);
              addFloatingText('POP!', pos.x, pos.y - 16, '#fef08a', 1.2);

              if (remainingCount === 0) {
                flyer.falling = true;
                flyer.vy = 1.5;
                stopAllLoopAndVillainAudio();
                playSoundRef.current('md-bhujyam.mp3', 0.9);
                addFloatingText(
                  'ALL BALLOONS GONE!',
                  flyer.x,
                  flyer.y - 65,
                  '#ef4444',
                  1.3
                );
              }
              break;
            }
          }
        }

        return (
          pin.active &&
          pin.x > -60 &&
          pin.x < width + 60 &&
          pin.y > -60 &&
          pin.y < height + 60
        );
      });

      // ==================== 6. DRAW REALISTIC BALLOONS ====================
      if (!flyer.falling) {
        for (const b of balloonsRef.current) {
          if (b.popped) continue;
          const pos = getBalloonPos(b);
          const swayX = pos.x - (flyer.x + b.offsetX);
          const bx = pos.x;
          const by = pos.y;

          const anchorHand =
            b.id === 0
              ? leftHandWorld
              : b.id === 2
              ? rightHandWorld
              : {
                  x: (leftHandWorld.x + rightHandWorld.x) / 2,
                  y: (leftHandWorld.y + rightHandWorld.y) / 2,
                };

          // String shadow
          ctx.strokeStyle = 'rgba(0,0,0,0.22)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(anchorHand.x + 1, anchorHand.y + 1);
          ctx.quadraticCurveTo(
            (anchorHand.x + bx) / 2 + swayX * 0.8 + 1,
            (anchorHand.y + by) / 2 + 1,
            bx + 1,
            by + 28
          );
          ctx.stroke();

          // Realistic string (soft white with subtle sag)
          ctx.strokeStyle = 'rgba(245, 248, 252, 0.92)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(anchorHand.x, anchorHand.y);
          ctx.quadraticCurveTo(
            (anchorHand.x + bx) / 2 + swayX * 0.8,
            (anchorHand.y + by) / 2,
            bx,
            by + 28
          );
          ctx.stroke();

          // Balloon neck / knot (realistic tied rubber)
          ctx.fillStyle = b.shadow;
          ctx.beginPath();
          ctx.moveTo(bx - 4.5, by + 31);
          ctx.quadraticCurveTo(bx - 3, by + 26, bx, by + 25);
          ctx.quadraticCurveTo(bx + 3, by + 26, bx + 4.5, by + 31);
          ctx.closePath();
          ctx.fill();

          // Balloon body with 3D realistic shading
          const balloonGrad = ctx.createRadialGradient(
            bx - 9,
            by - 13,
            3,
            bx,
            by + 4,
            36
          );
          balloonGrad.addColorStop(0, b.highlight);
          balloonGrad.addColorStop(0.28, b.color);
          balloonGrad.addColorStop(0.72, b.shadow);
          balloonGrad.addColorStop(1, b.shadow);
          ctx.fillStyle = balloonGrad;
          ctx.beginPath();
          ctx.ellipse(bx, by, 22, 28, 0, 0, Math.PI * 2);
          ctx.fill();

          // Rim light (right edge)
          const rim = ctx.createLinearGradient(bx + 4, by - 24, bx + 24, by + 20);
          rim.addColorStop(0, 'rgba(255,255,255,0)');
          rim.addColorStop(0.65, 'rgba(255,255,255,0.16)');
          rim.addColorStop(1, 'rgba(255,255,255,0.32)');
          ctx.fillStyle = rim;
          ctx.beginPath();
          ctx.ellipse(bx, by, 22, 28, 0, 0, Math.PI * 2);
          ctx.fill();

          // Subtle inner edge sheen
          ctx.strokeStyle = 'rgba(255,255,255,0.30)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(bx - 1, by - 2, 19, 25, 0, Math.PI * 0.86, Math.PI * 1.72);
          ctx.stroke();

          // Main specular highlight (glossy)
          const spec = ctx.createRadialGradient(
            bx - 9,
            by - 13,
            1,
            bx - 9,
            by - 13,
            9
          );
          spec.addColorStop(0, 'rgba(255,255,255,0.95)');
          spec.addColorStop(0.5, 'rgba(255,255,255,0.45)');
          spec.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = spec;
          ctx.beginPath();
          ctx.ellipse(bx - 9, by - 13, 6.5, 9.5, -0.4, 0, Math.PI * 2);
          ctx.fill();

          // Secondary small highlight
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.beginPath();
          ctx.ellipse(bx - 5, by - 8, 2.4, 3.8, -0.4, 0, Math.PI * 2);
          ctx.fill();

          // Bottom bounce light
          ctx.fillStyle = 'rgba(255,255,255,0.10)';
          ctx.beginPath();
          ctx.ellipse(bx + 4, by + 18, 10, 5, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // ==================== 7. DRAW REALISTIC FLYER ====================
      ctx.save();
      ctx.translate(flyer.x + shakeX, flyer.y + shakeY);
      ctx.rotate(flyer.rotation);

      const legSwing = flyer.legSwing;
      const handSwing = flyer.handSwing;

      // Legs with realistic shading
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#0b1220';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(-8 + legSwing, 31);
      ctx.stroke();
      const legGradL = ctx.createLinearGradient(-12, 12, -2, 31);
      legGradL.addColorStop(0, '#475569');
      legGradL.addColorStop(1, '#1e293b');
      ctx.strokeStyle = legGradL;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(-8 + legSwing, 31);
      ctx.stroke();

      ctx.strokeStyle = '#0b1220';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(6, 12);
      ctx.lineTo(8 - legSwing, 31);
      ctx.stroke();
      const legGradR = ctx.createLinearGradient(2, 12, 12, 31);
      legGradR.addColorStop(0, '#475569');
      legGradR.addColorStop(1, '#1e293b');
      ctx.strokeStyle = legGradR;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(6, 12);
      ctx.lineTo(8 - legSwing, 31);
      ctx.stroke();

      const drawShoe = (sx: number, sy: number, flip: boolean) => {
        const w = flip ? -11 : 11;
        const shoeGrad = ctx.createLinearGradient(sx, sy, sx + w, sy + 6);
        shoeGrad.addColorStop(0, '#ef4444');
        shoeGrad.addColorStop(0.6, '#b91c1c');
        shoeGrad.addColorStop(1, '#6f1010');
        ctx.fillStyle = shoeGrad;
        ctx.beginPath();
        ctx.roundRect(sx + (flip ? -2 : -9), sy - 1, 11, 6.5, 3);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.fillStyle = '#fef2f2';
        ctx.beginPath();
        ctx.roundRect(sx + (flip ? -2 : -9), sy + 3.4, 11, 2.2, 1);
        ctx.fill();
      };
      drawShoe(-8 + legSwing, 30, true);
      drawShoe(8 - legSwing, 30, false);

      // Torso with fabric-like shading
      const torsoGrad = ctx.createLinearGradient(-15, -20, 15, 16);
      torsoGrad.addColorStop(0, '#fdba74');
      torsoGrad.addColorStop(0.35, '#fb923c');
      torsoGrad.addColorStop(0.75, '#ea580c');
      torsoGrad.addColorStop(1, '#9a3412');
      ctx.fillStyle = torsoGrad;
      ctx.beginPath();
      ctx.roundRect(-14, -18, 28, 32, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.8)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Torso highlight
      const torsoHi = ctx.createLinearGradient(-14, -18, -4, -2);
      torsoHi.addColorStop(0, 'rgba(255,255,255,0.32)');
      torsoHi.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = torsoHi;
      ctx.beginPath();
      ctx.roundRect(-13, -17, 12, 18, 7);
      ctx.fill();

      // Belt
      ctx.fillStyle = '#431407';
      ctx.beginPath();
      ctx.roundRect(-14, 6, 28, 4.5, 1.5);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.roundRect(-3, 6.5, 6, 3.5, 1);
      ctx.fill();

      // Draw arms + gripping hands holding balloon strings
      const drawArmAndGrippingHand = (
        shoulderX: number,
        shoulderY: number,
        elbowX: number,
        elbowY: number,
        handX: number,
        handY: number,
        side: 'left' | 'right',
        isHoldingString: boolean
      ) => {
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 7.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(shoulderX, shoulderY + 1);
        ctx.quadraticCurveTo(elbowX, elbowY + 1, handX, handY + 1);
        ctx.stroke();

        ctx.strokeStyle = '#c2410c';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(shoulderX, shoulderY);
        ctx.quadraticCurveTo(elbowX, elbowY, handX, handY);
        ctx.stroke();

        ctx.strokeStyle = '#fdba74';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(shoulderX, shoulderY - 1.2);
        ctx.quadraticCurveTo(elbowX, elbowY - 1.2, handX, handY);
        ctx.stroke();

        if (isHoldingString) {
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(handX, handY + 4);
          ctx.quadraticCurveTo(
            handX + (side === 'left' ? -3 : 3),
            handY + 10,
            handX + (side === 'left' ? -1 : 1),
            handY + 14
          );
          ctx.stroke();
        }

        // Realistic hand shading
        const handGrad = ctx.createRadialGradient(
          handX - 2.5,
          handY - 2.5,
          1,
          handX,
          handY,
          8.5
        );
        handGrad.addColorStop(0, '#fff1e0');
        handGrad.addColorStop(0.45, '#fed7aa');
        handGrad.addColorStop(0.85, '#fdba74');
        handGrad.addColorStop(1, '#c2410c');
        ctx.fillStyle = handGrad;
        ctx.beginPath();
        ctx.ellipse(handX, handY, 6, 6.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(120, 53, 15, 0.75)';
        ctx.lineWidth = 1;
        ctx.stroke();

        for (let f = 0; f < 4; f++) {
          const fy = handY - 3.6 + f * 2.5;
          ctx.fillStyle = '#fed7aa';
          ctx.beginPath();
          ctx.ellipse(
            handX + (side === 'left' ? 1.5 : -1.5),
            fy,
            3.8,
            1.6,
            0,
            0,
            Math.PI * 2
          );
          ctx.fill();
          ctx.strokeStyle = 'rgba(120, 53, 15, 0.6)';
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }

        ctx.fillStyle = '#fdba74';
        ctx.beginPath();
        ctx.ellipse(
          handX + (side === 'left' ? -3.5 : 3.5),
          handY - 1.5,
          3.2,
          2,
          side === 'left' ? -0.4 : 0.4,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.strokeStyle = 'rgba(120, 53, 15, 0.6)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      };

      const hasBalloons = !flyer.falling && activeBalloons.length > 0;
      if (!flyer.falling) {
        drawArmAndGrippingHand(
          -13,
          -12,
          -22,
          -20,
          leftHandLocal.x,
          leftHandLocal.y,
          'left',
          hasBalloons
        );
        drawArmAndGrippingHand(
          13,
          -12,
          22,
          -20,
          rightHandLocal.x,
          rightHandLocal.y,
          'right',
          hasBalloons
        );
      } else {
        drawArmAndGrippingHand(
          -12,
          -10,
          -20,
          -16,
          -26 - handSwing * 0.5,
          -22 + handSwing,
          'left',
          false
        );
        drawArmAndGrippingHand(
          12,
          -10,
          20,
          -16,
          26 + handSwing * 0.5,
          -22 - handSwing,
          'right',
          false
        );
      }

      // Flyer Head
      drawFaceSprite(imgFlyerRef.current, 0, -34, 46, '#fed7aa');
      ctx.restore();

      // ==================== 8. DRAW MACE BULLETS (PROJECTILES) ====================
      for (const pin of pinsRef.current) {
        // Realistic motion trail with fading smoke puffs
        for (let i = 0; i < pin.trail.length; i++) {
          const t = pin.trail[i];
          const prog = i / pin.trail.length;
          const trailColor =
            pin.type === 'SHAKA'
              ? `rgba(248, 113, 113, ${t.alpha * 0.42})`
              : `rgba(192, 132, 252, ${t.alpha * 0.42})`;
          ctx.fillStyle = trailColor;
          ctx.beginPath();
          ctx.arc(t.x, t.y, 2.5 + prog * 3.5, 0, Math.PI * 2);
          ctx.fill();

          // smoky inner trail
          ctx.fillStyle = `rgba(40, 40, 40, ${t.alpha * 0.22})`;
          ctx.beginPath();
          ctx.arc(t.x, t.y, 1.8 + prog * 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        ctx.translate(pin.x, pin.y);
        ctx.rotate(pin.rotation);

        // --- MACE BALL (spiked flail head) ---
        // Shadow under head
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.arc(2, 3, 9, 0, Math.PI * 2);
        ctx.fill();

        // Spikes radiating from the mace ball
        const spikeCount = 10;
        for (let s = 0; s < spikeCount; s++) {
          const ang = (s / spikeCount) * Math.PI * 2 + frameCountRef.current * 0.08;
          const baseR = 6;
          const tipR = 12.5;
          const bx1 = Math.cos(ang - 0.22) * baseR;
          const by1 = Math.sin(ang - 0.22) * baseR;
          const bx2 = Math.cos(ang + 0.22) * baseR;
          const by2 = Math.sin(ang + 0.22) * baseR;
          const tx = Math.cos(ang) * tipR;
          const ty = Math.sin(ang) * tipR;

          const spikeGrad = ctx.createLinearGradient(bx1, by1, tx, ty);
          if (pin.type === 'SHAKA') {
            spikeGrad.addColorStop(0, '#b0b8c4');
            spikeGrad.addColorStop(0.6, '#e2e8f0');
            spikeGrad.addColorStop(1, '#f8fafc');
          } else {
            spikeGrad.addColorStop(0, '#8a6fc0');
            spikeGrad.addColorStop(0.6, '#c4b5fd');
            spikeGrad.addColorStop(1, '#ede9fe');
          }
          ctx.fillStyle = spikeGrad;
          ctx.beginPath();
          ctx.moveTo(bx1, by1);
          ctx.lineTo(tx, ty);
          ctx.lineTo(bx2, by2);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(30, 30, 40, 0.55)';
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }

        // Mace ball core (dark metal sphere with specular highlight)
        const ballGrad = ctx.createRadialGradient(-2.5, -2.5, 1, 0, 0, 9);
        if (pin.type === 'SHAKA') {
          ballGrad.addColorStop(0, '#94a3b8');
          ballGrad.addColorStop(0.45, '#475569');
          ballGrad.addColorStop(1, '#0f172a');
        } else {
          ballGrad.addColorStop(0, '#a78bfa');
          ballGrad.addColorStop(0.45, '#5b21b6');
          ballGrad.addColorStop(1, '#1e0a2e');
        }
        ctx.fillStyle = ballGrad;
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Glossy specular dot
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.ellipse(-2.6, -2.8, 2.2, 2.8, -0.4, 0, Math.PI * 2);
        ctx.fill();

        // Red hot core when matching villain accent
        ctx.fillStyle =
          pin.type === 'SHAKA'
            ? 'rgba(239, 68, 68, 0.85)'
            : 'rgba(168, 85, 247, 0.85)';
        ctx.beginPath();
        ctx.arc(0.5, 0.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(254, 240, 138, 0.9)';
        ctx.beginPath();
        ctx.arc(0.5, 0.5, 1, 0, Math.PI * 2);
        ctx.fill();

        // Short chain link behind ball (mace handle feel)
        ctx.strokeStyle =
          pin.type === 'SHAKA'
            ? 'rgba(100, 116, 139, 0.9)'
            : 'rgba(124, 58, 237, 0.9)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.lineTo(-14, 0);
        ctx.stroke();
        ctx.fillStyle = 'rgba(203, 213, 225, 0.95)';
        ctx.beginPath();
        ctx.arc(-14, 0, 2, 0, Math.PI * 2);
        ctx.fill();

        // Small motion streak
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-16, -2);
        ctx.lineTo(-8, -2);
        ctx.stroke();

        ctx.restore();
      }

      // ==================== 9. DRAW VILLAINS FLYING ON JHAADU (REALISTIC) ====================
      for (const v of villainsRef.current) {
        const dir = v.vx >= 0 ? 1 : -1;

        for (let i = 0; i < v.trail.length; i++) {
          const t = v.trail[i];
          ctx.fillStyle =
            v.type === 'SHAKA'
              ? `rgba(250, 204, 21, ${t.alpha * 0.25})`
              : `rgba(192, 132, 252, ${t.alpha * 0.28})`;
          ctx.beginPath();
          ctx.arc(t.x - dir * 32, t.y + 14, 6 * (i / v.trail.length), 0, Math.PI * 2);
          ctx.fill();
        }

        if (v.state === 'windup') {
          const pulse = 0.5 + Math.sin(frameCountRef.current * 0.6) * 0.5;
          ctx.fillStyle =
            v.type === 'SHAKA'
              ? `rgba(248, 113, 113, ${0.15 + pulse * 0.15})`
              : `rgba(192, 132, 252, ${0.15 + pulse * 0.15})`;
          ctx.beginPath();
          ctx.arc(v.x, v.y, 34 + pulse * 6, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        ctx.translate(v.x + shakeX * 0.5, v.y + shakeY * 0.5);

        const broomTilt = dir * -0.08 + Math.sin(v.wingPhase * 0.5) * 0.03;
        ctx.save();
        ctx.rotate(broomTilt);

        // --- JHAADU (FLYING BROOMSTICK) REALISTIC ---
        const broomY = 14;
        const stickStartX = -dir * 34;
        const stickEndX = dir * 36;

        // Broomstick cast shadow
        ctx.strokeStyle = 'rgba(0,0,0,0.22)';
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(stickStartX + 2, broomY + 3);
        ctx.lineTo(stickEndX + 2, broomY + 1);
        ctx.stroke();

        // Wooden pole with realistic grain
        const woodGrad = ctx.createLinearGradient(0, broomY - 3.5, 0, broomY + 3.5);
        woodGrad.addColorStop(0, '#d97706');
        woodGrad.addColorStop(0.3, '#b45309');
        woodGrad.addColorStop(0.7, '#78350f');
        woodGrad.addColorStop(1, '#3f1a05');
        ctx.strokeStyle = woodGrad;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(stickStartX, broomY);
        ctx.lineTo(stickEndX, broomY - 2);
        ctx.stroke();

        // Wood highlight
        ctx.strokeStyle = 'rgba(253, 186, 116, 0.45)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(stickStartX + dir * 4, broomY - 1.4);
        ctx.lineTo(stickEndX - dir * 3, broomY - 3.4);
        ctx.stroke();

        // Bristles with layered realistic shading
        const bristleBaseX = -dir * 30;
        const bristleTipX = -dir * 66;
        const bristleFlutter = Math.sin(v.wingPhase) * 2.2;

        ctx.fillStyle = '#854d0e';
        ctx.beginPath();
        ctx.moveTo(bristleBaseX, broomY - 4);
        ctx.lineTo(bristleTipX, broomY - 13 + bristleFlutter);
        ctx.lineTo(bristleTipX - dir * 4, broomY + bristleFlutter * 0.5);
        ctx.lineTo(bristleTipX, broomY + 13 - bristleFlutter);
        ctx.lineTo(bristleBaseX, broomY + 4);
        ctx.closePath();
        ctx.fill();

        const strawGrad = ctx.createLinearGradient(
          bristleBaseX,
          broomY,
          bristleTipX,
          broomY
        );
        strawGrad.addColorStop(0, '#a16207');
        strawGrad.addColorStop(0.5, '#eab308');
        strawGrad.addColorStop(0.85, '#fde047');
        strawGrad.addColorStop(1, '#fef9c3');
        ctx.fillStyle = strawGrad;
        ctx.beginPath();
        ctx.moveTo(bristleBaseX, broomY - 3);
        ctx.lineTo(bristleTipX + dir * 2, broomY - 10 + bristleFlutter);
        ctx.lineTo(bristleTipX - dir * 2, broomY + 10 - bristleFlutter);
        ctx.lineTo(bristleBaseX, broomY + 3);
        ctx.closePath();
        ctx.fill();

        // Individual straw strands with finer detail
        ctx.strokeStyle = 'rgba(113, 63, 18, 0.9)';
        ctx.lineWidth = 0.9;
        for (let s = -7; s <= 7; s += 2.5) {
          ctx.beginPath();
          ctx.moveTo(bristleBaseX, broomY + s * 0.35);
          ctx.lineTo(
            bristleTipX,
            broomY + s * 1.3 + (s > 0 ? -bristleFlutter : bristleFlutter) * 0.5
          );
          ctx.stroke();
        }
        // Straw highlights
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.7)';
        ctx.lineWidth = 0.7;
        for (let s = -5; s <= 5; s += 5) {
          ctx.beginPath();
          ctx.moveTo(bristleBaseX + dir * 2, broomY + s * 0.35);
          ctx.lineTo(bristleTipX + dir * 3, broomY + s * 1.25);
          ctx.stroke();
        }

        // Red twine binding
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(
          Math.min(bristleBaseX, bristleBaseX - dir * 7),
          broomY - 4.5,
          7,
          9
        );
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.fillRect(
          Math.min(bristleBaseX, bristleBaseX - dir * 7),
          broomY - 4.5,
          7,
          2
        );
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 1.3;
        for (let b = 0; b < 3; b++) {
          const bx = bristleBaseX - dir * (1.5 + b * 2.2);
          ctx.beginPath();
          ctx.moveTo(bx, broomY - 4.5);
          ctx.lineTo(bx, broomY + 4.5);
          ctx.stroke();
        }

        ctx.restore();

        // --- VILLAIN BODY SITTING ON JHAADU (REALISTIC SHADING) ---
        const capeFlap = Math.sin(v.wingPhase) * 7;
        const capeGrad = ctx.createLinearGradient(-dir * 10, -15, -dir * 38, 12);
        if (v.type === 'SHAKA') {
          capeGrad.addColorStop(0, '#991b1b');
          capeGrad.addColorStop(0.5, '#7f1d1d');
          capeGrad.addColorStop(1, '#450a0a');
        } else {
          capeGrad.addColorStop(0, '#6d28d9');
          capeGrad.addColorStop(0.5, '#4c1d95');
          capeGrad.addColorStop(1, '#2e1065');
        }
        ctx.fillStyle = capeGrad;
        ctx.beginPath();
        ctx.moveTo(-dir * 8, -12);
        ctx.quadraticCurveTo(
          -dir * 26,
          -8 + capeFlap,
          -dir * 38,
          -2 + capeFlap * 0.5
        );
        ctx.quadraticCurveTo(-dir * 26, 6 + capeFlap * 0.5, -dir * 8, 10);
        ctx.closePath();
        ctx.fill();

        // Torso
        const bodyGrad = ctx.createLinearGradient(-12, -14, 12, 12);
        if (v.type === 'SHAKA') {
          bodyGrad.addColorStop(0, '#4b5563');
          bodyGrad.addColorStop(0.5, '#1f2937');
          bodyGrad.addColorStop(1, '#0b0f17');
        } else {
          bodyGrad.addColorStop(0, '#6d28d9');
          bodyGrad.addColorStop(0.5, '#3b0f60');
          bodyGrad.addColorStop(1, '#1e0a2e');
        }
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.roundRect(-12, -14, 24, 24, 6);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Chest highlight
        const chestHi = ctx.createLinearGradient(-12, -14, -2, -2);
        chestHi.addColorStop(0, 'rgba(255,255,255,0.22)');
        chestHi.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = chestHi;
        ctx.beginPath();
        ctx.roundRect(-11, -13, 10, 14, 5);
        ctx.fill();

        // Leg
        ctx.strokeStyle = '#0b1220';
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(dir * 2, 8);
        ctx.lineTo(dir * 6, 17);
        ctx.lineTo(dir * 1, 22);
        ctx.stroke();

        // Boot with highlight
        const bootGrad = ctx.createLinearGradient(0, 20, 0, 25);
        bootGrad.addColorStop(0, '#ef4444');
        bootGrad.addColorStop(1, '#7f1d1d');
        ctx.fillStyle = bootGrad;
        ctx.beginPath();
        ctx.roundRect(dir > 0 ? -1 : -7, 20, 8, 4.5, 2);
        ctx.fill();

        // Off-hand gripping broomstick
        ctx.strokeStyle = '#9ca3af';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(dir * 6, -4);
        ctx.lineTo(dir * 15, 11);
        ctx.stroke();
        const gripGrad = ctx.createRadialGradient(
          dir * 15 - 1.5,
          10 - 1.5,
          0.5,
          dir * 15,
          11,
          5
        );
        if (v.type === 'SHAKA') {
          gripGrad.addColorStop(0, '#a8a29e');
          gripGrad.addColorStop(1, '#57534e');
        } else {
          gripGrad.addColorStop(0, '#a78bfa');
          gripGrad.addColorStop(1, '#5b21b6');
        }
        ctx.fillStyle = gripGrad;
        ctx.beginPath();
        ctx.arc(dir * 15, 11, 4, 0, Math.PI * 2);
        ctx.fill();

        // Villain head sprite
        const sprite =
          v.type === 'SHAKA' ? imgShakaRef.current : imgRakaRef.current;
        drawFaceSprite(
          sprite,
          0,
          -26,
          44,
          v.type === 'SHAKA' ? '#ef4444' : '#a855f7'
        );

        // Throwing arm
        const holdingPin = v.state === 'approach' || v.state === 'windup';
        const armLen =
          v.state === 'windup'
            ? 28 - (22 - v.stateTimer) * 0.4
            : v.state === 'thrown'
            ? 32
            : 23;

        ctx.strokeStyle = '#d1d5db';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(dir * 8, -6);
        ctx.lineTo(dir * armLen, -8);
        ctx.stroke();
        ctx.strokeStyle = '#f3f4f6';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(dir * 8, -7);
        ctx.lineTo(dir * armLen, -9);
        ctx.stroke();

        // Fist
        const fistGrad = ctx.createRadialGradient(
          dir * armLen - 1.5,
          -9.5,
          0.5,
          dir * armLen,
          -8,
          5.5
        );
        if (v.type === 'SHAKA') {
          fistGrad.addColorStop(0, '#a8a29e');
          fistGrad.addColorStop(1, '#57534e');
        } else {
          fistGrad.addColorStop(0, '#a78bfa');
          fistGrad.addColorStop(1, '#5b21b6');
        }
        ctx.fillStyle = fistGrad;
        ctx.beginPath();
        ctx.arc(dir * armLen, -8, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        if (holdingPin) {
          // Held mace ball ready to throw (matches the new mace bullet design)
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.beginPath();
          ctx.arc(dir * (armLen + 10) + 1, -8 + 1.5, 6.5, 0, Math.PI * 2);
          ctx.fill();

          for (let s = 0; s < 8; s++) {
            const ang = (s / 8) * Math.PI * 2;
            const cxm = dir * (armLen + 10);
            const baseR = 4.8;
            const tipR = 9.5;
            ctx.fillStyle =
              v.type === 'SHAKA' ? '#e2e8f0' : '#ede9fe';
            ctx.beginPath();
            ctx.moveTo(
              cxm + Math.cos(ang - 0.25) * baseR,
              -8 + Math.sin(ang - 0.25) * baseR
            );
            ctx.lineTo(cxm + Math.cos(ang) * tipR, -8 + Math.sin(ang) * tipR);
            ctx.lineTo(
              cxm + Math.cos(ang + 0.25) * baseR,
              -8 + Math.sin(ang + 0.25) * baseR
            );
            ctx.closePath();
            ctx.fill();
          }

          const heldGrad = ctx.createRadialGradient(
            dir * (armLen + 10) - 2,
            -10,
            0.5,
            dir * (armLen + 10),
            -8,
            6.5
          );
          if (v.type === 'SHAKA') {
            heldGrad.addColorStop(0, '#94a3b8');
            heldGrad.addColorStop(0.5, '#475569');
            heldGrad.addColorStop(1, '#0f172a');
          } else {
            heldGrad.addColorStop(0, '#a78bfa');
            heldGrad.addColorStop(0.5, '#5b21b6');
            heldGrad.addColorStop(1, '#1e0a2e');
          }
          ctx.fillStyle = heldGrad;
          ctx.beginPath();
          ctx.arc(dir * (armLen + 10), -8, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath();
          ctx.ellipse(dir * (armLen + 10) - 1.8, -9.5, 1.6, 2, -0.4, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }

      // ==================== 10. PARTICLES & FLOATING TEXT ====================
      particlesRef.current = particlesRef.current.filter((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= 0.98;
        p.life--;

        const alpha = Math.max(0, p.life / p.maxLife);
        if (p.type === 'smoke') {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha * 0.4;
          ctx.beginPath();
          ctx.arc(
            p.x,
            p.y,
            p.size * 2.5 * (1 + (1 - alpha) * 2),
            0,
            Math.PI * 2
          );
          ctx.fill();
        } else if (p.type === 'fragment') {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.life * 0.2);
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
          ctx.restore();
        } else {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        return p.life > 0;
      });

      floatingTextsRef.current = floatingTextsRef.current.filter((ft) => {
        ft.y += ft.vy;
        ft.vy *= 0.97;
        ft.life--;
        const alpha = Math.max(0, ft.life / ft.maxLife);
        const scaleProgress = Math.min(1, (ft.maxLife - ft.life) / 6 + 0.5);

        ctx.save();
        ctx.translate(ft.x, ft.y);
        ctx.scale(ft.scale * scaleProgress, ft.scale * scaleProgress);
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.globalAlpha = alpha;
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ft.text, 1, 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, 0, 0);
        ctx.restore();
        ctx.globalAlpha = 1;
        return ft.life > 0;
      });
    },
    [
      ensureFlyingAudio,
      playVillainVoice,
      stopAllLoopAndVillainAudio,
      triggerGameOver,
      playHitSound,
    ]
  );

  return (
    <GameShell
      mediaBase={MEDIA_BASE}
      score={score}
      initialScore={INITIAL_SCORE}
      health={health}
      gameOver={gameOver}
      gameOverTitle="All Balloons Popped!"
      gameOverMessage={
        <>
          Shaka &amp; Raka popped all 3 balloons! Final Score:{' '}
          <span className="font-bold text-yellow-400">{score}</span>
        </>
      }
      canvasCursorClass="cursor-pointer"
      onReset={resetGame}
      onExit={onExit}
      onDimensionsChange={handleDimensionsChange}
      onMuteChange={handleMuteChange}
      renderCanvas={renderCanvas}
      onPointerMoveCanvas={handlePointerMove}
      onPointerDownCanvas={handlePointerDown}
      registerSoundPlayer={(fn) => {
        playSoundRef.current = fn;
      }}
      footerHint={
        <>
          <span>
            Move cursor or Arrow/WASD keys to dodge Shaka &amp; Raka&apos;s thrown mace balls • Protect your 3 balloons! • Tap
          </span>
          <FaExpand className="text-slate-200 inline" />
          <span>for fullscreen</span>
        </>
      }
    />
  );
}