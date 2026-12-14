import { api, BotApiError, tasks } from 'sdk';
import { getSettingsInternal } from '../lib/owners.js';
import { getOwnedClient } from '../lib/clients.js';
import {
  getReminderById,
  claimReminderForDelivery,
  revertDeliveryClaim
} from '../lib/reminders.js';
import { buildReminderNotification } from '../lib/botMessages.js';
import { effectiveDeliveryAt } from '../lib/time.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function isTemporaryBotError(err) {
  if (!(err instanceof BotApiError)) return false;
  if (err.parameters && err.parameters.retry_after) return true;
  if (err.code === 429) return true;
  if (typeof err.code === 'number' && err.code >= 500 && err.code < 600) return true;
  if (typeof err.code === 'string') {
    const code = err.code.toUpperCase();
    if (code === 'NETWORK' || code === 'TIMEOUT' || code === 'CONNECTION') return true;
  }
  return false;
}

export default async function (input) {
  const reminderId = input?.reminderId;
  if (typeof reminderId !== 'string') return;
  const id = reminderId.trim().toLowerCase();
  if (!UUID_RE.test(id)) return;

  const reminder = await getReminderById(id);
  if (!reminder) return;
  if (reminder.status !== 'pending' && reminder.status !== 'snoozed') return;
  if (reminder.notifiedAt !== null && reminder.notifiedAt !== undefined) return;

  const settings = await getSettingsInternal(reminder.ownerTgId);
  const now = new Date();
  const due = reminder.dueAt instanceof Date ? reminder.dueAt : new Date(reminder.dueAt);
  const effective = effectiveDeliveryAt(due, settings);
  if (effective.getTime() > now.getTime()) return;

  const claimedAt = new Date();
  const claimed = await claimReminderForDelivery(id, claimedAt);
  if (!claimed) return;

  try {
    const client = await getOwnedClient(reminder.ownerTgId, reminder.clientId);
    if (!client) {
      await revertDeliveryClaim(id, claimedAt);
      return;
    }

    const occurrence = Math.floor(due.getTime() / 1000);
    const { text, reply_markup } = buildReminderNotification(settings.language, {
      reminder: { ...reminder, dueAt: due },
      client,
      occurrence,
      timeZone: settings.timezone
    });
    await api.sendMessage({
      chat_id: reminder.ownerTgId,
      text,
      reply_markup
    });
  } catch (err) {
    let reverted = 0;
    try {
      reverted = await revertDeliveryClaim(id, claimedAt);
    } catch (revertErr) {
      console.error('sendReminder revert failed', revertErr);
    }

    if (reverted > 0 && isTemporaryBotError(err)) {
      const retryAfter = Number(err.parameters?.retry_after);
      const delay = Math.min(
        Math.max(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 60, 1),
        24 * 3600 - 60
      );
      try {
        await tasks.enqueue('sendReminder', { reminderId: id }, { delay });
      } catch (enqueueErr) {
        console.warn('sendReminder re-enqueue failed', enqueueErr?.type || enqueueErr?.description || enqueueErr);
      }
    }

    if (err instanceof BotApiError) {
      console.error('sendReminder Bot API failed', err.code, err.description);
    } else {
      console.error('sendReminder failed', err);
    }
  }
}
