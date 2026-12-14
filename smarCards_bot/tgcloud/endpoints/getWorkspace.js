import { ensureOwner, getSettings } from "../lib/owners.js";
import { countActiveClients } from "../lib/clients.js";
import { getTodayReminders } from "../lib/reminders.js";

export default async function (input, ctx) {
  const ownerTgId = ctx.initData.user.id;
  await ensureOwner(ownerTgId);
  const settings = await getSettings(ownerTgId);
  const activeClients = await countActiveClients(ownerTgId);
  const todayResult = await getTodayReminders(ownerTgId);
  return {
    owner: { tgId: ownerTgId },
    settings,
    dashboard: {
      activeClients,
      todayAvailable: true,
      todayCount: todayResult.today.length,
      overdueCount: todayResult.overdueCount,
    },
  };
}
