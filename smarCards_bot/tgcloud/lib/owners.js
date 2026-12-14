import { db } from "sdk";
import { eq } from "sdk/db";
import { owners, settings as settingsTable } from "../schema.js";
import {
  DEFAULT_LANGUAGE,
  DEFAULT_TIMEZONE,
  DEFAULT_QUIET_ENABLED,
  DEFAULT_QUIET_START,
  DEFAULT_QUIET_END,
} from "./config.js";
import { formatMinutes } from "./time.js";

function minutesOrDefault(value, fallback) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function toInternalSettings(row) {
  const r = row || {};
  return {
    language: r.language === "en" ? "en" : DEFAULT_LANGUAGE,
    timezone: r.timezone || DEFAULT_TIMEZONE,
    quietEnabled:
      typeof r.quietEnabled === "boolean"
        ? r.quietEnabled
        : DEFAULT_QUIET_ENABLED,
    quietStart: minutesOrDefault(r.quietStart, DEFAULT_QUIET_START),
    quietEnd: minutesOrDefault(r.quietEnd, DEFAULT_QUIET_END),
  };
}

export function toPublicSettingsFromInternal(internal) {
  return {
    language: internal.language,
    timezone: internal.timezone,
    quietEnabled: internal.quietEnabled,
    quietStart: formatMinutes(internal.quietStart),
    quietEnd: formatMinutes(internal.quietEnd),
  };
}

export function toPublicSettings(row) {
  return toPublicSettingsFromInternal(toInternalSettings(row));
}

export async function ensureOwner(ownerTgId) {
  await db
    .insert(owners)
    .values({ tgId: ownerTgId })
    .onConflictDoNothing({ target: owners.tgId })
    .run();
  await db
    .insert(settingsTable)
    .values({
      ownerTgId,
      language: DEFAULT_LANGUAGE,
      timezone: DEFAULT_TIMEZONE,
      quietEnabled: DEFAULT_QUIET_ENABLED,
      quietStart: DEFAULT_QUIET_START,
      quietEnd: DEFAULT_QUIET_END,
      digestEnabled: false,
      updatedAt: new Date(),
    })
    .onConflictDoNothing({ target: settingsTable.ownerTgId })
    .run();
}

export async function getSettingsInternal(ownerTgId) {
  await ensureOwner(ownerTgId);
  const row = await db
    .select()
    .from(settingsTable)
    .where(eq(settingsTable.ownerTgId, ownerTgId))
    .get();
  return toInternalSettings(row);
}

export async function getSettings(ownerTgId) {
  return toPublicSettingsFromInternal(await getSettingsInternal(ownerTgId));
}

export async function updateSettings(ownerTgId, patch) {
  await ensureOwner(ownerTgId);
  const set = { updatedAt: new Date() };
  if (patch.language !== undefined) set.language = patch.language;
  if (patch.timezone !== undefined) set.timezone = patch.timezone;
  if (patch.quietEnabled !== undefined) set.quietEnabled = patch.quietEnabled;
  if (patch.quietStart !== undefined) set.quietStart = patch.quietStart;
  if (patch.quietEnd !== undefined) set.quietEnd = patch.quietEnd;
  await db
    .update(settingsTable)
    .set(set)
    .where(eq(settingsTable.ownerTgId, ownerTgId))
    .run();
  return getSettings(ownerTgId);
}
