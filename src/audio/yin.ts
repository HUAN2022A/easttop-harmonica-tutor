/**
 * Pure YIN pitch detection algorithm tuned for a 24-hole C-key Tremolo Harmonica.
 *
 * Key adaptations for tremolo harmonica acoustics:
 * - Covers ~150 Hz to 2400 Hz (comfortably spanning low register ~196 Hz through high C7 ~2093 Hz).
 * - Uses Cumulative Mean Normalized Difference Function (CMNDF) with adaptive octave-error guard
 *   so strong 2nd/3rd reed harmonics do not trigger octave-up errors.
 * - Uses parabolic interpolation on the raw difference function d(tau) around the local minimum
 *   for sub-cent accuracy even at high frequencies (~2093 Hz where tau ~ 21 samples).
 * - Resilient to dual-reed tremolo amplitude modulation (2–5 Hz beating).
 */

export interface PitchDetectionOptions {
  /** Minimum detectable fundamental frequency in Hz (default: 165, covering Hole 1 G3 = 196 Hz). */
  minFreq?: number;
  /** Maximum detectable fundamental frequency in Hz (default: 2850, covering Hole 23 E7 = 2637 Hz). */
  maxFreq?: number;
  /** Minimum RMS amplitude to consider non-silent (default: 0.012). */
  minRms?: number;
  /** Maximum YIN CMNDF dip accepted as periodic (default: 0.20, i.e. clarity >= 0.80). */
  threshold?: number;
}

export interface RawPitchResult {
  frequency: number;
  clarity: number;
  rms: number;
}

const DEFAULT_MIN_FREQ = 165;
const DEFAULT_MAX_FREQ = 2850;
const DEFAULT_MIN_RMS = 0.012;
const DEFAULT_THRESHOLD = 0.2;

/**
 * Pure, zero-dependency YIN pitch detector operating on a mono PCM Float32Array.
 * Returns null if the signal is too quiet, aperiodic, or outside the configured frequency band.
 */
export function detectPitchFromBuffer(
  buffer: Float32Array,
  sampleRate: number,
  options: PitchDetectionOptions = {},
): RawPitchResult | null {
  const n = buffer.length;
  if (n < 64 || sampleRate <= 0) return null;

  const minFreq = options.minFreq ?? DEFAULT_MIN_FREQ;
  const maxFreq = options.maxFreq ?? DEFAULT_MAX_FREQ;
  const minRms = options.minRms ?? DEFAULT_MIN_RMS;
  const threshold = options.threshold ?? DEFAULT_THRESHOLD;

  // 1. Remove DC offset and compute RMS energy
  let mean = 0;
  for (let i = 0; i < n; i++) {
    mean += buffer[i];
  }
  mean /= n;

  let sumSq = 0;
  const centered = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = buffer[i] - mean;
    centered[i] = v;
    sumSq += v * v;
  }

  const rms = Math.sqrt(sumSq / n);
  if (!Number.isFinite(rms) || rms < minRms) {
    return null;
  }

  // 2. Lag bounds from frequency range
  const tauMin = Math.max(2, Math.floor(sampleRate / maxFreq));
  const rawTauMax = Math.ceil(sampleRate / minFreq);
  const maxAllowedTau = Math.floor(n / 2) - 2;
  const tauMax = Math.min(rawTauMax, maxAllowedTau);

  if (tauMax <= tauMin + 2) {
    return null;
  }

  // Integration window size W: keep enough cycles without exceeding buffer bounds.
  // Cap W at 2048 samples (~42ms at 48kHz) so dual-reed beating stays quasi-stationary inside the window.
  const windowSize = Math.min(2048, n - tauMax - 2);
  if (windowSize < tauMax) {
    return null;
  }

  // 3. Difference function d(tau) for tau in [0..tauMax + 1]
  // Compute from tau = 1 so CMNDF running sum is exact.
  const limitTau = tauMax + 1;
  const diff = new Float32Array(limitTau + 1);
  for (let tau = 1; tau <= limitTau; tau++) {
    let sum = 0;
    for (let j = 0; j < windowSize; j++) {
      const delta = centered[j] - centered[j + tau];
      sum += delta * delta;
    }
    diff[tau] = sum;
  }

  // 4. Cumulative Mean Normalized Difference Function (CMNDF)
  const cmndf = new Float32Array(limitTau + 1);
  cmndf[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= limitTau; tau++) {
    runningSum += diff[tau];
    cmndf[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
  }

  // Find global minimum within [tauMin, tauMax] to calibrate adaptive threshold
  let globalMinVal = Number.POSITIVE_INFINITY;
  let globalMinTau = -1;
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (cmndf[tau] < globalMinVal) {
      globalMinVal = cmndf[tau];
      globalMinTau = tau;
    }
  }

  if (globalMinTau < 0 || globalMinVal > threshold) {
    return null;
  }

  // 5. Absolute threshold search: first local minimum below adaptive threshold.
  // Using min(threshold, max(0.08, globalMinVal + 0.05)) prevents a noisy harmonic dip
  // from beating a much deeper fundamental minimum while still picking T0 over 2*T0.
  const adaptiveThreshold = Math.min(threshold, Math.max(0.08, globalMinVal + 0.05));
  let bestTau = -1;

  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (cmndf[tau] < adaptiveThreshold) {
      // Walk down to the bottom of this local valley
      let t = tau;
      while (t + 1 <= tauMax && cmndf[t + 1] < cmndf[t]) {
        t++;
      }
      bestTau = t;
      break;
    }
  }

  if (bestTau < 0) {
    bestTau = globalMinTau;
  }

  // 6. Octave-up harmonic guard:
  // Harmonica reeds (especially draw reeds) can have a dominant 2nd harmonic.
  // If 2 * bestTau is within range and has a substantially cleaner dip, prefer 2 * bestTau.
  const doubledCenter = bestTau * 2;
  if (doubledCenter <= tauMax - 1 && cmndf[bestTau] > 0.03) {
    let localMinTau = doubledCenter;
    let localMinVal = cmndf[doubledCenter];
    const searchRadius = Math.max(2, Math.round(bestTau * 0.06));
    const start = Math.max(tauMin, doubledCenter - searchRadius);
    const end = Math.min(tauMax, doubledCenter + searchRadius);
    for (let t = start; t <= end; t++) {
      if (cmndf[t] < localMinVal) {
        localMinVal = cmndf[t];
        localMinTau = t;
      }
    }
    if (localMinVal < cmndf[bestTau] * 0.45) {
      bestTau = localMinTau;
    }
  }

  const clarity = Math.max(0, Math.min(1, 1 - cmndf[bestTau]));
  if (cmndf[bestTau] > threshold) {
    return null;
  }

  // 7. Parabolic interpolation on raw diff[tau] (symmetric around true period)
  let refinedTau = bestTau;
  // Re-center on local minimum of raw diff within ±1 sample
  let rawCenter = bestTau;
  if (rawCenter > 1 && diff[rawCenter - 1] < diff[rawCenter]) {
    rawCenter -= 1;
  } else if (rawCenter < limitTau && diff[rawCenter + 1] < diff[rawCenter]) {
    rawCenter += 1;
  }

  if (rawCenter > 1 && rawCenter < limitTau) {
    const y0 = diff[rawCenter - 1];
    const y1 = diff[rawCenter];
    const y2 = diff[rawCenter + 1];
    const denom = 2 * (y0 - 2 * y1 + y2);
    if (Math.abs(denom) > 1e-12) {
      const shift = (y0 - y2) / denom;
      if (Number.isFinite(shift) && Math.abs(shift) <= 1) {
        refinedTau = rawCenter + shift;
      }
    }
  }

  const frequency = sampleRate / refinedTau;
  if (!Number.isFinite(frequency) || frequency < minFreq * 0.95 || frequency > maxFreq * 1.05) {
    return null;
  }

  return {
    frequency,
    clarity,
    rms,
  };
}

/**
 * Helper to compute deviation in musical cents between detected and reference frequency.
 * Positive = sharp (偏高), Negative = flat (偏低).
 */
export function frequencyToCentsDiff(detectedFreq: number, targetFreq: number): number {
  if (detectedFreq <= 0 || targetFreq <= 0) return 0;
  return 1200 * Math.log2(detectedFreq / targetFreq);
}
