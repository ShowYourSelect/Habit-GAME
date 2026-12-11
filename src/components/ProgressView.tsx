import React, { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  Check,
  GitBranch,
  Image as ImageIcon,
  Pencil,
  RefreshCw,
  Search,
  Send,
  Shield,
  X,
} from 'lucide-react';
import { AppState, GitHubSyncConfig, LevelProgress, ParsedHabitData } from '../types';
import {
  RANKS,
  formatDurationRu,
  getHabitGameEffects,
  getMonthCalendar,
  getQuests,
  getStreakInfo,
  getTodayStr,
  getWeeklyComparison,
  shiftDateStr,
} from '../engine/rpg';
import {
  GistSummary,
  fetchHabitTrackerData,
  listUserGists,
  parseHabitTrackerJson,
} from '../engine/githubSync';
import { RankEmblem } from './RankEmblem';

interface ProgressViewProps {
  state: AppState;
  levelProgress: LevelProgress;
  onClaimQuest: (questKey: string, rewardXp: number) => void;
  onUpdateSyncConfig: (patch: Partial<GitHubSyncConfig>) => void;
  onSaveHabitData: (data: ParsedHabitData) => void;
  onClaimHabitBonus: (dateStr: string, count: number) => void;
  onRenameHabit: (habitId: string, newName: string) => void;
  onSendTelegram: (kind: 'weekly' | 'card' | 'month' | 'backup') => Promise<void>;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  state,
  levelProgress,
  onClaimQuest,
  onUpdateSyncConfig,
  onSaveHabitData,
  onClaimHabitBonus,
  onRenameHabit,
  onSendTelegram,
}) => {
  const todayStr = getTodayStr();
  const cal = getMonthCalendar(state, todayStr);
  const streak = getStreakInfo(state, todayStr);
  const habitEffects = getHabitGameEffects(state, todayStr);
  const weekly = getWeeklyComparison(state, todayStr);
  const weeklyQuests = getQuests(state, todayStr).filter((q) => q.scope === 'weekly');

  const [syncLoading, setSyncLoading] = useState(false);
  const [tgLoading, setTgLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [gistsList, setGistsList] = useState<GistSummary[]>([]);
  const [showSyncSetup, setShowSyncSetup] = useState(!state.habitData);
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [editingHabitName, setEditingHabitName] = useState('');

  const handleTgSend = async (kind: 'weekly' | 'card' | 'month' | 'backup') => {
    setTgLoading(true);
    try {
      await onSendTelegram(kind);
    } finally {
      setTgLoading(false);
    }
  };

  const maxSackWeight = state.workouts
    .filter((w) => w.category === 'sack')
    .reduce((max, w) => Math.max(max, w.weightKg ?? 0), 0);

  const totalTonnage = state.workouts.reduce((sum, w) => sum + w.tonnageKg, 0);
  const totalPushups = state.workouts
    .filter((w) => w.category === 'pushups')
    .reduce((sum, w) => sum + w.reps * w.sets, 0);
  const totalSquats = state.workouts
    .filter((w) => w.category === 'squats' || (w.category === 'sack' && w.exercise === 'squats'))
    .reduce((sum, w) => sum + w.reps * w.sets, 0);

  const monthStandard = cal.cells.filter((c) => c.summary.status === 'standard').length;
  const monthMinimum = cal.cells.filter((c) => c.summary.status === 'minimum').length;
  const monthRest = cal.cells.filter((c) => c.summary.status === 'rest').length;
  const monthShield = cal.cells.filter((c) => c.summary.status === 'shield').length;

  // 365-day heatmap grid (52 weeks x 7 days) combining Habit Tracker + Opora active days
  const yearHeatmap = useMemo(() => {
    const start = shiftDateStr(todayStr, -363);
    const weeks: Array<Array<{ date: string; ratio: number; label: string }>> = [];
    let currentWeek: Array<{ date: string; ratio: number; label: string }> = [];

    for (let i = 0; i < 364; i++) {
      const d = shiftDateStr(start, i);
      const habitDay = state.habitData?.dayCompletionMap[d];
      const hasOpora =
        state.meals.some((m) => m.date === d) || state.workouts.some((w) => w.date === d);

      let ratio = 0;
      if (habitDay && habitDay.total > 0) {
        ratio = Math.min(1, habitDay.done / habitDay.total);
      } else if (hasOpora) {
        ratio = 0.65;
      }

      currentWeek.push({
        date: d,
        ratio,
        label: habitDay
          ? `${d}: ${habitDay.done}/${habitDay.total} привычек`
          : hasOpora
          ? `${d}: активность в Опоре`
          : `${d}: нет записей`,
      });

      if (currentWeek.length === 7) {
        weeks.push(currentWeek);
        currentWeek = [];
      }
    }
    if (currentWeek.length > 0) weeks.push(currentWeek);
    return weeks;
  }, [todayStr, state.habitData, state.meals, state.workouts]);

  const handleFindGists = async () => {
    setSyncLoading(true);
    setSyncError(null);
    try {
      const list = await listUserGists(state.githubSync.token);
      setGistsList(list);
      if (list.length === 0) setSyncError('У этого токена не найдено ни одного Gist.');
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Ошибка поиска Gist');
    } finally {
      setSyncLoading(false);
    }
  };

  const handleSyncHabits = async () => {
    setSyncLoading(true);
    setSyncError(null);
    try {
      const data = await fetchHabitTrackerData(state.githubSync);
      onSaveHabitData(data);
      setShowSyncSetup(false);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Ошибка синхронизации');
    } finally {
      setSyncLoading(false);
    }
  };

  const habitTodayDone = state.habitData
    ? state.habitData.habits.filter((h) => h.completedDates.includes(todayStr)).length
    : 0;
  const habitBonusKey = `habit_sync:${todayStr}`;
  const habitBonusClaimed = state.claimedQuests[habitBonusKey] !== undefined;

  return (
    <div className="space-y-6">
      {/* GitHub Habit Tracker Sync Section */}
      <section className="bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-white flex items-center gap-2">
              <GitBranch className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              Синхронизация с Habit Tracker (GitHub)
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              {state.habitData
                ? `${state.habitData.sourceLabel} · обновлено ${new Date(
                    state.habitData.syncedAt
                  ).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`
                : 'Подключи свой годовой трекер привычек через GitHub токен (Gist или репозиторий)'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {state.habitData && (
              <button
                type="button"
                disabled={syncLoading}
                onClick={handleSyncHabits}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncLoading ? 'animate-spin' : ''}`} />
                Обновить
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowSyncSetup((v) => !v)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-900"
            >
              {showSyncSetup ? 'Скрыть' : 'Настроить'}
            </button>
          </div>
        </div>

        {/* Setup Form */}
        {showSyncSetup && (
          <div className="p-4 rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                  GitHub Personal Access Token (хранится только у тебя в браузере)
                </label>
                <input
                  type="password"
                  placeholder="ghp_... или github_pat_..."
                  value={state.githubSync.token}
                  onChange={(e) => onUpdateSyncConfig({ token: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0B0B0D] font-mono-num text-xs"
                />
              </div>

              <div className="sm:col-span-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateSyncConfig({ habitSourceType: 'gist' })}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold ${
                    state.githubSync.habitSourceType === 'gist'
                      ? 'bg-zinc-900 dark:bg-white text-white dark:text-black'
                      : 'border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  Источник: GitHub Gist
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSyncConfig({ habitSourceType: 'repo' })}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold ${
                    state.githubSync.habitSourceType === 'repo'
                      ? 'bg-zinc-900 dark:bg-white text-white dark:text-black'
                      : 'border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  Источник: GitHub Репозиторий
                </button>
              </div>

              {state.githubSync.habitSourceType === 'gist' ? (
                <>
                  <div className="sm:col-span-2 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      placeholder="Gist ID (например, 8f3a1b2c...)"
                      value={state.githubSync.habitGistId}
                      onChange={(e) => onUpdateSyncConfig({ habitGistId: e.target.value })}
                      className="flex-1 min-h-[44px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0B0B0D] font-mono-num text-xs"
                    />
                    <button
                      type="button"
                      disabled={syncLoading || !state.githubSync.token.trim()}
                      onClick={handleFindGists}
                      className="min-h-[44px] px-4 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-40 whitespace-nowrap"
                    >
                      <Search className="w-3.5 h-3.5" /> Найти мои Gists
                    </button>
                  </div>

                  {gistsList.length > 0 && (
                    <div className="sm:col-span-2 space-y-1.5 max-h-40 overflow-y-auto">
                      <div className="text-[11px] text-zinc-500">Выбери нужный Gist:</div>
                      {gistsList.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => onUpdateSyncConfig({ habitGistId: g.id })}
                          className={`w-full text-left px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                            state.githubSync.habitGistId === g.id
                              ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30'
                              : 'border-zinc-200 dark:border-zinc-800'
                          }`}
                        >
                          <span className="truncate font-medium">
                            {g.files.join(', ') || g.id} · {g.description}
                          </span>
                          <span className="font-mono-num text-[11px] text-zinc-400 shrink-0">
                            {g.id.slice(0, 8)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs text-zinc-500 mb-1">Репозиторий (owner/repo)</label>
                    <input
                      type="text"
                      placeholder="showyourselect/Habit-Tracker"
                      value={state.githubSync.habitRepo}
                      onChange={(e) => onUpdateSyncConfig({ habitRepo: e.target.value })}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0B0B0D] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-500 mb-1">Путь к JSON и ветка</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="data.json"
                        value={state.githubSync.habitFilePath}
                        onChange={(e) => onUpdateSyncConfig({ habitFilePath: e.target.value })}
                        className="flex-1 min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0B0B0D] text-xs"
                      />
                      <input
                        type="text"
                        placeholder="main"
                        value={state.githubSync.habitBranch}
                        onChange={(e) => onUpdateSyncConfig({ habitBranch: e.target.value })}
                        className="w-20 min-h-[42px] px-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0B0B0D] text-xs"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            {syncError && (
              <div className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                {syncError}
              </div>
            )}

            <button
              type="button"
              disabled={syncLoading}
              onClick={handleSyncHabits}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${syncLoading ? 'animate-spin' : ''}`} />
              Загрузить данные Habit Tracker
            </button>
            <label className="min-h-[40px] px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-2 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-900">
              <span>Или загрузить локальный .json файл (Export из Habit Tracker)</span>
              <input
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') {
                      try {
                        const parsed = JSON.parse(reader.result);
                        onSaveHabitData(parseHabitTrackerJson(parsed, `Файл · ${file.name}`));
                        setShowSyncSetup(false);
                      } catch {
                        setSyncError('Ошибка чтения JSON файла');
                      }
                    }
                  };
                  reader.readAsText(file);
                }}
              />
            </label>
            {state.habitData?.rawPreview && (
              <div className="text-[11px] font-mono-num text-zinc-500 dark:text-zinc-400 break-all pt-1">
                Ключи синхронизации: {state.habitData.rawPreview}
              </div>
            )}
          </div>
        )}

        {/* Year Heatmap (364 days) */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span>Годовая активность (52 недели)</span>
            <span className="font-mono-num">
              {state.habitData
                ? `${state.habitData.totalChecksAllTime} отм. (+${
                    state.habitData.totalChecksAllTime * 3
                  } XP в Опору)${
                    habitEffects.sleepHoursLatest
                      ? ` · Сон: ${habitEffects.sleepHoursLatest} ч`
                      : ''
                  }`
                : 'Показана активность Опоры'}
            </span>
          </div>
          <div className="overflow-x-auto pb-1">
            <div className="inline-flex gap-1">
              {yearHeatmap.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-1">
                  {week.map((cell) => {
                    let bg = 'bg-zinc-100 dark:bg-zinc-900';
                    if (cell.ratio >= 0.8) bg = 'bg-emerald-500 dark:bg-emerald-400';
                    else if (cell.ratio >= 0.5) bg = 'bg-emerald-600/75 dark:bg-emerald-600';
                    else if (cell.ratio > 0) bg = 'bg-emerald-700/40 dark:bg-emerald-800';

                    return (
                      <div
                        key={cell.date}
                        title={cell.label}
                        className={`w-2.5 h-2.5 rounded-[2px] ${bg}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RPG Impact Summary from Habit Tracker */}
        {habitEffects.connected && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-zinc-100 dark:border-zinc-800/80">
            <div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Опыт за историю</div>
              <div className="font-mono-num text-sm sm:text-base font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                +{habitEffects.veteranXp} XP
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {habitEffects.totalChecks} отм. × 3 XP
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Множитель Опоры</div>
              <div className="font-mono-num text-sm sm:text-base font-bold text-zinc-900 dark:text-white mt-0.5">
                {habitEffects.disciplineMultiplierActive ? '+15% к XP' : 'Ожидает ≥50%'}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                на еду и подходы
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Прирост статов</div>
              <div className="font-mono-num text-sm sm:text-base font-bold text-zinc-900 dark:text-white mt-0.5">
                +{Math.round(habitEffects.totalChecks / 12)} / +{Math.round(habitEffects.totalChecks / 10)}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Масса и Каркас
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Контроль сна</div>
              <div className="font-mono-num text-sm sm:text-base font-bold text-zinc-900 dark:text-white mt-0.5">
                {habitEffects.sleepHoursLatest ? `${habitEffects.sleepHoursLatest} ч` : '—'}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {habitEffects.sleepHoursLatest && habitEffects.sleepHoursLatest < 6.5
                  ? 'рекомендован щадящий режим'
                  : 'норма восстановления'}
              </div>
            </div>
          </div>
        )}

        {/* Parsed Habits List from Habit Tracker */}
        {state.habitData && state.habitData.habits.length > 0 && (
          <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                Привычки за сегодня ({habitTodayDone}/{state.habitData.habits.length})
                {habitEffects.disciplineMultiplierActive && (
                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold ml-2">
                    · Бонус +15% к XP активен
                  </span>
                )}
              </div>
              {habitTodayDone > 0 && !habitBonusClaimed && (
                <button
                  type="button"
                  onClick={() => onClaimHabitBonus(todayStr, habitTodayDone)}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  Зачесть в Опору (+{Math.min(35, habitTodayDone * 5)} XP)
                </button>
              )}
              {habitBonusClaimed && (
                <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> Бонус синхронизации получен
                </span>
              )}
            </div>

            {state.habitData.habits.some((h) => h.name === h.id) && (
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Подсказка: в Gist лежат только коды привычек. Можно переименовать любую карточку кнопкой карандаша или один раз загрузить Export `.json` в «Настроить».
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {state.habitData.habits.map((h) => {
                const doneToday = h.completedDates.includes(todayStr);
                const isEditing = editingHabitId === h.id;
                return (
                  <div
                    key={h.id}
                    className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                      doneToday
                        ? 'border-emerald-600/50 bg-emerald-50/40 dark:bg-emerald-950/20'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black'
                    }`}
                  >
                    {isEditing ? (
                      <form
                        className="flex-1 flex items-center gap-1.5 min-w-0"
                        onSubmit={(e) => {
                          e.preventDefault();
                          onRenameHabit(h.id, editingHabitName);
                          setEditingHabitId(null);
                        }}
                      >
                        <input
                          type="text"
                          value={editingHabitName}
                          onChange={(e) => setEditingHabitName(e.target.value)}
                          autoFocus
                          className="flex-1 min-w-0 min-h-[32px] px-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#0B0B0D] text-xs"
                        />
                        <button
                          type="submit"
                          aria-label="Сохранить название"
                          className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingHabitId(null)}
                          aria-label="Отменить"
                          className="w-7 h-7 rounded-lg border border-zinc-300 dark:border-zinc-700 flex items-center justify-center shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    ) : (
                      <>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {h.emoji ? `${h.emoji} ` : ''}
                            {h.name}
                          </div>
                          <div className="text-[11px] font-mono-num text-zinc-500 dark:text-zinc-400">
                            Всего: {h.completedDates.length} дн.
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingHabitId(h.id);
                              setEditingHabitName(h.name);
                            }}
                            aria-label="Переименовать привычку"
                            className="w-7 h-7 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 flex items-center justify-center"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center ${
                              doneToday
                                ? 'bg-emerald-600 text-white'
                                : 'border border-zinc-300 dark:border-zinc-700'
                            }`}
                          >
                            {doneToday && <Check className="w-3.5 h-3.5" />}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Weekly Comparison & Telegram Bot Reports */}
      <section className="bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-white flex items-center gap-2">
              <Send className="w-5 h-5 text-sky-600 dark:text-sky-400" />
              Сравнение недель и Telegram-отчёт
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              Эта неделя против прошлой — можно сразу выгрузить в Telegram таблицей, картинкой или файлом бэкапа
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={tgLoading}
              onClick={() => handleTgSend('weekly')}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" /> Таблица в ТГ
            </button>
            <button
              type="button"
              disabled={tgLoading}
              onClick={() => handleTgSend('card')}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold flex items-center gap-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-50"
            >
              <ImageIcon className="w-3.5 h-3.5" /> Карточка PNG
            </button>
            <button
              type="button"
              disabled={tgLoading}
              onClick={() => handleTgSend('month')}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-50"
            >
              Итог месяца
            </button>
            <button
              type="button"
              disabled={tgLoading}
              onClick={() => handleTgSend('backup')}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-50"
            >
              Бэкап .json
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400">
                <th className="py-2 pr-3 font-medium">Показатель</th>
                <th className="py-2 px-3 font-medium text-right">Эта неделя</th>
                <th className="py-2 px-3 font-medium text-right">Прошлая</th>
                <th className="py-2 pl-3 font-medium text-right">Динамика</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80 font-mono-num">
              {[
                { label: 'Плотные приёмы', cur: weekly.current.denseMeals, prev: weekly.previous.denseMeals, unit: '' },
                { label: 'Тоннаж с мешком', cur: weekly.current.tonnageKg, prev: weekly.previous.tonnageKg, unit: ' кг' },
                { label: 'Отжимания', cur: weekly.current.pushups, prev: weekly.previous.pushups, unit: '' },
                { label: 'Брусья', cur: weekly.current.dips, prev: weekly.previous.dips, unit: '' },
                { label: 'Подтягивания', cur: weekly.current.pullups, prev: weekly.previous.pullups, unit: '' },
                {
                  label: 'Планка',
                  cur: weekly.current.plankSec,
                  prev: weekly.previous.plankSec,
                  curText: weekly.current.plankSec > 0 ? formatDurationRu(weekly.current.plankSec) : '0 сек',
                  prevText: weekly.previous.plankSec > 0 ? formatDurationRu(weekly.previous.plankSec) : '0 сек',
                  unit: 'с',
                },
                { label: 'Приседания', cur: weekly.current.squats, prev: weekly.previous.squats, unit: '' },
                { label: 'Дней в строю', cur: weekly.current.activeDays, prev: weekly.previous.activeDays, unit: '/7' },
              ].map((row) => {
                const diff = row.cur - row.prev;
                return (
                  <tr key={row.label}>
                    <td className="py-2.5 pr-3 font-sans text-zinc-800 dark:text-zinc-200 font-medium">
                      {row.label}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-zinc-900 dark:text-white">
                      {row.curText ?? `${row.cur}${row.unit}`}
                    </td>
                    <td className="py-2.5 px-3 text-right text-zinc-500 dark:text-zinc-400">
                      {row.prevText ?? `${row.prev}${row.unit}`}
                    </td>
                    <td
                      className={`py-2.5 pl-3 text-right font-semibold ${
                        diff > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : diff < 0
                          ? 'text-rose-500'
                          : 'text-zinc-400'
                      }`}
                    >
                      {diff > 0 ? `+${diff}${row.curText ? 'с' : ''}` : `${diff}${row.curText ? 'с' : ''}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Monthly Anti-Rollback Calendar */}
        <section className="lg:col-span-6 bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-white capitalize flex items-center gap-2">
                <Calendar className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                {cal.monthName} {cal.year}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Учитываются полные дни, минимальный порог и дни восстановления
              </p>
            </div>
            <div className="text-xs font-mono-num text-zinc-600 dark:text-zinc-300">
              Закрыто: {monthStandard + monthMinimum + monthRest + monthShield} дн.
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
            {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((wd) => (
              <div key={wd} className="py-1">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: cal.offset }).map((_, i) => (
              <div key={`off-${i}`} className="h-10" />
            ))}
            {cal.cells.map((cell) => {
              const st = cell.summary.status;
              let cellCls =
                'bg-zinc-100 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-500';
              if (st === 'standard') {
                cellCls = 'bg-emerald-600 text-white font-semibold';
              } else if (st === 'minimum') {
                cellCls = 'bg-amber-500 text-white font-semibold';
              } else if (st === 'rest') {
                cellCls = 'bg-sky-700 text-white font-semibold';
              } else if (st === 'shield') {
                cellCls = 'bg-zinc-700 text-white font-semibold';
              } else if (cell.isFuture) {
                cellCls = 'bg-zinc-50 dark:bg-black text-zinc-300 dark:text-zinc-800';
              }

              return (
                <div
                  key={cell.dateStr}
                  title={`${cell.dateStr}: ${cell.summary.xpEarned} XP`}
                  className={`h-10 rounded-xl flex items-center justify-center font-mono-num text-xs transition-colors ${cellCls} ${
                    cell.isToday
                      ? 'ring-2 ring-zinc-900 dark:ring-white ring-offset-2 ring-offset-white dark:ring-offset-black'
                      : ''
                  }`}
                >
                  {cell.dayNum}
                </div>
              );
            })}
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-zinc-600 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-emerald-600 inline-block" />
              Полный ({monthStandard})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-amber-500 inline-block" />
              Минимум ({monthMinimum})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-sky-700 inline-block" />
              Отдых ({monthRest})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-zinc-700 inline-block" />
              Щит ({monthShield})
            </span>
          </div>
        </section>

        {/* Weekly Quests */}
        <section className="lg:col-span-6 bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
                Недельные задания
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Крупные цели с понедельника по воскресенье
              </p>
            </div>
            <Shield className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          </div>

          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {weeklyQuests.map((q) => {
              const pct = Math.min(100, Math.round((q.current / q.target) * 100));
              return (
                <div key={q.id} className="py-3.5 first:pt-1 last:pb-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {q.title}
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {q.description}
                      </p>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="flex-1 h-2 rounded-full bg-zinc-100 dark:bg-zinc-900 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              q.completed
                                ? 'bg-emerald-600 dark:bg-emerald-400'
                                : 'bg-zinc-900 dark:bg-zinc-200'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-mono-num text-xs text-zinc-600 dark:text-zinc-400 shrink-0">
                          {q.current}/{q.target} {q.unit}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {q.claimed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 py-2">
                          <Check className="w-3.5 h-3.5" /> Забрано
                        </span>
                      ) : q.completed ? (
                        <button
                          type="button"
                          onClick={() => onClaimQuest(q.key, q.rewardXp)}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                        >
                          +{q.rewardXp} XP
                        </button>
                      ) : (
                        <span className="font-mono-num text-xs text-zinc-400 dark:text-zinc-500 py-2 inline-block">
                          +{q.rewardXp} XP
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Personal Records & Extended 10-Tier Rank Ladder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-4 bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
              Рекорды
            </h2>
            <Award className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="grid grid-cols-2 gap-4 pt-1">
            <div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Лучшая серия</div>
              <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                {streak.bestStreak} <span className="text-xs font-normal text-zinc-500">дн.</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Макс. мешок</div>
              <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                {maxSackWeight} <span className="text-xs font-normal text-zinc-500">кг</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Всего тоннаж</div>
              <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                {totalTonnage.toLocaleString('ru-RU')} <span className="text-xs font-normal text-zinc-500">кг</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Отжим. / присед</div>
              <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                {totalPushups} / {totalSquats}
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-8 bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
                Лестница рангов (до 75+ уровня)
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Уровни растут бесконечно — 10 рангов отражают путь от новичка до многомесячной системы
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {RANKS.map((r) => {
              const unlocked = levelProgress.level >= r.minLevel;
              const isCurrent = levelProgress.rank.level === r.level;
              return (
                <div
                  key={r.level}
                  className={`p-3 rounded-xl border flex items-center gap-3 ${
                    isCurrent
                      ? 'border-zinc-900 dark:border-white bg-zinc-50 dark:bg-zinc-900/60'
                      : unlocked
                      ? 'border-zinc-200 dark:border-zinc-800'
                      : 'border-zinc-100 dark:border-zinc-900 opacity-55'
                  }`}
                >
                  <RankEmblem rankLevel={r.level} size={40} />
                  <div className="min-w-0">
                    <div className="text-xs font-mono-num text-zinc-500 dark:text-zinc-400">
                      С {r.minLevel} ур. {isCurrent ? '· Сейчас' : unlocked ? '· Открыт' : ''}
                    </div>
                    <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                      {r.title}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {r.subtitle}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
