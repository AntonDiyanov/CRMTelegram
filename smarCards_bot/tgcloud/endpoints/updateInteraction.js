import { updateInteraction } from '../lib/interactions.js';
import {
  normalizeId,
  normalizeInteractionType,
  normalizeInteractionText,
  normalizeOccurredAt
} from '../lib/validation.js';

const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

export default async function (input, ctx) {
  const ownerTgId = ctx.initData.user.id;
  const req = input || {};
  const id = normalizeId(req.id, 'id');

  const patch = {};
  if (hasOwn(req, 'clientId')) patch.clientId = normalizeId(req.clientId, 'clientId');
  if (hasOwn(req, 'type')) patch.type = normalizeInteractionType(req.type);
  if (hasOwn(req, 'text')) patch.text = normalizeInteractionText(req.text);
  if (hasOwn(req, 'occurredAt')) patch.occurredAt = normalizeOccurredAt(req.occurredAt);

  const interaction = await updateInteraction(ownerTgId, id, patch);
  return { interaction };
}
