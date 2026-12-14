import { listActiveReminders } from '../lib/reminders.js';
import { getOwnedClient } from '../lib/clients.js';
import { normalizeId, fail } from '../lib/validation.js';

export default async function (input, ctx) {
  const ownerTgId = ctx.initData.user.id;
  const req = input || {};
  let clientId = null;
  if (req.clientId !== undefined && req.clientId !== null && req.clientId !== '') {
    clientId = normalizeId(req.clientId, 'clientId');
    const client = await getOwnedClient(ownerTgId, clientId);
    if (!client) fail('NOT_FOUND', undefined, 'Client not found');
  }
  return listActiveReminders(ownerTgId, clientId);
}
