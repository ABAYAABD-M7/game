export type OasisTheme = 'dark' | 'light' | 'amber';

export interface OasisParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseVx: number;
  baseVy: number;
  radius: number;
  alpha: number;
  baseAlpha: number;
  phase: number;
  colorIndex: 0 | 1 | 2;
}

export interface PointerState {
  x: number;
  y: number;
  active: boolean;
  pulse: number; // 0..1 tap/click burst decay
}

export interface OasisPalette {
  colors: [[number, number, number], [number, number, number], [number, number, number]];
  alphaScale: number;
  haloAlpha: number;
}

export function computeParticleCount(width: number, height: number): number {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return 0;
  }
  const area = width * height;
  return Math.max(20, Math.min(52, Math.round(area / 34000)));
}

export function getOasisPalette(theme: string): OasisPalette {
  if (theme === 'light') {
    return {
      colors: [
        [217, 119, 6],   // Warm desert ochre
        [13, 148, 136],  // Deep oasis teal
        [5, 150, 105],   // Palm emerald
      ],
      alphaScale: 0.72,
      haloAlpha: 0.22,
    };
  }

  if (theme === 'amber') {
    return {
      colors: [
        [245, 158, 11],  // Sunlit amber sand
        [16, 185, 129],  // Oasis spring emerald
        [254, 243, 199], // Desert starlight glint
      ],
      alphaScale: 1,
      haloAlpha: 0.34,
    };
  }

  // Default 'dark'
  return {
    colors: [
      [251, 191, 36],  // Golden sand mote
      [20, 184, 166],  // Cool oasis water-light
      [253, 230, 138], // Warm lantern glint
    ],
    alphaScale: 0.95,
    haloAlpha: 0.3,
  };
}

function createRng(seed?: number): () => number {
  if (typeof seed !== 'number') {
    return Math.random;
  }
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createParticleField(
  width: number,
  height: number,
  seed?: number
): OasisParticle[] {
  const count = computeParticleCount(width, height);
  if (count === 0) return [];

  const rand = createRng(seed);
  const particles: OasisParticle[] = [];

  for (let i = 0; i < count; i++) {
    // Gentle diagonal oasis breeze: drifting slightly upward and rightward
    const baseVx = (rand() - 0.35) * 14;
    const baseVy = -(6 + rand() * 14);
    const baseAlpha = 0.22 + rand() * 0.28;
    const roll = rand();
    const colorIndex: 0 | 1 | 2 = roll < 0.45 ? 0 : roll < 0.8 ? 1 : 2;

    particles.push({
      x: rand() * width,
      y: rand() * height,
      vx: baseVx,
      vy: baseVy,
      baseVx,
      baseVy,
      radius: 1.5 + rand() * 2.4,
      alpha: baseAlpha,
      baseAlpha,
      phase: rand() * Math.PI * 2,
      colorIndex,
    });
  }

  return particles;
}

export function stepParticleField(
  particles: OasisParticle[],
  width: number,
  height: number,
  pointer: PointerState,
  dtSeconds: number,
  elapsedSeconds: number
): void {
  if (width <= 0 || height <= 0 || particles.length === 0) return;

  const dt = Math.min(Math.max(dtSeconds, 0), 0.05);
  if (dt === 0) return;

  const ease = 1 - Math.exp(-3.2 * dt);
  const baseRadius = 145;
  const activeRadius = baseRadius + pointer.pulse * 55;
  const activeRadiusSq = activeRadius * activeRadius;
  const edgeMargin = 24;

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];

    // Smoothly relax velocity toward ambient breeze
    p.vx += (p.baseVx - p.vx) * ease;
    p.vy += (p.baseVy - p.vy) * ease;

    // Gentle breathing shimmer
    let targetAlpha = p.baseAlpha * (0.8 + 0.2 * Math.sin(elapsedSeconds * 1.15 + p.phase));

    if (pointer.active) {
      const dx = p.x - pointer.x;
      const dy = p.y - pointer.y;
      const distSq = dx * dx + dy * dy;

      if (distSq < activeRadiusSq) {
        const dist = Math.sqrt(distSq) || 0.001;
        const falloff = 1 - dist / activeRadius;
        const nx = dx / dist;
        const ny = dy / dist;

        // Radial breeze push + subtle tangential swirl
        const pushStrength = (85 + pointer.pulse * 190) * falloff * dt;
        const swirlStrength = 42 * falloff * dt;

        p.vx += nx * pushStrength - ny * swirlStrength;
        p.vy += ny * pushStrength + nx * swirlStrength;

        // Clamp excess velocity so motes stay graceful
        const speedSq = p.vx * p.vx + p.vy * p.vy;
        const maxSpeed = 165;
        if (speedSq > maxSpeed * maxSpeed) {
          const scale = maxSpeed / Math.sqrt(speedSq);
          p.vx *= scale;
          p.vy *= scale;
        }

        targetAlpha = Math.min(0.88, p.baseAlpha + falloff * (0.36 + pointer.pulse * 0.22));
      }
    }

    p.alpha += (targetAlpha - p.alpha) * Math.min(1, dt * 6);
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Wrap smoothly past edges
    if (p.x < -edgeMargin) p.x = width + edgeMargin;
    else if (p.x > width + edgeMargin) p.x = -edgeMargin;

    if (p.y < -edgeMargin) p.y = height + edgeMargin;
    else if (p.y > height + edgeMargin) p.y = -edgeMargin;
  }

  if (pointer.pulse > 0) {
    pointer.pulse = Math.max(0, pointer.pulse - dt * 2.2);
  }
}
