import { db } from 'sdk';
import { and, eq, asc } from 'sdk/db';
import { interactions, clients } from '../schema.js';
import { fail } from './validation.js';

function toIso(value) {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(value);
  return date.toISOString();
}

export function toPublicInteraction(row) {
  return {
    id: row.id,
    clientId: row.clientId,
    type: row.type,
    text: row.text,
    occurredAt: toIso(row.occurredAt),
    authorTgId: row.authorTgId,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt)
  };
}

async function ensureOwnedClient(ownerTgId, clientId) {
  const client = await db.select()
    .from(clients)
    .where(and(eq(clients.ownerTgId, ownerTgId), eq(clients.id, clientId)))
    .get();
  if (!client) fail('NOT_FOUND', undefined, 'Client not found');
  return client;
}

export async function listByClient(ownerTgId, clientId) {
  const rows = await db.select()
    .from(interactions)
    .where(and(eq(interactions.ownerTgId, ownerTgId), eq(interactions.clientId, clientId)))
    .orderBy(asc(interactions.occurredAt), asc(interactions.createdAt))
    .all();
  return rows.map(toPublicInteraction);
}

export async function getOwnedInteraction(ownerTgId, id) {
  return db.select()
    .from(interactions)
    .where(and(eq(interactions.ownerTgId, ownerTgId), eq(interactions.id, id)))
    .get();
}

export async function createInteraction(ownerTgId, data) {
  await ensureOwnedClient(ownerTgId, data.clientId);

  const existing = await db.select().from(interactions).where(eq(interactions.id, data.id)).get();
  if (existing) {
    if (existing.ownerTgId !== ownerTgId) {
      fail('CONFLICT', undefined, 'Interaction id already exists');
    }
    return toPublicInteraction(existing);
  }

  const now = new Date();
  const row = {
    id: data.id,
    ownerTgId,
    clientId: data.clientId,
    type: data.type,
    text: data.text,
    occurredAt: data.occurredAt,
    authorTgId: ownerTgId,
    createdAt: now,
    updatedAt: now
  };
  await db.insert(interactions).values(row).run();
  return toPublicInteraction(row);
}

export async function updateInteraction(ownerTgId, id, patch) {
  const existing = await getOwnedInteraction(ownerTgId, id);
  if (!existing) fail('NOT_FOUND', undefined, 'Interaction not found');

  if (patch.clientId !== undefined && patch.clientId !== existing.clientId) {
    fail('VALIDATION_ERROR', 'clientId', 'clientId cannot be changed');
  }

  const set = { updatedAt: new Date() };
  if (patch.type !== undefined) set.type = patch.type;
  if (patch.text !== undefined) set.text = patch.text;
  if (patch.occurredAt !== undefined) set.occurredAt = patch.occurredAt;

  await db.update(interactions)
    .set(set)
    .where(and(eq(interactions.ownerTgId, ownerTgId), eq(interactions.id, id)))
    .run();
  const updated = await getOwnedInteraction(ownerTgId, id);
  return toPublicInteraction(updated);
}

export async function deleteInteraction(ownerTgId, id) {
  const existing = await getOwnedInteraction(ownerTgId, id);
  if (!existing) fail('NOT_FOUND', undefined, 'Interaction not found');

  await db.delete(interactions)
    .where(and(eq(interactions.ownerTgId, ownerTgId), eq(interactions.id, id)))
    .run();
  return { deleted: true };
}
