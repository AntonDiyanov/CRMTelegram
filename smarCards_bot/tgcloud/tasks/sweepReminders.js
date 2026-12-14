import { tasks, TaskError } from 'sdk';
import { getSettingsInternal } from '../lib/owners.js';
import { listDeliverableCandidates } from '../lib/reminders.js';
import { effectiveDeliveryAt } from '../lib/time.js';
import { LIMITS } from '../lib/config.js';

export default async function () {
  const now = new Date();
  const candidates = await listDeliverableCandidates(now, LIMITS.sweepCandidateLimit);
  if (!candidates.length) {
    console.info('sweepReminders', { candidates: 0, enqueued: 0, skipped: 0 });
    return;
  }

  const ownerIds = Array.from(new Set(candidates.map(r => r.ownerTgId)));
  const settingsByOwner = new Map();
  for (const ownerId of ownerIds) {
    try {
      settingsByOwner.set(ownerId, await getSettingsInternal(ownerId));
    } catch (err) {
      console.error('sweepReminders settings load failed', err);
    }
  }

  let enqueued = 0;
  let skipped = 0;

  for (const reminder of candidates) {
    if (enqueued >= LIMITS.sweepBatchLimit) {
      skipped += 1;
      continue;
    }
    const settings = settingsByOwner.get(reminder.ownerTgId) || {
      timezone: 'UTC',
      quietEnabled: false
    };
    const due = reminder.dueAt instanceof Date ? reminder.dueAt : new Date(reminder.dueAt);
    const effective = effectiveDeliveryAt(due, settings);
    if (effective.getTime() > now.getTime()) {
      skipped += 1;
      continue;
    }
    try {
      await tasks.enqueue('sendReminder', { reminderId: reminder.id });
      enqueued += 1;
    } catch (err) {
      if (err instanceof TaskError) {
        console.warn('sweepReminders enqueue refused', err.type, err.description);
      } else {
        console.error('sweepReminders enqueue failed', err);
      }
      break;
    }
  }

  console.info('sweepReminders', {
    candidates: candidates.length,
    enqueued,
    skipped
  });
}
