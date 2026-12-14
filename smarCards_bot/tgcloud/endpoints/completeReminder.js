import { completeReminder } from '../lib/reminders.js';
import { normalizeId, normalizeOccurrence } from '../lib/validation.js';

export default async function (input, ctx) {
  const ownerTgId = ctx.initData.user.id;
  const req = input || {};
  const id = normalizeId(req.id, 'id');
  const occurrence = normalizeOccurrence(req.occurrence);
  return completeReminder(ownerTgId, id, occurrence);
}
