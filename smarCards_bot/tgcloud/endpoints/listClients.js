import { listClients } from '../lib/clients.js';
import { normalizeQuery, normalizeListView } from '../lib/validation.js';

export default async function (input, ctx) {
  const ownerTgId = ctx.initData.user.id;
  const req = input || {};
  const query = normalizeQuery(req.query);
  const view = normalizeListView(req.view);
  return listClients(ownerTgId, { query, view });
}
