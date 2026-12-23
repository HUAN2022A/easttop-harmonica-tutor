import type {
  AdjacentMistakeHint,
  HarmonicaHole,
  HarmonicaMetadata,
  NearestHoleMatch,
} from './types';

/**
 * Authoritative metadata for an Easttop (东方鼎) 24-hole C-key Tremolo Harmonica
 * (Asian / Chinese standard 24-hole layout, e.g. T2403 / T2406S).
 */
export const HARMONICA_METADATA: HarmonicaMetadata = {
  brand: 'Easttop 东方鼎',
  modelReference: '24孔 C调双排复音口琴（T2403 / T2406S 亚式独奏标准排列）',
  key: 'C',
  holeCount: 24,
  reedCount: 48,
  tuningSystem: '亚式独奏大调排列（East Asian 24-Hole Tremolo Layout）',
  middleDoHole: 9,
  markDotHoles: [3, 9, 15, 21],
  freqRangeHz: {
    min: 196.0,
    max: 2637.02,
  },
  pitchNote:
    '24孔 C 调复音口琴的实际声学音高比钢琴记谱高一个八度：第 3 孔（低音 1̣）实际发钢琴中央 C4（261.63 Hz），最常用的第 9 孔（中音 1）实际发 C5（523.25 Hz），因此音色格外清亮通透。',
  doubleRowExplanation:
    '琴格看似有上下两排共 48 个小方格，其实上下对应的两格属于同一孔、发同一个音！上下两片磷青铜簧片刻意保留几音分的微差，同时发声会产生柔和的声波“拍频”，这就是复音口琴标志性的水波般颤音。吹奏时嘴唇要同时含住上下两格。',
  parityRule:
    '整支琴严格遵循“奇数孔吹气（1、3、5 组成主和弦）、偶数孔吸气（2、4、6、7 组成级进音）”的吹吸交替规律。',
  octaveCrossingQuirk:
    '中音区 1–6（第 9–14 孔）从左到右完全顺排；但因为吸音有 4 个（2/4/6/7）而吹音只有 3 个（1/3/5），跨越八度时会出现错位——最经典的新手陷阱是“第 15 孔吹气为高音 1̇，第 16 孔吸气才是中音 7”，吹 6→7→1̇ 需要走“14吸 → 16吸 → 15吹”。',
};

/**
 * Complete verified 24-hole Easttop C-key tremolo harmonica layout (Holes 1..24, left to right).
 *
 * Every single hole has a unique MIDI pitch and equal-temperament frequency (A4 = 440 Hz):
 * - Blow (odd):  G3(1), C4(3), E4(5), G4(7), C5(9), E5(11), G5(13), C6(15), E6(17), G6(19), C7(21), E7(23)
 * - Draw (even): D4(2), F4(4), A4(6), B4(8), D5(10), F5(12), A5(14), B5(16), D6(18), F6(20), A6(22), B6(24)
 */
export const HARMONICA_HOLES: readonly HarmonicaHole[] = [
  {
    holeNumber: 1,
    action: 'blow',
    noteName: 'G3',
    jianpu: '5̣̣',
    jianpuDigit: '5',
    jianpuLabel: '倍低音5',
    octaveOffset: -2,
    solfege: 'Sol',
    midi: 55,
    frequency: 196.0,
    register: 'low',
    beginnerTip: '最左侧的补充倍低音，簧片较长，需要口腔打开、深沉缓吹才易起振。',
  },
  {
    holeNumber: 2,
    action: 'draw',
    noteName: 'D4',
    jianpu: '2̣',
    jianpuDigit: '2',
    jianpuLabel: '低音2',
    octaveOffset: -1,
    solfege: 'Re',
    midi: 62,
    frequency: 293.66,
    register: 'low',
    beginnerTip: '低音区错位点：低音 2̣（第 2 孔吸）位于低音 1̣（第 3 孔吹）的左侧！',
  },
  {
    holeNumber: 3,
    action: 'blow',
    noteName: 'C4',
    jianpu: '1̣',
    jianpuDigit: '1',
    jianpuLabel: '低音1',
    octaveOffset: -1,
    solfege: 'Do',
    midi: 60,
    frequency: 261.63,
    register: 'low',
    isMarkDot: true,
    beginnerTip: '低音区 Do 定位点（物理音高对应钢琴中央 C4），琴格通常印有 C 标志。',
  },
  {
    holeNumber: 4,
    action: 'draw',
    noteName: 'F4',
    jianpu: '4̣',
    jianpuDigit: '4',
    jianpuLabel: '低音4',
    octaveOffset: -1,
    solfege: 'Fa',
    midi: 65,
    frequency: 349.23,
    register: 'low',
    beginnerTip: '低音 4̣ 位于低音 3̣（第 5 孔）左侧，吸气时喉咙放松、不要猛吸。',
  },
  {
    holeNumber: 5,
    action: 'blow',
    noteName: 'E4',
    jianpu: '3̣',
    jianpuDigit: '3',
    jianpuLabel: '低音3',
    octaveOffset: -1,
    solfege: 'Mi',
    midi: 64,
    frequency: 329.63,
    register: 'low',
    beginnerTip: '低音 Mi，与第 3 孔、第 7 孔组成低音主和弦（1̣-3̣-5̣）。',
  },
  {
    holeNumber: 6,
    action: 'draw',
    noteName: 'A4',
    jianpu: '6̣',
    jianpuDigit: '6',
    jianpuLabel: '低音6',
    octaveOffset: -1,
    solfege: 'La',
    midi: 69,
    frequency: 440.0,
    register: 'low',
    beginnerTip: '低音 6̣ 在低音 5̣（第 7 孔）左侧，物理音高恰好是 440 Hz 标准 A4。',
  },
  {
    holeNumber: 7,
    action: 'blow',
    noteName: 'G4',
    jianpu: '5̣',
    jianpuDigit: '5',
    jianpuLabel: '低音5',
    octaveOffset: -1,
    solfege: 'Sol',
    midi: 67,
    frequency: 392.0,
    register: 'low',
    beginnerTip: '超高频常用低音！《两只老虎》《送别》《茉莉花》都会用到，在中音 1（第 9 孔）往左数 2 孔。',
  },
  {
    holeNumber: 8,
    action: 'draw',
    noteName: 'B4',
    jianpu: '7̣',
    jianpuDigit: '7',
    jianpuLabel: '低音7',
    octaveOffset: -1,
    solfege: 'Si',
    midi: 71,
    frequency: 493.88,
    register: 'low',
    beginnerTip: '紧挨中音 1（第 9 孔）左侧，从 1 向下走到 7̣ 只需左移 1 孔并轻轻吸气。',
  },
  {
    holeNumber: 9,
    action: 'blow',
    noteName: 'C5',
    jianpu: '1',
    jianpuDigit: '1',
    jianpuLabel: '中音1',
    octaveOffset: 0,
    solfege: 'Do',
    midi: 72,
    frequency: 523.25,
    register: 'mid',
    isMiddleC: true,
    isMarkDot: true,
    beginnerTip: '★ 整支琴的核心地标！东方鼎琴格/盖板上的中音 C（Do）标志就在这里，吹响它就能快速定位全琴。',
  },
  {
    holeNumber: 10,
    action: 'draw',
    noteName: 'D5',
    jianpu: '2',
    jianpuDigit: '2',
    jianpuLabel: '中音2',
    octaveOffset: 0,
    solfege: 'Re',
    midi: 74,
    frequency: 587.33,
    register: 'mid',
    beginnerTip: '从第 9 孔右移 1 孔轻吸，像自然闻花香一样吸气，音色最圆润。',
  },
  {
    holeNumber: 11,
    action: 'blow',
    noteName: 'E5',
    jianpu: '3',
    jianpuDigit: '3',
    jianpuLabel: '中音3',
    octaveOffset: 0,
    solfege: 'Mi',
    midi: 76,
    frequency: 659.26,
    register: 'mid',
    beginnerTip: '中音 Mi，与第 9、13 孔都是吹气，吹《小星星》和《欢乐颂》时的核心支撑音。',
  },
  {
    holeNumber: 12,
    action: 'draw',
    noteName: 'F5',
    jianpu: '4',
    jianpuDigit: '4',
    jianpuLabel: '中音4',
    octaveOffset: 0,
    solfege: 'Fa',
    midi: 77,
    frequency: 698.46,
    register: 'mid',
    beginnerTip: '中音 Fa，吸气时嘴角保持微收不漏风，声音就会干净集中。',
  },
  {
    holeNumber: 13,
    action: 'blow',
    noteName: 'G5',
    jianpu: '5',
    jianpuDigit: '5',
    jianpuLabel: '中音5',
    octaveOffset: 0,
    solfege: 'Sol',
    midi: 79,
    frequency: 783.99,
    register: 'mid',
    beginnerTip: '中音 Sol，音色明亮饱满，是《小星星》中 1→5 跳跃的目标孔。',
  },
  {
    holeNumber: 14,
    action: 'draw',
    noteName: 'A5',
    jianpu: '6',
    jianpuDigit: '6',
    jianpuLabel: '中音6',
    octaveOffset: 0,
    solfege: 'La',
    midi: 81,
    frequency: 880.0,
    register: 'mid',
    beginnerTip: '中音 La，从第 13 孔右移 1 孔吸气；注意下一个音 7 在第 16 孔，要跳过第 15 孔！',
  },
  {
    holeNumber: 15,
    action: 'blow',
    noteName: 'C6',
    jianpu: '1̇',
    jianpuDigit: '1',
    jianpuLabel: '高音1',
    octaveOffset: 1,
    solfege: 'Do',
    midi: 84,
    frequency: 1046.5,
    register: 'high',
    isMarkDot: true,
    beginnerTip: '⚠️ 高频易错点！高音 1̇ 在第 15 孔（中音 7 的左边），琴格常带 C 标记。吹 6→7→1̇ 要先右跳第 16 孔吸，再左回第 15 孔吹。',
  },
  {
    holeNumber: 16,
    action: 'draw',
    noteName: 'B5',
    jianpu: '7',
    jianpuDigit: '7',
    jianpuLabel: '中音7',
    octaveOffset: 0,
    solfege: 'Si',
    midi: 83,
    frequency: 987.77,
    register: 'mid',
    beginnerTip: '⚠️ 高频易错点！中音 7 在第 16 孔（高音 1̇ 的右边）！从 6（14孔吸）到 7（16孔吸）同为吸气，需右移 2 孔。',
  },
  {
    holeNumber: 17,
    action: 'blow',
    noteName: 'E6',
    jianpu: '3̇',
    jianpuDigit: '3',
    jianpuLabel: '高音3',
    octaveOffset: 1,
    solfege: 'Mi',
    midi: 88,
    frequency: 1318.51,
    register: 'high',
    beginnerTip: '高音区交错规律：高音 3̇（17孔吹）在高音 2̇（18孔吸）的左边，气息要比中音区更轻柔。',
  },
  {
    holeNumber: 18,
    action: 'draw',
    noteName: 'D6',
    jianpu: '2̇',
    jianpuDigit: '2',
    jianpuLabel: '高音2',
    octaveOffset: 1,
    solfege: 'Re',
    midi: 86,
    frequency: 1174.66,
    register: 'high',
    beginnerTip: '高音 Re（在 17 孔高音 3̇ 右边），吹高音 1̇→2̇→3̇ 的走位是“15吹 → 18吸 → 17吹”。',
  },
  {
    holeNumber: 19,
    action: 'blow',
    noteName: 'G6',
    jianpu: '5̇',
    jianpuDigit: '5',
    jianpuLabel: '高音5',
    octaveOffset: 1,
    solfege: 'Sol',
    midi: 91,
    frequency: 1567.98,
    register: 'high',
    beginnerTip: '高音 Sol（在 20 孔高音 4̇ 左边），《友谊地久天长》的最高潮会用到它！',
  },
  {
    holeNumber: 20,
    action: 'draw',
    noteName: 'F6',
    jianpu: '4̇',
    jianpuDigit: '4',
    jianpuLabel: '高音4',
    octaveOffset: 1,
    solfege: 'Fa',
    midi: 89,
    frequency: 1396.91,
    register: 'high',
    beginnerTip: '高音 Fa，高音吸气孔簧片短小，切忌用力猛吸，用细而稳的气流轻吸即响。',
  },
  {
    holeNumber: 21,
    action: 'blow',
    noteName: 'C7',
    jianpu: '1̈',
    jianpuDigit: '1',
    jianpuLabel: '倍高音1',
    octaveOffset: 2,
    solfege: 'Do',
    midi: 96,
    frequency: 2093.0,
    register: 'superhigh',
    isMarkDot: true,
    beginnerTip: '最右侧的 C/Do 标记点（倍高音 1̈），气流要像吹凉热茶一样细、轻、集中。',
  },
  {
    holeNumber: 22,
    action: 'draw',
    noteName: 'A6',
    jianpu: '6̇',
    jianpuDigit: '6',
    jianpuLabel: '高音6',
    octaveOffset: 1,
    solfege: 'La',
    midi: 93,
    frequency: 1760.0,
    register: 'high',
    beginnerTip: '高音 La（位于倍高音 1̈ 右侧），轻柔吸气避免尖啸。',
  },
  {
    holeNumber: 23,
    action: 'blow',
    noteName: 'E7',
    jianpu: '3̈',
    jianpuDigit: '3',
    jianpuLabel: '倍高音3',
    octaveOffset: 2,
    solfege: 'Mi',
    midi: 100,
    frequency: 2637.02,
    register: 'superhigh',
    beginnerTip: '东方鼎 24 孔相比日系 21 孔多出的极高延伸音，口腔收窄、轻吹即可。',
  },
  {
    holeNumber: 24,
    action: 'draw',
    noteName: 'B6',
    jianpu: '7̇',
    jianpuDigit: '7',
    jianpuLabel: '高音7',
    octaveOffset: 1,
    solfege: 'Si',
    midi: 95,
    frequency: 1975.53,
    register: 'high',
    beginnerTip: '最右端第 24 孔（高音 Si），相比 21 孔多出的高音延伸，新手前期很少用到。',
  },
] as const;

const HOLES_BY_NUMBER = new Map<number, HarmonicaHole>(
  HARMONICA_HOLES.map((hole) => [hole.holeNumber, hole]),
);

/**
 * Look up a harmonica hole by its 1-based physical column number (1..24).
 */
export function getHoleByNumber(holeNumber: number): HarmonicaHole | undefined {
  return HOLES_BY_NUMBER.get(holeNumber);
}

/**
 * Find all holes matching an exact MIDI note number.
 * On the standard 24-hole Asian C tremolo harmonica, every hole has a unique MIDI pitch,
 * so this returns either a 1-element array or an empty array.
 */
export function findHolesByMidi(midi: number): HarmonicaHole[] {
  return HARMONICA_HOLES.filter((hole) => hole.midi === midi);
}

/**
 * Find the nearest harmonica hole for a detected fundamental frequency (Hz).
 * Returns both the matched HarmonicaHole and the pitch offset in cents
 * (`centsOff > 0` means detected pitch is sharp; `centsOff < 0` means flat).
 *
 * @param freqHz Detected fundamental frequency in Hz
 * @param maxCentsTolerance Optional cutoff in cents; if provided and exceeded, returns null
 */
export function findNearestHoleByFreq(
  freqHz: number,
  maxCentsTolerance?: number,
): NearestHoleMatch | null {
  if (!Number.isFinite(freqHz) || freqHz <= 0) {
    return null;
  }

  let bestHole: HarmonicaHole = HARMONICA_HOLES[0];
  let bestCents = 1200 * Math.log2(freqHz / bestHole.frequency);
  let bestAbsCents = Math.abs(bestCents);

  for (let i = 1; i < HARMONICA_HOLES.length; i++) {
    const hole = HARMONICA_HOLES[i];
    const cents = 1200 * Math.log2(freqHz / hole.frequency);
    const absCents = Math.abs(cents);
    if (absCents < bestAbsCents) {
      bestHole = hole;
      bestCents = cents;
      bestAbsCents = absCents;
    }
  }

  if (
    maxCentsTolerance !== undefined &&
    bestAbsCents > Math.abs(maxCentsTolerance)
  ) {
    return null;
  }

  return {
    hole: bestHole,
    centsOff: Math.round(bestCents * 10) / 10,
  };
}

function actionLabel(action: 'blow' | 'draw'): string {
  return action === 'blow' ? '吹气' : '吸气';
}

/**
 * Generate actionable, encouraging beginner feedback comparing the detected hole
 * against the expected target hole on the Easttop 24-hole C tremolo harmonica.
 */
export function getAdjacentMistakeHint(
  targetHoleNumber: number,
  detectedHoleNumber: number,
): AdjacentMistakeHint {
  const target = getHoleByNumber(targetHoleNumber);
  const detected = getHoleByNumber(detectedHoleNumber);

  if (!target || !detected) {
    return {
      targetHole: targetHoleNumber,
      detectedHole: detectedHoleNumber,
      severity: 'far',
      direction: 'none',
      stepsToTarget: 0,
      breathMismatch: false,
      summary: '未识别到有效孔位',
      detail: '请确认口琴拿法正确（低音在左、高音在右），并稳住单孔气流重试。',
    };
  }

  if (target.holeNumber === detected.holeNumber) {
    return {
      targetHole: target.holeNumber,
      detectedHole: detected.holeNumber,
      severity: 'match',
      direction: 'none',
      stepsToTarget: 0,
      breathMismatch: false,
      summary: `命中第 ${target.holeNumber} 孔（${target.jianpuLabel} · ${actionLabel(target.action)}）！`,
      detail: '孔位与吹吸方向都非常准确，音准稳稳落在了目标孔上，继续保持这份松弛感！',
    };
  }

  const stepsToTarget = target.holeNumber - detected.holeNumber;
  const absSteps = Math.abs(stepsToTarget);
  const direction: 'left' | 'right' = stepsToTarget > 0 ? 'right' : 'left';
  const dirText = direction === 'right' ? '向右' : '向左';
  const breathMismatch = target.action !== detected.action;

  // Special case 1: Classic Hole 15 (高音 1̇ 吹) <-> Hole 16 (中音 7 吸) crossover trap
  if (
    (target.holeNumber === 15 && detected.holeNumber === 16) ||
    (target.holeNumber === 16 && detected.holeNumber === 15)
  ) {
    return {
      targetHole: target.holeNumber,
      detectedHole: detected.holeNumber,
      severity: 'adjacent',
      direction,
      stepsToTarget,
      breathMismatch: true,
      summary: `经典 7/1̇ 倒置陷阱！${dirText}移 1 孔并改为${actionLabel(target.action)}`,
      detail: `你刚发出的是第 ${detected.holeNumber} 孔（${detected.jianpuLabel}·${actionLabel(detected.action)}）。24 孔复音口琴上「高音 1̇（15 孔吹）」排在「中音 7（16 孔吸）」的左边，${dirText}轻移 1 孔改为${actionLabel(target.action)}就对啦！`,
    };
  }

  // Special case 2: Low / High register inverted adjacent pairs (2/3, 4/5, 6/7, 17/18, 19/20, 21/22)
  const isCrossedPair =
    absSteps === 1 &&
    ((target.holeNumber <= 7 && detected.holeNumber <= 7) ||
      (target.holeNumber >= 17 && detected.holeNumber >= 17));
  if (isCrossedPair) {
    return {
      targetHole: target.holeNumber,
      detectedHole: detected.holeNumber,
      severity: 'adjacent',
      direction,
      stepsToTarget,
      breathMismatch: true,
      summary: `跨区吹吸错位：${dirText}移 1 孔并改为${actionLabel(target.action)}`,
      detail: `你吹到了相邻的第 ${detected.holeNumber} 孔（${detected.jianpuLabel}·${actionLabel(detected.action)}）。低音区与高音区的吹吸音有交错排列，请${dirText}微移 1 孔并改为${actionLabel(target.action)}，瞄准第 ${target.holeNumber} 孔（${target.jianpuLabel}）。`,
    };
  }

  // Special case 3: Exact same scale degree, wrong octave!
  if (
    target.jianpuDigit === detected.jianpuDigit &&
    target.octaveOffset !== detected.octaveOffset
  ) {
    const octaveDiff = Math.abs(target.octaveOffset - detected.octaveOffset);
    const octaveCountText =
      octaveDiff === 1
        ? '一个'
        : octaveDiff === 2
          ? '两个'
          : octaveDiff === 3
            ? '三个'
            : `${octaveDiff} 个`;
    const pitchRelation =
      target.octaveOffset > detected.octaveOffset
        ? `偏低了${octaveCountText}八度`
        : `偏高了${octaveCountText}八度`;
    return {
      targetHole: target.holeNumber,
      detectedHole: detected.holeNumber,
      severity: 'octave',
      direction,
      stepsToTarget,
      breathMismatch,
      summary: `唱名对了但${pitchRelation}！请${dirText}移 ${absSteps} 孔`,
      detail: `你吹出了${detected.jianpuLabel}（第 ${detected.holeNumber} 孔），唱名和${actionLabel(target.action)}方向都对，只是${pitchRelation}。保持${actionLabel(target.action)}，${dirText}移动 ${absSteps} 孔即可找到第 ${target.holeNumber} 孔（${target.jianpuLabel}）。`,
    };
  }

  // Special case 4: Off by 1 hole (adjacent physical hole -> always opposite breath)
  if (absSteps === 1) {
    return {
      targetHole: target.holeNumber,
      detectedHole: detected.holeNumber,
      severity: 'adjacent',
      direction,
      stepsToTarget,
      breathMismatch: true,
      summary: `差 1 孔！${dirText}微移 1 孔并改为${actionLabel(target.action)}`,
      detail: `你刚发出第 ${detected.holeNumber} 孔（${detected.jianpuLabel}·${actionLabel(detected.action)}），紧挨着目标第 ${target.holeNumber} 孔（${target.jianpuLabel}）。记住“奇数孔吹、偶数孔吸”，${dirText}移 1 孔改为${actionLabel(target.action)}就能命中！`,
    };
  }

  // Special case 5: Off by 2 holes (same breath direction, slipped to the next blow/draw neighbor)
  if (absSteps === 2) {
    return {
      targetHole: target.holeNumber,
      detectedHole: detected.holeNumber,
      severity: 'adjacent',
      direction,
      stepsToTarget,
      breathMismatch: false,
      summary: `${actionLabel(target.action)}方向对了！只需${dirText}移 2 孔`,
      detail: `你的${actionLabel(target.action)}动作很准确，只是孔位滑到了隔壁的同向孔——第 ${detected.holeNumber} 孔（${detected.jianpuLabel}）。保持${actionLabel(target.action)}，将口琴${dirText}平移 2 孔就是第 ${target.holeNumber} 孔（${target.jianpuLabel}）。`,
    };
  }

  // Special case 6: Opposite breath action and further away
  if (breathMismatch) {
    return {
      targetHole: target.holeNumber,
      detectedHole: detected.holeNumber,
      severity: 'wrong-breath',
      direction,
      stepsToTarget,
      breathMismatch: true,
      summary: `${dirText}移 ${absSteps} 孔，并切换为${actionLabel(target.action)}`,
      detail: `当前落在了第 ${detected.holeNumber} 孔（${detected.jianpuLabel}·${actionLabel(detected.action)}）。目标第 ${target.holeNumber} 孔（${target.jianpuLabel}）需要${actionLabel(target.action)}，可先找第 9 孔（中音 1 标记）作参照，再${dirText}定位到第 ${target.holeNumber} 孔。`,
    };
  }

  // General case: Same breath action, further away
  return {
    targetHole: target.holeNumber,
    detectedHole: detected.holeNumber,
    severity: 'far',
    direction,
    stepsToTarget,
    breathMismatch: false,
    summary: `气息方向正确，请${dirText}移动 ${absSteps} 孔`,
    detail: `当前落在第 ${detected.holeNumber} 孔（${detected.jianpuLabel}），目标在第 ${target.holeNumber} 孔（${target.jianpuLabel}·${actionLabel(target.action)}）。不妨先用第 9 孔中音 1（C 标志）校准位置，再平稳${dirText}滑到目标孔。`,
  };
}
