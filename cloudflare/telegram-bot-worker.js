/**
 * «Опора» — Serverless Telegram Bot Worker (Cloudflare Workers)
 *
 * Возможности:
 * 1. Мгновенно просыпается на каждое сообщение в Telegram (~0.4 сек), разбирает текст и сразу отвечает «Успешно записал!».
 * 2. Мини-ИИ под ошибки Т9 и опечатки БЕЗ внешних API (ЙЦУКЕН-клавиатура + расстояние Дамерау-Левенштейна + словарь синонимов).
 * 3. Поддерживает множество команд в одном сообщении:
 *    - "брусья 10, отжимания 15, подтягивания 8, планка 1м 30с"
 *    - "брсуья 10 отжиания 12 планка 90" (без запятых и с опечатками)
 *    - "мешок 30кг 12", "приседания 25", "сфинксы 10"
 *    - "яйца", "творог", "плотный обед", "каша", "бутер"
 *    - "/status" (или "статус") — сводка за сегодня
 *    - "/undo" (или "отмена") — удалить последнюю запись
 * 4. Прямо обновляет opora-save.json в твоём GitHub Gist (автосинхра подтянет на ПК и телефон).
 *
 * Переменные окружения в Cloudflare Worker (Settings -> Variables and Secrets):
 *   TG_BOT_TOKEN      — токен бота от @BotFather
 *   GITHUB_TOKEN      — твой GitHub Personal Access Token (с правом gist)
 *   ALLOWED_CHAT_ID   — твой Telegram Chat ID (чтобы никто чужой не мог писать в твой трекер)
 *   OPORA_GIST_ID     — (необязательно) ID твоего Gist с opora-save.json — если не задан, найдётся сам
 *   TZ_OFFSET_HOURS   — (необязательно) часовой пояс в часах, по умолчанию 3 (Москва)
 *   SETUP_KEY         — (необязательно) пароль для эндпоинта /setup?key=...
 */

// --- ЙЦУКЕН соседние клавиши для мягкого штрафа при опечатках Т9 ---
const RU_NEIGHBORS = {
  й: 'цуф', ц: 'йуфыв', у: 'цквыа', к: 'уеапр', е: 'кнпро', н: 'егрол', г: 'ншролд', ш: 'гщлдж', щ: 'шзжэ', з: 'щхэ', х: 'зъ',
  ф: 'йцыч', ы: 'йцуфвчс', в: 'укымс', а: 'кепсм', п: 'енарм', р: 'нготп', о: 'гшлри', л: 'шщдор', д: 'щзжло', ж: 'зэхд', э: 'жзд',
  я: 'фч', ч: 'яфыс', с: 'ывам', м: 'апис', и: 'пртм', т: 'роьи', ь: 'тлб', б: 'ьдю', ю: 'бж',
};

function normWord(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9]/g, '');
}

function isNeighbor(a, b) {
  return Boolean(RU_NEIGHBORS[a]?.includes(b) || RU_NEIGHBORS[b]?.includes(a));
}

function weightedDamerauLevenshtein(a, b) {
  const n = a.length;
  const m = b.length;
  if (!n) return m;
  if (!m) return n;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 0; i <= n; i++) dp[i][0] = i;
  for (let j = 0; j <= m; j++) dp[0][j] = j;

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const ca = a[i - 1];
      const cb = b[j - 1];
      const subCost = ca === cb ? 0 : isNeighbor(ca, cb) ? 0.55 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + subCost
      );
      if (i > 1 && j > 1 && ca === b[j - 2] && a[i - 2] === cb) {
        val = Math.min(val, dp[i - 2][j - 2] + 0.75); // перестановка соседних букв Т9
      }
      dp[i][j] = val;
    }
  }
  return dp[n][m];
}

function wordSimilarity(inputRaw, aliasRaw) {
  const a = normWord(inputRaw);
  const b = normWord(aliasRaw);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length >= 4 && (b.startsWith(a) || a.startsWith(b))) {
    return 0.88;
  }
  const dist = weightedDamerauLevenshtein(a, b);
  const maxLen = Math.max(a.length, b.length);
  return Math.max(0, 1 - dist / maxLen);
}

const CATALOG = [
  {
    kind: 'workout',
    category: 'dips',
    title: 'Брусья',
    aliases: ['брусья', 'бруся', 'брусьях', 'брусьев', 'отжимания на брусьях'],
    defaultReps: 10,
  },
  {
    kind: 'workout',
    category: 'pullups',
    title: 'Подтягивания',
    aliases: ['подтягивания', 'подтягивание', 'подтяг', 'подтянулся', 'турник', 'подтягиваться'],
    defaultReps: 8,
  },
  {
    kind: 'workout',
    category: 'plank',
    title: 'Планка',
    aliases: ['планка', 'планку', 'планке', 'планочка', 'планк'],
    defaultDurationSec: 60,
  },
  {
    kind: 'workout',
    category: 'pushups',
    variation: 'basic',
    title: 'Отжимания (Базовые)',
    aliases: ['отжимания', 'отжим', 'отжался', 'отжиматься', 'базовые'],
    defaultReps: 15,
  },
  {
    kind: 'workout',
    category: 'pushups',
    variation: 'sphinx',
    title: 'Отжимания «Сфинкс»',
    aliases: ['сфинксы', 'сфинкс'],
    defaultReps: 8,
  },
  {
    kind: 'workout',
    category: 'pushups',
    variation: 'knuckle',
    title: 'Отжимания на кулаках',
    aliases: ['кулаки', 'на кулаках', 'кулаках'],
    defaultReps: 8,
  },
  {
    kind: 'workout',
    category: 'pushups',
    variation: 'russian',
    title: 'Русские отжимания',
    aliases: ['русские'],
    defaultReps: 6,
  },
  {
    kind: 'workout',
    category: 'pushups',
    variation: 'archer',
    title: 'Отжимания «Лучник»',
    aliases: ['лучники', 'лучник'],
    defaultReps: 6,
  },
  {
    kind: 'workout',
    category: 'squats',
    title: 'Приседания',
    aliases: ['приседания', 'присед', 'приседы', 'присел', 'приседал', 'ноги'],
    defaultReps: 20,
  },
  {
    kind: 'workout',
    category: 'sack',
    exercise: 'squats',
    title: 'Присед с мешком',
    aliases: ['мешок', 'мешка', 'мешком', 'мешок картошки', 'присед с мешком', 'тяга мешка', 'становая'],
    defaultWeightKg: 25,
    defaultReps: 12,
  },
  // Питание
  {
    kind: 'meal',
    mealType: 'dense_eggs',
    label: 'Яичница + гарнир',
    xp: 35,
    isDense: true,
    aliases: ['яйца', 'яичница', 'омлет', 'завтрак'],
  },
  {
    kind: 'meal',
    mealType: 'dense_cottage',
    label: 'Творог со сметаной',
    xp: 32,
    isDense: true,
    aliases: ['творог', 'сметана', 'сырники'],
  },
  {
    kind: 'meal',
    mealType: 'dense_dinner',
    label: 'Плотный домашний',
    xp: 40,
    isDense: true,
    aliases: ['ужин', 'обед', 'плотный', 'мясо', 'курица', 'гречка', 'рис', 'плов', 'макароны с мясом'],
  },
  {
    kind: 'meal',
    mealType: 'dense_porridge',
    label: 'Каша на молоке',
    xp: 30,
    isDense: true,
    aliases: ['каша', 'овсянка', 'манка', 'молоко'],
  },
  {
    kind: 'meal',
    mealType: 'dense_pasta_cheese',
    label: 'Макароны с сыром',
    xp: 30,
    isDense: true,
    aliases: ['макароны', 'паста', 'спагетти', 'сыр'],
  },
  {
    kind: 'meal',
    mealType: 'dense_bread_milk',
    label: 'Бутер + молоко',
    xp: 28,
    isDense: true,
    aliases: ['бутер', 'бутеры', 'бутерброд', 'бутерброды', 'кефир'],
  },
  {
    kind: 'meal',
    mealType: 'dense_snack',
    label: 'Плотный перекус',
    xp: 22,
    isDense: true,
    aliases: ['перекус', 'банан', 'орехи', 'йогурт'],
  },
  {
    kind: 'meal',
    mealType: 'light_meal',
    label: 'Лёгкое / Б/П',
    xp: 10,
    isDense: false,
    aliases: ['бп', 'дошик', 'роллтон', 'легкий', 'лапша'],
  },
];

function findBestMatch(phraseRaw) {
  const words = phraseRaw
    .trim()
    .split(/\s+/)
    .map(normWord)
    .filter(
      (w) =>
        w &&
        !/^\d+(?:кг|сек|мин|с|м|х|x)?$/.test(w) &&
        !['на', 'с', 'в', 'и', 'по', 'за', 'сек', 'мин', 'кг', 'раз', 'повт'].includes(w)
    );

  if (words.length === 0) return null;
  const joined = words.join(' ');
  const single = words[0];

  let best = { entry: null, score: 0, matchedAlias: '' };

  for (const item of CATALOG) {
    for (const alias of item.aliases) {
      const s1 = wordSimilarity(joined, alias);
      const s2 = words.length > 1 ? wordSimilarity(single, alias) : 0;
      const score = Math.max(s1, s2);
      if (score > best.score) {
        best = { entry: item, score, matchedAlias: alias };
      }
    }
  }

  return {
    rawLabel: words.join(' '),
    ...best,
  };
}

// Разбор времени для планки ("1м 30с", "1:30", "90с", "2 мин", "90", "2")
function parsePlankDurationSec(segment) {
  const text = segment.toLowerCase().replace(/,/g, '.');
  const colon = text.match(/(\d{1,2})\s*:\s*(\d{1,2})/);
  if (colon) {
    return Math.max(10, Math.min(1800, parseInt(colon[1], 10) * 60 + parseInt(colon[2], 10)));
  }

  let totalSec = 0;
  let matchedExplicit = false;
  const minMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:мин(?:ут[ыа]?)?|м\b)/i);
  if (minMatch) {
    totalSec += Math.round(parseFloat(minMatch[1]) * 60);
    matchedExplicit = true;
  }
  const secMatch = text.match(/(\d+)\s*(?:сек(?:унд[ыа]?)?|с\b)/i);
  if (secMatch) {
    totalSec += parseInt(secMatch[1], 10);
    matchedExplicit = true;
  }
  if (matchedExplicit && totalSec > 0) {
    return Math.max(10, Math.min(1800, totalSec));
  }

  const numMatch = text.match(/(\d+(?:\.\d+)?)/);
  if (numMatch) {
    const val = parseFloat(numMatch[1]);
    // Если человек написал "планка 2" — это явно 2 минуты; "планка 45" или "планка 90" — секунды
    if (val > 0 && val <= 10) return Math.round(val * 60);
    return Math.max(10, Math.min(1800, Math.round(val)));
  }
  return 60;
}

// Разбиение строки без запятых вида "брусья 10 отжимания 15 планка 1м 30с" на отдельные команды
function splitMessageToSegments(rawText) {
  const preSplit = rawText
    .replace(/\r/g, '\n')
    .split(/[,;\n+]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const segments = [];
  for (const chunk of preSplit) {
    // Разрезаем после числа (и опциональной единицы кг/с/сек/мин/м/раз), если за ним начинается новое слово-упражнение
    const sub = chunk.replace(
      /(\d+(?:[:.,]\d+)?(?:\s*(?:кг|сек|мин|раз|повт|с|м))?)\s+(?=(?!(?:сек|мин|кг|раз|повт)\b)[а-яёa-z]{3,})/gi,
      '$1|'
    );
    for (const part of sub.split('|')) {
      const clean = part.trim();
      if (clean) segments.push(clean);
    }
  }
  return segments;
}

function calcEntryXp(entry, nums, segmentText) {
  if (entry.kind === 'meal') {
    return {
      kind: 'meal',
      xp: entry.xp,
      mealType: entry.mealType,
      label: entry.label,
      isDense: entry.isDense,
    };
  }

  if (entry.category === 'plank') {
    const sec = parsePlankDurationSec(segmentText);
    const effective = Math.min(sec, 240) + Math.max(0, sec - 240) * 0.4;
    const xp = Math.max(8, Math.round(effective * 0.35));
    const min = Math.floor(sec / 60);
    const rem = sec % 60;
    const durText = sec < 60 ? `${sec} сек` : rem === 0 ? `${min} мин` : `${min}м ${rem}с`;
    return {
      kind: 'workout',
      category: 'plank',
      label: `Планка (${durText})`,
      reps: 1,
      sets: 1,
      durationSec: sec,
      xp,
      tonnageKg: 0,
      summaryLine: `Планка (${durText})`,
    };
  }

  if (entry.category === 'sack') {
    const kgMatch = segmentText.match(/(\d+)\s*кг/i);
    let weightKg = kgMatch ? parseInt(kgMatch[1], 10) : nums[0] || entry.defaultWeightKg;
    let reps = kgMatch ? (nums.find((n) => n !== weightKg) || entry.defaultReps) : (nums[1] || entry.defaultReps);
    weightKg = Math.max(5, Math.min(80, weightKg));
    reps = Math.max(1, Math.min(100, reps));
    const effective = Math.min(reps, 35) + Math.max(0, reps - 35) * 0.3;
    const bonus = (weightKg >= 25 ? 8 : 0) + (weightKg >= 35 ? 8 : 0) + (weightKg >= 45 ? 12 : 0);
    const xp = Math.max(8, Math.round(((weightKg * effective) / 14 + bonus) * 1.15));
    return {
      kind: 'workout',
      category: 'sack',
      exercise: 'squats',
      label: `Присед с мешком (${weightKg} кг)`,
      weightKg,
      reps,
      sets: 1,
      xp,
      tonnageKg: weightKg * reps,
      summaryLine: `Мешок ${weightKg} кг × ${reps}`,
    };
  }

  const reps = Math.max(1, Math.min(500, nums[0] || entry.defaultReps || 10));
  if (entry.category === 'dips') {
    const eff = Math.min(reps, 35) + Math.max(0, reps - 35) * 0.4;
    return {
      kind: 'workout',
      category: 'dips',
      label: 'Брусья',
      reps,
      sets: 1,
      xp: Math.max(8, Math.round(eff * 2.2)),
      tonnageKg: 0,
      summaryLine: `Брусья × ${reps}`,
    };
  }
  if (entry.category === 'pullups') {
    const eff = Math.min(reps, 25) + Math.max(0, reps - 25) * 0.5;
    return {
      kind: 'workout',
      category: 'pullups',
      label: 'Подтягивания',
      reps,
      sets: 1,
      xp: Math.max(10, Math.round(eff * 3.0)),
      tonnageKg: 0,
      summaryLine: `Подтягивания × ${reps}`,
    };
  }
  if (entry.category === 'squats') {
    const eff = Math.min(reps, 50) + Math.max(0, reps - 50) * 0.35;
    return {
      kind: 'workout',
      category: 'squats',
      label: 'Приседания без веса',
      reps,
      sets: 1,
      xp: Math.max(8, Math.round(eff * 1.1)),
      tonnageKg: 0,
      summaryLine: `Приседания × ${reps}`,
    };
  }

  // pushups
  const multMap = { basic: 1.4, sphinx: 2.0, knuckle: 2.4, russian: 2.6, archer: 2.8 };
  const variation = entry.variation || 'basic';
  const eff = Math.min(reps, 45) + Math.max(0, reps - 45) * 0.4;
  return {
    kind: 'workout',
    category: 'pushups',
    variation,
    label: entry.title,
    reps,
    sets: 1,
    xp: Math.max(6, Math.round(eff * (multMap[variation] || 1.4))),
    tonnageKg: 0,
    summaryLine: `${entry.title} × ${reps}`,
  };
}

function parseUserMessage(text) {
  const segments = splitMessageToSegments(text);
  const recognized = [];
  const corrections = [];
  const uncertain = [];
  const unknown = [];

  for (const seg of segments) {
    const match = findBestMatch(seg);
    if (!match || !match.rawLabel) {
      if (seg.trim()) unknown.push(seg.trim());
      continue;
    }

    if (match.score >= 0.65 && match.entry) {
      const nums = (seg.match(/\d+/g) || []).map((n) => parseInt(n, 10));
      const parsed = calcEntryXp(match.entry, nums, seg);
      recognized.push(parsed);
      if (match.score < 0.99 && match.rawLabel !== match.matchedAlias) {
        corrections.push(`«${match.rawLabel}» → ${match.entry.title}`);
      }
    } else if (match.score >= 0.46 && match.entry) {
      uncertain.push({ raw: seg.trim(), guess: match.entry.title });
    } else {
      unknown.push(seg.trim());
    }
  }

  return { recognized, corrections, uncertain, unknown };
}

function getLocalDateStr(tzOffsetHours = 3) {
  const now = new Date(Date.now() + Number(tzOffsetHours) * 3600 * 1000);
  return now.toISOString().slice(0, 10);
}

async function resolveOporaGistId(env) {
  if (env.OPORA_GIST_ID && env.OPORA_GIST_ID.trim()) {
    return env.OPORA_GIST_ID.trim();
  }
  const res = await fetch('https://api.github.com/gists?per_page=30', {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      'User-Agent': 'Opora-Telegram-Worker',
    },
  });
  if (!res.ok) throw new Error(`GitHub Gists error ${res.status}`);
  const list = await res.json();
  const found = list.find((g) => g.files && g.files['opora-save.json']);
  if (!found) throw new Error('В GitHub не найден Gist с opora-save.json. Сначала нажми «Сохранить в Gist» в Опоре.');
  return found.id;
}

async function fetchOporaGist(env, gistId) {
  const res = await fetch(`https://api.github.com/gists/${gistId}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      'User-Agent': 'Opora-Telegram-Worker',
    },
  });
  if (!res.ok) throw new Error(`Gist read error ${res.status}`);
  const gist = await res.json();
  const file = gist.files?.['opora-save.json'] || Object.values(gist.files || {})[0];
  if (!file?.content) throw new Error('Файл opora-save.json пустой или не найден');
  return JSON.parse(file.content);
}

async function saveOporaGist(env, gistId, state) {
  const res = await fetch(`https://api.github.com/gists/${gistId}`, {
    method: 'PATCH',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      'Content-Type': 'application/json',
      'User-Agent': 'Opora-Telegram-Worker',
    },
    body: JSON.stringify({
      files: {
        'opora-save.json': {
          content: JSON.stringify(state, null, 2),
        },
      },
    }),
  });
  if (!res.ok) throw new Error(`Gist save error ${res.status}`);
}

async function sendTg(env, chatId, text) {
  await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
    }),
  });
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. Быстрая авто-настройка Webhook из браузера (без VPN!)
    if (request.method === 'GET' && url.pathname === '/setup') {
      if (env.SETUP_KEY && url.searchParams.get('key') !== env.SETUP_KEY) {
        return new Response('Forbidden: invalid key', { status: 403 });
      }
      if (!env.TG_BOT_TOKEN) {
        return new Response('Missing TG_BOT_TOKEN in Cloudflare Variables', { status: 500 });
      }
      const webhookUrl = `${url.origin}/`;
      const tgRes = await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/setWebhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: webhookUrl }),
      });
      const tgJson = await tgRes.json();
      return new Response(
        `Webhook set to ${webhookUrl}\nTelegram response: ${JSON.stringify(tgJson, null, 2)}`,
        { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
      );
    }

    if (request.method === 'GET') {
      return new Response('Opora Telegram Bot Worker is active.', { status: 200 });
    }

    if (request.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405 });
    }

    try {
      const update = await request.json();
      const msg = update.message || update.edited_message;
      if (!msg || !msg.text) {
        return new Response('OK', { status: 200 });
      }

      const chatId = String(msg.chat.id);
      if (env.ALLOWED_CHAT_ID && String(env.ALLOWED_CHAT_ID).trim() !== chatId) {
        await sendTg(env, chatId, `⛔ Доступ закрыт. Твой Chat ID: <code>${esc(chatId)}</code>`);
        return new Response('OK', { status: 200 });
      }

      const rawText = msg.text.trim();
      const cmd = rawText.toLowerCase();

      if (cmd === '/start' || cmd === '/help' || cmd === 'помощь') {
        const help = [
          `<b>ОПОРА · Бот на связи</b>`,
          `Пиши мне прямо в чат — сразу запишу в Gist (понимаю Т9 и без запятых):`,
          `<blockquote>• <code>брусья 10, отжимания 15, подтягивания 8</code>\n• <code>планка 1м 30с</code> или <code>планка 90</code>\n• <code>мешок 30кг 12</code> или <code>приседания 25</code>\n• <code>яйца</code>, <code>творог</code>, <code>плотный обед</code>, <code>каша</code>\n• <code>статус</code> — итоги за сегодня · <code>отмена</code> — удалить последнюю запись</blockquote>`,
          `Твой Chat ID: <code>${esc(chatId)}</code>`,
        ].join('\n\n');
        await sendTg(env, chatId, help);
        return new Response('OK', { status: 200 });
      }

      if (!env.GITHUB_TOKEN) {
        await sendTg(env, chatId, '❌ В настройках Cloudflare Worker не указан <code>GITHUB_TOKEN</code>.');
        return new Response('OK', { status: 200 });
      }

      const gistId = await resolveOporaGistId(env);
      const state = await fetchOporaGist(env, gistId);
      const tz = env.TZ_OFFSET_HOURS ? Number(env.TZ_OFFSET_HOURS) : 3;
      const todayStr = getLocalDateStr(tz);

      if (cmd === '/status' || cmd === 'статус' || cmd === 'итог' || cmd === 'сводка') {
        const dayWorkouts = (state.workouts || []).filter((w) => w.date === todayStr);
        const dayMeals = (state.meals || []).filter((m) => m.date === todayStr);
        const dense = dayMeals.filter((m) => m.isDense).length;
        const pushups = dayWorkouts.filter((w) => w.category === 'pushups').reduce((s, w) => s + w.reps * (w.sets || 1), 0);
        const dips = dayWorkouts.filter((w) => w.category === 'dips').reduce((s, w) => s + w.reps * (w.sets || 1), 0);
        const pullups = dayWorkouts.filter((w) => w.category === 'pullups').reduce((s, w) => s + w.reps * (w.sets || 1), 0);
        const plank = dayWorkouts.filter((w) => w.category === 'plank').reduce((s, w) => s + (w.durationSec ?? w.reps) * (w.sets || 1), 0);
        const tonnage = dayWorkouts.filter((w) => w.category === 'sack').reduce((s, w) => s + (w.tonnageKg || 0), 0);
        const xp = dayMeals.reduce((s, m) => s + m.xp, 0) + dayWorkouts.reduce((s, w) => s + w.xp, 0);

        const text = [
          `<b>ОПОРА · Сводка за ${todayStr}</b>`,
          `<pre>Плотная еда  │ ${dense}/3\nОтжимания    │ ${pushups}\nБрусья       │ ${dips}\nПодтягивания │ ${pullups}\nПланка       │ ${plank} сек\nТоннаж мешка │ ${Math.round(tonnage)} кг\nОпыт за день │ +${xp} XP</pre>`,
        ].join('\n\n');
        await sendTg(env, chatId, text);
        return new Response('OK', { status: 200 });
      }

      if (cmd === '/undo' || cmd === 'отмена') {
        const lastW = state.workouts?.[state.workouts.length - 1];
        const lastM = state.meals?.[state.meals.length - 1];
        if (!lastW && !lastM) {
          await sendTg(env, chatId, 'Удалять нечего — записей пока нет.');
          return new Response('OK', { status: 200 });
        }
        let removedLabel = '';
        let removedId = '';
        if (!lastM || (lastW && lastW.timestamp >= lastM.timestamp)) {
          removedLabel = `${lastW.label} (${lastW.category === 'plank' ? `${lastW.durationSec ?? lastW.reps}с` : `×${lastW.reps}`})`;
          removedId = lastW.id;
          state.workouts.pop();
        } else {
          removedLabel = lastM.label;
          removedId = lastM.id;
          state.meals.pop();
        }
        state.deletedIds = [...(state.deletedIds || []), removedId].slice(-300);
        state.updatedAt = Date.now();
        await saveOporaGist(env, gistId, state);
        await sendTg(env, chatId, `↩️ Удалил последнюю запись: <b>${esc(removedLabel)}</b>`);
        return new Response('OK', { status: 200 });
      }

      // Парсинг произвольного сообщения (с Т9-исправлением)
      const parsed = parseUserMessage(rawText);
      const now = Date.now();

      if (parsed.recognized.length === 0) {
        const lines = ['🤔 <b>Не удалось распознать команду.</b>'];
        if (parsed.uncertain.length > 0) {
          lines.push(
            parsed.uncertain
              .map((u) => `• Возможно, <b>«${esc(u.raw)}»</b> — это <b>${esc(u.guess)}</b>? Напиши чуть точнее.`)
              .join('\n')
          );
        } else if (parsed.unknown.length > 0) {
          lines.push(`Не понял: <i>${esc(parsed.unknown.join(', '))}</i>`);
        }
        lines.push('Пример: <code>брусья 10, отжимания 15, подтягивания 8, планка 1м 30с</code>');
        await sendTg(env, chatId, lines.join('\n\n'));
        return new Response('OK', { status: 200 });
      }

      state.workouts = state.workouts || [];
      state.meals = state.meals || [];

      const existingIds = new Set([
        ...state.workouts.map((w) => w.id),
        ...state.meals.map((m) => m.id),
      ]);

      let addedXp = 0;
      const addedLines = [];

      parsed.recognized.forEach((item, idx) => {
        const entryId = `tg-${update.update_id}-${idx}`;
        if (existingIds.has(entryId)) return;

        addedXp += item.xp;
        if (item.kind === 'meal') {
          state.meals.push({
            id: entryId,
            date: todayStr,
            timestamp: now + idx,
            type: item.mealType,
            label: item.label,
            xp: item.xp,
            isDense: item.isDense,
          });
          addedLines.push(`• ${esc(item.label)} (+${item.xp} XP)`);
        } else {
          state.workouts.push({
            id: entryId,
            date: todayStr,
            timestamp: now + idx,
            category: item.category,
            label: item.label,
            ...(item.weightKg !== undefined ? { weightKg: item.weightKg } : {}),
            reps: item.reps,
            sets: item.sets,
            ...(item.durationSec !== undefined ? { durationSec: item.durationSec } : {}),
            ...(item.variation ? { variation: item.variation } : {}),
            ...(item.exercise ? { exercise: item.exercise } : {}),
            xp: item.xp,
            tonnageKg: item.tonnageKg,
          });
          addedLines.push(`• ${esc(item.summaryLine)} (+${item.xp} XP)`);
        }
      });

      if (addedLines.length > 0) {
        state.updatedAt = now;
        await saveOporaGist(env, gistId, state);
      }

      const replyParts = [
        `✅ <b>Успешно записал!</b> (+${addedXp} XP)`,
        `<blockquote>${addedLines.join('\n')}</blockquote>`,
      ];

      if (parsed.corrections.length > 0) {
        replyParts.push(`🧠 <i>Т9 понял как: ${esc(parsed.corrections.join(', '))}</i>`);
      }
      if (parsed.uncertain.length > 0) {
        replyParts.push(
          `❓ <b>Не уверен:</b> ${parsed.uncertain
            .map((u) => `«${esc(u.raw)}» → ${esc(u.guess)}?`)
            .join('; ')}`
        );
      }
      if (parsed.unknown.length > 0) {
        replyParts.push(`⚠️ <b>Не распознал:</b> ${esc(parsed.unknown.join(', '))}`);
      }

      await sendTg(env, chatId, replyParts.join('\n\n'));
      return new Response('OK', { status: 200 });
    } catch (err) {
      return new Response(String(err), { status: 200 });
    }
  },
};
