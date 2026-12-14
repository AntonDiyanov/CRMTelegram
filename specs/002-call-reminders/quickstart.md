# Quickstart Validation Guide: Call Reminders (Phase 1)

**Feature**: `specs/002-call-reminders` | **Date**: 2026-12-14

Runnable checks that prove Phase 1 works end to end. Endpoint rules are in
[`contracts/endpoints.md`](./contracts/endpoints.md), bot/callback rules in
[`contracts/bot.md`](./contracts/bot.md), the schedule/task pipeline in
[`contracts/delivery.md`](./contracts/delivery.md), and entities/state transitions in
[`data-model.md`](./data-model.md).

> `npx tgcloud run` executes the **local** module on the platform with real side effects:
> endpoints read/write the real bot database, `handlers/message` and
> `tasks/sendReminder` send real Telegram messages, and `tasks/sweepReminders` enqueues
> real tasks. Use a test Telegram account and your own chat id.

## Prerequisites

Run commands from `smarCards_bot` unless a step says otherwise.

```bash
cd smarCards_bot
npm install
./node_modules/.bin/pnpm --dir vite-project install
npx tgcloud status
```

The `reminders` table and `settings.quiet_enabled` column must exist in the linked bot
database before endpoint/task checks. Apply schema changes through the normal flow (see
section 12): `npx tgcloud migrate --dry-run` then `npx tgcloud migrate` after the code is
pushed per Principle VI.

Endpoint commands use `--ctx` with verified Telegram user ids. Create fixtures with user
`101` and check isolation with user `202`. Replace client/reminder UUIDs with fresh values
in your own run; examples use fixed UUIDs for readability.

## 1. Settings: time zone and quiet hours

**FR-019, FR-020; SC-004, SC-008**

```bash
npx tgcloud run endpoints/getSettings '{}' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/saveSettings '{ language: "en", timezone: "Europe/Moscow" }' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/saveSettings '{ quietEnabled: true, quietStart: "22:30", quietEnd: "08:15" }' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/saveSettings '{ quietStart: "25:00" }' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/saveSettings '{ quietStart: "07:00", quietEnd: "07:00" }' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected:

- Fresh owner defaults: `language: "ru"`, `timezone: "UTC"`, `quietEnabled: true`,
  `quietStart: "23:00"`, `quietEnd: "07:00"`.
- Valid update persists `language`, `timezone`, `quietStart: "22:30"`,
  `quietEnd: "08:15"`.
- Invalid time (`25:00`) and equal start/end return `VALIDATION_ERROR` with
  `field: "quietStart"` and leave stored values unchanged.
- User `202` still sees the defaults (isolation).

## 2. Create reminders (presets, custom time, defaults, validation)

**FR-001–FR-004, FR-024, FR-025, FR-028; SC-001**

Create a client fixture first:

```bash
npx tgcloud run endpoints/createClient '{ id: "11111111-1111-4111-8111-111111111111", name: "Иван Петров", phone: "+7 999 123-45-67" }' --ctx '{ initData: { user: { id: 101 } } }'
```

Create with a preset-style future ISO time (compute "now + 3 days" and substitute):

```bash
npx tgcloud run endpoints/saveReminder '{ id: "33333333-3333-4333-8333-333333333333", clientId: "11111111-1111-4111-8111-111111111111", dueAt: "<ISO now+3d>" }' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected: `reminder.kind: "call"`, localized default title (ru `Позвонить: Иван Петров`
or en `Call: Иван Петров` depending on saved language), `status: "pending"`,
`notifiedAt: null`, `doneAt: null`, `recurrence: null`, `clientName: "Иван Петров"`,
`clientArchived: false`.

Repeat the exact same command: expected same reminder returned, and `getToday` /
`listReminders` still report one reminder (idempotent create, FR-025).

Custom time and kind:

```bash
npx tgcloud run endpoints/saveReminder '{ id: "44444444-4444-4444-8444-444444444444", clientId: "11111111-1111-4111-8111-111111111111", kind: "message", title: "Написать по КП", dueAt: "<ISO 2026-12-20T09:00:00Z>" }' --ctx '{ initData: { user: { id: 101 } } }'
```

Validation cases:

- `dueAt` in the past (e.g. `2020-01-01T00:00:00Z`) → `VALIDATION_ERROR`,
  `field: "dueAt"`.
- `dueAt` omitted or invalid string → `VALIDATION_ERROR`, `field: "dueAt"`.
- `kind: "email"` → `VALIDATION_ERROR`, `field: "kind"`.
- `title` longer than 200 characters → `VALIDATION_ERROR`, `field: "title"` (not
  truncated).
- `clientId` unknown or owned by user `202` → `NOT_FOUND`.
- Same reminder `id` used by user `202` → `CONFLICT`.

## 3. Client card, `listReminders`, update, delete

**FR-005, FR-015, FR-016; SC-006**

```bash
npx tgcloud run endpoints/getClient '{ id: "11111111-1111-4111-8111-111111111111" }' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/listReminders '{ clientId: "11111111-1111-4111-8111-111111111111" }' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected: `getClient.reminders` and `listReminders.reminders` contain both active
reminders ordered by `dueAt` ascending; client, interactions fields unchanged.

Update the first reminder's title/kind and due time:

```bash
npx tgcloud run endpoints/updateReminder '{ id: "33333333-3333-4333-8333-333333333333", title: "Позвонить и уточнить бюджет", kind: "call", dueAt: "<ISO now+5d>" }' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected: title/kind updated, `dueAt` changed, `status: "pending"`, `updatedAt`
refreshed. Additional cases:

- Update with past `dueAt` → `VALIDATION_ERROR`, `field: "dueAt"`.
- Update with a different `clientId` → `VALIDATION_ERROR`, `field: "clientId"`.
- Update with empty title → `VALIDATION_ERROR`, `field: "title"`.
- Update/delete another user's reminder (`202`) → `NOT_FOUND`.

Delete the second reminder:

```bash
npx tgcloud run endpoints/deleteReminder '{ id: "44444444-4444-4444-8444-444444444444" }' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected: `{ deleted: true }`; `listReminders` no longer contains it; deleting the same
id again → `NOT_FOUND`. Client and interactions remain.

## 4. Today, Overdue, and workspace dashboard

**FR-014, FR-017, FR-019; SC-006**

Create one reminder due within the current local day (a future ISO time today) and one
overdue reminder for testing. Because `saveReminder` rejects past `dueAt`, obtain the
overdue state by letting a near-term reminder pass its due time, or by creating it a few
minutes ahead and waiting (see section 5). With such fixtures:

```bash
npx tgcloud run endpoints/getToday '{}' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/getWorkspace '{}' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected:

- `getToday.today` contains active reminders with `dueAt` inside the owner's local day in
  `settings.timezone` (ordered `dueAt` asc, then `createdAt` asc).
- `getToday.overdue` contains active reminders with `dueAt < now`;
  `overdueCount === overdue.length`; `timezone` echoes settings.
- `getWorkspace.dashboard` has `todayAvailable: true`, `todayCount` matching
  `getToday.today.length`, `overdueCount` matching `overdue.length`, and unchanged
  `activeClients`.
- With no reminders due today, `today: []` and Today screen shows the empty state.
- Change `timezone` to another zone with a different date boundary and verify Today
  membership/order changes accordingly while absolute `dueAt` values stay unchanged.

## 5. Notification task, duplicate suppression, quiet hours

**FR-007–FR-011, FR-021–FR-023; SC-002–SC-005**

Create a reminder due in about 2 minutes with a unique id; wait until its due time passes.
Ensure the owner's chat id is your test account id (for proactive messages
`chat_id = owner_tg_id`).

```bash
npx tgcloud run tasks/sendReminder '{ "reminderId": "<due now reminder uuid>" }'
```

Expected:

- One Telegram message to the owner with localized text (kind/title/client/due time) and
  buttons `Готово`/`Перенести 1д/3д/неделя`/`Открыть карточку` (or English equivalents).
- Callback data matches `r:d:<uuid>:<occ>` / `r:s:<1|3|7>:<uuid>:<occ>`; the Open card
  button is a `web_app` URL ending `/clients/<clientId>`.
- Running `sendReminder` again for the same reminder does nothing (status `notified`,
  `notifiedAt` set; no second message) — FR-008/SC-003.
- `getToday.overdue` now includes the delivered reminder until handled.

Quiet hours check (deterministic):

1. Save settings with a quiet window covering the due time (for example, set
   `quietStart`/`quietEnd` around a near-term due moment; `quietStart` may be greater than
   `quietEnd` for an overnight window).
2. Create a reminder due in ~2 minutes inside that local window; wait until due.
3. Run `npx tgcloud run tasks/sendReminder '{ "reminderId": "<uuid>" }'` → no message is
   sent and the reminder remains `pending` with `notifiedAt: null`.
4. Disable quiet hours (`{ quietEnabled: false }`) or move the window away from now, then
   run `sendReminder` again → the message is sent once.
5. Verify the reminder appears in `getToday.overdue` during holding (original `dueAt <
   now`).

`retry_after`/429 handling: inspect task logs if a rate limit occurs; the task reverts the
claim and re-enqueues with delay. With a single test reminder normal sends succeed; confirm
no duplicate message is produced after a manual re-run.

## 6. Complete and snooze idempotency

**FR-010–FR-012; SC-007**

Using the delivered reminder's uuid and its `dueAt` unix seconds as `<occ>`:

```bash
npx tgcloud run endpoints/snoozeReminder '{ id: "<uuid>", preset: "3d" }' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/snoozeReminder '{ id: "<uuid>", preset: "1d" }' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected: new `dueAt` ≈ now + 3 days, `status: "snoozed"`, `notifiedAt: null`,
`applied: true`; a second press changes the reminder again when called without occurrence
(Mini App path). For bot-button path, pass the original occurrence:

```bash
npx tgcloud run endpoints/snoozeReminder '{ id: "<uuid>", preset: "1d", occurrence: <oldOcc> }' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected: `applied: false` and the reminder is unchanged when current `dueAt` no longer
matches `<oldOcc>` or status is not `notified`.

Complete:

```bash
npx tgcloud run endpoints/completeReminder '{ id: "<uuid>" }' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/completeReminder '{ id: "<uuid>" }' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected: first call `applied: true`, `status: "done"`, `doneAt` set, disappears from
`getToday`/`listReminders`; second call returns the same done reminder with
`applied: false`. With a stale `occurrence` → `applied: false`. Complete/snooze/update on a
done reminder without occurrence → `CONFLICT`. Completing does not create an interaction
(FR-029; check `getClient.interactions` unchanged).

## 7. Bot `callback_query` handler

**FR-012, FR-013, FR-024; SC-007**

Rebuild the notification state for a fresh due reminder (sections 5) or use a delivered
reminder. Run the handler with a synthetic callback payload:

```bash
npx tgcloud run handlers/callback_query '{ id: "cb1", from: { id: 101 }, data: "r:d:<uuid>:<occ>", message: { chat: { id: 101 }, message_id: 1 } }'
```

Expected:

- Reminder becomes `done` on first call; inline keyboard cleared best-effort; callback
  answered (with a synthetic id `answerCallbackQuery` may log a Telegram error — by
  design; DB action still applies). Repeating the same callback does not change state
  again (`applied: false`).
- Snooze data `r:s:3:<uuid>:<occ>` reschedules to ~now + 3 days; repeating/old occurrence
  is a no-op.
- Malformed data (`"hello"`, missing uuid, bad preset) answers unavailable and changes
  nothing.
- Callback from user `202` for user `101`'s reminder → answered handled/unavailable;
  reminder unchanged.

## 8. Bot `/today` command

**FR-018, FR-019; SC-012**

```bash
npx tgcloud run handlers/message '{ chat: { id: 999999 }, from: { id: 999999 }, text: "/today" }'
```

Expected: one localized message listing Overdue and Today reminders (up to 10 each with
"+N more"), or a clear empty state when none; includes the `web_app` "Открыть CRM" /
"Open CRM" button to `APP_URL`. No Phase 0 placeholder text. Use your own test chat id in
place of `999999`.

## 9. Isolation between accounts

**FR-024; SC-010**

With user `202`:

```bash
npx tgcloud run endpoints/getToday '{}' --ctx '{ initData: { user: { id: 202 } } }'
npx tgcloud run endpoints/listReminders '{}' --ctx '{ initData: { user: { id: 202 } } }'
npx tgcloud run endpoints/completeReminder '{ id: "<user 101 reminder uuid>" }' --ctx '{ initData: { user: { id: 202 } } }'
```

Expected: lists are empty; complete/snooze/update/delete on user `101`'s reminder return
`NOT_FOUND`; no data or existence is revealed. `/today` for `202` shows the empty state.

## 10. Archive and delete cascade

**FR-027; SC-011**

Archive the client:

```bash
npx tgcloud run endpoints/setClientArchived '{ id: "11111111-1111-4111-8111-111111111111", archived: true }' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/listReminders '{ clientId: "11111111-1111-4111-8111-111111111111" }' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected: reminders remain listed with `clientArchived: true` and are still deliverable
(create a near-term reminder for the archived client and run `sendReminder` if desired).

Delete the client with confirmation:

```bash
npx tgcloud run endpoints/deleteClient '{ id: "11111111-1111-4111-8111-111111111111", confirm: true }' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/getToday '{}' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/listReminders '{}' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected: `{ deleted: true }`; zero reminders for that client remain (no orphans); no
future delivery occurs for deleted reminders.

## 11. Time-zone / DST helper checks

**FR-019; SC-008**

No endpoint accepts an arbitrary date for conversion, so use a **temporary local-only**
module `tgcloud/endpoints/_timecheck.js` (never committed and never pushed) that imports
`../lib/time.js` and asserts:

- `zonedParts`/`localTimeToUtc` for a spring-forward gap (e.g. `2026-03-29 02:30`
  `Europe/Berlin` resolves to the post-jump instant) and a fall-back fold (`2026-10-25
  02:30` resolves to the earlier instant).
- `localDayBounds` start/end boundaries for `UTC`, `Europe/Moscow`, and
  `America/New_York`.
- `inQuietWindow`/`effectiveDeliveryAt` for non-wrapping (23:00–07:00), wrapping
  (22:00–08:00), boundary equality, and midnight crossings.

Run `npx tgcloud run endpoints/_timecheck '{}'`, confirm all assertions pass, then delete
the temporary module before building/pushing.

## 12. Frontend checks

```bash
./node_modules/.bin/pnpm --dir vite-project typecheck
./node_modules/.bin/pnpm --dir vite-project lint
./node_modules/.bin/pnpm --dir vite-project generate
```

Expected: all three exit 0; `.output/public` contains `index.html` and hashed assets.
Manual UI checks in the built app (after deploy or local static preview):

- Settings shows quiet-hours toggle and times with `23:00`/`07:00` defaults; saving
  English/Russian persists.
- Client card shows a Reminder action and active reminders; preset 1/3/7/14/30 days and
  custom date/time create a reminder; past custom time is rejected with a message.
- Today screen shows Overdue and Today sections with overdue badge/count and empty states;
  complete/snooze/edit/delete update immediately and persist after reopening.
- UI matches `docs/design-preview.html` / `docs/design-notes-interaction.md` patterns
  (updated to include reminder composer/actions per Principle VIII).

## 13. Migrate and deploy

```bash
npx tgcloud status
npx tgcloud migrate --dry-run
npx tgcloud migrate
npm run deploy
npx tgcloud status
npx tgcloud webhook
npx tgcloud tasks
```

Expected:

- `migrate --dry-run` shows the new `reminders` table (+ indexes) and the
  `settings.quiet_enabled` column; Existing `quiet_start`/`quiet_end` columns are
  untouched.
- `migrate` applies them after approval (schema changes are never applied by `push`).
- `npm run deploy` builds the frontend (`nuxt generate`) and pushes code, static files,
  and the `sweep-reminders` schedule; it prints the Mini App URL.
- `npx tgcloud status` is clean; `npx tgcloud webhook` reports in sync; `npx tgcloud tasks`
  lists the `sweep-reminders` schedule with a next run in UTC every minute, and shows queue
  counters.
- `https://app9190795335.tgcloud.ai/` returns 200; bot `/start` opens it.

## 14. Manual end-to-end in Telegram

After deployment:

1. Open the Mini App, open Settings, confirm quiet hours default 23:00–07:00, time zone
   UTC; change language/time zone and reopen to confirm persistence.
2. Open a client card, set a reminder for ~2 minutes ahead; wait for the bot notification
   with Done / Snooze (1d/3d/1w) / Open card buttons.
3. Confirm the reminder appears under Today/Overdue; press Snooze and verify no duplicate
   message arrives at the old time; double-tap a button and confirm no duplicate change.
4. Wait for the snoozed/new reminder notification; press Done; confirm it disappears from
   lists and a repeat press reports already handled.
5. Press Open card on a notification; confirm the Mini App opens on that client's card
   with the reminder visible (for archived clients too).
6. Set a quiet window covering a near-term reminder; confirm no notification during the
   window and delivery shortly after it ends.
7. Send `/today` to the bot; confirm today/overdue reminders are listed (or empty state)
   with the open-CRM button.
8. Repeat reminder creation/viewing from a second Telegram account; confirm the first
   account's reminders are invisible and actions on its ids fail without revealing data.
9. Delete a client that has reminders (with confirmation); confirm its reminders vanish
   and none are delivered.
