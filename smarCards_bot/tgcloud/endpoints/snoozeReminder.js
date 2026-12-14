import { snoozeReminder } from '../lib/reminders.js';
import {
  normalizeId,
  normalizeSnoozePreset,
  normalizeOccurrence
} from '../lib/validation.js';

export default async function (input, ctx) {
  const ownerTgId = ctx.initData.user.id;
  const req = input || {};
  const id = normalizeId(req.id, 'id');
  const preset = normalizeSnoozePreset(req.preset);
  const occurrence = normalizeOccurrence(req.occurrence);
  return snoozeReminder(ownerTgId, id, preset, occurrence);
}
