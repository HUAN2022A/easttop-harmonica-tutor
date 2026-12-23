import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Compass,
  Mic,
  MicOff,
  RefreshCw,
  Sparkles,
  Target,
  Volume2,
} from 'lucide-react';
import {
  HARMONICA_HOLES,
  getAdjacentMistakeHint,
  getHoleByNumber,
} from '../data';
import type { HarmonicaHole } from '../data/types';
import {
  MicrophonePitchMonitor,
  harmonicaSynth,
  type MicErrorType,
  type PitchReading,
} from '../audio';
import { HarmonicaView } from './HarmonicaView';
import { JianpuNote } from './JianpuNote';

export interface TunerViewProps {
  tunerHitsCount: number;
  onIncrementHits: () => void;
}

type CoachRegister = 'mid' | 'all';

function pickRandomHole(register: CoachRegister, excludeHole?: number): HarmonicaHole {
  const pool =
    register === 'mid'
      ? HARMONICA_HOLES.filter((h) => h.holeNumber >= 9 && h.holeNumber <= 16)
      : HARMONICA_HOLES.filter((h) => h.holeNumber >= 3 && h.holeNumber <= 21);
  const candidates = pool.filter((h) => h.holeNumber !== excludeHole);
  return candidates[Math.floor(Math.random() * candidates.length)] ?? HARMONICA_HOLES[8];
}

export const TunerView: React.FC<TunerViewProps> = ({
  tunerHitsCount,
  onIncrementHits,
}) => {
  const monitorRef = useRef<MicrophonePitchMonitor | null>(null);
  const [micRunning, setMicRunning] = useState(false);
  const [micError, setMicError] = useState<{ type: MicErrorType; message: string } | null>(
    null
  );
  const [reading, setReading] = useState<PitchReading | null>(null);

  // Target Note Coach state
  const [coachRegister, setCoachRegister] = useState<CoachRegister>('mid');
  const [targetHole, setTargetHole] = useState<HarmonicaHole>(() => HARMONICA_HOLES[8]); // Start with Hole 9 (中音1)
  const [coachStreak, setCoachStreak] = useState<number>(0);
  const [coachResult, setCoachResult] = useState<{
    status: 'waiting' | 'hit' | 'miss';
    summary: string;
    detail: string;
  }>({
    status: 'waiting',
    summary: '请吹响目标孔位，或点击下方“模拟吹奏测试”体验实时纠错',
    detail: '先听一下参考音，找到对应孔位并平稳持续吹/吸约 0.2 秒即可判定。',
  });

  const targetRef = useRef<HarmonicaHole>(targetHole);
  targetRef.current = targetHole;
  const lastEvaluatedRef = useRef<{ hole: number; time: number }>({ hole: -1, time: 0 });
  const autoNextTimerRef = useRef<number | null>(null);

  const chooseNextTarget = useCallback(
    (reg: CoachRegister = coachRegister) => {
      if (autoNextTimerRef.current) {
        window.clearTimeout(autoNextTimerRef.current);
        autoNextTimerRef.current = null;
      }
      const next = pickRandomHole(reg, targetRef.current.holeNumber);
      setTargetHole(next);
      setCoachResult({
        status: 'waiting',
        summary: `新目标：第 ${next.holeNumber} 孔（${next.jianpuLabel} · ${next.action === 'blow' ? '吹气' : '吸气'}）`,
        detail: next.beginnerTip ?? '稳定吹响该孔约 0.2 秒，系统将立刻为你诊断音准与孔位。',
      });
    },
    [coachRegister]
  );

  const evaluatePlayedHole = useCallback(
    (playedHoleNumber: number) => {
      const target = targetRef.current;
      const hint = getAdjacentMistakeHint(target.holeNumber, playedHoleNumber);

      if (hint.severity === 'match') {
        setCoachStreak((s) => s + 1);
        onIncrementHits();
        setCoachResult({
          status: 'hit',
          summary: `🎯 ${hint.summary}`,
          detail: `${hint.detail}（即将切换下一题，或点击“换一题”继续）`,
        });

        if (autoNextTimerRef.current) window.clearTimeout(autoNextTimerRef.current);
        autoNextTimerRef.current = window.setTimeout(() => {
          chooseNextTarget();
        }, 1600);
      } else {
        setCoachStreak(0);
        setCoachResult({
          status: 'miss',
          summary: hint.summary,
          detail: hint.detail,
        });
      }
    },
    [chooseNextTarget, onIncrementHits]
  );

  const toggleMicrophone = useCallback(async () => {
    if (micRunning) {
      monitorRef.current?.stop();
      setMicRunning(false);
      return;
    }

    setMicError(null);
    if (!monitorRef.current) {
      monitorRef.current = new MicrophonePitchMonitor({
        stableThresholdMs: 130,
        onReading: (r: PitchReading) => {
          setReading(r);
          if (r.isStable && r.matchedHole) {
            const now = performance.now();
            const hNum = r.matchedHole.holeNumber;
            if (
              lastEvaluatedRef.current.hole !== hNum ||
              now - lastEvaluatedRef.current.time > 900
            ) {
              lastEvaluatedRef.current = { hole: hNum, time: now };
              evaluatePlayedHole(hNum);
            }
          }
        },
        onError: (type, message) => {
          setMicError({ type, message });
          setMicRunning(false);
        },
      });
    }

    const res = await monitorRef.current.start();
    if (res.ok) {
      setMicRunning(true);
    } else {
      setMicError({
        type: res.error ?? 'unknown',
        message:
          res.message ??
          '无法开启麦克风权限，你可以使用“模拟吹奏测试”或直接点击下方交互口琴体验诊断功能。',
      });
      setMicRunning(false);
    }
  }, [micRunning, evaluatePlayedHole]);

  useEffect(() => {
    return () => {
      monitorRef.current?.stop();
      if (autoNextTimerRef.current) window.clearTimeout(autoNextTimerRef.current);
    };
  }, []);

  // Simulated microphone test (for environments without a real mic or quiet testing)
  const simulateAttempt = useCallback(
    (kind: 'exact' | 'adjacent') => {
      const target = targetRef.current;
      let simHole: HarmonicaHole = target;
      let cents = Math.round((Math.random() - 0.5) * 8);

      if (kind === 'adjacent') {
        const neighborNum =
          target.holeNumber === 15
            ? 16
            : target.holeNumber === 16
              ? 15
              : target.holeNumber < 24
                ? target.holeNumber + 1
                : target.holeNumber - 1;
        simHole = getHoleByNumber(neighborNum) ?? target;
        cents = Math.round((Math.random() - 0.5) * 18);
      }

      harmonicaSynth.playHole(simHole, 0.55);
      const syntheticReading: PitchReading = {
        frequency: Number((simHole.frequency * Math.pow(2, cents / 1200)).toFixed(2)),
        clarity: 0.96,
        rms: 0.14,
        centsOff: cents,
        matchedHole: simHole,
        isStable: true,
        stableDurationMs: 220,
        timestamp: performance.now(),
      };
      setReading(syntheticReading);
      evaluatePlayedHole(simHole.holeNumber);
    },
    [evaluatePlayedHole]
  );

  // Clicking on the interactive harmonica below also feeds the tuner display cleanly
  const handleVirtualPlay = useCallback(
    (hole: HarmonicaHole) => {
      setReading({
        frequency: hole.frequency,
        clarity: 0.98,
        rms: 0.16,
        centsOff: 0,
        matchedHole: hole,
        isStable: true,
        stableDurationMs: 180,
        timestamp: performance.now(),
      });
      evaluatePlayedHole(hole.holeNumber);
    },
    [evaluatePlayedHole]
  );

  const matchedHole = reading?.matchedHole ?? null;
  const cents = reading?.centsOff ?? 0;
  const clampedCents = Math.max(-50, Math.min(50, cents));
  const needlePercent = ((clampedCents + 50) / 100) * 100;

  const tuningStatus = useMemo(() => {
    if (!matchedHole || !reading?.frequency) {
      return { label: '等待吹奏声音...', tone: 'text-[#8A7668]', badge: 'bg-[#F3ECE1] text-[#5C4B40]' };
    }
    if (Math.abs(cents) <= 15) {
      return { label: '音准精准 ✓', tone: 'text-emerald-700', badge: 'bg-emerald-100 text-emerald-800' };
    }
    if (cents < -15) {
      return { label: `略偏低 (${cents.toFixed(0)} 音分)`, tone: 'text-[#B45309]', badge: 'bg-[#FEF3C7] text-[#B45309]' };
    }
    return { label: `略偏高 (+${cents.toFixed(0)} 音分)`, tone: 'text-[#0F766E]', badge: 'bg-[#CCFBF1] text-[#0F766E]' };
  }, [matchedHole, reading?.frequency, cents]);

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="artisan-card rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E] bg-[#CCFBF1] px-2.5 py-0.5 rounded-full">
            <Activity className="w-3.5 h-3.5" />
            实时麦克风测音 · 专为复音颤音调优
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#2B211B] mt-1.5">
            实时测音仪 &amp; 单音吹奏私教
          </h2>
          <p className="text-xs sm:text-sm text-[#5C4B40] mt-0.5">
            对着手机或电脑麦克风吹响东方鼎，实时显示你吹的是第几孔、吹还是吸，并智能诊断常见错位。
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleMicrophone}
            className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-extrabold transition-all cursor-pointer shadow-sm ${
              micRunning
                ? 'bg-rose-600 text-white hover:bg-rose-700'
                : 'bg-[#2B211B] text-[#FAF6F0] hover:bg-[#3F3129]'
            }`}
          >
            {micRunning ? (
              <>
                <MicOff className="w-4 h-4" />
                停止麦克风测音
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" />
                开启实时麦克风
              </>
            )}
          </button>
        </div>
      </div>

      {/* Friendly Mic Error / Troubleshooting Banner */}
      {micError && (
        <div className="rounded-2xl p-4 bg-amber-50 border border-amber-300 text-amber-950 flex flex-col sm:flex-row sm:items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm space-y-1">
            <div className="font-extrabold">麦克风暂不可用：{micError.message}</div>
            <p className="text-amber-900/85">
              排查建议：1）检查浏览器地址栏左侧是否已允许麦克风权限；2）确认在 HTTPS 或 localhost 环境下访问；3）无麦克风时，点击下方
              <strong>「模拟吹奏测试」</strong>或直接点击口琴孔位即可完整体验智能诊断！
            </p>
          </div>
        </div>
      )}

      {/* Main 2-Column Workspace: Live Tuner Gauge + Random Target Note Coach */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Live Pitch Tuner Gauge */}
        <div className="lg:col-span-6 artisan-card rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#2B211B]">
              <Compass className="w-4 h-4 text-[#D97706]" />
              实时音高与孔位表盘
            </span>
            <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${tuningStatus.badge}`}>
              {tuningStatus.label}
            </span>
          </div>

          {/* Center Large Readout */}
          <div className="py-4 px-4 rounded-2xl bg-[#FAF6F0] border border-[#2B211B]/8 text-center space-y-3">
            {matchedHole ? (
              <>
                <div className="flex items-center justify-center gap-4">
                  <div
                    className={`w-20 h-20 rounded-2xl flex items-center justify-center shadow-sm border-2 ${
                      matchedHole.action === 'blow'
                        ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#92400E]'
                        : 'bg-[#CCFBF1] border-[#14B8A6] text-[#0F766E]'
                    }`}
                  >
                    <JianpuNote
                      digit={matchedHole.jianpuDigit}
                      octaveOffset={matchedHole.octaveOffset}
                      size="xl"
                    />
                  </div>
                  <div className="text-left">
                    <div className="text-2xl font-extrabold text-[#2B211B]">
                      第 {matchedHole.holeNumber} 孔
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-md text-xs font-extrabold ${
                          matchedHole.action === 'blow'
                            ? 'bg-[#F59E0B] text-[#2B211B]'
                            : 'bg-[#14B8A6] text-white'
                        }`}
                      >
                        {matchedHole.action === 'blow' ? '↑ 吹气' : '↓ 吸气'}
                      </span>
                      <span className="text-xs font-bold text-[#5C4B40]">
                        {matchedHole.jianpuLabel} · {matchedHole.noteName}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-[#8A7668] mt-1">
                      实测 {reading?.frequency?.toFixed(1) ?? '--'} Hz（标准 {matchedHole.frequency.toFixed(1)} Hz）
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="py-4">
                <div className="text-3xl font-extrabold text-[#C5B7A8]">--</div>
                <p className="text-xs text-[#8A7668] mt-1.5">
                  {micRunning
                    ? '麦克风监听中，请拿起东方鼎稳定吹响任意一孔...'
                    : '点击右上角“开启实时麦克风”，或使用右侧模拟吹奏测试'}
                </p>
              </div>
            )}

            {/* Cents Deviation Meter (-50 to +50 cents) */}
            <div className="pt-2">
              <div className="flex justify-between text-[10px] font-bold text-[#8A7668] mb-1 px-1">
                <span>偏低 (-50¢)</span>
                <span className="text-emerald-700">准 (0¢)</span>
                <span>偏高 (+50¢)</span>
              </div>
              <div className="relative h-4 rounded-full bg-gradient-to-r from-[#F59E0B]/30 via-emerald-200 to-[#14B8A6]/30 border border-[#2B211B]/10 overflow-hidden">
                {/* Center sweet spot zone */}
                <div className="absolute left-[38%] right-[38%] inset-y-0 bg-emerald-400/35" />
                <div className="absolute left-1/2 top-0 bottom-0 w-[2px] bg-emerald-700 -translate-x-1/2" />
                {/* Moving needle */}
                <div
                  className={`absolute top-0.5 bottom-0.5 w-3 rounded-full shadow-sm transition-all duration-100 -translate-x-1/2 ${
                    matchedHole ? 'bg-[#2B211B]' : 'bg-[#8A7668]/40'
                  }`}
                  style={{ left: `${matchedHole ? needlePercent : 50}%` }}
                />
              </div>
            </div>
          </div>

          {/* Signal Strength Meter */}
          <div className="flex items-center justify-between gap-3 text-xs text-[#5C4B40]">
            <span className="font-semibold shrink-0">气息音量</span>
            <div className="flex-1 h-2 rounded-full bg-[#EFE7DA] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#14B8A6] to-[#F59E0B] transition-all duration-100"
                style={{
                  width: `${Math.min(100, Math.round((reading?.rms ?? 0) * 420))}%`,
                }}
              />
            </div>
            <span className="font-mono text-[11px] text-[#8A7668] w-16 text-right">
              {micRunning ? '收音中' : '待机'}
            </span>
          </div>
        </div>

        {/* Right: Target Note Random Coach */}
        <div className="lg:col-span-6 artisan-card rounded-2xl p-5 flex flex-col justify-between gap-4 border-2 border-[#0D9488]/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#2B211B]">
              <Target className="w-4 h-4 text-[#0D9488]" />
              随机单音听辨 / 吹奏训练
            </span>
            <div className="flex items-center gap-1.5">
              <div className="inline-flex rounded-lg bg-[#F3ECE1] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setCoachRegister('mid');
                    chooseNextTarget('mid');
                  }}
                  className={`px-2 py-1 rounded-md font-bold cursor-pointer ${
                    coachRegister === 'mid'
                      ? 'bg-white text-[#2B211B] shadow-xs'
                      : 'text-[#5C4B40]'
                  }`}
                >
                  中音区 (9-16)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCoachRegister('all');
                    chooseNextTarget('all');
                  }}
                  className={`px-2 py-1 rounded-md font-bold cursor-pointer ${
                    coachRegister === 'all'
                      ? 'bg-white text-[#2B211B] shadow-xs'
                      : 'text-[#5C4B40]'
                  }`}
                >
                  常用全音域
                </button>
              </div>
            </div>
          </div>

          {/* Target Note Spotlight */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-[#FFFBF2] to-[#F0FDFA] border border-[#2B211B]/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div
                className={`w-16 h-16 rounded-2xl flex items-center justify-center border-2 shadow-xs ${
                  targetHole.action === 'blow'
                    ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#92400E]'
                    : 'bg-[#CCFBF1] border-[#14B8A6] text-[#0F766E]'
                }`}
              >
                <JianpuNote
                  digit={targetHole.jianpuDigit}
                  octaveOffset={targetHole.octaveOffset}
                  size="lg"
                />
              </div>
              <div>
                <div className="text-xs font-bold text-[#8A7668]">当前目标音孔</div>
                <div className="text-lg sm:text-xl font-extrabold text-[#2B211B]">
                  第 {targetHole.holeNumber} 孔 · {targetHole.jianpuLabel}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-extrabold ${
                      targetHole.action === 'blow'
                        ? 'bg-[#F59E0B] text-[#2B211B]'
                        : 'bg-[#14B8A6] text-white'
                    }`}
                  >
                    {targetHole.action === 'blow' ? '↑ 吹气 Blow' : '↓ 吸气 Draw'}
                  </span>
                  <span className="text-xs font-mono text-[#5C4B40]">
                    {targetHole.noteName} ({targetHole.frequency.toFixed(0)}Hz)
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => harmonicaSynth.playHole(targetHole, 0.7)}
                className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-extrabold bg-[#FEF3C7] text-[#B45309] border border-[#F59E0B]/40 hover:bg-[#FDE68A] cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                听参考音
              </button>
              <button
                type="button"
                onClick={() => chooseNextTarget()}
                className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-[#5C4B40] border border-[#2B211B]/12 hover:bg-[#F3ECE1] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                换一题
              </button>
            </div>
          </div>

          {/* Diagnostic Result Box */}
          <div
            className={`p-3.5 rounded-xl border text-xs sm:text-sm ${
              coachResult.status === 'hit'
                ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                : coachResult.status === 'miss'
                  ? 'bg-amber-50 border-[#F59E0B] text-[#78350F]'
                  : 'bg-[#FAF6F0] border-[#2B211B]/10 text-[#5C4B40]'
            }`}
          >
            <div className="font-extrabold flex items-center gap-1.5">
              {coachResult.status === 'hit' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
              {coachResult.summary}
            </div>
            <p className="mt-1 leading-relaxed opacity-90">{coachResult.detail}</p>
          </div>

          {/* Mic-less Simulation Buttons + Stats */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#2B211B]/8">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => simulateAttempt('exact')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-extrabold bg-[#0D9488] text-white hover:bg-[#0F766E] cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                模拟吹奏测试 (命中)
              </button>
              <button
                type="button"
                onClick={() => simulateAttempt('adjacent')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#F3ECE1] text-[#5C4B40] hover:bg-[#E8DEC9] cursor-pointer"
              >
                模拟吹偏 1 孔诊断
              </button>
            </div>
            <div className="text-xs font-bold text-[#5C4B40]">
              连击 <span className="text-[#D97706]">{coachStreak}</span> · 累计命中{' '}
              <span className="text-[#0D9488]">{tunerHitsCount}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Harmonica Mirroring Target & Live Detected Hole */}
      <HarmonicaView
        targetHole={targetHole.holeNumber}
        detectedHole={matchedHole?.holeNumber ?? null}
        onPlayHole={handleVirtualPlay}
        compact
        defaultLabelMode="both"
      />
    </div>
  );
};
