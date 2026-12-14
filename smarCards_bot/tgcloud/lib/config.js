// Shared public configuration for CRM Phase 0.
// APP_URL is public configuration (not a secret) and must match tgcloud.jsonc static hosting.

export const APP_URL = "https://app9190795335.tgcloud.ai/";

export const DEFAULT_LANGUAGE = "ru";
export const DEFAULT_TIMEZONE = "UTC";

export const LANGUAGES = ["ru", "en"];

export const STAGES = {
  lead: { ru: "лид", en: "Lead" },
  contact: { ru: "контакт", en: "Contact" },
  meeting: { ru: "встреча", en: "Meeting" },
  proposal: { ru: "предложение", en: "Proposal" },
  won: { ru: "успех", en: "Won" },
  lost: { ru: "отказ", en: "Lost" },
};

export const STAGE_KEYS = Object.keys(STAGES);

export const INTERACTION_TYPES = ["note", "call", "message", "meeting"];

export const REMINDER_KINDS = ["call", "message", "meeting", "other"];

export const REMINDER_KIND_LABELS = {
  call: { ru: "Звонок", en: "Call" },
  message: { ru: "Сообщение", en: "Message" },
  meeting: { ru: "Встреча", en: "Meeting" },
  other: { ru: "Другое", en: "Other" },
};

export const REMINDER_STATUSES = [
  "pending",
  "snoozed",
  "notified",
  "done",
  "cancelled",
];
export const ACTIVE_REMINDER_STATUSES = ["pending", "snoozed", "notified"];
export const DELIVERABLE_REMINDER_STATUSES = ["pending", "snoozed"];

export const SNOOZE_PRESETS = {
  "1d": 86400,
  "3d": 259200,
  "1w": 604800,
};

export const DEFAULT_TITLES = {
  call: { ru: "Позвонить: {name}", en: "Call: {name}" },
  message: { ru: "Написать: {name}", en: "Message: {name}" },
  meeting: { ru: "Встреча: {name}", en: "Meeting: {name}" },
  other: { ru: "Напоминание: {name}", en: "Reminder: {name}" },
};

export const DEFAULT_QUIET_ENABLED = true;
export const DEFAULT_QUIET_START = 1380; // 23:00
export const DEFAULT_QUIET_END = 420; // 07:00

export const LIMITS = {
  clientNameMax: 200,
  tgUsernameMax: 64,
  phoneMax: 64,
  sourceMax: 200,
  tagsMax: 20,
  tagMax: 50,
  interactionTextMax: 4000,
  reminderTitleMax: 200,
  reminderListMax: 500,
  sweepBatchLimit: 10,
  sweepCandidateLimit: 50,
  listMax: 500,
};
