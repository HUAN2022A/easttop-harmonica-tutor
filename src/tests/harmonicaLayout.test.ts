import { describe, expect, it } from 'vitest';
import {
  BEGINNER_FAQS,
  CARE_TIPS,
  DAILY_PRACTICE_PLAN,
  findHolesByMidi,
  findNearestHoleByFreq,
  getAdjacentMistakeHint,
  getHoleByNumber,
  HARMONICA_HOLES,
  HARMONICA_METADATA,
  LESSONS,
  SONGS,
} from '../data';

function midiToEqualTempFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

describe('HARMONICA_HOLES (Easttop 24-hole C-key Tremolo Layout)', () => {
  it('contains exactly 24 holes numbered 1..24 in order', () => {
    expect(HARMONICA_HOLES).toHaveLength(24);
    expect(HARMONICA_METADATA.holeCount).toBe(24);
    expect(HARMONICA_METADATA.reedCount).toBe(48);

    HARMONICA_HOLES.forEach((hole, index) => {
      expect(hole.holeNumber).toBe(index + 1);
      expect(getHoleByNumber(index + 1)).toEqual(hole);
    });
  });

  it('enforces strict alternating blow/draw parity (odd = blow, even = draw)', () => {
    for (const hole of HARMONICA_HOLES) {
      const expectedAction = hole.holeNumber % 2 === 1 ? 'blow' : 'draw';
      expect(hole.action, `Hole ${hole.holeNumber} parity mismatch`).toBe(expectedAction);
    }
  });

  it('has strictly ascending pitches along the blow row and draw row independently, with unique MIDI values', () => {
    const blowHoles = HARMONICA_HOLES.filter((h) => h.action === 'blow');
    const drawHoles = HARMONICA_HOLES.filter((h) => h.action === 'draw');

    expect(blowHoles).toHaveLength(12);
    expect(drawHoles).toHaveLength(12);

    for (let i = 1; i < blowHoles.length; i++) {
      expect(blowHoles[i].midi).toBeGreaterThan(blowHoles[i - 1].midi);
      expect(blowHoles[i].frequency).toBeGreaterThan(blowHoles[i - 1].frequency);
    }

    for (let i = 1; i < drawHoles.length; i++) {
      expect(drawHoles[i].midi).toBeGreaterThan(drawHoles[i - 1].midi);
      expect(drawHoles[i].frequency).toBeGreaterThan(drawHoles[i - 1].frequency);
    }

    // All 24 MIDI notes are distinct across the C-major East Asian solo-tuned 24-hole layout
    const midiSet = new Set(HARMONICA_HOLES.map((h) => h.midi));
    expect(midiSet.size).toBe(24);

    // Every hole matches its equal-temperament frequency within 0.05 Hz
    for (const hole of HARMONICA_HOLES) {
      const expectedFreq = midiToEqualTempFreq(hole.midi);
      expect(Math.abs(hole.frequency - expectedFreq)).toBeLessThan(0.05);
      expect(findHolesByMidi(hole.midi)).toEqual([hole]);
    }
  });

  it('marks Hole 9 as primary Middle Do (C5, 523.25 Hz) and C-dots on Holes 3, 9, 15, 21', () => {
    const middleHoles = HARMONICA_HOLES.filter((h) => h.isMiddleC);
    expect(middleHoles).toHaveLength(1);
    expect(middleHoles[0].holeNumber).toBe(9);
    expect(middleHoles[0].action).toBe('blow');
    expect(middleHoles[0].noteName).toBe('C5');
    expect(middleHoles[0].jianpu).toBe('1');
    expect(middleHoles[0].midi).toBe(72);

    const markDots = HARMONICA_HOLES.filter((h) => h.isMarkDot).map((h) => h.holeNumber);
    expect(markDots).toEqual([3, 9, 15, 21]);
    expect(HARMONICA_METADATA.middleDoHole).toBe(9);
    expect(HARMONICA_METADATA.markDotHoles).toEqual([3, 9, 15, 21]);

    // Verify classic octave-crossing inversion: Hole 15 = high 1̇ (C6) blow, Hole 16 = mid 7 (B5) draw
    const hole15 = getHoleByNumber(15)!;
    const hole16 = getHoleByNumber(16)!;
    expect(hole15.action).toBe('blow');
    expect(hole15.noteName).toBe('C6');
    expect(hole15.midi).toBe(84);
    expect(hole16.action).toBe('draw');
    expect(hole16.noteName).toBe('B5');
    expect(hole16.midi).toBe(83);
  });

  it('maps frequencies and generates accurate mistake hints via helpers', () => {
    for (const hole of HARMONICA_HOLES) {
      const match = findNearestHoleByFreq(hole.frequency, 5);
      expect(match).not.toBeNull();
      expect(match?.hole.holeNumber).toBe(hole.holeNumber);
      expect(Math.abs(match?.centsOff ?? 999)).toBeLessThan(0.5);
    }

    expect(findNearestHoleByFreq(0)).toBeNull();
    expect(findNearestHoleByFreq(-100)).toBeNull();

    // Exact hit
    const matchHint = getAdjacentMistakeHint(9, 9);
    expect(matchHint.severity).toBe('match');
    expect(matchHint.direction).toBe('none');

    // Classic 15 <-> 16 inversion
    const crossHint = getAdjacentMistakeHint(16, 15);
    expect(crossHint.severity).toBe('adjacent');
    expect(crossHint.direction).toBe('right');
    expect(crossHint.breathMismatch).toBe(true);

    // Same scale degree, wrong octave (Hole 3 Low 1̣ vs Hole 9 Mid 1)
    const octaveHint = getAdjacentMistakeHint(9, 3);
    expect(octaveHint.severity).toBe('octave');
    expect(octaveHint.direction).toBe('right');
    expect(octaveHint.stepsToTarget).toBe(6);
  });
});

describe('SONGS data integrity against HARMONICA_HOLES', () => {
  it('contains all 6 beginner songs with unique IDs and valid metadata', () => {
    expect(SONGS).toHaveLength(6);
    const ids = new Set(SONGS.map((s) => s.id));
    expect(ids.size).toBe(6);

    for (const song of SONGS) {
      expect(song.bpm).toBeGreaterThanOrEqual(40);
      expect(song.bpm).toBeLessThanOrEqual(180);
      expect(song.notes.length).toBeGreaterThan(0);
    }
  });

  it('verifies EVERY single note in ALL 6 songs matches HARMONICA_HOLES holeNumber, action, and jianpu', () => {
    for (const song of SONGS) {
      const noteIds = new Set<string>();

      for (const note of song.notes) {
        expect(noteIds.has(note.id), `Duplicate note id "${note.id}" in song "${song.title}"`).toBe(false);
        noteIds.add(note.id);
        expect(note.beats, `Invalid beats on ${song.id}/${note.id}`).toBeGreaterThan(0);
        expect(note.measure, `Invalid measure on ${song.id}/${note.id}`).toBeGreaterThanOrEqual(1);

        if (note.action === 'rest') {
          expect(note.holeNumber, `Rest note ${song.id}/${note.id} must have null holeNumber`).toBeNull();
          expect(note.jianpu, `Rest note ${song.id}/${note.id} should have jianpu "0"`).toBe('0');
        } else {
          expect(
            note.holeNumber,
            `Sounded note ${song.id}/${note.id} must have a valid holeNumber`,
          ).not.toBeNull();

          const hole = getHoleByNumber(note.holeNumber!);
          expect(
            hole,
            `Song "${song.title}" note ${note.id} references invalid hole ${note.holeNumber}`,
          ).toBeDefined();

          if (hole) {
            expect(
              note.action,
              `Song "${song.title}" note ${note.id} (hole ${hole.holeNumber}): action "${note.action}" != "${hole.action}"`,
            ).toBe(hole.action);

            expect(
              note.jianpu,
              `Song "${song.title}" note ${note.id} (hole ${hole.holeNumber}): jianpu "${note.jianpu}" != "${hole.jianpu}"`,
            ).toBe(hole.jianpu);

            if (note.jianpuDigit !== undefined) {
              expect(
                note.jianpuDigit,
                `Song "${song.title}" note ${note.id} jianpuDigit mismatch`,
              ).toBe(hole.jianpuDigit);
            }
            if (note.octaveOffset !== undefined) {
              expect(
                note.octaveOffset,
                `Song "${song.title}" note ${note.id} octaveOffset mismatch`,
              ).toBe(hole.octaveOffset);
            }
          }
        }
      }
    }
  });
});

describe('LESSONS & CARE GUIDE data integrity against HARMONICA_HOLES', () => {
  it('contains 6 structured lessons whose examples, highlightHoles, focusHoles, and drills are all valid', () => {
    expect(LESSONS).toHaveLength(6);

    LESSONS.forEach((lesson, idx) => {
      expect(lesson.number).toBe(idx + 1);
      expect(lesson.steps.length).toBeGreaterThan(0);
      expect(lesson.drills.length).toBeGreaterThan(0);

      for (const h of lesson.focusHoles) {
        expect(getHoleByNumber(h), `Lesson ${lesson.number} invalid focusHole ${h}`).toBeDefined();
      }

      for (const step of lesson.steps) {
        if (step.highlightHoles) {
          for (const h of step.highlightHoles) {
            expect(
              getHoleByNumber(h),
              `Lesson ${lesson.number} step ${step.id} invalid highlightHole ${h}`,
            ).toBeDefined();
          }
        }

        if (step.example) {
          expect(step.example.notes.length).toBeGreaterThan(0);
          for (const exNote of step.example.notes) {
            const hole = getHoleByNumber(exNote.holeNumber);
            expect(
              hole,
              `Lesson ${lesson.number} example ${step.example.id} invalid hole ${exNote.holeNumber}`,
            ).toBeDefined();
            if (hole) {
              expect(
                exNote.action,
                `Lesson ${lesson.number} example ${step.example.id} hole ${hole.holeNumber} action mismatch`,
              ).toBe(hole.action);
              expect(
                exNote.jianpu,
                `Lesson ${lesson.number} example ${step.example.id} hole ${hole.holeNumber} jianpu mismatch`,
              ).toBe(hole.jianpu);
              expect(exNote.beats).toBeGreaterThan(0);
            }
          }
        }
      }

      for (const drill of lesson.drills) {
        expect(drill.targetHoles.length).toBeGreaterThan(0);
        for (const targetHole of drill.targetHoles) {
          expect(
            getHoleByNumber(targetHole),
            `Lesson ${lesson.number} drill ${drill.id} invalid targetHole ${targetHole}`,
          ).toBeDefined();
        }
      }
    });
  });

  it('validates care guide, FAQs, and 10-minute daily plan hole references', () => {
    expect(CARE_TIPS.length).toBeGreaterThan(0);
    expect(BEGINNER_FAQS.length).toBeGreaterThan(0);
    expect(DAILY_PRACTICE_PLAN.length).toBeGreaterThan(0);

    const totalMinutes = DAILY_PRACTICE_PLAN.reduce((sum, item) => sum + item.durationMinutes, 0);
    expect(totalMinutes).toBe(10);

    for (const item of DAILY_PRACTICE_PLAN) {
      for (const h of item.targetHoles ?? []) {
        expect(getHoleByNumber(h), `Daily plan ${item.id} invalid hole ${h}`).toBeDefined();
      }
    }

    for (const faq of BEGINNER_FAQS) {
      for (const h of faq.relatedHoles ?? []) {
        expect(getHoleByNumber(h), `FAQ ${faq.id} invalid hole ${h}`).toBeDefined();
      }
    }
  });
});
