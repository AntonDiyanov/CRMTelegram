import { api, BotApiError } from "sdk";
import { DEFAULT_LANGUAGE } from "../lib/config.js";
import { getMessages } from "../lib/botMessages.js";
import { getSettings } from "../lib/owners.js";
import { completeReminder, snoozeReminder } from "../lib/reminders.js";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function errorCode(err) {
  if (!err) return "";
  if (err.parameters && err.parameters.code) return err.parameters.code;
  if (typeof err.code === "string") return err.code;
  return "";
}

function parseCallbackData(data) {
  if (typeof data !== "string") return null;
  const parts = data.split(":");
  if (parts[0] !== "r") return null;

  if (parts[1] === "d") {
    if (parts.length !== 4) return null;
    const id = parts[2];
    const occ = parts[3];
    if (!UUID_RE.test(id) || !/^\d+$/.test(occ)) return null;
    return { action: "done", id, occurrence: Number(occ) };
  }

  if (parts[1] === "s") {
    if (parts.length !== 5) return null;
    const preset = parts[2];
    const id = parts[3];
    const occ = parts[4];
    if (!["1", "3", "7"].includes(preset)) return null;
    if (!UUID_RE.test(id) || !/^\d+$/.test(occ)) return null;
    const mapped = preset === "1" ? "1d" : preset === "3" ? "3d" : "1w";
    return { action: "snooze", id, preset: mapped, occurrence: Number(occ) };
  }

  return null;
}

function logBotApiError(context, err) {
  if (err instanceof BotApiError) {
    console.warn(context, err.code, err.description);
  } else {
    console.error(context, err);
  }
}

export default async function (callbackQuery) {
  const fromId = callbackQuery?.from?.id;
  const callbackId = callbackQuery?.id;
  if (!Number.isInteger(fromId) || typeof callbackId !== "string") return;

  const parsed = parseCallbackData(callbackQuery?.data);

  let language = DEFAULT_LANGUAGE;
  if (parsed) {
    try {
      const settings = await getSettings(fromId);
      language = settings.language;
    } catch (err) {
      console.error("callback_query settings failed", err);
    }
  }
  const m = getMessages(language);

  let answerText = m.cbUnavailable;
  let applied = false;

  if (parsed) {
    try {
      if (parsed.action === "done") {
        const result = await completeReminder(
          fromId,
          parsed.id,
          parsed.occurrence,
        );
        applied = result.applied;
        answerText = applied ? m.cbDone : m.cbAlreadyHandled;
      } else {
        const result = await snoozeReminder(
          fromId,
          parsed.id,
          parsed.preset,
          parsed.occurrence,
        );
        applied = result.applied;
        answerText = applied ? m.cbSnoozed : m.cbAlreadyHandled;
      }
    } catch (err) {
      const code = errorCode(err);
      if (code === "NOT_FOUND" || code === "CONFLICT") {
        answerText = m.cbAlreadyHandled;
      } else {
        console.error("callback_query action failed", err);
        answerText = m.cbError;
      }
    }
  }

  try {
    await api.answerCallbackQuery({
      callback_query_id: callbackId,
      text: answerText,
    });
  } catch (err) {
    logBotApiError("answerCallbackQuery failed", err);
  }

  if (applied) {
    const message = callbackQuery?.message;
    const chatId = message?.chat?.id;
    const messageId = message?.message_id;
    if (Number.isInteger(chatId) && Number.isInteger(messageId)) {
      try {
        await api.editMessageReplyMarkup({
          chat_id: chatId,
          message_id: messageId,
          reply_markup: { inline_keyboard: [] },
        });
      } catch (err) {
        logBotApiError("editMessageReplyMarkup failed", err);
      }
    }
  }
}
