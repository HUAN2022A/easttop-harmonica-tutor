import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Headphones,
  Mic,
  MicOff,
  Music2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
  Star,
  Timer,
  Trophy,
  Volume2,
} from 'lucide-react';
import {
  SONGS,
  getAdjacentMistakeHint,
  getHoleByNumber,
} from '../data';
import type { HarmonicaHole, NoteEvent, Song } from '../data/types';
import {
  MicrophonePitchMonitor,
  SongPlayer,
  type PitchReading,
  type PlaybackMode,
  type SongPlayerState,
} from '../audio';
import type { SongPracticeRecord } from '../hooks/useProgress';
import { HarmonicaView } from './HarmonicaView';
import { JianpuNote } from './JianpuNote';

export interface PracticeViewProps {
  songRecords: Record<string, SongPracticeRecord>;
  onRecordSongPractice: (songId: string, score: number, accuracy: number) => void;
  initialSongId?: string | null;
}

const SPEED_OPTIONS = [0.5, 0.75, 1.0, 1.2] as const;

export const PracticeView: React.FC<PracticeViewProps> = ({
  songRecords,
  onRecordSongPractice,
  initialSongId,
}) => {
  const [selectedSongId, setSelectedSongId] = useState<string>(
    initialSongId && SONGS.some((s) => s.id === initialSongId)
      ? initialSongId
      : SONGS[0].id
  );

  // Sync if caller launches practice with a specific song
  useEffect(() => {
    if (initialSongId && SONGS.some((s) => s.id === initialSongId)) {
      setSelectedSongId(initialSongId);
    }
  }, [initialSongId]);

  const selectedSong: Song = useMemo(
    () => SONGS.find((s) => s.id === selectedSongId) ?? SONGS[0],
    [selectedSongId]
  );

  const playerRef = useRef<SongPlayer | null>(null);
  const monitorRef = useRef<MicrophonePitchMonitor | null>(null);
  const measuresContainerRef = useRef<HTMLDivElement | null>(null);
  const noteCardRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const onRecordRef = useRef(onRecordSongPractice);
  onRecordRef.current = onRecordSongPractice;

  const [playerState, setPlayerState] = useState<SongPlayerState>(() => {
    const p = new SongPlayer({
      onComplete: (stats, song) => {
        if (stats.totalPlayableNotes > 0) {
          const score = Math.round(stats.accuracy);
          onRecordRef.current(song.id, score, stats.accuracy);
        }
      },
    });
    playerRef.current = p;
    p.loadSong(selectedSong);
    return p.getState();
  });

  // Live microphone state for Wait-for-Note mode
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [detectedHole, setDetectedHole] = useState<number | null>(null);

  // A-B measure loop controls
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [loopStart, setLoopStart] = useState(1);
  const [loopEnd, setLoopEnd] = useState(4);

  // Subscribe to SongPlayer updates
  useEffect(() => {
    const p = playerRef.current;
    if (!p) return;
    const unsub = p.subscribe((next) => {
      setPlayerState(next);
    });
    return () => {
      unsub();
      p.stop();
      monitorRef.current?.stop();
    };
  }, []);

  // Measure grouping for clean visual sheet music
  const measures = useMemo(() => {
    const map = new Map<number, { measure: number; items: { note: NoteEvent; index: number }[] }>();
    selectedSong.notes.forEach((n, index) => {
      const existing = map.get(n.measure);
      if (existing) {
        existing.items.push({ note: n, index });
      } else {
        map.set(n.measure, { measure: n.measure, items: [{ note: n, index }] });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.measure - b.measure);
  }, [selectedSong]);

  const maxMeasure = measures.length > 0 ? measures[measures.length - 1].measure : 1;

  // Load new song when selection changes
  useEffect(() => {
    const p = playerRef.current;
    if (!p) return;
    p.loadSong(selectedSong);
    setLoopEnabled(false);
    setLoopStart(1);
    setLoopEnd(Math.min(4, maxMeasure));
  }, [selectedSong, maxMeasure]);

  // Sync loop range to SongPlayer
  useEffect(() => {
    const p = playerRef.current;
    if (!p) return;
    if (loopEnabled) {
      const s = Math.min(loopStart, loopEnd);
      const e = Math.max(loopStart, loopEnd);
      p.setLoopRange({ startMeasure: s, endMeasure: e });
    } else {
      p.setLoopRange(null);
    }
  }, [loopEnabled, loopStart, loopEnd]);

  // Auto-scroll active note card strictly inside the sheet-music container (never jump the outer page)
  useEffect(() => {
    if (playerState.activeNoteIndex < 0) return;
    const el = noteCardRefs.current.get(playerState.activeNoteIndex);
    const container = measuresContainerRef.current;
    if (!el || !container) return;

    const elRect = el.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const padding = 20;

    if (
      elRect.top < containerRect.top + padding ||
      elRect.bottom > containerRect.bottom - padding
    ) {
      const targetTop =
        container.scrollTop +
        (elRect.top - containerRect.top) -
        container.clientHeight / 2 +
        elRect.height / 2;
      container.scrollTo({
        top: Math.max(0, targetTop),
        behavior: 'smooth',
      });
    }
  }, [playerState.activeNoteIndex]);

  const handleModeChange = useCallback((mode: PlaybackMode) => {
    const p = playerRef.current;
    if (!p) return;
    p.setMode(mode);
  }, []);

  const handlePlayPause = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    if (playerState.status === 'playing') {
      p.pause();
    } else if (playerState.status === 'completed') {
      p.restart();
    } else {
      p.start();
    }
  }, [playerState.status]);

  const handleRestart = useCallback(() => {
    playerRef.current?.restart();
  }, []);

  const handleSpeedChange = useCallback((spd: number) => {
    playerRef.current?.setSpeed(spd);
  }, []);

  const handleToggleMetronome = useCallback(() => {
    playerRef.current?.setMetronomeEnabled(!playerState.metronomeEnabled);
  }, [playerState.metronomeEnabled]);

  const handleHarmonicaPlay = useCallback((hole: HarmonicaHole) => {
    const p = playerRef.current;
    if (!p) return;
    const st = p.getState();
    // In wait mode, clicking the harmonica acts as instant simulated practice!
    if (st.mode === 'wait') {
      if (st.status === 'idle' || st.status === 'paused') {
        p.start();
      }
      p.submitSimulatedHole(hole.holeNumber);
    }
  }, []);

  const toggleMic = useCallback(async () => {
    if (micActive) {
      monitorRef.current?.stop();
      setMicActive(false);
      setDetectedHole(null);
      return;
    }

    setMicError(null);
    const p = playerRef.current;
    if (p && p.getState().mode !== 'wait') {
      p.setMode('wait');
    }
    if (p && p.getState().status !== 'playing') {
      p.start();
    }

    if (!monitorRef.current) {
      monitorRef.current = new MicrophonePitchMonitor({
        stableThresholdMs: 120,
        onReading: (reading: PitchReading) => {
          setDetectedHole(reading.matchedHole?.holeNumber ?? null);
          playerRef.current?.submitPitchReading(reading);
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
      setMicError(
        res.message ?? '无法启动麦克风。你可以直接点击上方口琴模拟吹奏完成跟练！'
      );
      setMicActive(false);
    }
  }, [micActive]);

  // Compute mistake hint in wait mode
  const mistakeHint = useMemo(() => {
    if (
      playerState.mode === 'wait' &&
      playerState.lastWrongHole &&
      playerState.activeHole
    ) {
      return getAdjacentMistakeHint(
        playerState.activeHole.holeNumber,
        playerState.lastWrongHole
      );
    }
    return null;
  }, [playerState.mode, playerState.lastWrongHole, playerState.activeHole]);

  const activeHoleForInstrument =
    playerState.mode === 'demo' && playerState.status === 'playing'
      ? playerState.activeHole?.holeNumber ?? null
      : null;

  const targetHoleForInstrument =
    playerState.mode === 'wait' && playerState.activeHole
      ? playerState.activeHole.holeNumber
      : playerState.status === 'paused' || playerState.status === 'idle'
        ? playerState.activeHole?.holeNumber ??
          selectedSong.notes.find((n) => n.holeNumber !== null)?.holeNumber ??
          null
        : null;

  const progressPercent = Math.round(playerState.progress * 100);

  return (
    <div className="space-y-5">
      {/* 6-Song Selector Shelf */}
      <div className="artisan-card rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#2B211B] flex items-center gap-2">
              <Music2 className="w-5 h-5 text-[#D97706]" />
              精选 6 首 C 调入门到进阶曲谱跟练
            </h2>
            <p className="text-xs sm:text-sm text-[#5C4B40] mt-0.5">
              支持「示范聆听」与「逐音跟吹」双模式 —— 既可用真实口琴对着麦克风吹，也能直接点击口琴模拟跟练！
            </p>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#F3ECE1] text-[#5C4B40]">
            东方鼎 24 孔 C 调逐音校对
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {SONGS.map((song) => {
            const isSelected = song.id === selectedSong.id;
            const rec = songRecords[song.id];
            return (
              <button
                key={song.id}
                type="button"
                onClick={() => setSelectedSongId(song.id)}
                className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                  isSelected
                    ? 'bg-[#2B211B] text-[#FAF6F0] border-[#2B211B] shadow-md'
                    : 'bg-white/90 text-[#2B211B] border-[#2B211B]/10 hover:border-[#D97706]/50 hover:bg-[#FFFBF4]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-sm sm:text-base leading-tight">
                      《{song.title}》
                    </div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        isSelected ? 'text-[#D6C8BA]' : 'text-[#8A7668]'
                      }`}
                    >
                      {song.registerRange} · {song.bpm} BPM
                    </div>
                  </div>

                  {/* Difficulty stars */}
                  <div className="flex items-center gap-0.5 shrink-0">
                    {[1, 2, 3].map((lvl) => (
                      <Star
                        key={lvl}
                        className={`w-3.5 h-3.5 ${
                          lvl <= song.difficulty
                            ? 'text-[#F59E0B] fill-[#F59E0B]'
                            : isSelected
                              ? 'text-white/20'
                              : 'text-[#E8DEC9]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className={`truncate ${
                      isSelected ? 'text-[#FDE68A]' : 'text-[#B45309] font-semibold'
                    }`}
                  >
                    {song.learningFocus}
                  </span>
                  {rec && (
                    <span
                      className={`shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full font-bold ${
                        isSelected
                          ? 'bg-[#14B8A6]/25 text-[#5EEAD4]'
                          : 'bg-[#CCFBF1] text-[#0F766E]'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {rec.bestAccuracy}%
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Harmonica Docked Directly Above Controls & Sheet Music */}
      <HarmonicaView
        activeHole={activeHoleForInstrument}
        targetHole={targetHoleForInstrument}
        detectedHole={detectedHole}
        onPlayHole={handleHarmonicaPlay}
        compact
        defaultLabelMode="both"
      />

      {/* Playback Control Deck + Real-time Coach Bar */}
      <div className="artisan-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Mode Toggle + Transport */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Mode Switcher */}
            <div className="inline-flex rounded-xl bg-[#F3ECE1] p-1">
              <button
                type="button"
                onClick={() => handleModeChange('demo')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                  playerState.mode === 'demo'
                    ? 'bg-[#D97706] text-white shadow-xs'
                    : 'text-[#5C4B40] hover:text-[#2B211B]'
                }`}
              >
                <Headphones className="w-4 h-4" />
                示范聆听
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('wait')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                  playerState.mode === 'wait'
                    ? 'bg-[#0D9488] text-white shadow-xs'
                    : 'text-[#5C4B40] hover:text-[#2B211B]'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                逐音跟吹
              </button>
            </div>

            {/* Play / Pause */}
            <button
              type="button"
              onClick={handlePlayPause}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold bg-[#2B211B] text-[#FAF6F0] hover:bg-[#3F3129] transition-colors cursor-pointer shadow-xs"
            >
              {playerState.status === 'playing' ? (
                <>
                  <Pause className="w-4 h-4 fill-current" />
                  暂停
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  {playerState.status === 'completed'
                    ? '再练一遍'
                    : playerState.mode === 'demo'
                      ? '播放示范'
                      : '开始跟吹'}
                </>
              )}
            </button>

            {/* Restart */}
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-[#F3ECE1] text-[#5C4B40] hover:bg-[#E8DEC9] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              重头开始
            </button>

            {/* Wait-mode mic & preview buttons */}
            {playerState.mode === 'wait' && (
              <>
                <button
                  type="button"
                  onClick={toggleMic}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    micActive
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-[#CCFBF1] text-[#0F766E] border border-[#14B8A6]/40 hover:bg-[#99F6E4]'
                  }`}
                >
                  {micActive ? (
                    <>
                      <MicOff className="w-3.5 h-3.5" />
                      关闭麦克风
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5" />
                      开启麦克风收音
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => playerRef.current?.playCurrentTargetPreview()}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-[#FEF3C7] text-[#B45309] border border-[#F59E0B]/40 hover:bg-[#FDE68A] cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  听当前音
                </button>
              </>
            )}
          </div>

          {/* Speed, Metronome & A-B Loop */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Speed pills */}
            <div className="inline-flex items-center gap-1 bg-[#F3ECE1] rounded-xl p-1 text-xs">
              <span className="px-1.5 font-bold text-[#8A7668]">速度</span>
              {SPEED_OPTIONS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => handleSpeedChange(spd)}
                  className={`px-2 py-1 rounded-lg font-bold cursor-pointer transition-colors ${
                    Math.abs(playerState.speed - spd) < 0.01
                      ? 'bg-white text-[#2B211B] shadow-xs'
                      : 'text-[#5C4B40] hover:text-[#2B211B]'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>

            {/* Metronome toggle */}
            <button
              type="button"
              onClick={handleToggleMetronome}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                playerState.metronomeEnabled
                  ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#B45309]'
                  : 'bg-white border-[#2B211B]/12 text-[#5C4B40] hover:bg-[#F3ECE1]'
              }`}
            >
              <Timer className="w-3.5 h-3.5" />
              节拍器 {playerState.metronomeEnabled ? '开' : '关'}
            </button>

            {/* A-B Measure Loop */}
            <div className="inline-flex items-center gap-1.5 bg-white border border-[#2B211B]/12 rounded-xl px-2.5 py-1 text-xs">
              <button
                type="button"
                onClick={() => setLoopEnabled((v) => !v)}
                className={`inline-flex items-center gap-1 font-bold cursor-pointer ${
                  loopEnabled ? 'text-[#0D9488]' : 'text-[#5C4B40]'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                A-B循环
              </button>
              <select
                aria-label="循环起始小节"
                value={loopStart}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setLoopStart(v);
                  if (v > loopEnd) setLoopEnd(v);
                  setLoopEnabled(true);
                }}
                className="bg-[#F3ECE1] rounded px-1.5 py-0.5 font-mono text-xs font-bold text-[#2B211B]"
              >
                {measures.map((m) => (
                  <option key={`ls-${m.measure}`} value={m.measure}>
                    M{m.measure}
                  </option>
                ))}
              </select>
              <span className="text-[#8A7668]">–</span>
              <select
                aria-label="循环结束小节"
                value={loopEnd}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setLoopEnd(v);
                  if (v < loopStart) setLoopStart(v);
                  setLoopEnabled(true);
                }}
                className="bg-[#F3ECE1] rounded px-1.5 py-0.5 font-mono text-xs font-bold text-[#2B211B]"
              >
                {measures.map((m) => (
                  <option key={`le-${m.measure}`} value={m.measure}>
                    M{m.measure}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Progress & Live Stats Row */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-bold text-[#2B211B]">
                当前曲目：《{selectedSong.title}》({selectedSong.keySignature} ·{' '}
                {selectedSong.timeSignature[0]}/{selectedSong.timeSignature[1]}拍)
              </span>
              {playerState.activeHole && (
                <span
                  className={`px-2 py-0.5 rounded-full font-extrabold ${
                    playerState.activeHole.action === 'blow'
                      ? 'bg-[#FEF3C7] text-[#B45309]'
                      : 'bg-[#CCFBF1] text-[#0F766E]'
                  }`}
                >
                  目标：第 {playerState.activeHole.holeNumber} 孔 ·{' '}
                  {playerState.activeHole.jianpuLabel} ·{' '}
                  {playerState.activeHole.action === 'blow' ? '↑吹气' : '↓吸气'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 font-semibold text-[#5C4B40]">
              <span>进度 {progressPercent}%</span>
              {playerState.mode === 'wait' && (
                <>
                  <span>
                    已完成 {playerState.stats.completedNotes}/{playerState.stats.totalPlayableNotes}
                  </span>
                  <span className="text-[#0D9488] font-extrabold">
                    一次命中率 {playerState.stats.accuracy}%
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="h-2 rounded-full bg-[#EFE7DA] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                playerState.mode === 'demo'
                  ? 'bg-gradient-to-r from-[#D97706] to-[#F59E0B]'
                  : 'bg-gradient-to-r from-[#0D9488] to-[#14B8A6]'
              }`}
              style={{ width: `${Math.max(2, progressPercent)}%` }}
            />
          </div>
        </div>

        {/* Mic Error / Friendly Mistake Coaching / Wait Mode Prompt */}
        {micError && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900">
            {micError}
          </div>
        )}

        {mistakeHint && (
          <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#F59E0B] text-xs sm:text-sm text-[#78350F]">
            <div className="font-extrabold">💡 贴心纠错：{mistakeHint.summary}</div>
            <p className="mt-0.5 leading-relaxed">{mistakeHint.detail}</p>
          </div>
        )}

        {playerState.mode === 'wait' &&
          !mistakeHint &&
          playerState.status !== 'completed' && (
            <div className="p-3 rounded-xl bg-[#F0FDFA] border border-[#14B8A6]/35 text-xs sm:text-sm text-[#115E59] flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>逐音跟吹已就绪：</strong>
                对着麦克风吹出高亮孔位，或者直接<strong>点击上方口琴对应的琴孔</strong>即可模拟推进！
              </span>
              {playerState.activeNote?.tip && (
                <span className="font-bold text-[#B45309] bg-[#FEF3C7] px-2.5 py-0.5 rounded-full text-xs">
                  要点：{playerState.activeNote.tip}
                </span>
              )}
            </div>
          )}

        {/* Completion Celebration Card */}
        {playerState.status === 'completed' && (
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#FEF3C7] via-[#FFFBEB] to-[#CCFBF1] border-2 border-[#D97706]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#D97706] text-white flex items-center justify-center shrink-0 shadow-sm">
                <Trophy className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-base sm:text-lg font-extrabold text-[#2B211B]">
                  恭喜完成《{selectedSong.title}》{playerState.mode === 'wait' ? '跟吹练习' : '全曲示范'}！
                </h4>
                <p className="text-xs sm:text-sm text-[#5C4B40] mt-0.5">
                  {playerState.mode === 'wait'
                    ? `共完成 ${playerState.stats.completedNotes} 个音符，一次命中率 ${playerState.stats.accuracy}%（失误 ${playerState.stats.missCount} 次）。成绩已自动保存！`
                    : '旋律已经熟悉啦！切换到「逐音跟吹」亲自吹奏一遍试试吧！'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {playerState.mode === 'demo' && (
                <button
                  type="button"
                  onClick={() => {
                    handleModeChange('wait');
                    playerRef.current?.start();
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-extrabold bg-[#0D9488] text-white hover:bg-[#0F766E] cursor-pointer"
                >
                  马上逐音跟吹
                </button>
              )}
              <button
                type="button"
                onClick={handleRestart}
                className="px-4 py-2 rounded-xl text-xs font-extrabold bg-[#2B211B] text-[#FAF6F0] hover:bg-[#3F3129] cursor-pointer"
              >
                再来一遍
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Visual Sheet Music (Measures Grid) */}
      <div className="artisan-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#2B211B]/8">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-[#2B211B]">
              《{selectedSong.title}》可视化简谱 · 孔位对照
            </h3>
            <p className="text-xs text-[#5C4B40] mt-0.5">
              点击任意音符卡片即可跳到该位置试听或练习；金色卡片=吹气，青色卡片=吸气
            </p>
          </div>
          <span className="text-xs font-semibold text-[#8A7668]">
            共 {measures.length} 小节 · {selectedSong.notes.length} 个音符
          </span>
        </div>

        {/* Measures Flow Grid */}
        <div
          ref={measuresContainerRef}
          className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto harmonica-scroll pr-1"
        >
          {measures.map((m) => {
            const inLoop =
              loopEnabled &&
              m.measure >= Math.min(loopStart, loopEnd) &&
              m.measure <= Math.max(loopStart, loopEnd);
            return (
              <div
                key={`measure-${m.measure}`}
                className={`p-3 rounded-xl border transition-colors ${
                  inLoop
                    ? 'bg-[#F0FDFA]/80 border-[#14B8A6] ring-1 ring-[#14B8A6]/30'
                    : 'bg-[#FAF6F0]/75 border-[#2B211B]/10'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-mono font-extrabold text-[#8A7668]">
                    第 {m.measure} 小节
                  </span>
                  {inLoop && (
                    <span className="text-[10px] font-bold text-[#0F766E] bg-[#CCFBF1] px-1.5 py-0.5 rounded">
                      循环区
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {m.items.map(({ note, index }) => {
                    const isCurrent = index === playerState.activeNoteIndex;
                    const isPassed =
                      playerState.activeNoteIndex >= 0 &&
                      index < playerState.activeNoteIndex;
                    const isRest = note.action === 'rest' || note.holeNumber === null;
                    const isBlow = note.action === 'blow';
                    const holeObj =
                      note.holeNumber !== null ? getHoleByNumber(note.holeNumber) : null;

                    return (
                      <button
                        key={note.id}
                        ref={(el) => {
                          if (el) noteCardRefs.current.set(index, el);
                          else noteCardRefs.current.delete(index);
                        }}
                        type="button"
                        onClick={() => playerRef.current?.jumpToNote(index)}
                        className={`min-w-[54px] px-2 py-2 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-between ${
                          isCurrent
                            ? isRest
                              ? 'bg-[#2B211B] text-white border-[#2B211B] scale-105 shadow-md'
                              : isBlow
                                ? 'bg-[#F59E0B] text-[#2B211B] border-[#B45309] scale-105 shadow-md ring-2 ring-[#F59E0B]/40'
                                : 'bg-[#14B8A6] text-white border-[#0F766E] scale-105 shadow-md ring-2 ring-[#14B8A6]/40'
                            : isRest
                              ? 'bg-[#F3ECE1] text-[#8A7668] border-[#2B211B]/10'
                              : isPassed
                                ? isBlow
                                  ? 'bg-[#FEF3C7]/45 text-[#92400E]/75 border-[#F59E0B]/25'
                                  : 'bg-[#CCFBF1]/45 text-[#0F766E]/75 border-[#14B8A6]/25'
                                : isBlow
                                  ? 'bg-white text-[#92400E] border-[#F59E0B]/35 hover:bg-[#FEF3C7]/60'
                                  : 'bg-white text-[#0F766E] border-[#14B8A6]/35 hover:bg-[#CCFBF1]/60'
                        }`}
                      >
                        {/* Jianpu note with accurate octave dots & rhythm */}
                        <JianpuNote
                          digit={note.jianpuDigit ?? holeObj?.jianpuDigit ?? note.jianpu}
                          octaveOffset={note.octaveOffset ?? holeObj?.octaveOffset ?? 0}
                          beats={note.beats}
                          size="sm"
                        />

                        {/* Hole + Blow/Draw badge */}
                        <span
                          className={`mt-1 text-[10px] font-extrabold leading-none ${
                            isCurrent
                              ? isBlow
                                ? 'text-[#78350F]'
                                : 'text-[#CCFBF1]'
                              : isRest
                                ? 'text-[#8A7668]'
                                : isBlow
                                  ? 'text-[#D97706]'
                                  : 'text-[#0D9488]'
                          }`}
                        >
                          {isRest ? '休止' : `${note.holeNumber}${isBlow ? '↑吹' : '↓吸'}`}
                        </span>

                        {/* Lyric syllable */}
                        {note.lyric && (
                          <span
                            className={`mt-1 text-[11px] font-semibold leading-none ${
                              isCurrent ? 'opacity-100' : 'text-[#5C4B40]'
                            }`}
                          >
                            {note.lyric}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Song Practice Tips */}
        {selectedSong.recommendedTips.length > 0 && (
          <div className="pt-3 border-t border-[#2B211B]/8">
            <h4 className="text-xs font-extrabold text-[#5C4B40] mb-2">
              《{selectedSong.title}》吹奏锦囊：
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {selectedSong.recommendedTips.map((tip, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-xl bg-[#FAF6F0] border border-[#2B211B]/8 text-xs text-[#5C4B40] leading-relaxed"
                >
                  <span className="font-extrabold text-[#D97706] mr-1">{idx + 1}.</span>
                  {tip}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
