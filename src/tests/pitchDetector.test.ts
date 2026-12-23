import { describe, expect, it } from 'vitest';
import {
  detectPitchFromBuffer,
  frequencyToCentsDiff,
  getTremoloBeatHz,
  SongPlayer,
  type PitchReading,
} from '../audio';
import { findNearestHoleByFreq, HARMONICA_HOLES } from '../data/harmonicaLayout';
import type { Song } from '../data/types';

/**
 * Synthesizes a realistic dual-reed tremolo harmonica buffer:
 * - Upper & lower reeds detuned symmetrically by beatHz around centerFreq
 * - Rich brass free-reed harmonic overtones (1st..6th harmonics)
 * - Optional time offset (to sample arbitrary phases of the tremolo beat cycle)
 * - Optional deterministic pseudo-noise floor
 */
function synthesizeTremoloHarmonicaBuffer(params: {
  centerFreq: number;
  sampleRate: number;
  length?: number;
  beatHz?: number;
  harmonics?: number[];
  startTimeSec?: number;
  noiseAmp?: number;
}): Float32Array {
  const {
    centerFreq,
    sampleRate,
    length = 4096,
    beatHz = getTremoloBeatHz(centerFreq),
    harmonics = [1.0, 0.58, 0.42, 0.24, 0.14, 0.08],
    startTimeSec = 0,
    noiseAmp = 0.005,
  } = params;

  const buffer = new Float32Array(length);
  const f1 = centerFreq - beatHz / 2;
  const f2 = centerFreq + beatHz / 2;
  const nyquist = sampleRate * 0.48;

  // Simple deterministic LCG so test runs are 100% reproducible
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  let maxAbs = 0;
  for (let i = 0; i < length; i++) {
    const t = startTimeSec + i / sampleRate;
    let sample = 0;
    for (let h = 0; h < harmonics.length; h++) {
      const k = h + 1;
      const amp = harmonics[h];
      if (f2 * k >= nyquist) break;
      sample += amp * (Math.sin(2 * Math.PI * f1 * k * t) + Math.sin(2 * Math.PI * f2 * k * t));
    }
    sample += noiseAmp * nextRand();
    buffer[i] = sample;
    const abs = Math.abs(sample);
    if (abs > maxAbs) maxAbs = abs;
  }

  // Normalize peak to ~0.65 (realistic healthy mic input level)
  if (maxAbs > 0) {
    const scale = 0.65 / maxAbs;
    for (let i = 0; i < length; i++) {
      buffer[i] *= scale;
    }
  }
  return buffer;
}

describe('detectPitchFromBuffer (Easttop 24-hole C tremolo harmonica)', () => {
  for (const sampleRate of [44100, 48000]) {
    it(`detects all 24 holes within ±15 cents and exact hole match at ${sampleRate} Hz`, () => {
      for (const hole of HARMONICA_HOLES) {
        const harmonics =
          hole.action === 'blow'
            ? [1.0, 0.62, 0.44, 0.28, 0.18, 0.1]
            : [1.0, 0.54, 0.48, 0.22, 0.13, 0.07];

        const buffer = synthesizeTremoloHarmonicaBuffer({
          centerFreq: hole.frequency,
          sampleRate,
          length: 4096,
          harmonics,
        });

        const detected = detectPitchFromBuffer(buffer, sampleRate);
        expect(detected, `Hole ${hole.holeNumber} (${hole.noteName} ${hole.frequency} Hz) failed to detect`).not.toBeNull();
        if (!detected) continue;

        const centsError = Math.abs(frequencyToCentsDiff(detected.frequency, hole.frequency));
        expect(
          centsError,
          `Hole ${hole.holeNumber} (${hole.noteName}): expected ${hole.frequency} Hz, got ${detected.frequency.toFixed(2)} Hz (${centsError.toFixed(1)} cents off)`,
        ).toBeLessThanOrEqual(15);

        expect(detected.clarity).toBeGreaterThanOrEqual(0.8);
        expect(detected.rms).toBeGreaterThan(0.05);

        const matched = findNearestHoleByFreq(detected.frequency, 45);
        expect(matched, `Hole ${hole.holeNumber} did not map to any hole`).not.toBeNull();
        expect(matched?.hole.holeNumber).toBe(hole.holeNumber);
      }
    });
  }

  it('resists octave-up errors when 2nd reed harmonic is louder than the fundamental', () => {
    const sampleRate = 48000;
    const testHoles = [1, 3, 7, 9, 12, 15, 19, 21];

    for (const holeNumber of testHoles) {
      const hole = HARMONICA_HOLES[holeNumber - 1];
      const buffer = synthesizeTremoloHarmonicaBuffer({
        centerFreq: hole.frequency,
        sampleRate,
        length: 4096,
        harmonics: [0.85, 1.15, 0.5, 0.3, 0.15],
      });

      const detected = detectPitchFromBuffer(buffer, sampleRate);
      expect(detected, `Hole ${holeNumber} failed under strong 2nd harmonic`).not.toBeNull();
      if (!detected) continue;

      const centsError = Math.abs(frequencyToCentsDiff(detected.frequency, hole.frequency));
      expect(centsError).toBeLessThanOrEqual(15);
      expect(findNearestHoleByFreq(detected.frequency)?.hole.holeNumber).toBe(holeNumber);
    }
  });

  it('stays accurate across non-trough phases of a full dual-reed tremolo beat cycle', () => {
    const sampleRate = 48000;
    const hole9 = HARMONICA_HOLES[8]; // Middle Do C5 (523.25 Hz)
    const beatHz = getTremoloBeatHz(hole9.frequency);
    const beatPeriod = 1 / beatHz;

    // Sample 8 evenly spaced instants around a beat cycle; at least 6/8 should detect cleanly
    // (only the exact brief cancellation zero-crossing can dip below threshold).
    let accurateFrames = 0;
    for (let step = 0; step < 8; step++) {
      const startTimeSec = (step / 8) * beatPeriod;
      const buffer = synthesizeTremoloHarmonicaBuffer({
        centerFreq: hole9.frequency,
        sampleRate,
        length: 4096,
        beatHz,
        startTimeSec,
      });

      const detected = detectPitchFromBuffer(buffer, sampleRate);
      if (detected) {
        const cents = Math.abs(frequencyToCentsDiff(detected.frequency, hole9.frequency));
        expect(cents).toBeLessThanOrEqual(15);
        expect(findNearestHoleByFreq(detected.frequency)?.hole.holeNumber).toBe(9);
        accurateFrames += 1;
      }
    }

    expect(accurateFrames).toBeGreaterThanOrEqual(6);
  });

  it('returns null for silence and pure white noise', () => {
    const silence = new Float32Array(4096);
    expect(detectPitchFromBuffer(silence, 48000)).toBeNull();

    const noise = new Float32Array(4096);
    let seed = 42;
    for (let i = 0; i < noise.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      noise[i] = ((seed / 0xffffffff) * 2 - 1) * 0.25;
    }
    expect(detectPitchFromBuffer(noise, 48000)).toBeNull();
  });
});

describe('SongPlayer wait-for-note mode', () => {
  const miniSong: Song = {
    id: 'test-song',
    title: '测试短句',
    subtitle: '单元测试',
    difficulty: 1,
    difficultyLabel: '入门',
    bpm: 90,
    timeSignature: [4, 4],
    keySignature: '1=C',
    registerRange: '中音区',
    description: 'Unit test melody',
    learningFocus: 'Test wait mode',
    recommendedTips: [],
    notes: [
      { id: 'n1', holeNumber: 9, action: 'blow', jianpu: '1', beats: 1, measure: 1 },
      { id: 'n2', holeNumber: null, action: 'rest', jianpu: '0', beats: 1, measure: 1 },
      { id: 'n3', holeNumber: 9, action: 'blow', jianpu: '1', beats: 1, measure: 1 },
      { id: 'n4', holeNumber: 13, action: 'blow', jianpu: '5', beats: 1, measure: 1 },
    ],
  };

  it('auto-skips rests, records misses, and completes on simulated hole inputs', () => {
    let completed = false;
    const player = new SongPlayer({
      onComplete: () => {
        completed = true;
      },
    });
    player.loadSong(miniSong);
    player.setMode('wait');
    player.start();

    expect(player.getState().activeNoteIndex).toBe(0);
    expect(player.getState().activeHole?.holeNumber).toBe(9);

    // Wrong hole should record miss and NOT advance
    expect(player.submitSimulatedHole(10)).toBe(false);
    expect(player.getState().activeNoteIndex).toBe(0);
    expect(player.getState().lastWrongHole).toBe(10);
    expect(player.getState().stats.missCount).toBe(1);

    // Correct hole 9 should advance past rest (index 1) straight to index 2!
    expect(player.submitSimulatedHole(9)).toBe(true);
    expect(player.getState().activeNoteIndex).toBe(2);
    expect(player.getState().lastWrongHole).toBeNull();

    // Hit index 2 (hole 9) and index 3 (hole 13)
    expect(player.submitSimulatedHole(9)).toBe(true);
    expect(player.getState().activeNoteIndex).toBe(3);

    expect(player.submitSimulatedHole(13)).toBe(true);
    expect(player.getState().status).toBe('completed');
    expect(completed).toBe(true);
    expect(player.getState().stats.completedNotes).toBe(3);
    expect(player.getState().stats.firstTryHits).toBe(2);
    expect(player.getState().stats.accuracy).toBe(67);
    player.dispose();
  });

  it('advances on stable live mic hold (~120ms) without double-triggering repeated notes', () => {
    const player = new SongPlayer({ micHoldMs: 120 });
    player.loadSong(miniSong);
    player.setMode('wait');
    player.start();

    const hole9 = HARMONICA_HOLES[8];
    const hole13 = HARMONICA_HOLES[12];

    const makeReading = (hole: typeof hole9 | null, timestamp: number): PitchReading => ({
      frequency: hole?.frequency ?? null,
      clarity: hole ? 0.96 : 0,
      rms: hole ? 0.2 : 0.002,
      centsOff: 0,
      matchedHole: hole,
      isStable: Boolean(hole),
      stableDurationMs: hole ? 150 : 0,
      timestamp,
    });

    // Hold hole 9 from t=1000 to t=1130 -> advances from note 0 (skipping rest 1) to note 2 (also hole 9!)
    player.submitPitchReading(makeReading(hole9, 1000));
    expect(player.getState().activeNoteIndex).toBe(0);
    player.submitPitchReading(makeReading(hole9, 1130));
    expect(player.getState().activeNoteIndex).toBe(2);

    // Immediately continuing to hold hole 9 at t=1160..1290 must NOT double-trigger note 2
    player.submitPitchReading(makeReading(hole9, 1160));
    player.submitPitchReading(makeReading(hole9, 1290));
    expect(player.getState().activeNoteIndex).toBe(2);

    // Brief silence releases the re-trigger lock, then a fresh 120ms hold advances to note 3
    player.submitPitchReading(makeReading(null, 1320));
    player.submitPitchReading(makeReading(hole9, 1360));
    player.submitPitchReading(makeReading(hole9, 1490));
    expect(player.getState().activeNoteIndex).toBe(3);

    // Hold hole 13 for 120ms -> completes!
    player.submitPitchReading(makeReading(hole13, 1550));
    player.submitPitchReading(makeReading(hole13, 1680));
    expect(player.getState().status).toBe('completed');
    player.dispose();
  });
});
