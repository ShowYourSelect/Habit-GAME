export type ThemeMode = 'light' | 'dark';

export type MealType =
  | 'dense_eggs'
  | 'dense_cottage'
  | 'dense_dinner'
  | 'dense_porridge'
  | 'dense_pasta_cheese'
  | 'dense_bread_milk'
  | 'dense_snack'
  | 'light_meal';

export type WorkoutCategory = 'sack' | 'pushups' | 'squats' | 'dips' | 'pullups' | 'plank';

export type PushupVariation = 'basic' | 'sphinx' | 'archer' | 'knuckle' | 'russian';

export type SackExercise = 'squats' | 'row' | 'deadlift' | 'press' | 'carry';

export type DayMode = 'standard' | 'minimum' | 'rest';

export interface UserProfile {
  name: string;
  heightCm: number;
  startWeightKg: number;
  currentWeightKg: number;
  targetWeightKg: number;
  theme: ThemeMode;
  soundEnabled: boolean;
  dailyPushupGoal: number;
}

export interface WeightEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  note?: string;
}

export interface FormCheckEntry {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: number;
  tag: string;
  note?: string;
}

export interface MealEntry {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: number;
  type: MealType;
  label: string;
  xp: number;
  isDense: boolean;
}

export interface WorkoutEntry {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: number;
  category: WorkoutCategory;
  label: string;
  weightKg?: number;
  reps: number;
  sets: number;
  durationSec?: number;
  variation?: PushupVariation;
  exercise?: SackExercise;
  xp: number;
  tonnageKg: number;
}

export interface DayConfig {
  date: string; // YYYY-MM-DD
  mode: DayMode;
  shieldUsed: boolean;
  rerollCount?: number;
}

export interface GitHubSyncConfig {
  token: string;
  oporaGistId: string;
  lastOporaSyncAt: number | null;
  autoSyncOporaGist?: boolean;
  habitSourceType: 'gist' | 'repo';
  habitGistId: string;
  habitRepo: string; // owner/repo
  habitFilePath: string; // e.g. data.json
  habitBranch: string; // main
  lastHabitSyncAt: number | null;
}

export interface TelegramConfig {
  botToken: string;
  chatId: string;
  workerUrl?: string;
  autoPushMilestones: boolean;
  lastSentAt: number | null;
}

export interface ParsedHabitItem {
  id: string;
  name: string;
  emoji?: string;
  group?: string;
  streak?: number;
  completedDates: string[]; // YYYY-MM-DD
  halfDates?: string[];
}

export interface ParsedHabitData {
  syncedAt: number;
  sourceLabel: string;
  habits: ParsedHabitItem[];
  rawKeysCount: number;
  totalChecksAllTime: number;
  dayCompletionMap: Record<string, { done: number; total: number }>;
  sleepMap?: Record<string, number>;
  moodMap?: Record<string, number>;
  rawPreview?: string;
}

export interface AppState {
  version: number;
  updatedAt?: number;
  deletedIds?: string[];
  profile: UserProfile;
  meals: MealEntry[];
  workouts: WorkoutEntry[];
  weights: WeightEntry[];
  formChecks: FormCheckEntry[];
  days: Record<string, DayConfig>;
  claimedQuests: Record<string, number>;
  bonusXp: number;
  shieldsAvailable: number;
  shieldMilestonesClaimed: number;
  restTimerEnd: number | null;
  githubSync: GitHubSyncConfig;
  telegram?: TelegramConfig;
  habitData: ParsedHabitData | null;
}

export interface RankInfo {
  level: number;
  title: string;
  subtitle: string;
  minLevel: number;
  colorClass: string;
}

export interface LevelProgress {
  level: number;
  totalXp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPercent: number;
  rank: RankInfo;
  nextRank: RankInfo | null;
}

export interface QuestItem {
  id: string;
  key: string;
  scope: 'daily' | 'weekly';
  title: string;
  description: string;
  current: number;
  target: number;
  unit: string;
  rewardXp: number;
  completed: boolean;
  claimed: boolean;
  tag?: string;
}

export interface DailyArchetype {
  key: string;
  title: string;
  subtitle: string;
  focusLabel: string;
  challengeId: string;
  challengeTitle: string;
  challengeDesc: string;
  challengeXp: number;
  isRestDay: boolean;
}
