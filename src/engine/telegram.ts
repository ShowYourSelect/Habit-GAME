import { AppState, TelegramConfig } from '../types';
import {
  formatDurationRu,
  getAttributes,
  getDailyFuelStatus,
  getDaySummary,
  getHabitGameEffects,
  getLevelProgress,
  getMonthEndProtection,
  getMonthSummaryStats,
  getScaleFreeMassIndex,
  getStreakInfo,
  getTodayStr,
  getTotalXp,
  getWeeklyComparison,
} from './rpg';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function progressBar(ratio: number, width = 10): string {
  const clamped = Math.max(0, Math.min(1, ratio));
  const filled = Math.round(clamped * width);
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}

function formatDelta(cur: number, prev: number, suffix = ''): string {
  const diff = cur - prev;
  if (diff > 0) return `▲ +${diff}${suffix}`;
  if (diff < 0) return `▼ ${diff}${suffix}`;
  return `• 0${suffix}`;
}

function padRight(str: string, len: number): string {
  return str.length >= len ? str.slice(0, len) : str + ' '.repeat(len - str.length);
}

function padLeft(str: string, len: number): string {
  return str.length >= len ? str.slice(0, len) : ' '.repeat(len - str.length) + str;
}

async function callTelegramApi(
  botToken: string,
  method: string,
  body: Record<string, unknown> | FormData
): Promise<unknown> {
  const token = botToken.trim();
  if (!token) throw new Error('Укажи токен Telegram-бота');

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: isFormData ? undefined : { 'Content-Type': 'application/json' },
      body: isFormData ? body : JSON.stringify(body),
    });
  } catch {
    throw new Error('Не удалось достучаться до api.telegram.org (проверь интернет или VPN)');
  }

  const data = (await res.json()) as { ok?: boolean; description?: string; result?: unknown };
  if (!res.ok || !data.ok) {
    throw new Error(data.description || `Telegram API ошибка (${res.status})`);
  }
  return data.result;
}

export async function detectTelegramChatId(
  botToken: string
): Promise<{ chatId: string; label: string }> {
  const token = botToken.trim();
  if (!token) throw new Error('Сначала вставь токен Telegram-бота');

  let res: Response;
  try {
    res = await fetch(`https://api.telegram.org/bot${token}/getUpdates?limit=20`);
  } catch {
    throw new Error('Нет доступа к api.telegram.org — введи Chat ID вручную (через @userinfobot) или включи VPN');
  }

  const data = (await res.json()) as {
    ok?: boolean;
    description?: string;
    result?: Array<{
      message?: { chat?: { id: number; username?: string; first_name?: string } };
      edited_message?: { chat?: { id: number; username?: string; first_name?: string } };
      my_chat_member?: { chat?: { id: number; username?: string; first_name?: string } };
      callback_query?: { message?: { chat?: { id: number; username?: string; first_name?: string } } };
    }>;
  };

  if (!res.ok || !data.ok) {
    throw new Error(data.description || 'Не удалось проверить бота. Проверь токен.');
  }

  const updates = data.result || [];
  for (let i = updates.length - 1; i >= 0; i--) {
    const u = updates[i];
    const chat =
      u.message?.chat ||
      u.edited_message?.chat ||
      u.my_chat_member?.chat ||
      u.callback_query?.message?.chat;
    if (chat?.id !== undefined) {
      return {
        chatId: String(chat.id),
        label: chat.username ? `@${chat.username}` : chat.first_name || String(chat.id),
      };
    }
  }

  throw new Error('Сообщений боту не найдено. Нажми /start в боте и повтори поиск, либо впиши Chat ID из @userinfobot.');
}

function validateConfig(config?: TelegramConfig): { botToken: string; chatId: string } {
  const botToken = config?.botToken?.trim() || '';
  const chatId = config?.chatId?.trim() || '';
  if (!botToken || !chatId) {
    throw new Error('Укажи Bot Token и Chat ID в «Профиль и бэкап»');
  }
  return { botToken, chatId };
}

export async function sendTelegramWeeklyReport(
  config: TelegramConfig | undefined,
  state: AppState,
  todayStr = getTodayStr()
): Promise<void> {
  const { botToken, chatId } = validateConfig(config);
  const lvl = getLevelProgress(getTotalXp(state));
  const streak = getStreakInfo(state, todayStr);
  const today = getDaySummary(state, todayStr);
  const fuel = getDailyFuelStatus(state, todayStr);
  const mass = getScaleFreeMassIndex(state, todayStr);
  const weekly = getWeeklyComparison(state, todayStr);
  const habitFx = getHabitGameEffects(state, todayStr);
  const monthEnd = getMonthEndProtection(todayStr);

  const cur = weekly.current;
  const prev = weekly.previous;

  const rows: Array<[string, string, string, string]> = [
    ['Показатель', 'Эта', 'Прошл', 'Динамика'],
    ['Плотная еда', String(cur.denseMeals), String(prev.denseMeals), formatDelta(cur.denseMeals, prev.denseMeals)],
    ['Тоннаж (кг)', String(cur.tonnageKg), String(prev.tonnageKg), formatDelta(cur.tonnageKg, prev.tonnageKg)],
    ['Отжимания', String(cur.pushups), String(prev.pushups), formatDelta(cur.pushups, prev.pushups)],
    ['Брусья', String(cur.dips), String(prev.dips), formatDelta(cur.dips, prev.dips)],
    ['Подтягиван.', String(cur.pullups), String(prev.pullups), formatDelta(cur.pullups, prev.pullups)],
    ['Планка', formatDurationRu(cur.plankSec), formatDurationRu(prev.plankSec), formatDelta(cur.plankSec, prev.plankSec, 'с')],
    ['Приседания', String(cur.squats), String(prev.squats), formatDelta(cur.squats, prev.squats)],
    ['Дней в строю', `${cur.activeDays}/7`, `${prev.activeDays}/7`, formatDelta(cur.activeDays, prev.activeDays)],
    [
      'Сон (ср. ч)',
      cur.avgSleepHours ? String(cur.avgSleepHours) : '—',
      prev.avgSleepHours ? String(prev.avgSleepHours) : '—',
      cur.avgSleepHours && prev.avgSleepHours
        ? formatDelta(Number((cur.avgSleepHours - prev.avgSleepHours).toFixed(1)), 0)
        : '—',
    ],
  ];

  const tableLines = rows.map(([name, c, p, d], idx) => {
    const line = `${padRight(name, 12)} │ ${padLeft(c, 5)} │ ${padLeft(p, 5)} │ ${d}`;
    return idx === 0 ? `${line}\n${'─'.repeat(13)}┼${'─'.repeat(7)}┼${'─'.repeat(7)}┼${'─'.repeat(10)}` : line;
  });

  const nameSafe = escapeHtml(state.profile.name);
  const rankSafe = escapeHtml(lvl.rank.title);
  const fuelEmoji = fuel.zone === 'surplus' ? '🟢' : fuel.zone === 'hold' ? '🟡' : '🔴';

  const message = [
    `<b>ОПОРА · Сводка (${todayStr})</b>`,
    `<blockquote><b>${nameSafe}</b> · Ур. <b>${lvl.level}</b> (${rankSafe})\nСерия: <b>${streak.currentStreak} дн.</b> (лучшая ${streak.bestStreak}) · Индекс набора: <b>${mass.score}%</b>\n${fuelEmoji} Топливо дня: <b>${escapeHtml(fuel.label)}</b> (${today.denseMeals}/3 плотн.)</blockquote>`,
    `<b>Сравнение недель (Эта vs Прошлая)</b>`,
    `<pre>${escapeHtml(tableLines.join('\n'))}</pre>`,
    `Индекс набора: <code>${progressBar(mass.score / 100)}</code> <b>${mass.score}%</b>`,
    `<blockquote expandable><b>Детали и Habit Tracker</b>\n• Сегодня: +${today.xpEarned} XP · тоннаж ${today.sackTonnageKg} кг · отжимания ${today.pushupsCount}\n• Habit Tracker: ${
      habitFx.connected
        ? `${habitFx.totalChecks} отм. (+${habitFx.veteranXp} XP) · ${
            habitFx.disciplineMultiplierActive ? 'множитель +15% активен' : 'множитель ждёт ≥50% привычек'
          }${habitFx.sleepHoursLatest ? ` · сон ${habitFx.sleepHoursLatest} ч` : ''}`
        : 'не подключён'
    }${
      monthEnd.active
        ? `\n• Фаза конца месяца (день ${monthEnd.dayOfMonth}/${monthEnd.daysInMonth}): активен режим удержания базы`
        : ''
    }</blockquote>`,
  ].join('\n\n');

  await callTelegramApi(botToken, 'sendMessage', {
    chat_id: chatId,
    text: message,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  });
}

export async function sendTelegramMonthReport(
  config: TelegramConfig | undefined,
  state: AppState,
  todayStr = getTodayStr()
): Promise<void> {
  const { botToken, chatId } = validateConfig(config);
  const lvl = getLevelProgress(getTotalXp(state));
  const streak = getStreakInfo(state, todayStr);
  const m = getMonthSummaryStats(state, todayStr);
  const mass = getScaleFreeMassIndex(state, todayStr);
  const habitFx = getHabitGameEffects(state, todayStr);

  const monthTable = [
    `Закрыто дней    │ ${m.activeDays} дн.`,
    `Плотных приёмов │ ${m.denseMeals}`,
    `Тоннаж мешка    │ ${m.tonnageKg.toLocaleString('ru-RU')} кг`,
    `Пик веса мешка  │ ${m.maxSackKg} кг`,
    `Отжиманий всего │ ${m.pushups}`,
    `Конец мес. (24+)│ ${m.endMonthActiveDays} дн.`,
  ].join('\n');

  const message = [
    `<b>ОПОРА · Итог месяца (${escapeHtml(m.monthName)} ${m.year})</b>`,
    `<blockquote>Уровень <b>${lvl.level}</b> · <b>${escapeHtml(lvl.rank.title)}</b>\nЛучшая серия: <b>${streak.bestStreak} дн.</b> · Индекс набора: <b>${mass.score}%</b></blockquote>`,
    `<pre>${escapeHtml(monthTable)}</pre>`,
    habitFx.connected
      ? `<blockquote>Habit Tracker за всё время: <b>${habitFx.totalChecks}</b> отметок (<b>+${habitFx.veteranXp} XP</b> к уровню)</blockquote>`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  await callTelegramApi(botToken, 'sendMessage', {
    chat_id: chatId,
    text: message,
    parse_mode: 'HTML',
  });
}

export async function sendTelegramInfographicCard(
  config: TelegramConfig | undefined,
  state: AppState,
  todayStr = getTodayStr()
): Promise<void> {
  const { botToken, chatId } = validateConfig(config);
  const lvl = getLevelProgress(getTotalXp(state));
  const streak = getStreakInfo(state, todayStr);
  const attrs = getAttributes(state);
  const mass = getScaleFreeMassIndex(state, todayStr);
  const fuel = getDailyFuelStatus(state, todayStr);
  const weekly = getWeeklyComparison(state, todayStr);
  const habitFx = getHabitGameEffects(state, todayStr);

  const W = 960;
  const H = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas недоступен в браузере');

  // Strict Black Minimalist Card
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);

  const drawCard = (x: number, y: number, w: number, h: number, radius = 24) => {
    ctx.fillStyle = '#0B0B0D';
    ctx.strokeStyle = '#27272A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
    ctx.stroke();
  };

  // Header
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 44px sans-serif';
  ctx.fillText('ОПОРА', 56, 84);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 22px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(todayStr, W - 56, 82);
  ctx.textAlign = 'left';

  // Hero Box
  drawCard(48, 118, W - 96, 190);
  ctx.fillStyle = '#A1A1AA';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(`УРОВЕНЬ ${lvl.level}  ·  ${lvl.rank.title.toUpperCase()}`, 80, 170);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 44px sans-serif';
  ctx.fillText(state.profile.name, 80, 226);

  // XP Bar
  const xpRatio = lvl.nextLevelXp > 0 ? lvl.currentLevelXp / lvl.nextLevelXp : 1;
  ctx.fillStyle = '#18181B';
  ctx.beginPath();
  ctx.roundRect(80, 254, W - 160, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(80, 254, Math.max(14, (W - 160) * xpRatio), 14, 7);
  ctx.fill();

  // 3 KPI Boxes
  const kpiW = (W - 96 - 32) / 3;
  const kpis = [
    { label: 'СЕРИЯ', val: `${streak.currentStreak} дн.`, sub: `рекорд ${streak.bestStreak} дн.`, color: '#F59E0B' },
    { label: 'ИНДЕКС НАБОРА', val: `${mass.score}%`, sub: fuel.label, color: '#10B981' },
    { label: 'СТАТЫ', val: `${attrs.mass}/${attrs.strength}/${attrs.stamina}`, sub: 'Масса · Сила · Каркас', color: '#E4E4E7' },
  ];
  kpis.forEach((k, i) => {
    const x = 48 + i * (kpiW + 16);
    drawCard(x, 332, kpiW, 148, 20);
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '600 18px sans-serif';
    ctx.fillText(k.label, x + 24, 372);
    ctx.fillStyle = k.color;
    ctx.font = '700 36px monospace';
    ctx.fillText(k.val, x + 24, 424);
    ctx.fillStyle = '#71717A';
    ctx.font = '500 17px sans-serif';
    ctx.fillText(k.sub, x + 24, 456);
  });

  // Weekly Comparison Table Card
  drawCard(48, 504, W - 96, 396);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 26px sans-serif';
  ctx.fillText('Сравнение недель: Эта vs Прошлая', 80, 552);

  const tableRows: Array<{ label: string; cur: number | string; prev: number | string; delta: string; up: boolean | null }> = [
    {
      label: 'Плотные приёмы',
      cur: weekly.current.denseMeals,
      prev: weekly.previous.denseMeals,
      delta: formatDelta(weekly.current.denseMeals, weekly.previous.denseMeals),
      up: weekly.current.denseMeals === weekly.previous.denseMeals ? null : weekly.current.denseMeals > weekly.previous.denseMeals,
    },
    {
      label: 'Тоннаж с мешком (кг)',
      cur: weekly.current.tonnageKg,
      prev: weekly.previous.tonnageKg,
      delta: formatDelta(weekly.current.tonnageKg, weekly.previous.tonnageKg),
      up: weekly.current.tonnageKg === weekly.previous.tonnageKg ? null : weekly.current.tonnageKg > weekly.previous.tonnageKg,
    },
    {
      label: 'Отжимания',
      cur: weekly.current.pushups,
      prev: weekly.previous.pushups,
      delta: formatDelta(weekly.current.pushups, weekly.previous.pushups),
      up: weekly.current.pushups === weekly.previous.pushups ? null : weekly.current.pushups > weekly.previous.pushups,
    },
    {
      label: 'Брусья / Подтягивания',
      cur: `${weekly.current.dips}/${weekly.current.pullups}`,
      prev: `${weekly.previous.dips}/${weekly.previous.pullups}`,
      delta: formatDelta(
        weekly.current.dips + weekly.current.pullups,
        weekly.previous.dips + weekly.previous.pullups
      ),
      up:
        weekly.current.dips + weekly.current.pullups ===
        weekly.previous.dips + weekly.previous.pullups
          ? null
          : weekly.current.dips + weekly.current.pullups >
            weekly.previous.dips + weekly.previous.pullups,
    },
    {
      label: 'Планка (сек)',
      cur: formatDurationRu(weekly.current.plankSec),
      prev: formatDurationRu(weekly.previous.plankSec),
      delta: formatDelta(weekly.current.plankSec, weekly.previous.plankSec, 'с'),
      up: weekly.current.plankSec === weekly.previous.plankSec ? null : weekly.current.plankSec > weekly.previous.plankSec,
    },
    {
      label: 'Приседания',
      cur: weekly.current.squats,
      prev: weekly.previous.squats,
      delta: formatDelta(weekly.current.squats, weekly.previous.squats),
      up: weekly.current.squats === weekly.previous.squats ? null : weekly.current.squats > weekly.previous.squats,
    },
    {
      label: 'Закрытые дни',
      cur: `${weekly.current.activeDays}/7`,
      prev: `${weekly.previous.activeDays}/7`,
      delta: formatDelta(weekly.current.activeDays, weekly.previous.activeDays),
      up: weekly.current.activeDays === weekly.previous.activeDays ? null : weekly.current.activeDays > weekly.previous.activeDays,
    },
  ];

  // Header row
  ctx.fillStyle = '#71717A';
  ctx.font = '600 16px sans-serif';
  ctx.fillText('ПОКАЗАТЕЛЬ', 80, 594);
  ctx.textAlign = 'right';
  ctx.fillText('ЭТА', 560, 594);
  ctx.fillText('ПРОШЛАЯ', 710, 594);
  ctx.fillText('ДИНАМИКА', 880, 594);
  ctx.textAlign = 'left';

  tableRows.forEach((row, idx) => {
    const y = 634 + idx * 41;
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(80, y - 24);
    ctx.lineTo(W - 80, y - 24);
    ctx.stroke();

    ctx.fillStyle = '#E4E4E7';
    ctx.font = '500 20px sans-serif';
    ctx.fillText(row.label, 80, y);

    ctx.textAlign = 'right';
    ctx.font = '700 20px monospace';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(String(row.cur), 560, y);

    ctx.fillStyle = '#A1A1AA';
    ctx.font = '500 20px monospace';
    ctx.fillText(String(row.prev), 710, y);

    ctx.fillStyle = row.up === true ? '#10B981' : row.up === false ? '#F43F5E' : '#71717A';
    ctx.font = '700 20px monospace';
    ctx.fillText(row.delta, 880, y);
    ctx.textAlign = 'left';
  });

  // Footer Habit Tracker Card
  drawCard(48, 922, W - 96, 110, 20);
  ctx.fillStyle = '#A1A1AA';
  ctx.font = '600 18px sans-serif';
  ctx.fillText('HABIT TRACKER СИНХРА', 80, 958);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 24px sans-serif';
  ctx.fillText(
    habitFx.connected
      ? `${habitFx.totalChecks} отметок (+${habitFx.veteranXp} XP) · ${
          habitFx.disciplineMultiplierActive ? 'бонус +15% активен' : 'без множителя'
        }${habitFx.sleepHoursLatest ? ` · сон ${habitFx.sleepHoursLatest} ч` : ''}`
      : 'Не подключён (подключи в разделе Прогресс)',
    80,
    1000
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Ошибка создания PNG'))), 'image/png');
  });

  const form = new FormData();
  form.append('chat_id', chatId);
  form.append('photo', blob, `opora-card-${todayStr}.png`);
  form.append(
    'caption',
    `<b>ОПОРА · ${todayStr}</b>\n<blockquote>Уровень ${lvl.level} (${escapeHtml(lvl.rank.title)}) · Серия ${streak.currentStreak} дн. · Индекс набора ${mass.score}%</blockquote>`
  );
  form.append('parse_mode', 'HTML');

  await callTelegramApi(botToken, 'sendPhoto', form);
}

export async function sendTelegramBackupDocument(
  config: TelegramConfig | undefined,
  state: AppState
): Promise<void> {
  const { botToken, chatId } = validateConfig(config);
  const dateStr = getTodayStr();
  const lvl = getLevelProgress(getTotalXp(state));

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

  const blob = new Blob([JSON.stringify(safePayload, null, 2)], { type: 'application/json' });
  const form = new FormData();
  form.append('chat_id', chatId);
  form.append('document', blob, `opora-save-${dateStr}.json`);
  form.append(
    'caption',
    `<b>Резервная копия «Опоры» (${dateStr})</b>\n<blockquote>Уровень ${lvl.level} · ${escapeHtml(lvl.rank.title)} · Загрузи этот файл в «Профиль и бэкап» на любом устройстве (токены вырезаны для безопасности)</blockquote>`
  );
  form.append('parse_mode', 'HTML');

  await callTelegramApi(botToken, 'sendDocument', form);
}

export async function sendTelegramMilestone(
  config: TelegramConfig | undefined,
  title: string,
  detail: string
): Promise<void> {
  if (!config?.botToken?.trim() || !config?.chatId?.trim() || !config.autoPushMilestones) {
    return;
  }
  const text = `<b>ОПОРА · Достижение</b>\n<blockquote><b>${escapeHtml(title)}</b>\n${escapeHtml(detail)}</blockquote>`;
  await callTelegramApi(config.botToken, 'sendMessage', {
    chat_id: config.chatId,
    text,
    parse_mode: 'HTML',
  });
}

export async function setTelegramWebhook(
  botToken: string,
  webhookUrl: string
): Promise<void> {
  const cleanUrl = webhookUrl.trim();
  if (!/^https:\/\/.+/.test(cleanUrl)) {
    throw new Error('Укажи HTTPS-ссылку на Cloudflare Worker (например, https://opora-bot....workers.dev)');
  }
  await callTelegramApi(botToken, 'setWebhook', { url: cleanUrl });
}

export async function deleteTelegramWebhook(botToken: string): Promise<void> {
  await callTelegramApi(botToken, 'deleteWebhook', { drop_pending_updates: false });
}
