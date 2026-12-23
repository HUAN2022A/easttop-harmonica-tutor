import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  Keyboard,
  Sparkles,
  ZoomIn,
} from 'lucide-react';
import { HARMONICA_HOLES, getHoleByNumber } from '../data/harmonicaLayout';
import type { HarmonicaHole } from '../data/types';
import { harmonicaSynth } from '../audio';
import { JianpuNote } from './JianpuNote';

export type LabelMode = 'jianpu' | 'noteName' | 'both';
export type RegisterFilter = 'all' | 'low' | 'mid' | 'high';

export interface HarmonicaViewProps {
  /** Hole currently sounding externally (e.g. Demo playback) */
  activeHole?: number | null;
  /** Expected next hole to play (Lessons / Song Wait Mode / Tuner Target) */
  targetHole?: number | null;
  /** Hole currently detected by live microphone */
  detectedHole?: number | null;
  /** Additional passive spotlight holes (e.g. lesson focus holes) */
  highlightHoles?: number[];
  /** Optional controlled register zoom */
  focusRegister?: RegisterFilter;
  onFocusRegisterChange?: (reg: RegisterFilter) => void;
  /** Fired when user clicks/taps or triggers a hole via keyboard */
  onPlayHole?: (hole: HarmonicaHole) => void;
  /** Fired on pointer release / keyup */
  onReleaseHole?: (hole: HarmonicaHole) => void;
  /** Whether clicking/holding triggers built-in Web Audio synth (default true) */
  enableSynth?: boolean;
  /** Enable keyboard quick-play shortcuts (default false unless active tab wants it) */
  enableKeyboard?: boolean;
  /** Compact mode for embedding inside Lessons / Practice */
  compact?: boolean;
  /** Optional initial label mode */
  defaultLabelMode?: LabelMode;
  /** Optional initial mouth guide visibility */
  defaultShowMouthGuide?: boolean;
  /** Hide top toolbar controls if caller prefers minimal chrome */
  hideToolbar?: boolean;
  className?: string;
}

/**
 * Keyboard shortcut map for quick-play on desktop:
 * - Row 1..8 -> Mid register scale in order (9,10,11,12,13,14,16,15) — note 7->16, 8->15 (high 1)!
 * - Q W E R T Y U I -> Holes 1..8 (Low register)
 * - A S D F G H J K -> Holes 9..16 (Mid register physical order)
 * - Z X C V B N M , -> Holes 17..24 (High register physical order)
 */
const KEY_TO_HOLE: Record<string, number> = {
  // Number row: natural scale 1 2 3 4 5 6 7 1̇
  '1': 9,
  '2': 10,
  '3': 11,
  '4': 12,
  '5': 13,
  '6': 14,
  '7': 16,
  '8': 15,
  // QWERTY row: physical low holes 1..8
  q: 1,
  w: 2,
  e: 3,
  r: 4,
  t: 5,
  y: 6,
  u: 7,
  i: 8,
  // Home row: physical mid holes 9..16
  a: 9,
  s: 10,
  d: 11,
  f: 12,
  g: 13,
  h: 14,
  j: 15,
  k: 16,
  // Bottom row: physical high holes 17..24
  z: 17,
  x: 18,
  c: 19,
  v: 20,
  b: 21,
  n: 22,
  m: 23,
  ',': 24,
};

const HOLE_TO_SHORTCUT: Record<number, string> = {
  1: 'Q',
  2: 'W',
  3: 'E',
  4: 'R',
  5: 'T',
  6: 'Y',
  7: 'U',
  8: 'I',
  9: '1/A',
  10: '2/S',
  11: '3/D',
  12: '4/F',
  13: '5/G',
  14: '6/H',
  15: '8/J',
  16: '7/K',
  17: 'Z',
  18: 'X',
  19: 'C',
  20: 'V',
  21: 'B',
  22: 'N',
  23: 'M',
  24: ',',
};

const REGISTER_RANGES: Record<RegisterFilter, { label: string; range: [number, number] }> = {
  all: { label: '全24孔', range: [1, 24] },
  low: { label: '低音区 (1-8)', range: [1, 8] },
  mid: { label: '中音区 (9-16)', range: [9, 16] },
  high: { label: '高音区 (15-24)', range: [15, 24] },
};

export const HarmonicaView: React.FC<HarmonicaViewProps> = ({
  activeHole = null,
  targetHole = null,
  detectedHole = null,
  highlightHoles = [],
  focusRegister: controlledRegister,
  onFocusRegisterChange,
  onPlayHole,
  onReleaseHole,
  enableSynth = true,
  enableKeyboard = false,
  compact = false,
  defaultLabelMode = 'both',
  defaultShowMouthGuide = false,
  hideToolbar = false,
  className = '',
}) => {
  const [labelMode, setLabelMode] = useState<LabelMode>(defaultLabelMode);
  const [internalRegister, setInternalRegister] = useState<RegisterFilter>('all');
  const [showMouthGuide, setShowMouthGuide] = useState<boolean>(defaultShowMouthGuide);
  const [showKeyHints, setShowKeyHints] = useState<boolean>(false);
  const [pressedHoles, setPressedHoles] = useState<Set<number>>(new Set());
  const [hoveredHole, setHoveredHole] = useState<number | null>(null);
  const [lastInteractedHole, setLastInteractedHole] = useState<number>(9);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const holeRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const activeKeysRef = useRef<Set<string>>(new Set());

  const focusRegister = controlledRegister ?? internalRegister;
  const setFocusRegister = useCallback(
    (next: RegisterFilter) => {
      if (onFocusRegisterChange) onFocusRegisterChange(next);
      else setInternalRegister(next);
    },
    [onFocusRegisterChange]
  );

  const visibleHoles = useMemo(() => {
    const [minH, maxH] = REGISTER_RANGES[focusRegister].range;
    return HARMONICA_HOLES.filter((h) => h.holeNumber >= minH && h.holeNumber <= maxH);
  }, [focusRegister]);

  const highlightSet = useMemo(() => new Set(highlightHoles), [highlightHoles]);

  // The hole currently showcased in the info footer and mouth guide
  const featuredHoleNumber = useMemo(() => {
    if (pressedHoles.size > 0) return Array.from(pressedHoles)[pressedHoles.size - 1];
    if (activeHole) return activeHole;
    if (detectedHole) return detectedHole;
    if (hoveredHole) return hoveredHole;
    if (targetHole) return targetHole;
    return lastInteractedHole;
  }, [pressedHoles, activeHole, detectedHole, hoveredHole, targetHole, lastInteractedHole]);

  const featuredHole = useMemo(
    () => getHoleByNumber(featuredHoleNumber) ?? HARMONICA_HOLES[8],
    [featuredHoleNumber]
  );

  // Auto-scroll target or active hole into view on narrow viewports
  useEffect(() => {
    const focusTarget = activeHole ?? targetHole ?? detectedHole;
    if (!focusTarget) return;
    const el = holeRefs.current.get(focusTarget);
    const container = scrollRef.current;
    if (!el || !container) return;

    const elRect = el.getBoundingClientRect();
    const cRect = container.getBoundingClientRect();
    const margin = 48;
    if (elRect.left < cRect.left + margin || elRect.right > cRect.right - margin) {
      const targetScrollLeft =
        el.offsetLeft - container.clientWidth / 2 + el.clientWidth / 2;
      container.scrollTo({
        left: Math.max(0, targetScrollLeft),
        behavior: 'smooth',
      });
    }
  }, [activeHole, targetHole, detectedHole, focusRegister]);

  const startHoleInteraction = useCallback(
    (hole: HarmonicaHole) => {
      setLastInteractedHole(hole.holeNumber);
      setPressedHoles((prev) => {
        if (prev.has(hole.holeNumber)) return prev;
        const next = new Set(prev);
        next.add(hole.holeNumber);
        return next;
      });
      if (enableSynth) {
        harmonicaSynth.startHole(hole);
      }
      onPlayHole?.(hole);
    },
    [enableSynth, onPlayHole]
  );

  const stopHoleInteraction = useCallback(
    (hole: HarmonicaHole) => {
      setPressedHoles((prev) => {
        if (!prev.has(hole.holeNumber)) return prev;
        const next = new Set(prev);
        next.delete(hole.holeNumber);
        return next;
      });
      if (enableSynth) {
        harmonicaSynth.stopHole(hole.holeNumber);
      }
      onReleaseHole?.(hole);
    },
    [enableSynth, onReleaseHole]
  );

  // Safety cleanup if user releases pointer outside a hole button or component unmounts
  useEffect(() => {
    const handleGlobalRelease = () => {
      setPressedHoles((prev) => {
        if (prev.size === 0) return prev;
        prev.forEach((hNum) => {
          if (enableSynth) harmonicaSynth.stopHole(hNum);
        });
        return new Set();
      });
    };
    window.addEventListener('pointerup', handleGlobalRelease);
    window.addEventListener('pointercancel', handleGlobalRelease);
    return () => {
      window.removeEventListener('pointerup', handleGlobalRelease);
      window.removeEventListener('pointercancel', handleGlobalRelease);
      if (enableSynth) harmonicaSynth.stopAll();
    };
  }, [enableSynth]);

  // Keyboard quick-play support
  useEffect(() => {
    if (!enableKeyboard) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();
      const holeNum = KEY_TO_HOLE[key];
      if (!holeNum) return;
      const hole = getHoleByNumber(holeNum);
      if (!hole) return;

      activeKeysRef.current.add(key);
      startHoleInteraction(hole);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (!activeKeysRef.current.has(key)) return;
      activeKeysRef.current.delete(key);
      const holeNum = KEY_TO_HOLE[key];
      if (!holeNum) return;
      const hole = getHoleByNumber(holeNum);
      if (hole) stopHoleInteraction(hole);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [enableKeyboard, startHoleInteraction, stopHoleInteraction]);

  const isBlowFeatured = featuredHole.action === 'blow';

  return (
    <div className={`artisan-card rounded-2xl overflow-hidden ${className}`}>
      {/* Top Control Strip */}
      {!hideToolbar && (
        <div className="px-3.5 py-2.5 sm:px-5 sm:py-3 border-b border-[#2B211B]/8 bg-[#FDF9F3]/80 flex flex-wrap items-center justify-between gap-2.5">
          {/* Register Zoom Pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5C4B40] mr-1">
              <ZoomIn className="w-3.5 h-3.5 text-[#D97706]" />
              音区视图:
            </span>
            {(Object.keys(REGISTER_RANGES) as RegisterFilter[]).map((reg) => {
              const active = focusRegister === reg;
              return (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setFocusRegister(reg)}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#2B211B] text-[#FAF6F0] shadow-sm'
                      : 'bg-[#F3ECE1] text-[#5C4B40] hover:bg-[#E8DEC9]'
                  }`}
                >
                  {REGISTER_RANGES[reg].label}
                </button>
              );
            })}
          </div>

          {/* Label Mode & Guides */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex rounded-lg bg-[#F3ECE1] p-0.5 text-xs">
              {(
                [
                  { id: 'jianpu', label: '简谱' },
                  { id: 'noteName', label: '音名' },
                  { id: 'both', label: '简谱+孔号' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setLabelMode(mode.id)}
                  className={`px-2 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                    labelMode === mode.id
                      ? 'bg-white text-[#2B211B] shadow-xs'
                      : 'text-[#5C4B40] hover:text-[#2B211B]'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowMouthGuide((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                showMouthGuide
                  ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#B45309]'
                  : 'bg-white border-[#2B211B]/12 text-[#5C4B40] hover:bg-[#F3ECE1]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              口型图
            </button>

            {enableKeyboard && (
              <button
                type="button"
                onClick={() => setShowKeyHints((v) => !v)}
                className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  showKeyHints
                    ? 'bg-[#CCFBF1] border-[#14B8A6] text-[#0F766E]'
                    : 'bg-white border-[#2B211B]/12 text-[#5C4B40] hover:bg-[#F3ECE1]'
                }`}
              >
                <Keyboard className="w-3.5 h-3.5" />
                键位提示
              </button>
            )}
          </div>
        </div>
      )}

      {/* Optional Beginner Mouth Span & Breath Direction Guide */}
      {showMouthGuide && (
        <div className="px-4 py-3 bg-gradient-to-r from-[#FFFBF2] via-[#FAF6F0] to-[#F0FDFA] border-b border-[#2B211B]/8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {/* Visual double-row embouchure diagram */}
              <div
                className={`relative flex items-center gap-2 px-3 py-2 rounded-xl border-2 ${
                  isBlowFeatured
                    ? 'bg-[#FEF3C7]/70 border-[#F59E0B]'
                    : 'bg-[#CCFBF1]/70 border-[#14B8A6]'
                }`}
              >
                <div className="flex flex-col items-center">
                  <span
                    className={`text-[10px] font-bold ${
                      isBlowFeatured ? 'text-[#B45309]' : 'text-[#0F766E]'
                    }`}
                  >
                    双唇覆盖上下两格
                  </span>
                  <div className="mt-1 flex items-center gap-1.5">
                    <div className="w-8 h-9 rounded-md bg-[#2B211B] p-1 flex flex-col justify-between ring-2 ring-offset-1 ring-[#F59E0B]/70">
                      <span
                        className={`block w-full h-3 rounded-[2px] ${
                          isBlowFeatured ? 'bg-[#F59E0B]' : 'bg-[#14B8A6]'
                        }`}
                      />
                      <span
                        className={`block w-full h-3 rounded-[2px] ${
                          isBlowFeatured ? 'bg-[#F59E0B]' : 'bg-[#14B8A6]'
                        }`}
                      />
                    </div>
                    <div
                      className={`flex flex-col items-center justify-center ${
                        isBlowFeatured
                          ? 'text-[#D97706] animate-breath-out'
                          : 'text-[#0D9488] animate-breath-in'
                      }`}
                    >
                      {isBlowFeatured ? (
                        <>
                          <ArrowUp className="w-5 h-5 stroke-[2.6]" />
                          <span className="text-[11px] font-extrabold">向外吹气</span>
                        </>
                      ) : (
                        <>
                          <ArrowDown className="w-5 h-5 stroke-[2.6]" />
                          <span className="text-[11px] font-extrabold">向内吸气</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-xs sm:text-sm">
                <p className="font-bold text-[#2B211B]">
                  口型示范：瞄准第 {featuredHole.holeNumber} 孔（{featuredHole.jianpuLabel} ·{' '}
                  <span className={isBlowFeatured ? 'text-[#D97706]' : 'text-[#0D9488]'}>
                    {isBlowFeatured ? '吹气' : '吸气'}
                  </span>
                  ）
                </p>
                <p className="text-[#5C4B40] mt-0.5 leading-relaxed">
                  {isBlowFeatured
                    ? '嘴唇微嘟呈小圆形，同时包住同一列的上下两格，轻念 “呼” 让气息平稳送入琴格。'
                    : '保持口型包住上下两格，喉咙放松像轻闻花香一样自然吸气，切忌咬牙猛吸。'}
                </p>
              </div>
            </div>

            <span className="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#2B211B]/6 text-[#5C4B40]">
              核心口诀：上下两格是一组，同时吹或吸！
            </span>
          </div>
        </div>
      )}

      {/* Main Tactile Harmonica Chassis */}
      <div className={compact ? 'px-3 pt-3 pb-2.5' : 'px-3.5 sm:px-6 pt-4 pb-3'}>
        {/* Color legend bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 text-[11px] sm:text-xs">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#B45309]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B] inline-block" />
              金色 ↑ 吹气（奇数孔 1·3·5）
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F766E]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#14B8A6] inline-block" />
              青色 ↓ 吸气（偶数孔 2·4·6·7）
            </span>
            <span className="hidden md:inline-flex items-center gap-1 font-medium text-[#8A7668]">
              ★ = 中音 1 地标（第9孔）
            </span>
          </div>
          <span className="text-[#8A7668] text-[11px]">
            按住琴孔发声 · 左右可滑动查看全琴
          </span>
        </div>

        {/* Scrollable Physical Instrument Container */}
        <div
          ref={scrollRef}
          className="harmonica-scroll overflow-x-auto pb-2 select-none"
        >
          <div
            className="mx-auto"
            style={{
              minWidth:
                focusRegister === 'all'
                  ? compact
                    ? '940px'
                    : '1040px'
                  : '520px',
            }}
          >
            {/* Upper Brushed Stainless Steel Cover Plate */}
            <div className="harmonica-cover-top brushed-metal rounded-t-[20px] px-5 py-2.5 border border-[#94A3B8]/60 border-b-0 flex items-center justify-between relative overflow-hidden">
              {/* Left decorative screw rivet */}
              <div className="flex items-center gap-2.5 z-10">
                <span className="w-3.5 h-3.5 rounded-full bg-gradient-to-br from-[#CBD5E1] to-[#64748B] border border-[#475569]/60 shadow-inner flex items-center justify-center">
                  <span className="w-2 h-[1px] bg-[#334155]/70 rotate-45" />
                </span>
                <span className="text-[11px] font-bold tracking-widest text-[#334155] uppercase">
                  Key of C
                </span>
              </div>

              {/* Center engraved Easttop brand */}
              <div className="text-center z-10">
                <div className="flex items-center justify-center gap-2">
                  <span className="font-serif text-xs sm:text-sm font-bold tracking-[0.22em] text-[#1E293B] drop-shadow-[0_1px_0_rgba(255,255,255,0.85)]">
                    EASTTOP · 东方鼎
                  </span>
                  <span className="hidden sm:inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#1E293B]/10 text-[#334155] tracking-wider">
                    24孔双排复音
                  </span>
                </div>
              </div>

              {/* Right marker + screw rivet */}
              <div className="flex items-center gap-2.5 z-10">
                <span className="text-[10px] sm:text-[11px] font-semibold text-[#475569]">
                  低音 ← · → 高音
                </span>
                <span className="w-3.5 h-3.5 rounded-full bg-gradient-to-br from-[#CBD5E1] to-[#64748B] border border-[#475569]/60 shadow-inner flex items-center justify-center">
                  <span className="w-2 h-[1px] bg-[#334155]/70 -rotate-45" />
                </span>
              </div>
            </div>

            {/* Upper Brass Reedplate Trim */}
            <div className="brass-trim h-[4px] w-full" />

            {/* Dark Resin Comb with 24 Columns x 2 Rows (48 apertures) */}
            <div className="harmonica-comb px-2 py-2 border-x border-[#120D0A]">
              {/* Top Row: C-markers & Target indicator pointer */}
              <div
                className="grid gap-1 mb-1"
                style={{
                  gridTemplateColumns: `repeat(${visibleHoles.length}, minmax(0, 1fr))`,
                }}
              >
                {visibleHoles.map((hole) => {
                  const isTarget = targetHole === hole.holeNumber;
                  const isDetected = detectedHole === hole.holeNumber;
                  return (
                    <div
                      key={`top-mark-${hole.holeNumber}`}
                      className="flex flex-col items-center justify-end min-h-[20px]"
                    >
                      {isTarget ? (
                        <span
                          className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full leading-none shadow-sm animate-target-pulse ${
                            hole.action === 'blow'
                              ? 'bg-[#F59E0B] text-[#2B211B]'
                              : 'bg-[#14B8A6] text-white'
                          }`}
                        >
                          目标
                        </span>
                      ) : isDetected ? (
                        <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full leading-none bg-emerald-400 text-[#052E16]">
                          实测
                        </span>
                      ) : hole.isMiddleC ? (
                        <span className="text-[10px] font-extrabold text-[#FBBF24] leading-none tracking-tight">
                          ★中1
                        </span>
                      ) : hole.isMarkDot ? (
                        <span
                          className="w-2 h-2 rounded-full bg-[#F59E0B]/85 ring-2 ring-[#F59E0B]/30"
                          title={`C/Do 定位点（第${hole.holeNumber}孔）`}
                        />
                      ) : (
                        <span className="text-[9px] text-[#8A7668]/70 font-mono leading-none">
                          {hole.holeNumber}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* 24 Vertical Double-Row Aperture Columns */}
              <div
                className="grid gap-1"
                style={{
                  gridTemplateColumns: `repeat(${visibleHoles.length}, minmax(0, 1fr))`,
                }}
              >
                {visibleHoles.map((hole) => {
                  const isBlow = hole.action === 'blow';
                  const isPressed = pressedHoles.has(hole.holeNumber);
                  const isActive = isPressed || activeHole === hole.holeNumber;
                  const isTarget = targetHole === hole.holeNumber;
                  const isDetected = detectedHole === hole.holeNumber;
                  const isHovered = hoveredHole === hole.holeNumber;
                  const isSpotlight = highlightSet.has(hole.holeNumber);

                  // Paired glow style for BOTH upper and lower apertures in column N
                  const apertureClass = isActive
                    ? isBlow
                      ? 'bg-gradient-to-b from-[#FDE68A] via-[#F59E0B] to-[#D97706] border-[#FEF3C7] animate-blow-ripple'
                      : 'bg-gradient-to-b from-[#99F6E4] via-[#14B8A6] to-[#0D9488] border-[#CCFBF1] animate-draw-ripple'
                    : isDetected
                      ? 'bg-gradient-to-b from-emerald-300 to-emerald-500 border-emerald-200 shadow-[0_0_12px_rgba(52,211,153,0.75)]'
                      : isTarget
                        ? isBlow
                          ? 'bg-[#78350F]/95 border-[#F59E0B] shadow-[0_0_10px_rgba(245,158,11,0.55)]'
                          : 'bg-[#115E59]/95 border-[#14B8A6] shadow-[0_0_10px_rgba(20,184,166,0.55)]'
                        : isHovered
                          ? isBlow
                            ? 'bg-[#5A340E] border-[#F59E0B]/90'
                            : 'bg-[#0F4944] border-[#14B8A6]/90'
                          : isSpotlight
                            ? isBlow
                              ? 'bg-[#3D240B] border-[#D97706]/70'
                              : 'bg-[#0C3733] border-[#0D9488]/70'
                            : 'reed-cell border-[#3F3129]';

                  const columnOutline = isTarget
                    ? isBlow
                      ? 'ring-2 ring-[#F59E0B] bg-[#F59E0B]/15'
                      : 'ring-2 ring-[#14B8A6] bg-[#14B8A6]/15'
                    : isActive
                      ? isBlow
                        ? 'ring-2 ring-[#FDE68A] bg-[#F59E0B]/20'
                        : 'ring-2 ring-[#99F6E4] bg-[#14B8A6]/20'
                      : isDetected
                        ? 'ring-2 ring-emerald-400 bg-emerald-400/15'
                        : hole.isMiddleC
                          ? 'ring-1 ring-[#F59E0B]/55 bg-[#F59E0B]/8'
                          : 'hover:bg-white/5';

                  return (
                    <button
                      key={hole.holeNumber}
                      ref={(el) => {
                        if (el) holeRefs.current.set(hole.holeNumber, el);
                        else holeRefs.current.delete(hole.holeNumber);
                      }}
                      type="button"
                      data-hole={hole.holeNumber}
                      aria-label={`第${hole.holeNumber}孔 ${hole.jianpuLabel} ${isBlow ? '吹气' : '吸气'} ${hole.noteName}`}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        startHoleInteraction(hole);
                      }}
                      onPointerUp={() => stopHoleInteraction(hole)}
                      onPointerLeave={() => {
                        setHoveredHole((cur) => (cur === hole.holeNumber ? null : cur));
                        if (pressedHoles.has(hole.holeNumber)) {
                          stopHoleInteraction(hole);
                        }
                      }}
                      onPointerEnter={() => setHoveredHole(hole.holeNumber)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          startHoleInteraction(hole);
                        }
                      }}
                      onKeyUp={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          stopHoleInteraction(hole);
                        }
                      }}
                      className={`group flex flex-col items-center rounded-md p-[3px] transition-all duration-100 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] ${columnOutline}`}
                    >
                      {/* UPPER ROW REED APERTURE */}
                      <div
                        className={`w-full ${
                          compact ? 'h-6' : 'h-7 sm:h-8'
                        } rounded-[3px] border transition-all duration-100 flex items-center justify-center ${apertureClass}`}
                      >
                        <span
                          className={`w-2/3 h-[2px] rounded-full transition-opacity ${
                            isActive || isHovered || isTarget
                              ? 'bg-white/70 opacity-100'
                              : 'bg-[#C59B5F]/30 opacity-60'
                          }`}
                        />
                      </div>

                      {/* Horizontal comb center divider bar (characteristic of double-row tremolo) */}
                      <div className="w-full h-[3px] my-[2px] bg-[#3B2E26] rounded-full relative flex items-center justify-center">
                        {(isActive || isHovered || isTarget) && (
                          <span
                            className={`w-2 h-[3px] rounded-full ${
                              isBlow ? 'bg-[#F59E0B]' : 'bg-[#14B8A6]'
                            }`}
                          />
                        )}
                      </div>

                      {/* LOWER ROW REED APERTURE (always lights up in sync with upper!) */}
                      <div
                        className={`w-full ${
                          compact ? 'h-6' : 'h-7 sm:h-8'
                        } rounded-[3px] border transition-all duration-100 flex items-center justify-center ${apertureClass}`}
                      >
                        <span
                          className={`w-2/3 h-[2px] rounded-full transition-opacity ${
                            isActive || isHovered || isTarget
                              ? 'bg-white/70 opacity-100'
                              : 'bg-[#C59B5F]/30 opacity-60'
                          }`}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Bottom Inside-Comb Dual Label Strip (Jianpu / NoteName / Blow-Draw Badge) */}
              <div
                className="grid gap-1 mt-1.5"
                style={{
                  gridTemplateColumns: `repeat(${visibleHoles.length}, minmax(0, 1fr))`,
                }}
              >
                {visibleHoles.map((hole) => {
                  const isBlow = hole.action === 'blow';
                  const isActive =
                    pressedHoles.has(hole.holeNumber) || activeHole === hole.holeNumber;
                  const isTarget = targetHole === hole.holeNumber;
                  return (
                    <div
                      key={`label-${hole.holeNumber}`}
                      className={`flex flex-col items-center py-1 rounded-md transition-colors ${
                        isActive
                          ? isBlow
                            ? 'bg-[#F59E0B] text-[#2B211B]'
                            : 'bg-[#14B8A6] text-white'
                          : isTarget
                            ? isBlow
                              ? 'bg-[#F59E0B]/25 text-[#FDE68A]'
                              : 'bg-[#14B8A6]/25 text-[#99F6E4]'
                            : 'bg-[#140F0C]/70 text-[#E8DEC9]'
                      }`}
                    >
                      {/* Primary Note Label */}
                      {labelMode === 'noteName' ? (
                        <span className="text-[11px] font-bold leading-tight font-mono">
                          {hole.noteName}
                        </span>
                      ) : (
                        <JianpuNote
                          digit={hole.jianpuDigit}
                          octaveOffset={hole.octaveOffset}
                          size="xs"
                          className={
                            isActive
                              ? isBlow
                                ? 'text-[#2B211B]'
                                : 'text-white'
                              : isBlow
                                ? 'text-[#FDE68A]'
                                : 'text-[#99F6E4]'
                          }
                        />
                      )}

                      {/* Blow/Draw mini pill */}
                      <span
                        className={`mt-0.5 text-[9px] font-extrabold leading-none ${
                          isActive
                            ? isBlow
                              ? 'text-[#78350F]'
                              : 'text-[#042F2E]'
                            : isBlow
                              ? 'text-[#F59E0B]'
                              : 'text-[#2DD4BF]'
                        }`}
                      >
                        {isBlow ? '↑吹' : '↓吸'}
                      </span>

                      {/* Hole number in 'both' mode */}
                      {labelMode === 'both' && (
                        <span
                          className={`mt-0.5 text-[9px] font-mono leading-none ${
                            isActive ? 'opacity-90 font-bold' : 'text-[#A89687]'
                          }`}
                        >
                          #{hole.holeNumber}
                        </span>
                      )}

                      {/* Optional keyboard shortcut badge */}
                      {showKeyHints && enableKeyboard && HOLE_TO_SHORTCUT[hole.holeNumber] && (
                        <span className="mt-1 px-1 py-0.5 rounded bg-white/15 text-[8px] font-mono text-[#FAF6F0] leading-none">
                          {HOLE_TO_SHORTCUT[hole.holeNumber]}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Lower Brass Reedplate Trim */}
            <div className="brass-trim h-[4px] w-full" />

            {/* Lower Brushed Cover Plate */}
            <div className="harmonica-cover-bottom brushed-metal rounded-b-[20px] px-5 py-2 border border-[#94A3B8]/60 border-t-0 flex items-center justify-between text-[10px] text-[#334155]">
              <span className="font-semibold z-10">
                双排 48 簧片微差拍频 · 磷青铜音簧
              </span>
              <span className="font-mono font-semibold z-10 hidden sm:inline">
                196 Hz (G3) — 2637 Hz (E7)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Live Tactile Note Inspector Footer */}
      <div className="px-4 py-2.5 sm:px-5 bg-[#F6F0E6]/75 border-t border-[#2B211B]/8 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold ${
              isBlowFeatured
                ? 'bg-[#FEF3C7] text-[#B45309] border border-[#F59E0B]/40'
                : 'bg-[#CCFBF1] text-[#0F766E] border border-[#14B8A6]/40'
            }`}
          >
            第 {featuredHole.holeNumber} 孔 · {isBlowFeatured ? '↑ 吹气' : '↓ 吸气'}
          </span>

          <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2B211B]">
            <span>{featuredHole.jianpuLabel}</span>
            <span className="text-xs font-mono font-semibold text-[#8A7668]">
              ({featuredHole.solfege} · {featuredHole.noteName} · {featuredHole.frequency.toFixed(1)} Hz)
            </span>
          </div>

          {featuredHole.isMiddleC && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B45309] bg-[#FEF3C7] px-2 py-0.5 rounded-full">
              <Sparkles className="w-3 h-3" />
              全琴核心地标
            </span>
          )}
        </div>

        {featuredHole.beginnerTip && (
          <p className="text-xs text-[#5C4B40] leading-snug sm:text-right max-w-xl">
            {featuredHole.beginnerTip}
          </p>
        )}
      </div>
    </div>
  );
};
