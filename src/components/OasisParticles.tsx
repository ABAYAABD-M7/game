import React, { useEffect, useRef } from 'react';
import {
  OasisParticle,
  OasisPalette,
  PointerState,
  createParticleField,
  getOasisPalette,
  stepParticleField,
} from '../utils/oasisParticles';

interface OasisParticlesProps {
  theme: string;
  disabled?: boolean;
}

function buildGlowSprites(palette: OasisPalette): HTMLCanvasElement[] {
  const size = 32;
  const center = size / 2;

  return palette.colors.map(([r, g, b]) => {
    const offscreen = document.createElement('canvas');
    offscreen.width = size;
    offscreen.height = size;
    const octx = offscreen.getContext('2d');
    if (octx) {
      const grad = octx.createRadialGradient(center, center, 1, center, center, center);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.95)`);
      grad.addColorStop(0.28, `rgba(${r}, ${g}, ${b}, ${palette.haloAlpha})`);
      grad.addColorStop(0.65, `rgba(${r}, ${g}, ${b}, ${palette.haloAlpha * 0.28})`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      octx.fillStyle = grad;
      octx.fillRect(0, 0, size, size);
    }
    return offscreen;
  });
}

export const OasisParticles: React.FC<OasisParticlesProps> = ({ theme, disabled = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);
  const spritesRef = useRef<HTMLCanvasElement[]>([]);
  const paletteRef = useRef<OasisPalette>(getOasisPalette(theme));

  useEffect(() => {
    themeRef.current = theme;
    const nextPalette = getOasisPalette(theme);
    paletteRef.current = nextPalette;
    if (typeof document !== 'undefined') {
      spritesRef.current = buildGlowSprites(nextPalette);
    }
  }, [theme]);

  useEffect(() => {
    if (disabled || typeof window === 'undefined') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const palette = getOasisPalette(themeRef.current);
    paletteRef.current = palette;
    spritesRef.current = buildGlowSprites(palette);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let particles: OasisParticle[] = [];

    const pointer: PointerState = {
      x: width / 2,
      y: height / 2,
      active: false,
      pulse: 0,
    };

    const ripple = {
      x: 0,
      y: 0,
      age: 1,
      active: false,
    };

    let lastPointerAttr = 'false';

    const syncDimensions = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      particles = createParticleField(width, height);
      canvas.dataset.particleCount = String(particles.length);
    };

    syncDimensions();

    const setPointerActiveAttr = (active: boolean) => {
      const next = active ? 'true' : 'false';
      if (next !== lastPointerAttr) {
        lastPointerAttr = next;
        canvas.dataset.pointerActive = next;
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
      setPointerActiveAttr(true);
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
      pointer.pulse = 1;
      ripple.x = e.clientX;
      ripple.y = e.clientY;
      ripple.age = 0;
      ripple.active = true;
      setPointerActiveAttr(true);
    };

    const handleTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      pointer.x = touch.clientX;
      pointer.y = touch.clientY;
      pointer.active = true;
      setPointerActiveAttr(true);
    };

    const handleTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      pointer.x = touch.clientX;
      pointer.y = touch.clientY;
      pointer.active = true;
      pointer.pulse = 1;
      ripple.x = touch.clientX;
      ripple.y = touch.clientY;
      ripple.age = 0;
      ripple.active = true;
      setPointerActiveAttr(true);
    };

    const handlePointerClear = () => {
      pointer.active = false;
      setPointerActiveAttr(false);
    };

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReduced = reducedMotionQuery.matches;

    const drawFrame = (dtSeconds: number) => {
      ctx.clearRect(0, 0, width, height);
      const currentPalette = paletteRef.current;
      const sprites = spritesRef.current;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const sprite = sprites[p.colorIndex];
        if (!sprite) continue;

        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha * currentPalette.alphaScale));
        const drawSize = p.radius * 5.2;
        ctx.drawImage(sprite, p.x - drawSize / 2, p.y - drawSize / 2, drawSize, drawSize);
      }

      if (ripple.active) {
        ripple.age += dtSeconds * 2.1;
        if (ripple.age >= 1) {
          ripple.active = false;
        } else {
          const [r, g, b] = currentPalette.colors[1];
          const easeOut = 1 - Math.pow(1 - ripple.age, 3);
          const radius = 14 + easeOut * 68;
          ctx.globalAlpha = (1 - ripple.age) * 0.24 * currentPalette.alphaScale;
          ctx.strokeStyle = `rgb(${r}, ${g}, ${b})`;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(ripple.x, ripple.y, radius, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.globalAlpha = 1;
    };

    let rafId: number | null = null;
    let lastTime = performance.now();
    let lastDrawTime = lastTime;
    const startTime = lastTime;
    const minFrameMs = 28; // ~35fps cap for gentle, battery-friendly oasis drift

    const tick = (now: number) => {
      if (document.hidden || prefersReduced) {
        rafId = null;
        return;
      }

      const elapsedSinceDraw = now - lastDrawTime;
      if (elapsedSinceDraw >= minFrameMs) {
        const dtSeconds = (now - lastTime) / 1000;
        const totalElapsed = (now - startTime) / 1000;
        lastTime = now;
        lastDrawTime = now;

        stepParticleField(particles, width, height, pointer, dtSeconds, totalElapsed);
        drawFrame(dtSeconds);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (prefersReduced) {
        drawFrame(0);
        return;
      }
      if (rafId === null && !document.hidden) {
        lastTime = performance.now();
        lastDrawTime = lastTime - minFrameMs;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    const handleReducedMotionChange = (e: MediaQueryListEvent) => {
      prefersReduced = e.matches;
      if (prefersReduced) {
        stopLoop();
        drawFrame(0);
      } else {
        startLoop();
      }
    };

    let resizeTimer: number | null = null;
    const handleResize = () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        syncDimensions();
        if (prefersReduced) drawFrame(0);
      }, 150);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handlePointerClear, { passive: true });
    document.addEventListener('mouseleave', handlePointerClear);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('resize', handleResize, { passive: true });
    reducedMotionQuery.addEventListener('change', handleReducedMotionChange);

    startLoop();

    return () => {
      stopLoop();
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handlePointerClear);
      document.removeEventListener('mouseleave', handlePointerClear);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('resize', handleResize);
      reducedMotionQuery.removeEventListener('change', handleReducedMotionChange);
    };
  }, [disabled]);

  if (disabled) return null;

  return (
    <canvas
      ref={canvasRef}
      data-testid="oasis-particles-canvas"
      data-theme={theme}
      data-pointer-active="false"
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0"
    />
  );
};
