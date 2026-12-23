import type { BreathAction, HarmonicaHole } from '../data/types';
import { primeAudioContextSync } from './audioContext';

interface ActiveVoice {
  holeNumber: number;
  oscillators: OscillatorNode[];
  noiseSource: AudioBufferSourceNode | null;
  voiceGain: GainNode;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
  stopped: boolean;
}

const MIN_HOLE_FREQ = 196.0; // Hole 1: G3
const MAX_HOLE_FREQ = 2637.02; // Hole 23: E7
const LOG_RANGE = Math.log2(MAX_HOLE_FREQ / MIN_HOLE_FREQ);

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Computes the authentic dual-reed beating frequency (Hz) for an Easttop 24-hole C tremolo harmonica.
 * Scales naturally from ~2.2 Hz in the low register to ~4.0 Hz in the high register.
 */
export function getTremoloBeatHz(frequency: number): number {
  if (!Number.isFinite(frequency) || frequency <= 0) return 2.8;
  const normalized = clamp(Math.log2(frequency / MIN_HOLE_FREQ) / LOG_RANGE, 0, 1);
  return 2.2 + 1.8 * normalized;
}

/**
 * Authentic Web Audio synthesizer for an Easttop (东方鼎) 24-hole C-key Tremolo Harmonica.
 *
 * Acoustic design:
 * - Dual detuned reed voices (upper & lower reed beating symmetrically around center pitch)
 *   for the signature shimmering 复音颤音 chorus effect.
 * - Custom PeriodicWave harmonic spectra modeled for brass free-reeds, with distinct
 *   Blow (brighter, open warmth) vs Draw (slightly rounder, mellower body) timbre.
 * - Pitch-tracked lowpass smoothing + metallic comb/cover-plate formant peaking filter.
 * - Subtle breath-chiff onset transient simulating air passing the reed slot.
 * - Safe master DynamicsCompressor limiter + click-free ADSR envelopes.
 */
export class HarmonicaSynth {
  private volume = 0.72;
  private tremoloEnabled = true;

  // Per-AudioContext cached DSP resources
  private boundContext: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private blowWave: PeriodicWave | null = null;
  private drawWave: PeriodicWave | null = null;
  private breathNoiseBuffer: AudioBuffer | null = null;

  // Held voices indexed by holeNumber, plus timed one-shot voices
  private heldVoices = new Map<number, ActiveVoice>();
  private oneShotVoices = new Set<ActiveVoice>();

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(volume: number): void {
    this.volume = clamp(volume, 0, 1);
    if (this.masterGain && this.boundContext) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.62, this.boundContext.currentTime, 0.015);
    }
  }

  public isTremoloEnabled(): boolean {
    return this.tremoloEnabled;
  }

  public setTremoloEnabled(enabled: boolean): void {
    this.tremoloEnabled = enabled;
  }

  public getActiveHoles(): number[] {
    const set = new Set<number>();
    for (const holeNumber of this.heldVoices.keys()) {
      set.add(holeNumber);
    }
    for (const voice of this.oneShotVoices) {
      if (!voice.stopped) set.add(voice.holeNumber);
    }
    return Array.from(set);
  }

  /**
   * Plays a harmonica hole for a fixed duration (seconds). Ideal for song demo playback,
   * lesson examples, and tap previews.
   */
  public playHole(hole: HarmonicaHole, durationSec = 0.55): void {
    const ctx = this.ensureGraph();
    if (!ctx) return;

    const safeDuration = clamp(durationSec, 0.08, 8.0);
    const voice = this.spawnVoice(ctx, hole, safeDuration);
    if (!voice) return;

    this.oneShotVoices.add(voice);
    const releaseMs = Math.ceil((safeDuration + 0.16) * 1000);
    voice.cleanupTimer = setTimeout(() => {
      this.oneShotVoices.delete(voice);
      this.disposeVoiceNodes(voice);
    }, releaseMs);
  }

  /**
   * Starts sustaining a harmonica hole until stopHole(hole.holeNumber) or stopAll() is called.
   * Ideal for press-and-hold mouse/touch/keyboard interaction on the virtual harmonica.
   */
  public startHole(hole: HarmonicaHole): void {
    const ctx = this.ensureGraph();
    if (!ctx) return;

    // Release any existing held voice on the same hole cleanly before re-triggering
    if (this.heldVoices.has(hole.holeNumber)) {
      this.stopHole(hole.holeNumber);
    }

    const voice = this.spawnVoice(ctx, hole, null);
    if (voice) {
      this.heldVoices.set(hole.holeNumber, voice);
    }
  }

  /**
   * Smoothly releases a sustained hole started with startHole().
   */
  public stopHole(holeNumber: number): void {
    const voice = this.heldVoices.get(holeNumber);
    if (!voice) return;
    this.heldVoices.delete(holeNumber);
    this.releaseVoice(voice, 0.09);
  }

  /**
   * Immediately fades out and stops all currently sounding voices (both held and timed).
   */
  public stopAll(): void {
    for (const voice of this.heldVoices.values()) {
      this.releaseVoice(voice, 0.045);
    }
    this.heldVoices.clear();

    for (const voice of this.oneShotVoices) {
      this.releaseVoice(voice, 0.045);
    }
    this.oneShotVoices.clear();
  }

  private ensureGraph(): AudioContext | null {
    const ctx = primeAudioContextSync();
    if (!ctx) return null;

    if (this.boundContext === ctx && this.masterGain && this.compressor) {
      return ctx;
    }

    this.boundContext = ctx;

    // Gentle safety limiter so overlapping holes never clip
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-12, ctx.currentTime);
    compressor.knee.setValueAtTime(14, ctx.currentTime);
    compressor.ratio.setValueAtTime(4, ctx.currentTime);
    compressor.attack.setValueAtTime(0.005, ctx.currentTime);
    compressor.release.setValueAtTime(0.12, ctx.currentTime);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(this.volume * 0.62, ctx.currentTime);

    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.compressor = compressor;
    this.masterGain = masterGain;

    // Custom brass free-reed harmonic tables:
    // Blow = bright, warm, airy; Draw = slightly rounder, resonant midrange
    const blowImag = new Float32Array([0, 1.0, 0.62, 0.44, 0.28, 0.19, 0.12, 0.075, 0.045, 0.025]);
    const blowReal = new Float32Array(blowImag.length);
    this.blowWave = ctx.createPeriodicWave(blowReal, blowImag, { disableNormalization: false });

    const drawImag = new Float32Array([0, 1.0, 0.52, 0.48, 0.21, 0.13, 0.075, 0.04, 0.02, 0.01]);
    const drawReal = new Float32Array(drawImag.length);
    this.drawWave = ctx.createPeriodicWave(drawReal, drawImag, { disableNormalization: false });

    // Pre-generate 0.15s of soft noise for subtle breath-chiff reed onset
    const sampleCount = Math.floor(ctx.sampleRate * 0.15);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < sampleCount; i++) {
      const white = Math.random() * 2 - 1;
      // Gently pinked/warmed noise
      last = last * 0.65 + white * 0.35;
      data[i] = last;
    }
    this.breathNoiseBuffer = buffer;

    return ctx;
  }

  private spawnVoice(
    ctx: AudioContext,
    hole: HarmonicaHole,
    fixedDurationSec: number | null,
  ): ActiveVoice | null {
    if (!this.compressor) return null;

    const now = ctx.currentTime;
    const freq = hole.frequency;
    const isBlow: boolean = hole.action === 'blow';

    // Pitch-compensated loudness: high reeds (C6–E7) sound naturally louder to the ear,
    // so gently attenuate upper registers while keeping low reeds full and warm.
    const pitchNorm = clamp(Math.log2(freq / MIN_HOLE_FREQ) / LOG_RANGE, 0, 1);
    const registerGain = 1.0 - 0.38 * pitchNorm;
    const actionGain = isBlow ? 1.0 : 0.92;
    const peakGain = 0.34 * registerGain * actionGain;
    const sustainGain = peakGain * 0.82;

    // 1. Tone shaping chain: Lowpass (tames harsh upper harmonics) -> Formant Peak -> Voice Gain
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    const lpCutoff = clamp(freq * (isBlow ? 4.8 : 3.7), 1600, 7400);
    lowpass.frequency.setValueAtTime(lpCutoff, now);
    lowpass.Q.setValueAtTime(0.75, now);

    const formant = ctx.createBiquadFilter();
    formant.type = 'peaking';
    formant.frequency.setValueAtTime(isBlow ? 2150 : 1620, now);
    formant.Q.setValueAtTime(1.3, now);
    formant.gain.setValueAtTime(isBlow ? 2.4 : 1.7, now);

    const voiceGain = ctx.createGain();
    const attackSec = freq < 350 ? 0.032 : 0.022;
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(peakGain, now + attackSec);
    voiceGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustainGain), now + attackSec + 0.07);

    lowpass.connect(formant);
    formant.connect(voiceGain);
    voiceGain.connect(this.compressor);

    // 2. Reed oscillator(s): Dual detuned reeds for authentic tremolo, or single pure reed
    const oscillators: OscillatorNode[] = [];
    const wave = this.getWaveForAction(hole.action);

    if (this.tremoloEnabled) {
      const beatHz = getTremoloBeatHz(freq);
      const halfBeat = beatHz / 2;
      const reedFreqs = [Math.max(20, freq - halfBeat), freq + halfBeat];
      const reedShare = 0.54;

      for (const reedFreq of reedFreqs) {
        const osc = ctx.createOscillator();
        const reedGain = ctx.createGain();
        if (wave) {
          osc.setPeriodicWave(wave);
        } else {
          osc.type = isBlow ? 'sawtooth' : 'triangle';
        }
        // Subtle gentle reed pitch settle on draw notes (~4 cents bend-in over 25ms)
        if (!isBlow) {
          osc.frequency.setValueAtTime(reedFreq * 0.9975, now);
          osc.frequency.exponentialRampToValueAtTime(reedFreq, now + 0.028);
        } else {
          osc.frequency.setValueAtTime(reedFreq, now);
        }

        reedGain.gain.setValueAtTime(reedShare, now);
        osc.connect(reedGain);
        reedGain.connect(lowpass);
        osc.start(now);
        oscillators.push(osc);
      }
    } else {
      const osc = ctx.createOscillator();
      if (wave) {
        osc.setPeriodicWave(wave);
      } else {
        osc.type = 'triangle';
      }
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(lowpass);
      osc.start(now);
      oscillators.push(osc);
    }

    // 3. Subtle breath chiff transient at note onset
    let noiseSource: AudioBufferSourceNode | null = null;
    if (this.breathNoiseBuffer) {
      noiseSource = ctx.createBufferSource();
      noiseSource.buffer = this.breathNoiseBuffer;

      const breathFilter = ctx.createBiquadFilter();
      breathFilter.type = 'bandpass';
      breathFilter.frequency.setValueAtTime(clamp(freq * 1.6, 950, 3600), now);
      breathFilter.Q.setValueAtTime(1.8, now);

      const breathGain = ctx.createGain();
      const chiffPeak = (isBlow ? 0.055 : 0.042) * registerGain;
      breathGain.gain.setValueAtTime(0.0001, now);
      breathGain.gain.linearRampToValueAtTime(chiffPeak, now + 0.009);
      breathGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

      noiseSource.connect(breathFilter);
      breathFilter.connect(breathGain);
      breathGain.connect(this.compressor);
      noiseSource.start(now);
      noiseSource.stop(now + 0.075);
    }

    // 4. Schedule automatic release if fixed duration was requested
    if (fixedDurationSec !== null) {
      const releaseStart = now + Math.max(attackSec + 0.02, fixedDurationSec - 0.06);
      const releaseEnd = releaseStart + 0.095;
      voiceGain.gain.setValueAtTime(Math.max(0.0001, sustainGain), releaseStart);
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, releaseEnd);

      for (const osc of oscillators) {
        osc.stop(releaseEnd + 0.015);
      }
    }

    return {
      holeNumber: hole.holeNumber,
      oscillators,
      noiseSource,
      voiceGain,
      cleanupTimer: null,
      stopped: false,
    };
  }

  private getWaveForAction(action: BreathAction): PeriodicWave | null {
    return action === 'blow' ? this.blowWave : this.drawWave;
  }

  private releaseVoice(voice: ActiveVoice, releaseSec: number): void {
    if (voice.stopped) return;
    voice.stopped = true;

    if (voice.cleanupTimer !== null) {
      clearTimeout(voice.cleanupTimer);
      voice.cleanupTimer = null;
    }

    const ctx = this.boundContext;
    if (!ctx) {
      this.disposeVoiceNodes(voice);
      return;
    }

    const now = ctx.currentTime;
    try {
      voice.voiceGain.gain.cancelScheduledValues(now);
      const currentVal = Math.max(0.0001, voice.voiceGain.gain.value);
      voice.voiceGain.gain.setValueAtTime(currentVal, now);
      voice.voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + releaseSec);

      for (const osc of voice.oscillators) {
        try {
          osc.stop(now + releaseSec + 0.015);
        } catch {
          // Oscillator may already be scheduled to stop.
        }
      }
    } catch {
      // Ignore Web Audio state edge cases on closed contexts.
    }

    voice.cleanupTimer = setTimeout(() => {
      this.disposeVoiceNodes(voice);
    }, Math.ceil((releaseSec + 0.04) * 1000));
  }

  private disposeVoiceNodes(voice: ActiveVoice): void {
    voice.stopped = true;
    for (const osc of voice.oscillators) {
      try {
        osc.disconnect();
      } catch {
        // Already disconnected
      }
    }
    if (voice.noiseSource) {
      try {
        voice.noiseSource.disconnect();
      } catch {
        // Already disconnected
      }
    }
    try {
      voice.voiceGain.disconnect();
    } catch {
      // Already disconnected
    }
  }
}

export const harmonicaSynth = new HarmonicaSynth();
