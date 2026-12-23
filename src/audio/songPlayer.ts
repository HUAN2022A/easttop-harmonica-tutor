import { getHoleByNumber } from '../data/harmonicaLayout';
import type { HarmonicaHole, NoteEvent, Song } from '../data/types';
import { harmonicaSynth, type HarmonicaSynth } from './harmonicaSynth';
import { metronome as defaultMetronome, type Metronome } from './metronome';
import type { PitchReading } from './pitchDetector';

export type PlaybackMode = 'demo' | 'wait';
export type PlaybackStatus = 'idle' | 'playing' | 'paused' | 'completed';

export interface MeasureLoopRange {
  /** 1-indexed inclusive start measure */
  startMeasure: number;
  /** 1-indexed inclusive end measure */
  endMeasure: number;
}

export interface PracticeStats {
  totalPlayableNotes: number;
  completedNotes: number;
  firstTryHits: number;
  missCount: number;
  accuracy: number;
}

export interface SongPlayerState {
  songId: string | null;
  mode: PlaybackMode;
  status: PlaybackStatus;
  /** Index in song.notes currently active (-1 when idle before first note) */
  activeNoteIndex: number;
  activeNote: NoteEvent | null;
  activeHole: HarmonicaHole | null;
  /** Playback speed multiplier (0.5 .. 1.25) */
  speed: number;
  metronomeEnabled: boolean;
  loopRange: MeasureLoopRange | null;
  /** 0..1 progress across active note range */
  progress: number;
  /** Current 0-indexed beat inside measure */
  currentBeat: number;
  /** Most recent wrong hole played in wait mode (cleared when target is matched) */
  lastWrongHole: number | null;
  /** Most recent matched hole in wait mode */
  lastHitHole: number | null;
  stats: PracticeStats;
}

export interface SongPlayerConfig {
  synth?: HarmonicaSynth;
  metronome?: Metronome;
  /** Minimum hold duration (ms) required to confirm a live mic note in wait mode (default: 120) */
  micHoldMs?: number;
  onComplete?: (stats: PracticeStats, song: Song) => void;
}

type StateListener = (state: SongPlayerState) => void;

const MIN_SPEED = 0.5;
const MAX_SPEED = 1.25;
const SAME_HOLE_MIC_COOLDOWN_MS = 420;
const WRONG_HOLE_DEBOUNCE_MS = 550;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function isPlayableNote(note: NoteEvent | undefined): boolean {
  return Boolean(note && note.action !== 'rest' && note.holeNumber !== null);
}

/**
 * Interactive Song Playback & Wait-for-Note Practice Engine.
 *
 * - `demo` mode: schedules harmonicaSynth playback at configurable speed (0.5x–1.25x),
 *   optional synchronized beat-accurate metronome clicks, and optional A-B measure looping.
 * - `wait` mode ("跟吹等待模式"): advances step-by-step only when the learner plays the
 *   current target hole—via live microphone detection (held stably >= 120ms) OR via
 *   virtual harmonica click/keyboard input. Automatically skips rests and tracks accuracy.
 */
export class SongPlayer {
  private synth: HarmonicaSynth;
  private metronome: Metronome;
  private micHoldMs: number;
  private onComplete?: (stats: PracticeStats, song: Song) => void;

  private song: Song | null = null;
  private mode: PlaybackMode = 'demo';
  private status: PlaybackStatus = 'idle';
  private activeNoteIndex = -1;
  private speed = 1.0;
  private metronomeEnabled = false;
  private loopRange: MeasureLoopRange | null = null;
  private currentBeat = 0;

  // Demo timers
  private noteTimer: ReturnType<typeof setTimeout> | null = null;
  private beatTimers = new Set<ReturnType<typeof setTimeout>>();
  private beatCursor = 0; // cumulative beats in current pass

  // Wait-mode tracking
  private lastWrongHole: number | null = null;
  private lastHitHole: number | null = null;
  private currentStepHadMiss = false;
  private completedNotes = 0;
  private firstTryHits = 0;
  private missCount = 0;

  // Live microphone gating to prevent double-triggering repeated notes (e.g. 1 -> 1)
  private stepEnteredAt = 0;
  private micMatchSince: number | null = null;
  private requireMicReleaseForHole: number | null = null;
  private lastWrongLoggedHole: number | null = null;
  private lastWrongLoggedAt = 0;

  private listeners = new Set<StateListener>();

  constructor(config: SongPlayerConfig = {}) {
    this.synth = config.synth ?? harmonicaSynth;
    this.metronome = config.metronome ?? defaultMetronome;
    this.micHoldMs = config.micHoldMs ?? 120;
    this.onComplete = config.onComplete;
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getState(): SongPlayerState {
    const activeNote =
      this.song && this.activeNoteIndex >= 0 && this.activeNoteIndex < this.song.notes.length
        ? this.song.notes[this.activeNoteIndex]
        : null;
    const activeHole =
      activeNote && activeNote.holeNumber !== null
        ? (getHoleByNumber(activeNote.holeNumber) ?? null)
        : null;

    const { startIdx, endIdx } = this.getActiveIndexBounds();
    const totalPlayableNotes = this.countPlayableNotes(startIdx, endIdx);

    let progress = 0;
    if (this.status === 'completed') {
      progress = 1;
    } else if (this.song && endIdx >= startIdx && this.activeNoteIndex >= startIdx) {
      if (this.mode === 'wait') {
        progress = totalPlayableNotes > 0 ? clamp(this.completedNotes / totalPlayableNotes, 0, 1) : 0;
      } else {
        const span = Math.max(1, endIdx - startIdx + 1);
        progress = clamp((this.activeNoteIndex - startIdx + 1) / span, 0, 1);
      }
    }

    const accuracy =
      this.completedNotes > 0
        ? Math.round((this.firstTryHits / this.completedNotes) * 100)
        : 100;

    return {
      songId: this.song?.id ?? null,
      mode: this.mode,
      status: this.status,
      activeNoteIndex: this.activeNoteIndex,
      activeNote,
      activeHole,
      speed: this.speed,
      metronomeEnabled: this.metronomeEnabled,
      loopRange: this.loopRange ? { ...this.loopRange } : null,
      progress,
      currentBeat: this.currentBeat,
      lastWrongHole: this.lastWrongHole,
      lastHitHole: this.lastHitHole,
      stats: {
        totalPlayableNotes,
        completedNotes: this.completedNotes,
        firstTryHits: this.firstTryHits,
        missCount: this.missCount,
        accuracy,
      },
    };
  }

  public loadSong(song: Song): void {
    this.clearTimers();
    this.synth.stopAll();
    this.song = song;
    this.loopRange = null;
    this.status = 'idle';
    this.activeNoteIndex = -1;
    this.currentBeat = 0;
    this.beatCursor = 0;
    this.resetWaitStats();
    this.emit();
  }

  public setMode(mode: PlaybackMode): void {
    if (this.mode === mode) return;
    const wasPlaying = this.status === 'playing';
    this.clearTimers();
    this.synth.stopAll();
    this.mode = mode;
    this.lastWrongHole = null;
    this.lastHitHole = null;
    this.resetWaitGate();

    if (wasPlaying && this.song) {
      if (mode === 'wait') {
        this.enterWaitAtOrAfter(Math.max(this.getActiveIndexBounds().startIdx, this.activeNoteIndex));
      } else {
        this.scheduleDemoStep(Math.max(this.getActiveIndexBounds().startIdx, this.activeNoteIndex));
      }
    } else {
      this.emit();
    }
  }

  public setSpeed(speed: number): void {
    this.speed = clamp(speed, MIN_SPEED, MAX_SPEED);
    this.emit();
  }

  public setMetronomeEnabled(enabled: boolean): void {
    this.metronomeEnabled = enabled;
    this.emit();
  }

  public setLoopRange(range: MeasureLoopRange | null): void {
    if (!this.song || !range) {
      this.loopRange = null;
      this.emit();
      return;
    }

    const startMeasure = Math.max(1, Math.min(range.startMeasure, range.endMeasure));
    const endMeasure = Math.max(startMeasure, range.endMeasure);
    this.loopRange = { startMeasure, endMeasure };

    const { startIdx, endIdx } = this.getActiveIndexBounds();
    if (this.status === 'playing' && (this.activeNoteIndex < startIdx || this.activeNoteIndex > endIdx)) {
      this.clearTimers();
      this.synth.stopAll();
      if (this.mode === 'demo') {
        this.beatCursor = 0;
        this.scheduleDemoStep(startIdx);
      } else {
        this.resetWaitStats();
        this.enterWaitAtOrAfter(startIdx);
      }
    } else {
      this.emit();
    }
  }

  public start(): void {
    if (!this.song || this.song.notes.length === 0) return;

    this.clearTimers();
    this.synth.stopAll();

    const { startIdx, endIdx } = this.getActiveIndexBounds();
    if (startIdx > endIdx) return;

    const resumeFromPause =
      this.status === 'paused' &&
      this.activeNoteIndex >= startIdx &&
      this.activeNoteIndex <= endIdx;

    if (!resumeFromPause) {
      this.resetWaitStats();
      this.beatCursor = 0;
      this.currentBeat = 0;
    }

    this.status = 'playing';
    const targetIdx = resumeFromPause ? this.activeNoteIndex : startIdx;

    if (this.mode === 'demo') {
      this.scheduleDemoStep(targetIdx);
    } else {
      this.enterWaitAtOrAfter(targetIdx);
    }
  }

  public pause(): void {
    if (this.status !== 'playing') return;
    this.clearTimers();
    this.synth.stopAll();
    this.status = 'paused';
    this.emit();
  }

  public stop(): void {
    this.clearTimers();
    this.synth.stopAll();
    this.status = 'idle';
    this.activeNoteIndex = -1;
    this.currentBeat = 0;
    this.beatCursor = 0;
    this.resetWaitStats();
    this.emit();
  }

  public restart(): void {
    this.stop();
    this.start();
  }

  public jumpToNote(index: number): void {
    if (!this.song || index < 0 || index >= this.song.notes.length) return;
    this.clearTimers();
    this.synth.stopAll();
    this.activeNoteIndex = index;
    this.lastWrongHole = null;
    this.resetWaitGate();

    if (this.status === 'playing') {
      if (this.mode === 'demo') {
        this.scheduleDemoStep(index);
      } else {
        this.enterWaitAtOrAfter(index);
      }
    } else {
      this.emit();
    }
  }

  /**
   * Plays the currently targeted note once via harmonicaSynth (useful as a hint button in Wait mode).
   */
  public playCurrentTargetPreview(): void {
    const state = this.getState();
    if (!state.activeHole) return;
    const secPerBeat = this.song ? 60 / (this.song.bpm * this.speed) : 0.6;
    const beats = state.activeNote?.beats ?? 1;
    this.synth.playHole(state.activeHole, clamp(beats * secPerBeat * 0.9, 0.3, 1.4));
  }

  /**
   * Feed real-time microphone detections from MicrophonePitchMonitor during Wait mode.
   */
  public submitPitchReading(reading: PitchReading): void {
    if (this.status !== 'playing' || this.mode !== 'wait' || !this.song) return;

    const targetNote = this.song.notes[this.activeNoteIndex];
    if (!targetNote || targetNote.holeNumber === null) return;
    const targetHole = targetNote.holeNumber;
    const now = reading.timestamp || nowMs();

    // Clear re-trigger lock once the mic drops to silence or moves to a different hole
    if (
      this.requireMicReleaseForHole !== null &&
      (reading.matchedHole === null ||
        reading.matchedHole.holeNumber !== this.requireMicReleaseForHole)
    ) {
      this.requireMicReleaseForHole = null;
    }

    if (!reading.matchedHole) {
      this.micMatchSince = null;
      return;
    }

    const detectedHole = reading.matchedHole.holeNumber;

    if (detectedHole === targetHole) {
      // Wait for brief re-attack cooldown if the same hole was just matched on the previous step
      if (
        this.requireMicReleaseForHole === targetHole &&
        now - this.stepEnteredAt < SAME_HOLE_MIC_COOLDOWN_MS
      ) {
        this.micMatchSince = null;
        return;
      }

      // Require accuracy within ±45 cents and continuous hold >= micHoldMs
      if (Math.abs(reading.centsOff) <= 45) {
        if (this.micMatchSince === null) {
          this.micMatchSince = now;
        }
        if (now - this.micMatchSince >= this.micHoldMs) {
          this.handleWaitHit(targetHole, true, now);
        }
      } else {
        this.micMatchSince = null;
      }
      return;
    }

    // Wrong hole played steadily into mic
    this.micMatchSince = null;
    if (reading.isStable) {
      const isDuplicateBurst =
        this.lastWrongLoggedHole === detectedHole &&
        now - this.lastWrongLoggedAt < WRONG_HOLE_DEBOUNCE_MS;

      if (!isDuplicateBurst) {
        this.lastWrongLoggedHole = detectedHole;
        this.lastWrongLoggedAt = now;
        this.recordWaitMiss(detectedHole);
      }
    }
  }

  /**
   * Submit a simulated hole strike (from clicking/tapping HarmonicaView or keyboard shortcuts)
   * during Wait mode so learners without a microphone can still practice step-by-step.
   */
  public submitSimulatedHole(holeNumber: number): boolean {
    if (this.status !== 'playing' || this.mode !== 'wait' || !this.song) {
      return false;
    }

    const targetNote = this.song.notes[this.activeNoteIndex];
    if (!targetNote || targetNote.holeNumber === null) {
      return false;
    }

    if (holeNumber === targetNote.holeNumber) {
      this.handleWaitHit(holeNumber, false, nowMs());
      return true;
    }

    this.recordWaitMiss(holeNumber);
    return false;
  }

  public dispose(): void {
    this.clearTimers();
    this.synth.stopAll();
    this.listeners.clear();
  }

  private handleWaitHit(matchedHole: number, fromMic: boolean, eventTime: number): void {
    this.completedNotes += 1;
    if (!this.currentStepHadMiss) {
      this.firstTryHits += 1;
    }
    this.lastHitHole = matchedHole;
    this.lastWrongHole = null;
    this.currentStepHadMiss = false;
    this.micMatchSince = null;
    this.lastWrongLoggedHole = null;

    const nextIdx = this.activeNoteIndex + 1;
    const { startIdx, endIdx } = this.getActiveIndexBounds();

    // Check if the next playable note uses the exact same hole (for mic re-trigger protection)
    const nextPlayableIdx = this.findNextPlayableIndex(nextIdx, endIdx);

    if (nextPlayableIdx === -1) {
      if (this.loopRange) {
        // Loop back to start of A-B section
        const loopFirst = this.findNextPlayableIndex(startIdx, endIdx);
        if (loopFirst !== -1) {
          this.resetWaitStats();
          this.lastHitHole = matchedHole;
          const nextHole = this.song?.notes[loopFirst]?.holeNumber ?? null;
          this.requireMicReleaseForHole = fromMic && nextHole === matchedHole ? matchedHole : null;
          this.enterWaitAtOrAfter(loopFirst, eventTime);
          return;
        }
      }

      // Finished full song!
      this.status = 'completed';
      this.requireMicReleaseForHole = null;
      this.emit();
      if (this.song && this.onComplete) {
        this.onComplete(this.getState().stats, this.song);
      }
      return;
    }

    const nextHole = this.song?.notes[nextPlayableIdx]?.holeNumber ?? null;
    this.requireMicReleaseForHole = fromMic && nextHole === matchedHole ? matchedHole : null;
    this.enterWaitAtOrAfter(nextPlayableIdx, eventTime);
  }

  private recordWaitMiss(wrongHole: number): void {
    this.missCount += 1;
    this.currentStepHadMiss = true;
    this.lastWrongHole = wrongHole;
    this.emit();
  }

  private enterWaitAtOrAfter(fromIndex: number, eventTime = nowMs()): void {
    if (!this.song) return;
    const { endIdx } = this.getActiveIndexBounds();
    const playableIdx = this.findNextPlayableIndex(fromIndex, endIdx);

    if (playableIdx === -1) {
      this.status = 'completed';
      this.emit();
      if (this.onComplete) {
        this.onComplete(this.getState().stats, this.song);
      }
      return;
    }

    this.activeNoteIndex = playableIdx;
    this.stepEnteredAt = eventTime;
    this.micMatchSince = null;
    this.currentStepHadMiss = false;
    this.lastWrongLoggedHole = null;
    this.emit();
  }

  private scheduleDemoStep(index: number): void {
    if (!this.song || this.status !== 'playing' || this.mode !== 'demo') return;

    const { startIdx, endIdx } = this.getActiveIndexBounds();
    if (index > endIdx) {
      if (this.loopRange) {
        this.beatCursor = 0;
        this.scheduleDemoStep(startIdx);
      } else {
        this.clearTimers();
        this.status = 'completed';
        this.emit();
        if (this.onComplete) {
          this.onComplete(this.getState().stats, this.song);
        }
      }
      return;
    }

    const note = this.song.notes[index];
    this.activeNoteIndex = index;

    const beatsPerMeasure = this.song.timeSignature[0] || 4;
    const secPerBeat = 60 / (this.song.bpm * this.speed);
    const noteDurationSec = Math.max(0.08, note.beats * secPerBeat);

    // Trigger synth for playable notes
    if (note.action !== 'rest' && note.holeNumber !== null) {
      const hole = getHoleByNumber(note.holeNumber);
      if (hole) {
        const nextNote = index + 1 <= endIdx ? this.song.notes[index + 1] : undefined;
        const articulation = nextNote?.isTie ? 0.98 : 0.88;
        this.synth.playHole(hole, Math.max(0.1, noteDurationSec * articulation));
      }
    }

    // Schedule integer metronome beat clicks falling inside [beatCursor, beatCursor + note.beats)
    const beatStart = this.beatCursor;
    const beatEnd = beatStart + note.beats;
    const firstIntegerBeat = Math.ceil(beatStart - 1e-6);

    for (let b = firstIntegerBeat; b < beatEnd - 1e-6; b++) {
      const beatInMeasure = ((b % beatsPerMeasure) + beatsPerMeasure) % beatsPerMeasure;
      const delayMs = Math.max(0, (b - beatStart) * secPerBeat * 1000);

      if (delayMs <= 4) {
        this.currentBeat = beatInMeasure;
        if (this.metronomeEnabled) {
          this.metronome.playClick(beatInMeasure === 0);
        }
      } else {
        const t = setTimeout(() => {
          this.beatTimers.delete(t);
          if (this.status !== 'playing' || this.mode !== 'demo') return;
          this.currentBeat = beatInMeasure;
          if (this.metronomeEnabled) {
            this.metronome.playClick(beatInMeasure === 0);
          }
          this.emit();
        }, delayMs);
        this.beatTimers.add(t);
      }
    }

    this.beatCursor = beatEnd;
    this.emit();

    this.noteTimer = setTimeout(() => {
      this.noteTimer = null;
      this.scheduleDemoStep(index + 1);
    }, noteDurationSec * 1000);
  }

  private getActiveIndexBounds(): { startIdx: number; endIdx: number } {
    if (!this.song || this.song.notes.length === 0) {
      return { startIdx: 0, endIdx: -1 };
    }
    if (!this.loopRange) {
      return { startIdx: 0, endIdx: this.song.notes.length - 1 };
    }

    let startIdx = -1;
    let endIdx = -1;
    for (let i = 0; i < this.song.notes.length; i++) {
      const m = this.song.notes[i].measure;
      if (m >= this.loopRange.startMeasure && m <= this.loopRange.endMeasure) {
        if (startIdx === -1) startIdx = i;
        endIdx = i;
      }
    }

    if (startIdx === -1) {
      return { startIdx: 0, endIdx: this.song.notes.length - 1 };
    }
    return { startIdx, endIdx };
  }

  private findNextPlayableIndex(fromIdx: number, endIdx: number): number {
    if (!this.song) return -1;
    for (let i = Math.max(0, fromIdx); i <= endIdx && i < this.song.notes.length; i++) {
      if (isPlayableNote(this.song.notes[i])) {
        return i;
      }
    }
    return -1;
  }

  private countPlayableNotes(startIdx: number, endIdx: number): number {
    if (!this.song || endIdx < startIdx) return 0;
    let count = 0;
    for (let i = startIdx; i <= endIdx && i < this.song.notes.length; i++) {
      if (isPlayableNote(this.song.notes[i])) count += 1;
    }
    return count;
  }

  private resetWaitStats(): void {
    this.completedNotes = 0;
    this.firstTryHits = 0;
    this.missCount = 0;
    this.lastWrongHole = null;
    this.lastHitHole = null;
    this.currentStepHadMiss = false;
    this.resetWaitGate();
  }

  private resetWaitGate(): void {
    this.stepEnteredAt = nowMs();
    this.micMatchSince = null;
    this.requireMicReleaseForHole = null;
    this.lastWrongLoggedHole = null;
    this.lastWrongLoggedAt = 0;
  }

  private clearTimers(): void {
    if (this.noteTimer !== null) {
      clearTimeout(this.noteTimer);
      this.noteTimer = null;
    }
    for (const t of this.beatTimers) {
      clearTimeout(t);
    }
    this.beatTimers.clear();
  }

  private emit(): void {
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}

export const songPlayer = new SongPlayer();
