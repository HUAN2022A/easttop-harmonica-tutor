/**
 * Core domain types for the Easttop (东方鼎) 24-hole C-key Tremolo Harmonica
 * interactive beginner learning application.
 *
 * Acoustic & Layout Standard:
 * - Asian / Chinese Solo-Tuned 24-hole C Tremolo Harmonica (e.g. Easttop T2403 / T2406S)
 * - 48 reeds arranged as 24 vertically-paired double holes (上下双排 48 格 = 24 组音孔)
 * - Strict alternating Blow/Draw parity: Odd holes (1,3,...,23) = Blow (吹), Even holes (2,4,...,24) = Draw (吸)
 * - Primary middle-Do benchmark: Hole 9 Blow = 中音 1 (C5, 523.25 Hz — one octave above piano Middle C4 at Hole 3)
 */

export type BreathAction = 'blow' | 'draw';

export type NoteAction = 'blow' | 'draw' | 'rest';

export type SolfegeName = 'Do' | 'Re' | 'Mi' | 'Fa' | 'Sol' | 'La' | 'Si';

export type JianpuDigit = '1' | '2' | '3' | '4' | '5' | '6' | '7';

export type RegisterName = 'low' | 'mid' | 'high' | 'superhigh';

/**
 * Octave offset relative to the harmonica's Middle register (中音区 1–7, C5–B5):
 * -2 = 倍低音 (Hole 1: G3, 5̣̣)
 * -1 = 低音区 (Holes 2–8: C4–B4, 1̣–7̣)
 *  0 = 中音区 (Holes 9–14, 16: C5–B5, 1–7)
 *  1 = 高音区 (Holes 15, 17–20, 22, 24: C6–B6, 1̇–7̇)
 *  2 = 倍高音 (Holes 21, 23: C7, E7, 1̈, 3̈)
 */
export type OctaveOffset = -2 | -1 | 0 | 1 | 2;

export interface HarmonicaHole {
  /** Physical column index from left (low) to right (high): 1..24 */
  holeNumber: number;
  /** Strictly 'blow' for odd holes, 'draw' for even holes */
  action: BreathAction;
  /** True scientific acoustic pitch sounded by a C-key 24-hole tremolo harmonica (e.g. 'G3', 'C4', 'C5', 'E7') */
  noteName: string;
  /** Numbered musical notation (简谱) with low/high dots, e.g. '5̣̣', '1̣', '1', '1̇', '1̈' */
  jianpu: string;
  /** Bare scale degree digit '1'..'7' (useful for custom dot rendering in UI) */
  jianpuDigit: JianpuDigit;
  /** Friendly Chinese pitch label, e.g. '中音1', '低音5', '高音1', '倍高音1', '倍低音5' */
  jianpuLabel: string;
  /** Octave offset relative to 中音区 (0 = mid) */
  octaveOffset: OctaveOffset;
  /** Solfege syllable */
  solfege: SolfegeName;
  /** Standard MIDI note number (55 for G3 .. 100 for E7) */
  midi: number;
  /** Equal-temperament center frequency in Hz (A4 = 440 Hz) */
  frequency: number;
  /** Pedagogical register grouping */
  register: RegisterName;
  /** True ONLY on Hole 9 — the primary 中音 1 (Do) landmark on an Easttop 24-hole C harmonica */
  isMiddleC?: boolean;
  /** True on Do/C comb landmark holes (3, 9, 15, 21) where Easttop prints C/Do markers */
  isMarkDot?: boolean;
  /** Concise Chinese coaching tip for beginners on this hole */
  beginnerTip?: string;
}

export interface HarmonicaMetadata {
  brand: string;
  modelReference: string;
  key: string;
  holeCount: number;
  reedCount: number;
  tuningSystem: string;
  middleDoHole: number;
  markDotHoles: number[];
  freqRangeHz: {
    min: number;
    max: number;
  };
  pitchNote: string;
  doubleRowExplanation: string;
  parityRule: string;
  octaveCrossingQuirk: string;
}

export interface NearestHoleMatch {
  hole: HarmonicaHole;
  /** Pitch deviation in cents (detected vs target hole center frequency) */
  centsOff: number;
}

export interface AdjacentMistakeHint {
  targetHole: number;
  detectedHole: number;
  severity: 'match' | 'adjacent' | 'wrong-breath' | 'octave' | 'far';
  /** Direction the learner needs to shift the harmonica/mouth to reach targetHole */
  direction: 'none' | 'left' | 'right';
  /** Signed hole delta: targetHole - detectedHole (>0 move right, <0 move left) */
  stepsToTarget: number;
  /** True when the detected hole has the opposite breath action from targetHole */
  breathMismatch: boolean;
  /** Short headline coaching cue */
  summary: string;
  /** Warm, actionable explanation for beginners */
  detail: string;
}

export interface NoteEvent {
  id: string;
  /** 1..24 for sounded notes, null for rests */
  holeNumber: number | null;
  action: NoteAction;
  /** Must match HARMONICA_HOLES[holeNumber - 1].jianpu for sounded notes, or '0' for rest */
  jianpu: string;
  /** Optional bare digit & octave offset for crisp UI rendering */
  jianpuDigit?: JianpuDigit | '0';
  octaveOffset?: OctaveOffset;
  lyric?: string;
  /** Duration in quarter-note beats (e.g. 0.5, 1, 1.5, 2, 3, 4) */
  beats: number;
  /** 1-indexed measure number */
  measure: number;
  /** True if sustained/tied from previous note */
  isTie?: boolean;
  /** Optional performance hint for tricky transitions */
  tip?: string;
}

export interface Song {
  id: string;
  title: string;
  subtitle: string;
  difficulty: 1 | 2 | 3;
  difficultyLabel: string;
  bpm: number;
  timeSignature: [number, number];
  keySignature: string;
  registerRange: string;
  description: string;
  learningFocus: string;
  recommendedTips: string[];
  notes: NoteEvent[];
}

export interface LessonExampleNote {
  holeNumber: number;
  action: BreathAction;
  jianpu: string;
  beats: number;
  label?: string;
}

export interface LessonExample {
  id: string;
  title: string;
  description: string;
  bpm: number;
  notes: LessonExampleNote[];
}

export type LessonIllustrationKey =
  | 'structure'
  | 'posture'
  | 'breath'
  | 'scale-mid'
  | 'octave-cross'
  | 'rhythm'
  | 'tremolo';

export interface LessonStep {
  id: string;
  title: string;
  summary: string;
  body: string[];
  keyPoints: string[];
  illustration?: LessonIllustrationKey;
  highlightHoles?: number[];
  example?: LessonExample;
}

export interface LessonDrill {
  id: string;
  title: string;
  instruction: string;
  /** Ordered target hole numbers (1..24) the learner must play */
  targetHoles: number[];
  successMessage: string;
  hint: string;
}

export interface CommonMistake {
  problem: string;
  cause: string;
  fix: string;
}

export interface Lesson {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  durationMinutes: number;
  difficulty: '入门' | '基础' | '进阶预览';
  goal: string;
  focusHoles: number[];
  steps: LessonStep[];
  drills: LessonDrill[];
  commonMistakes: CommonMistake[];
}

export interface CareTip {
  id: string;
  category: 'before' | 'during' | 'after' | 'storage' | 'warning';
  categoryLabel: string;
  title: string;
  description: string;
  actionPoints: string[];
}

export interface DailyPlanItem {
  id: string;
  order: number;
  title: string;
  durationMinutes: number;
  focus: string;
  description: string;
  targetHoles?: number[];
  recommendedTab?: 'free' | 'lessons' | 'practice' | 'tuner';
}

export interface BeginnerFaq {
  id: string;
  question: string;
  shortAnswer: string;
  detail: string;
  relatedHoles?: number[];
}
