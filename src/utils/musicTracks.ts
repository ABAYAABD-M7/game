export type MusicTrackId = 'oasis' | 'arcade' | 'trivia';

export interface MusicTrackDefinition {
  id: MusicTrackId;
  titleEn: string;
  titleAr: string;
  bpm: number;
  wave: OscillatorType;
  bassWave: OscillatorType;
  melodyHz: readonly number[];
  bassHz: readonly number[];
}

export const MUSIC_TRACKS: readonly MusicTrackDefinition[] = [
  {
    id: 'oasis',
    titleEn: 'Oasis Twilight (Hijaz)',
    titleAr: 'سكون الواحة (مقام حجاز)',
    bpm: 84,
    wave: 'triangle',
    bassWave: 'sine',
    // D4, Eb4, F#4, G4, A4, Bb4, A4, F#4, G4, Eb4, D4, C#4, D4, F#4, A4, D5
    melodyHz: [293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 440.0, 369.99, 392.0, 311.13, 293.66, 277.18, 293.66, 369.99, 440.0, 587.33],
    bassHz: [146.83, 0, 146.83, 0, 196.0, 0, 146.83, 0, 155.56, 0, 146.83, 0, 110.0, 0, 146.83, 0],
  },
  {
    id: 'arcade',
    titleEn: 'Arcade Pulse',
    titleAr: 'نبض الأركيد',
    bpm: 114,
    wave: 'sine',
    bassWave: 'triangle',
    // C5, E5, G5, A5, G5, E5, D5, E5, C5, G4, A4, C5, D5, E5, G5, E5
    melodyHz: [523.25, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 659.25, 523.25, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 659.25],
    bassHz: [130.81, 130.81, 196.0, 130.81, 164.81, 164.81, 146.83, 196.0, 130.81, 130.81, 174.61, 174.61, 196.0, 196.0, 164.81, 196.0],
  },
  {
    id: 'trivia',
    titleEn: 'Showdown Beat',
    titleAr: 'إيقاع التحدي',
    bpm: 100,
    wave: 'triangle',
    bassWave: 'sine',
    // A4, C5, E5, A4, G4, B4, D5, G4, F4, A4, C5, F4, E4, G#4, B4, E5
    melodyHz: [440.0, 523.25, 659.25, 440.0, 392.0, 493.88, 587.33, 392.0, 349.23, 440.0, 523.25, 349.23, 329.63, 415.3, 493.88, 659.25],
    bassHz: [110.0, 0, 164.81, 0, 98.0, 0, 146.83, 0, 87.31, 0, 130.81, 0, 82.41, 0, 123.47, 0],
  },
];

export function getTrackDefinition(id: MusicTrackId): MusicTrackDefinition {
  return MUSIC_TRACKS.find((t) => t.id === id) ?? MUSIC_TRACKS[0];
}

export function getStepIntervalMs(bpm: number): number {
  const safeBpm = Math.max(40, Math.min(220, bpm));
  // Eighth-note step duration in ms
  return Math.round((60 / safeBpm / 2) * 1000);
}

export function getTrackStepNotes(
  track: MusicTrackDefinition,
  stepIndex: number
): { melodyHz: number; bassHz: number } {
  const len = track.melodyHz.length;
  const idx = ((stepIndex % len) + len) % len;
  return {
    melodyHz: track.melodyHz[idx] ?? 0,
    bassHz: track.bassHz[idx] ?? 0,
  };
}
