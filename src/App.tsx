import React, { useEffect, useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  BookMarked,
  Clock,
  Music,
  Music2,
  Sparkles,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { LESSONS, SONGS } from './data';
import { harmonicaSynth } from './audio';
import { useProgress } from './hooks/useProgress';
import { FreePlayView } from './components/FreePlayView';
import { LessonView } from './components/LessonView';
import { PracticeView } from './components/PracticeView';
import { TunerView } from './components/TunerView';
import { ReferenceView } from './components/ReferenceView';

type TabId = 'free' | 'lessons' | 'practice' | 'tuner' | 'reference';

interface NavItem {
  id: TabId;
  label: string;
  shortLabel: string;
  description: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'free',
    label: '自由试奏',
    shortLabel: '试奏',
    description: '24孔实景交互口琴',
    icon: Music,
  },
  {
    id: 'lessons',
    label: '新手课程',
    shortLabel: '课程',
    description: '6课零基础通关',
    icon: BookOpen,
  },
  {
    id: 'practice',
    label: '曲谱跟练',
    shortLabel: '曲谱',
    description: '6首经典逐音跟吹',
    icon: Music2,
  },
  {
    id: 'tuner',
    label: '实时纠错',
    shortLabel: '测音',
    description: '麦克风音准私教',
    icon: Activity,
  },
  {
    id: 'reference',
    label: '音位与保养',
    shortLabel: '图鉴',
    description: '全表 · 计划 · 养护',
    icon: BookMarked,
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('free');
  const [practiceSongId, setPracticeSongId] = useState<string | null>(null);

  // Global audio toolbar controls wired directly to harmonicaSynth
  const [volume, setVolume] = useState<number>(() => harmonicaSynth.getVolume());
  const [muted, setMuted] = useState<boolean>(false);
  const [tremoloEnabled, setTremoloEnabled] = useState<boolean>(() =>
    harmonicaSynth.isTremoloEnabled()
  );

  const {
    progress,
    totalPracticeMinutes,
    markLessonCompleted,
    markDrillCompleted,
    recordSongPractice,
    toggleDailyChecklistItem,
    incrementTunerHits,
  } = useProgress();

  useEffect(() => {
    harmonicaSynth.setVolume(muted ? 0 : volume);
  }, [volume, muted]);

  useEffect(() => {
    harmonicaSynth.setTremoloEnabled(tremoloEnabled);
  }, [tremoloEnabled]);

  // Stop any sustained note cleanly when changing workspace tabs
  const handleTabChange = (next: TabId) => {
    harmonicaSynth.stopAll();
    setActiveTab(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSongPractice = (songId: string) => {
    setPracticeSongId(songId);
    handleTabChange('practice');
  };

  const practicedSongsCount = Object.keys(progress.songRecords).length;

  return (
    <div className="studio-canvas min-h-dvh flex flex-col text-[#2B211B]">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-[#FAF6F0]/92 border-b border-[#2B211B]/10">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => handleTabChange('free')}
            className="flex items-center gap-2.5 text-left cursor-pointer shrink-0 group"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2B211B] to-[#4A382C] flex items-center justify-center shadow-sm border border-[#C59B5F]/40 group-hover:scale-105 transition-transform">
              <div className="w-6 h-4 rounded-[3px] bg-gradient-to-r from-[#E2E8F0] via-[#F8FAFC] to-[#CBD5E1] flex items-center justify-around px-0.5 border border-[#64748B]/40">
                <span className="w-1 h-2 rounded-[1px] bg-[#D97706]" />
                <span className="w-1 h-2 rounded-[1px] bg-[#0D9488]" />
                <span className="w-1 h-2 rounded-[1px] bg-[#D97706]" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-serif text-base sm:text-lg font-bold tracking-wide text-[#2B211B]">
                  琴韵 · 东方鼎
                </span>
                <span className="hidden sm:inline-block text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#B45309] border border-[#F59E0B]/30">
                  24孔 C调
                </span>
              </div>
              <p className="text-[11px] text-[#8A7668] leading-none mt-0.5 hidden sm:block">
                双排复音口琴零基础交互学习室
              </p>
            </div>
          </button>

          {/* Desktop Navigation Tabs */}
          <nav
            aria-label="主导航"
            className="hidden lg:flex items-center gap-1 bg-[#F3ECE1]/90 p-1 rounded-xl border border-[#2B211B]/8"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabChange(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#2B211B] text-[#FAF6F0] shadow-xs'
                      : 'text-[#5C4B40] hover:text-[#2B211B] hover:bg-white/60'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${
                      active ? 'text-[#F59E0B]' : 'text-[#8A7668]'
                    }`}
                  />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right Global Controls: Tremolo Toggle + Volume + Compact Progress Badge */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Authentic Tremolo vs Pure Single-Reed Toggle */}
            <button
              type="button"
              onClick={() => setTremoloEnabled((v) => !v)}
              title={
                tremoloEnabled
                  ? '当前为真实双簧片复音颤音，点击可切换纯净单音参考'
                  : '当前为纯净单簧片参考音，点击恢复复音颤音'
              }
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                tremoloEnabled
                  ? 'bg-[#FEF3C7]/80 border-[#F59E0B]/50 text-[#92400E]'
                  : 'bg-white border-[#2B211B]/12 text-[#5C4B40]'
              }`}
            >
              <Waves className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {tremoloEnabled ? '复音颤音' : '纯音模式'}
              </span>
            </button>

            {/* Quick Volume Control */}
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-[#2B211B]/10">
              <button
                type="button"
                aria-label={muted ? '取消静音' : '静音'}
                onClick={() => setMuted((m) => !m)}
                className="text-[#5C4B40] hover:text-[#2B211B] cursor-pointer"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="w-4 h-4 text-rose-500" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#D97706]" />
                )}
              </button>
              <input
                type="range"
                aria-label="主音量"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  if (v > 0 && muted) setMuted(false);
                }}
                className="w-14 sm:w-20 accent-[#D97706] cursor-pointer"
              />
            </div>

            {/* Compact Progress Badge */}
            <button
              type="button"
              onClick={() => handleTabChange('reference')}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F0FDFA] border border-[#14B8A6]/35 text-xs font-bold text-[#0F766E] hover:bg-[#CCFBF1] transition-colors cursor-pointer"
              title="查看每日学习进度与练习清单"
            >
              <Award className="w-3.5 h-3.5" />
              <span>
                {progress.completedLessonIds.length}/{LESSONS.length}课
              </span>
              <span className="text-[#0F766E]/40">·</span>
              <Clock className="w-3 h-3" />
              <span>{totalPracticeMinutes}分</span>
            </button>
          </div>
        </div>

        {/* Tablet Secondary Tab Bar (md..lg) */}
        <div className="hidden md:flex lg:hidden items-center justify-center gap-1.5 px-4 py-2 border-t border-[#2B211B]/8 bg-[#FAF6F0]/95">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={`md-${item.id}`}
                type="button"
                onClick={() => handleTabChange(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#2B211B] text-[#FAF6F0]'
                    : 'text-[#5C4B40] hover:bg-[#F3ECE1]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-6 pt-5 pb-24 md:pb-12">
        {activeTab === 'free' && (
          <FreePlayView
            completedLessonsCount={progress.completedLessonIds.length}
            totalLessonsCount={LESSONS.length}
            onStartLesson={() => handleTabChange('lessons')}
            onStartSongPractice={handleOpenSongPractice}
            onOpenTuner={() => handleTabChange('tuner')}
          />
        )}

        {activeTab === 'lessons' && (
          <LessonView
            completedLessonIds={progress.completedLessonIds}
            completedDrillIds={progress.completedDrillIds}
            onCompleteLesson={markLessonCompleted}
            onCompleteDrill={markDrillCompleted}
            onNavigateToPractice={() => handleTabChange('practice')}
          />
        )}

        {activeTab === 'practice' && (
          <PracticeView
            songRecords={progress.songRecords}
            onRecordSongPractice={recordSongPractice}
            initialSongId={practiceSongId}
          />
        )}

        {activeTab === 'tuner' && (
          <TunerView
            tunerHitsCount={progress.tunerHitsCount}
            onIncrementHits={incrementTunerHits}
          />
        )}

        {activeTab === 'reference' && (
          <ReferenceView
            dailyChecklistDoneIds={progress.dailyChecklistDoneIds}
            onToggleChecklistItem={toggleDailyChecklistItem}
            onJumpToTab={(tab) => handleTabChange(tab)}
          />
        )}
      </main>

      {/* Subtle Artisan Desktop Footer */}
      <footer className="hidden md:block border-t border-[#2B211B]/8 bg-[#FAF6F0]/80 py-4 px-6">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-[#8A7668]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
            <span>
              琴韵 · 东方鼎 (Easttop) 24 孔 C 调双排复音口琴交互学习室 · 金色=吹气 · 青色=吸气
            </span>
          </div>
          <div className="flex items-center gap-3 font-medium">
            <span>已完成课程 {progress.completedLessonIds.length}/{LESSONS.length}</span>
            <span>已练曲目 {practicedSongsCount}/{SONGS.length}</span>
            <span>累计练习 {totalPracticeMinutes} 分钟</span>
          </div>
        </div>
      </footer>

      {/* Mobile Mini-Program-Style Fixed Bottom Tab Bar (< md) */}
      <nav
        aria-label="移动端底部导航"
        className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-[#FFFDF9]/96 backdrop-blur-md border-t border-[#2B211B]/12 pb-safe shadow-[0_-4px_20px_rgba(43,33,27,0.08)]"
      >
        <div className="grid grid-cols-5 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={`mob-${item.id}`}
                type="button"
                onClick={() => handleTabChange(item.id)}
                className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors relative ${
                  active ? 'text-[#2B211B]' : 'text-[#8A7668]'
                }`}
              >
                {active && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[3px] rounded-b-full bg-gradient-to-r from-[#D97706] to-[#0D9488]" />
                )}
                <Icon
                  className={`w-5 h-5 ${
                    active ? 'text-[#D97706] stroke-[2.4]' : 'stroke-[1.8]'
                  }`}
                />
                <span
                  className={`text-[10px] leading-none ${
                    active ? 'font-extrabold text-[#2B211B]' : 'font-semibold'
                  }`}
                >
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
