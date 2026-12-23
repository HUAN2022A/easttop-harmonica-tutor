import React from 'react';
import type { LessonIllustrationKey } from '../data/types';

interface LessonIllustrationProps {
  kind: LessonIllustrationKey;
}

/**
 * Custom warm-artisan SVG diagrams tailored specifically to an
 * Easttop (东方鼎) 24-hole double-row C-key tremolo harmonica.
 * Consistent color code: Amber/Gold (#D97706) = Blow (吹), Teal (#0D9488) = Draw (吸).
 */
export const LessonIllustration: React.FC<LessonIllustrationProps> = ({ kind }) => {
  switch (kind) {
    case 'structure':
      return (
        <svg viewBox="0 0 560 210" className="w-full h-auto rounded-xl bg-[#FDF9F2] border border-[#2B211B]/10">
          <rect x="0" y="0" width="560" height="210" fill="#FDF9F2" rx="12" />
          <text x="20" y="28" fill="#2B211B" fontSize="13" fontWeight="700">
            东方鼎 24 孔复音口琴 · 上下双排 48 格结构
          </text>
          {/* Harmonica body */}
          <rect x="26" y="48" width="508" height="26" rx="6" fill="url(#silverGrad)" stroke="#94A3B8" strokeWidth="1" />
          <text x="280" y="65" textAnchor="middle" fill="#334155" fontSize="11" fontWeight="700" letterSpacing="2">
            EASTTOP · 东方鼎  24孔 C调
          </text>
          {/* Comb */}
          <rect x="26" y="74" width="508" height="62" fill="#241C17" />
          {/* 12 illustrative paired columns focused on middle area */}
          {[7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((hole, i) => {
            const x = 44 + i * 48;
            const isBlow = hole % 2 === 1;
            const isMidC = hole === 9;
            return (
              <g key={hole}>
                <rect
                  x={x}
                  y={80}
                  width={36}
                  height={22}
                  rx="3"
                  fill={isMidC ? '#F59E0B' : isBlow ? '#452C12' : '#113A36'}
                  stroke={isMidC ? '#FDE68A' : isBlow ? '#D97706' : '#0D9488'}
                  strokeWidth={isMidC ? '2' : '1'}
                />
                <rect
                  x={x}
                  y={108}
                  width={36}
                  height={22}
                  rx="3"
                  fill={isMidC ? '#F59E0B' : isBlow ? '#452C12' : '#113A36'}
                  stroke={isMidC ? '#FDE68A' : isBlow ? '#D97706' : '#0D9488'}
                  strokeWidth={isMidC ? '2' : '1'}
                />
                <text
                  x={x + 18}
                  y={152}
                  textAnchor="middle"
                  fill={isMidC ? '#B45309' : '#5C4B40'}
                  fontSize="11"
                  fontWeight={isMidC ? '800' : '600'}
                >
                  {hole}孔
                </text>
                <text
                  x={x + 18}
                  y={168}
                  textAnchor="middle"
                  fill={isBlow ? '#D97706' : '#0D9488'}
                  fontSize="10"
                  fontWeight="700"
                >
                  {isBlow ? '↑吹' : '↓吸'}
                </text>
              </g>
            );
          })}
          {/* Callout bracket on Hole 9 */}
          <rect x="136" y="76" width="44" height="58" rx="6" fill="none" stroke="#F59E0B" strokeWidth="2.5" strokeDasharray="4 2" />
          <text x="158" y="192" textAnchor="middle" fill="#B45309" fontSize="11" fontWeight="700">
            ★ 第9孔 = 中音1（上下两格一起吹！）
          </text>
          <text x="435" y="192" textAnchor="middle" fill="#5C4B40" fontSize="11">
            左低音 ← ── → 右高音
          </text>
          <defs>
            <linearGradient id="silverGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F1F5F9" />
              <stop offset="50%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#E2E8F0" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'posture':
      return (
        <svg viewBox="0 0 560 205" className="w-full h-auto rounded-xl bg-[#FDF9F2] border border-[#2B211B]/10">
          <text x="20" y="28" fill="#2B211B" fontSize="13" fontWeight="700">
            正确持琴手势：左手虎口托稳，低音永远在左侧
          </text>
          {/* Harmonica horizontally */}
          <rect x="105" y="74" width="350" height="44" rx="10" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.5" />
          <rect x="120" y="84" width="320" height="24" rx="4" fill="#2B211B" />
          <text x="145" y="100" fill="#FDE68A" fontSize="11" fontWeight="700">低音 (1-8孔)</text>
          <text x="280" y="100" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">★ 中音1 (9孔)</text>
          <text x="415" y="100" textAnchor="end" fill="#99F6E4" fontSize="11" fontWeight="700">高音 (15-24孔)</text>

          {/* Left hand bracket */}
          <path d="M 75 68 C 52 74, 52 120, 75 126 L 125 126 L 125 112 L 88 112 L 88 82 L 125 82 L 125 68 Z" fill="#F59E0B" fillOpacity="0.22" stroke="#D97706" strokeWidth="2" />
          <text x="95" y="152" textAnchor="middle" fill="#B45309" fontSize="12" fontWeight="700">左手虎口夹稳左端</text>
          <text x="95" y="170" textAnchor="middle" fill="#5C4B40" fontSize="10.5">大拇指在下 · 食指在上</text>

          {/* Right hand bracket */}
          <path d="M 485 68 C 512 74, 512 120, 485 126 L 430 126 L 430 112 L 470 112 L 470 82 L 430 82 L 430 68 Z" fill="#14B8A6" fillOpacity="0.2" stroke="#0D9488" strokeWidth="2" />
          <text x="455" y="152" textAnchor="middle" fill="#0F766E" fontSize="12" fontWeight="700">右手轻拢辅助平衡</text>
          <text x="455" y="170" textAnchor="middle" fill="#5C4B40" fontSize="10.5">手心留共鸣腔 · 切勿捂死琴尾</text>

          {/* Direction arrow */}
          <text x="280" y="188" textAnchor="middle" fill="#8A7668" fontSize="11">
            琴身与嘴唇保持水平，移动时双臂平稳左右滑动，不要歪头
          </text>
        </svg>
      );

    case 'breath':
      return (
        <svg viewBox="0 0 560 205" className="w-full h-auto rounded-xl bg-[#FDF9F2] border border-[#2B211B]/10">
          <text x="20" y="28" fill="#2B211B" fontSize="13" fontWeight="700">
            单音含孔口型与呼吸方向：像轻叹气一样自然吹吸
          </text>
          {/* Left card: Blow */}
          <rect x="20" y="44" width="250" height="142" rx="10" fill="#FEF3C7" fillOpacity="0.6" stroke="#F59E0B" strokeWidth="1.5" />
          <text x="36" y="68" fill="#B45309" fontSize="13" fontWeight="800">↑ 吹气 Blow（奇数孔：1·3·5）</text>
          <ellipse cx="92" cy="115" rx="34" ry="20" fill="#FFFFFF" stroke="#D97706" strokeWidth="2" />
          <text x="92" y="119" textAnchor="middle" fill="#B45309" fontSize="11" fontWeight="700">双唇放松</text>
          <path d="M 134 115 L 185 115" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M 176 107 L 188 115 L 176 123" fill="none" stroke="#D97706" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="198" y="92" width="46" height="46" rx="6" fill="#2B211B" />
          <rect x="205" y="98" width="32" height="14" rx="2" fill="#F59E0B" />
          <rect x="205" y="118" width="32" height="14" rx="2" fill="#F59E0B" />
          <text x="36" y="168" fill="#78350F" fontSize="11">轻声默念 "呼 / Hoo"，气流均匀送入上下两格</text>

          {/* Right card: Draw */}
          <rect x="290" y="44" width="250" height="142" rx="10" fill="#CCFBF1" fillOpacity="0.55" stroke="#14B8A6" strokeWidth="1.5" />
          <text x="306" y="68" fill="#0F766E" fontSize="13" fontWeight="800">↓ 吸气 Draw（偶数孔：2·4·6·7）</text>
          <ellipse cx="362" cy="115" rx="34" ry="20" fill="#FFFFFF" stroke="#0D9488" strokeWidth="2" />
          <text x="362" y="119" textAnchor="middle" fill="#0F766E" fontSize="11" fontWeight="700">喉咙打开</text>
          <path d="M 455 115 L 404 115" stroke="#0D9488" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M 414 107 L 402 115 L 414 123" fill="none" stroke="#0D9488" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="468" y="92" width="46" height="46" rx="6" fill="#2B211B" />
          <rect x="475" y="98" width="32" height="14" rx="2" fill="#14B8A6" />
          <rect x="475" y="118" width="32" height="14" rx="2" fill="#14B8A6" />
          <text x="306" y="168" fill="#115E59" fontSize="11">像轻嗅花香一样吸入，切忌咬紧牙关猛吸</text>
        </svg>
      );

    case 'scale-mid':
      return (
        <svg viewBox="0 0 560 205" className="w-full h-auto rounded-xl bg-[#FDF9F2] border border-[#2B211B]/10">
          <text x="20" y="28" fill="#2B211B" fontSize="13" fontWeight="700">
            中音区音阶地图（第9孔–第16孔）：注意 7 和 1̇ 的反序！
          </text>
          {[
            { h: 9, j: '1', b: true },
            { h: 10, j: '2', b: false },
            { h: 11, j: '3', b: true },
            { h: 12, j: '4', b: false },
            { h: 13, j: '5', b: true },
            { h: 14, j: '6', b: false },
            { h: 15, j: '1̇', b: true, swap: true },
            { h: 16, j: '7', b: false, swap: true },
          ].map((item, idx) => {
            const x = 28 + idx * 64;
            return (
              <g key={item.h}>
                <rect
                  x={x}
                  y={52}
                  width={54}
                  height={86}
                  rx="10"
                  fill={item.b ? '#FEF3C7' : '#CCFBF1'}
                  stroke={item.swap ? '#DC2626' : item.b ? '#D97706' : '#0D9488'}
                  strokeWidth={item.swap ? '2.2' : '1.5'}
                />
                <text x={x + 27} y={73} textAnchor="middle" fill="#5C4B40" fontSize="11" fontWeight="700">
                  {item.h}孔
                </text>
                <text x={x + 27} y={104} textAnchor="middle" fill="#2B211B" fontSize="22" fontWeight="800">
                  {item.j}
                </text>
                <text x={x + 27} y={126} textAnchor="middle" fill={item.b ? '#B45309' : '#0F766E'} fontSize="11" fontWeight="700">
                  {item.b ? '↑吹' : '↓吸'}
                </text>
              </g>
            );
          })}
          {/* Curved swap arrow between 14 -> 16 -> 15 */}
          <path d="M 375 144 Q 440 180 500 144" fill="none" stroke="#DC2626" strokeWidth="2" strokeDasharray="4 2" />
          <path d="M 498 144 Q 470 165 442 144" fill="none" stroke="#D97706" strokeWidth="2" />
          <text x="280" y="188" textAnchor="middle" fill="#B91C1C" fontSize="11.5" fontWeight="700">
            关键口诀：6(14吸) → 跳过15孔去 7(16吸) → 再左回一格吹 高音1̇(15吹)！
          </text>
        </svg>
      );

    case 'octave-cross':
      return (
        <svg viewBox="0 0 560 205" className="w-full h-auto rounded-xl bg-[#FDF9F2] border border-[#2B211B]/10">
          <text x="20" y="28" fill="#2B211B" fontSize="13" fontWeight="700">
            三音区全景分布：以 3 / 9 / 15 / 21 四个 "Do" 为路标
          </text>
          {/* Low */}
          <rect x="24" y="48" width="170" height="106" rx="10" fill="#F3ECE1" stroke="#C59B5F" strokeWidth="1.5" />
          <text x="109" y="70" textAnchor="middle" fill="#78350F" fontSize="12" fontWeight="800">低音区（1–8孔）</text>
          <text x="109" y="92" textAnchor="middle" fill="#5C4B40" fontSize="11">路标：3孔 = 低音1 (C4)</text>
          <text x="109" y="114" textAnchor="middle" fill="#B45309" fontSize="11" fontWeight="700">常用：7孔吹 = 低音5</text>
          <text x="109" y="136" textAnchor="middle" fill="#0F766E" fontSize="10.5">6孔吸=6̣ · 8孔吸=7̣</text>

          {/* Mid */}
          <rect x="204" y="48" width="152" height="106" rx="10" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
          <text x="280" y="70" textAnchor="middle" fill="#B45309" fontSize="12" fontWeight="800">★ 中音主战区（9–16孔）</text>
          <text x="280" y="92" textAnchor="middle" fill="#78350F" fontSize="11" fontWeight="700">核心路标：9孔 = 中音1</text>
          <text x="280" y="114" textAnchor="middle" fill="#2B211B" fontSize="11">9–14 依次 1 2 3 4 5 6</text>
          <text x="280" y="136" textAnchor="middle" fill="#B91C1C" fontSize="10.5" fontWeight="700">16孔吸=7 · 15孔吹=1̇</text>

          {/* High */}
          <rect x="366" y="48" width="170" height="106" rx="10" fill="#E6F7F5" stroke="#0D9488" strokeWidth="1.5" />
          <text x="451" y="70" textAnchor="middle" fill="#0F766E" fontSize="12" fontWeight="800">高音区（15–24孔）</text>
          <text x="451" y="92" textAnchor="middle" fill="#115E59" fontSize="11">路标：15孔 = 1̇ · 21孔 = 1̈</text>
          <text x="451" y="114" textAnchor="middle" fill="#B45309" fontSize="11" fontWeight="700">17吹=3̇ · 19吹=5̇</text>
          <text x="451" y="136" textAnchor="middle" fill="#0F766E" fontSize="10.5">18吸=2̇ · 20吸=4̇ · 22吸=6̇</text>

          <text x="280" y="184" textAnchor="middle" fill="#5C4B40" fontSize="11.5">
            跨区移琴口诀：心里默记 "9孔中音1"，大跨度前先用目光余光定位 C 标点！
          </text>
        </svg>
      );

    case 'rhythm':
      return (
        <svg viewBox="0 0 560 205" className="w-full h-auto rounded-xl bg-[#FDF9F2] border border-[#2B211B]/10">
          <text x="20" y="28" fill="#2B211B" fontSize="13" fontWeight="700">
            常见简谱节奏时值与气息分配
          </text>
          {[
            { label: '八分音符 (0.5拍)', notation: '5 6', underline: true, width: 52, color: '#0D9488', tip: '轻快短促' },
            { label: '四分音符 (1拍)', notation: '5', underline: false, width: 105, color: '#D97706', tip: '一拍一个字' },
            { label: '二分音符 (2拍)', notation: '5 -', underline: false, width: 200, color: '#D97706', tip: '气息平稳拉长' },
          ].map((row, idx) => {
            const y = 48 + idx * 48;
            return (
              <g key={row.label}>
                <text x="24" y={y + 22} fill="#2B211B" fontSize="12" fontWeight="700">{row.label}</text>
                <rect x="160" y={y + 4} width="66" height="28" rx="6" fill="#FFFFFF" stroke="#E8DEC9" />
                <text
                  x="193"
                  y={y + 23}
                  textAnchor="middle"
                  fill="#2B211B"
                  fontSize="14"
                  fontWeight="800"
                  textDecoration={row.underline ? 'underline' : undefined}
                >
                  {row.notation}
                </text>
                <rect x="244" y={y + 8} width={row.width} height="20" rx="10" fill={row.color} fillOpacity="0.82" />
                <text x={256 + row.width} y={y + 22} fill="#5C4B40" fontSize="11">{row.tip}</text>
              </g>
            );
          })}
          <text x="280" y="192" textAnchor="middle" fill="#8A7668" fontSize="11">
            小贴士：吹长音时不要一口气冲出去，保持细水长流，尾音轻轻收住！
          </text>
        </svg>
      );

    case 'tremolo':
      return (
        <svg viewBox="0 0 560 205" className="w-full h-auto rounded-xl bg-[#FDF9F2] border border-[#2B211B]/10">
          <text x="20" y="28" fill="#2B211B" fontSize="13" fontWeight="700">
            复音口琴的灵魂：上下双簧片微差拍频（Tremolo 颤音）
          </text>
          {/* Upper reed wave */}
          <text x="24" y="64" fill="#D97706" fontSize="11.5" fontWeight="700">上排簧片 (523.3 Hz)</text>
          <path d="M 165 60 Q 180 44, 195 60 T 225 60 T 255 60 T 285 60 T 315 60 T 345 60 T 375 60 T 405 60 T 435 60 T 465 60 T 495 60 T 525 60" fill="none" stroke="#F59E0B" strokeWidth="2.2" />

          {/* Lower reed wave slightly detuned */}
          <text x="24" y="106" fill="#0D9488" fontSize="11.5" fontWeight="700">下排簧片 (526.2 Hz)</text>
          <path d="M 165 102 Q 178 86, 192 102 T 220 102 T 248 102 T 276 102 T 304 102 T 332 102 T 360 102 T 388 102 T 416 102 T 444 102 T 472 102 T 500 102 T 528 102" fill="none" stroke="#14B8A6" strokeWidth="2.2" />

          {/* Combined beating envelope */}
          <text x="24" y="154" fill="#2B211B" fontSize="12" fontWeight="800">合声波浪颤音 ✨</text>
          <path d="M 165 150 C 205 120, 235 120, 275 150 C 315 180, 345 180, 385 150 C 425 120, 455 120, 495 150 L 525 150" fill="none" stroke="#B45309" strokeWidth="3" />
          <path d="M 165 150 C 205 180, 235 180, 275 150 C 315 120, 345 120, 385 150 C 425 180, 455 180, 495 150 L 525 150" fill="none" stroke="#F59E0B" strokeWidth="1.5" strokeDasharray="4 3" />

          <text x="280" y="192" textAnchor="middle" fill="#5C4B40" fontSize="11">
            两枚音高相差约 2.5–3.5 Hz 的簧片同时振动，自然产生水波般温暖的复音共鸣！
          </text>
        </svg>
      );
  }
};
