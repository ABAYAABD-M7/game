import {
  getStepIntervalMs,
  getTrackDefinition,
  getTrackStepNotes,
  MusicTrackId,
} from './musicTracks';

class BackgroundMusicPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: number | null = null;
  private isPlaying = false;
  private trackId: MusicTrackId = 'oasis';
  private volume = 0.25;
  private step = 0;

  private ensureAudioContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return null;
      this.ctx = new AudioContextClass();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playStep() {
    if (!this.isPlaying) return;
    const ctx = this.ensureAudioContext();
    if (!ctx || !this.masterGain) return;

    const track = getTrackDefinition(this.trackId);
    const { melodyHz, bassHz } = getTrackStepNotes(track, this.step);
    const stepSeconds = getStepIntervalMs(track.bpm) / 1000;
    const now = ctx.currentTime;

    if (melodyHz > 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = track.wave;
      osc.frequency.setValueAtTime(melodyHz, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + stepSeconds * 0.92);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + stepSeconds * 0.95);
    }

    if (bassHz > 0) {
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = track.bassWave;
      bassOsc.frequency.setValueAtTime(bassHz, now);

      bassGain.gain.setValueAtTime(0.001, now);
      bassGain.gain.linearRampToValueAtTime(0.24, now + 0.03);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + stepSeconds * 1.4);

      bassOsc.connect(bassGain);
      bassGain.connect(this.masterGain);
      bassOsc.start(now);
      bassOsc.stop(now + stepSeconds * 1.45);
    }

    this.step = (this.step + 1) % track.melodyHz.length;
  }

  private restartLoop() {
    if (this.timerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (!this.isPlaying || typeof window === 'undefined') return;
    const track = getTrackDefinition(this.trackId);
    const intervalMs = getStepIntervalMs(track.bpm);
    this.playStep();
    this.timerId = window.setInterval(() => this.playStep(), intervalMs);
  }

  public start() {
    this.ensureAudioContext();
    this.isPlaying = true;
    this.restartLoop();
  }

  public stop() {
    this.isPlaying = false;
    if (this.timerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  public toggle(): boolean {
    if (this.isPlaying) {
      this.stop();
    } else {
      this.start();
    }
    return this.isPlaying;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public setTrack(id: MusicTrackId) {
    this.trackId = id;
    this.step = 0;
    if (this.isPlaying) {
      this.restartLoop();
    }
  }

  public getTrack(): MusicTrackId {
    return this.trackId;
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
  }

  public getVolume(): number {
    return this.volume;
  }
}

export const bgm = new BackgroundMusicPlayer();
