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

      const fileName = type === 'SHAKA' ? 'saka.mp3' : 'raka.mp3';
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
      const audio = new Audio(`${MEDIA_BASE}/flying.mp3`);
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

  useEffect(() => {
    const loadImg = (fileName: string) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = `${MEDIA_BASE}/${fileName}`;
      return img;
    };
    imgFlyerRef.current = loadImg('flyer.png');
    imgShakaRef.current = loadImg('shaka.png');
    imgRakaRef.current = loadImg('raka.png');

    const loadAudio = (fileName: string) => {
      const audio = new Audio(`${MEDIA_BASE}/${fileName}`);
      audio.preload = 'auto';
      return audio;
    };
    preloadedSakaRef.current = loadAudio('saka.mp3');
    preloadedRakaRef.current = loadAudio('raka.mp3');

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

      // ==================== 1. SKY & ATMOSPHERE ====================
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, '#0c4a6e');
      skyGrad.addColorStop(0.35, '#0369a1');
      skyGrad.addColorStop(0.65, '#38bdf8');
      skyGrad.addColorStop(1, '#bae6fd');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      const sunX = width - 85;
      const sunY = 72;
      for (let i = 4; i >= 1; i--) {
        const glow = ctx.createRadialGradient(
          sunX,
          sunY,
          i * 8,
          sunX,
          sunY,
          i * 32
        );
        glow.addColorStop(0, `rgba(254, 240, 138, ${0.12 / i})`);
        glow.addColorStop(0.5, `rgba(253, 224, 71, ${0.06 / i})`);
        glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(sunX, sunY, i * 32, 0, Math.PI * 2);
        ctx.fill();
      }
      const sunBody = ctx.createRadialGradient(
        sunX - 6,
        sunY - 6,
        2,
        sunX,
        sunY,
        26
      );
      sunBody.addColorStop(0, '#fffbeb');
      sunBody.addColorStop(0.6, '#fef08a');
      sunBody.addColorStop(1, '#facc15');
      ctx.fillStyle = sunBody;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 24, 0, Math.PI * 2);
      ctx.fill();

      // ==================== 2. CLOUDS ====================
      for (const c of cloudsRef.current) {
        c.x -= c.speed;
        if (c.x < -140) {
          c.x = width + 140;
          c.y = 50 + Math.random() * (height * 0.55);
        }
        ctx.save();
        ctx.translate(c.x + shakeX * 0.3, c.y + shakeY * 0.3);
        ctx.scale(c.scale, c.scale);
        ctx.fillStyle = `rgba(100, 130, 160, ${c.opacity * 0.25})`;
        ctx.beginPath();
        ctx.ellipse(4, 6, 58, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        const puffs = [
          { dx: 0, dy: 0, r: 28 },
          { dx: 26, dy: -8, r: 32 },
          { dx: 54, dy: 0, r: 26 },
          { dx: 28, dy: 12, r: 26 },
          { dx: 12, dy: -18, r: 20 },
          { dx: 42, dy: -14, r: 22 },
        ];
        for (const p of puffs.slice(0, c.layers)) {
          ctx.fillStyle = `rgba(220, 235, 250, ${c.opacity * 0.6})`;
          ctx.beginPath();
          ctx.arc(p.dx + 2, p.dy + 3, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        for (const p of puffs.slice(0, c.layers)) {
          ctx.fillStyle = `rgba(255, 255, 255, ${c.opacity})`;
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

      // ==================== 5. UPDATE PINS (PROJECTILES) ====================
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
                playSoundRef.current('falling.mp3', 0.9);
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

      // ==================== 6. DRAW BALLOONS & STRINGS HELD IN HANDS ====================
      if (!flyer.falling) {
        for (const b of balloonsRef.current) {
          if (b.popped) continue;
          const pos = getBalloonPos(b);
          const swayX = pos.x - (flyer.x + b.offsetX);
          const bx = pos.x;
          const by = pos.y;

          // Left balloon held in left hand, right balloon in right hand, center balloon tied across both hands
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
          ctx.strokeStyle = 'rgba(0,0,0,0.18)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(anchorHand.x + 1, anchorHand.y + 1);
          ctx.quadraticCurveTo(
            (anchorHand.x + bx) / 2 + swayX * 0.8 + 1,
            (anchorHand.y + by) / 2 + 1,
            bx + 1,
            by + 25
          );
          ctx.stroke();

          // String line directly into flyer's gripping hand
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(anchorHand.x, anchorHand.y);
          ctx.quadraticCurveTo(
            (anchorHand.x + bx) / 2 + swayX * 0.8,
            (anchorHand.y + by) / 2,
            bx,
            by + 25
          );
          ctx.stroke();

          // Balloon neck/knot
          ctx.fillStyle = b.shadow;
          ctx.beginPath();
          ctx.moveTo(bx - 4, by + 28);
          ctx.lineTo(bx + 4, by + 28);
          ctx.lineTo(bx, by + 23);
          ctx.closePath();
          ctx.fill();

          // Balloon body
          const balloonGrad = ctx.createRadialGradient(
            bx - 7,
            by - 10,
            2,
            bx,
            by,
            30
          );
          balloonGrad.addColorStop(0, b.highlight);
          balloonGrad.addColorStop(0.35, b.color);
          balloonGrad.addColorStop(1, b.shadow);
          ctx.fillStyle = balloonGrad;
          ctx.beginPath();
          ctx.ellipse(bx, by, 21, 27, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(bx - 1, by - 2, 18, 24, 0, Math.PI * 0.9, Math.PI * 1.7);
          ctx.stroke();

          ctx.fillStyle = 'rgba(255,255,255,0.7)';
          ctx.beginPath();
          ctx.ellipse(bx - 8, by - 10, 4, 7.5, -0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.4)';
          ctx.beginPath();
          ctx.ellipse(bx - 6, by - 8, 2, 3.5, -0.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // ==================== 7. DRAW FLYER ====================
      ctx.save();
      ctx.translate(flyer.x + shakeX, flyer.y + shakeY);
      ctx.rotate(flyer.rotation);

      const legSwing = flyer.legSwing;
      const handSwing = flyer.handSwing;

      // Legs
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(-8 + legSwing, 31);
      ctx.stroke();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(-8 + legSwing, 31);
      ctx.stroke();

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(6, 12);
      ctx.lineTo(8 - legSwing, 31);
      ctx.stroke();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(6, 12);
      ctx.lineTo(8 - legSwing, 31);
      ctx.stroke();

      const drawShoe = (sx: number, sy: number, flip: boolean) => {
        const w = flip ? -11 : 11;
        const shoeGrad = ctx.createLinearGradient(sx, sy, sx + w, sy + 6);
        shoeGrad.addColorStop(0, '#dc2626');
        shoeGrad.addColorStop(1, '#7f1d1d');
        ctx.fillStyle = shoeGrad;
        ctx.beginPath();
        ctx.roundRect(sx + (flip ? -2 : -9), sy - 1, 11, 6, 2.5);
        ctx.fill();
        ctx.fillStyle = '#fef2f2';
        ctx.beginPath();
        ctx.roundRect(sx + (flip ? -2 : -9), sy + 3, 11, 2, 1);
        ctx.fill();
      };
      drawShoe(-8 + legSwing, 30, true);
      drawShoe(8 - legSwing, 30, false);

      // Torso
      const torsoGrad = ctx.createLinearGradient(-14, -18, 14, 14);
      torsoGrad.addColorStop(0, '#fb923c');
      torsoGrad.addColorStop(0.5, '#f97316');
      torsoGrad.addColorStop(1, '#c2410c');
      ctx.fillStyle = torsoGrad;
      ctx.beginPath();
      ctx.roundRect(-14, -18, 28, 32, 7);
      ctx.fill();
      ctx.strokeStyle = '#9a3412';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.roundRect(-14, 6, 28, 4, 1);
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
        // Upper & lower arm sleeve
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(shoulderX, shoulderY);
        ctx.quadraticCurveTo(elbowX, elbowY, handX, handY);
        ctx.stroke();

        ctx.strokeStyle = '#fdba74';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(shoulderX, shoulderY - 1);
        ctx.quadraticCurveTo(elbowX, elbowY - 1, handX, handY);
        ctx.stroke();

        // String loop tail dangling slightly below hand when holding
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

        // Palm / Fist
        const handGrad = ctx.createRadialGradient(
          handX - 2,
          handY - 2,
          1,
          handX,
          handY,
          8
        );
        handGrad.addColorStop(0, '#fed7aa');
        handGrad.addColorStop(0.7, '#fdba74');
        handGrad.addColorStop(1, '#c2410c');
        ctx.fillStyle = handGrad;
        ctx.beginPath();
        ctx.ellipse(handX, handY, 6, 6.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#9a3412';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Wrapped fingers gripping the string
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
          ctx.strokeStyle = '#9a3412';
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }

        // Thumb locked over fingers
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
        ctx.strokeStyle = '#9a3412';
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

      // ==================== 8. DRAW PINS (THROWN PROJECTILES) ====================
      for (const pin of pinsRef.current) {
        for (let i = 0; i < pin.trail.length; i++) {
          const t = pin.trail[i];
          const prog = i / pin.trail.length;
          ctx.fillStyle =
            pin.type === 'SHAKA'
              ? `rgba(248, 113, 113, ${t.alpha * 0.4})`
              : `rgba(192, 132, 252, ${t.alpha * 0.4})`;
          ctx.beginPath();
          ctx.arc(t.x, t.y, 3 + prog * 3, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        ctx.translate(pin.x, pin.y);
        ctx.rotate(pin.rotation);

        const needleGrad = ctx.createLinearGradient(-18, 0, 18, 0);
        needleGrad.addColorStop(0, '#64748b');
        needleGrad.addColorStop(0.5, '#f8fafc');
        needleGrad.addColorStop(1, '#cbd5e1');
        ctx.strokeStyle = needleGrad;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(14, 0);
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(14, -1.6);
        ctx.lineTo(14, 1.6);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(-14, 0, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fca5a5';
        ctx.beginPath();
        ctx.arc(-15, -1, 1.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(254, 240, 138, 0.9)';
        ctx.beginPath();
        ctx.arc(16, 0, 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // ==================== 9. DRAW VILLAINS FLYING ON JHAADU ====================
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

        // --- JHAADU (FLYING BROOMSTICK) ---
        const broomY = 14;
        const stickStartX = -dir * 34;
        const stickEndX = dir * 36;

        // Wooden pole shadow & main shaft
        const woodGrad = ctx.createLinearGradient(0, broomY - 3, 0, broomY + 3);
        woodGrad.addColorStop(0, '#b45309');
        woodGrad.addColorStop(0.5, '#78350f');
        woodGrad.addColorStop(1, '#451a03');
        ctx.strokeStyle = woodGrad;
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(stickStartX, broomY);
        ctx.lineTo(stickEndX, broomY - 2);
        ctx.stroke();

        // Wood grain highlight
        ctx.strokeStyle = 'rgba(253, 186, 116, 0.35)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(stickStartX + dir * 4, broomY - 1.2);
        ctx.lineTo(stickEndX - dir * 3, broomY - 3);
        ctx.stroke();

        // Jhaadu golden straw bristles fanning out at the back
        const bristleBaseX = -dir * 30;
        const bristleTipX = -dir * 66;
        const bristleFlutter = Math.sin(v.wingPhase) * 2.2;

        // Back layer bristles (darker straw)
        ctx.fillStyle = '#a16207';
        ctx.beginPath();
        ctx.moveTo(bristleBaseX, broomY - 4);
        ctx.lineTo(bristleTipX, broomY - 13 + bristleFlutter);
        ctx.lineTo(bristleTipX - dir * 4, broomY + bristleFlutter * 0.5);
        ctx.lineTo(bristleTipX, broomY + 13 - bristleFlutter);
        ctx.lineTo(bristleBaseX, broomY + 4);
        ctx.closePath();
        ctx.fill();

        // Front layer bristles (bright golden straw)
        const strawGrad = ctx.createLinearGradient(
          bristleBaseX,
          broomY,
          bristleTipX,
          broomY
        );
        strawGrad.addColorStop(0, '#ca8a04');
        strawGrad.addColorStop(0.6, '#eab308');
        strawGrad.addColorStop(1, '#fef08a');
        ctx.fillStyle = strawGrad;
        ctx.beginPath();
        ctx.moveTo(bristleBaseX, broomY - 3);
        ctx.lineTo(bristleTipX + dir * 2, broomY - 10 + bristleFlutter);
        ctx.lineTo(bristleTipX - dir * 2, broomY + 10 - bristleFlutter);
        ctx.lineTo(bristleBaseX, broomY + 3);
        ctx.closePath();
        ctx.fill();

        // Individual straw strands
        ctx.strokeStyle = '#713f12';
        ctx.lineWidth = 1;
        for (let s = -7; s <= 7; s += 3.5) {
          ctx.beginPath();
          ctx.moveTo(bristleBaseX, broomY + s * 0.35);
          ctx.lineTo(
            bristleTipX,
            broomY + s * 1.3 + (s > 0 ? -bristleFlutter : bristleFlutter) * 0.5
          );
          ctx.stroke();
        }

        // Red & dark twine binding wrapping the jhaadu neck
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(
          Math.min(bristleBaseX, bristleBaseX - dir * 7),
          broomY - 4.5,
          7,
          9
        );
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 1.4;
        for (let b = 0; b < 3; b++) {
          const bx = bristleBaseX - dir * (1.5 + b * 2.2);
          ctx.beginPath();
          ctx.moveTo(bx, broomY - 4.5);
          ctx.lineTo(bx, broomY + 4.5);
          ctx.stroke();
        }

        ctx.restore();

        // --- VILLAIN BODY SITTING ON JHAADU ---
        const capeFlap = Math.sin(v.wingPhase) * 7;
        const capeGrad = ctx.createLinearGradient(-dir * 10, -15, -dir * 38, 12);
        if (v.type === 'SHAKA') {
          capeGrad.addColorStop(0, '#7f1d1d');
          capeGrad.addColorStop(1, '#450a0a');
        } else {
          capeGrad.addColorStop(0, '#4c1d95');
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

        // Torso seated on broomstick
        const bodyGrad = ctx.createLinearGradient(-12, -14, 12, 12);
        if (v.type === 'SHAKA') {
          bodyGrad.addColorStop(0, '#374151');
          bodyGrad.addColorStop(0.5, '#1f2937');
          bodyGrad.addColorStop(1, '#111827');
        } else {
          bodyGrad.addColorStop(0, '#4c1d95');
          bodyGrad.addColorStop(0.5, '#311042');
          bodyGrad.addColorStop(1, '#1e0a2e');
        }
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.roundRect(-12, -14, 24, 24, 6);
        ctx.fill();

        // Leg straddling the broomstick
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(dir * 2, 8);
        ctx.lineTo(dir * 6, 17);
        ctx.lineTo(dir * 1, 22);
        ctx.stroke();

        // Villain boot
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.roundRect(dir > 0 ? -1 : -7, 20, 8, 4.5, 2);
        ctx.fill();

        // Off-hand gripping the front of the jhaadu stick
        ctx.strokeStyle = '#9ca3af';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(dir * 6, -4);
        ctx.lineTo(dir * 15, 11);
        ctx.stroke();
        ctx.fillStyle = v.type === 'SHAKA' ? '#78716c' : '#7c3aed';
        ctx.beginPath();
        ctx.arc(dir * 15, 11, 4, 0, Math.PI * 2);
        ctx.fill();

        // Villain head sprite (shaka.png / raka.png)
        const sprite =
          v.type === 'SHAKA' ? imgShakaRef.current : imgRakaRef.current;
        drawFaceSprite(
          sprite,
          0,
          -26,
          44,
          v.type === 'SHAKA' ? '#ef4444' : '#a855f7'
        );

        // Throwing arm with pin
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
        ctx.fillStyle = v.type === 'SHAKA' ? '#78716c' : '#7c3aed';
        ctx.beginPath();
        ctx.arc(dir * armLen, -8, 4.8, 0, Math.PI * 2);
        ctx.fill();

        if (holdingPin) {
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.arc(dir * armLen, -8, 3.5, 0, Math.PI * 2);
          ctx.fill();

          const needleGrad = ctx.createLinearGradient(
            dir * armLen,
            -8,
            dir * (armLen + 18),
            -8
          );
          needleGrad.addColorStop(0, '#94a3b8');
          needleGrad.addColorStop(0.5, '#f1f5f9');
          needleGrad.addColorStop(1, '#cbd5e1');
          ctx.strokeStyle = needleGrad;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(dir * (armLen + 2), -8);
          ctx.lineTo(dir * (armLen + 18), -8);
          ctx.stroke();

          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(dir * (armLen + 18), -8);
          ctx.lineTo(dir * (armLen + 22), -7.2);
          ctx.lineTo(dir * (armLen + 18), -6.4);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = 'rgba(254, 240, 138, 0.9)';
          ctx.beginPath();
          ctx.arc(dir * (armLen + 18), -8, 2.5, 0, Math.PI * 2);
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
            Move cursor or Arrow/WASD keys to dodge Shaka &amp; Raka&apos;s thrown pins • Protect your 3 balloons! • Tap
          </span>
          <FaExpand className="text-slate-200 inline" />
          <span>for fullscreen</span>
        </>
      }
    />
  );
}