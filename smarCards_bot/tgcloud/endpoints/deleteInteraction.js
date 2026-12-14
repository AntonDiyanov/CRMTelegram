import { deleteInteraction } from '../lib/interactions.js';
import { normalizeId } from '../lib/validation.js';

export default async function (input, ctx) {
  const ownerTgId = ctx.initData.user.id;
  const req = input || {};
  const id = normalizeId(req.id, 'id');
  return deleteInteraction(ownerTgId, id);
}
