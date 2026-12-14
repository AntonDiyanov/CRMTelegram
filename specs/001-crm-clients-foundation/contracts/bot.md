# Bot Contract (Phase 0)

**Feature**: `specs/001-crm-clients-foundation` | **Date**: 2026-12-14

Handled by `smarCards_bot/tgcloud/handlers/message.js`. The platform calls the default
export with the Telegram `Message` payload. `message.from.id` is the owner identity used to
look up or create the owner/settings rows; the reply goes to `message.chat.id`.

Phase 0 defines **no** `callback_query` handler, no inline callback buttons, no tasks, and
no notifications.

## Configuration

- `APP_URL` — the public Mini App URL, kept as a public constant in
  `smarCards_bot/tgcloud/lib/config.js` (currently `https://app9190795335.tgcloud.ai/`).
  Changing the Mini App URL requires updating this constant and redeploying.
- Owner language is read from `settings.language`; if no settings exist yet (first
  contact), the default `ru` is used and the workspace rows are created.

## Commands

### `/start` (also `/start@<botname>`)

**Behavior**:
1. Ensure the `owners` and `settings` rows exist for `message.from.id` (idempotent upsert,
   FR-020).
2. Best-effort set the persistent chat menu button to the Mini App:
   `api.setChatMenuButton({ chat_id, menu_button: { type: 'web_app', text: <localized>, web_app: { url: APP_URL } } })`.
   A failure here is logged and does not prevent the reply.
3. Send a localized welcome message with an inline keyboard containing one `web_app`
   button labelled "Открыть CRM" (ru) / "Open CRM" (en) pointing to `APP_URL`.

**Result**: one `sendMessage` call; opening the Mini App takes one tap (menu button) or at
most two taps (from the chat message).

**Related requirements**: FR-001, FR-003, FR-020.

### `/today` (also `/today@<botname>`)

**Behavior**: send a localized placeholder message stating that reminders are not available
yet, with the same inline `web_app` button to `APP_URL`.

**Ru example**: «Напоминаний пока нет — они появятся в следующей версии.»
**En example**: "No reminders yet — they will arrive in the next version."

**Related requirements**: FR-015.

### Other slash commands

**Behavior**: send a short localized help message listing `/start` and `/today` with the
same inline `web_app` button. No CRM data is included.

### Non-command messages

**Behavior**: ignored in Phase 0 (no reply).

## Localization

Message texts live in `smarCards_bot/tgcloud/lib/botMessages.js` with `ru` and `en`
dictionaries. The keys cover: welcome, open-CRM button, busy-menu-button label, `/today`
placeholder, and help. Language selection uses the owner's stored setting, defaulting to
`ru` per the specification.

## Security and errors

- No CRM data is returned in bot messages; replies contain only static localized text and
  the Mini App button.
- The owner identity is taken only from `message.from.id`.
- `BotApiError` is logged; the handler does not hide the failure from platform logs.
- Messages without text (photos, stickers, etc.) are ignored.
