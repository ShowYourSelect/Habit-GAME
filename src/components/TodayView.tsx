import React, { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Dumbbell,
  Flame,
  Moon,
  Plus,
  RefreshCw,
  Send,
  Shield,
  Sun,
  Trash2,
  Utensils,
} from 'lucide-react';
import {
  AppState,
  DayMode,
  LevelProgress,
  MealType,
  PushupVariation,
  SackExercise,
  WorkoutCategory,
} from '../types';
import {
  DaySummary,
  MEAL_PRESETS,
  PUSHUP_VARIATIONS,
  formatDurationRu,
  getAttributes,
  getDailyArchetype,
  getDailyFuelStatus,
  getHabitGameEffects,
  getMonthEndProtection,
  getQuests,
  getScaleFreeMassIndex,
  getStreakInfo,
  getTodayStr,
} from '../engine/rpg';
import { RankEmblem } from './RankEmblem';

interface TodayViewProps {
  state: AppState;
  todaySummary: DaySummary;
  levelProgress: LevelProgress;
  onSetDayMode: (mode: DayMode) => void;
  onRerollDayChallenge: () => void;
  onToggleTheme: () => void;
  onAddMeal: (type: MealType) => void;
  onAddQuickWorkout: (
    category: WorkoutCategory,
    opts: {
      weightKg?: number;
      reps: number;
      durationSec?: number;
      variation?: PushupVariation;
      exercise?: SackExercise;
    }
  ) => void;
  onClaimQuest: (questKey: string, rewardXp: number) => void;
  onDeleteMeal: (id: string) => void;
  onDeleteWorkout: (id: string) => void;
  onUseShieldYesterday: () => void;
  onSendTelegramReport: () => void;
  onNavigate: (tab: 'today' | 'training' | 'nutrition' | 'progress') => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  state,
  todaySummary,
  levelProgress,
  onSetDayMode,
  onRerollDayChallenge,
  onToggleTheme,
  onAddMeal,
  onAddQuickWorkout,
  onClaimQuest,
  onDeleteMeal,
  onDeleteWorkout,
  onUseShieldYesterday,
  onSendTelegramReport,
  onNavigate,
}) => {
  const todayStr = getTodayStr();
  const streak = getStreakInfo(state, todayStr);
  const attrs = getAttributes(state);
  const archetype = getDailyArchetype(state, todayStr);
  const massIndex = getScaleFreeMassIndex(state, todayStr);
  const fuel = getDailyFuelStatus(state, todayStr);
  const monthEnd = getMonthEndProtection(todayStr);
  const quests = getQuests(state, todayStr).filter((q) => q.scope === 'daily');

  const [quickPushupVar, setQuickPushupVar] = useState<PushupVariation>('basic');
  const [quickSackKg, setQuickSackKg] = useState<number>(25);

  const rerollsUsed = state.days[todayStr]?.rerollCount || 0;

  // Merge today's log items chronologically descending
  const todayMeals = state.meals.filter((m) => m.date === todayStr);
  const todayWorkouts = state.workouts.filter((w) => w.date === todayStr);
  const timeline = [
    ...todayMeals.map((m) => ({
      id: m.id,
      kind: 'meal' as const,
      title: m.label,
      meta: `${m.isDense ? 'Плотное питание' : 'Лёгкий приём'} · +${m.xp} XP`,
      timestamp: m.timestamp,
    })),
    ...todayWorkouts.map((w) => ({
      id: w.id,
      kind: 'workout' as const,
      title: w.label,
      meta:
        w.category === 'plank'
          ? `${formatDurationRu(w.durationSec ?? w.reps)} · +${w.xp} XP`
          : `${w.reps} повт.${w.tonnageKg > 0 ? ` · ${w.tonnageKg} кг` : ''} · +${w.xp} XP`,
      timestamp: w.timestamp,
    })),
  ].sort((a, b) => b.timestamp - a.timestamp);

  const yesterdayDate = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return getTodayStr(d);
  })();
  const yesterdayEmpty =
    !state.meals.some((m) => m.date === yesterdayDate) &&
    !state.workouts.some((w) => w.date === yesterdayDate) &&
    !state.days[yesterdayDate]?.shieldUsed;

  const syncedHabitsToday = state.habitData
    ? state.habitData.habits.filter((h) => h.completedDates.includes(todayStr)).length
    : 0;
  const habitEffects = getHabitGameEffects(state, todayStr);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT COLUMN */}
      <div className="lg:col-span-7 space-y-6">
        {/* Hero RPG Card */}
        <section className="bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800/90 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <RankEmblem rankLevel={levelProgress.rank.level} size={60} />
              <div className="min-w-0">
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  Уровень{' '}
                  <span className="font-mono-num font-semibold text-zinc-900 dark:text-zinc-100">
                    {levelProgress.level}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span className={levelProgress.rank.colorClass + ' font-semibold'}>
                    {levelProgress.rank.title}
                  </span>
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-white mt-0.5 truncate">
                  {state.profile.name}
                </h1>
                <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {levelProgress.rank.subtitle}
                </p>
              </div>
            </div>

            {/* Streak, Mass Index & Quick Theme Switch */}
            <div className="flex items-center gap-4 sm:gap-5 pt-2 sm:pt-0 border-t sm:border-t-0 border-zinc-100 dark:border-zinc-800">
              <div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">Серия</div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <Flame
                    className={`w-4 h-4 ${
                      streak.currentStreak > 0
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-zinc-400'
                    }`}
                  />
                  <span className="font-mono-num text-xl font-bold text-zinc-900 dark:text-white">
                    {streak.currentStreak}
                  </span>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">дн.</span>
                </div>
              </div>

              <div className="h-8 w-px bg-zinc-200 dark:bg-zinc-800" />

              <button
                type="button"
                onClick={() => onNavigate('nutrition')}
                className="text-left group min-h-[36px]"
              >
                <div className="text-xs text-zinc-500 dark:text-zinc-400">Индекс набора</div>
                <div className="font-mono-num text-xl font-bold text-emerald-700 dark:text-emerald-400 group-hover:underline mt-0.5">
                  {massIndex.score}%
                </div>
              </button>

              <div className="h-8 w-px bg-zinc-200 dark:bg-zinc-800" />

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label="Переключить тему"
                title={state.profile.theme === 'dark' ? 'Включить белую тему' : 'Включить чёрную тему'}
                className="min-w-[44px] min-h-[44px] rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
              >
                {state.profile.theme === 'dark' ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>

              {state.telegram?.botToken?.trim() && state.telegram?.chatId?.trim() && (
                <button
                  type="button"
                  onClick={onSendTelegramReport}
                  aria-label="Отправить сводку в Telegram"
                  title="Отправить сводку и таблицу недель в Telegram"
                  className="min-w-[44px] min-h-[44px] rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-sky-600 dark:text-sky-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* XP Progress Bar */}
          <div className="mt-5">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 mb-1.5">
              <span>
                Опыт уровня ·{' '}
                <span className="font-mono-num text-zinc-900 dark:text-zinc-200 font-semibold">
                  {levelProgress.currentLevelXp} / {levelProgress.nextLevelXp} XP
                </span>
              </span>
              <span className="font-mono-num">
                {levelProgress.nextRank
                  ? `До «${levelProgress.nextRank.title}»: ${levelProgress.nextRank.minLevel - levelProgress.level} ур.`
                  : `Всего ${levelProgress.totalXp} XP`}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-zinc-100 dark:bg-zinc-900 overflow-hidden">
              <div
                className="h-full bg-zinc-900 dark:bg-white transition-all duration-300"
                style={{ width: `${levelProgress.progressPercent}%` }}
              />
            </div>
          </div>

          {/* 3 Attributes + Habit Sync preview */}
          <div className="mt-5 pt-4 border-t border-zinc-100 dark:border-zinc-800/80 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Масса</div>
              <div className="font-mono-num text-lg font-bold text-zinc-900 dark:text-white mt-0.5">
                {attrs.mass}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {attrs.totalDenseMeals} плотн. приёмов
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Сила</div>
              <div className="font-mono-num text-lg font-bold text-zinc-900 dark:text-white mt-0.5">
                {attrs.strength}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {attrs.totalTonnageKg.toLocaleString('ru-RU')} кг тоннаж
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Каркас</div>
              <div className="font-mono-num text-lg font-bold text-zinc-900 dark:text-white mt-0.5">
                {attrs.stamina}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {attrs.totalPushups} отжиманий
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Habit Tracker</div>
              <button
                type="button"
                onClick={() => onNavigate('progress')}
                className={`${
                  state.habitData ? 'font-mono-num text-lg font-bold' : 'text-base font-semibold'
                } text-zinc-900 dark:text-white hover:underline mt-0.5 text-left`}
              >
                {state.habitData
                  ? `${syncedHabitsToday}/${state.habitData.habits.length}`
                  : 'Не подключён'}
              </button>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {habitEffects.connected
                  ? habitEffects.disciplineMultiplierActive
                    ? '+15% к XP активно'
                    : 'синхра в Прогрессе'
                  : 'синхра в Прогрессе'}
              </div>
            </div>
          </div>

          {habitEffects.connected && (
            <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400">
              <span>
                Синхра Habit Tracker:{' '}
                <strong className="font-mono-num text-zinc-900 dark:text-zinc-100">
                  +{habitEffects.veteranXp} XP
                </strong>{' '}
                за {habitEffects.totalChecks} отметок
              </span>
              <span
                className={
                  habitEffects.disciplineMultiplierActive
                    ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                    : ''
                }
              >
                {habitEffects.disciplineMultiplierActive
                  ? 'Бонус дисциплины +15% к XP активен'
                  : `Закрой ≥50% привычек сегодня/вчера для +15% к XP`}
              </span>
            </div>
          )}
        </section>

        {/* Day Rhythm Mode Selector + Dynamic Daily Theme */}
        <section className="bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800/90 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                Сценарий дня · {archetype.focusLabel}
              </div>
              <h2 className="font-display text-xl font-bold tracking-tight text-zinc-900 dark:text-white mt-0.5">
                {archetype.title}
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">
                {archetype.subtitle}
              </p>
            </div>

            {!archetype.isRestDay && rerollsUsed < 2 && (
              <button
                type="button"
                onClick={onRerollDayChallenge}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center gap-1.5 shrink-0 self-start sm:self-center whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Сменить акцент дня
              </button>
            )}
          </div>

          {/* 3-State Day Mode Segmented Switch */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800">
            {[
              { key: 'standard' as DayMode, label: 'Обычный день' },
              { key: 'minimum' as DayMode, label: 'Минимальный порог' },
              { key: 'rest' as DayMode, label: 'День отдыха' },
            ].map((m) => {
              const active = todaySummary.mode === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => onSetDayMode(m.key)}
                  className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap truncate ${
                    active
                      ? 'bg-white dark:bg-black text-zinc-900 dark:text-white shadow-sm border border-zinc-200/80 dark:border-zinc-700'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {todaySummary.mode === 'rest'
              ? 'Воскресенье и дни восстановления: тяжёлые подходы не обязательны — достаточно плотно поесть или размяться, серия сохраняется.'
              : todaySummary.mode === 'minimum'
              ? 'Щадящий режим: 1 плотный приём пищи или 1 слабый подход полностью спасают серию в день усталости.'
              : 'Рабочий день: 2 плотных приёма + тренировка (или 3 плотных приёма) закрывают день полностью.'}
          </p>

          {monthEnd.active && (
            <div className="px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-zinc-700 dark:text-zinc-300">
                <strong>Финиш месяца ({monthEnd.dayOfMonth}/{monthEnd.daysInMonth}):</strong> главная задача сейчас — не обнулить набранное до конца месяца.
              </span>
              {todaySummary.mode === 'standard' && (
                <button
                  type="button"
                  onClick={() => onSetDayMode('minimum')}
                  className="font-semibold text-zinc-900 dark:text-white underline whitespace-nowrap"
                >
                  Снизить порог при усталости
                </button>
              )}
            </div>
          )}

          {habitEffects.sleepHoursLatest !== null &&
            habitEffects.sleepHoursLatest < 6.5 &&
            todaySummary.mode === 'standard' && (
              <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-amber-900 dark:text-amber-300">
                  По Habit Tracker последний сон {habitEffects.sleepHoursLatest} ч — при недосыпе лучше не перегружаться.
                </span>
                <button
                  type="button"
                  onClick={() => onSetDayMode('minimum')}
                  className="font-semibold text-amber-800 dark:text-amber-200 underline whitespace-nowrap"
                >
                  Включить минимальный порог
                </button>
              </div>
            )}

          {/* Daily Fuel Gauge (Scale-free surplus vs deficit indicator) */}
          <div className="pt-2 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-500 dark:text-zinc-400">
                Топливо для набора ·{' '}
                <strong
                  className={
                    fuel.zone === 'surplus'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : fuel.zone === 'hold'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }
                >
                  {fuel.label}
                </strong>
              </span>
              <span className="font-mono-num text-zinc-500 dark:text-zinc-400">{fuel.score}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-900 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  fuel.zone === 'surplus'
                    ? 'bg-emerald-600 dark:bg-emerald-400'
                    : fuel.zone === 'hold'
                    ? 'bg-amber-500'
                    : 'bg-rose-500'
                }`}
                style={{ width: `${Math.max(4, fuel.score)}%` }}
              />
            </div>
          </div>

          {/* Day Status Summary Bar */}
          <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
              <span
                className={`font-semibold ${
                  todaySummary.status === 'standard'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : todaySummary.status === 'rest'
                    ? 'text-sky-700 dark:text-sky-400'
                    : todaySummary.status === 'minimum'
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {todaySummary.status === 'standard'
                  ? 'День закрыт полностью'
                  : todaySummary.status === 'rest'
                  ? 'День отдыха засчитан'
                  : todaySummary.status === 'minimum'
                  ? 'Минимальный порог выполнен'
                  : 'День пока открыт'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">+{todaySummary.xpEarned} XP</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{todaySummary.denseMeals}/3 приёма</span>
            </div>

            <div className="flex items-center gap-3 text-zinc-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <Shield className="w-3.5 h-3.5" />
                Щитов: <strong className="font-mono-num text-zinc-900 dark:text-zinc-100">{state.shieldsAvailable}</strong>
              </span>
              {yesterdayEmpty && state.shieldsAvailable > 0 && (
                <button
                  type="button"
                  onClick={onUseShieldYesterday}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-black text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  Прикрыть вчера щитом
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Quick Log in 1-2 Clicks */}
        <section className="bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800/90 rounded-2xl p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold tracking-tight text-zinc-900 dark:text-white">
              Быстрая запись в 1 клик
            </h2>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              Питание и база
            </span>
          </div>

          {/* Quick Meals */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-2">
                <Utensils className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                Питание
              </span>
              <button
                type="button"
                onClick={() => onNavigate('nutrition')}
                className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white flex items-center gap-1 min-h-[32px]"
              >
                Все блюда <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {MEAL_PRESETS.slice(0, 4).map((preset) => (
                <button
                  key={preset.type}
                  type="button"
                  onClick={() => onAddMeal(preset.type)}
                  className="min-h-[54px] px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black hover:border-zinc-400 dark:hover:border-zinc-600 text-left transition-colors active:scale-[0.98]"
                >
                  <div className="text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 leading-tight">
                    + {preset.shortLabel}
                  </div>
                  <div className="font-mono-num text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                    +{preset.xp} XP
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="h-px bg-zinc-100 dark:bg-zinc-800" />

          {/* Quick Workouts */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                Домашняя тренировка
              </span>
              <button
                type="button"
                onClick={() => onNavigate('training')}
                className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white flex items-center gap-1 min-h-[32px]"
              >
                Конструктор и таймер <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Sack quick row */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  Мешок с картошкой ({quickSackKg} кг)
                </span>
                <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 rounded-lg border border-zinc-200/70 dark:border-zinc-800">
                  {[15, 25, 30, 35, 45].map((kg) => (
                    <button
                      key={kg}
                      type="button"
                      onClick={() => setQuickSackKg(kg)}
                      className={`px-2.5 py-1 text-xs font-mono-num font-medium rounded-md transition-colors ${
                        quickSackKg === kg
                          ? 'bg-white dark:bg-black text-zinc-900 dark:text-white shadow-sm'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      {kg}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { label: 'Присед ×12', ex: 'squats' as SackExercise, reps: 12 },
                  { label: 'Тяга ×12', ex: 'row' as SackExercise, reps: 12 },
                  {
                    label: quickSackKg >= 40 ? 'Макс ×1' : 'Подход ×20',
                    ex: 'deadlift' as SackExercise,
                    reps: quickSackKg >= 40 ? 1 : 20,
                  },
                ].map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    onClick={() =>
                      onAddQuickWorkout('sack', {
                        weightKg: quickSackKg,
                        reps: btn.reps,
                        exercise: btn.ex,
                      })
                    }
                    className="min-h-[48px] px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black hover:border-zinc-400 dark:hover:border-zinc-600 text-left transition-colors active:scale-[0.98]"
                  >
                    <div className="text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      + {btn.label}
                    </div>
                    <div className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {quickSackKg} кг
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Pushups & Squats quick row */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  Отжимания и ноги
                </span>
                <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 rounded-lg border border-zinc-200/70 dark:border-zinc-800 overflow-x-auto max-w-full">
                  {(Object.keys(PUSHUP_VARIATIONS) as PushupVariation[]).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setQuickPushupVar(v)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        quickPushupVar === v
                          ? 'bg-white dark:bg-black text-zinc-900 dark:text-white shadow-sm'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      {PUSHUP_VARIATIONS[v].shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onAddQuickWorkout('pushups', {
                      variation: quickPushupVar,
                      reps: PUSHUP_VARIATIONS[quickPushupVar].defaultReps,
                    })
                  }
                  className="min-h-[48px] px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black hover:border-zinc-400 dark:hover:border-zinc-600 text-left transition-colors active:scale-[0.98]"
                >
                  <div className="text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    + {PUSHUP_VARIATIONS[quickPushupVar].shortLabel} ×{PUSHUP_VARIATIONS[quickPushupVar].defaultReps}
                  </div>
                  <div className="font-mono-num text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                    подход
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onAddQuickWorkout('pushups', {
                      variation: 'basic',
                      reps: 50,
                    })
                  }
                  className="min-h-[48px] px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black hover:border-zinc-400 dark:hover:border-zinc-600 text-left transition-colors active:scale-[0.98]"
                >
                  <div className="text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    + Итог дня ×50
                  </div>
                  <div className="font-mono-num text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                    базовые за паузы
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onAddQuickWorkout('squats', { reps: 20 })}
                  className="min-h-[48px] px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black hover:border-zinc-400 dark:hover:border-zinc-600 text-left transition-colors active:scale-[0.98]"
                >
                  <div className="text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    + Приседания ×20
                  </div>
                  <div className="font-mono-num text-[11px] text-sky-700 dark:text-sky-400 mt-0.5">
                    ноги без бега
                  </div>
                </button>
              </div>
            </div>

            {/* Dips, Pullups & Plank quick row */}
            <div className="space-y-2">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                Турник, брусья и планка
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => onAddQuickWorkout('dips', { reps: 10 })}
                  className="min-h-[48px] px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black hover:border-zinc-400 dark:hover:border-zinc-600 text-left transition-colors active:scale-[0.98]"
                >
                  <div className="text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    + Брусья ×10
                  </div>
                  <div className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    +22 XP
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onAddQuickWorkout('pullups', { reps: 8 })}
                  className="min-h-[48px] px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black hover:border-zinc-400 dark:hover:border-zinc-600 text-left transition-colors active:scale-[0.98]"
                >
                  <div className="text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    + Подтяг. ×8
                  </div>
                  <div className="font-mono-num text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                    +24 XP
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onAddQuickWorkout('plank', { reps: 1, durationSec: 60 })}
                  className="min-h-[48px] px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black hover:border-zinc-400 dark:hover:border-zinc-600 text-left transition-colors active:scale-[0.98]"
                >
                  <div className="text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    + Планка 1м
                  </div>
                  <div className="font-mono-num text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                    +21 XP
                  </div>
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* RIGHT COLUMN: Dynamic Daily Quests & Today's Log */}
      <div className="lg:col-span-5 space-y-6">
        {/* Daily Quests */}
        <section className="bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800/90 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl font-semibold tracking-tight text-zinc-900 dark:text-white">
              Задачи на сегодня
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('progress')}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white flex items-center gap-1 min-h-[32px]"
            >
              Недельные и календарь <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {quests.map((q) => {
              const pct = Math.min(100, Math.round((q.current / q.target) * 100));
              return (
                <div key={q.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {q.title}
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {q.description}
                      </p>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="flex-1 h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-900 overflow-hidden">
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
                          {q.current}/{q.target}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {q.claimed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 py-2">
                          <Check className="w-3.5 h-3.5" /> Получено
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

        {/* Today's Activity Log */}
        <section className="bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800/90 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-xl font-semibold tracking-tight text-zinc-900 dark:text-white">
              Журнал за сегодня
            </h2>
            <span className="font-mono-num text-xs text-zinc-500 dark:text-zinc-400">
              {timeline.length} записей
            </span>
          </div>

          {timeline.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Сегодня записей пока нет.
              </p>
              <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-1">
                {todaySummary.mode === 'rest'
                  ? 'Сегодня день отдыха — достаточно плотного приёма пищи или лёгкой разминки.'
                  : 'Начни с одного плотного приёма пищи или подхода — серия пойдёт сразу.'}
              </p>
              <button
                type="button"
                onClick={() => onAddMeal('dense_eggs')}
                className="mt-4 min-h-[44px] px-4 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black text-sm font-medium inline-flex items-center gap-2 hover:opacity-90 transition-opacity"
              >
                <Plus className="w-4 h-4" /> Записать первый приём пищи
              </button>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80 max-h-[380px] overflow-y-auto pr-1">
              {timeline.map((item) => {
                const timeStr = new Date(item.timestamp).toLocaleTimeString('ru-RU', {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <div
                    key={item.id}
                    className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800 flex items-center justify-center shrink-0">
                        {item.kind === 'meal' ? (
                          <Utensils className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                        ) : (
                          <Dumbbell className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                          {timeStr} · {item.meta}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        item.kind === 'meal' ? onDeleteMeal(item.id) : onDeleteWorkout(item.id)
                      }
                      aria-label="Удалить запись"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
