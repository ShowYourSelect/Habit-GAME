/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dumbbell,
  LayoutDashboard,
  Settings,
  TrendingUp,
  Utensils,
} from 'lucide-react';
import {
  AppState,
  DayMode,
  GitHubSyncConfig,
  MealType,
  ParsedHabitData,
  PushupVariation,
  SackExercise,
  TelegramConfig,
  UserProfile,
  WorkoutCategory,
} from './types';
import {
  buildMealEntry,
  buildQuickWorkout,
  createInitialState,
  getDaySummary,
  getLevelProgress,
  getStreakInfo,
  getTodayStr,
  getTotalXp,
  loadState,
  saveState,
  shiftDateStr,
} from './engine/rpg';
import {
  findOporaGistId,
  mergeAppStates,
  pushOporaToGist,
  syncOporaWithGist,
} from './engine/githubSync';
import {
  sendTelegramBackupDocument,
  sendTelegramInfographicCard,
  sendTelegramMilestone,
  sendTelegramMonthReport,
  sendTelegramWeeklyReport,
} from './engine/telegram';
import { playFeedbackSound } from './utils/sound';
import { TodayView } from './components/TodayView';
import { TrainingView } from './components/TrainingView';
import { NutritionView } from './components/NutritionView';
import { ProgressView } from './components/ProgressView';
import { SettingsModal } from './components/SettingsModal';

type TabKey = 'today' | 'training' | 'nutrition' | 'progress';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'xp' | 'level' | 'shield' } | null>(null);
  const [hasMacMergedTitlebar, setHasMacMergedTitlebar] = useState(false);

  const todayStr = getTodayStr();

  useEffect(() => {
    const detectMergedTitlebar = () => {
      if (typeof window === 'undefined') return;
      const ua = navigator.userAgent || '';
      const isMacDesktop =
        (/Macintosh/i.test(ua) || /Mac/i.test(navigator.platform || '')) &&
        (navigator.maxTouchPoints ?? 0) <= 1;
      const isSafariEngine =
        /AppleWebKit/i.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox|FxiOS/i.test(ua);
      const chromeHeight = window.outerHeight - window.innerHeight;
      const merged =
        isMacDesktop &&
        isSafariEngine &&
        window.outerHeight > 0 &&
        chromeHeight >= 0 &&
        chromeHeight < 24;
      setHasMacMergedTitlebar(merged);
    };
    detectMergedTitlebar();
    window.addEventListener('resize', detectMergedTitlebar);
    return () => window.removeEventListener('resize', detectMergedTitlebar);
  }, []);

  useEffect(() => {
    saveState(state);
  }, [state]);

  // Sync strict Black/White theme on <html> and meta theme-color
  useEffect(() => {
    const root = document.documentElement;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (state.profile.theme === 'dark') {
      root.classList.add('dark');
      metaTheme?.setAttribute('content', '#000000');
    } else {
      root.classList.remove('dark');
      metaTheme?.setAttribute('content', '#FAFAFA');
    }
  }, [state.profile.theme]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(id);
  }, [toast]);

  const totalXp = useMemo(() => getTotalXp(state), [state]);
  const levelProgress = useMemo(() => getLevelProgress(totalXp), [totalXp]);
  const todaySummary = useMemo(() => getDaySummary(state, todayStr), [state, todayStr]);

  const maxSackWeight = useMemo(
    () =>
      state.workouts
        .filter((w) => w.category === 'sack')
        .reduce((mx, w) => Math.max(mx, w.weightKg ?? 0), 0),
    [state.workouts]
  );

  // Refs for reliable Auto-Gist Sync & Telegram Milestone Alerts
  const stateRef = useRef(state);
  stateRef.current = state;
  const dirtySyncRef = useRef(false);
  const isSyncingRef = useRef(false);
  const lastSyncAttemptAtRef = useRef(0);
  const autoPushTimerRef = useRef<number | null>(null);
  const lastUpdatedAtSeenRef = useRef<number | undefined>(state.updatedAt);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const prevRankLevelRef = useRef<number>(levelProgress.rank.level);
  const prevMaxSackRef = useRef<number>(maxSackWeight);

  const runOporaSync = async (
    opts: { showPulledToast?: boolean; createIfMissing?: boolean } = {}
  ): Promise<{ pulledNewData: boolean; gistId: string } | null> => {
    const current = stateRef.current;
    const token = current.githubSync.token.trim();
    if (!token || isSyncingRef.current) return null;

    isSyncingRef.current = true;
    try {
      let currentWithGist = current;
      if (!currentWithGist.githubSync.oporaGistId.trim() && !opts.createIfMissing) {
        const discovered = await findOporaGistId(token);
        const hasLocalRecords =
          current.meals.length + current.workouts.length + current.weights.length > 0;
        if (!discovered && !hasLocalRecords) {
          return null;
        }
        if (discovered) {
          currentWithGist = {
            ...current,
            githubSync: { ...current.githubSync, oporaGistId: discovered },
          };
        }
      }

      const res = await syncOporaWithGist(currentWithGist);
      dirtySyncRef.current = false;
      setLastSyncError(null);
      setState((prev) => {
        const reconciled = mergeAppStates(prev, res.merged);
        lastUpdatedAtSeenRef.current = reconciled.updatedAt;
        return {
          ...reconciled,
          githubSync: {
            ...reconciled.githubSync,
            oporaGistId: res.gistId,
            lastOporaSyncAt: res.syncedAt,
          },
        };
      });
      if (res.pulledNewData && opts.showPulledToast) {
        setToast({ text: 'Прогресс синхронизирован с Gist', tone: 'shield' });
      }
      return { pulledNewData: res.pulledNewData, gistId: res.gistId };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ошибка синхронизации Gist';
      setLastSyncError(msg);
      throw err;
    } finally {
      isSyncingRef.current = false;
    }
  };

  // Startup auto-sync + resume/focus pull + pagehide keepalive flush
  useEffect(() => {
    const token = stateRef.current.githubSync.token.trim();
    const autoEnabled = stateRef.current.githubSync.autoSyncOporaGist !== false;
    if (token && autoEnabled) {
      lastSyncAttemptAtRef.current = Date.now();
      void runOporaSync({ showPulledToast: true, createIfMissing: false }).catch(() => {});
    }

    const handleResumePull = () => {
      if (document.visibilityState === 'hidden') return;
      const cur = stateRef.current;
      if (!cur.githubSync.token.trim() || cur.githubSync.autoSyncOporaGist === false) return;
      if (Date.now() - lastSyncAttemptAtRef.current < 8000) return;
      lastSyncAttemptAtRef.current = Date.now();
      void runOporaSync({ showPulledToast: true, createIfMissing: false }).catch(() => {});
    };

    const handleBackgroundFlush = () => {
      if (document.visibilityState && document.visibilityState !== 'hidden') return;
      const cur = stateRef.current;
      if (
        !dirtySyncRef.current ||
        !cur.githubSync.token.trim() ||
        cur.githubSync.autoSyncOporaGist === false
      ) {
        return;
      }
      if (autoPushTimerRef.current) {
        window.clearTimeout(autoPushTimerRef.current);
        autoPushTimerRef.current = null;
      }
      dirtySyncRef.current = false;
      void pushOporaToGist(cur, { keepalive: true }).catch(() => {});
    };

    window.addEventListener('focus', handleResumePull);
    document.addEventListener('visibilitychange', handleResumePull);
    document.addEventListener('visibilitychange', handleBackgroundFlush);
    window.addEventListener('pagehide', handleBackgroundFlush);

    return () => {
      window.removeEventListener('focus', handleResumePull);
      document.removeEventListener('visibilitychange', handleResumePull);
      document.removeEventListener('visibilitychange', handleBackgroundFlush);
      window.removeEventListener('pagehide', handleBackgroundFlush);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fast 800ms debounced auto-sync whenever local records change (via updatedAt)
  useEffect(() => {
    if (state.updatedAt === lastUpdatedAtSeenRef.current) {
      return;
    }
    lastUpdatedAtSeenRef.current = state.updatedAt;

    const token = state.githubSync.token.trim();
    if (!token || state.githubSync.autoSyncOporaGist === false) return;

    dirtySyncRef.current = true;
    if (autoPushTimerRef.current) window.clearTimeout(autoPushTimerRef.current);
    autoPushTimerRef.current = window.setTimeout(() => {
      lastSyncAttemptAtRef.current = Date.now();
      void runOporaSync({ showPulledToast: false, createIfMissing: true }).catch(() => {});
    }, 800);

    return () => {
      if (autoPushTimerRef.current) window.clearTimeout(autoPushTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.updatedAt, state.githubSync.token, state.githubSync.autoSyncOporaGist]);

  // Optional Telegram Milestone alerts on New Rank or Max Sack PR
  useEffect(() => {
    if (levelProgress.rank.level > prevRankLevelRef.current) {
      prevRankLevelRef.current = levelProgress.rank.level;
      void sendTelegramMilestone(
        state.telegram,
        `Новый ранг: ${levelProgress.rank.title}!`,
        `Достигнут ${levelProgress.level} уровень (${levelProgress.totalXp} XP). ${levelProgress.rank.subtitle}`
      ).catch(() => {});
    } else {
      prevRankLevelRef.current = levelProgress.rank.level;
    }
  }, [levelProgress.rank.level, levelProgress.rank.title, levelProgress.rank.subtitle, levelProgress.level, levelProgress.totalXp, state.telegram]);

  useEffect(() => {
    if (maxSackWeight > prevMaxSackRef.current && prevMaxSackRef.current > 0) {
      prevMaxSackRef.current = maxSackWeight;
      void sendTelegramMilestone(
        state.telegram,
        `Новый рекорд мешка: ${maxSackWeight} кг!`,
        `Рабочий потолок вырос. Не забудь закрыть восстановление и плотное питание.`
      ).catch(() => {});
    } else {
      prevMaxSackRef.current = maxSackWeight;
    }
  }, [maxSackWeight, state.telegram]);

  const showToast = (text: string, tone: 'xp' | 'level' | 'shield' = 'xp') => {
    setToast({ text, tone });
  };

  const applyWithLevelCheck = (updater: (prev: AppState) => AppState, earnedMsg: string) => {
    setState((prev) => {
      const prevLvl = getLevelProgress(getTotalXp(prev)).level;
      let next = { ...updater(prev), updatedAt: Date.now() };

      const activeDays = getStreakInfo(next, todayStr).totalActiveDays;
      const earnedMilestones = Math.floor(activeDays / 5);
      if (earnedMilestones > next.shieldMilestonesClaimed) {
        const gained = earnedMilestones - next.shieldMilestonesClaimed;
        next = {
          ...next,
          shieldsAvailable: Math.min(3, next.shieldsAvailable + gained),
          shieldMilestonesClaimed: earnedMilestones,
        };
      }

      const nextProgress = getLevelProgress(getTotalXp(next));
      if (nextProgress.level > prevLvl) {
        playFeedbackSound('levelup', next.profile.soundEnabled);
        showToast(`Уровень ${nextProgress.level} · ${nextProgress.rank.title}`, 'level');
      } else {
        playFeedbackSound('xp', next.profile.soundEnabled);
        showToast(earnedMsg, 'xp');
      }
      return next;
    });
  };

  const handleSetDayMode = (mode: DayMode) => {
    playFeedbackSound('tap', state.profile.soundEnabled);
    setState((prev) => {
      const existing = prev.days[todayStr] || {
        date: todayStr,
        mode: 'standard',
        shieldUsed: false,
      };
      return {
        ...prev,
        updatedAt: Date.now(),
        days: {
          ...prev.days,
          [todayStr]: { ...existing, mode },
        },
      };
    });
    const label =
      mode === 'rest'
        ? 'Включён день восстановления'
        : mode === 'minimum'
        ? 'Включён Минимальный порог'
        : 'Включён обычный режим';
    showToast(label, 'shield');
  };

  const handleRerollDayChallenge = () => {
    playFeedbackSound('tap', state.profile.soundEnabled);
    setState((prev) => {
      const existing = prev.days[todayStr] || {
        date: todayStr,
        mode: todaySummary.mode,
        shieldUsed: false,
        rerollCount: 0,
      };
      return {
        ...prev,
        updatedAt: Date.now(),
        days: {
          ...prev.days,
          [todayStr]: {
            ...existing,
            rerollCount: (existing.rerollCount || 0) + 1,
          },
        },
      };
    });
    showToast('Сценарий дня обновлён', 'shield');
  };

  const handleToggleTheme = () => {
    playFeedbackSound('tap', state.profile.soundEnabled);
    setState((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      profile: {
        ...prev.profile,
        theme: prev.profile.theme === 'dark' ? 'light' : 'dark',
      },
    }));
  };

  const handleAddMeal = (type: MealType) => {
    const entry = buildMealEntry(type, todayStr);
    applyWithLevelCheck(
      (prev) => ({ ...prev, meals: [...prev.meals, entry] }),
      `${entry.label} · +${entry.xp} XP`
    );
  };

  const handleAddWorkout = (
    category: WorkoutCategory,
    opts: {
      weightKg?: number;
      reps: number;
      sets?: number;
      durationSec?: number;
      variation?: PushupVariation;
      exercise?: SackExercise;
      customLabel?: string;
    }
  ) => {
    const entry = buildQuickWorkout(category, { ...opts, date: todayStr });
    applyWithLevelCheck(
      (prev) => ({ ...prev, workouts: [...prev.workouts, entry] }),
      `${entry.label} · +${entry.xp} XP`
    );
  };

  const handleClaimQuest = (questKey: string, rewardXp: number) => {
    applyWithLevelCheck(
      (prev) => {
        if (prev.claimedQuests[questKey] !== undefined) return prev;
        return {
          ...prev,
          claimedQuests: {
            ...prev.claimedQuests,
            [questKey]: rewardXp,
          },
        };
      },
      `Задача выполнена · +${rewardXp} XP`
    );
  };

  const handleDeleteMeal = (id: string) => {
    playFeedbackSound('tap', state.profile.soundEnabled);
    setState((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      deletedIds: [...(prev.deletedIds || []), id].slice(-300),
      meals: prev.meals.filter((m) => m.id !== id),
    }));
  };

  const handleDeleteWorkout = (id: string) => {
    playFeedbackSound('tap', state.profile.soundEnabled);
    setState((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      deletedIds: [...(prev.deletedIds || []), id].slice(-300),
      workouts: prev.workouts.filter((w) => w.id !== id),
    }));
  };

  const handleAddFormCheck = (tag: string, note?: string) => {
    const entry = {
      id: `fc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      date: todayStr,
      timestamp: Date.now(),
      tag,
      note,
    };
    applyWithLevelCheck(
      (prev) => ({
        ...prev,
        formChecks: [...prev.formChecks, entry],
        bonusXp: (prev.bonusXp || 0) + 15,
      }),
      `Прогресс формы записан · +15 XP`
    );
  };

  const handleDeleteFormCheck = (id: string) => {
    playFeedbackSound('tap', state.profile.soundEnabled);
    setState((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      deletedIds: [...(prev.deletedIds || []), id].slice(-300),
      formChecks: prev.formChecks.filter((f) => f.id !== id),
    }));
  };

  const handleLogWeight = (weightKg: number, note?: string) => {
    const entry = {
      id: `wt-${Date.now()}`,
      date: todayStr,
      weightKg,
      note,
    };
    applyWithLevelCheck(
      (prev) => ({
        ...prev,
        profile: { ...prev.profile, currentWeightKg: weightKg },
        weights: [...prev.weights, entry],
        bonusXp: (prev.bonusXp || 0) + 15,
      }),
      `Вес ${weightKg.toFixed(1)} кг записан · +15 XP`
    );
  };

  const handleDeleteWeight = (id: string) => {
    playFeedbackSound('tap', state.profile.soundEnabled);
    setState((prev) => {
      const nextWeights = prev.weights.filter((w) => w.id !== id);
      const latest = nextWeights[nextWeights.length - 1];
      return {
        ...prev,
        updatedAt: Date.now(),
        deletedIds: [...(prev.deletedIds || []), id].slice(-300),
        weights: nextWeights,
        profile: {
          ...prev.profile,
          currentWeightKg: latest ? latest.weightKg : prev.profile.currentWeightKg,
        },
      };
    });
  };

  const handleUseShieldYesterday = () => {
    if (state.shieldsAvailable <= 0) return;
    const yesterdayStr = shiftDateStr(todayStr, -1);
    playFeedbackSound('shield', state.profile.soundEnabled);
    setState((prev) => {
      if (prev.shieldsAvailable <= 0) return prev;
      const existing = prev.days[yesterdayStr] || {
        date: yesterdayStr,
        mode: 'standard',
        shieldUsed: false,
      };
      return {
        ...prev,
        updatedAt: Date.now(),
        shieldsAvailable: prev.shieldsAvailable - 1,
        days: {
          ...prev.days,
          [yesterdayStr]: { ...existing, shieldUsed: true },
        },
      };
    });
    showToast('Вчерашний день прикрыт щитом отдыха', 'shield');
  };

  const handleUpdateProfile = (patch: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      profile: { ...prev.profile, ...patch },
    }));
  };

  const handleUpdateSyncConfig = (patch: Partial<GitHubSyncConfig>) => {
    setState((prev) => ({
      ...prev,
      githubSync: { ...prev.githubSync, ...patch },
    }));
  };

  const handleSaveHabitData = (data: ParsedHabitData) => {
    playFeedbackSound('shield', state.profile.soundEnabled);
    setState((prev) => {
      const prevById = new Map((prev.habitData?.habits || []).map((h) => [h.id, h]));
      const mergedHabits = data.habits.map((h) => {
        const old = prevById.get(h.id);
        const hasRealName = h.name && h.name !== h.id;
        return {
          ...h,
          name: hasRealName ? h.name : old?.name || h.name,
          emoji: h.emoji || old?.emoji,
        };
      });
      return {
        ...prev,
        updatedAt: Date.now(),
        habitData: { ...data, habits: mergedHabits },
        githubSync: { ...prev.githubSync, lastHabitSyncAt: Date.now() },
      };
    });
    showToast(`Habit Tracker синхронизирован (${data.habits.length} привычек)`, 'shield');
  };

  const handleClaimHabitBonus = (dateStr: string, count: number) => {
    const xp = Math.min(35, count * 5);
    const key = `habit_sync:${dateStr}`;
    handleClaimQuest(key, xp);
  };

  const handleRenameHabit = (habitId: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    playFeedbackSound('tap', state.profile.soundEnabled);
    setState((prev) => {
      if (!prev.habitData) return prev;
      return {
        ...prev,
        updatedAt: Date.now(),
        habitData: {
          ...prev.habitData,
          habits: prev.habitData.habits.map((h) =>
            h.id === habitId ? { ...h, name: trimmed } : h
          ),
        },
      };
    });
    showToast('Название привычки сохранено', 'shield');
  };

  const handleUpdateTelegramConfig = (patch: Partial<TelegramConfig>) => {
    setState((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      telegram: {
        botToken: '',
        chatId: '',
        autoPushMilestones: false,
        lastSentAt: null,
        ...(prev.telegram || {}),
        ...patch,
      },
    }));
  };

  const handleSendTelegram = async (
    kind: 'weekly' | 'card' | 'month' | 'backup',
    rethrow = false
  ) => {
    if (!state.telegram?.botToken?.trim() || !state.telegram?.chatId?.trim()) {
      setSettingsOpen(true);
      showToast('Сначала укажи Bot Token и Chat ID в настройках', 'shield');
      if (rethrow) throw new Error('Укажи Bot Token и Chat ID');
      return;
    }
    try {
      if (kind === 'weekly') {
        await sendTelegramWeeklyReport(state.telegram, state, todayStr);
      } else if (kind === 'card') {
        await sendTelegramInfographicCard(state.telegram, state, todayStr);
      } else if (kind === 'month') {
        await sendTelegramMonthReport(state.telegram, state, todayStr);
      } else {
        await sendTelegramBackupDocument(state.telegram, state);
      }
      playFeedbackSound('shield', state.profile.soundEnabled);
      setState((prev) => ({
        ...prev,
        telegram: {
          botToken: '',
          chatId: '',
          autoPushMilestones: false,
          ...(prev.telegram || {}),
          lastSentAt: Date.now(),
        },
      }));
      showToast('Отправлено в Telegram', 'shield');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ошибка Telegram';
      showToast(msg, 'shield');
      if (rethrow) throw new Error(msg);
    }
  };

  const navItems: Array<{
    key: TabKey;
    label: string;
    mobileLabel: string;
    icon: typeof LayoutDashboard;
  }> = [
    { key: 'today', label: 'Сегодня', mobileLabel: 'Сегодня', icon: LayoutDashboard },
    { key: 'training', label: 'Тренировка', mobileLabel: 'Сила', icon: Dumbbell },
    { key: 'nutrition', label: 'Питание', mobileLabel: 'Еда', icon: Utensils },
    { key: 'progress', label: 'Прогресс', mobileLabel: 'Путь', icon: TrendingUp },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-black text-zinc-900 dark:text-zinc-100 pb-20 md:pb-10">
      {/* Desktop Header: strictly 3-zone Top Bar Contract */}
      <header className="hidden md:block sticky top-0 z-30 bg-[#FAFAFA]/90 dark:bg-black/90 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-900 pt-safe">
        {hasMacMergedTitlebar && (
          <div
            aria-hidden="true"
            className="app-drag h-[38px] px-24 flex items-center justify-center border-b border-zinc-200/70 dark:border-zinc-900/90 select-none"
          >
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-500 truncate">
              Опора — трекер массы и силы
            </span>
          </div>
        )}
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#today"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('today');
            }}
            className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-white whitespace-nowrap shrink-0"
          >
            ОПОРА
          </a>

          <nav className="flex items-center gap-7" aria-label="Основная навигация">
            {navItems.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'border-zinc-900 dark:border-white text-zinc-900 dark:text-white'
                      : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            Профиль и бэкап
          </button>
        </div>
      </header>

      {/* Mobile Compact Header (48px + safe top) */}
      <header className="md:hidden sticky top-0 z-30 bg-[#FAFAFA]/90 dark:bg-black/90 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-900 pt-safe">
        {hasMacMergedTitlebar && (
          <div
            aria-hidden="true"
            className="app-drag h-[38px] px-24 flex items-center justify-center border-b border-zinc-200/70 dark:border-zinc-900/90 select-none"
          >
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-500 truncate">
              Опора
            </span>
          </div>
        )}
        <div className="h-12 px-4 flex items-center justify-between">
          <span className="font-display text-xl font-bold tracking-tight text-zinc-900 dark:text-white whitespace-nowrap shrink-0">
            ОПОРА
          </span>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Настройки и сохранение"
            className="min-w-[44px] min-h-[44px] flex items-center justify-end gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-300"
          >
            <span className="font-mono-num">Ур. {levelProgress.level}</span>
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7">
        {activeTab === 'today' && (
          <TodayView
            state={state}
            todaySummary={todaySummary}
            levelProgress={levelProgress}
            onSetDayMode={handleSetDayMode}
            onRerollDayChallenge={handleRerollDayChallenge}
            onToggleTheme={handleToggleTheme}
            onAddMeal={handleAddMeal}
            onAddQuickWorkout={handleAddWorkout}
            onClaimQuest={handleClaimQuest}
            onDeleteMeal={handleDeleteMeal}
            onDeleteWorkout={handleDeleteWorkout}
            onUseShieldYesterday={handleUseShieldYesterday}
            onSendTelegramReport={() => handleSendTelegram('weekly')}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'training' && (
          <TrainingView
            state={state}
            todaySummary={todaySummary}
            onAddWorkout={handleAddWorkout}
            onSetRestTimer={(end) => setState((prev) => ({ ...prev, restTimerEnd: end }))}
          />
        )}

        {activeTab === 'nutrition' && (
          <NutritionView
            state={state}
            todaySummary={todaySummary}
            onAddMeal={handleAddMeal}
            onAddFormCheck={handleAddFormCheck}
            onDeleteFormCheck={handleDeleteFormCheck}
            onLogWeight={handleLogWeight}
            onDeleteWeight={handleDeleteWeight}
          />
        )}

        {activeTab === 'progress' && (
          <ProgressView
            state={state}
            levelProgress={levelProgress}
            onClaimQuest={handleClaimQuest}
            onUpdateSyncConfig={handleUpdateSyncConfig}
            onSaveHabitData={handleSaveHabitData}
            onClaimHabitBonus={handleClaimHabitBonus}
            onRenameHabit={handleRenameHabit}
            onSendTelegram={handleSendTelegram}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (56px, thumb zone) */}
      <nav
        aria-label="Мобильная навигация"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0B0B0D]/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 pb-safe"
      >
        <div className="grid grid-cols-4 h-14 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`h-full flex flex-col items-center justify-center transition-colors ${
                  active
                    ? 'text-zinc-900 dark:text-white'
                    : 'text-zinc-400 dark:text-zinc-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium tracking-tight mt-0.5 whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Non-intrusive XP / Level Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed z-50 bottom-18 md:bottom-6 right-4 left-4 sm:left-auto sm:max-w-sm px-4 py-3 rounded-xl shadow-lg text-sm font-semibold transition-transform ${
            toast.tone === 'level'
              ? 'bg-amber-600 text-white'
              : toast.tone === 'shield'
              ? 'bg-sky-700 text-white'
              : 'bg-zinc-900 dark:bg-white text-white dark:text-black'
          }`}
        >
          {toast.text}
        </div>
      )}

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        state={state}
        lastSyncError={lastSyncError}
        onSyncNow={async () => {
          const res = await runOporaSync({ showPulledToast: false, createIfMissing: true });
          return res;
        }}
        onUpdateProfile={handleUpdateProfile}
        onUpdateSyncConfig={handleUpdateSyncConfig}
        onUpdateTelegramConfig={handleUpdateTelegramConfig}
        onSendTelegram={(kind) => handleSendTelegram(kind, true)}
        onImportState={(imported) => {
          setState({ ...imported, updatedAt: Date.now() });
          showToast('Сохранение импортировано', 'shield');
        }}
        onResetAll={() => {
          const fresh = createInitialState();
          lastUpdatedAtSeenRef.current = fresh.updatedAt;
          setState(fresh);
        }}
      />
    </div>
  );
}
