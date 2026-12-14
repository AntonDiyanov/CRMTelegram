import { api, BotApiError } from "sdk";
import { getSettings } from "../lib/owners.js";
import { getTodayReminders } from "../lib/reminders.js";
import {
  getMessages,
  buildOpenCrmKeyboard,
  buildMenuButton,
  buildTodayMessage,
} from "../lib/botMessages.js";

export default async function (message) {
  const text = typeof message?.text === "string" ? message.text.trim() : "";
  if (!text.startsWith("/")) return;

  const fromId = message.from?.id;
  const chatId = message.chat?.id;
  if (!Number.isInteger(fromId) || !Number.isInteger(chatId)) return;

  const command = text.split(/\s+/)[0].split("@")[0].toLowerCase();

  const settings = await getSettings(fromId);
  const language = settings.language;
  const m = getMessages(language);

  if (command === "/start") {
    try {
      await api.setChatMenuButton({
        chat_id: chatId,
        menu_button: buildMenuButton(language),
      });
    } catch (err) {
      if (err instanceof BotApiError) {
        console.warn("setChatMenuButton failed", err.code, err.description);
      } else {
        console.error("setChatMenuButton failed", err);
      }
    }
    await api.sendMessage({
      chat_id: chatId,
      text: m.welcome,
      reply_markup: buildOpenCrmKeyboard(language),
    });
    return;
  }

  if (command === "/today") {
    const result = await getTodayReminders(fromId);
    const text = buildTodayMessage(language, {
      today: result.today,
      overdue: result.overdue,
      timeZone: result.timezone,
    });
    await api.sendMessage({
      chat_id: chatId,
      text,
      reply_markup: buildOpenCrmKeyboard(language),
    });
    return;
  }

  await api.sendMessage({
    chat_id: chatId,
    text: m.help,
    reply_markup: buildOpenCrmKeyboard(language),
  });
}
