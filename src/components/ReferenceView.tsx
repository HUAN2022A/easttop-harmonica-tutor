import React, { useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  HelpCircle,
  Info,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  BEGINNER_FAQS,
  CARE_TIPS,
  DAILY_PRACTICE_PLAN,
  HARMONICA_HOLES,
  HARMONICA_METADATA,
  getHoleByNumber,
} from '../data';
import { harmonicaSynth } from '../audio';
import { JianpuNote } from './JianpuNote';

export interface ReferenceViewProps {
  dailyChecklistDoneIds: string[];
  onToggleChecklistItem: (itemId: string) => void;
  onJumpToTab?: (tab: 'free' | 'lessons' | 'practice' | 'tuner') => void;
}

const TRAP_HOLES = new Set([2, 4, 6, 15, 16, 18, 20, 22, 24]);

export const ReferenceView: React.FC<ReferenceViewProps> = ({
  dailyChecklistDoneIds,
  onToggleChecklistItem,
  onJumpToTab,
}) => {
  const [openFaqId, setOpenFaqId] = useState<string | null>(BEGINNER_FAQS[0]?.id ?? null);
  const [lastPlayedHole, setLastPlayedHole] = useState<number | null>(null);

  const blowHoles = HARMONICA_HOLES.filter((h) => h.action === 'blow');
  const drawHoles = HARMONICA_HOLES.filter((h) => h.action === 'draw');

  const doneCount = dailyChecklistDoneIds.length;
  const totalCount = DAILY_PRACTICE_PLAN.length;
  const planPct = Math.round((doneCount / Math.max(1, totalCount)) * 100);

  const handlePlayHole = (holeNumber: number) => {
    const hole = getHoleByNumber(holeNumber);
    if (!hole) return;
    setLastPlayedHole(holeNumber);
    harmonicaSynth.playHole(hole, 0.55);
  };

  return (
    <div className="space-y-6">
      {/* Section 1: Complete 24-Hole Easttop C Reference Table */}
      <section className="artisan-card rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B45309] bg-[#FEF3C7] px-2.5 py-0.5 rounded-full">
              <Info className="w-3.5 h-3.5" />
              {HARMONICA_METADATA.brand} · {HARMONICA_METADATA.key} 调权威音位表
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#2B211B] mt-1.5">
              24 孔 C 调完整吹吸音位图鉴（点击任意孔位可发声）
            </h2>
            <p className="text-xs sm:text-sm text-[#5C4B40] mt-0.5">
              {HARMONICA_METADATA.parityRule}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#B45309] font-bold">
              ★ 第 9 孔 = 中音 1 (C5)
            </span>
            <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-bold">
              红点 = 跨区易错位
            </span>
          </div>
        </div>

        {/* Scrollable Complete 24-Column Matrix */}
        <div className="harmonica-scroll overflow-x-auto pb-2">
          <table className="w-full min-w-[920px] border-collapse text-center text-xs">
            <thead>
              <tr className="bg-[#2B211B] text-[#FAF6F0]">
                <th className="py-2.5 px-3 text-left font-bold rounded-tl-xl w-24">
                  孔号 (左→右)
                </th>
                {HARMONICA_HOLES.map((h) => (
                  <th
                    key={`th-${h.holeNumber}`}
                    className={`py-2 px-1 font-mono font-bold ${
                      h.isMiddleC
                        ? 'bg-[#D97706] text-white'
                        : h.isMarkDot
                          ? 'bg-[#46362C] text-[#FDE68A]'
                          : ''
                    } ${h.holeNumber === 24 ? 'rounded-tr-xl' : ''}`}
                  >
                    <div>{h.holeNumber}</div>
                    {h.isMiddleC ? (
                      <div className="text-[9px] font-sans">★中1</div>
                    ) : h.isMarkDot ? (
                      <div className="text-[9px] font-sans">●C</div>
                    ) : null}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {/* Row 1: Blow (Odd holes) */}
              <tr className="border-b border-[#2B211B]/10 bg-[#FFFBF2]">
                <td className="py-2.5 px-3 text-left font-extrabold text-[#B45309] bg-[#FEF3C7]/70">
                  ↑ 吹气 (奇)
                </td>
                {HARMONICA_HOLES.map((h) => {
                  const isBlow = h.action === 'blow';
                  const isTrap = h.holeNumber === 15;
                  const active = lastPlayedHole === h.holeNumber;
                  return (
                    <td key={`b-${h.holeNumber}`} className="p-1">
                      {isBlow ? (
                        <button
                          type="button"
                          onClick={() => handlePlayHole(h.holeNumber)}
                          className={`w-full py-1.5 rounded-lg border transition-all cursor-pointer flex flex-col items-center relative ${
                            active
                              ? 'bg-[#F59E0B] text-[#2B211B] border-[#B45309] scale-105 shadow-xs'
                              : h.isMiddleC
                                ? 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B] font-bold'
                                : 'bg-white text-[#92400E] border-[#F59E0B]/30 hover:bg-[#FEF3C7]'
                          }`}
                        >
                          {isTrap && (
                            <span
                              className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-rose-500"
                              title="15孔吹是高音1̇，排在16孔中音7左侧！"
                            />
                          )}
                          <JianpuNote
                            digit={h.jianpuDigit}
                            octaveOffset={h.octaveOffset}
                            size="xs"
                          />
                          <span className="text-[9px] font-mono opacity-75 mt-0.5">
                            {h.noteName}
                          </span>
                        </button>
                      ) : (
                        <span className="text-[#D6C8BA]">·</span>
                      )}
                    </td>
                  );
                })}
              </tr>

              {/* Row 2: Draw (Even holes) */}
              <tr className="bg-[#F4FCFB]">
                <td className="py-2.5 px-3 text-left font-extrabold text-[#0F766E] bg-[#CCFBF1]/70 rounded-bl-xl">
                  ↓ 吸气 (偶)
                </td>
                {HARMONICA_HOLES.map((h) => {
                  const isDraw = h.action === 'draw';
                  const isTrap = TRAP_HOLES.has(h.holeNumber);
                  const active = lastPlayedHole === h.holeNumber;
                  return (
                    <td
                      key={`d-${h.holeNumber}`}
                      className={`p-1 ${h.holeNumber === 24 ? 'rounded-br-xl' : ''}`}
                    >
                      {isDraw ? (
                        <button
                          type="button"
                          onClick={() => handlePlayHole(h.holeNumber)}
                          className={`w-full py-1.5 rounded-lg border transition-all cursor-pointer flex flex-col items-center relative ${
                            active
                              ? 'bg-[#14B8A6] text-white border-[#0F766E] scale-105 shadow-xs'
                              : 'bg-white text-[#0F766E] border-[#14B8A6]/30 hover:bg-[#CCFBF1]'
                          }`}
                        >
                          {isTrap && (
                            <span
                              className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-rose-500"
                              title="跨区错位吸音孔，吹奏时请注意音高顺序"
                            />
                          )}
                          <JianpuNote
                            digit={h.jianpuDigit}
                            octaveOffset={h.octaveOffset}
                            size="xs"
                          />
                          <span className="text-[9px] font-mono opacity-75 mt-0.5">
                            {h.noteName}
                          </span>
                        </button>
                      ) : (
                        <span className="text-[#D6C8BA]">·</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>

        {/* Key Beginner Takeaways */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
          <div className="p-3.5 rounded-xl bg-rose-50/80 border border-rose-200 text-rose-950">
            <div className="font-extrabold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              必记易错点：第 15 孔（高音 1̇）与第 16 孔（中音 7）反序
            </div>
            <p className="mt-1 leading-relaxed text-rose-900/90">
              {HARMONICA_METADATA.octaveCrossingQuirk}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FAF6F0] border border-[#2B211B]/10 text-[#3F332B]">
            <div className="font-extrabold flex items-center gap-1.5 text-[#2B211B]">
              <Sparkles className="w-4 h-4 text-[#D97706] shrink-0" />
              声学小知识：为什么比钢琴记谱高一个八度？（{blowHoles.length} 吹 + {drawHoles.length} 吸）
            </div>
            <p className="mt-1 leading-relaxed text-[#5C4B40]">
              {HARMONICA_METADATA.pitchNote}
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: Interactive 10-Minute Daily Beginner Plan */}
      <section className="artisan-card rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E] bg-[#CCFBF1] px-2.5 py-0.5 rounded-full">
              <CalendarCheck className="w-3.5 h-3.5" />
              每日打卡 · 自动保存进度
            </div>
            <h3 className="text-lg font-extrabold text-[#2B211B] mt-1">
              今日 10 分钟新手高效练习清单
            </h3>
            <p className="text-xs sm:text-sm text-[#5C4B40]">
              每天坚持 10 分钟，比周末突击 2 小时更容易练出干净稳健的单音！
            </p>
          </div>
          <div className="sm:text-right">
            <div className="text-xs font-bold text-[#5C4B40]">
              今日完成 <strong className="text-[#0D9488]">{doneCount}/{totalCount}</strong> 项 ({planPct}%)
            </div>
            <div className="w-44 h-2 rounded-full bg-[#EFE7DA] overflow-hidden mt-1.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0D9488] to-[#D97706] transition-all duration-300"
                style={{ width: `${planPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          {DAILY_PRACTICE_PLAN.map((item) => {
            const checked = dailyChecklistDoneIds.includes(item.id);
            return (
              <div
                key={item.id}
                className={`p-3.5 sm:p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  checked
                    ? 'bg-[#F0FDFA] border-[#14B8A6]/45'
                    : 'bg-white/90 border-[#2B211B]/10 hover:border-[#D97706]/40'
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleChecklistItem(item.id)}
                    aria-label={`勾选：${item.title}`}
                    className="mt-0.5 shrink-0 cursor-pointer text-[#0D9488]"
                  >
                    {checked ? (
                      <CheckCircle2 className="w-5 h-5 fill-[#CCFBF1]" />
                    ) : (
                      <Circle className="w-5 h-5 text-[#A89687] hover:text-[#D97706]" />
                    )}
                  </button>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-sm font-extrabold ${
                          checked ? 'line-through text-[#5C4B40]' : 'text-[#2B211B]'
                        }`}
                      >
                        {item.order}. {item.title}
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309]">
                        {item.durationMinutes} 分钟
                      </span>
                      <span className="text-[11px] font-semibold text-[#8A7668]">
                        重点：{item.focus}
                      </span>
                    </div>
                    <p className="text-xs text-[#5C4B40] mt-1 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>

                {item.recommendedTab && onJumpToTab && (
                  <button
                    type="button"
                    onClick={() => onJumpToTab(item.recommendedTab!)}
                    className="shrink-0 self-start sm:self-center px-3 py-1.5 rounded-lg text-xs font-extrabold bg-[#F3ECE1] text-[#2B211B] hover:bg-[#E8DEC9] cursor-pointer"
                  >
                    去练习 →
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 3: Harmonica Care Guide & Beginner FAQ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Care & Maintenance */}
        <section className="lg:col-span-6 artisan-card rounded-2xl p-4 sm:p-5 space-y-3.5">
          <h3 className="text-base sm:text-lg font-extrabold text-[#2B211B] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0D9488]" />
            东方鼎复音口琴养护指南
          </h3>
          <div className="space-y-3">
            {CARE_TIPS.map((tip) => (
              <div
                key={tip.id}
                className={`p-3.5 rounded-xl border space-y-1.5 ${
                  tip.category === 'warning'
                    ? 'bg-rose-50/75 border-rose-200'
                    : 'bg-[#FAF6F0]/80 border-[#2B211B]/8'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                      tip.category === 'warning'
                        ? 'bg-rose-600 text-white'
                        : 'bg-[#2B211B] text-[#FAF6F0]'
                    }`}
                  >
                    {tip.categoryLabel}
                  </span>
                  <h4 className="text-sm font-extrabold text-[#2B211B]">
                    {tip.title}
                  </h4>
                </div>
                <p className="text-xs text-[#5C4B40] leading-relaxed">
                  {tip.description}
                </p>
                <ul className="space-y-1 pt-1">
                  {tip.actionPoints.map((pt, idx) => (
                    <li
                      key={idx}
                      className="text-xs text-[#3F332B] flex items-start gap-1.5"
                    >
                      <span className="text-[#D97706] font-bold">•</span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Beginner FAQ Accordion */}
        <section className="lg:col-span-6 artisan-card rounded-2xl p-4 sm:p-5 space-y-3.5">
          <h3 className="text-base sm:text-lg font-extrabold text-[#2B211B] flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#D97706]" />
            零基础高频疑问解答 (FAQ)
          </h3>

          <div className="space-y-2.5">
            {BEGINNER_FAQS.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div
                  key={faq.id}
                  className="rounded-xl border border-[#2B211B]/10 bg-white/90 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    className="w-full p-3.5 text-left flex items-start justify-between gap-2 cursor-pointer hover:bg-[#FAF6F0]/60 transition-colors"
                  >
                    <div>
                      <div className="text-sm font-extrabold text-[#2B211B]">
                        {faq.question}
                      </div>
                      <div className="text-xs font-semibold text-[#B45309] mt-0.5">
                        {faq.shortAnswer}
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-[#8A7668] shrink-0 mt-1" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#8A7668] shrink-0 mt-1" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="px-3.5 pb-3.5 pt-1 border-t border-[#2B211B]/8 bg-[#FAF6F0]/50 space-y-2.5">
                      <p className="text-xs sm:text-sm text-[#3F332B] leading-relaxed">
                        {faq.detail}
                      </p>
                      {faq.relatedHoles && faq.relatedHoles.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-bold text-[#8A7668]">
                            点击试听相关孔位：
                          </span>
                          {faq.relatedHoles.map((hNum) => {
                            const h = getHoleByNumber(hNum);
                            if (!h) return null;
                            const isBlow = h.action === 'blow';
                            return (
                              <button
                                key={`${faq.id}-h-${hNum}`}
                                type="button"
                                onClick={() => handlePlayHole(hNum)}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                                  isBlow
                                    ? 'bg-[#FEF3C7] text-[#B45309] border-[#F59E0B]/40'
                                    : 'bg-[#CCFBF1] text-[#0F766E] border-[#14B8A6]/40'
                                }`}
                              >
                                <Volume2 className="w-3 h-3" />
                                {hNum}孔 ({h.jianpuLabel}·{isBlow ? '吹' : '吸'})
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
