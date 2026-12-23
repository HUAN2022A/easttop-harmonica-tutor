import React from 'react';
import type { OctaveOffset } from '../data/types';

export interface JianpuNoteProps {
  /** Digit '1'..'7' or '0' for rest */
  digit: string;
  /** Octave offset: -2 (倍低音), -1 (低音), 0 (中音), 1 (高音), 2 (倍高音) */
  octaveOffset?: OctaveOffset;
  /** Visual size preset */
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  /** Show rhythm indicator for sheet music (underline for 8th note, dot for 1.5/3 beats, dash for sustained) */
  beats?: number;
  className?: string;
}

const SIZE_MAP = {
  xs: { text: 'text-xs font-bold', dot: 'w-1 h-1', gap: 'gap-[1px]', height: 'min-h-[1.35rem]' },
  sm: { text: 'text-sm font-bold', dot: 'w-1 h-1', gap: 'gap-[1.5px]', height: 'min-h-[1.6rem]' },
  md: { text: 'text-base font-bold', dot: 'w-[4.5px] h-[4.5px]', gap: 'gap-[2px]', height: 'min-h-[1.9rem]' },
  lg: { text: 'text-xl font-extrabold', dot: 'w-1.5 h-1.5', gap: 'gap-[2px]', height: 'min-h-[2.4rem]' },
  xl: { text: 'text-4xl font-extrabold', dot: 'w-2 h-2', gap: 'gap-[3px]', height: 'min-h-[3.5rem]' },
} as const;

/**
 * Renders crisp Chinese numbered musical notation (简谱) with accurately centered
 * upper/lower octave dots instead of fragile Unicode combining characters.
 */
export const JianpuNote: React.FC<JianpuNoteProps> = ({
  digit,
  octaveOffset = 0,
  size = 'md',
  beats,
  className = '',
}) => {
  const cfg = SIZE_MAP[size];
  const upperDots = octaveOffset > 0 ? octaveOffset : 0;
  const lowerDots = octaveOffset < 0 ? Math.abs(octaveOffset) : 0;
  const isEighth = beats !== undefined && beats <= 0.5;
  const isDotted = beats !== undefined && (beats === 1.5 || beats === 3);
  const dashCount =
    beats !== undefined && beats >= 2
      ? beats === 2
        ? 1
        : beats === 3
          ? 2
          : beats >= 4
            ? 3
            : 0
      : 0;

  return (
    <span className={`inline-flex items-center ${className}`}>
      <span
        className={`jianpu-note relative ${cfg.height} justify-center select-none`}
      >
        {/* Upper octave dots */}
        <span className={`flex flex-col items-center justify-end ${cfg.gap} min-h-[7px]`}>
          {Array.from({ length: upperDots }).map((_, idx) => (
            <span
              key={`u-${idx}`}
              className={`${cfg.dot} rounded-full bg-current block`}
            />
          ))}
        </span>

        {/* Main numeral */}
        <span
          className={`${cfg.text} leading-none tracking-tight ${
            isEighth ? 'border-b-[1.5px] border-current pb-[1px]' : ''
          }`}
        >
          {digit}
        </span>

        {/* Lower octave dots */}
        <span className={`flex flex-col items-center justify-start ${cfg.gap} min-h-[7px] mt-[1px]`}>
          {Array.from({ length: lowerDots }).map((_, idx) => (
            <span
              key={`l-${idx}`}
              className={`${cfg.dot} rounded-full bg-current block`}
            />
          ))}
        </span>
      </span>

      {/* Dotted note indicator (e.g. 1.5 beats) */}
      {isDotted && beats === 1.5 && (
        <span className="ml-0.5 text-xs font-black leading-none self-center">·</span>
      )}

      {/* Sustained note dashes (e.g. 2 beats -> -, 3 beats -> - -, 4 beats -> - - -) */}
      {dashCount > 0 && (
        <span className="ml-1 inline-flex items-center gap-0.5 text-[11px] font-bold opacity-75">
          {Array.from({ length: dashCount }).map((_, idx) => (
            <span key={`d-${idx}`}>-</span>
          ))}
        </span>
      )}
    </span>
  );
};
