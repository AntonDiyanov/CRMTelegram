import { db } from "sdk";
import { and, eq, isNull, isNotNull, asc, desc, inArray, sql } from "sdk/db";
import { clients, interactions, reminders } from "../schema.js";
import { STAGES, LIMITS, ACTIVE_REMINDER_STATUSES } from "./config.js";
import { fail, escapeLike } from "./validation.js";

function toIso(value) {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(value);
  return date.toISOString();
}

export function toPublicClient(row) {
  return {
    id: row.id,
    name: row.name,
    tgUsername: row.tgUsername ?? null,
    phone: row.phone ?? null,
    source: row.source ?? null,
    stage: row.stage,
    tags: Array.isArray(row.tags) ? row.tags : [],
    archived: row.archivedAt !== null && row.archivedAt !== undefined,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  };
}

export function buildSearchText(data) {
  const parts = [];
  const push = (value) => {
    if (typeof value === "string" && value.length > 0) parts.push(value);
  };
  push(data.name);
  push(data.phone);
  push(data.tgUsername);
  push(data.source);
  if (Array.isArray(data.tags)) {
    for (const tag of data.tags) push(tag);
  }
  const stage = STAGES[data.stage];
  if (stage) {
    push(data.stage);
    push(stage.ru);
    push(stage.en);
  }
  return parts.join(" ").toLowerCase();
}

export async function getOwnedClient(ownerTgId, id) {
  return db
    .select()
    .from(clients)
    .where(and(eq(clients.ownerTgId, ownerTgId), eq(clients.id, id)))
    .get();
}

export async function createClient(ownerTgId, data) {
  const existing = await db
    .select()
    .from(clients)
    .where(eq(clients.id, data.id))
    .get();
  if (existing) {
    if (existing.ownerTgId !== ownerTgId) {
      fail("CONFLICT", undefined, "Client id already exists");
    }
    return toPublicClient(existing);
  }
  const now = new Date();
  const row = {
    id: data.id,
    ownerTgId,
    name: data.name,
    tgUsername: data.tgUsername ?? null,
    phone: data.phone ?? null,
    source: data.source ?? null,
    stage: data.stage,
    tags: data.tags ?? [],
    searchText: buildSearchText(data),
    archivedAt: null,
    nextActionAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await db.insert(clients).values(row).run();
  return toPublicClient(row);
}

export async function updateClient(ownerTgId, id, patch) {
  const existing = await getOwnedClient(ownerTgId, id);
  if (!existing) fail("NOT_FOUND", undefined, "Client not found");

  const merged = {
    name: patch.name !== undefined ? patch.name : existing.name,
    tgUsername:
      patch.tgUsername !== undefined ? patch.tgUsername : existing.tgUsername,
    phone: patch.phone !== undefined ? patch.phone : existing.phone,
    source: patch.source !== undefined ? patch.source : existing.source,
    stage: patch.stage !== undefined ? patch.stage : existing.stage,
    tags: patch.tags !== undefined ? patch.tags : (existing.tags ?? []),
  };

  const set = {
    name: merged.name,
    tgUsername: merged.tgUsername ?? null,
    phone: merged.phone ?? null,
    source: merged.source ?? null,
    stage: merged.stage,
    tags: merged.tags,
    searchText: buildSearchText(merged),
    updatedAt: new Date(),
  };

  await db
    .update(clients)
    .set(set)
    .where(and(eq(clients.ownerTgId, ownerTgId), eq(clients.id, id)))
    .run();
  const updated = await getOwnedClient(ownerTgId, id);
  return toPublicClient(updated);
}

export async function setClientArchived(ownerTgId, id, archived) {
  const existing = await getOwnedClient(ownerTgId, id);
  if (!existing) fail("NOT_FOUND", undefined, "Client not found");
  const currentlyArchived =
    existing.archivedAt !== null && existing.archivedAt !== undefined;
  if (currentlyArchived === archived) return toPublicClient(existing);

  await db
    .update(clients)
    .set({ archivedAt: archived ? new Date() : null, updatedAt: new Date() })
    .where(and(eq(clients.ownerTgId, ownerTgId), eq(clients.id, id)))
    .run();
  const updated = await getOwnedClient(ownerTgId, id);
  return toPublicClient(updated);
}

export async function deleteClient(ownerTgId, id) {
  const existing = await getOwnedClient(ownerTgId, id);
  if (!existing) fail("NOT_FOUND", undefined, "Client not found");

  await db
    .delete(reminders)
    .where(and(eq(reminders.ownerTgId, ownerTgId), eq(reminders.clientId, id)))
    .run();
  await db
    .delete(interactions)
    .where(
      and(eq(interactions.ownerTgId, ownerTgId), eq(interactions.clientId, id)),
    )
    .run();
  await db
    .delete(clients)
    .where(and(eq(clients.ownerTgId, ownerTgId), eq(clients.id, id)))
    .run();
  return { deleted: true };
}

export async function countActiveClients(ownerTgId) {
  const row = await db
    .select({ n: sql`count(*)` })
    .from(clients)
    .where(and(eq(clients.ownerTgId, ownerTgId), isNull(clients.archivedAt)))
    .get();
  return row ? Number(row.n) : 0;
}

export async function listClients(ownerTgId, { query, view }) {
  const trimmedQuery = typeof query === "string" ? query.trim() : "";
  let whereExpr;
  if (trimmedQuery.length > 0) {
    const pattern = `%${escapeLike(trimmedQuery.toLowerCase())}%`;
    whereExpr = and(
      eq(clients.ownerTgId, ownerTgId),
      sql`${clients.searchText} LIKE ${pattern} ESCAPE '!'`,
    );
  } else if (view === "archived") {
    whereExpr = and(
      eq(clients.ownerTgId, ownerTgId),
      isNotNull(clients.archivedAt),
    );
  } else if (view === "all") {
    whereExpr = eq(clients.ownerTgId, ownerTgId);
  } else {
    whereExpr = and(
      eq(clients.ownerTgId, ownerTgId),
      isNull(clients.archivedAt),
    );
  }

  const countRow = await db
    .select({ n: sql`count(*)` })
    .from(clients)
    .where(whereExpr)
    .get();
  const total = countRow ? Number(countRow.n) : 0;

  const rows = await db
    .select()
    .from(clients)
    .where(whereExpr)
    .orderBy(asc(clients.name), asc(clients.id))
    .limit(LIMITS.listMax)
    .all();

  const ids = rows.map((row) => row.id);
  const lastByClient = new Map();
  const nextReminderByClient = new Map();
  if (ids.length > 0) {
    const [interactionRows, reminderRows] = await Promise.all([
      db
        .select({
          id: interactions.id,
          clientId: interactions.clientId,
          type: interactions.type,
          text: interactions.text,
          occurredAt: interactions.occurredAt,
        })
        .from(interactions)
        .where(
          and(
            eq(interactions.ownerTgId, ownerTgId),
            inArray(interactions.clientId, ids),
          ),
        )
        .orderBy(desc(interactions.occurredAt), desc(interactions.createdAt))
        .all(),
      db
        .select({
          id: reminders.id,
          clientId: reminders.clientId,
          kind: reminders.kind,
          title: reminders.title,
          dueAt: reminders.dueAt,
          status: reminders.status,
        })
        .from(reminders)
        .where(
          and(
            eq(reminders.ownerTgId, ownerTgId),
            inArray(reminders.clientId, ids),
            inArray(reminders.status, ACTIVE_REMINDER_STATUSES),
          ),
        )
        .orderBy(asc(reminders.dueAt), asc(reminders.createdAt))
        .all(),
    ]);
    for (const item of interactionRows) {
      if (!lastByClient.has(item.clientId)) {
        lastByClient.set(item.clientId, {
          id: item.id,
          type: item.type,
          text: item.text,
          occurredAt: toIso(item.occurredAt),
        });
      }
    }
    for (const item of reminderRows) {
      if (!nextReminderByClient.has(item.clientId)) {
        nextReminderByClient.set(item.clientId, {
          id: item.id,
          kind: item.kind,
          title: item.title,
          dueAt: toIso(item.dueAt),
          status: item.status,
        });
      }
    }
  }

  return {
    clients: rows.map((row) => ({
      ...toPublicClient(row),
      lastInteraction: lastByClient.get(row.id) ?? null,
      nextReminder: nextReminderByClient.get(row.id) ?? null,
    })),
    total,
    truncated: total > LIMITS.listMax,
  };
}
