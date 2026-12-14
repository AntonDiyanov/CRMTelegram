# Bot Contract (Phase 1)

**Feature**: `specs/002-call-reminders` | **Date**: 2026-12-14

Handlers in `smarCards_bot/tgcloud/handlers/`: `message.js` (updated `/today`) and
`callback_query.js` (new). Proactive notifications are sent by `tgcloud/tasks/sendReminder.js`
(see [`delivery.md`](./delivery.md)). All texts are localized in the owner's stored
`settings.language` (`ru` default, `en` supported) via `tgcloud/lib/botMessages.js`.

## Configuration

- `APP_URL` — existing public constant in `tgcloud/lib/config.js`
  (`https://app9190795335.tgcloud.ai/`). "Open card" links use
  `${APP_URL}clients/<clientId>` (trailing slash ensured).
- Owner language/timezone come from `settings` (ensured/loaded by existing helpers).

## Notification message (sent by `sendReminder`)

Sent to `chat_id = owner_tg_id` (private chat) with inline keyboard:

- **Text** (localized): reminder kind label, reminder title, client name, due time
  formatted in the owner's time zone, e.g.
  `Напоминание: Позвонить: Иван\nКлиент: Иван Петров\nВремя: 14.12.2026, 10:00`.
- **Inline keyboard**:
  - Row 1: `Готово` / `Done` — callback data `r:d:<reminderId>:<occurrence>`
  - Row 2: `Перенести на 1 день` / `Snooze 1 day` — `r:s:1:<reminderId>:<occurrence>`
  - Row 2: `Перенести на 3 дня` / `Snooze 3 days` — `r:s:3:<reminderId>:<occurrence>`
  - Row 2: `Перенести на неделю` / `Snooze 1 week` — `r:s:7:<reminderId>:<occurrence>`
  - Row 3: `Открыть карточку` / `Open card` — `web_app` button with URL
    `${APP_URL}clients/<clientId>`
- `occurrence` is the reminder's `due_at` unix seconds at delivery time, as a decimal
  string. Longest callback data: `r:s:7:<36-char uuid>:<10 digits>` = 59 bytes (within
  Telegram's 64-byte limit).

Notification text never includes secrets or other owners' data.

## `handlers/callback_query.js` (new)

Platform calls the default export with the Telegram `CallbackQuery` payload. Identity is
`callback_query.from.id`; chat/message ids come from `callback_query.message`.

**Parsing**:

- `data` starts with `r:d:` (done) or `r:s:` (snooze). Split by `:`:
  - Done: `r:d:<uuid>:<occurrence>` (4 parts)
  - Snooze: `r:s:<1|3|7>:<uuid>:<occurrence>` (5 parts)
- Validate UUID format, preset in `1`/`3`/`7`, occurrence is a non-negative integer.
  Any malformed, unknown, or foreign-prefix callback is answered with a localized
  "action unavailable" toast and changes no data.

**Behavior**:

1. Always call `api.answerCallbackQuery({ callback_query_id: callback_query.id, text })`
   best-effort (catch/log `BotApiError`) so the client spinner stops even on errors.
2. **Done**: call `completeReminder(ownerTgId, id, occurrence)` library function.
   - `applied: true` → answer localized "Готово" / "Done"; best-effort clear the message
     inline keyboard (`editMessageReplyMarkup` with empty `inline_keyboard`).
   - `applied: false` → answer localized "Уже обработано" / "Already handled"; leave state
     and message unchanged.
   - `NOT_FOUND` → same "Already handled"/unavailable answer without revealing existence.
3. **Snooze**: map `1|3|7` to preset `1d|3d|1w`, call `snoozeReminder(ownerTgId, id,
   preset, occurrence)`.
   - `applied: true` → answer localized "Перенесено" / "Snoozed" (optionally with preset);
     best-effort clear the old message keyboard (a new notification arrives at the new due
     time with fresh occurrence buttons).
   - `applied: false` → answer "Уже обработано" / "Already handled"; no state change.
   - `NOT_FOUND` → same handled/unavailable answer.
4. Unexpected errors: log server-side; answer a generic localized error if the callback has
   not been answered. Handler must not throw after answering.

**Idempotency** (FR-012, SC-007): occurrence checking lives in the reminder library
functions (see `data-model.md` State transitions). Double taps, pressing Done after
Snooze, or pressing an old message button after reschedule/edit all yield `applied: false`
and never overwrite newer state.

**Isolation** (FR-024): library functions scope by `owner_tg_id`; another user's reminder
id returns `NOT_FOUND` and is answered without leaking data.

## `handlers/message.js` (updated)

`/start` behavior is unchanged (owner/settings ensure, menu button best-effort, localized
welcome with `web_app` button).

### `/today` (also `/today@<botname>`)

**Behavior**:

1. Ensure owner/settings rows (`getSettings(ownerTgId)`), determine language.
2. Compute Today and Overdue lists with the same library/time helpers as `getToday`
   (today local-day window, overdue `due_at < now`, active statuses only).
3. Reply with a localized message:
   - If both lists are empty: localized empty state ("На сегодня напоминаний нет." /
     "No reminders for today.").
   - Otherwise include sections "Просрочено" / "Overdue" and "Сегодня" / "Today" with up
     to 10 items each (client name, title, local due time); if more, append a localized
     "+N more" line. Never include other owners' data.
4. Include the existing inline `web_app` button to `APP_URL` (`buildOpenCrmKeyboard`).

The Phase 0 placeholder (`todayPlaceholder`) is removed.

### Other slash commands

Localized help updated to mention `/start` and `/today` with the same `web_app` button.
Non-command messages remain ignored.

## Localization keys (summary)

Add to `tgcloud/lib/botMessages.js` (ru and en):

- Reminder kind labels: `call`, `message`, `meeting`, `other`.
- Notification: header template, client line, due-time line, unknown/client fallback.
- Buttons: done, snooze 1d, snooze 3d, snooze 1w, open card.
- Callback answers: done, snoozed, already handled, unavailable, generic error.
- `/today`: title, overdue section, today section, empty state, more-items line.
- Keep existing welcome/open-CRM/menu-button/help strings.

## Security and errors

- Identity only from `message.from.id` / `callback_query.from.id`; never from callback
  data or message text.
- Callback data is validated before any DB access; invalid data touches nothing.
- Bot API errors are logged; proactive message failures are handled by the delivery
  pipeline (revert claim + retry), not by the handler.
- No CRM data is returned to anyone except the owner's own chat.
