import { updateReminder } from '../lib/reminders.js';
import {
  normalizeId,
  normalizeReminderKind,
  normalizeReminderTitle,
  normalizeDueAt
} from '../lib/validation.js';

const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

export default async function (input, ctx) {
  const ownerTgId = ctx.initData.user.id;
  const req = input || {};
  const id = normalizeId(req.id, 'id');

  const patch = {};
  if (hasOwn(req, 'clientId')) patch.clientId = normalizeId(req.clientId, 'clientId');
  if (hasOwn(req, 'kind')) patch.kind = normalizeReminderKind(req.kind, 'kind');
  if (hasOwn(req, 'title')) patch.title = normalizeReminderTitle(req.title);
  if (hasOwn(req, 'dueAt')) patch.dueAt = normalizeDueAt(req.dueAt, 'dueAt');

  const reminder = await updateReminder(ownerTgId, id, patch);
  return { reminder };
}
