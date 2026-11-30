export interface CameraPreset {
  id: 'overview' | 'monument' | 'lantern' | 'aerial';
  labelEn: string;
  labelAr: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const OASIS_CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'overview',
    labelEn: 'Oasis Vista',
    labelAr: 'إطلالة الواحة',
    position: [13, 8.5, 16],
    target: [0, 3.2, 0],
  },
  {
    id: 'monument',
    labelEn: 'Trophy Core',
    labelAr: 'قلب النصب',
    position: [5.5, 4.2, 7.2],
    target: [0, 3.6, 0],
  },
  {
    id: 'lantern',
    labelEn: 'Arch & Lanterns',
    labelAr: 'القوس والفوانيس',
    position: [-9.5, 4.0, 9.0],
    target: [0, 2.8, 0],
  },
  {
    id: 'aerial',
    labelEn: 'Aerial Citadel',
    labelAr: 'منظور جوي',
    position: [0.1, 22, 18],
    target: [0, 1.5, 0],
  },
];

export type FinishPaletteId = 'royal-gold' | 'turquoise-brass' | 'obsidian-amber';

export interface FinishPalette {
  id: FinishPaletteId;
  labelEn: string;
  labelAr: string;
  primaryHex: number;
  accentHex: number;
  crystalHex: number;
  swatchCss: string;
}

export const FINISH_PALETTES: FinishPalette[] = [
  {
    id: 'royal-gold',
    labelEn: 'Royal Gold',
    labelAr: 'ذهب ملكي',
    primaryHex: 0xd4a23a,
    accentHex: 0xf6d57a,
    crystalHex: 0x38bdf8,
    swatchCss: '#d4a23a',
  },
  {
    id: 'turquoise-brass',
    labelEn: 'Oasis Turquoise',
    labelAr: 'فيروزي ونحاس',
    primaryHex: 0xb87333,
    accentHex: 0x14b8a6,
    crystalHex: 0x2dd4bf,
    swatchCss: '#14b8a6',
  },
  {
    id: 'obsidian-amber',
    labelEn: 'Obsidian Amber',
    labelAr: 'سبج وعنبر',
    primaryHex: 0x334155,
    accentHex: 0xf59e0b,
    crystalHex: 0xfbbf24,
    swatchCss: '#f59e0b',
  },
];

// Deterministic ground terrain elevation matching Three.js terrain mesh
export function groundHeightAt(x: number, z: number): number {
  const distSq = x * x + z * z;
  // Flat stone courtyard inside radius 9m, gentle dunes outside
  if (distSq <= 81) {
    return 0;
  }
  const dist = Math.sqrt(distSq);
  const blend = Math.min(1, (dist - 9) / 14);
  const duneWave =
    Math.sin(x * 0.14) * Math.cos(z * 0.12) * 1.45 +
    Math.sin((x + z) * 0.08) * 0.85;
  return Math.max(0, duneWave * blend + blend * 0.35);
}

// Frame-rate independent exponential damping helper
export function dampValue(current: number, target: number, lambda: number, dt: number): number {
  const clampedDt = Math.min(Math.max(dt, 0), 0.1);
  return current + (target - current) * (1 - Math.exp(-lambda * clampedDt));
}
