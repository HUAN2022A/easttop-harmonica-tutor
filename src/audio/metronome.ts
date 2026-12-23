import { primeAudioContextSync } from './audioContext';

export interface MetronomeOptions {
  bpm?: number;
  beatsPerMeasure?: number;
  volume?: number;
  onBeat?: (beatIndex: number, isAccent: boolean) => void;
}

const MIN_BPM = 30;
const MAX_BPM = 240;
const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.1;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Crisp Web Audio metronome with lookahead scheduling for rock-solid timing.
 * Beat 0 (beat 1 of the measure) plays an accented woodblock click;
 * subsequent beats play a softer tick.
 */
export class Metronome {
  private bpm = 80;
  private beatsPerMeasure = 4;
  private volume = 0.55;
  private running = false;
  private currentBeat = 0;
  private nextNoteTime = 0;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private uiTimers = new Set<ReturnType<typeof setTimeout>>();
  private onBeatCallback: ((beatIndex: number, isAccent: boolean) => void) | null = null;

  public getBpm(): number {
    return this.bpm;
  }

  public getBeatsPerMeasure(): number {
    return this.beatsPerMeasure;
  }

  public getVolume(): number {
    return this.volume;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public setBpm(bpm: number): void {
    this.bpm = clamp(Math.round(bpm), MIN_BPM, MAX_BPM);
  }

  public setBeatsPerMeasure(beats: number): void {
    this.beatsPerMeasure = clamp(Math.round(beats), 1, 12);
    if (this.currentBeat >= this.beatsPerMeasure) {
      this.currentBeat = 0;
    }
  }

  public setVolume(volume: number): void {
    this.volume = clamp(volume, 0, 1);
  }

  public setOnBeat(cb: ((beatIndex: number, isAccent: boolean) => void) | null): void {
    this.onBeatCallback = cb;
  }

  /**
   * Plays a single metronome click at an optional AudioContext time.
   * Useful both internally and for SongPlayer to emit synchronized clicks.
   */
  public playClick(isAccent = false, scheduledTime?: number): void {
    const ctx = primeAudioContextSync();
    if (!ctx || this.volume <= 0.001) return;

    const time = Math.max(ctx.currentTime, scheduledTime ?? ctx.currentTime);

    // Primary tonal woodblock ping
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';

    const startFreq = isAccent ? 1320 : 880;
    const endFreq = isAccent ? 920 : 620;
    const peakGain = (isAccent ? 0.42 : 0.24) * this.volume;

    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(endFreq, time + 0.028);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.0025);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    osc.connect(env);
    env.connect(ctx.destination);

    osc.start(time);
    osc.stop(time + 0.05);

    // Short percussive click harmonic for clarity even on laptop/phone speakers
    const clickOsc = ctx.createOscillator();
    const clickEnv = ctx.createGain();
    clickOsc.type = 'sine';
    clickOsc.frequency.setValueAtTime(isAccent ? 2640 : 1760, time);

    clickEnv.gain.setValueAtTime(0.0001, time);
    clickEnv.gain.linearRampToValueAtTime(peakGain * 0.45, time + 0.0015);
    clickEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.015);

    clickOsc.connect(clickEnv);
    clickEnv.connect(ctx.destination);

    clickOsc.start(time);
    clickOsc.stop(time + 0.02);
  }

  public start(options?: MetronomeOptions): void {
    if (options?.bpm !== undefined) this.setBpm(options.bpm);
    if (options?.beatsPerMeasure !== undefined) this.setBeatsPerMeasure(options.beatsPerMeasure);
    if (options?.volume !== undefined) this.setVolume(options.volume);
    if (options?.onBeat !== undefined) this.onBeatCallback = options.onBeat;

    if (this.running) return;
    const ctx = primeAudioContextSync();
    if (!ctx) return;

    this.running = true;
    this.currentBeat = 0;
    this.nextNoteTime = ctx.currentTime + 0.03;

    this.scheduler();
    this.timerId = setInterval(() => this.scheduler(), LOOKAHEAD_MS);
  }

  public stop(): void {
    this.running = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    for (const timer of this.uiTimers) {
      clearTimeout(timer);
    }
    this.uiTimers.clear();
    this.currentBeat = 0;
  }

  private scheduler(): void {
    if (!this.running) return;
    const ctx = primeAudioContextSync();
    if (!ctx) return;

    while (this.nextNoteTime < ctx.currentTime + SCHEDULE_AHEAD_SEC) {
      const beatIndex = this.currentBeat;
      const isAccent = beatIndex === 0;
      const scheduledTime = this.nextNoteTime;

      this.playClick(isAccent, scheduledTime);

      if (this.onBeatCallback) {
        const delayMs = Math.max(0, (scheduledTime - ctx.currentTime) * 1000);
        const cb = this.onBeatCallback;
        const t = setTimeout(() => {
          this.uiTimers.delete(t);
          if (this.running) {
            cb(beatIndex, isAccent);
          }
        }, delayMs);
        this.uiTimers.add(t);
      }

      const secondsPerBeat = 60.0 / this.bpm;
      this.nextNoteTime += secondsPerBeat;
      this.currentBeat = (this.currentBeat + 1) % this.beatsPerMeasure;
    }
  }
}

export const metronome = new Metronome();
