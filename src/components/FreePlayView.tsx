import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Music2,
  Play,
  Sparkles,
  Square,
  Star,
} from 'lucide-react';
import {
  HARMONICA_METADATA,
  SONGS,
  getHoleByNumber,
} from '../data';
import type { Song } from '../data/types';
import { harmonicaSynth } from '../audio';
import { HarmonicaView, type RegisterFilter } from './HarmonicaView';

export interface FreePlayViewProps {
  completedLessonsCount: number;
  totalLessonsCount: number;
  onStartLesson: () => void;
  onStartSongPractice: (songId: string) => void;
  onOpenTuner: () => void;
}

interface QuickScaleDemo {
  id: string;
  label: string;
  subtitle: string;
  holes: number[];
  bpm: number;
  register: RegisterFilter;
}

const QUICK_DEMOS: QuickScaleDemo[] = [
  {
    id: 'mid-scale',
    label: '中音八度音阶 1–1̇',
    subtitle: '含 14吸→16吸→15吹 经典折返',
    holes: [9, 10, 11, 12, 13, 14, 16, 15],
    bpm: 96,
    register: 'mid',
  },
  {
    id: 'c-chord',
    label: '中音主和弦 1-3-5-1̇',
    subtitle: '全部吹气！感受清澈复音颤音',
    holes: [9, 11, 13, 15, 13, 11, 9],
    bpm: 108,
    register: 'mid',
  },
  {
    id: 'four-dos',
    label: '四个 Do 定位点',
    subtitle: '第 3 / 9 / 15 / 21 孔全景巡航',
    holes: [3, 9, 15, 21, 15, 9, 3],
    bpm: 84,
    register: 'all',
  },
];

export const FreePlayView: React.FC<FreePlayViewProps> = ({
  completedLessonsCount,
  totalLessonsCount,
  onStartLesson,
  onStartSongPractice,
  onOpenTuner,
}) => {
  const [focusRegister, setFocusRegister] = useState<RegisterFilter>('all');
  const [demoActiveHole, setDemoActiveHole] = useState<number | null>(null);
  const [runningDemoId, setRunningDemoId] = useState<string | null>(null);
  const timersRef = useRef<number[]>([]);

  const stopDemo = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    harmonicaSynth.stopAll();
    setDemoActiveHole(null);
    setRunningDemoId(null);
  }, []);

  useEffect(() => {
    return () => stopDemo();
  }, [stopDemo]);

  const runQuickScale = useCallback(
    (demo: QuickScaleDemo) => {
      if (runningDemoId === demo.id) {
        stopDemo();
        return;
      }
      stopDemo();
      setRunningDemoId(demo.id);
      setFocusRegister(demo.register);

      const stepMs = (60 / demo.bpm) * 1000;
      let t = 40;
      demo.holes.forEach((hNum) => {
        const timerId = window.setTimeout(() => {
          const hole = getHoleByNumber(hNum);
          setDemoActiveHole(hNum);
          if (hole) {
            harmonicaSynth.playHole(hole, (stepMs * 0.85) / 1000);
          }
        }, t);
        timersRef.current.push(timerId);
        t += stepMs;
      });
      const endId = window.setTimeout(() => {
        setDemoActiveHole(null);
        setRunningDemoId(null);
      }, t + 120);
      timersRef.current.push(endId);
    },
    [runningDemoId, stopDemo]
  );

  const previewSongOpening = useCallback(
    (song: Song) => {
      const key = `song-preview-${song.id}`;
      if (runningDemoId === key) {
        stopDemo();
        return;
      }
      stopDemo();
      setRunningDemoId(key);
      setFocusRegister('all');

      const previewNotes = song.notes.slice(0, 12);
      const msPerBeat = (60 / song.bpm) * 1000;
      let t = 40;

      previewNotes.forEach((n) => {
        const dur = Math.max(220, n.beats * msPerBeat);
        const timerId = window.setTimeout(() => {
          if (n.holeNumber !== null) {
            const hole = getHoleByNumber(n.holeNumber);
            setDemoActiveHole(n.holeNumber);
            if (hole) harmonicaSynth.playHole(hole, (dur * 0.85) / 1000);
          } else {
            setDemoActiveHole(null);
          }
        }, t);
        timersRef.current.push(timerId);
        t += dur;
      });

      const endId = window.setTimeout(() => {
        setDemoActiveHole(null);
        setRunningDemoId(null);
      }, t + 120);
      timersRef.current.push(endId);
    },
    [runningDemoId, stopDemo]
  );

  return (
    <div className="space-y-6">
      {/* Warm Beginner Starter Hero Banner */}
      <section className="artisan-card rounded-2xl p-5 sm:p-6 relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-[#F59E0B]/10 blur-2xl pointer-events-none" />
        <div className="absolute -left-10 -bottom-12 w-44 h-44 rounded-full bg-[#14B8A6]/10 blur-2xl pointer-events-none" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#B45309] bg-[#FEF3C7] px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" />
              专为东方鼎 (Easttop) 24 孔 C 调双排复音口琴定制
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#2B211B] tracking-tight leading-snug">
              拿起你的口琴，先认准<span className="text-[#D97706]">金色吹气</span>与
              <span className="text-[#0D9488]">青色吸气</span>，第 1 分钟就能吹响中音 Do！
            </h1>
            <p className="text-xs sm:text-sm text-[#5C4B40] leading-relaxed">
              {HARMONICA_METADATA.doubleRowExplanation}
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onStartLesson}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-[#2B211B] text-[#FAF6F0] hover:bg-[#3F3129] transition-all shadow-sm cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-[#F59E0B]" />
              {completedLessonsCount > 0
                ? `继续课程 (${completedLessonsCount}/${totalLessonsCount})`
                : '从第 1 课开始'}
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenTuner}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-[#CCFBF1] text-[#0F766E] border border-[#14B8A6]/40 hover:bg-[#99F6E4] transition-all cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              麦克风测音
            </button>
          </div>
        </div>
      </section>

      {/* Hero Interactive 24-Hole Double-Row Easttop Harmonica */}
      <HarmonicaView
        activeHole={demoActiveHole}
        focusRegister={focusRegister}
        onFocusRegisterChange={setFocusRegister}
        enableKeyboard
        defaultLabelMode="both"
        defaultShowMouthGuide={false}
      />

      {/* Quick Scale & Sound Demos Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {QUICK_DEMOS.map((demo) => {
          const isRunning = runningDemoId === demo.id;
          return (
            <button
              key={demo.id}
              type="button"
              onClick={() => runQuickScale(demo)}
              className={`artisan-card rounded-2xl p-4 text-left transition-all cursor-pointer flex items-center justify-between gap-3 border ${
                isRunning
                  ? 'border-[#D97706] bg-[#FFFBEB]'
                  : 'border-transparent hover:border-[#D97706]/40'
              }`}
            >
              <div>
                <div className="text-sm font-extrabold text-[#2B211B]">
                  {demo.label}
                </div>
                <div className="text-xs text-[#5C4B40] mt-0.5">{demo.subtitle}</div>
              </div>
              <span
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                  isRunning
                    ? 'bg-[#2B211B] text-[#FAF6F0]'
                    : 'bg-[#FEF3C7] text-[#B45309]'
                }`}
              >
                {isRunning ? (
                  <Square className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </span>
            </button>
          );
        })}
      </section>

      {/* Quick Song Preview Cards */}
      <section className="artisan-card rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#2B211B] flex items-center gap-2">
              <Music2 className="w-5 h-5 text-[#D97706]" />
              热门曲目抢先听 · 边看孔位边跟吹
            </h2>
            <p className="text-xs text-[#5C4B40] mt-0.5">
              点击“听前奏”上方口琴会实时亮起对应孔位，随时进入「曲谱跟练」逐音慢练
            </p>
          </div>
          <button
            type="button"
            onClick={() => onStartSongPractice(SONGS[0].id)}
            className="text-xs font-extrabold text-[#0D9488] hover:text-[#0F766E] inline-flex items-center gap-1 cursor-pointer"
          >
            查看全部 6 首曲谱
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {SONGS.slice(0, 3).map((song) => {
            const previewKey = `song-preview-${song.id}`;
            const isPreviewing = runningDemoId === previewKey;
            return (
              <div
                key={song.id}
                className="p-4 rounded-xl bg-[#FAF6F0]/85 border border-[#2B211B]/8 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-sm text-[#2B211B]">
                      《{song.title}》
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      {[1, 2, 3].map((i) => (
                        <Star
                          key={i}
                          className={`w-3 h-3 ${
                            i <= song.difficulty
                              ? 'text-[#F59E0B] fill-[#F59E0B]'
                              : 'text-[#E8DEC9]'
                          }`}
                        />
                      ))}
                    </span>
                  </div>
                  <p className="text-xs text-[#5C4B40] mt-1 line-clamp-2 leading-relaxed">
                    {song.description}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => previewSongOpening(song)}
                    className={`flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      isPreviewing
                        ? 'bg-[#2B211B] text-[#FAF6F0]'
                        : 'bg-white text-[#B45309] border border-[#F59E0B]/40 hover:bg-[#FEF3C7]'
                    }`}
                  >
                    {isPreviewing ? (
                      <>
                        <Square className="w-3 h-3 fill-current" />
                        停止试听
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3 fill-current" />
                        听前奏
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartSongPractice(song.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-extrabold bg-[#0D9488] text-white hover:bg-[#0F766E] cursor-pointer transition-colors"
                  >
                    去跟练
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
