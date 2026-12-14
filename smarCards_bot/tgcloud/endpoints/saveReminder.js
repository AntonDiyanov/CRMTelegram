import { createReminder, findOwnedReminderById } from "../lib/reminders.js";
import {
  normalizeId,
  normalizeReminderKind,
  normalizeCreateTitle,
  normalizeDueAt,
} from "../lib/validation.js";

export default async function (input, ctx) {
  const ownerTgId = ctx.initData.user.id;
  const req = input || {};
  const id = normalizeId(req.id, "id");
  const existing = await findOwnedReminderById(ownerTgId, id);
  if (existing) return { reminder: existing };
  const clientId = normalizeId(req.clientId, "clientId");
  const kind = normalizeReminderKind(req.kind, "kind", "call");
  const title = normalizeCreateTitle(req.title);
  const dueAt = normalizeDueAt(req.dueAt, "dueAt");
  const reminder = await createReminder(ownerTgId, {
    id,
    clientId,
    kind,
    title,
    dueAt,
  });
  return { reminder };
}
