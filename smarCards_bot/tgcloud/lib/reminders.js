import { db } from "sdk";
import { and, eq, isNull, inArray, gte, lt, lte, asc, desc, sql } from "sdk/db";
import { reminders, clients, interactions } from "../schema.js";
import {
  ACTIVE_REMINDER_STATUSES,
  DELIVERABLE_REMINDER_STATUSES,
  DEFAULT_TITLES,
  LIMITS,
  SNOOZE_PRESETS,
} from "./config.js";
import { fail, validationError } from "./validation.js";
import { getOwnedClient } from "./clients.js";
import { getSettingsInternal } from "./owners.js";
import { localDayBounds } from "./time.js";

function toIso(value) {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(value);
  return date.toISOString();
}

function toPublicReminder(row, client) {
  return {
    id: row.id,
    clientId: row.clientId,
    clientName: client ? client.name : null,
    clientArchived: Boolean(
      client && client.archivedAt !== null && client.archivedAt !== undefined,
    ),
    kind: row.kind,
    title: row.title,
    dueAt: toIso(row.dueAt),
    status: row.status,
    recurrence: row.recurrence ?? null,
    notifiedAt: toIso(row.notifiedAt),
    doneAt: toIso(row.doneAt),
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  };
}

export function buildDefaultTitle(kind, language, clientName) {
  const template = (DEFAULT_TITLES[kind] || DEFAULT_TITLES.call)[
    language === "en" ? "en" : "ru"
  ];
  return template.split("{name}").join(clientName || "");
}

async function attachClients(ownerTgId, rows) {
  if (!rows.length) return [];
  const ids = Array.from(new Set(rows.map((row) => row.clientId)));
  const clientRows = await db
    .select()
    .from(clients)
    .where(and(eq(clients.ownerTgId, ownerTgId), inArray(clients.id, ids)))
    .all();
  const byId = new Map(clientRows.map((row) => [row.id, row]));
  return rows.map((row) =>
    toPublicReminder(row, byId.get(row.clientId) || null),
  );
}

export async function getReminderById(id) {
  return db.select().from(reminders).where(eq(reminders.id, id)).get();
}

export async function getOwnedReminderRow(ownerTgId, id) {
  return db
    .select()
    .from(reminders)
    .where(and(eq(reminders.ownerTgId, ownerTgId), eq(reminders.id, id)))
    .get();
}

async function getPublicOwned(ownerTgId, row) {
  const client = await getOwnedClient(ownerTgId, row.clientId);
  return toPublicReminder(row, client);
}

export async function findOwnedReminderById(ownerTgId, id) {
  const existing = await getReminderById(id);
  if (!existing) return null;
  if (existing.ownerTgId !== ownerTgId) {
    fail("CONFLICT", undefined, "Reminder id already exists");
  }
  return getPublicOwned(ownerTgId, existing);
}

export async function createReminder(ownerTgId, data) {
  const existing = await findOwnedReminderById(ownerTgId, data.id);
  if (existing) return existing;

  const client = await getOwnedClient(ownerTgId, data.clientId);
  if (!client) fail("NOT_FOUND", undefined, "Client not found");

  const settings = await getSettingsInternal(ownerTgId);
  const title =
    data.title && data.title.length > 0
      ? data.title
      : buildDefaultTitle(data.kind, settings.language, client.name);

  const now = new Date();
  const row = {
    id: data.id,
    ownerTgId,
    clientId: data.clientId,
    kind: data.kind,
    title,
    dueAt: data.dueAt,
    status: "pending",
    recurrence: null,
    notifiedAt: null,
    doneAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await db.insert(reminders).values(row).run();
  return toPublicReminder(row, client);
}

export async function updateReminder(ownerTgId, id, patch) {
  const existing = await getOwnedReminderRow(ownerTgId, id);
  if (!existing) fail("NOT_FOUND", undefined, "Reminder not found");

  if (patch.clientId !== undefined && patch.clientId !== existing.clientId) {
    validationError("clientId", "clientId cannot be changed");
  }
  if (existing.status === "done" || existing.status === "cancelled") {
    fail("CONFLICT", undefined, "Reminder cannot be edited");
  }

  const now = new Date();
  const set = { updatedAt: now };
  if (patch.kind !== undefined) set.kind = patch.kind;
  if (patch.title !== undefined) set.title = patch.title;
  if (patch.dueAt !== undefined) {
    set.dueAt = patch.dueAt;
    const existingDue =
      existing.dueAt instanceof Date
        ? existing.dueAt
        : new Date(existing.dueAt);
    if (patch.dueAt.getTime() !== existingDue.getTime()) {
      set.status = "pending";
      set.notifiedAt = null;
      set.doneAt = null;
    }
  }

  await db
    .update(reminders)
    .set(set)
    .where(and(eq(reminders.ownerTgId, ownerTgId), eq(reminders.id, id)))
    .run();
  const updated = await getOwnedReminderRow(ownerTgId, id);
  return getPublicOwned(ownerTgId, updated);
}

export async function deleteReminder(ownerTgId, id) {
  const existing = await getOwnedReminderRow(ownerTgId, id);
  if (!existing) fail("NOT_FOUND", undefined, "Reminder not found");
  await db
    .delete(reminders)
    .where(and(eq(reminders.ownerTgId, ownerTgId), eq(reminders.id, id)))
    .run();
  return { deleted: true };
}

export async function listActiveReminders(ownerTgId, clientId = null) {
  const conditions = [
    eq(reminders.ownerTgId, ownerTgId),
    inArray(reminders.status, ACTIVE_REMINDER_STATUSES),
  ];
  if (clientId) conditions.push(eq(reminders.clientId, clientId));
  const whereExpr = and(...conditions);

  const countRow = await db
    .select({ n: sql`count(*)` })
    .from(reminders)
    .where(whereExpr)
    .get();
  const total = countRow ? Number(countRow.n) : 0;

  const rows = await db
    .select()
    .from(reminders)
    .where(whereExpr)
    .orderBy(asc(reminders.dueAt), asc(reminders.createdAt))
    .limit(LIMITS.reminderListMax)
    .all();

  return {
    reminders: await attachClients(ownerTgId, rows),
    total,
  };
}

export async function listByClient(ownerTgId, clientId) {
  const rows = await db
    .select()
    .from(reminders)
    .where(
      and(
        eq(reminders.ownerTgId, ownerTgId),
        eq(reminders.clientId, clientId),
        inArray(reminders.status, ACTIVE_REMINDER_STATUSES),
      ),
    )
    .orderBy(asc(reminders.dueAt), asc(reminders.createdAt))
    .all();
  return attachClients(ownerTgId, rows);
}

function toUnixSeconds(date) {
  const d = date instanceof Date ? date : new Date(date);
  return Math.floor(d.getTime() / 1000);
}

export async function getTodayReminders(ownerTgId, now = new Date()) {
  const settings = await getSettingsInternal(ownerTgId);
  const { start, end } = localDayBounds(now, settings.timezone);
  const startSec = toUnixSeconds(start);
  const endSec = toUnixSeconds(end);
  const nowSec = toUnixSeconds(now);

  const todayRows = await db
    .select()
    .from(reminders)
    .where(
      and(
        eq(reminders.ownerTgId, ownerTgId),
        inArray(reminders.status, ACTIVE_REMINDER_STATUSES),
        gte(reminders.dueAt, startSec),
        lt(reminders.dueAt, endSec),
      ),
    )
    .orderBy(asc(reminders.dueAt), asc(reminders.createdAt))
    .all();

  const overdueRows = await db
    .select()
    .from(reminders)
    .where(
      and(
        eq(reminders.ownerTgId, ownerTgId),
        inArray(reminders.status, ACTIVE_REMINDER_STATUSES),
        lt(reminders.dueAt, nowSec),
      ),
    )
    .orderBy(asc(reminders.dueAt), asc(reminders.createdAt))
    .all();

  const [today, overdue, noteRows] = await Promise.all([
    attachClients(ownerTgId, todayRows),
    attachClients(ownerTgId, overdueRows),
    db
      .select()
      .from(interactions)
      .where(
        and(
          eq(interactions.ownerTgId, ownerTgId),
          eq(interactions.type, "note"),
        ),
      )
      .orderBy(desc(interactions.occurredAt), desc(interactions.createdAt))
      .limit(4)
      .all(),
  ]);

  const noteClientIds = Array.from(
    new Set(noteRows.map((row) => row.clientId)),
  );
  let noteClientById = new Map();
  if (noteClientIds.length > 0) {
    const noteClientRows = await db
      .select()
      .from(clients)
      .where(
        and(
          eq(clients.ownerTgId, ownerTgId),
          inArray(clients.id, noteClientIds),
        ),
      )
      .all();
    noteClientById = new Map(noteClientRows.map((row) => [row.id, row]));
  }
  const recentNotes = noteRows.map((row) => ({
    id: row.id,
    clientId: row.clientId,
    clientName: noteClientById.get(row.clientId)?.name ?? null,
    type: row.type,
    text: row.text,
    occurredAt: toIso(row.occurredAt),
  }));

  return {
    today,
    overdue,
    overdueCount: overdue.length,
    timezone: settings.timezone,
    recentNotes,
  };
}

export async function completeReminder(ownerTgId, id, occurrence = null) {
  const existing = await getOwnedReminderRow(ownerTgId, id);
  if (!existing) fail("NOT_FOUND", undefined, "Reminder not found");

  if (occurrence !== null && occurrence !== undefined) {
    const existingDue =
      existing.dueAt instanceof Date
        ? existing.dueAt
        : new Date(existing.dueAt);
    const matches =
      existing.status === "notified" &&
      Math.floor(existingDue.getTime() / 1000) === occurrence;
    if (!matches) {
      return {
        reminder: await getPublicOwned(ownerTgId, existing),
        applied: false,
      };
    }
  } else if (existing.status === "done") {
    return {
      reminder: await getPublicOwned(ownerTgId, existing),
      applied: false,
    };
  } else if (existing.status === "cancelled") {
    fail("CONFLICT", undefined, "Reminder is cancelled");
  } else if (!ACTIVE_REMINDER_STATUSES.includes(existing.status)) {
    fail("CONFLICT", undefined, "Reminder cannot be completed");
  }

  const now = new Date();
  await db
    .update(reminders)
    .set({ status: "done", doneAt: now, updatedAt: now })
    .where(and(eq(reminders.ownerTgId, ownerTgId), eq(reminders.id, id)))
    .run();
  const updated = await getOwnedReminderRow(ownerTgId, id);
  return { reminder: await getPublicOwned(ownerTgId, updated), applied: true };
}

export async function snoozeReminder(ownerTgId, id, preset, occurrence = null) {
  const existing = await getOwnedReminderRow(ownerTgId, id);
  if (!existing) fail("NOT_FOUND", undefined, "Reminder not found");

  const seconds = SNOOZE_PRESETS[preset];
  if (!seconds) validationError("preset", "preset must be 1d, 3d, or 1w");

  if (occurrence !== null && occurrence !== undefined) {
    const existingDue =
      existing.dueAt instanceof Date
        ? existing.dueAt
        : new Date(existing.dueAt);
    const matches =
      existing.status === "notified" &&
      Math.floor(existingDue.getTime() / 1000) === occurrence;
    if (!matches) {
      return {
        reminder: await getPublicOwned(ownerTgId, existing),
        applied: false,
      };
    }
  } else if (existing.status === "done" || existing.status === "cancelled") {
    fail("CONFLICT", undefined, "Reminder cannot be snoozed");
  } else if (!ACTIVE_REMINDER_STATUSES.includes(existing.status)) {
    fail("CONFLICT", undefined, "Reminder cannot be snoozed");
  }

  const now = new Date();
  const dueAt = new Date(now.getTime() + seconds * 1000);
  await db
    .update(reminders)
    .set({
      dueAt,
      status: "snoozed",
      notifiedAt: null,
      doneAt: null,
      updatedAt: now,
    })
    .where(and(eq(reminders.ownerTgId, ownerTgId), eq(reminders.id, id)))
    .run();
  const updated = await getOwnedReminderRow(ownerTgId, id);
  return { reminder: await getPublicOwned(ownerTgId, updated), applied: true };
}

export async function listDeliverableCandidates(
  now,
  limit = LIMITS.sweepCandidateLimit,
) {
  const nowSec = toUnixSeconds(now);
  return db
    .select()
    .from(reminders)
    .where(
      and(
        inArray(reminders.status, DELIVERABLE_REMINDER_STATUSES),
        isNull(reminders.notifiedAt),
        lte(reminders.dueAt, nowSec),
      ),
    )
    .orderBy(asc(reminders.dueAt))
    .limit(limit)
    .all();
}

export async function claimReminderForDelivery(id, claimedAt) {
  const rows = await db
    .update(reminders)
    .set({ status: "notified", notifiedAt: claimedAt, updatedAt: claimedAt })
    .where(
      and(
        eq(reminders.id, id),
        inArray(reminders.status, DELIVERABLE_REMINDER_STATUSES),
        isNull(reminders.notifiedAt),
      ),
    )
    .returning({ id: reminders.id });
  return Array.isArray(rows) && rows.length > 0;
}

export async function revertDeliveryClaim(id, claimedAt, now = new Date()) {
  const claimedSec = toUnixSeconds(claimedAt);
  const rows = await db
    .update(reminders)
    .set({ status: "pending", notifiedAt: null, updatedAt: now })
    .where(
      and(
        eq(reminders.id, id),
        eq(reminders.status, "notified"),
        eq(reminders.notifiedAt, claimedSec),
      ),
    )
    .returning({ id: reminders.id });
  return Array.isArray(rows) ? rows.length : 0;
}
