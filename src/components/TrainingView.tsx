import React, { useEffect, useState } from 'react';
import { Clock, Dumbbell, Info, Minus, Pause, Play, Plus, RotateCcw, Square, Timer } from 'lucide-react';
import {
  AppState,
  PushupVariation,
  SackExercise,
  WorkoutCategory,
} from '../types';
import {
  DaySummary,
  PUSHUP_VARIATIONS,
  SACK_EXERCISES,
  calcDipsXp,
  calcPlankXp,
  calcPullupsXp,
  calcPushupXp,
  calcSackXp,
  calcSquatsXp,
  formatDurationRu,
} from '../engine/rpg';

interface TrainingViewProps {
  state: AppState;
  todaySummary: DaySummary;
  onAddWorkout: (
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
  ) => void;
  onSetRestTimer: (endTimestamp: number | null) => void;
}

export const TrainingView: React.FC<TrainingViewProps> = ({
  state,
  todaySummary,
  onAddWorkout,
  onSetRestTimer,
}) => {
  // Potato sack state
  const [sackWeight, setSackWeight] = useState<number>(25);
  const [sackExercise, setSackExercise] = useState<SackExercise>('squats');
  const [sackReps, setSackReps] = useState<number>(12);
  const [sackSets, setSackSets] = useState<number>(1);

  // Pushups state
  const [pushupVar, setPushupVar] = useState<PushupVariation>('basic');
  const [pushupReps, setPushupReps] = useState<number>(10);
  const [dailySummaryReps, setDailySummaryReps] = useState<string>('100');

  // Squats, Dips, Pullups, Plank state
  const [squatReps, setSquatReps] = useState<number>(20);
  const [dipsReps, setDipsReps] = useState<number>(10);
  const [pullupsReps, setPullupsReps] = useState<number>(8);
  const [plankSec, setPlankSec] = useState<number>(60);
  const [plankRunning, setPlankRunning] = useState(false);
  const [plankElapsedSec, setPlankElapsedSec] = useState<number>(0);

  // Plank stopwatch tick
  useEffect(() => {
    if (!plankRunning) return;
    const id = window.setInterval(() => {
      setPlankElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [plankRunning]);

  // Rest timer tick
  const [nowTs, setNowTs] = useState<number>(() => Date.now());
  useEffect(() => {
    if (!state.restTimerEnd) return;
    const id = window.setInterval(() => {
      setNowTs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.restTimerEnd]);

  const remainingSec = state.restTimerEnd
    ? Math.max(0, Math.ceil((state.restTimerEnd - nowTs) / 1000))
    : 0;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const sackXpPreview = calcSackXp(sackWeight, sackReps, sackSets, sackExercise);
  const pushupXpPreview = calcPushupXp(pushupVar, pushupReps, 1);
  const squatXpPreview = calcSquatsXp(squatReps, 1);
  const dipsXpPreview = calcDipsXp(dipsReps, 1);
  const pullupsXpPreview = calcPullupsXp(pullupsReps, 1);
  const activePlankDuration = plankElapsedSec >= 10 ? plankElapsedSec : plankSec;
  const plankXpPreview = calcPlankXp(activePlankDuration, 1);

  const pushupGoal = state.profile.dailyPushupGoal || 120;
  const pushupPct = Math.min(100, Math.round((todaySummary.pushupsCount / pushupGoal) * 100));

  const getSackWeightHint = (kg: number) => {
    if (kg <= 15) return 'Лёгкий разминочный / для минимального порога';
    if (kg >= 25 && kg <= 30) return 'Комфортный рабочий вес (~12 повторений)';
    if (kg >= 31 && kg <= 39) return 'Стабильный силовой вес';
    if (kg >= 40) return 'Разовый максимум / пиковая нагрузка';
    return 'Промежуточный рабочий вес';
  };

  const handleDailySummarySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = parseInt(dailySummaryReps, 10);
    if (!Number.isNaN(n) && n >= 10 && n <= 400) {
      onAddWorkout('pushups', {
        variation: pushupVar,
        reps: n,
        sets: 1,
        customLabel: `Итог дня (${PUSHUP_VARIATIONS[pushupVar].shortLabel})`,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Potato Sack Builder */}
        <section className="lg:col-span-7 bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
                Мешок с картошкой
              </h2>
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
                {getSackWeightHint(sackWeight)}
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Тоннаж сегодня</div>
              <div className="font-mono-num text-lg font-bold text-zinc-900 dark:text-white">
                {todaySummary.sackTonnageKg.toLocaleString('ru-RU')} кг
              </div>
            </div>
          </div>

          {/* Exercise Selection */}
          <div>
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">
              Упражнение
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(SACK_EXERCISES) as SackExercise[]).map((exKey) => (
                <button
                  key={exKey}
                  type="button"
                  onClick={() => setSackExercise(exKey)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                    sackExercise === exKey
                      ? 'bg-zinc-900 dark:bg-white text-white dark:text-black'
                      : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-200/70 dark:border-zinc-800'
                  }`}
                >
                  {SACK_EXERCISES[exKey].shortLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Weight Presets + Slider */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Вес мешка (кг)
              </span>
              <span className="font-mono-num text-sm font-bold text-amber-700 dark:text-amber-400">
                {sackWeight} кг
              </span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {[10, 15, 25, 30, 35, 45].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => {
                    setSackWeight(w);
                    if (w === 45) setSackReps(1);
                    else if (w >= 25) setSackReps(12);
                    else setSackReps(20);
                  }}
                  className={`min-h-[44px] rounded-xl font-mono-num text-sm font-semibold border transition-colors ${
                    sackWeight === w
                      ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {w} кг
                </button>
              ))}
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSackWeight((v) => Math.max(5, v - 1))}
                aria-label="Уменьшить вес"
                className="min-w-[44px] min-h-[44px] rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                type="range"
                min={5}
                max={55}
                value={sackWeight}
                onChange={(e) => setSackWeight(Number(e.target.value))}
                className="flex-1 accent-amber-600"
              />
              <button
                type="button"
                onClick={() => setSackWeight((v) => Math.min(55, v + 1))}
                aria-label="Увеличить вес"
                className="min-w-[44px] min-h-[44px] rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Reps & Sets */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Повторения за подход
                </span>
                <span className="font-mono-num text-sm font-bold text-zinc-900 dark:text-white">
                  {sackReps}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[1, 5, 8, 12, 15, 20, 30].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSackReps(r)}
                    className={`min-h-[40px] px-3 rounded-lg font-mono-num text-xs font-semibold border transition-colors ${
                      sackReps === r
                        ? 'border-zinc-900 dark:border-white bg-zinc-900 dark:bg-white text-white dark:text-black'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Подходов сейчас
                </span>
                <span className="font-mono-num text-sm font-bold text-zinc-900 dark:text-white">
                  {sackSets}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSackSets(s)}
                    className={`flex-1 min-h-[40px] rounded-lg font-mono-num text-xs font-semibold border transition-colors ${
                      sackSets === s
                        ? 'border-zinc-900 dark:border-white bg-zinc-900 dark:bg-white text-white dark:text-black'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {s}×
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onAddWorkout('sack', {
                weightKg: sackWeight,
                reps: sackReps,
                sets: sackSets,
                exercise: sackExercise,
              })
            }
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm flex items-center justify-between transition-colors active:scale-[0.99]"
          >
            <span className="flex items-center gap-2">
              <Dumbbell className="w-4 h-4" />
              Записать: {SACK_EXERCISES[sackExercise].shortLabel} · {sackWeight} кг × {sackReps} ({sackSets} подх.)
            </span>
            <span className="font-mono-num">+{sackXpPreview} XP</span>
          </button>
        </section>

        {/* Pushups, Daily Summary & Rest Timer */}
        <section className="lg:col-span-5 bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
                Отжимания
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Подходами или общим итогом дня
              </p>
            </div>
            <div className="text-right">
              <div className="font-mono-num text-lg font-bold text-zinc-900 dark:text-white">
                {todaySummary.pushupsCount} / {pushupGoal}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">за сегодня</div>
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-zinc-100 dark:bg-zinc-900 overflow-hidden">
            <div
              className="h-full bg-zinc-900 dark:bg-white transition-all duration-300"
              style={{ width: `${pushupPct}%` }}
            />
          </div>

          {/* Variation selector */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Вариация
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(Object.keys(PUSHUP_VARIATIONS) as PushupVariation[]).map((v) => {
                const info = PUSHUP_VARIATIONS[v];
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => {
                      setPushupVar(v);
                      setPushupReps(info.defaultReps);
                    }}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-left border transition-colors ${
                      pushupVar === v
                        ? 'border-zinc-900 dark:border-white bg-zinc-900 dark:bg-white text-white dark:text-black'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-zinc-800 dark:text-zinc-200'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{info.shortLabel}</div>
                    <div
                      className={`text-[10px] font-mono-num ${
                        pushupVar === v ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-500'
                      }`}
                    >
                      ×{info.xpPerRep.toFixed(1)} XP/повт
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {PUSHUP_VARIATIONS[pushupVar].note}
            </p>
          </div>

          {/* Single Set Reps */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Повторений в подходе
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPushupReps((v) => Math.max(1, v - 1))}
                  className="min-w-[36px] min-h-[36px] rounded-lg border border-zinc-200 dark:border-zinc-800 flex items-center justify-center"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono-num text-base font-bold w-8 text-center">
                  {pushupReps}
                </span>
                <button
                  type="button"
                  onClick={() => setPushupReps((v) => Math.min(100, v + 1))}
                  className="min-w-[36px] min-h-[36px] rounded-lg border border-zinc-200 dark:border-zinc-800 flex items-center justify-center"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[5, 6, 10, 12, 15, 20, 30].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setPushupReps(r)}
                  className={`min-h-[40px] px-3 rounded-lg font-mono-num text-xs font-semibold border transition-colors ${
                    pushupReps === r
                      ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onAddWorkout('pushups', {
                variation: pushupVar,
                reps: pushupReps,
              })
            }
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-zinc-900 dark:bg-white hover:opacity-90 text-white dark:text-black font-semibold text-sm flex items-center justify-between transition-opacity active:scale-[0.99]"
          >
            <span>Записать: {PUSHUP_VARIATIONS[pushupVar].shortLabel} × {pushupReps}</span>
            <span className="font-mono-num">+{pushupXpPreview} XP</span>
          </button>

          {/* Daily Summary Quick Log (for scattered sessions) */}
          <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800/80 space-y-2.5">
            <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Быстрый итог дня (если делал с паузами и забыл записывать)
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[50, 100, 150].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() =>
                    onAddWorkout('pushups', {
                      variation: pushupVar,
                      reps: val,
                      sets: 1,
                      customLabel: `Итог дня (${PUSHUP_VARIATIONS[pushupVar].shortLabel})`,
                    })
                  }
                  className="min-h-[40px] rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black hover:border-zinc-400 dark:hover:border-zinc-600 font-mono-num text-xs font-semibold"
                >
                  +{val} повт.
                </button>
              ))}
            </div>
            <form onSubmit={handleDailySummarySubmit} className="flex gap-2">
              <input
                type="number"
                min={10}
                max={400}
                value={dailySummaryReps}
                onChange={(e) => setDailySummaryReps(e.target.value)}
                className="w-24 min-h-[40px] px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black font-mono-num text-xs"
              />
              <button
                type="submit"
                className="flex-1 min-h-[40px] px-3 rounded-lg bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Записать свой итог ({PUSHUP_VARIATIONS[pushupVar].shortLabel})
              </button>
            </form>
          </div>

          {/* Rest & Recovery Timer */}
          <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800/80">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Таймер паузы / восстановления
              </span>
              {remainingSec > 0 && (
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-sm font-bold text-amber-700 dark:text-amber-400">
                    {formatTimer(remainingSec)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSetRestTimer(null)}
                    aria-label="Сбросить таймер"
                    className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: '2 мин', sec: 120 },
                { label: '5 мин', sec: 300 },
                { label: '30 мин', sec: 1800 },
                { label: '45 мин', sec: 2700 },
              ].map((t) => (
                <button
                  key={t.sec}
                  type="button"
                  onClick={() => onSetRestTimer(Date.now() + t.sec * 1000)}
                  className="min-h-[38px] rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-xs font-mono-num font-medium text-zinc-800 dark:text-zinc-200 transition-colors"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Dips, Pullups & Plank */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
              Брусья и подтягивания
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              База для ширины плеч, спины и трицепса
            </p>
          </div>

          {/* Dips */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Брусья
              </span>
              <span className="font-mono-num text-xs text-zinc-500 dark:text-zinc-400">
                Сегодня: <strong className="text-zinc-900 dark:text-white">{todaySummary.dipsCount}</strong>
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[5, 8, 10, 12, 15, 20].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setDipsReps(r)}
                  className={`min-h-[40px] px-3 rounded-lg font-mono-num text-xs font-semibold border transition-colors ${
                    dipsReps === r
                      ? 'border-zinc-900 dark:border-white bg-zinc-900 dark:bg-white text-white dark:text-black'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onAddWorkout('dips', { reps: dipsReps })}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black font-semibold text-xs sm:text-sm flex items-center justify-between hover:opacity-90 transition-opacity"
            >
              <span>Записать брусья × {dipsReps}</span>
              <span className="font-mono-num">+{dipsXpPreview} XP</span>
            </button>
          </div>

          <div className="h-px bg-zinc-100 dark:bg-zinc-800" />

          {/* Pullups */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Подтягивания
              </span>
              <span className="font-mono-num text-xs text-zinc-500 dark:text-zinc-400">
                Сегодня: <strong className="text-zinc-900 dark:text-white">{todaySummary.pullupsCount}</strong>
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[3, 5, 8, 10, 12, 15].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setPullupsReps(r)}
                  className={`min-h-[40px] px-3 rounded-lg font-mono-num text-xs font-semibold border transition-colors ${
                    pullupsReps === r
                      ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onAddWorkout('pullups', { reps: pullupsReps })}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs sm:text-sm flex items-center justify-between transition-colors"
            >
              <span>Записать подтягивания × {pullupsReps}</span>
              <span className="font-mono-num">+{pullupsXpPreview} XP</span>
            </button>
          </div>
        </section>

        {/* Plank with timer & duration */}
        <section className="lg:col-span-6 bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
                Планка (удержание)
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Засеки секундомер в подходе или выбери время вручную
              </p>
            </div>
            <div className="text-right">
              <div className="font-mono-num text-lg font-bold text-zinc-900 dark:text-white">
                {todaySummary.plankSec > 0 ? formatDurationRu(todaySummary.plankSec) : '0 сек'}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">за сегодня</div>
            </div>
          </div>

          {/* Live Stopwatch */}
          <div className="p-4 rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                <Timer className="w-3.5 h-3.5" /> Секундомер планки
              </div>
              <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                {formatTimer(plankElapsedSec)}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPlankRunning((v) => !v)}
                className="min-h-[40px] px-3.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black text-xs font-semibold flex items-center gap-1.5"
              >
                {plankRunning ? (
                  <>
                    <Pause className="w-3.5 h-3.5" /> Пауза
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" /> Старт
                  </>
                )}
              </button>
              {plankElapsedSec > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setPlankRunning(false);
                    setPlankElapsedSec(0);
                  }}
                  aria-label="Сбросить секундомер"
                  className="min-w-[40px] min-h-[40px] rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                >
                  <Square className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Presets */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Или готовое время (сек)
              </span>
              <span className="font-mono-num text-xs font-bold text-zinc-900 dark:text-white">
                {formatDurationRu(plankSec)}
              </span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {[
                { sec: 30, label: '30с' },
                { sec: 45, label: '45с' },
                { sec: 60, label: '1м' },
                { sec: 90, label: '1.5м' },
                { sec: 120, label: '2м' },
                { sec: 180, label: '3м' },
              ].map((p) => (
                <button
                  key={p.sec}
                  type="button"
                  onClick={() => {
                    setPlankRunning(false);
                    setPlankElapsedSec(0);
                    setPlankSec(p.sec);
                  }}
                  className={`min-h-[40px] rounded-lg font-mono-num text-xs font-semibold border transition-colors ${
                    plankElapsedSec < 10 && plankSec === p.sec
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="number"
              min={10}
              max={600}
              step={5}
              value={plankSec}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                if (!Number.isNaN(val)) {
                  setPlankElapsedSec(0);
                  setPlankRunning(false);
                  setPlankSec(Math.max(10, Math.min(600, val)));
                }
              }}
              aria-label="Время планки в секундах"
              className="w-24 min-h-[44px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black font-mono-num text-sm"
            />
            <button
              type="button"
              onClick={() => {
                const dur = plankElapsedSec >= 10 ? plankElapsedSec : plankSec;
                onAddWorkout('plank', { reps: 1, durationSec: dur });
                setPlankRunning(false);
                setPlankElapsedSec(0);
              }}
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs sm:text-sm flex items-center justify-between transition-colors"
            >
              <span>Записать планку ({formatDurationRu(activePlankDuration)})</span>
              <span className="font-mono-num">+{plankXpPreview} XP</span>
            </button>
          </div>
        </section>
      </div>

      {/* Legs: Squats */}
      <section className="bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-zinc-900 dark:text-white">
              Ноги: Приседания без веса
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Чтобы ноги не сохли и держали каркас — без изматывающего бега на голодный желудок
            </p>
          </div>
          <div className="font-mono-num text-lg font-bold text-sky-700 dark:text-sky-400">
            {todaySummary.squatsCount} повт. сегодня
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex flex-wrap gap-2">
            {[15, 20, 25, 30, 40].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setSquatReps(r)}
                className={`min-h-[44px] px-4 rounded-xl font-mono-num text-sm font-semibold border transition-colors ${
                  squatReps === r
                    ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/30 text-sky-800 dark:text-sky-300'
                    : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onAddWorkout('squats', { reps: squatReps })}
            className="sm:ml-auto min-h-[48px] px-5 py-3 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-semibold text-sm flex items-center justify-between gap-6 transition-colors active:scale-[0.99]"
          >
            <span>Записать приседания × {squatReps}</span>
            <span className="font-mono-num">+{squatXpPreview} XP</span>
          </button>
        </div>

        <div className="flex items-start gap-2.5 pt-1 text-xs text-zinc-500 dark:text-zinc-400">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-zinc-400" />
          <span>
            Правило безопасности: 2–3 минуты разминки суставов, и не начинай тяжёлые подходы натощак или после жёсткого недосыпа.
          </span>
        </div>
      </section>
    </div>
  );
};
