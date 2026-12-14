import { deleteClient } from '../lib/clients.js';
import { normalizeId, fail } from '../lib/validation.js';

export default async function (input, ctx) {
  const ownerTgId = ctx.initData.user.id;
  const req = input || {};
  const id = normalizeId(req.id, 'id');
  if (req.confirm !== true) {
    fail('CONFIRM_REQUIRED', undefined, 'Delete requires confirm: true');
  }
  return deleteClient(ownerTgId, id);
}
