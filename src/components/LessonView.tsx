import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import {
  LESSONS,
  getAdjacentMistakeHint,
  getHoleByNumber,
} from '../data';
import type { HarmonicaHole, Lesson, LessonDrill, LessonExample } from '../data/types';
import {
  MicrophonePitchMonitor,
  harmonicaSynth,
  type PitchReading,
} from '../audio';
import { HarmonicaView } from './HarmonicaView';
import { JianpuNote } from './JianpuNote';
import { LessonIllustration } from './LessonIllustrations';

export interface LessonViewProps {
  completedLessonIds: string[];
  completedDrillIds: string[];
  onCompleteLesson: (lessonId: string) => void;
  onCompleteDrill: (drillId: string) => void;
  onNavigateToPractice?: () => void;
}

export const LessonView: React.FC<LessonViewProps> = ({
  completedLessonIds,
  completedDrillIds,
  onCompleteLesson,
  onCompleteDrill,
  onNavigateToPractice,
}) => {
  const [selectedLessonId, setSelectedLessonId] = useState<string>(LESSONS[0].id);
  const [playingExampleId, setPlayingExampleId] = useState<string | null>(null);
  const [exampleActiveHole, setExampleActiveHole] = useState<number | null>(null);
  const [exampleStepIdx, setExampleStepIdx] = useState<number>(-1);

  // Interactive drill state
  const [activeDrillId, setActiveDrillId] = useState<string>(LESSONS[0].drills[0]?.id ?? '');
  const [drillCursor, setDrillCursor] = useState<number>(0);
  const [drillCompletedNow, setDrillCompletedNow] = useState<boolean>(false);
  const [drillFeedback, setDrillFeedback] = useState<{
    type: 'idle' | 'hit' | 'miss' | 'done';
    headline: string;
    detail: string;
  }>({
    type: 'idle',
    headline: '点击上方口琴孔位，或打开麦克风吹奏目标音',
    detail: '每命中一个音孔会自动跳到下一格，跟着金色(吹)/青色(吸)提示一步步完成！',
  });

  // Live microphone support for lesson drills
  const [micActive, setMicActive] = useState<boolean>(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [detectedHole, setDetectedHole] = useState<number | null>(null);

  const exampleTimersRef = useRef<number[]>([]);
  const monitorRef = useRef<MicrophonePitchMonitor | null>(null);
  const lastMicAcceptedRef = useRef<{ hole: number; time: number }>({ hole: -1, time: 0 });
  const drillStateRef = useRef({
    drill: null as LessonDrill | null,
    cursor: 0,
    completed: false,
    lessonId: LESSONS[0].id,
  });

  const currentLesson: Lesson = useMemo(
    () => LESSONS.find((l) => l.id === selectedLessonId) ?? LESSONS[0],
    [selectedLessonId]
  );

  const currentDrill: LessonDrill | null = useMemo(
    () =>
      currentLesson.drills.find((d) => d.id === activeDrillId) ??
      currentLesson.drills[0] ??
      null,
    [currentLesson, activeDrillId]
  );

  const currentTargetHole = useMemo(() => {
    if (!currentDrill || drillCompletedNow) return null;
    return currentDrill.targetHoles[drillCursor] ?? null;
  }, [currentDrill, drillCursor, drillCompletedNow]);

  // Keep ref in sync for mic callback
  useEffect(() => {
    drillStateRef.current = {
      drill: currentDrill,
      cursor: drillCursor,
      completed: drillCompletedNow,
      lessonId: currentLesson.id,
    };
  }, [currentDrill, drillCursor, drillCompletedNow, currentLesson.id]);

  const stopExamplePlayback = useCallback(() => {
    exampleTimersRef.current.forEach((id) => window.clearTimeout(id));
    exampleTimersRef.current = [];
    harmonicaSynth.stopAll();
    setPlayingExampleId(null);
    setExampleActiveHole(null);
    setExampleStepIdx(-1);
  }, []);

  // Reset drill state when switching lessons
  const handleSelectLesson = useCallback(
    (lesson: Lesson) => {
      stopExamplePlayback();
      setSelectedLessonId(lesson.id);
      const firstDrill = lesson.drills[0];
      setActiveDrillId(firstDrill?.id ?? '');
      setDrillCursor(0);
      setDrillCompletedNow(false);
      setDrillFeedback({
        type: 'idle',
        headline: '准备好挑战随堂小练习了吗？',
        detail: firstDrill?.hint ?? '跟着目标高亮孔位点击口琴或对着麦克风吹奏。',
      });
    },
    [stopExamplePlayback]
  );

  const handleSelectDrill = useCallback((drill: LessonDrill) => {
    setActiveDrillId(drill.id);
    setDrillCursor(0);
    setDrillCompletedNow(false);
    setDrillFeedback({
      type: 'idle',
      headline: `已切换到「${drill.title}」`,
      detail: drill.hint,
    });
  }, []);

  const resetDrill = useCallback(() => {
    setDrillCursor(0);
    setDrillCompletedNow(false);
    setDrillFeedback({
      type: 'idle',
      headline: '已重置，请从第 1 步重新开始！',
      detail: currentDrill?.hint ?? '跟着高亮孔位演奏。',
    });
  }, [currentDrill]);

  const handlePlayExample = useCallback(
    (example: LessonExample) => {
      if (playingExampleId === example.id) {
        stopExamplePlayback();
        return;
      }
      stopExamplePlayback();
      setPlayingExampleId(example.id);

      const msPerBeat = (60 / example.bpm) * 1000;
      let offsetMs = 40;

      example.notes.forEach((n, idx) => {
        const durationMs = Math.max(240, n.beats * msPerBeat);
        const startTimer = window.setTimeout(() => {
          const hole = getHoleByNumber(n.holeNumber);
          setExampleActiveHole(n.holeNumber);
          setExampleStepIdx(idx);
          if (hole) {
            harmonicaSynth.playHole(hole, Math.max(0.22, (durationMs * 0.88) / 1000));
          }
        }, offsetMs);
        exampleTimersRef.current.push(startTimer);
        offsetMs += durationMs;
      });

      const endTimer = window.setTimeout(() => {
        setPlayingExampleId(null);
        setExampleActiveHole(null);
        setExampleStepIdx(-1);
      }, offsetMs + 120);
      exampleTimersRef.current.push(endTimer);
    },
    [playingExampleId, stopExamplePlayback]
  );

  // Core drill hit evaluation (shared between virtual harmonica clicks & live mic)
  const evaluateHoleAttempt = useCallback(
    (playedHoleNumber: number) => {
      const { drill, cursor, completed, lessonId } = drillStateRef.current;
      if (!drill || completed) return;
      const expected = drill.targetHoles[cursor];
      if (!expected) return;

      if (playedHoleNumber === expected) {
        const nextCursor = cursor + 1;
        if (nextCursor >= drill.targetHoles.length) {
          setDrillCursor(nextCursor);
          setDrillCompletedNow(true);
          onCompleteDrill(drill.id);
          onCompleteLesson(lessonId);
          setDrillFeedback({
            type: 'done',
            headline: '太棒了！随堂挑战圆满过关！',
            detail: drill.successMessage,
          });
        } else {
          const nextHole = getHoleByNumber(drill.targetHoles[nextCursor]);
          setDrillCursor(nextCursor);
          setDrillFeedback({
            type: 'hit',
            headline: `命中第 ${expected} 孔！进度 ${nextCursor}/${drill.targetHoles.length}`,
            detail: nextHole
              ? `下一音：第 ${nextHole.holeNumber} 孔（${nextHole.jianpuLabel} · ${nextHole.action === 'blow' ? '吹气' : '吸气'}）`
              : '继续保持！',
          });
        }
      } else {
        const hint = getAdjacentMistakeHint(expected, playedHoleNumber);
        setDrillFeedback({
          type: 'miss',
          headline: hint.summary,
          detail: hint.detail,
        });
      }
    },
    [onCompleteDrill, onCompleteLesson]
  );

  const handleHarmonicaPlay = useCallback(
    (hole: HarmonicaHole) => {
      evaluateHoleAttempt(hole.holeNumber);
    },
    [evaluateHoleAttempt]
  );

  // Toggle live microphone for drills
  const toggleMic = useCallback(async () => {
    if (micActive) {
      monitorRef.current?.stop();
      setMicActive(false);
      setDetectedHole(null);
      return;
    }

    setMicError(null);
    if (!monitorRef.current) {
      monitorRef.current = new MicrophonePitchMonitor({
        stableThresholdMs: 130,
        onReading: (reading: PitchReading) => {
          setDetectedHole(reading.matchedHole?.holeNumber ?? null);
          if (reading.isStable && reading.matchedHole) {
            const now = performance.now();
            const hNum = reading.matchedHole.holeNumber;
            // Debounce repeated same-hole triggers so learner can breathe cleanly
            if (
              lastMicAcceptedRef.current.hole !== hNum ||
              now - lastMicAcceptedRef.current.time > 650
            ) {
              lastMicAcceptedRef.current = { hole: hNum, time: now };
              evaluateHoleAttempt(hNum);
            }
          }
        },
        onError: (_type, message) => {
          setMicError(message);
          setMicActive(false);
        },
      });
    }

    const res = await monitorRef.current.start();
    if (res.ok) {
      setMicActive(true);
    } else {
      setMicError(res.message ?? '无法启动麦克风，你可以直接点击上方口琴完成挑战。');
      setMicActive(false);
    }
  }, [micActive, evaluateHoleAttempt]);

  useEffect(() => {
    return () => {
      stopExamplePlayback();
      monitorRef.current?.stop();
    };
  }, [stopExamplePlayback]);

  const completedCount = completedLessonIds.length;
  const coursePct = Math.round((completedCount / LESSONS.length) * 100);
  const currentLessonDone = completedLessonIds.includes(currentLesson.id);
  const nextLesson = LESSONS.find((l) => l.number === currentLesson.number + 1) ?? null;

  return (
    <div className="space-y-5">
      {/* Course Progress Banner */}
      <div className="artisan-card rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B45309] bg-[#FEF3C7] px-2.5 py-0.5 rounded-full">
            <BookOpen className="w-3.5 h-3.5" />
            零基础 6 课通关路线 · 东方鼎 24 孔 C 调专属
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#2B211B]">
            循序渐进掌握复音口琴，从第 1 口气吹出清澈单音
          </h2>
          <p className="text-xs sm:text-sm text-[#5C4B40]">
            已完成 <strong className="text-[#2B211B]">{completedCount} / {LESSONS.length}</strong> 课
            {completedCount === LESSONS.length
              ? ' — 恭喜全部毕业！去「曲谱跟练」挑战完整经典曲目吧！'
              : ' — 每课配有交互示范和随堂挑战，点击下方课程卡片随时切换。'}
          </p>
        </div>

        <div className="w-full md:w-60 shrink-0">
          <div className="flex items-center justify-between text-xs font-bold text-[#5C4B40] mb-1.5">
            <span>课程总进度</span>
            <span className="text-[#D97706]">{coursePct}%</span>
          </div>
          <div className="h-2.5 rounded-full bg-[#EFE7DA] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#D97706] to-[#14B8A6] transition-all duration-500"
              style={{ width: `${Math.max(4, coursePct)}%` }}
            />
          </div>
        </div>
      </div>

      {/* 6-Lesson Interactive Roadmap Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {LESSONS.map((lesson) => {
          const isSelected = lesson.id === currentLesson.id;
          const isDone = completedLessonIds.includes(lesson.id);
          return (
            <button
              key={lesson.id}
              type="button"
              onClick={() => handleSelectLesson(lesson)}
              className={`text-left p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between min-h-[96px] ${
                isSelected
                  ? 'bg-[#2B211B] text-[#FAF6F0] border-[#2B211B] shadow-md -translate-y-0.5'
                  : isDone
                    ? 'bg-[#F0FDFA] text-[#2B211B] border-[#14B8A6]/40 hover:border-[#0D9488]'
                    : 'bg-white/90 text-[#2B211B] border-[#2B211B]/10 hover:border-[#D97706]/50 hover:bg-[#FFFBF4]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`text-[11px] font-extrabold px-1.5 py-0.5 rounded ${
                    isSelected
                      ? 'bg-[#F59E0B] text-[#2B211B]'
                      : isDone
                        ? 'bg-[#CCFBF1] text-[#0F766E]'
                        : 'bg-[#F3ECE1] text-[#5C4B40]'
                  }`}
                >
                  第 {lesson.number} 课
                </span>
                {isDone && (
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      isSelected ? 'text-[#5EEAD4]' : 'text-[#0D9488]'
                    }`}
                  />
                )}
              </div>
              <div className="mt-2">
                <div className="text-xs sm:text-[13px] font-bold leading-snug line-clamp-2">
                  {lesson.title}
                </div>
                <div
                  className={`text-[10px] mt-1 ${
                    isSelected ? 'text-[#D6C8BA]' : 'text-[#8A7668]'
                  }`}
                >
                  约 {lesson.durationMinutes} 分钟 · {lesson.difficulty}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Shared Interactive Harmonica Tied to Current Lesson & Drill */}
      <HarmonicaView
        activeHole={exampleActiveHole}
        targetHole={currentTargetHole}
        detectedHole={detectedHole}
        highlightHoles={currentLesson.focusHoles}
        onPlayHole={handleHarmonicaPlay}
        compact
        defaultLabelMode="both"
      />

      {/* Current Lesson Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/Main Column: Lesson Explanation Cards & Audio Examples */}
        <div className="lg:col-span-7 space-y-4">
          <div className="artisan-card rounded-2xl p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#2B211B]/8">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309]">
                    第 {currentLesson.number} 课 · {currentLesson.difficulty}
                  </span>
                  <span className="text-xs text-[#8A7668]">
                    建议学习 {currentLesson.durationMinutes} 分钟
                  </span>
                  {currentLessonDone && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0F766E] bg-[#CCFBF1] px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      已完成
                    </span>
                  )}
                </div>
                <h3 className="text-xl font-extrabold text-[#2B211B] mt-2">
                  {currentLesson.title}
                </h3>
                <p className="text-sm text-[#5C4B40] mt-1">{currentLesson.subtitle}</p>
              </div>
            </div>

            <div className="mt-3 p-3 rounded-xl bg-[#FAF6F0] border border-[#2B211B]/8 text-xs sm:text-sm text-[#2B211B]">
              <span className="font-extrabold text-[#B45309]">本课学习目标：</span>
              {currentLesson.goal}
            </div>

            {/* Structured Steps */}
            <div className="mt-5 space-y-5">
              {currentLesson.steps.map((step, sIdx) => (
                <div
                  key={step.id}
                  className="rounded-xl border border-[#2B211B]/10 bg-white/80 p-4 space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="shrink-0 w-6 h-6 rounded-full bg-[#2B211B] text-[#FAF6F0] text-xs font-extrabold flex items-center justify-center mt-0.5">
                      {sIdx + 1}
                    </span>
                    <div>
                      <h4 className="text-base font-extrabold text-[#2B211B]">
                        {step.title}
                      </h4>
                      <p className="text-xs font-semibold text-[#B45309] mt-0.5">
                        {step.summary}
                      </p>
                    </div>
                  </div>

                  {/* Custom SVG Illustration */}
                  {step.illustration && (
                    <div className="pt-1">
                      <LessonIllustration kind={step.illustration} />
                    </div>
                  )}

                  {/* Narrative paragraphs */}
                  <div className="space-y-2 text-sm text-[#3F332B] leading-relaxed">
                    {step.body.map((para, pIdx) => (
                      <p key={pIdx}>{para}</p>
                    ))}
                  </div>

                  {/* Key Points */}
                  {step.keyPoints.length > 0 && (
                    <ul className="space-y-1.5 pt-1">
                      {step.keyPoints.map((kp, kIdx) => (
                        <li
                          key={kIdx}
                          className="flex items-start gap-2 text-xs sm:text-sm text-[#5C4B40] bg-[#FAF6F0]/90 px-3 py-2 rounded-lg"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#D97706] shrink-0 mt-0.5" />
                          <span>{kp}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Inline Playable Audio/Visual Example */}
                  {step.example && (
                    <div className="mt-2 p-3.5 rounded-xl bg-gradient-to-r from-[#FFFBEB] to-[#F0FDFA] border border-[#D97706]/25">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs sm:text-sm font-extrabold text-[#2B211B] flex items-center gap-1.5">
                            <Volume2 className="w-4 h-4 text-[#D97706]" />
                            {step.example.title}
                          </div>
                          <p className="text-xs text-[#5C4B40] mt-0.5">
                            {step.example.description}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handlePlayExample(step.example!)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer shadow-xs ${
                            playingExampleId === step.example.id
                              ? 'bg-[#2B211B] text-[#FAF6F0]'
                              : 'bg-[#D97706] text-white hover:bg-[#B45309]'
                          }`}
                        >
                          {playingExampleId === step.example.id ? (
                            <>
                              <Square className="w-3.5 h-3.5 fill-current" />
                              停止示范
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-current" />
                              听示范 &amp; 看孔位
                            </>
                          )}
                        </button>
                      </div>

                      {/* Note Chips */}
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {step.example.notes.map((en, nIdx) => {
                          const hole = getHoleByNumber(en.holeNumber);
                          const isBlow = en.action === 'blow';
                          const isCurrent =
                            playingExampleId === step.example?.id &&
                            exampleStepIdx === nIdx;
                          return (
                            <button
                              key={`${step.example?.id}-${nIdx}`}
                              type="button"
                              onClick={() => {
                                if (hole) {
                                  setExampleActiveHole(hole.holeNumber);
                                  harmonicaSynth.playHole(hole, 0.5);
                                }
                              }}
                              className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                                isCurrent
                                  ? isBlow
                                    ? 'bg-[#F59E0B] text-[#2B211B] border-[#B45309] scale-105 shadow-sm'
                                    : 'bg-[#14B8A6] text-white border-[#0F766E] scale-105 shadow-sm'
                                  : isBlow
                                    ? 'bg-white border-[#F59E0B]/40 text-[#92400E] hover:bg-[#FEF3C7]'
                                    : 'bg-white border-[#14B8A6]/40 text-[#0F766E] hover:bg-[#CCFBF1]'
                              }`}
                            >
                              <JianpuNote
                                digit={hole?.jianpuDigit ?? en.jianpu}
                                octaveOffset={hole?.octaveOffset ?? 0}
                                size="xs"
                              />
                              <span className="font-mono text-[10px] opacity-80">
                                {en.holeNumber}孔{isBlow ? '吹' : '吸'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Common Mistakes & Fixes */}
          {currentLesson.commonMistakes.length > 0 && (
            <div className="artisan-card rounded-2xl p-5 space-y-3">
              <h4 className="text-sm sm:text-base font-extrabold text-[#2B211B] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#D97706]" />
                本课新手常见卡点 &amp; 破解方法
              </h4>
              <div className="grid grid-cols-1 gap-3">
                {currentLesson.commonMistakes.map((m, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-[#FAF6F0] border border-[#2B211B]/8 space-y-1.5 text-xs sm:text-sm"
                  >
                    <div className="font-extrabold text-[#2B211B]">
                      ❓ {m.problem}
                    </div>
                    <div className="text-[#5C4B40]">
                      <span className="font-semibold text-[#8A7668]">原因：</span>
                      {m.cause}
                    </div>
                    <div className="text-[#0F766E] font-medium">
                      <span className="font-bold">✅ 调整法：</span>
                      {m.fix}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Sticky Column: Interactive Drill & Completion Card */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
          {currentDrill && (
            <div className="artisan-card rounded-2xl p-5 border-2 border-[#D97706]/25 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0F766E] bg-[#CCFBF1] px-2.5 py-0.5 rounded-full">
                    <Award className="w-3.5 h-3.5" />
                    交互式随堂小挑战
                  </span>
                  <h4 className="text-base sm:text-lg font-extrabold text-[#2B211B] mt-1.5">
                    {currentDrill.title}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={resetDrill}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#F3ECE1] text-[#5C4B40] hover:bg-[#E8DEC9] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  重来
                </button>
              </div>

              {/* Drill switcher if lesson has multiple drills */}
              {currentLesson.drills.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  {currentLesson.drills.map((d, idx) => {
                    const selected = d.id === currentDrill.id;
                    const done = completedDrillIds.includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => handleSelectDrill(d)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#2B211B] text-[#FAF6F0]'
                            : 'bg-[#F3ECE1] text-[#5C4B40] hover:bg-[#E8DEC9]'
                        }`}
                      >
                        挑战 {idx + 1}
                        {done && <CheckCircle2 className="w-3.5 h-3.5 text-[#14B8A6]" />}
                      </button>
                    );
                  })}
                </div>
              )}

              <p className="text-xs sm:text-sm text-[#5C4B40] leading-relaxed">
                {currentDrill.instruction}
              </p>

              {/* Target Sequence Step Tiles */}
              <div className="p-3.5 rounded-xl bg-[#FAF6F0] border border-[#2B211B]/8">
                <div className="text-[11px] font-bold text-[#8A7668] mb-2 flex items-center justify-between">
                  <span>请按顺序演奏以下孔位：</span>
                  <span className="font-mono text-[#2B211B]">
                    {Math.min(drillCursor, currentDrill.targetHoles.length)} /{' '}
                    {currentDrill.targetHoles.length}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {currentDrill.targetHoles.map((hNum, idx) => {
                    const hole = getHoleByNumber(hNum);
                    if (!hole) return null;
                    const isBlow = hole.action === 'blow';
                    const isPast = idx < drillCursor;
                    const isNow = idx === drillCursor && !drillCompletedNow;
                    return (
                      <button
                        key={`${currentDrill.id}-${idx}`}
                        type="button"
                        onClick={() => {
                          harmonicaSynth.playHole(hole, 0.45);
                          if (isNow) evaluateHoleAttempt(hole.holeNumber);
                        }}
                        title="点击试听并测试这一步"
                        className={`min-w-[54px] px-2.5 py-2 rounded-xl border-2 flex flex-col items-center transition-all cursor-pointer ${
                          isPast
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                            : isNow
                              ? isBlow
                                ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#92400E] scale-105 shadow-md ring-2 ring-[#F59E0B]/30'
                                : 'bg-[#CCFBF1] border-[#14B8A6] text-[#0F766E] scale-105 shadow-md ring-2 ring-[#14B8A6]/30'
                              : 'bg-white border-[#2B211B]/10 text-[#8A7668]'
                        }`}
                      >
                        <JianpuNote
                          digit={hole.jianpuDigit}
                          octaveOffset={hole.octaveOffset}
                          size="sm"
                        />
                        <span className="text-[10px] font-extrabold mt-0.5">
                          {hole.holeNumber}孔{isBlow ? '吹' : '吸'}
                        </span>
                        {isPast && (
                          <span className="text-[9px] font-bold text-emerald-600">✓ 命中</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Input Controls: Virtual Click Info + Mic Toggle */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={toggleMic}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                    micActive
                      ? 'bg-[#0D9488] text-white shadow-sm'
                      : 'bg-[#2B211B] text-[#FAF6F0] hover:bg-[#3F3129]'
                  }`}
                >
                  {micActive ? (
                    <>
                      <MicOff className="w-4 h-4" />
                      停止麦克风收音
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" />
                      开启实琴麦克风挑战
                    </>
                  )}
                </button>

                {currentTargetHole && (
                  <button
                    type="button"
                    onClick={() => {
                      const h = getHoleByNumber(currentTargetHole);
                      if (h) harmonicaSynth.playHole(h, 0.55);
                    }}
                    className="px-3 py-2.5 rounded-xl text-xs font-bold bg-[#FEF3C7] text-[#B45309] border border-[#F59E0B]/40 hover:bg-[#FDE68A] cursor-pointer"
                  >
                    听目标音
                  </button>
                )}
              </div>

              {micError && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900">
                  {micError}
                </div>
              )}

              {/* Live Feedback Box */}
              <div
                className={`p-3.5 rounded-xl border text-xs sm:text-sm transition-colors ${
                  drillFeedback.type === 'done'
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                    : drillFeedback.type === 'hit'
                      ? 'bg-[#F0FDFA] border-[#14B8A6]/50 text-[#115E59]'
                      : drillFeedback.type === 'miss'
                        ? 'bg-amber-50 border-[#F59E0B] text-[#78350F]'
                        : 'bg-[#FAF6F0] border-[#2B211B]/10 text-[#5C4B40]'
                }`}
              >
                <div className="font-extrabold">{drillFeedback.headline}</div>
                <p className="mt-1 leading-relaxed opacity-90">{drillFeedback.detail}</p>
              </div>

              {/* Completion Action Row */}
              <div className="pt-2 border-t border-[#2B211B]/8 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onCompleteLesson(currentLesson.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                    currentLessonDone
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      : 'bg-[#F3ECE1] text-[#2B211B] hover:bg-[#E8DEC9]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {currentLessonDone ? '本课已打卡完成' : '标记完成本课'}
                </button>

                {nextLesson ? (
                  <button
                    type="button"
                    onClick={() => handleSelectLesson(nextLesson)}
                    className="inline-flex items-center gap-1 px-4 py-2 rounded-xl text-xs font-extrabold bg-[#D97706] text-white hover:bg-[#B45309] transition-colors cursor-pointer"
                  >
                    下一课：第 {nextLesson.number} 课
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  onNavigateToPractice && (
                    <button
                      type="button"
                      onClick={onNavigateToPractice}
                      className="inline-flex items-center gap-1 px-4 py-2 rounded-xl text-xs font-extrabold bg-[#0D9488] text-white hover:bg-[#0F766E] transition-colors cursor-pointer"
                    >
                      去曲谱跟练实战
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
