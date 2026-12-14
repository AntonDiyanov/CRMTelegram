import { getOwnedClient, toPublicClient } from "../lib/clients.js";
import { listByClient } from "../lib/interactions.js";
import { listByClient as listClientReminders } from "../lib/reminders.js";
import { normalizeId, fail } from "../lib/validation.js";

export default async function (input, ctx) {
  const ownerTgId = ctx.initData.user.id;
  const req = input || {};
  const id = normalizeId(req.id, "id");
  const row = await getOwnedClient(ownerTgId, id);
  if (!row) fail("NOT_FOUND", undefined, "Client not found");
  const interactions = await listByClient(ownerTgId, id);
  const reminders = await listClientReminders(ownerTgId, id);
  return {
    client: toPublicClient(row),
    interactions,
    reminders,
  };
}
