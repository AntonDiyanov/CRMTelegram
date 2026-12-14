import { setClientArchived } from '../lib/clients.js';
import { normalizeId, validationError } from '../lib/validation.js';

export default async function (input, ctx) {
  const ownerTgId = ctx.initData.user.id;
  const req = input || {};
  const id = normalizeId(req.id, 'id');
  if (typeof req.archived !== 'boolean') {
    validationError('archived', 'archived must be a boolean');
  }
  const client = await setClientArchived(ownerTgId, id, req.archived);
  return { client };
}
