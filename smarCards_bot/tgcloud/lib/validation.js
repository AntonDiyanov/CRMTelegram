import { EndpointError } from "sdk";
import {
  STAGES,
  STAGE_KEYS,
  LANGUAGES,
  INTERACTION_TYPES,
  LIMITS,
  REMINDER_KINDS,
  SNOOZE_PRESETS,
} from "./config.js";

export function fail(code, field, description) {
  const parameters = field ? { code, field } : { code };
  throw new EndpointError(description || code, parameters);
}

export function validationError(field, description) {
  fail("VALIDATION_ERROR", field, description || `Invalid value for ${field}`);
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function normalizeId(value, field = "id") {
  if (typeof value !== "string")
    validationError(field, `${field} must be a UUID`);
  const normalized = value.trim().toLowerCase();
  if (!UUID_RE.test(normalized))
    validationError(field, `${field} must be a UUID`);
  return normalized;
}

export function normalizeName(value) {
  if (typeof value !== "string") validationError("name", "name is required");
  const trimmed = value.trim();
  if (trimmed.length < 1 || trimmed.length > LIMITS.clientNameMax) {
    validationError(
      "name",
      `name must be 1..${LIMITS.clientNameMax} characters`,
    );
  }
  return trimmed;
}

export function normalizeUsername(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string")
    validationError("tgUsername", "tgUsername must be a string");
  let trimmed = value.trim();
  if (trimmed.startsWith("@")) trimmed = trimmed.slice(1);
  if (trimmed.length > LIMITS.tgUsernameMax) {
    validationError(
      "tgUsername",
      `tgUsername must be at most ${LIMITS.tgUsernameMax} characters`,
    );
  }
  return trimmed.length === 0 ? null : trimmed;
}

export function normalizePhone(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string")
    validationError("phone", "phone must be a string");
  const trimmed = value.trim();
  if (trimmed.length > LIMITS.phoneMax) {
    validationError(
      "phone",
      `phone must be at most ${LIMITS.phoneMax} characters`,
    );
  }
  return trimmed.length === 0 ? null : trimmed;
}

export function normalizeSource(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string")
    validationError("source", "source must be a string");
  const trimmed = value.trim();
  if (trimmed.length > LIMITS.sourceMax) {
    validationError(
      "source",
      `source must be at most ${LIMITS.sourceMax} characters`,
    );
  }
  return trimmed.length === 0 ? null : trimmed;
}

export function normalizeStage(value) {
  if (typeof value !== "string" || !STAGE_KEYS.includes(value)) {
    validationError("stage", "Unknown stage");
  }
  return value;
}

export function normalizeTags(value) {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value)) validationError("tags", "tags must be an array");
  const seen = new Set();
  const result = [];
  for (const item of value) {
    if (typeof item !== "string")
      validationError("tags", "each tag must be a string");
    const trimmed = item.trim();
    if (trimmed.length === 0) continue;
    if (trimmed.length > LIMITS.tagMax) {
      validationError(
        "tags",
        `each tag must be at most ${LIMITS.tagMax} characters`,
      );
    }
    if (seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  if (result.length > LIMITS.tagsMax) {
    validationError("tags", `at most ${LIMITS.tagsMax} tags are allowed`);
  }
  return result;
}

export function normalizeInteractionType(value) {
  if (typeof value !== "string" || !INTERACTION_TYPES.includes(value)) {
    validationError("type", "Unknown interaction type");
  }
  return value;
}

export function normalizeInteractionText(value) {
  if (typeof value !== "string") validationError("text", "text is required");
  const trimmed = value.trim();
  if (trimmed.length < 1 || trimmed.length > LIMITS.interactionTextMax) {
    validationError(
      "text",
      `text must be 1..${LIMITS.interactionTextMax} characters`,
    );
  }
  return trimmed;
}

export function normalizeOccurredAt(value, now = new Date()) {
  if (value === null || value === undefined || value === "") return now;
  let date;
  if (value instanceof Date) date = value;
  else if (typeof value === "string") date = new Date(value);
  else validationError("occurredAt", "occurredAt must be an ISO date");
  if (Number.isNaN(date.getTime()))
    validationError("occurredAt", "occurredAt is not a valid date");
  if (date.getTime() > now.getTime()) {
    validationError("occurredAt", "occurredAt cannot be in the future");
  }
  return date;
}

export function normalizeLanguage(value) {
  if (typeof value !== "string" || !LANGUAGES.includes(value)) {
    validationError("language", "language must be ru or en");
  }
  return value;
}

export function normalizeTimezone(value) {
  if (typeof value !== "string" || value.trim().length === 0) {
    validationError("timezone", "timezone is required");
  }
  const timezone = value.trim();
  try {
    // Validates the IANA zone name.
    new Intl.DateTimeFormat("en", { timeZone: timezone });
  } catch (e) {
    validationError("timezone", "timezone is not a valid IANA time zone");
  }
  return timezone;
}

export function normalizeListView(value) {
  if (value === undefined || value === null || value === "") return "active";
  if (value !== "active" && value !== "archived" && value !== "all") {
    validationError("view", "view must be active, archived, or all");
  }
  return value;
}

export function normalizeQuery(value) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string")
    validationError("query", "query must be a string");
  return value.trim();
}

export function normalizeReminderKind(
  value,
  field = "kind",
  defaultKind = null,
) {
  if (value === undefined || value === null) {
    if (defaultKind) return defaultKind;
    validationError(field, "Unknown reminder kind");
  }
  if (typeof value !== "string" || !REMINDER_KINDS.includes(value)) {
    validationError(field, "Unknown reminder kind");
  }
  return value;
}

export function normalizeCreateTitle(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string")
    validationError("title", "title must be a string");
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > LIMITS.reminderTitleMax) {
    validationError(
      "title",
      `title must be at most ${LIMITS.reminderTitleMax} characters`,
    );
  }
  return trimmed;
}

export function normalizeReminderTitle(value) {
  if (typeof value !== "string") validationError("title", "title is required");
  const trimmed = value.trim();
  if (trimmed.length < 1 || trimmed.length > LIMITS.reminderTitleMax) {
    validationError(
      "title",
      `title must be 1..${LIMITS.reminderTitleMax} characters`,
    );
  }
  return trimmed;
}

export function normalizeDueAt(value, field = "dueAt", now = new Date()) {
  if (value === undefined || value === null || value === "") {
    validationError(field, `${field} is required`);
  }
  let date;
  if (value instanceof Date) date = value;
  else if (typeof value === "string") date = new Date(value);
  else validationError(field, `${field} must be an ISO date`);
  if (Number.isNaN(date.getTime()))
    validationError(field, `${field} is not a valid date`);
  if (date.getTime() <= now.getTime()) {
    validationError(field, `${field} must be in the future`);
  }
  return date;
}

export function normalizeSnoozePreset(value) {
  if (
    typeof value !== "string" ||
    !Object.prototype.hasOwnProperty.call(SNOOZE_PRESETS, value)
  ) {
    validationError("preset", "preset must be 1d, 3d, or 1w");
  }
  return value;
}

export function normalizeOccurrence(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    validationError("occurrence", "occurrence must be a non-negative integer");
  }
  return value;
}

export function normalizeQuietEnabled(value) {
  if (typeof value !== "boolean") {
    validationError("quietEnabled", "quietEnabled must be a boolean");
  }
  return value;
}

export function normalizeQuietTime(value, field) {
  if (typeof value !== "string")
    validationError(field, `${field} must be HH:MM`);
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) validationError(field, `${field} must be HH:MM`);
  return Number(match[1]) * 60 + Number(match[2]);
}

// Escapes LIKE wildcards using '!' as the escape character.
export function escapeLike(value) {
  return value.replace(/[!%_]/g, (ch) => `!${ch}`);
}

export { STAGES };
