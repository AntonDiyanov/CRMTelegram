import { createInteraction } from '../lib/interactions.js';
import {
  normalizeId,
  normalizeInteractionType,
  normalizeInteractionText,
  normalizeOccurredAt
} from '../lib/validation.js';

export default async function (input, ctx) {
  const ownerTgId = ctx.initData.user.id;
  const req = input || {};
  const id = normalizeId(req.id, 'id');
  const clientId = normalizeId(req.clientId, 'clientId');
  const type = normalizeInteractionType(req.type);
  const text = normalizeInteractionText(req.text);
  const occurredAt = normalizeOccurredAt(req.occurredAt);
  const interaction = await createInteraction(ownerTgId, {
    id,
    clientId,
    type,
    text,
    occurredAt
  });
  return { interaction };
}
