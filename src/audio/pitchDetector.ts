import { findNearestHoleByFreq } from '../data/harmonicaLayout';
import type { HarmonicaHole } from '../data/types';
import {
  detectPitchFromBuffer,
  frequencyToCentsDiff,
  type PitchDetectionOptions,
  type RawPitchResult,
} from './yin';

export { detectPitchFromBuffer, frequencyToCentsDiff };
export type { PitchDetectionOptions, RawPitchResult };

export type MicErrorType = 'permission-denied' | 'no-device' | 'unsupported' | 'unknown';

export type MicMonitorState = 'idle' | 'starting' | 'listening' | 'error';

export interface PitchReading {
  /** Temporally smoothed fundamental frequency in Hz, or null when silent / unclear */
  frequency: number | null;
  /** Detection clarity (0..1) */
  clarity: number;
  /** Current signal RMS loudness (0..1) */
  rms: number;
  /** Pitch deviation in cents relative to matchedHole (positive = sharp, negative = flat) */
  centsOff: number;
  /** Nearest matched Easttop 24-hole HarmonicaHole, or null */
  matchedHole: HarmonicaHole | null;
  /** True once the matched hole stays steady within tolerance for stableThresholdMs */
  isStable: boolean;
  /** Continuous duration (ms) the current matchedHole has been held */
  stableDurationMs: number;
  /** High-resolution timestamp (ms) */
  timestamp: number;
}

export interface PitchMonitorOptions {
  onReading?: (reading: PitchReading) => void;
  onError?: (error: MicErrorType, message: string) => void;
  onStateChange?: (state: MicMonitorState) => void;
  /** Minimum RMS amplitude gate (default: 0.015 for live mic room noise rejection) */
  minRms?: number;
  /** YIN CMNDF clarity threshold (default: 0.20) */
  threshold?: number;
  /** Minimum Hz (default: 165) */
  minFreq?: number;
  /** Maximum Hz (default: 2850) */
  maxFreq?: number;
  /** Continuous hold duration (ms) required to set isStable = true (default: 120) */
  stableThresholdMs?: number;
  /** Maximum cents offset allowed for a reading to count as stable/in-tune (default: 45) */
  stableCentsTolerance?: number;
  /** Max cents distance to display a matched hole in the tuner (default: 80) */
  displayCentsTolerance?: number;
}

export interface StartMonitorResult {
  ok: boolean;
  error?: MicErrorType;
  message?: string;
}

interface FreqSample {
  freq: number;
  time: number;
}

const MEDIAN_WINDOW_SIZE = 5;
const MEDIAN_MAX_AGE_MS = 220;
const TREMOLO_GAP_BRIDGE_MS = 120; // Bridges brief dual-reed beat cancellation troughs

function computeMedian(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

function classifyMicError(err: unknown): { type: MicErrorType; message: string } {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = String((err as { name: unknown }).name);
    if (
      name === 'NotAllowedError' ||
      name === 'PermissionDeniedError' ||
      name === 'SecurityError'
    ) {
      return {
        type: 'permission-denied',
        message: '麦克风权限未开启。请在浏览器地址栏允许麦克风访问，或点击“模拟吹奏”直接体验。',
      };
    }
    if (
      name === 'NotFoundError' ||
      name === 'DevicesNotFoundError' ||
      name === 'OverconstrainedError'
    ) {
      return {
        type: 'no-device',
        message: '未检测到可用麦克风设备。请检查音频输入设备连接，或使用模拟吹奏模式练习。',
      };
    }
  }
  return {
    type: 'unknown',
    message: '无法启动麦克风测音，请检查浏览器音频权限或稍后重试。',
  };
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

/**
 * Real-time microphone pitch detector tailored for the Easttop 24-hole C tremolo harmonica.
 * Applies median filtering and hysteresis so dual-reed beating and breath transients
 * produce calm, jitter-free hole matching.
 */
export class MicrophonePitchMonitor {
  private options: PitchMonitorOptions;
  private state: MicMonitorState = 'idle';
  private sessionId = 0;
  private lastError: { type: MicErrorType; message: string } | null = null;

  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private timeBuffer: Float32Array | null = null;
  private rafId: number | null = null;

  // Temporal smoothing & hysteresis state
  private freqHistory: FreqSample[] = [];
  private activeHole: HarmonicaHole | null = null;
  private activeHoleSince = 0;
  private lastValidDetectionTime = 0;
  private candidateHoleNumber: number | null = null;
  private candidateFrameCount = 0;
  private lastFreq: number | null = null;
  private lastCentsOff = 0;
  private lastClarity = 0;

  constructor(options: PitchMonitorOptions = {}) {
    this.options = { ...options };
  }

  public getState(): MicMonitorState {
    return this.state;
  }

  public isRunning(): boolean {
    return this.state === 'listening' || this.state === 'starting';
  }

  public getLastError(): { type: MicErrorType; message: string } | null {
    return this.lastError;
  }

  public updateOptions(partial: Partial<PitchMonitorOptions>): void {
    this.options = { ...this.options, ...partial };
  }

  public async start(overrideOptions?: Partial<PitchMonitorOptions>): Promise<StartMonitorResult> {
    if (overrideOptions) {
      this.options = { ...this.options, ...overrideOptions };
    }

    if (this.state === 'listening') {
      return { ok: true };
    }
    if (this.state === 'starting') {
      return { ok: true };
    }

    this.resetSmoothing();
    this.lastError = null;

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      const error: MicErrorType = 'unsupported';
      const message = '当前浏览器不支持麦克风采集，建议使用最新版 Chrome / Safari / Edge，或使用模拟吹奏模式。';
      this.fail(error, message);
      return { ok: false, error, message };
    }

    const AudioCtxCtor =
      typeof globalThis !== 'undefined'
        ? (globalThis.AudioContext ??
            (globalThis as unknown as { webkitAudioContext?: typeof AudioContext })
              .webkitAudioContext)
        : undefined;

    if (!AudioCtxCtor) {
      const error: MicErrorType = 'unsupported';
      const message = '当前环境不支持 Web Audio API，无法启用麦克风测音。';
      this.fail(error, message);
      return { ok: false, error, message };
    }

    const currentSession = ++this.sessionId;
    this.setState('starting');

    try {
      // Disable voice DSP filters that suppress musical tones and distort tremolo harmonics
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: false,
      });

      // Guard if stop() or a newer start() was called while awaiting permission prompt
      if (this.sessionId !== currentSession) {
        stream.getTracks().forEach((track) => track.stop());
        return { ok: false, error: 'unknown', message: '测音已取消' };
      }

      const ctx = new AudioCtxCtor();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      analyser.smoothingTimeConstant = 0;

      source.connect(analyser);

      this.mediaStream = stream;
      this.audioContext = ctx;
      this.sourceNode = source;
      this.analyser = analyser;
      this.timeBuffer = new Float32Array(analyser.fftSize);

      this.setState('listening');
      this.scheduleNextFrame();

      return { ok: true };
    } catch (err) {
      const classified = classifyMicError(err);
      this.cleanupMedia();
      this.fail(classified.type, classified.message);
      return { ok: false, error: classified.type, message: classified.message };
    }
  }

  public stop(): void {
    this.sessionId += 1;
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.cleanupMedia();
    this.resetSmoothing();
    if (this.state !== 'idle') {
      this.setState('idle');
    }
  }

  private setState(next: MicMonitorState): void {
    this.state = next;
    this.options.onStateChange?.(next);
  }

  private fail(type: MicErrorType, message: string): void {
    this.lastError = { type, message };
    this.setState('error');
    this.options.onError?.(type, message);
  }

  private cleanupMedia(): void {
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // Ignore
      }
      this.sourceNode = null;
    }
    if (this.analyser) {
      try {
        this.analyser.disconnect();
      } catch {
        // Ignore
      }
      this.analyser = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore
        }
      });
      this.mediaStream = null;
    }
    if (this.audioContext) {
      const ctx = this.audioContext;
      this.audioContext = null;
      if (ctx.state !== 'closed') {
        void ctx.close().catch(() => {
          // Ignore close errors
        });
      }
    }
    this.timeBuffer = null;
  }

  private resetSmoothing(): void {
    this.freqHistory = [];
    this.activeHole = null;
    this.activeHoleSince = 0;
    this.lastValidDetectionTime = 0;
    this.candidateHoleNumber = null;
    this.candidateFrameCount = 0;
    this.lastFreq = null;
    this.lastCentsOff = 0;
    this.lastClarity = 0;
  }

  private scheduleNextFrame(): void {
    if (this.state !== 'listening') return;
    if (typeof requestAnimationFrame === 'function') {
      this.rafId = requestAnimationFrame(() => this.processFrame());
    }
  }

  private processFrame(): void {
    if (this.state !== 'listening' || !this.analyser || !this.timeBuffer || !this.audioContext) {
      return;
    }

    this.analyser.getFloatTimeDomainData(this.timeBuffer as Float32Array<ArrayBuffer>);
    const timestamp = nowMs();

    // Compute live RMS even if pitch isn't pitched so the input level meter stays responsive
    let sumSq = 0;
    for (let i = 0; i < this.timeBuffer.length; i++) {
      const s = this.timeBuffer[i];
      sumSq += s * s;
    }
    const liveRms = Math.sqrt(sumSq / this.timeBuffer.length);

    const raw = detectPitchFromBuffer(this.timeBuffer, this.audioContext.sampleRate, {
      minFreq: this.options.minFreq ?? 165,
      maxFreq: this.options.maxFreq ?? 2850,
      minRms: this.options.minRms ?? 0.015,
      threshold: this.options.threshold ?? 0.2,
    });

    const displayTolerance = this.options.displayCentsTolerance ?? 80;
    const stableTolerance = this.options.stableCentsTolerance ?? 45;
    const stableThresholdMs = this.options.stableThresholdMs ?? 120;

    if (raw) {
      this.lastValidDetectionTime = timestamp;

      // Keep recent frequency samples for median smoothing
      this.freqHistory.push({ freq: raw.frequency, time: timestamp });
      while (
        this.freqHistory.length > MEDIAN_WINDOW_SIZE ||
        (this.freqHistory.length > 1 && timestamp - this.freqHistory[0].time > MEDIAN_MAX_AGE_MS)
      ) {
        this.freqHistory.shift();
      }

      const smoothedFreq = computeMedian(this.freqHistory.map((item) => item.freq));
      const nearest = findNearestHoleByFreq(smoothedFreq, displayTolerance);

      if (nearest) {
        // Hysteresis: switching away from an established hole requires 2 consecutive frames
        // so single-frame breath glitches don't flicker adjacent holes.
        if (!this.activeHole) {
          this.activeHole = nearest.hole;
          this.activeHoleSince = timestamp;
          this.candidateHoleNumber = null;
          this.candidateFrameCount = 0;
        } else if (nearest.hole.holeNumber === this.activeHole.holeNumber) {
          this.candidateHoleNumber = null;
          this.candidateFrameCount = 0;
        } else {
          if (this.candidateHoleNumber === nearest.hole.holeNumber) {
            this.candidateFrameCount += 1;
          } else {
            this.candidateHoleNumber = nearest.hole.holeNumber;
            this.candidateFrameCount = 1;
          }

          if (this.candidateFrameCount >= 2) {
            this.activeHole = nearest.hole;
            this.activeHoleSince = timestamp;
            this.candidateHoleNumber = null;
            this.candidateFrameCount = 0;
          }
        }

        const effectiveHole = this.activeHole;
        const centsOff =
          Math.round(frequencyToCentsDiff(smoothedFreq, effectiveHole.frequency) * 10) / 10;
        const stableDurationMs = Math.max(0, timestamp - this.activeHoleSince);
        const isStable =
          stableDurationMs >= stableThresholdMs && Math.abs(centsOff) <= stableTolerance;

        this.lastFreq = smoothedFreq;
        this.lastCentsOff = centsOff;
        this.lastClarity = raw.clarity;

        this.options.onReading?.({
          frequency: smoothedFreq,
          clarity: raw.clarity,
          rms: raw.rms,
          centsOff,
          matchedHole: effectiveHole,
          isStable,
          stableDurationMs,
          timestamp,
        });
      } else {
        // Pitched sound detected, but outside valid harmonica hole tolerance
        this.activeHole = null;
        this.activeHoleSince = 0;
        this.options.onReading?.({
          frequency: smoothedFreq,
          clarity: raw.clarity,
          rms: raw.rms,
          centsOff: 0,
          matchedHole: null,
          isStable: false,
          stableDurationMs: 0,
          timestamp,
        });
      }
    } else if (
      this.activeHole &&
      timestamp - this.lastValidDetectionTime <= TREMOLO_GAP_BRIDGE_MS
    ) {
      // Hold briefly across dual-reed tremolo cancellation troughs
      const stableDurationMs = Math.max(0, timestamp - this.activeHoleSince);
      const isStable =
        stableDurationMs >= stableThresholdMs && Math.abs(this.lastCentsOff) <= stableTolerance;

      this.options.onReading?.({
        frequency: this.lastFreq,
        clarity: this.lastClarity,
        rms: liveRms,
        centsOff: this.lastCentsOff,
        matchedHole: this.activeHole,
        isStable,
        stableDurationMs,
        timestamp,
      });
    } else {
      // Clear silence
      this.freqHistory = [];
      this.activeHole = null;
      this.activeHoleSince = 0;
      this.candidateHoleNumber = null;
      this.candidateFrameCount = 0;
      this.lastFreq = null;
      this.lastCentsOff = 0;
      this.lastClarity = 0;

      this.options.onReading?.({
        frequency: null,
        clarity: 0,
        rms: liveRms,
        centsOff: 0,
        matchedHole: null,
        isStable: false,
        stableDurationMs: 0,
        timestamp,
      });
    }

    this.scheduleNextFrame();
  }
}
