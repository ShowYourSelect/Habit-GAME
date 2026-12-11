import { AppState, GitHubSyncConfig, ParsedHabitData, ParsedHabitItem } from '../types';

export interface GistSummary {
  id: string;
  description: string;
  files: string[];
  updatedAt: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const YM_RE = /^(\d{4})[-_/](\d{1,2})$/;

function buildHeaders(token: string): HeadersInit {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
  };
}

export async function listUserGists(token: string): Promise<GistSummary[]> {
  if (!token.trim()) throw new Error('Укажи GitHub токен');
  const res = await fetch('https://api.github.com/gists?per_page=30', {
    headers: buildHeaders(token),
  });
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status}: проверь токен и права (gist)`);
  }
  const data = (await res.json()) as Array<{
    id: string;
    description: string | null;
    files: Record<string, { filename: string }>;
    updated_at: string;
  }>;
  return data.map((g) => ({
    id: g.id,
    description: g.description || 'Без описания',
    files: Object.keys(g.files || {}),
    updatedAt: g.updated_at,
  }));
}

function normalizeDateKey(raw: string): string | null {
  if (DATE_RE.test(raw)) return raw;
  const m = raw.match(/^(\d{4})[-_/.](\d{1,2})[-_/.](\d{1,2})$/);
  if (m) {
    const y = m[1];
    const mo = Number(m[2]);
    const da = Number(m[3]);
    if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
      return `${y}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`;
    }
  }
  return null;
}

function classifyCheckValue(v: unknown): 'full' | 'half' | 'none' {
  if (v === true || v === 1 || v === 2) return 'full';
  if (v === 0.5) return 'half';
  if (typeof v === 'string') {
    const s = v.trim().toLowerCase();
    if (['1', '2', 'true', 'done', 'full', 'checked', 'yes', 'ok', 'x', '✓'].includes(s)) {
      return 'full';
    }
    if (['0.5', 'half', 'partial', '½'].includes(s)) return 'half';
  }
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const obj = v as Record<string, unknown>;
    if (obj.half === true || obj.value === 0.5 || obj.status === 'half') return 'half';
    if (
      obj.done === true ||
      obj.completed === true ||
      obj.checked === true ||
      obj.status === 'full' ||
      obj.status === 'done' ||
      obj.value === 1 ||
      obj.value === true
    ) {
      return 'full';
    }
  }
  return 'none';
}

export function parseHabitTrackerJson(rawJson: unknown, sourceLabel: string): ParsedHabitData {
  const habitsMap = new Map<string, ParsedHabitItem>();
  const sleepMap: Record<string, number> = {};
  const moodMap: Record<string, number> = {};

  // Dedicated parser for Habit Tracker v2 Gist Sync format
  if (
    rawJson &&
    typeof rawJson === 'object' &&
    !Array.isArray(rawJson) &&
    (rawJson as Record<string, unknown>).items &&
    typeof (rawJson as Record<string, unknown>).items === 'object' &&
    !Array.isArray((rawJson as Record<string, unknown>).items) &&
    ((rawJson as Record<string, unknown>).app === 'habit-tracker' ||
      Object.keys((rawJson as Record<string, unknown>).items as object).some((k) =>
        /^(h|c|m|s|w):/.test(k)
      ))
  ) {
    const rootObj = rawJson as Record<string, unknown>;
    const items = rootObj.items as Record<string, { v?: unknown }>;
    const tombstoned = new Set<string>();

    const KNOWN_HABIT_DEFAULTS: Record<string, { name: string; emoji: string; group: string }> = {
      h1: { name: 'Push-ups 30 | Squats 2x15', emoji: '💪', group: 'morning' },
      h2: { name: 'Goggins: 5 pages', emoji: '📖', group: 'evening' },
      h3: { name: 'In bed by 23:30', emoji: '😴', group: 'evening' },
      h4: { name: 'No phone first 15 min', emoji: '📵', group: 'morning' },
      h8: { name: '3 solid meals', emoji: '🍽️', group: 'day' },
      h9: { name: 'Shower (5 min + audio)', emoji: '🚿', group: 'morning' },
      h11: { name: 'Water 1.5L+', emoji: '💧', group: 'day' },
    };

    const registerHabitObj = (rawH: unknown, fallbackId?: string) => {
      if (!rawH || typeof rawH !== 'object' || Array.isArray(rawH)) return;
      const h = rawH as Record<string, unknown>;
      const id = String(h.id || fallbackId || '');
      if (!id) return;
      const name = h.name || h.title || h.label;
      if (typeof name !== 'string' || !name.trim()) return;
      habitsMap.set(id, {
        id,
        name: name.trim(),
        emoji: typeof h.emoji === 'string' ? h.emoji : undefined,
        group: typeof h.group === 'string' ? h.group : undefined,
        completedDates: [],
        halfDates: [],
      });
    };

    // Pass 0: check rootObj.habits or any array/object inside items that holds habit definitions
    if (Array.isArray(rootObj.habits)) {
      rootObj.habits.forEach((h) => registerHabitObj(h));
    }
    for (const [key, entry] of Object.entries(items)) {
      let val = entry?.v;
      if (typeof val === 'string' && (val.startsWith('[') || val.startsWith('{'))) {
        try {
          val = JSON.parse(val);
        } catch {
          // ignore non-json string
        }
      }

      if (Array.isArray(val)) {
        val.forEach((el) => registerHabitObj(el));
        continue;
      }

      if (key.startsWith('h:') || key.startsWith('habit:')) {
        const hid = key.slice(key.indexOf(':') + 1);
        if (val === null || val === undefined) {
          tombstoned.add(hid);
        } else {
          registerHabitObj(val, hid);
        }
        continue;
      }

      // Check if an item like "habits" or "meta" has { habits: [...] } or { name, id }
      if (val && typeof val === 'object') {
        const objVal = val as Record<string, unknown>;
        if (Array.isArray(objVal.habits)) {
          objVal.habits.forEach((el) => registerHabitObj(el));
        } else if (typeof objVal.name === 'string' && (typeof objVal.id === 'string' || key.includes('habit'))) {
          registerHabitObj(objVal, key);
        }
      }
    }

    const extractNum = (raw: unknown): number => {
      if (typeof raw === 'number') return raw;
      if (typeof raw === 'string') return parseFloat(raw);
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        const r = raw as Record<string, unknown>;
        const candidate = r.hours ?? r.sleep ?? r.mood ?? r.value ?? r.v;
        if (typeof candidate === 'number') return candidate;
        if (typeof candidate === 'string') return parseFloat(candidate);
      }
      return Number.NaN;
    };

    // Pass 2: parse checks ("c:<YYYY-MM>:<habitId>:<day>"), mood, sleep, wellness
    for (const [key, entry] of Object.entries(items)) {
      let val = entry?.v;
      if (val === null || val === undefined || val === false) continue;
      if (typeof val === 'string' && val.startsWith('{')) {
        try {
          val = JSON.parse(val);
        } catch {
          // keep string
        }
      }

      const checkMatch = key.match(/^c:(\d{4}-\d{2}):([^:]+):(\d{1,2})$/);
      if (checkMatch) {
        const [, ym, hid, dayRaw] = checkMatch;
        if (tombstoned.has(hid)) continue;
        const dn = parseInt(dayRaw, 10);
        if (dn < 1 || dn > 31) continue;
        const dateStr = `${ym}-${String(dn).padStart(2, '0')}`;
        const st = classifyCheckValue(val);
        if (st === 'none') continue;

        let target = habitsMap.get(hid);
        if (!target) {
          const preset = rootObj.app === 'habit-tracker' ? KNOWN_HABIT_DEFAULTS[hid] : undefined;
          target = {
            id: hid,
            name: preset ? preset.name : hid,
            emoji: preset?.emoji,
            group: preset?.group,
            completedDates: [],
            halfDates: [],
          };
          habitsMap.set(hid, target);
        }
        if (st === 'full' && !target.completedDates.includes(dateStr)) {
          target.completedDates.push(dateStr);
        } else if (st === 'half') {
          if (!target.halfDates) target.halfDates = [];
          if (!target.halfDates.includes(dateStr)) target.halfDates.push(dateStr);
        }
        continue;
      }

      const sleepMatch =
        key.match(/^(?:s|sleep):(\d{4}-\d{2}):(\d{1,2})$/) ||
        key.match(/^(?:s|sleep):(\d{4}-\d{2}-\d{2})$/);
      if (sleepMatch) {
        const dateStr =
          sleepMatch.length === 3
            ? `${sleepMatch[1]}-${String(parseInt(sleepMatch[2], 10)).padStart(2, '0')}`
            : sleepMatch[1];
        const hrs = extractNum(val);
        if (!Number.isNaN(hrs) && hrs > 0) {
          sleepMap[dateStr] = hrs;
        }
        continue;
      }

      const moodMatch =
        key.match(/^(?:m|mood):(\d{4}-\d{2}):(\d{1,2})$/) ||
        key.match(/^(?:m|mood):(\d{4}-\d{2}-\d{2})$/);
      if (moodMatch) {
        const dateStr =
          moodMatch.length === 3
            ? `${moodMatch[1]}-${String(parseInt(moodMatch[2], 10)).padStart(2, '0')}`
            : moodMatch[1];
        const mv = extractNum(val);
        if (!Number.isNaN(mv)) {
          moodMap[dateStr] = mv;
        }
        continue;
      }

      const wellMatch =
        key.match(/^(?:w|wellness):(\d{4}-\d{2}):(\d{1,2})$/) ||
        key.match(/^(?:w|wellness):(\d{4}-\d{2}-\d{2})$/);
      if (wellMatch && val && typeof val === 'object') {
        const dateStr =
          wellMatch.length === 3
            ? `${wellMatch[1]}-${String(parseInt(wellMatch[2], 10)).padStart(2, '0')}`
            : wellMatch[1];
        const wObj = val as Record<string, unknown>;
        if (typeof wObj.sleep === 'number') sleepMap[dateStr] = wObj.sleep;
        if (typeof wObj.mood === 'number') moodMap[dateStr] = wObj.mood;
      }
    }

    const habits = Array.from(habitsMap.values()).map((h) => ({
      ...h,
      completedDates: [...h.completedDates].sort(),
      halfDates: [...(h.halfDates || [])].sort(),
    }));

    const dayCompletionMap: Record<string, { done: number; total: number }> = {};
    const totalHabits = Math.max(1, habits.length);
    let totalChecksAllTime = 0;

    for (const h of habits) {
      for (const d of h.completedDates) {
        totalChecksAllTime += 1;
        if (!dayCompletionMap[d]) dayCompletionMap[d] = { done: 0, total: totalHabits };
        dayCompletionMap[d].done += 1;
      }
    }

    // Store non-sensitive key prefixes preview to assist if names were elsewhere
    const keyPrefixes = Array.from(
      new Set(Object.keys(items).map((k) => k.split(':').slice(0, 2).join(':')))
    ).slice(0, 20);

    return {
      syncedAt: Date.now(),
      sourceLabel,
      habits,
      rawKeysCount: Object.keys(items).length,
      totalChecksAllTime,
      dayCompletionMap,
      sleepMap,
      moodMap,
      rawPreview: keyPrefixes.join(', '),
    };
  }

  const ensureHabit = (id: string, name?: string, group?: string, streak?: number, emoji?: string) => {
    const cleanId = String(id).trim();
    const existing = habitsMap.get(cleanId);
    if (existing) {
      if (name && (existing.name === cleanId || !existing.name)) {
        existing.name = name;
      }
      if (emoji && !existing.emoji) existing.emoji = emoji;
      if (group && !existing.group) existing.group = group;
      if (streak !== undefined && existing.streak === undefined) existing.streak = streak;
      return existing;
    }
    const created: ParsedHabitItem = {
      id: cleanId,
      name: name || cleanId,
      emoji,
      group,
      streak,
      completedDates: [],
      halfDates: [],
    };
    habitsMap.set(cleanId, created);
    return created;
  };

  const addHabitDate = (
    habitId: string,
    dateStr: string,
    status: 'full' | 'half',
    name?: string,
    group?: string
  ) => {
    const h = ensureHabit(habitId, name, group);
    if (status === 'full') {
      if (!h.completedDates.includes(dateStr)) h.completedDates.push(dateStr);
    } else if (status === 'half') {
      if (!h.halfDates) h.halfDates = [];
      if (!h.halfDates.includes(dateStr)) h.halfDates.push(dateStr);
    }
  };

  const extractMonthHabitDays = (
    prefix: string,
    habitId: string,
    val: unknown,
    habitName?: string,
    group?: string
  ) => {
    if (!val) return;
    if (Array.isArray(val)) {
      val.forEach((entry, idx) => {
        if (typeof entry === 'number' && entry >= 1 && entry <= 31) {
          addHabitDate(habitId, `${prefix}-${String(entry).padStart(2, '0')}`, 'full', habitName, group);
        } else if (typeof entry === 'string') {
          const nd = normalizeDateKey(entry);
          if (nd) addHabitDate(habitId, nd, 'full', habitName, group);
          else {
            const dn = parseInt(entry, 10);
            if (!Number.isNaN(dn) && dn >= 1 && dn <= 31) {
              addHabitDate(habitId, `${prefix}-${String(dn).padStart(2, '0')}`, 'full', habitName, group);
            }
          }
        } else {
          // Boolean/status array indexed by day 0..30
          const st = classifyCheckValue(entry);
          if (st !== 'none' && idx < 31) {
            addHabitDate(habitId, `${prefix}-${String(idx + 1).padStart(2, '0')}`, st, habitName, group);
          }
        }
      });
      return;
    }

    if (typeof val === 'object') {
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        const direct = normalizeDateKey(k);
        if (direct) {
          const st = classifyCheckValue(v);
          if (st !== 'none') addHabitDate(habitId, direct, st, habitName, group);
          continue;
        }
        const dayNum = parseInt(k, 10);
        if (!Number.isNaN(dayNum) && dayNum >= 1 && dayNum <= 31 && String(dayNum) === k.replace(/^0/, '')) {
          const st = classifyCheckValue(v);
          if (st !== 'none') {
            addHabitDate(habitId, `${prefix}-${String(dayNum).padStart(2, '0')}`, st, habitName, group);
          }
        }
      }
    }
  };

  const extractDirectDateContainer = (
    habitId: string,
    val: unknown,
    habitName?: string,
    group?: string
  ) => {
    if (!val) return;
    if (Array.isArray(val)) {
      val.forEach((item) => {
        if (typeof item === 'string') {
          const d = normalizeDateKey(item);
          if (d) addHabitDate(habitId, d, 'full', habitName, group);
        } else if (item && typeof item === 'object') {
          const rec = item as Record<string, unknown>;
          const d = normalizeDateKey(String(rec.date || rec.day || ''));
          if (d) {
            const st = classifyCheckValue(rec);
            addHabitDate(habitId, d, st === 'half' ? 'half' : 'full', habitName, group);
          }
        }
      });
      return;
    }

    if (typeof val === 'object') {
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        const d = normalizeDateKey(k);
        if (d) {
          const st = classifyCheckValue(v);
          if (st !== 'none') addHabitDate(habitId, d, st, habitName, group);
          continue;
        }
        const ym = k.match(YM_RE);
        if (ym) {
          const prefix = `${ym[1]}-${ym[2].padStart(2, '0')}`;
          extractMonthHabitDays(prefix, habitId, v, habitName, group);
        }
      }
    }
  };

  const visitNode = (node: unknown, activePrefix?: string, depth = 0) => {
    if (!node || typeof node !== 'object' || depth > 7) return;

    if (Array.isArray(node)) {
      node.forEach((item, idx) => {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          const rec = item as Record<string, unknown>;
          const possibleName = rec.name ?? rec.title ?? rec.label ?? rec.text;
          if (typeof possibleName === 'string' || rec.id !== undefined) {
            const id = String(rec.id ?? rec.key ?? possibleName ?? `habit-${idx}`);
            const name = typeof possibleName === 'string' ? possibleName : id;
            const group =
              typeof rec.group === 'string'
                ? rec.group
                : typeof rec.time === 'string'
                ? rec.time
                : typeof rec.category === 'string'
                ? rec.category
                : undefined;
            const streak = typeof rec.streak === 'number' ? rec.streak : undefined;
            const emoji = typeof rec.emoji === 'string' ? rec.emoji : undefined;
            ensureHabit(id, name, group, streak, emoji);

            const dayContainer =
              rec.days ??
              rec.dates ??
              rec.checks ??
              rec.logs ??
              rec.history ??
              rec.completed ??
              rec.completions ??
              rec.records ??
              rec.progress;

            if (dayContainer) {
              if (activePrefix) extractMonthHabitDays(activePrefix, id, dayContainer, name, group);
              else extractDirectDateContainer(id, dayContainer, name, group);
            }
            if (activePrefix) extractMonthHabitDays(activePrefix, id, rec, name, group);
            else extractDirectDateContainer(id, rec, name, group);
          }
        }
      });
      return;
    }

    const obj = node as Record<string, unknown>;

    // First register any habit arrays or maps inside this node
    const habitListCandidate = obj.habits ?? obj.habitList ?? obj.items;
    if (habitListCandidate) {
      if (Array.isArray(habitListCandidate)) {
        visitNode(habitListCandidate, activePrefix, depth + 1);
      } else if (typeof habitListCandidate === 'object') {
        for (const [hid, hval] of Object.entries(habitListCandidate as Record<string, unknown>)) {
          if (hval && typeof hval === 'object') {
            const hrec = hval as Record<string, unknown>;
            const name = String(hrec.name ?? hrec.title ?? hrec.label ?? hid);
            ensureHabit(hid, name);
            if (activePrefix) extractMonthHabitDays(activePrefix, hid, hval, name);
            else extractDirectDateContainer(hid, hval, name);
          }
        }
      }
    }

    // Check map structures: checks / completions / logs / records / history / data / state
    const mapKeys = ['checks', 'completions', 'logs', 'records', 'history', 'progress', 'done'];
    for (const mk of mapKeys) {
      const mVal = obj[mk];
      if (mVal && typeof mVal === 'object' && !Array.isArray(mVal)) {
        for (const [k, v] of Object.entries(mVal as Record<string, unknown>)) {
          // Case A: key is YYYY-MM-DD -> { habitId: true } OR ["habit1", ...]
          const dk = normalizeDateKey(k);
          if (dk) {
            if (Array.isArray(v)) {
              v.forEach((hid) => addHabitDate(String(hid), dk, 'full'));
            } else if (v && typeof v === 'object') {
              for (const [hid, statusVal] of Object.entries(v as Record<string, unknown>)) {
                const st = classifyCheckValue(statusVal);
                if (st !== 'none') addHabitDate(hid, dk, st);
              }
            }
            continue;
          }

          // Case B: key is YYYY-MM -> nested checks
          const ym = k.match(YM_RE);
          if (ym) {
            visitNode(v, `${ym[1]}-${ym[2].padStart(2, '0')}`, depth + 1);
            continue;
          }

          // Case C: composite key like "habitId_10" or "habitId:10" or "habitId|2026-12-10"
          const compDate = k.match(/^(.+?)[_:|](\d{4}-\d{1,2}-\d{1,2})$/) || k.match(/^(\d{4}-\d{1,2}-\d{1,2})[_:|](.+)$/);
          if (compDate) {
            const d1 = normalizeDateKey(compDate[2]);
            const d2 = normalizeDateKey(compDate[1]);
            const dateStr = d1 || d2;
            const hid = d1 ? compDate[1] : compDate[2];
            if (dateStr) {
              const st = classifyCheckValue(v);
              if (st !== 'none') addHabitDate(hid, dateStr, st);
              continue;
            }
          }

          if (activePrefix) {
            const compDay = k.match(/^(.+?)[_:|](\d{1,2})$/);
            if (compDay) {
              const dn = parseInt(compDay[2], 10);
              if (dn >= 1 && dn <= 31) {
                const st = classifyCheckValue(v);
                if (st !== 'none') {
                  addHabitDate(compDay[1], `${activePrefix}-${String(dn).padStart(2, '0')}`, st);
                  continue;
                }
              }
            }
          }

          // Case D: key is habitId -> { "2026-12-10": true } or [1, 2, 3]
          if (activePrefix) {
            extractMonthHabitDays(activePrefix, k, v);
          } else {
            extractDirectDateContainer(k, v);
          }
        }
      }
    }

    // Extract sleep & mood maps per month when activePrefix is set
    if (activePrefix) {
      if (obj.sleep && typeof obj.sleep === 'object' && !Array.isArray(obj.sleep)) {
        for (const [dk, sv] of Object.entries(obj.sleep as Record<string, unknown>)) {
          const dn = parseInt(dk, 10);
          const hours = typeof sv === 'number' ? sv : parseFloat(String(sv));
          if (!Number.isNaN(dn) && dn >= 1 && dn <= 31 && !Number.isNaN(hours) && hours > 0) {
            sleepMap[`${activePrefix}-${String(dn).padStart(2, '0')}`] = hours;
          }
        }
      }
      if (obj.mood && typeof obj.mood === 'object' && !Array.isArray(obj.mood)) {
        for (const [dk, mv] of Object.entries(obj.mood as Record<string, unknown>)) {
          const dn = parseInt(dk, 10);
          const val = typeof mv === 'number' ? mv : parseFloat(String(mv));
          if (!Number.isNaN(dn) && dn >= 1 && dn <= 31 && !Number.isNaN(val)) {
            moodMap[`${activePrefix}-${String(dn).padStart(2, '0')}`] = val;
          }
        }
      }
    }

    // Recursively inspect wrapper containers & month/year keys
    for (const [k, v] of Object.entries(obj)) {
      if (!v || typeof v !== 'object') continue;
      if (['habits', 'habitList', 'items', 'sleep', 'mood', ...mapKeys].includes(k)) continue;

      const ym = k.match(YM_RE);
      if (ym) {
        visitNode(v, `${ym[1]}-${ym[2].padStart(2, '0')}`, depth + 1);
        continue;
      }

      // Year key e.g. "2026"
      if (/^20\d{2}$/.test(k) && !Array.isArray(v)) {
        for (const [mk, mv] of Object.entries(v as Record<string, unknown>)) {
          const mNum = parseInt(mk, 10);
          if (!Number.isNaN(mNum) && mNum >= 1 && mNum <= 12) {
            visitNode(mv, `${k}-${String(mNum).padStart(2, '0')}`, depth + 1);
          } else {
            visitNode(mv, activePrefix, depth + 1);
          }
        }
        continue;
      }

      // Generic wrapper keys: data, state, months, years, store, backup, appData, payload
      if (
        ['data', 'state', 'months', 'years', 'store', 'backup', 'appData', 'payload', 'tracker'].includes(k)
      ) {
        visitNode(v, activePrefix, depth + 1);
      }
    }
  };

  visitNode(rawJson);

  const habits = Array.from(habitsMap.values())
    .map((h) => ({
      ...h,
      completedDates: [...h.completedDates].sort(),
      halfDates: [...(h.halfDates || [])].sort(),
    }))
    .filter((h) => h.name && h.name !== 'undefined');

  const dayCompletionMap: Record<string, { done: number; total: number }> = {};
  const totalHabits = Math.max(1, habits.length);
  let totalChecksAllTime = 0;

  for (const h of habits) {
    for (const d of h.completedDates) {
      totalChecksAllTime += 1;
      if (!dayCompletionMap[d]) {
        dayCompletionMap[d] = { done: 0, total: totalHabits };
      }
      dayCompletionMap[d].done += 1;
    }
  }

  let rawPreview = '';
  try {
    rawPreview = JSON.stringify(rawJson, null, 2).slice(0, 1400);
  } catch {
    rawPreview = '';
  }

  return {
    syncedAt: Date.now(),
    sourceLabel,
    habits,
    rawKeysCount:
      rawJson && typeof rawJson === 'object' ? Object.keys(rawJson as object).length : 0,
    totalChecksAllTime,
    dayCompletionMap,
    sleepMap,
    moodMap,
    rawPreview,
  };
}

export async function fetchHabitTrackerData(config: GitHubSyncConfig): Promise<ParsedHabitData> {
  if (!config.token.trim()) {
    throw new Error('Укажи GitHub токен для чтения данных');
  }

  if (config.habitSourceType === 'gist') {
    const gistId = config.habitGistId.trim();
    if (!gistId) throw new Error('Укажи Gist ID твоего Habit Tracker');
    const res = await fetch(`https://api.github.com/gists/${gistId}`, {
      headers: buildHeaders(config.token),
    });
    if (!res.ok) throw new Error(`Ошибка загрузки Gist (${res.status})`);
    const gist = (await res.json()) as {
      files: Record<string, { filename: string; content?: string; raw_url?: string }>;
    };
    const fileEntries = Object.values(gist.files || {});
    const jsonFile =
      fileEntries.find((f) => f.filename.endsWith('.json')) || fileEntries[0];
    if (!jsonFile || !jsonFile.content) {
      throw new Error('В Gist не найден JSON-файл с данными');
    }
    const parsed = JSON.parse(jsonFile.content);
    return parseHabitTrackerJson(parsed, `Gist · ${jsonFile.filename}`);
  }

  const repo = config.habitRepo.trim();
  const filePath = config.habitFilePath.trim().replace(/^\/+/, '');
  const branch = config.habitBranch.trim() || 'main';
  if (!repo || !filePath) {
    throw new Error('Укажи репозиторий (owner/repo) и путь к JSON-файлу');
  }

  const res = await fetch(
    `https://api.github.com/repos/${repo}/contents/${filePath}?ref=${encodeURIComponent(branch)}`,
    { headers: buildHeaders(config.token) }
  );
  if (!res.ok) {
    throw new Error(`Ошибка загрузки файла из репозитория (${res.status})`);
  }
  const meta = (await res.json()) as { content?: string };
  if (!meta.content) throw new Error('Файл пустой или слишком большой');
  const decoded = decodeURIComponent(escape(atob(meta.content.replace(/\n/g, ''))));
  const parsed = JSON.parse(decoded);
  return parseHabitTrackerJson(parsed, `${repo}/${filePath}`);
}

export async function findOporaGistId(token: string): Promise<string | null> {
  if (!token.trim()) return null;
  const gists = await listUserGists(token);
  const found = gists.find((g) => g.files.includes('opora-save.json'));
  return found ? found.id : null;
}

function mergeById<T extends { id: string }>(
  a: T[] = [],
  b: T[] = [],
  deletedSet: Set<string>,
  sortFn: (x: T, y: T) => number
): T[] {
  const map = new Map<string, T>();
  for (const item of a) {
    if (item?.id && !deletedSet.has(item.id)) map.set(item.id, item);
  }
  for (const item of b) {
    if (item?.id && !deletedSet.has(item.id) && !map.has(item.id)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values()).sort(sortFn);
}

export function mergeAppStates(local: AppState, remote: AppState): AppState {
  const localTs = local.updatedAt ?? local.githubSync?.lastOporaSyncAt ?? 0;
  const remoteTs = remote.updatedAt ?? remote.githubSync?.lastOporaSyncAt ?? 0;
  const preferRemote = remoteTs >= localTs;

  const deletedMerged = Array.from(
    new Set([...(local.deletedIds || []), ...(remote.deletedIds || [])])
  ).slice(-300);
  const deletedSet = new Set(deletedMerged);

  const meals = mergeById(
    local.meals,
    remote.meals,
    deletedSet,
    (x, y) => x.timestamp - y.timestamp
  );
  const workouts = mergeById(
    local.workouts,
    remote.workouts,
    deletedSet,
    (x, y) => x.timestamp - y.timestamp
  );
  const formChecks = mergeById(
    local.formChecks,
    remote.formChecks,
    deletedSet,
    (x, y) => x.timestamp - y.timestamp
  );
  const weights = mergeById(local.weights, remote.weights, deletedSet, (x, y) =>
    x.date.localeCompare(y.date)
  );

  const claimedQuests: Record<string, number> = { ...(local.claimedQuests || {}) };
  for (const [k, v] of Object.entries(remote.claimedQuests || {})) {
    claimedQuests[k] = Math.max(claimedQuests[k] ?? 0, v);
  }

  const days: AppState['days'] = { ...(local.days || {}) };
  for (const [date, rDay] of Object.entries(remote.days || {})) {
    const lDay = days[date];
    if (!lDay) {
      days[date] = rDay;
    } else {
      days[date] = {
        date,
        mode: preferRemote ? rDay.mode : lDay.mode,
        shieldUsed: Boolean(lDay.shieldUsed || rDay.shieldUsed),
        rerollCount: Math.max(lDay.rerollCount ?? 0, rDay.rerollCount ?? 0),
      };
    }
  }

  const habitData =
    !local.habitData
      ? remote.habitData
      : !remote.habitData
      ? local.habitData
      : remote.habitData.syncedAt >= local.habitData.syncedAt
      ? remote.habitData
      : local.habitData;

  const baseProfile = preferRemote ? remote.profile : local.profile;
  const latestWeight = weights[weights.length - 1]?.weightKg;

  return {
    version: Math.max(local.version || 1, remote.version || 1),
    updatedAt: Math.max(localTs, remoteTs),
    deletedIds: deletedMerged.length > 0 ? deletedMerged : undefined,
    profile: {
      ...baseProfile,
      currentWeightKg: latestWeight ?? baseProfile.currentWeightKg,
    },
    meals,
    workouts,
    weights,
    formChecks,
    days,
    claimedQuests,
    bonusXp: Math.max(local.bonusXp || 0, remote.bonusXp || 0),
    shieldsAvailable: Math.min(
      3,
      preferRemote
        ? remote.shieldsAvailable ?? local.shieldsAvailable
        : local.shieldsAvailable ?? remote.shieldsAvailable
    ),
    shieldMilestonesClaimed: Math.max(
      local.shieldMilestonesClaimed || 0,
      remote.shieldMilestonesClaimed || 0
    ),
    restTimerEnd: Math.max(local.restTimerEnd || 0, remote.restTimerEnd || 0) || null,
    githubSync: {
      ...(preferRemote ? remote.githubSync : local.githubSync),
      token: local.githubSync.token,
      oporaGistId: local.githubSync.oporaGistId.trim() || remote.githubSync?.oporaGistId || '',
      autoSyncOporaGist: local.githubSync.autoSyncOporaGist,
      habitGistId:
        local.githubSync.habitGistId.trim() || remote.githubSync?.habitGistId || '',
      habitRepo: local.githubSync.habitRepo || remote.githubSync?.habitRepo || '',
      habitFilePath:
        local.githubSync.habitFilePath || remote.githubSync?.habitFilePath || '',
      lastOporaSyncAt: Date.now(),
    },
    telegram: {
      botToken: local.telegram?.botToken || '',
      chatId: local.telegram?.chatId || remote.telegram?.chatId || '',
      workerUrl: local.telegram?.workerUrl || remote.telegram?.workerUrl || '',
      autoPushMilestones:
        local.telegram?.autoPushMilestones ?? remote.telegram?.autoPushMilestones ?? false,
      lastSentAt:
        Math.max(local.telegram?.lastSentAt || 0, remote.telegram?.lastSentAt || 0) || null,
    },
    habitData,
  };
}

export async function pushOporaToGist(
  state: AppState,
  opts?: { keepalive?: boolean }
): Promise<{ gistId: string; syncedAt: number }> {
  const token = state.githubSync.token.trim();
  if (!token) throw new Error('Укажи GitHub токен');

  const safePayload: AppState = {
    ...state,
    githubSync: {
      ...state.githubSync,
      token: '',
    },
    telegram: state.telegram
      ? {
          ...state.telegram,
          botToken: '',
        }
      : undefined,
  };

  const body = {
    description: 'Опора — резервное сохранение RPG-трекера',
    public: false,
    files: {
      'opora-save.json': {
        content: JSON.stringify(safePayload, null, 2),
      },
    },
  };

  let existingId = state.githubSync.oporaGistId.trim();
  if (!existingId && !opts?.keepalive) {
    existingId = (await findOporaGistId(token)) || '';
  }

  const url = existingId
    ? `https://api.github.com/gists/${existingId}`
    : 'https://api.github.com/gists';
  const method = existingId ? 'PATCH' : 'POST';

  const res = await fetch(url, {
    method,
    headers: {
      ...buildHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    keepalive: opts?.keepalive,
  });

  if (!res.ok) {
    throw new Error(`Не удалось сохранить в Gist (${res.status}). Проверь права token: gist`);
  }

  const data = (await res.json()) as { id: string };
  return { gistId: data.id, syncedAt: Date.now() };
}

export async function pullOporaFromGist(
  token: string,
  gistId: string
): Promise<AppState> {
  if (!token.trim()) {
    throw new Error('Укажи GitHub токен');
  }
  let targetId = gistId.trim();
  if (!targetId) {
    targetId = (await findOporaGistId(token)) || '';
    if (!targetId) {
      throw new Error('Gist сохранения «Опоры» не найден. Сначала нажми «Сохранить в Gist» на основном устройстве.');
    }
  }
  const res = await fetch(`https://api.github.com/gists/${targetId}`, {
    headers: buildHeaders(token),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Не удалось загрузить Gist (${res.status})`);
  const data = (await res.json()) as {
    files: Record<string, { content?: string }>;
  };
  const file = data.files['opora-save.json'] || Object.values(data.files)[0];
  if (!file?.content) throw new Error('Файл сохранения в Gist не найден');
  const parsed = JSON.parse(file.content) as AppState;
  if (!parsed || !parsed.profile) {
    throw new Error('Некорректный формат файла сохранения');
  }
  return {
    ...parsed,
    githubSync: {
      ...parsed.githubSync,
      oporaGistId: targetId,
    },
  };
}

export async function syncOporaWithGist(local: AppState): Promise<{
  merged: AppState;
  gistId: string;
  syncedAt: number;
  pulledNewData: boolean;
}> {
  const token = local.githubSync.token.trim();
  if (!token) throw new Error('Укажи GitHub токен');

  let gistId = local.githubSync.oporaGistId.trim();
  if (!gistId) {
    gistId = (await findOporaGistId(token)) || '';
  }

  if (!gistId) {
    const pushed = await pushOporaToGist(local);
    return {
      merged: {
        ...local,
        githubSync: {
          ...local.githubSync,
          oporaGistId: pushed.gistId,
          lastOporaSyncAt: pushed.syncedAt,
        },
      },
      gistId: pushed.gistId,
      syncedAt: pushed.syncedAt,
      pulledNewData: false,
    };
  }

  const remote = await pullOporaFromGist(token, gistId);
  const merged = mergeAppStates(
    {
      ...local,
      githubSync: { ...local.githubSync, oporaGistId: gistId },
    },
    remote
  );

  const makeSig = (s: AppState) =>
    JSON.stringify({
      m: (s.meals || []).map((x) => x.id),
      w: (s.workouts || []).map((x) => x.id),
      wt: (s.weights || []).map((x) => x.id),
      fc: (s.formChecks || []).map((x) => x.id),
      q: s.claimedQuests || {},
      d: s.days || {},
      b: s.bonusXp || 0,
      hd: s.habitData?.syncedAt || 0,
      del: s.deletedIds || [],
    });

  const localSignature = makeSig(local);
  const mergedSignature = makeSig(merged);
  const remoteSignature = makeSig(remote);

  const pulledNewData = localSignature !== mergedSignature;
  const remoteNeedsUpdate =
    remoteSignature !== mergedSignature || (merged.updatedAt ?? 0) > (remote.updatedAt ?? 0);

  let syncedAt = Date.now();
  if (remoteNeedsUpdate) {
    const pushed = await pushOporaToGist(merged);
    gistId = pushed.gistId;
    syncedAt = pushed.syncedAt;
  }

  return {
    merged: {
      ...merged,
      githubSync: {
        ...merged.githubSync,
        oporaGistId: gistId,
        lastOporaSyncAt: syncedAt,
      },
    },
    gistId,
    syncedAt,
    pulledNewData,
  };
}
