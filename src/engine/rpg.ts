import {
  AppState,
  DailyArchetype,
  DayMode,
  LevelProgress,
  MealEntry,
  MealType,
  PushupVariation,
  QuestItem,
  RankInfo,
  SackExercise,
  WorkoutCategory,
  WorkoutEntry,
} from '../types';

export const STORAGE_KEY = 'opora_rpg_tracker_v1';

// Extended Rank Ladder up to Level 75+ (infinite level growth continues beyond)
export const RANKS: RankInfo[] = [
  {
    level: 1,
    minLevel: 1,
    title: 'Новобранец',
    subtitle: 'Закладываешь базу и привычку есть плотно',
    colorClass: 'text-zinc-600 dark:text-zinc-300',
  },
  {
    level: 2,
    minLevel: 3,
    title: 'Стойкий',
    subtitle: 'Держишь ритм без обнулений и срывов',
    colorClass: 'text-emerald-700 dark:text-emerald-400',
  },
  {
    level: 3,
    minLevel: 6,
    title: 'Крепыш',
    subtitle: 'Рабочий вес мешка 25–30 кг и стабильный стол',
    colorClass: 'text-amber-700 dark:text-amber-400',
  },
  {
    level: 4,
    minLevel: 10,
    title: 'Тяжеловес двора',
    subtitle: 'Уверенные 35 кг, сложные отжимания и крепкие ноги',
    colorClass: 'text-orange-700 dark:text-orange-400',
  },
  {
    level: 5,
    minLevel: 15,
    title: 'Железный каркас',
    subtitle: 'Устойчивый набор массы и контроль нагрузки',
    colorClass: 'text-sky-700 dark:text-sky-400',
  },
  {
    level: 6,
    minLevel: 22,
    title: 'Силовой резерв',
    subtitle: 'Высокий дневной объём без перегорания',
    colorClass: 'text-indigo-700 dark:text-indigo-400',
  },
  {
    level: 7,
    minLevel: 30,
    title: 'Сталь и масса',
    subtitle: 'Месяцы системной дисциплины и роста веса',
    colorClass: 'text-teal-700 dark:text-teal-400',
  },
  {
    level: 8,
    minLevel: 42,
    title: 'Титан базы',
    subtitle: 'Постоянная прогрессия в тяжёлых подходах',
    colorClass: 'text-rose-700 dark:text-rose-400',
  },
  {
    level: 9,
    minLevel: 58,
    title: 'Несокрушимый',
    subtitle: 'Привычка стала частью характера',
    colorClass: 'text-amber-600 dark:text-amber-300',
  },
  {
    level: 10,
    minLevel: 75,
    title: 'Легенда дисциплины',
    subtitle: 'Высший ранг домашней школы массы и силы',
    colorClass: 'text-zinc-900 dark:text-white',
  },
];

export interface MealPreset {
  type: MealType;
  label: string;
  shortLabel: string;
  hint: string;
  xp: number;
  isDense: boolean;
}

export const MEAL_PRESETS: MealPreset[] = [
  {
    type: 'dense_eggs',
    label: '3 яйца + картошка / макароны',
    shortLabel: '3 яйца + гарнир',
    hint: 'Плотная база: белок + сложные углеводы',
    xp: 40,
    isDense: true,
  },
  {
    type: 'dense_dinner',
    label: 'Сытный домашний обед / ужин',
    shortLabel: 'Сытный обед',
    hint: 'Крупа или картошка + мясо, рыба, печень или курица',
    xp: 45,
    isDense: true,
  },
  {
    type: 'dense_cottage',
    label: 'Творог со сметаной / бананом',
    shortLabel: 'Творог + банан',
    hint: 'Долгий белок и мягкий добор калорий',
    xp: 35,
    isDense: true,
  },
  {
    type: 'dense_porridge',
    label: 'Гречка / овсянка с маслом и яйцом',
    shortLabel: 'Каша + масло',
    hint: 'Дешёвый и очень сытный заряд энергии на пары',
    xp: 35,
    isDense: true,
  },
  {
    type: 'dense_pasta_cheese',
    label: 'Макароны с сыром / жареным яйцом',
    shortLabel: 'Макароны + сыр',
    hint: 'Быстрое бюджетное блюдо с высокой калорийностью',
    xp: 36,
    isDense: true,
  },
  {
    type: 'dense_bread_milk',
    label: 'Бутерброды с маслом/сыром + кефир / молоко',
    shortLabel: 'Бутер + молоко',
    hint: 'Простой вечерний или учебный добор массы',
    xp: 28,
    isDense: true,
  },
  {
    type: 'dense_snack',
    label: 'Плотный перекус (банан, орехи, йогурт)',
    shortLabel: 'Плотный перекус',
    hint: 'Между парами и подходами, чтобы не падать натощак',
    xp: 22,
    isDense: true,
  },
  {
    type: 'light_meal',
    label: 'Лёгкий перекус / суп / лапша Б/П',
    shortLabel: 'Лёгкое / Б/П',
    hint: 'Засчитывается честно, но даёт минимум XP без плотной базы',
    xp: 10,
    isDense: false,
  },
];

export const PUSHUP_VARIATIONS: Record<
  PushupVariation,
  { label: string; shortLabel: string; defaultReps: number; xpPerRep: number; note: string }
> = {
  basic: {
    label: 'Базовые отжимания',
    shortLabel: 'Базовые',
    defaultReps: 10,
    xpPerRep: 1.4,
    note: 'Комфортный объём и основа выносливости',
  },
  sphinx: {
    label: 'Отжимания «Сфинкс»',
    shortLabel: 'Сфинксы',
    defaultReps: 8,
    xpPerRep: 2.0,
    note: 'Акцент на трицепс и предплечья',
  },
  knuckle: {
    label: 'На кулаках',
    shortLabel: 'На кулаках',
    defaultReps: 5,
    xpPerRep: 2.4,
    note: 'Укрепление кистей и жёсткий упор',
  },
  russian: {
    label: 'Русские отжимания',
    shortLabel: 'Русские',
    defaultReps: 5,
    xpPerRep: 2.6,
    note: 'Мощный переход с предплечий на ладони',
  },
  archer: {
    label: 'Отжимания «Лучник»',
    shortLabel: 'Лучники',
    defaultReps: 6,
    xpPerRep: 2.8,
    note: 'Повышенная силовая нагрузка на одну руку',
  },
};

export const SACK_EXERCISES: Record<
  SackExercise,
  { label: string; shortLabel: string; multiplier: number }
> = {
  squats: { label: 'Приседания с мешком', shortLabel: 'Присед с мешком', multiplier: 1.15 },
  row: { label: 'Тяга мешка к поясу', shortLabel: 'Тяга к поясу', multiplier: 1.05 },
  deadlift: { label: 'Становая / подъём с пола', shortLabel: 'Становая', multiplier: 1.1 },
  press: { label: 'Подъём на грудь / жим', shortLabel: 'Жим / подъём', multiplier: 1.2 },
  carry: { label: 'Вышагивания / удержание', shortLabel: 'Удержание', multiplier: 1.0 },
};

export const FORM_MARKERS = [
  'Плечи и грудь стали плотнее',
  'Рабочий мешок даётся легче',
  'Стабильный аппетит весь день',
  'Выше выносливость без одышки',
  'Одежда сидит плотнее в рукавах',
];

export function getTodayStr(dateObj = new Date()): string {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isSundayStr(dateStr: string): boolean {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).getDay() === 0;
}

export function shiftDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return getTodayStr(dt);
}

export function getWeekStartStr(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diffToMon);
  return getTodayStr(dt);
}

export function formatRuDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

export function createInitialState(): AppState {
  const today = getTodayStr();
  return {
    version: 2,
    profile: {
      name: 'Атлет',
      heightCm: 167,
      startWeightKg: 45,
      currentWeightKg: 46,
      targetWeightKg: 52,
      theme: 'dark',
      soundEnabled: true,
      dailyPushupGoal: 120,
    },
    meals: [],
    workouts: [],
    weights: [
      {
        id: 'w-init',
        date: today,
        weightKg: 46,
        note: 'Ориентир старта (без домашних весов)',
      },
    ],
    formChecks: [],
    days: {},
    claimedQuests: {},
    bonusXp: 0,
    shieldsAvailable: 1,
    shieldMilestonesClaimed: 0,
    restTimerEnd: null,
    githubSync: {
      token: '',
      oporaGistId: '',
      lastOporaSyncAt: null,
      autoSyncOporaGist: true,
      habitSourceType: 'gist',
      habitGistId: '',
      habitRepo: '',
      habitFilePath: 'data.json',
      habitBranch: 'main',
      lastHabitSyncAt: null,
    },
    telegram: {
      botToken: '',
      chatId: '',
      autoPushMilestones: false,
      lastSentAt: null,
    },
    habitData: null,
  };
}

const DEFAULT_HABIT_LABELS: Record<string, { name: string; emoji: string; group: string }> = {
  h1: { name: 'Push-ups 30 | Squats 2x15', emoji: '💪', group: 'morning' },
  h2: { name: 'Goggins: 5 pages', emoji: '📖', group: 'evening' },
  h3: { name: 'In bed by 23:30', emoji: '😴', group: 'evening' },
  h4: { name: 'No phone first 15 min', emoji: '📵', group: 'morning' },
  h8: { name: '3 solid meals', emoji: '🍽️', group: 'day' },
  h9: { name: 'Shower (5 min + audio)', emoji: '🚿', group: 'morning' },
  h11: { name: 'Water 1.5L+', emoji: '💧', group: 'day' },
};

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const base = createInitialState();
    const validHabitData =
      parsed.habitData &&
      Array.isArray(parsed.habitData.habits) &&
      !parsed.habitData.habits.some((h) => /^(h|c|m|s):/.test(h.name || h.id))
        ? {
            ...parsed.habitData,
            habits: parsed.habitData.habits.map((h) => {
              const preset = h.name === h.id ? DEFAULT_HABIT_LABELS[h.id] : undefined;
              return preset
                ? {
                    ...h,
                    name: preset.name,
                    emoji: h.emoji || preset.emoji,
                    group: h.group || preset.group,
                  }
                : h;
            }),
          }
        : null;
    return {
      ...base,
      ...parsed,
      profile: {
        ...base.profile,
        ...(parsed.profile || {}),
      },
      meals: Array.isArray(parsed.meals) ? parsed.meals : [],
      workouts: Array.isArray(parsed.workouts) ? parsed.workouts : [],
      weights: Array.isArray(parsed.weights) && parsed.weights.length > 0 ? parsed.weights : base.weights,
      formChecks: Array.isArray(parsed.formChecks) ? parsed.formChecks : [],
      days: parsed.days || {},
      claimedQuests: parsed.claimedQuests || {},
      githubSync: {
        ...base.githubSync,
        ...(parsed.githubSync || {}),
      },
      telegram: {
        botToken: '',
        chatId: '',
        autoPushMilestones: false,
        lastSentAt: null,
        ...(parsed.telegram || {}),
      },
      habitData: validHabitData,
    };
  } catch {
    return createInitialState();
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function calcSackXp(weightKg: number, reps: number, sets: number, exercise: SackExercise): number {
  const effectiveReps = Math.min(reps, 35) + Math.max(0, reps - 35) * 0.3;
  const basePerSet = (weightKg * effectiveReps) / 14;
  const weightBonus = (weightKg >= 25 ? 8 : 0) + (weightKg >= 35 ? 8 : 0) + (weightKg >= 45 ? 12 : 0);
  const mult = SACK_EXERCISES[exercise]?.multiplier ?? 1;
  return Math.max(8, Math.round((basePerSet + weightBonus) * mult * sets));
}

export function calcPushupXp(variation: PushupVariation, reps: number, sets: number): number {
  const mult = PUSHUP_VARIATIONS[variation]?.xpPerRep ?? 1.4;
  const effectiveReps = Math.min(reps, 45) + Math.max(0, reps - 45) * 0.4;
  return Math.max(6, Math.round(effectiveReps * mult * sets));
}

export function calcSquatsXp(reps: number, sets: number): number {
  const effectiveReps = Math.min(reps, 50) + Math.max(0, reps - 50) * 0.35;
  return Math.max(8, Math.round(effectiveReps * 1.1 * sets));
}

export function calcDipsXp(reps: number, sets: number): number {
  const effectiveReps = Math.min(reps, 35) + Math.max(0, reps - 35) * 0.4;
  return Math.max(8, Math.round(effectiveReps * 2.2 * sets));
}

export function calcPullupsXp(reps: number, sets: number): number {
  const effectiveReps = Math.min(reps, 25) + Math.max(0, reps - 25) * 0.5;
  return Math.max(10, Math.round(effectiveReps * 3.0 * sets));
}

export function calcPlankXp(durationSec: number, sets: number): number {
  const effectiveSec = Math.min(durationSec, 240) + Math.max(0, durationSec - 240) * 0.4;
  return Math.max(8, Math.round(effectiveSec * 0.35 * sets));
}

export function formatDurationRu(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  if (sec < 60) return `${sec} сек`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s === 0 ? `${m} мин` : `${m}м ${s}с`;
}

export function xpRequiredForLevel(level: number): number {
  return 140 + (level - 1) * 70;
}

export function getLevelProgress(totalXp: number): LevelProgress {
  let level = 1;
  let remaining = Math.max(0, totalXp);
  while (remaining >= xpRequiredForLevel(level)) {
    remaining -= xpRequiredForLevel(level);
    level += 1;
  }
  const nextLevelXp = xpRequiredForLevel(level);
  const progressPercent = Math.min(100, Math.round((remaining / nextLevelXp) * 100));

  let rank = RANKS[0];
  let nextRank: RankInfo | null = null;
  for (let i = 0; i < RANKS.length; i++) {
    if (level >= RANKS[i].minLevel) {
      rank = RANKS[i];
      nextRank = RANKS[i + 1] ?? null;
    }
  }

  return {
    level,
    totalXp,
    currentLevelXp: remaining,
    nextLevelXp,
    progressPercent,
    rank,
    nextRank,
  };
}

export function getHabitGameEffects(state: AppState, todayStr = getTodayStr()): {
  connected: boolean;
  totalChecks: number;
  veteranXp: number;
  doneToday: number;
  doneYesterday: number;
  totalHabits: number;
  disciplineMultiplierActive: boolean;
  sleepHoursLatest: number | null;
} {
  const hd = state.habitData;
  if (!hd) {
    return {
      connected: false,
      totalChecks: 0,
      veteranXp: 0,
      doneToday: 0,
      doneYesterday: 0,
      totalHabits: 0,
      disciplineMultiplierActive: false,
      sleepHoursLatest: null,
    };
  }

  const yesterdayStr = shiftDateStr(todayStr, -1);
  const totalHabits = hd.habits.length;
  const doneToday = hd.dayCompletionMap[todayStr]?.done ?? 0;
  const doneYesterday = hd.dayCompletionMap[yesterdayStr]?.done ?? 0;
  const totalChecks = hd.totalChecksAllTime || 0;
  const veteranXp = totalChecks * 3;

  const threshold = Math.max(1, Math.ceil(totalHabits * 0.5));
  const disciplineMultiplierActive = doneToday >= threshold || doneYesterday >= threshold;

  let sleepHoursLatest: number | null = hd.sleepMap?.[todayStr] ?? hd.sleepMap?.[yesterdayStr] ?? null;
  if (sleepHoursLatest === null && hd.sleepMap) {
    const keys = Object.keys(hd.sleepMap).sort();
    if (keys.length > 0) sleepHoursLatest = hd.sleepMap[keys[keys.length - 1]];
  }

  return {
    connected: true,
    totalChecks,
    veteranXp,
    doneToday,
    doneYesterday,
    totalHabits,
    disciplineMultiplierActive,
    sleepHoursLatest,
  };
}

export function getTotalXp(state: AppState): number {
  const effects = getHabitGameEffects(state);
  const mult = effects.disciplineMultiplierActive ? 1.15 : 1;
  const mealXp = Math.round(state.meals.reduce((sum, m) => sum + m.xp, 0) * mult);
  const workoutXp = Math.round(state.workouts.reduce((sum, w) => sum + w.xp, 0) * mult);
  const questXp = Object.values(state.claimedQuests).reduce((sum, v) => sum + v, 0);
  return mealXp + workoutXp + questXp + (state.bonusXp || 0) + effects.veteranXp;
}

export function getDayMode(state: AppState, dateStr: string): DayMode {
  if (state.days[dateStr]?.mode) {
    return state.days[dateStr].mode;
  }
  return isSundayStr(dateStr) ? 'rest' : 'standard';
}

export interface DaySummary {
  date: string;
  mode: DayMode;
  shieldUsed: boolean;
  xpEarned: number;
  denseMeals: number;
  totalMeals: number;
  workoutSets: number;
  pushupsCount: number;
  squatsCount: number;
  dipsCount: number;
  pullupsCount: number;
  plankSec: number;
  sackTonnageKg: number;
  standardMet: boolean;
  minimumMet: boolean;
  status: 'standard' | 'minimum' | 'rest' | 'shield' | 'empty';
}

export function getDaySummary(state: AppState, dateStr: string): DaySummary {
  const dayMeals = state.meals.filter((m) => m.date === dateStr);
  const dayWorkouts = state.workouts.filter((w) => w.date === dateStr);
  const mode = getDayMode(state, dateStr);
  const shieldUsed = Boolean(state.days[dateStr]?.shieldUsed);

  const xpEarned =
    dayMeals.reduce((s, m) => s + m.xp, 0) + dayWorkouts.reduce((s, w) => s + w.xp, 0);
  const denseMeals = dayMeals.filter((m) => m.isDense).length;
  const totalMeals = dayMeals.length;
  const workoutSets = dayWorkouts.reduce((s, w) => s + w.sets, 0);

  const pushupsCount = dayWorkouts
    .filter((w) => w.category === 'pushups')
    .reduce((s, w) => s + w.reps * w.sets, 0);

  const squatsCount = dayWorkouts
    .filter((w) => w.category === 'squats' || (w.category === 'sack' && w.exercise === 'squats'))
    .reduce((s, w) => s + w.reps * w.sets, 0);

  const dipsCount = dayWorkouts
    .filter((w) => w.category === 'dips')
    .reduce((s, w) => s + w.reps * w.sets, 0);

  const pullupsCount = dayWorkouts
    .filter((w) => w.category === 'pullups')
    .reduce((s, w) => s + w.reps * w.sets, 0);

  const plankSec = dayWorkouts
    .filter((w) => w.category === 'plank')
    .reduce((s, w) => s + (w.durationSec ?? w.reps) * w.sets, 0);

  const sackTonnageKg = dayWorkouts
    .filter((w) => w.category === 'sack')
    .reduce((s, w) => s + w.tonnageKg, 0);

  // Standard day: (2+ dense meals AND 1+ workout) OR 3+ dense meals OR 130+ XP
  const standardMet =
    (denseMeals >= 2 && workoutSets >= 1) || denseMeals >= 3 || xpEarned >= 130;

  // Minimum / Rest threshold: 1 dense meal OR 1 light workout set OR 20+ XP
  const minimumMet =
    denseMeals >= 1 || (workoutSets >= 1 && xpEarned >= 8) || xpEarned >= 20;

  let status: DaySummary['status'] = 'empty';
  if (mode === 'rest' && (minimumMet || standardMet)) {
    status = 'rest';
  } else if (standardMet) {
    status = 'standard';
  } else if (minimumMet) {
    status = 'minimum';
  } else if (shieldUsed) {
    status = 'shield';
  }

  return {
    date: dateStr,
    mode,
    shieldUsed,
    xpEarned,
    denseMeals,
    totalMeals,
    workoutSets,
    pushupsCount,
    squatsCount,
    dipsCount,
    pullupsCount,
    plankSec,
    sackTonnageKg,
    standardMet,
    minimumMet,
    status,
  };
}

export function getStreakInfo(state: AppState, todayStr = getTodayStr()): {
  currentStreak: number;
  bestStreak: number;
  totalActiveDays: number;
  todayClosed: boolean;
} {
  const allDates = new Set<string>();
  state.meals.forEach((m) => allDates.add(m.date));
  state.workouts.forEach((w) => allDates.add(w.date));
  Object.keys(state.days).forEach((d) => allDates.add(d));

  const todaySummary = getDaySummary(state, todayStr);
  const todayClosed = todaySummary.status !== 'empty';

  let currentStreak = 0;
  let cursor = todayClosed ? todayStr : shiftDateStr(todayStr, -1);

  for (let i = 0; i < 365; i++) {
    const s = getDaySummary(state, cursor);
    if (s.status !== 'empty') {
      currentStreak += 1;
      cursor = shiftDateStr(cursor, -1);
    } else {
      break;
    }
  }

  const sortedDates = Array.from(allDates).sort();
  let bestStreak = currentStreak;
  let totalActiveDays = 0;

  if (sortedDates.length > 0) {
    const first = sortedDates[0];
    let run = 0;
    let d = first;
    for (let i = 0; i < 400 && d <= todayStr; i++) {
      const s = getDaySummary(state, d);
      if (s.status !== 'empty') {
        totalActiveDays += 1;
        run += 1;
        if (run > bestStreak) bestStreak = run;
      } else {
        run = 0;
      }
      d = shiftDateStr(d, 1);
    }
  }

  return {
    currentStreak,
    bestStreak,
    totalActiveDays,
    todayClosed,
  };
}

export function getAttributes(state: AppState): {
  mass: number;
  strength: number;
  stamina: number;
  totalTonnageKg: number;
  totalPushups: number;
  totalDenseMeals: number;
  totalDips: number;
  totalPullups: number;
  totalPlankSec: number;
} {
  const totalDenseMeals = state.meals.filter((m) => m.isDense).length;
  const weightGainKg = Math.max(0, state.profile.currentWeightKg - state.profile.startWeightKg);

  const totalTonnageKg = state.workouts.reduce((sum, w) => sum + w.tonnageKg, 0);
  const totalPushups = state.workouts
    .filter((w) => w.category === 'pushups')
    .reduce((sum, w) => sum + w.reps * w.sets, 0);
  const totalSquats = state.workouts
    .filter((w) => w.category === 'squats' || (w.category === 'sack' && w.exercise === 'squats'))
    .reduce((sum, w) => sum + w.reps * w.sets, 0);
  const totalDips = state.workouts
    .filter((w) => w.category === 'dips')
    .reduce((sum, w) => sum + w.reps * w.sets, 0);
  const totalPullups = state.workouts
    .filter((w) => w.category === 'pullups')
    .reduce((sum, w) => sum + w.reps * w.sets, 0);
  const totalPlankSec = state.workouts
    .filter((w) => w.category === 'plank')
    .reduce((sum, w) => sum + (w.durationSec ?? w.reps) * w.sets, 0);

  const habitBoostMass = state.habitData
    ? Math.round(state.habitData.totalChecksAllTime / 12)
    : 0;
  const habitBoostStamina = state.habitData
    ? Math.round(state.habitData.totalChecksAllTime / 10)
    : 0;

  const mass = 10 + totalDenseMeals * 2 + Math.round(weightGainKg * 12) + state.formChecks.length + habitBoostMass;
  const strength = 10 + Math.round(totalTonnageKg / 250) + Math.round((totalDips + totalPullups * 1.5) / 18);
  const stamina = 10 + Math.round((totalPushups + totalSquats) / 35 + totalPlankSec / 120) + habitBoostStamina;

  return {
    mass,
    strength,
    stamina,
    totalTonnageKg,
    totalPushups,
    totalDenseMeals,
    totalDips,
    totalPullups,
    totalPlankSec,
  };
}

// Dynamic non-repetitive daily archetypes & challenges
const WEEKDAY_ARCHETYPES: Omit<DailyArchetype, 'isRestDay'>[] = [
  {
    key: 'power_sack',
    title: 'Силовой акцент: Мешок 25–35 кг',
    subtitle: 'Сегодня фокус на рабочий вес, а не бесконечные повторы',
    focusLabel: 'Сила',
    challengeId: 'ch_power_sack',
    challengeTitle: 'Вызов дня: Тяжёлый рабочий тоннаж',
    challengeDesc: 'Набери 500+ кг тоннажа с мешком (например, 2 подхода по 12×25 кг)',
    challengeXp: 45,
  },
  {
    key: 'pushup_tech',
    title: 'Техника отжиманий: Вариации',
    subtitle: 'Сфинксы, Лучники, На кулаках или Русские вместо обычной рутины',
    focusLabel: 'Каркас',
    challengeId: 'ch_pushup_tech',
    challengeTitle: 'Вызов дня: Разнообразие хвата',
    challengeDesc: 'Сделай подходы минимум в 2 разных вариациях отжиманий за сегодня',
    challengeXp: 40,
  },
  {
    key: 'surplus_feast',
    title: 'День плотного профицита',
    subtitle: 'Главный рост мышц и массы идёт из тарелки, не на голодный желудок',
    focusLabel: 'Масса',
    challengeId: 'ch_surplus_feast',
    challengeTitle: 'Вызов дня: Полный стол без фастфуда',
    challengeDesc: 'Закрой 3 плотных домашних приёма пищи без единого Б/П',
    challengeXp: 50,
  },
  {
    key: 'legs_foundation',
    title: 'Фундамент ног и осанки',
    subtitle: 'Укрепляем ноги приседаниями с мешком и без — никакого голодного бега',
    focusLabel: 'Ноги',
    challengeId: 'ch_legs_foundation',
    challengeTitle: 'Вызов дня: Крепкая опора',
    challengeDesc: 'Сделай 40+ приседаний за день (своим весом или с мешком)',
    challengeXp: 40,
  },
  {
    key: 'volume_ladder',
    title: 'Ритм объёма в перерывах',
    subtitle: 'Копим объём спокойными подходами с паузами 30–60 минут между делами',
    focusLabel: 'Объём',
    challengeId: 'ch_volume_ladder',
    challengeTitle: 'Вызов дня: Волна повторений',
    challengeDesc: 'Набери суммарно 60+ отжиманий за день без надрыва за раз',
    challengeXp: 45,
  },
  {
    key: 'heavy_peak',
    title: 'Проверка запаса прочности',
    subtitle: 'Короткая уверенная работа с 30–35 кг (или аккуратный сингл 45 кг при хорошем сне)',
    focusLabel: 'Пик',
    challengeId: 'ch_heavy_peak',
    challengeTitle: 'Вызов дня: Тяжёлый металл',
    challengeDesc: 'Выполни подход с мешком от 30 кг и выше (после разминки)',
    challengeXp: 45,
  },
];

const REST_ARCHETYPE: DailyArchetype = {
  key: 'sunday_rest',
  title: 'День восстановления и роста',
  subtitle: 'Тяжёлые подходы не нужны: мышцы растут в покое. Достаточно плотно поесть или сделать лёгкую разминку.',
  focusLabel: 'Восстановление',
  challengeId: 'ch_rest_recovery',
  challengeTitle: 'Вызов отдыха: Перезагрузка',
  challengeDesc: 'Поешь 2 раза плотно (или сделай 1 лёгкий подход) — серия сохранится автоматически',
  challengeXp: 35,
  isRestDay: true,
};

export function getDailyArchetype(state: AppState, dateStr = getTodayStr()): DailyArchetype {
  const mode = getDayMode(state, dateStr);
  if (mode === 'rest') {
    return REST_ARCHETYPE;
  }

  const reroll = state.days[dateStr]?.rerollCount || 0;
  const [y, m, d] = dateStr.split('-').map(Number);
  const seed = y * 31 + m * 12 + d + reroll;
  const pick = WEEKDAY_ARCHETYPES[Math.abs(seed) % WEEKDAY_ARCHETYPES.length];
  return { ...pick, isRestDay: false };
}

export function getScaleFreeMassIndex(state: AppState, todayStr = getTodayStr()): {
  score: number;
  label: string;
  denseLast14Days: number;
  maxSackRecent: number;
} {
  const cutoff = shiftDateStr(todayStr, -13);
  const recentMeals = state.meals.filter((m) => m.date >= cutoff && m.isDense).length;
  const recentWorkouts = state.workouts.filter((w) => w.date >= cutoff);
  const maxSackRecent = recentWorkouts
    .filter((w) => w.category === 'sack')
    .reduce((mx, w) => Math.max(mx, w.weightKg ?? 0), 0);
  const recentFormChecks = state.formChecks.filter((f) => f.date >= cutoff).length;

  const score = Math.min(
    100,
    Math.round(recentMeals * 2.2 + recentWorkouts.length * 1.8 + recentFormChecks * 6)
  );
  let label = 'Начальный разгон';
  if (score >= 75) label = 'Устойчивый набор массы';
  else if (score >= 45) label = 'Хороший профицит и тонус';
  else if (score >= 20) label = 'Вход в ритм';

  return {
    score,
    label,
    denseLast14Days: recentMeals,
    maxSackRecent,
  };
}

export function getMonthEndProtection(dateStr = getTodayStr()): {
  active: boolean;
  dayOfMonth: number;
  daysInMonth: number;
  daysLeft: number;
} {
  const [y, m, d] = dateStr.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  return {
    active: d >= 24,
    dayOfMonth: d,
    daysInMonth,
    daysLeft: Math.max(0, daysInMonth - d),
  };
}

export function getDailyFuelStatus(state: AppState, dateStr = getTodayStr()): {
  score: number;
  zone: 'deficit' | 'hold' | 'surplus';
  label: string;
  hint: string;
  denseCount: number;
  lightCount: number;
} {
  const dayMeals = state.meals.filter((m) => m.date === dateStr);
  const dayWorkouts = state.workouts.filter((w) => w.date === dateStr);
  const denseCount = dayMeals.filter((m) => m.isDense).length;
  const lightCount = dayMeals.filter((m) => !m.isDense).length;
  const mealXp = dayMeals.reduce((s, m) => s + m.xp, 0);
  const heavyDayPenalty = dayWorkouts.some((w) => w.tonnageKg >= 350) ? 10 : 0;

  const rawScore = Math.round(mealXp * 0.85) - heavyDayPenalty;
  const score = Math.max(0, Math.min(100, rawScore));

  if (denseCount >= 3 || score >= 75) {
    return {
      score: Math.max(score, 80),
      zone: 'surplus',
      label: 'Профицит для роста',
      hint: 'Топлива хватает: организм восстанавливается и набирает массу.',
      denseCount,
      lightCount,
    };
  }
  if (denseCount >= 2 || score >= 40) {
    return {
      score,
      zone: 'hold',
      label: 'Удержание веса',
      hint: 'База прикрыта. Добавь ещё 1 плотный приём (яйца, творог или каша) для роста.',
      denseCount,
      lightCount,
    };
  }
  return {
    score,
    zone: 'deficit',
    label: 'Недобор калорий',
    hint:
      lightCount > 0
        ? 'На лёгком перекусе масса не удержится — нужна хотя бы одна плотная тарелка.'
        : 'Пока натощак или мало плотной еды: начни с плотного приёма пищи.',
    denseCount,
    lightCount,
  };
}

export interface WeekPeriodStats {
  weekStart: string;
  denseMeals: number;
  tonnageKg: number;
  pushups: number;
  squats: number;
  dips: number;
  pullups: number;
  plankSec: number;
  activeDays: number;
  avgSleepHours: number | null;
}

function collectWeekStats(state: AppState, weekStart: string): WeekPeriodStats {
  let denseMeals = 0;
  let tonnageKg = 0;
  let pushups = 0;
  let squats = 0;
  let dips = 0;
  let pullups = 0;
  let plankSec = 0;
  let activeDays = 0;
  const sleeps: number[] = [];

  for (let i = 0; i < 7; i++) {
    const d = shiftDateStr(weekStart, i);
    const s = getDaySummary(state, d);
    denseMeals += s.denseMeals;
    tonnageKg += s.sackTonnageKg;
    pushups += s.pushupsCount;
    squats += s.squatsCount;
    dips += s.dipsCount;
    pullups += s.pullupsCount;
    plankSec += s.plankSec;
    if (s.status !== 'empty') activeDays += 1;
    const sl = state.habitData?.sleepMap?.[d];
    if (typeof sl === 'number' && sl > 0) sleeps.push(sl);
  }

  const avgSleepHours =
    sleeps.length > 0
      ? Number((sleeps.reduce((a, b) => a + b, 0) / sleeps.length).toFixed(1))
      : null;

  return {
    weekStart,
    denseMeals,
    tonnageKg: Math.round(tonnageKg),
    pushups,
    squats,
    dips,
    pullups,
    plankSec,
    activeDays,
    avgSleepHours,
  };
}

export function getWeeklyComparison(state: AppState, todayStr = getTodayStr()): {
  current: WeekPeriodStats;
  previous: WeekPeriodStats;
} {
  const curStart = getWeekStartStr(todayStr);
  const prevStart = shiftDateStr(curStart, -7);
  return {
    current: collectWeekStats(state, curStart),
    previous: collectWeekStats(state, prevStart),
  };
}

export function getMonthSummaryStats(state: AppState, todayStr = getTodayStr()): {
  ym: string;
  monthName: string;
  year: number;
  activeDays: number;
  denseMeals: number;
  tonnageKg: number;
  pushups: number;
  maxSackKg: number;
  endMonthActiveDays: number;
} {
  const cal = getMonthCalendar(state, todayStr);
  const ym = todayStr.slice(0, 7);
  const activeDays = cal.cells.filter((c) => c.summary.status !== 'empty').length;
  const denseMeals = cal.cells.reduce((s, c) => s + c.summary.denseMeals, 0);
  const tonnageKg = Math.round(cal.cells.reduce((s, c) => s + c.summary.sackTonnageKg, 0));
  const pushups = cal.cells.reduce((s, c) => s + c.summary.pushupsCount, 0);
  const endMonthActiveDays = cal.cells.filter(
    (c) => c.dayNum >= 24 && c.summary.status !== 'empty'
  ).length;
  const maxSackKg = state.workouts
    .filter((w) => w.category === 'sack' && w.date.startsWith(ym))
    .reduce((mx, w) => Math.max(mx, w.weightKg ?? 0), 0);

  return {
    ym,
    monthName: cal.monthName,
    year: cal.year,
    activeDays,
    denseMeals,
    tonnageKg,
    pushups,
    maxSackKg,
    endMonthActiveDays,
  };
}

export function getQuests(state: AppState, todayStr = getTodayStr()): QuestItem[] {
  const day = getDaySummary(state, todayStr);
  const weekStart = getWeekStartStr(todayStr);
  const archetype = getDailyArchetype(state, todayStr);

  const weekDates: string[] = [];
  for (let i = 0; i < 7; i++) {
    weekDates.push(shiftDateStr(weekStart, i));
  }
  const weekSummaries = weekDates.map((d) => getDaySummary(state, d));

  const weekDenseMeals = weekSummaries.reduce((s, d) => s + d.denseMeals, 0);
  const weekTonnage = weekSummaries.reduce((s, d) => s + d.sackTonnageKg, 0);
  const weekSquats = weekSummaries.reduce((s, d) => s + d.squatsCount, 0);
  const weekActiveDays = weekSummaries.filter((d) => d.status !== 'empty').length;

  const dayWorkouts = state.workouts.filter((w) => w.date === todayStr);
  const distinctPushupVars = new Set(
    dayWorkouts.filter((w) => w.category === 'pushups').map((w) => w.variation)
  ).size;
  const hasHeavySack = dayWorkouts.some((w) => w.category === 'sack' && (w.weightKg ?? 0) >= 30);
  const hasLightMeal = state.meals.some((m) => m.date === todayStr && !m.isDense);

  // Evaluate dynamic challenge completion
  let chCurrent = 0;
  let chTarget = 1;
  let chUnit = 'выполн.';
  if (archetype.challengeId === 'ch_power_sack') {
    chCurrent = Math.min(500, day.sackTonnageKg);
    chTarget = 500;
    chUnit = 'кг';
  } else if (archetype.challengeId === 'ch_pushup_tech') {
    chCurrent = Math.min(2, distinctPushupVars);
    chTarget = 2;
    chUnit = 'вариац.';
  } else if (archetype.challengeId === 'ch_surplus_feast') {
    chCurrent = day.denseMeals >= 3 && !hasLightMeal ? 3 : Math.min(2, day.denseMeals);
    chTarget = 3;
    chUnit = 'приёма';
  } else if (archetype.challengeId === 'ch_legs_foundation') {
    chCurrent = Math.min(40, day.squatsCount);
    chTarget = 40;
    chUnit = 'повт.';
  } else if (archetype.challengeId === 'ch_volume_ladder') {
    chCurrent = Math.min(60, day.pushupsCount);
    chTarget = 60;
    chUnit = 'повт.';
  } else if (archetype.challengeId === 'ch_heavy_peak') {
    chCurrent = hasHeavySack ? 1 : 0;
    chTarget = 1;
    chUnit = 'подход';
  } else if (archetype.challengeId === 'ch_rest_recovery') {
    chCurrent = Math.min(2, day.denseMeals + (day.workoutSets > 0 ? 1 : 0));
    chTarget = 2;
    chUnit = 'шага';
  }

  const isMinOrRest = day.mode === 'minimum' || day.mode === 'rest';

  const items: QuestItem[] = [
    {
      id: 'd-dynamic',
      key: `daily:${todayStr}:${archetype.challengeId}`,
      scope: 'daily',
      title: archetype.challengeTitle,
      description: archetype.challengeDesc,
      current: chCurrent,
      target: chTarget,
      unit: chUnit,
      rewardXp: archetype.challengeXp,
      completed: chCurrent >= chTarget,
      claimed: state.claimedQuests[`daily:${todayStr}:${archetype.challengeId}`] !== undefined,
      tag: archetype.focusLabel,
    },
    {
      id: 'd-min-anchor',
      key: `daily:${todayStr}:min_anchor`,
      scope: 'daily',
      title:
        day.mode === 'rest'
          ? 'Якорь дня отдыха'
          : day.mode === 'minimum'
          ? 'Минимальный порог дня'
          : 'Еда без сухомятки',
      description:
        day.mode === 'rest'
          ? '1 плотный приём пищи или 1 лёгкий подход для сохранения тонуса'
          : '1 плотный приём пищи (или 1 лёгкий подход) — защита серии от срыва',
      current: day.minimumMet ? 1 : 0,
      target: 1,
      unit: 'выполн.',
      rewardXp: 25,
      completed: day.minimumMet,
      claimed: state.claimedQuests[`daily:${todayStr}:min_anchor`] !== undefined,
    },
    {
      id: 'd-dense-meal',
      key: `daily:${todayStr}:dense_target`,
      scope: 'daily',
      title: isMinOrRest ? 'Сытный стол (щадящий: 2 приёма)' : 'Топливо для массы: 3 плотных приёма',
      description: 'Яйца с гарниром, каши, творог, домашние блюда',
      current: Math.min(isMinOrRest ? 2 : 3, day.denseMeals),
      target: isMinOrRest ? 2 : 3,
      unit: 'приёма',
      rewardXp: isMinOrRest ? 35 : 50,
      completed: day.denseMeals >= (isMinOrRest ? 2 : 3),
      claimed: state.claimedQuests[`daily:${todayStr}:dense_target`] !== undefined,
    },
    {
      id: 'w-meals',
      key: `weekly:${weekStart}:meals_14`,
      scope: 'weekly',
      title: 'Недельный профицит: 14 плотных приёмов',
      description: 'Стабильное питание всю неделю включая воскресенье',
      current: Math.min(14, weekDenseMeals),
      target: 14,
      unit: 'приёмов',
      rewardXp: 120,
      completed: weekDenseMeals >= 14,
      claimed: state.claimedQuests[`weekly:${weekStart}:meals_14`] !== undefined,
    },
    {
      id: 'w-tonnage',
      key: `weekly:${weekStart}:tonnage_2500`,
      scope: 'weekly',
      title: 'Тоннаж с мешком: 2 500 кг',
      description: 'Суммарный вес × повторения за всю неделю (кроме дня отдыха)',
      current: Math.min(2500, Math.round(weekTonnage)),
      target: 2500,
      unit: 'кг',
      rewardXp: 140,
      completed: weekTonnage >= 2500,
      claimed: state.claimedQuests[`weekly:${weekStart}:tonnage_2500`] !== undefined,
    },
    {
      id: 'w-squats',
      key: `weekly:${weekStart}:squats_120`,
      scope: 'weekly',
      title: 'Опора ног: 120 приседаний за неделю',
      description: 'Со своим весом или мешком — без голодного бега',
      current: Math.min(120, weekSquats),
      target: 120,
      unit: 'повт.',
      rewardXp: 100,
      completed: weekSquats >= 120,
      claimed: state.claimedQuests[`weekly:${weekStart}:squats_120`] !== undefined,
    },
    {
      id: 'w-rhythm',
      key: `weekly:${weekStart}:rhythm_7`,
      scope: 'weekly',
      title: 'Неделя в ритме (7/7 дней)',
      description: 'Засчитываются обычные дни, минимальный порог и день отдыха',
      current: Math.min(7, weekActiveDays),
      target: 7,
      unit: 'дней',
      rewardXp: 180,
      completed: weekActiveDays >= 7,
      claimed: state.claimedQuests[`weekly:${weekStart}:rhythm_7`] !== undefined,
    },
  ];

  const monthEnd = getMonthEndProtection(todayStr);
  if (monthEnd.active) {
    const monthStats = getMonthSummaryStats(state, todayStr);
    items.push({
      id: 'w-month-hold',
      key: `monthly:${monthStats.ym}:end_hold`,
      scope: 'weekly',
      title: 'Анти-откат конца месяца: удержать базу (4 дня с 24-го)',
      description: 'Считаются любые закрытые дни, включая Минимальный порог и отдых',
      current: Math.min(4, monthStats.endMonthActiveDays),
      target: 4,
      unit: 'дней',
      rewardXp: 90,
      completed: monthStats.endMonthActiveDays >= 4,
      claimed: state.claimedQuests[`monthly:${monthStats.ym}:end_hold`] !== undefined,
      tag: 'Анти-откат',
    });
  }

  return items;
}

export function getMonthCalendar(state: AppState, refDateStr = getTodayStr()) {
  const [y, m] = refDateStr.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const firstWeekday = new Date(y, m - 1, 1).getDay();
  const offset = firstWeekday === 0 ? 6 : firstWeekday - 1;

  const cells: Array<{
    dayNum: number;
    dateStr: string;
    summary: DaySummary;
    isFuture: boolean;
    isToday: boolean;
  }> = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({
      dayNum: d,
      dateStr,
      summary: getDaySummary(state, dateStr),
      isFuture: dateStr > refDateStr,
      isToday: dateStr === refDateStr,
    });
  }

  return {
    year: y,
    monthName: new Date(y, m - 1, 1).toLocaleDateString('ru-RU', { month: 'long' }),
    offset,
    cells,
  };
}

export function buildQuickWorkout(
  category: WorkoutCategory,
  opts: {
    weightKg?: number;
    reps: number;
    sets?: number;
    durationSec?: number;
    variation?: PushupVariation;
    exercise?: SackExercise;
    date?: string;
    customLabel?: string;
  }
): WorkoutEntry {
  const date = opts.date || getTodayStr();
  const sets = opts.sets ?? 1;
  const reps = Math.max(1, opts.reps);
  const timestamp = Date.now();
  const id = `wo-${timestamp}-${Math.random().toString(36).slice(2, 6)}`;

  if (category === 'sack') {
    const weightKg = opts.weightKg ?? 25;
    const exercise = opts.exercise ?? 'squats';
    const exInfo = SACK_EXERCISES[exercise];
    return {
      id,
      date,
      timestamp,
      category,
      label: opts.customLabel || `${exInfo.shortLabel} (${weightKg} кг)`,
      weightKg,
      reps,
      sets,
      exercise,
      xp: calcSackXp(weightKg, reps, sets, exercise),
      tonnageKg: weightKg * reps * sets,
    };
  }

  if (category === 'pushups') {
    const variation = opts.variation ?? 'basic';
    const info = PUSHUP_VARIATIONS[variation];
    return {
      id,
      date,
      timestamp,
      category,
      label: opts.customLabel || `Отжимания: ${info.shortLabel}`,
      reps,
      sets,
      variation,
      xp: calcPushupXp(variation, reps, sets),
      tonnageKg: 0,
    };
  }

  if (category === 'dips') {
    return {
      id,
      date,
      timestamp,
      category: 'dips',
      label: opts.customLabel || 'Брусья',
      reps,
      sets,
      xp: calcDipsXp(reps, sets),
      tonnageKg: 0,
    };
  }

  if (category === 'pullups') {
    return {
      id,
      date,
      timestamp,
      category: 'pullups',
      label: opts.customLabel || 'Подтягивания',
      reps,
      sets,
      xp: calcPullupsXp(reps, sets),
      tonnageKg: 0,
    };
  }

  if (category === 'plank') {
    const durationSec = Math.max(10, opts.durationSec ?? reps);
    return {
      id,
      date,
      timestamp,
      category: 'plank',
      label: opts.customLabel || `Планка (${formatDurationRu(durationSec)})`,
      reps: 1,
      sets,
      durationSec,
      xp: calcPlankXp(durationSec, sets),
      tonnageKg: 0,
    };
  }

  return {
    id,
    date,
    timestamp,
    category: 'squats',
    label: opts.customLabel || 'Приседания без веса',
    reps,
    sets,
    xp: calcSquatsXp(reps, sets),
    tonnageKg: 0,
  };
}

export function buildMealEntry(type: MealType, date = getTodayStr()): MealEntry {
  const preset = MEAL_PRESETS.find((p) => p.type === type) ?? MEAL_PRESETS[0];
  const timestamp = Date.now();
  return {
    id: `ml-${timestamp}-${Math.random().toString(36).slice(2, 6)}`,
    date,
    timestamp,
    type,
    label: preset.shortLabel,
    xp: preset.xp,
    isDense: preset.isDense,
  };
}
