import React, { useState } from 'react';
import { CheckCircle2, Plus, Scale, Trash2, Utensils } from 'lucide-react';
import { AppState, MealType } from '../types';
import {
  DaySummary,
  FORM_MARKERS,
  MEAL_PRESETS,
  formatRuDate,
  getDailyFuelStatus,
  getScaleFreeMassIndex,
  getTodayStr,
} from '../engine/rpg';

interface NutritionViewProps {
  state: AppState;
  todaySummary: DaySummary;
  onAddMeal: (type: MealType) => void;
  onAddFormCheck: (tag: string, note?: string) => void;
  onDeleteFormCheck: (id: string) => void;
  onLogWeight: (weightKg: number, note?: string) => void;
  onDeleteWeight: (id: string) => void;
}

export const NutritionView: React.FC<NutritionViewProps> = ({
  state,
  todaySummary,
  onAddMeal,
  onAddFormCheck,
  onDeleteFormCheck,
  onLogWeight,
  onDeleteWeight,
}) => {
  const todayStr = getTodayStr();
  const massIndex = getScaleFreeMassIndex(state, todayStr);
  const fuel = getDailyFuelStatus(state, todayStr);

  const [showScaleBox, setShowScaleBox] = useState(false);
  const [weightVal, setWeightVal] = useState<string>(String(state.profile.currentWeightKg));
  const [weightNote, setWeightNote] = useState<string>('');
  const [customFormNote, setCustomFormNote] = useState<string>('');

  const handleWeightSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(weightVal.replace(',', '.'));
    if (!Number.isNaN(num) && num >= 30 && num <= 180) {
      onLogWeight(Number(num.toFixed(1)), weightNote.trim() || undefined);
      setWeightNote('');
      setShowScaleBox(false);
    }
  };

  const recentFormChecks = [...state.formChecks].reverse().slice(0, 8);
  const sortedWeights = [...state.weights].sort((a, b) => a.date.localeCompare(b.date));
  const recentWeights = [...sortedWeights].reverse().slice(0, 6);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Dense Meal Tracker */}
      <section className="lg:col-span-7 bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
              Счётчик плотного питания
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              Простые бюджетные блюда для набора массы и энергии
            </p>
          </div>
          <div className="text-right">
            <div className="font-mono-num text-xl font-bold text-emerald-700 dark:text-emerald-400">
              {todaySummary.denseMeals} / 3
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400">плотных за день</div>
          </div>
        </div>

        {/* Daily Fuel Gauge */}
        <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200/80 dark:border-zinc-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              Топливо дня:{' '}
              <span
                className={
                  fuel.zone === 'surplus'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : fuel.zone === 'hold'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-rose-600 dark:text-rose-400'
                }
              >
                {fuel.label}
              </span>
            </span>
            <span className="font-mono-num text-zinc-500 dark:text-zinc-400">{fuel.score}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-zinc-200 dark:bg-zinc-900 overflow-hidden">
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
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{fuel.hint}</p>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
          {MEAL_PRESETS.map((preset) => (
            <div
              key={preset.type}
              className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Utensils
                    className={`w-4 h-4 shrink-0 ${
                      preset.isDense
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-zinc-400'
                    }`}
                  />
                  <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {preset.label}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 pl-6">
                  {preset.hint}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onAddMeal(preset.type)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold shrink-0 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                  preset.isDense
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="font-mono-num">+{preset.xp} XP</span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Right: Scale-Free Mass Progress + Optional Occasional Weigh-in */}
      <section className="lg:col-span-5 bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
              Набор массы без весов
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Ориентир по регулярности стола, рабочим весам мешка и ощущениям формы
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className="font-mono-num text-2xl font-bold text-emerald-700 dark:text-emerald-400">
              {massIndex.score}%
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400">индекс набора</div>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200/80 dark:border-zinc-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">{massIndex.label}</span>
            <span className="font-mono-num text-zinc-500 dark:text-zinc-400">за 14 дней</span>
          </div>
          <div className="h-2 w-full rounded-full bg-zinc-200 dark:bg-zinc-900 overflow-hidden">
            <div
              className="h-full bg-emerald-600 dark:bg-emerald-400 transition-all duration-300"
              style={{ width: `${massIndex.score}%` }}
            />
          </div>
          <div className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center justify-between pt-1">
            <span>Плотных приёмов: <strong className="font-mono-num text-zinc-800 dark:text-zinc-200">{massIndex.denseLast14Days}</strong></span>
            <span>Пик мешка: <strong className="font-mono-num text-zinc-800 dark:text-zinc-200">{massIndex.maxSackRecent} кг</strong></span>
          </div>
        </div>

        {/* Scale-free subjective form markers */}
        <div className="space-y-2.5">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Отметить реальный прогресс формы (+15 XP)
          </div>
          <div className="flex flex-wrap gap-2">
            {FORM_MARKERS.map((marker) => (
              <button
                key={marker}
                type="button"
                onClick={() => onAddFormCheck(marker)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black hover:border-zinc-400 dark:hover:border-zinc-600 text-xs font-medium text-zinc-800 dark:text-zinc-200 text-left transition-colors"
              >
                + {marker}
              </button>
            ))}
          </div>

          <div className="flex gap-2 pt-1">
            <input
              type="text"
              placeholder="Своя заметка о форме или энергии..."
              value={customFormNote}
              onChange={(e) => setCustomFormNote(e.target.value)}
              className="flex-1 min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            <button
              type="button"
              disabled={!customFormNote.trim()}
              onClick={() => {
                onAddFormCheck(customFormNote.trim());
                setCustomFormNote('');
              }}
              className="min-h-[42px] px-4 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black text-xs font-semibold disabled:opacity-40"
            >
              Записать
            </button>
          </div>
        </div>

        {/* Recent form checks */}
        {recentFormChecks.length > 0 && (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80 max-h-44 overflow-y-auto">
            {recentFormChecks.map((fc) => (
              <div key={fc.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-zinc-800 dark:text-zinc-200 truncate">{fc.tag}</span>
                  <span className="text-zinc-400 shrink-0">· {formatRuDate(fc.date)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteFormCheck(fc.id)}
                  aria-label="Удалить отметку"
                  className="p-1.5 text-zinc-400 hover:text-rose-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Occasional Weigh-in (Optional when scales are available) */}
        <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800/80 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Случайное взвешивание (если нашлись весы)
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Последний ориентир: <span className="font-mono-num font-semibold">{state.profile.currentWeightKg.toFixed(1)} кг</span> (старт {state.profile.startWeightKg} кг)
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowScaleBox((v) => !v)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-900"
            >
              {showScaleBox ? 'Скрыть' : 'Ввести кг'}
            </button>
          </div>

          {showScaleBox && (
            <form onSubmit={handleWeightSubmit} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="0.1"
                  min="30"
                  max="180"
                  value={weightVal}
                  onChange={(e) => setWeightVal(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black font-mono-num text-sm"
                />
                <input
                  type="text"
                  placeholder="Где взвесился"
                  value={weightNote}
                  onChange={(e) => setWeightNote(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Scale className="w-3.5 h-3.5" /> Сохранить вес (+15 XP)
              </button>
            </form>
          )}

          {recentWeights.length > 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
              {recentWeights.map((w) => (
                <span key={w.id} className="inline-flex items-center gap-1">
                  <strong className="font-mono-num text-zinc-800 dark:text-zinc-200">
                    {w.weightKg.toFixed(1)} кг
                  </strong>
                  <span>({formatRuDate(w.date)})</span>
                  {state.weights.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteWeight(w.id)}
                      aria-label="Удалить замер"
                      className="text-zinc-400 hover:text-rose-500"
                    >
                      ×
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
