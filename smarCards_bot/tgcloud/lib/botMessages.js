import { APP_URL, DEFAULT_LANGUAGE, REMINDER_KIND_LABELS } from "./config.js";
import { zonedParts } from "./time.js";

const MESSAGES = {
  ru: {
    welcome:
      "Здравствуйте! Это ваш личный CRM-блокнот. Откройте мини-приложение, чтобы вести клиентов и заметки.",
    openCrmButton: "Открыть CRM",
    menuButtonLabel: "CRM",
    help: "Доступные команды:\n/start — открыть CRM\n/today — напоминания",
    notificationHeader: "Напоминание",
    clientLine: "Клиент",
    dueLine: "Время",
    unknownClient: "Клиент",
    buttonDone: "Готово",
    buttonSnooze1d: "Перенести на 1 день",
    buttonSnooze3d: "Перенести на 3 дня",
    buttonSnooze1w: "Перенести на неделю",
    buttonOpenCard: "Открыть карточку",
    cbDone: "Готово",
    cbSnoozed: "Перенесено",
    cbAlreadyHandled: "Уже обработано",
    cbUnavailable: "Действие недоступно",
    cbError: "Не удалось выполнить действие",
    todayTitle: "На сегодня",
    todayOverdueTitle: "Просрочено",
    todaySectionTitle: "Сегодня",
    todayEmpty: "На сегодня напоминаний нет.",
    todayMore: "+{count} ещё",
  },
  en: {
    welcome:
      "Hello! This is your personal CRM notebook. Open the Mini App to manage clients and notes.",
    openCrmButton: "Open CRM",
    menuButtonLabel: "CRM",
    help: "Available commands:\n/start — open CRM\n/today — reminders",
    notificationHeader: "Reminder",
    clientLine: "Client",
    dueLine: "Time",
    unknownClient: "Client",
    buttonDone: "Done",
    buttonSnooze1d: "Snooze 1 day",
    buttonSnooze3d: "Snooze 3 days",
    buttonSnooze1w: "Snooze 1 week",
    buttonOpenCard: "Open card",
    cbDone: "Done",
    cbSnoozed: "Snoozed",
    cbAlreadyHandled: "Already handled",
    cbUnavailable: "Action unavailable",
    cbError: "Could not perform the action",
    todayTitle: "Today",
    todayOverdueTitle: "Overdue",
    todaySectionTitle: "Today",
    todayEmpty: "No reminders for today.",
    todayMore: "+{count} more",
  },
};

export function getMessages(language) {
  return MESSAGES[language] || MESSAGES[DEFAULT_LANGUAGE];
}

export function formatDueTime(value, timeZone = "UTC") {
  const date = value instanceof Date ? value : new Date(value);
  const parts = zonedParts(date, timeZone || "UTC");
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(parts.day)}.${pad(parts.month)}.${parts.year}, ${pad(parts.hour)}:${pad(parts.minute)}`;
}

export function kindLabel(kind, language) {
  const entry = REMINDER_KIND_LABELS[kind] || REMINDER_KIND_LABELS.call;
  return entry[language === "en" ? "en" : "ru"];
}

export function openCardUrl(clientId) {
  const base = APP_URL.endsWith("/") ? APP_URL : `${APP_URL}/`;
  return `${base}clients/${clientId}`;
}

export function buildOpenCrmKeyboard(language) {
  const m = getMessages(language);
  return {
    inline_keyboard: [[{ text: m.openCrmButton, web_app: { url: APP_URL } }]],
  };
}

export function buildMenuButton(language) {
  const m = getMessages(language);
  return {
    type: "web_app",
    text: m.menuButtonLabel,
    web_app: { url: APP_URL },
  };
}

export function buildReminderNotification(
  language,
  { reminder, client, occurrence, timeZone },
) {
  const m = getMessages(language);
  const clientName = client?.name || m.unknownClient;
  const when = formatDueTime(reminder.dueAt, timeZone);
  const label = kindLabel(reminder.kind, language);
  const text =
    `${m.notificationHeader}: ${label} — ${reminder.title}\n` +
    `${m.clientLine}: ${clientName}\n` +
    `${m.dueLine}: ${when}`;

  const occ = String(occurrence);
  const id = reminder.id;
  const inline_keyboard = [
    [{ text: m.buttonDone, callback_data: `r:d:${id}:${occ}` }],
    [
      { text: m.buttonSnooze1d, callback_data: `r:s:1:${id}:${occ}` },
      { text: m.buttonSnooze3d, callback_data: `r:s:3:${id}:${occ}` },
      { text: m.buttonSnooze1w, callback_data: `r:s:7:${id}:${occ}` },
    ],
    [
      {
        text: m.buttonOpenCard,
        web_app: { url: openCardUrl(reminder.clientId) },
      },
    ],
  ];

  return { text, reply_markup: { inline_keyboard } };
}

function formatReminderLine(reminder, language, timeZone) {
  const clientName = reminder.clientName || getMessages(language).unknownClient;
  const when = formatDueTime(reminder.dueAt, timeZone);
  return `• ${clientName}: ${reminder.title} — ${when}`;
}

export function buildTodayMessage(
  language,
  { today = [], overdue = [], timeZone = "UTC" },
) {
  const m = getMessages(language);
  if (today.length === 0 && overdue.length === 0) {
    return m.todayEmpty;
  }
  const lines = [];
  const max = 10;

  if (overdue.length > 0) {
    lines.push(`${m.todayOverdueTitle}:`);
    for (const reminder of overdue.slice(0, max)) {
      lines.push(formatReminderLine(reminder, language, timeZone));
    }
    if (overdue.length > max) {
      lines.push(m.todayMore.replace("{count}", String(overdue.length - max)));
    }
  }

  if (today.length > 0) {
    if (lines.length > 0) lines.push("");
    lines.push(`${m.todaySectionTitle}:`);
    for (const reminder of today.slice(0, max)) {
      lines.push(formatReminderLine(reminder, language, timeZone));
    }
    if (today.length > max) {
      lines.push(m.todayMore.replace("{count}", String(today.length - max)));
    }
  }

  return lines.join("\n");
}
