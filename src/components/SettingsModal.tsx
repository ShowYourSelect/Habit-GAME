import React, { useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  CloudDownload,
  CloudUpload,
  Copy,
  Download,
  Image as ImageIcon,
  Link2,
  Moon,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Smartphone,
  Sun,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AppState, GitHubSyncConfig, TelegramConfig, UserProfile } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { pullOporaFromGist, pushOporaToGist } from '../engine/githubSync';
import {
  deleteTelegramWebhook,
  detectTelegramChatId,
  setTelegramWebhook,
} from '../engine/telegram';
import telegramBotWorkerCode from '../../cloudflare/telegram-bot-worker.js?raw';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  state: AppState;
  lastSyncError?: string | null;
  onSyncNow: () => Promise<{ pulledNewData: boolean; gistId: string } | null>;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onUpdateSyncConfig: (patch: Partial<GitHubSyncConfig>) => void;
  onUpdateTelegramConfig: (patch: Partial<TelegramConfig>) => void;
  onSendTelegram: (kind: 'weekly' | 'card' | 'month' | 'backup') => Promise<void>;
  onImportState: (imported: AppState) => void;
  onResetAll: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  state,
  lastSyncError,
  onSyncNow,
  onUpdateProfile,
  onUpdateSyncConfig,
  onUpdateTelegramConfig,
  onSendTelegram,
  onImportState,
  onResetAll,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [name, setName] = useState(state.profile.name);
  const [heightCm, setHeightCm] = useState(String(state.profile.heightCm));
  const [startWeight, setStartWeight] = useState(String(state.profile.startWeightKg));
  const [targetWeight, setTargetWeight] = useState(String(state.profile.targetWeightKg));
  const [pushupGoal, setPushupGoal] = useState(String(state.profile.dailyPushupGoal));

  const [importText, setImportText] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [gistStatus, setGistStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [tgBusy, setTgBusy] = useState(false);
  const [tgStatus, setTgStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showBotGuide, setShowBotGuide] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const tgConfig = state.telegram || {
    botToken: '',
    chatId: '',
    workerUrl: '',
    autoPushMilestones: false,
    lastSentAt: null,
  };

  const handleDetectChatId = async () => {
    setTgBusy(true);
    setTgStatus(null);
    try {
      const { chatId, label } = await detectTelegramChatId(tgConfig.botToken);
      onUpdateTelegramConfig({ chatId });
      setTgStatus({ text: `Найден Chat ID (${label}): ${chatId}`, ok: true });
    } catch (err) {
      setTgStatus({
        text: err instanceof Error ? err.message : 'Ошибка поиска Chat ID',
        ok: false,
      });
    } finally {
      setTgBusy(false);
    }
  };

  const handleTgAction = async (kind: 'weekly' | 'card' | 'month' | 'backup') => {
    setTgBusy(true);
    setTgStatus(null);
    try {
      await onSendTelegram(kind);
      setTgStatus({ text: 'Отправлено в Telegram', ok: true });
    } catch (err) {
      setTgStatus({
        text: err instanceof Error ? err.message : 'Ошибка отправки в Telegram',
        ok: false,
      });
    } finally {
      setTgBusy(false);
    }
  };

  const handleSetWebhook = async () => {
    setTgBusy(true);
    setTgStatus(null);
    try {
      await setTelegramWebhook(tgConfig.botToken, tgConfig.workerUrl || '');
      setTgStatus({ text: 'Webhook подключён — бот теперь отвечает в Telegram', ok: true });
    } catch (err) {
      setTgStatus({
        text: err instanceof Error ? err.message : 'Ошибка подключения Webhook',
        ok: false,
      });
    } finally {
      setTgBusy(false);
    }
  };

  const handleDeleteWebhook = async () => {
    setTgBusy(true);
    setTgStatus(null);
    try {
      await deleteTelegramWebhook(tgConfig.botToken);
      setTgStatus({ text: 'Webhook отключён (Найти Chat ID снова работает)', ok: true });
    } catch (err) {
      setTgStatus({
        text: err instanceof Error ? err.message : 'Ошибка отключения Webhook',
        ok: false,
      });
    } finally {
      setTgBusy(false);
    }
  };

  const handleCopyWorkerCode = async () => {
    try {
      await navigator.clipboard.writeText(telegramBotWorkerCode);
      setTgStatus({
        text: 'Код бота скопирован — вставь его в Cloudflare Worker',
        ok: true,
      });
    } catch {
      setTgStatus({
        text: 'Не удалось скопировать автоматически — скачай файл ниже или открой Raw на GitHub',
        ok: false,
      });
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const h = parseInt(heightCm, 10);
    const sw = parseFloat(startWeight.replace(',', '.'));
    const tw = parseFloat(targetWeight.replace(',', '.'));
    const pg = parseInt(pushupGoal, 10);

    onUpdateProfile({
      name: name.trim() || 'Атлет',
      heightCm: !Number.isNaN(h) && h >= 120 && h <= 230 ? h : state.profile.heightCm,
      startWeightKg:
        !Number.isNaN(sw) && sw >= 30 && sw <= 180
          ? Number(sw.toFixed(1))
          : state.profile.startWeightKg,
      targetWeightKg:
        !Number.isNaN(tw) && tw >= 35 && tw <= 200
          ? Number(tw.toFixed(1))
          : state.profile.targetWeightKg,
      dailyPushupGoal:
        !Number.isNaN(pg) && pg >= 20 && pg <= 400 ? pg : state.profile.dailyPushupGoal,
    });
    setStatusMsg('Профиль обновлён');
    setTimeout(() => setStatusMsg(null), 2500);
  };

  const handleSmartSyncGist = async () => {
    setCloudBusy(true);
    setGistStatus(null);
    try {
      const res = await onSyncNow();
      if (!res) {
        setGistStatus({ text: 'Укажи GitHub токен (ghp_...)', ok: false });
      } else {
        const msg = res.pulledNewData
          ? `Синхронизировано и объединено (${res.gistId.slice(0, 8)}...)`
          : `Актуально в Gist (${res.gistId.slice(0, 8)}...)`;
        setGistStatus({ text: msg, ok: true });
      }
    } catch (err) {
      setGistStatus({
        text: err instanceof Error ? err.message : 'Ошибка синхронизации с Gist',
        ok: false,
      });
    } finally {
      setCloudBusy(false);
    }
  };

  const handlePushGist = async () => {
    setCloudBusy(true);
    setGistStatus(null);
    try {
      const { gistId, syncedAt } = await pushOporaToGist(state);
      onUpdateSyncConfig({ oporaGistId: gistId, lastOporaSyncAt: syncedAt });
      setGistStatus({ text: `Сохранено в Gist (${gistId.slice(0, 8)}...)`, ok: true });
    } catch (err) {
      setGistStatus({
        text: err instanceof Error ? err.message : 'Ошибка отправки в Gist',
        ok: false,
      });
    } finally {
      setCloudBusy(false);
    }
  };

  const handlePullGist = async () => {
    setCloudBusy(true);
    setGistStatus(null);
    try {
      const pulled = await pullOporaFromGist(
        state.githubSync.token,
        state.githubSync.oporaGistId
      );
      onImportState({
        ...pulled,
        githubSync: {
          ...pulled.githubSync,
          token: state.githubSync.token,
          oporaGistId: pulled.githubSync?.oporaGistId || state.githubSync.oporaGistId,
          lastOporaSyncAt: Date.now(),
        },
      });
      setGistStatus({ text: 'Прогресс загружен с GitHub Gist', ok: true });
    } catch (err) {
      setGistStatus({
        text: err instanceof Error ? err.message : 'Ошибка загрузки из Gist',
        ok: false,
      });
    } finally {
      setCloudBusy(false);
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `opora-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Резервная копия скачана');
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(state));
      setStatusMsg('JSON скопирован в буфер обмена');
    } catch {
      setStatusMsg('Не удалось скопировать — используй скачивание файла');
    }
  };

  const processImportedJson = (raw: string) => {
    try {
      const parsed = JSON.parse(raw) as AppState;
      if (!parsed || typeof parsed !== 'object' || !parsed.profile) {
        setStatusMsg('Ошибка: неверный формат сохранения');
        return;
      }
      onImportState(parsed);
      setImportText('');
      setStatusMsg('Сохранение успешно восстановлено');
    } catch {
      setStatusMsg('Ошибка чтения JSON');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        processImportedJson(reader.result);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0B0B0D] rounded-t-3xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Профиль и синхронизация
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {statusMsg && (
          <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs sm:text-sm font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* Theme & Sound */}
        <div className="space-y-3">
          <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            Тема (Чёрная / Белая) и звук
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => onUpdateProfile({ theme: 'dark' })}
              className={`min-h-[42px] px-3 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                state.profile.theme === 'dark'
                  ? 'bg-black text-white border border-zinc-700'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <Moon className="w-4 h-4" /> Чёрный минимализм
            </button>
            <button
              type="button"
              onClick={() => onUpdateProfile({ theme: 'light' })}
              className={`min-h-[42px] px-3 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                state.profile.theme === 'light'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Sun className="w-4 h-4" /> Белый минимализм
            </button>
          </div>

          <button
            type="button"
            onClick={() => onUpdateProfile({ soundEnabled: !state.profile.soundEnabled })}
            className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-sm font-medium hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors"
          >
            <span>Звуковые эффекты</span>
            <span className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
              {state.profile.soundEnabled ? (
                <>
                  <Volume2 className="w-4 h-4 text-emerald-600" /> Включены
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4" /> Выкл
                </>
              )}
            </span>
          </button>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            На iOS в PWA звук работает при выключенном боковом переключателе беззвучного режима на iPhone.
          </p>

          {!isInstalled && (
            <div className="pt-1">
              {isInstallable ? (
                <button
                  type="button"
                  onClick={install}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <Smartphone className="w-4 h-4" /> Установить на рабочий стол / экран
                </button>
              ) : isIOS ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide((v) => !v)}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-medium flex items-center justify-center gap-2"
                  >
                    <Smartphone className="w-4 h-4" /> Как добавить на экран iPhone
                  </button>
                  {showIOSGuide && (
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 px-1">
                      1. Нажми кнопку «Поделиться» в Safari. 2. Выбери «На экран Домой».
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Для установки на ПК/Android нажми на значок установки в адресной строке браузера.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Cloud Sync Opora via GitHub Gist */}
        <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Синхронизация «Опоры» (ПК ↔ телефон через Gist)
            </div>
            {state.githubSync.lastOporaSyncAt && (
              <span className="text-[11px] font-mono-num text-zinc-400">
                {new Date(state.githubSync.lastOporaSyncAt).toLocaleTimeString('ru-RU', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Вставь один и тот же GitHub Token (с правом gist) на ПК и на телефоне — Gist сохранений найдётся или создастся сам.
          </p>
          {(gistStatus || lastSyncError) && (
            <div
              className={`px-3 py-2 rounded-xl text-xs font-medium ${
                gistStatus?.ok
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900'
              }`}
            >
              {gistStatus ? gistStatus.text : `Автосинхронизация: ${lastSyncError}`}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="password"
              placeholder="GitHub Token (ghp_...)"
              value={state.githubSync.token}
              onChange={(e) => onUpdateSyncConfig({ token: e.target.value })}
              className="min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black font-mono-num text-xs"
            />
            <input
              type="text"
              placeholder="Gist ID Опоры (найдётся или создастся сам)"
              value={state.githubSync.oporaGistId}
              onChange={(e) => onUpdateSyncConfig({ oporaGistId: e.target.value })}
              className="min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black font-mono-num text-xs"
            />
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateSyncConfig({
                autoSyncOporaGist: state.githubSync.autoSyncOporaGist === false,
              })
            }
            className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-900"
          >
            <span>Автосинхронизация при запуске и после записей</span>
            <span
              className={`font-semibold ${
                state.githubSync.autoSyncOporaGist !== false
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-zinc-400'
              }`}
            >
              {state.githubSync.autoSyncOporaGist !== false ? 'Вкл' : 'Выкл'}
            </span>
          </button>
          <button
            type="button"
            disabled={cloudBusy || !state.githubSync.token.trim()}
            onClick={handleSmartSyncGist}
            className="w-full min-h-[42px] px-3 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
          >
            <RefreshCw className={`w-4 h-4 ${cloudBusy ? 'animate-spin' : ''}`} />{' '}
            Синхронизировать сейчас (объединить ПК и телефон)
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={cloudBusy || !state.githubSync.token.trim()}
              onClick={handlePushGist}
              className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-900 disabled:opacity-40"
            >
              <CloudUpload className="w-4 h-4" /> Сохранить в Gist
            </button>
            <button
              type="button"
              disabled={cloudBusy || !state.githubSync.token.trim()}
              onClick={handlePullGist}
              className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-900 disabled:opacity-40"
            >
              <CloudDownload className="w-4 h-4" /> Загрузить с Gist
            </button>
          </div>
        </div>

        {/* Telegram Bot (Serverless Browser API) */}
        <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
          <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            Telegram-бот (без сервера, напрямую с сайта)
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Создай бота в @BotFather, напиши ему /start и нажми «Найти Chat ID» (или узнай свой ID через @userinfobot и вставь вручную).
          </p>
          {tgStatus && (
            <div
              className={`px-3 py-2 rounded-xl text-xs font-medium ${
                tgStatus.ok
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900'
              }`}
            >
              {tgStatus.text}
            </div>
          )}
          <div className="space-y-2">
            <input
              type="password"
              placeholder="Bot Token (например, 7123456:AAF...)"
              value={tgConfig.botToken}
              onChange={(e) => onUpdateTelegramConfig({ botToken: e.target.value })}
              className="w-full min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black font-mono-num text-xs"
            />
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Chat ID (найдётся кнопкой справа)"
                value={tgConfig.chatId}
                onChange={(e) => onUpdateTelegramConfig({ chatId: e.target.value })}
                className="flex-1 min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black font-mono-num text-xs"
              />
              <button
                type="button"
                disabled={tgBusy || !tgConfig.botToken.trim()}
                onClick={handleDetectChatId}
                className="min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold flex items-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-900 disabled:opacity-40 whitespace-nowrap"
              >
                <Search className="w-3.5 h-3.5" /> Найти Chat ID
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onUpdateTelegramConfig({ autoPushMilestones: !tgConfig.autoPushMilestones })
            }
            className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-900"
          >
            <span>Авто-уведомление при новом ранге и рекорде мешка</span>
            <span
              className={`font-semibold ${
                tgConfig.autoPushMilestones
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-zinc-400'
              }`}
            >
              {tgConfig.autoPushMilestones ? 'Вкл' : 'Выкл'}
            </span>
          </button>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              disabled={tgBusy || !tgConfig.botToken.trim() || !tgConfig.chatId.trim()}
              onClick={() => handleTgAction('weekly')}
              className="min-h-[40px] px-2.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" /> Таблица
            </button>
            <button
              type="button"
              disabled={tgBusy || !tgConfig.botToken.trim() || !tgConfig.chatId.trim()}
              onClick={() => handleTgAction('card')}
              className="min-h-[40px] px-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-900 disabled:opacity-40"
            >
              <ImageIcon className="w-3.5 h-3.5" /> Карточка
            </button>
            <button
              type="button"
              disabled={tgBusy || !tgConfig.botToken.trim() || !tgConfig.chatId.trim()}
              onClick={() => handleTgAction('month')}
              className="min-h-[40px] px-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-900 disabled:opacity-40"
            >
              Месяц
            </button>
            <button
              type="button"
              disabled={tgBusy || !tgConfig.botToken.trim() || !tgConfig.chatId.trim()}
              onClick={() => handleTgAction('backup')}
              className="min-h-[40px] px-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-900 disabled:opacity-40"
            >
              Бэкап
            </button>
          </div>

          <div className="pt-2 space-y-2 border-t border-zinc-100 dark:border-zinc-900">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                Обратная связь: писать боту команды (Cloudflare Worker)
              </span>
              <button
                type="button"
                onClick={() => setShowBotGuide((v) => !v)}
                className="min-h-[32px] px-2 rounded-lg text-[11px] font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white inline-flex items-center gap-1"
              >
                Инструкция
                {showBotGuide ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            <input
              type="url"
              placeholder="URL Worker (https://opora-bot....workers.dev)"
              value={tgConfig.workerUrl || ''}
              onChange={(e) => onUpdateTelegramConfig({ workerUrl: e.target.value })}
              className="w-full min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black font-mono-num text-xs"
            />
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={tgBusy || !tgConfig.botToken.trim() || !(tgConfig.workerUrl || '').trim()}
                onClick={handleSetWebhook}
                className="col-span-2 min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-900 disabled:opacity-40"
              >
                <Link2 className="w-3.5 h-3.5" /> Подключить Webhook
              </button>
              <button
                type="button"
                disabled={tgBusy || !tgConfig.botToken.trim()}
                onClick={handleDeleteWebhook}
                className="min-h-[40px] px-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900 disabled:opacity-40"
              >
                Откл.
              </button>
            </div>
            <button
              type="button"
              onClick={handleCopyWorkerCode}
              className="w-full min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-900"
            >
              <Copy className="w-3.5 h-3.5" /> Скопировать код бота (1 нажатие для телефона)
            </button>
            {showBotGuide && (
              <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 space-y-1.5 text-[11px] text-zinc-600 dark:text-zinc-300 leading-relaxed">
                <p className="font-semibold text-zinc-900 dark:text-white">
                  Мгновенный бот без API ИИ и без VPN (бесплатный Cloudflare Workers):
                </p>
                <p>1. Нажми кнопку «Скопировать код бота» выше (или на GitHub открой cloudflare/telegram-bot-worker.js и нажми значок копирования). На dash.cloudflare.com → Workers &amp; Pages создай Worker, нажми Edit code и вставь код.</p>
                <p>2. В настройках Worker (Settings → Variables and Secrets) добавь 3 секрета: TG_BOT_TOKEN, GITHUB_TOKEN (право gist) и ALLOWED_CHAT_ID (твой Chat ID).</p>
                <p>3. Открой в браузере ссылку https://твой-worker.workers.dev/setup (работает без VPN) или вставь URL выше и нажми «Подключить Webhook».</p>
                <p className="text-zinc-500 dark:text-zinc-400">
                  Пиши боту: «брусья 10 отжимания 15 планка 1м 30с», «творог», «статус», «отмена» — он понимает опечатки Т9 и сразу отвечает.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 pt-2 border-t border-zinc-100 dark:border-zinc-800/80"
        >
          <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            Параметры персонажа
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1">Имя</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1">Рост (см)</label>
              <input
                type="number"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black font-mono-num text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                Стартовый вес (кг)
              </label>
              <input
                type="number"
                step="0.1"
                value={startWeight}
                onChange={(e) => setStartWeight(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black font-mono-num text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                Целевой вес (кг)
              </label>
              <input
                type="number"
                step="0.1"
                value={targetWeight}
                onChange={(e) => setTargetWeight(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black font-mono-num text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                Цель отжиманий/день
              </label>
              <input
                type="number"
                value={pushupGoal}
                onChange={(e) => setPushupGoal(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black font-mono-num text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            Сохранить параметры
          </button>
        </form>

        {/* Export / Import / Reset localStorage */}
        <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
          <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            Локальный JSON-бэкап (localStorage)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleDownloadJson}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-900"
            >
              <Download className="w-4 h-4" /> Скачать JSON
            </button>
            <button
              type="button"
              onClick={handleCopyJson}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-900"
            >
              <Copy className="w-4 h-4" /> Копировать JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-900"
            >
              <Upload className="w-4 h-4" /> Загрузить файл
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Или вставь JSON-строку для импорта..."
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              className="flex-1 min-h-[44px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black text-xs"
            />
            <button
              type="button"
              disabled={!importText.trim()}
              onClick={() => processImportedJson(importText)}
              className="min-h-[44px] px-4 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black text-xs font-semibold disabled:opacity-40"
            >
              Импорт
            </button>
          </div>

          <div className="pt-2">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="min-h-[40px] px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Сбросить весь прогресс
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900">
                <span className="text-xs text-rose-800 dark:text-rose-300 flex-1">
                  Точно удалить все записи и начать с 1 уровня?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onResetAll();
                    setConfirmReset(false);
                    setStatusMsg('Прогресс сброшен');
                  }}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                >
                  Да, сбросить
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-white dark:bg-zinc-900 text-xs font-medium"
                >
                  Отмена
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
