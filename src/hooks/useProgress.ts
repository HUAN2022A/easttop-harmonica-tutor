import { useCallback, useEffect, useState } from 'react';

export interface SongPracticeRecord {
  bestScore: number; // 0-100
  bestAccuracy: number; // 0-100
  completedCount: number;
  lastPracticedAt: string;
}

export interface LearningProgress {
  completedLessonIds: string[];
  completedDrillIds: string[];
  songRecords: Record<string, SongPracticeRecord>;
  totalPracticeSeconds: number;
  dailyChecklistDate: string;
  dailyChecklistDoneIds: string[];
  tunerHitsCount: number;
  lastActiveTab?: string;
}

const STORAGE_KEY = 'easttop_harmonica_progress_v1';

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDefaultProgress(): LearningProgress {
  return {
    completedLessonIds: [],
    completedDrillIds: [],
    songRecords: {},
    totalPracticeSeconds: 0,
    dailyChecklistDate: getTodayKey(),
    dailyChecklistDoneIds: [],
    tunerHitsCount: 0,
  };
}

function loadProgress(): LearningProgress {
  const today = getTodayKey();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<LearningProgress>;
    const isSameDay = parsed.dailyChecklistDate === today;
    return {
      completedLessonIds: Array.isArray(parsed.completedLessonIds)
        ? parsed.completedLessonIds
        : [],
      completedDrillIds: Array.isArray(parsed.completedDrillIds)
        ? parsed.completedDrillIds
        : [],
      songRecords:
        parsed.songRecords && typeof parsed.songRecords === 'object'
          ? parsed.songRecords
          : {},
      totalPracticeSeconds:
        typeof parsed.totalPracticeSeconds === 'number' && parsed.totalPracticeSeconds >= 0
          ? parsed.totalPracticeSeconds
          : 0,
      dailyChecklistDate: today,
      dailyChecklistDoneIds:
        isSameDay && Array.isArray(parsed.dailyChecklistDoneIds)
          ? parsed.dailyChecklistDoneIds
          : [],
      tunerHitsCount:
        typeof parsed.tunerHitsCount === 'number' && parsed.tunerHitsCount >= 0
          ? parsed.tunerHitsCount
          : 0,
      lastActiveTab: parsed.lastActiveTab,
    };
  } catch {
    return getDefaultProgress();
  }
}

export function useProgress() {
  const [progress, setProgress] = useState<LearningProgress>(() => {
    if (typeof window === 'undefined') return getDefaultProgress();
    return loadProgress();
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota or private-mode errors gracefully
    }
  }, [progress]);

  // Increment active practice time smoothly every 30s while app is open and visible
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setProgress((prev) => ({
          ...prev,
          totalPracticeSeconds: prev.totalPracticeSeconds + 30,
        }));
      }
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const markLessonCompleted = useCallback((lessonId: string) => {
    setProgress((prev) => {
      if (prev.completedLessonIds.includes(lessonId)) return prev;
      return {
        ...prev,
        completedLessonIds: [...prev.completedLessonIds, lessonId],
      };
    });
  }, []);

  const toggleLessonCompleted = useCallback((lessonId: string) => {
    setProgress((prev) => {
      const exists = prev.completedLessonIds.includes(lessonId);
      return {
        ...prev,
        completedLessonIds: exists
          ? prev.completedLessonIds.filter((id) => id !== lessonId)
          : [...prev.completedLessonIds, lessonId],
      };
    });
  }, []);

  const markDrillCompleted = useCallback((drillId: string) => {
    setProgress((prev) => {
      if (prev.completedDrillIds.includes(drillId)) return prev;
      return {
        ...prev,
        completedDrillIds: [...prev.completedDrillIds, drillId],
      };
    });
  }, []);

  const recordSongPractice = useCallback(
    (songId: string, score: number, accuracy: number) => {
      const clampedScore = Math.max(0, Math.min(100, Math.round(score)));
      const clampedAcc = Math.max(0, Math.min(100, Math.round(accuracy)));
      setProgress((prev) => {
        const existing = prev.songRecords[songId];
        return {
          ...prev,
          songRecords: {
            ...prev.songRecords,
            [songId]: {
              bestScore: existing ? Math.max(existing.bestScore, clampedScore) : clampedScore,
              bestAccuracy: existing
                ? Math.max(existing.bestAccuracy, clampedAcc)
                : clampedAcc,
              completedCount: (existing?.completedCount ?? 0) + 1,
              lastPracticedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    []
  );

  const toggleDailyChecklistItem = useCallback((itemId: string) => {
    const today = getTodayKey();
    setProgress((prev) => {
      const currentList =
        prev.dailyChecklistDate === today ? prev.dailyChecklistDoneIds : [];
      const exists = currentList.includes(itemId);
      return {
        ...prev,
        dailyChecklistDate: today,
        dailyChecklistDoneIds: exists
          ? currentList.filter((id) => id !== itemId)
          : [...currentList, itemId],
      };
    });
  }, []);

  const addPracticeSeconds = useCallback((seconds: number) => {
    if (seconds <= 0) return;
    setProgress((prev) => ({
      ...prev,
      totalPracticeSeconds: prev.totalPracticeSeconds + Math.round(seconds),
    }));
  }, []);

  const incrementTunerHits = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      tunerHitsCount: prev.tunerHitsCount + 1,
    }));
  }, []);

  const resetProgress = useCallback(() => {
    setProgress(getDefaultProgress());
  }, []);

  const totalPracticeMinutes = Math.max(
    1,
    Math.round(progress.totalPracticeSeconds / 60)
  );

  return {
    progress,
    totalPracticeMinutes,
    markLessonCompleted,
    toggleLessonCompleted,
    markDrillCompleted,
    recordSongPractice,
    toggleDailyChecklistItem,
    addPracticeSeconds,
    incrementTunerHits,
    resetProgress,
  };
}
