import { getSettings } from '../lib/owners.js';

export default async function (input, ctx) {
  const ownerTgId = ctx.initData.user.id;
  const settings = await getSettings(ownerTgId);
  return { settings };
}
