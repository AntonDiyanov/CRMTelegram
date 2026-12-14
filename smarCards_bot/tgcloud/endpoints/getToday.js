import { getTodayReminders } from '../lib/reminders.js';

export default async function (input, ctx) {
  const ownerTgId = ctx.initData.user.id;
  return getTodayReminders(ownerTgId);
}
