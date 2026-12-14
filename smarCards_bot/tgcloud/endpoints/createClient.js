import { createClient } from '../lib/clients.js';
import {
  normalizeId,
  normalizeName,
  normalizeUsername,
  normalizePhone,
  normalizeSource,
  normalizeStage,
  normalizeTags
} from '../lib/validation.js';

export default async function (input, ctx) {
  const ownerTgId = ctx.initData.user.id;
  const req = input || {};
  const id = normalizeId(req.id, 'id');
  const name = normalizeName(req.name);
  const tgUsername = normalizeUsername(req.tgUsername);
  const phone = normalizePhone(req.phone);
  const source = normalizeSource(req.source);
  const stage = req.stage === undefined ? 'lead' : normalizeStage(req.stage);
  const tags = normalizeTags(req.tags);
  const client = await createClient(ownerTgId, {
    id,
    name,
    tgUsername,
    phone,
    source,
    stage,
    tags
  });
  return { client };
}
