import { updateClient } from '../lib/clients.js';
import {
  normalizeId,
  normalizeName,
  normalizeUsername,
  normalizePhone,
  normalizeSource,
  normalizeStage,
  normalizeTags
} from '../lib/validation.js';

const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

export default async function (input, ctx) {
  const ownerTgId = ctx.initData.user.id;
  const req = input || {};
  const id = normalizeId(req.id, 'id');

  const patch = {};
  if (hasOwn(req, 'name')) patch.name = normalizeName(req.name);
  if (hasOwn(req, 'tgUsername')) patch.tgUsername = normalizeUsername(req.tgUsername);
  if (hasOwn(req, 'phone')) patch.phone = normalizePhone(req.phone);
  if (hasOwn(req, 'source')) patch.source = normalizeSource(req.source);
  if (hasOwn(req, 'stage')) patch.stage = normalizeStage(req.stage);
  if (hasOwn(req, 'tags')) patch.tags = req.tags === null ? [] : normalizeTags(req.tags);

  const client = await updateClient(ownerTgId, id, patch);
  return { client };
}
