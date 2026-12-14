# Phase 1 Research: Call Reminders ("Call back in N days")

**Feature**: `specs/002-call-reminders` | **Date**: 2026-12-14

All technical unknowns from the Technical Context are resolved below. There are no
remaining `NEEDS CLARIFICATION` items.

## Decision 1: Reminder lifecycle and occurrence tokens

**Decision**: A reminder has status `pending`, `snoozed`, `notified`, `done`, or `cancelled`.
Creating a reminder inserts `pending`; snoozing sets `snoozed` with a new `due_at` and
clears `notified_at`/`done_at`; delivery sets `notified` and `notified_at`; completing sets
`done` and `done_at`. `pending` and `snoozed` are the active deliverable states. Every
notification button carries an occurrence token equal to the reminder's `due_at` unix
seconds at delivery time. Button actions from the bot (`complete`/`snooze`) verify that the
current reminder is still `notified` with the same due occurrence; a mismatch returns the
unchanged record with `applied: false`. Mini App actions omit the token and act on the
current active record.

**Rationale**: Satisfies FR-006, FR-010, FR-011, FR-012 and SC-007. The due occurrence
token makes double taps and old messages idempotent without storing separate
notification-version columns: any snooze, reschedule, completion, or deletion changes the
token or terminal state. `cancelled` is a terminal state recognized by all queries and
delivery; Phase 1 removal is a hard delete, keeping it reserved for future cancellation
flows and ensuring it can never be delivered.

**Alternatives considered**:

- Separate `delivery_attempt`/`version` columns (rejected: redundant with `due_at`).
- Relying only on `notified_at` (rejected: old Done and Snooze messages would both match
  the same delivered occurrence; the due token plus status is sufficient).

## Decision 2: At-most-once delivery claim

**Decision**: `sendReminder` claims a reminder before calling Bot API using a single
conditional update that returns the affected row:
`UPDATE reminders SET status='notified', notified_at=now, updated_at=now WHERE id=? AND status IN ('pending','snoozed') AND notified_at IS NULL RETURNING id`.
If no row is returned, the task exits silently (already claimed, done, or rescheduled). On
successful claim, it loads the client/settings, sends the Telegram message, and finishes.
If Bot API throws, it reverts the claim (`status='pending'`, `notified_at=null`) and, for
rate limits or temporary failures, re-enqueues itself with a delay (`retry_after` from the
error parameters, otherwise a short backoff capped below 24 h); repeated failure is also
caught by the next sweep. Crash between claim and send loses that push but the reminder
remains visible as Overdue in the Mini App until handled, never duplicated.

**Rationale**: The platform has no transactions with external Bot API calls, and SC-003
requires 0% duplicate notifications. Claiming first biases toward at-most-once delivery and
lets the app provide the recovery surface. Reverting on ordinary errors preserves FR-022
and FR-023 without duplicating messages.

**Alternatives considered**:

- Send then mark (rejected: concurrent/duplicate tasks could double-send; crash after send
  before mark could duplicate).
- KV lease/lock (rejected: adds a store and TTL edge cases; SQLite claim is simpler and
  authoritative).
- Direct send from the sweep task (rejected: slow/rate-limited sweep blocks other
  schedules and mixes responsibilities; roadmap requires `sweepReminders → sendReminder`).

## Decision 3: Schedule frequency and backlog

**Decision**: Declare one schedule in `tgcloud.jsonc` (full set block):
`"sweep-reminders": { "task": "sweepReminders", "cron": "* * * * *" }` (every minute,
UTC). `sweepReminders` loads candidate active reminders (`pending`/`snoozed`,
`notified_at IS NULL`) whose `due_at` is at or before now (plus a small look-ahead), loads
owners' settings once per unique owner, computes each reminder's effective delivery time
(Decision 4), and enqueues up to 10 `sendReminder` tasks for reminders whose effective
delivery time has passed. Remaining eligible reminders drain on subsequent ticks. Overdue
reminders whose sweep tick was missed (deploy, failure, downtime) are still eligible
because the sweep selects by `due_at <= now` rather than by tick time.

**Rationale**: A one-minute cron plus immediate enqueue keeps delivery within the 5-minute
SC-002 target, catches overdue reminders after downtime (FR-022), and respects the
platform limit of 10 enqueues per run (FR-023/SC-002). Because `sendReminder` claim is
idempotent, an occasional duplicate enqueue is harmless.

**Alternatives considered**:

- Every-5-minute cron (rejected: delivery could exceed the 5-minute target).
- Enqueue tasks up to 24 h ahead (rejected: at most 10 enqueues/run and at-most-once make
  a single long-delayed task fragile; settings/quiet-hours could change).
- Sending directly in the sweep (rejected per Decision 2).

## Decision 4: Quiet hours and effective delivery time

**Decision**: `settings.quiet_enabled` is a boolean defaulting to `true`; `quiet_start`
and `quiet_end` are local minutes after midnight (defaults 1380 = 23:00 and 420 = 07:00).
Existing Phase 0 rows with `null` start/end or a missing flag are read through defaults
(23:00–07:00, enabled). A quiet window may cross midnight (`start > end`). For a reminder
with `due_at`, the effective delivery moment is:
- `due_at` if quiet hours are disabled or `due_at`'s local minute is outside the window;
- otherwise the next local `quiet_end` time strictly after `due_at`, converted to UTC
  (window ends the same local day if `due_at` is before `end` in a wrapped window, otherwise
  the next day).

The sweep and `sendReminder` both recompute the effective time from current settings at
their run; no separate "delayed" state is stored. `due_at` never changes for quiet-hours
holding. The reminder remains Overdue once `due_at < now`, and is delivered as soon as the
quiet window ends.

**Rationale**: Satisfies FR-019, FR-021, FR-022 and SC-004/SC-005. Recomputing from
settings means changing time zone or quiet hours takes effect on the next tick without
migrating reminder rows. Storing no extra delay state keeps the schema faithful to the
roadmap.

**Alternatives considered**:

- Rewriting `due_at` to window end on save (rejected: loses original due moment and breaks
  display/overdue semantics if settings change).
- Dropping quiet-hour reminders (rejected: spec requires holding and delivering after).

## Decision 5: Time-zone and DST math using built-in `Intl`

**Decision**: Implement `tgcloud/lib/time.js` with pure functions using the isolate's
`Intl.DateTimeFormat` (already proven in Phase 0 for time-zone validation):
- `zonedParts(date, timeZone)` → year/month/day/hour/minute/second via `formatToParts`
  (`hourCycle: 'h23'`).
- `localDayBounds(date, timeZone)` → UTC start/end of the owner's local calendar day
  ("Today" filter).
- `localTimeToUtc(year, month, day, hour, minute, timeZone)` → UTC `Date` by iterative
  offset resolution: compute a UTC guess from the wall time, measure the zone offset at
  that guess via `zonedParts`, adjust, and repeat once. For a nonexistent DST local time
  (spring-forward gap) the resolved instant is the post-jump instant; for an ambiguous
  fall-back time the earlier instant is chosen. Tests cover both transitions.
- `inQuietWindow(date, timeZone, startMinutes, endMinutes)` and
  `effectiveDeliveryAt(dueAt, settings)` built on the above.

Invalid IANA names are already rejected on settings save; defaults fall back to `UTC`.

**Rationale**: `Intl` is available in the V8 isolate (used in Phase 0), requires no new
dependency, and handles IANA rules/DST correctly. Keeping the math in `lib/time.js` makes
it testable through endpoints/tasks with `npx tgcloud run` and reusable by Phase 2
meetings.

**Alternatives considered**:

- Fixed UTC offsets (rejected: breaks DST and half-hour zones).
- Storing local times (rejected: breaks cross-device ordering and absolute due semantics).
- Third-party time-zone library (unavailable in the isolate).

## Decision 6: Settings schema extension and migration

**Decision**: Add `quietEnabled: boolean('quiet_enabled').notNull().default(true)` to
`settings`. Keep the existing nullable integer `quiet_start`/`quiet_end` columns declared in
`schema.js`; `ensureOwner` writes explicit defaults (1380, 420, enabled) for new owners, and
`lib/owners.js` maps `null` to the defaults when reading old rows. `getSettings` returns
`quietEnabled`, `quietStart: "HH:MM"`, `quietEnd: "HH:MM"`; `saveSettings` accepts any
subset of `language`, `timezone`, `quietEnabled`, `quietStart`, `quietEnd` and stores
minutes. `quietStart` must not equal `quietEnd` (would be an empty or 24-hour window).
Schema change is applied by a separate `npx tgcloud migrate` (no foreign keys, no type
changes; existing columns untouched).

**Rationale**: FR-019/FR-020 and the clarification (quiet hours enabled by default
23:00–07:00). Reusing reserved columns avoids unnecessary type changes; code-level
fallbacks keep existing Phase 0 owners consistent immediately after deploy even before any
data backfill.

**Alternatives considered**:

- Encoding disabled as `quiet_start = quiet_end = null` (rejected: ambiguous with "not
  configured", requires sentinel values).
- Storing `quiet_enabled` in KV (rejected: settings are authoritative SQLite data and
  already loaded per owner).

## Decision 7: Endpoint surface

**Decision**: Implement the roadmap endpoints plus minimal edit/delete endpoints required
by the spec:
- `saveReminder` (idempotent create, client-generated UUID)
- `updateReminder` (edit title/kind/dueAt)
- `deleteReminder` (hard delete)
- `completeReminder` (done; optional `occurrence`)
- `snoozeReminder` (preset `1d`/`3d`/`1w`, optional `occurrence`)
- `listReminders` (owner-scoped active reminders, optional `clientId`)
- `getToday` (Today + Overdue lists, counts)
- Extend `getClient` result with the client's active reminders; extend `getWorkspace`
  dashboard with `todayAvailable: true`, `todayCount`, `overdueCount`; extend
  `getSettings`/`saveSettings` with quiet hours; update `deleteClient` cascade.

All endpoints are thin wrappers over `tgcloud/lib/reminders.js` and `tgcloud/lib/time.js`
and follow Phase 0 conventions (owner from `ctx.initData.user.id`, `EndpointError` codes,
ISO 8601 UTC timestamps, `NOT_FOUND` for missing/not-owned).

**Rationale**: Preserves roadmap names where specified while satisfying FR-005, FR-015,
FR-016 cleanly. Separate update/delete avoids overloading `saveReminder` with conflicting
create-idempotency semantics.

**Alternatives considered**:

- Single upsert `saveReminder` for create and update (rejected: delayed create retries
  could overwrite later edits; unclear idempotency contract).
- `cancelReminder` status endpoint (rejected: hard delete matches Phase 0 delete semantics
  and keeps the card list clean).

## Decision 8: Create idempotency and default title

**Decision**: `saveReminder` requires a client-generated UUID v4 `id`; if an owned reminder
with that id exists it returns it unchanged (idempotent); an id owned by another account
returns `CONFLICT`. An empty/omitted title is defaulted server-side in the owner's language
using the client's name and kind (ru: `Позвонить: <name>`, `Написать: <name>`,
`Встреча: <name>`, `Напоминание: <name>`; en: `Call: <name>`, `Message: <name>`,
`Meeting: <name>`, `Reminder: <name>`). Title max 200 chars after trim; kind defaults to
`call`; custom `dueAt` must be in the future; `recurrence` is not accepted in Phase 1 and
is stored `null`.

**Rationale**: Matches Phase 0 duplicate-create protection (FR-025), localization (FR-019),
and validation rules (FR-001–FR-004, FR-028).

**Alternatives considered**:

- Server-generated ids (rejected: no idempotent retry).
- Storing an empty title and rendering a default on the fly (rejected: notification text
  and client card would need repeated fallback logic; spec says a default title is saved).

## Decision 9: Bot notification and callback format

**Decision**: Proactive notification goes to `chat_id = owner_tg_id` (private chat) as a
localized message containing client name, reminder kind/title and due time, with an inline
keyboard:
- row 1: `Done` → callback data `r:d:<reminderId>:<occurrence>`
- row 2: `Snooze 1 day` / `Snooze 3 days` / `Snooze 1 week` → `r:s:1|3|7:<reminderId>:<occurrence>`
- row 3: `Open card` → `web_app` button with `${APP_URL}clients/<clientId>`
Callback data is compact (≤ 60 bytes, within Telegram's 64-byte limit). `handlers/callback_query.js`
validates the prefix/shape, takes identity from `callback_query.from.id`, calls the same
library functions as the endpoints with the occurrence token, always answers the callback
(with localized result, e.g. "Done" / "Snoozed" / "Already handled"), and best-effort
clears the message's inline keyboard after a successful action. Unknown or malformed
callbacks are answered without touching data. `/today` in `handlers/message.js` uses the
same formatting helpers to list today and overdue reminders (or a localized empty state),
with the existing `web_app` button to `APP_URL`.

**Rationale**: Satisfies FR-007–FR-013, FR-018, FR-024 and SC-007/SC-012. Using `web_app`
for "Open card" avoids callback URL limitations and opens the client route directly in
the Mini App. Compact callback data stays safely within Telegram's limit even with UUIDs.

**Alternatives considered**:

- Callback `answerCallbackQuery({ url })` for Open card (rejected: less reliable across
  clients than an inline `web_app` button).
- Long JSON callback payloads (rejected: exceed Telegram's 64-byte callback data limit).
- Sending notifications for snoozed reminders repeatedly without occurrence tokens
  (rejected: stale buttons could change newer state).

## Decision 10: Cascade, archive behavior, and client card integration

**Decision**: `deleteClient` deletes the owner's reminders for that client before deleting
the client (along with interactions, per Phase 0). Archiving a client does not touch,
hide, or cancel its reminders (clarification answer B); reminders for archived clients
remain listed and deliverable, and reminder payloads include `clientName` and
`clientArchived` so the UI can show an archived badge. `getClient` returns the client's
active reminders alongside `client` and `interactions`.

**Rationale**: Satisfies FR-016, FR-024, FR-027 and SC-011; preserves the clarified UX
decision and the no-orphans rule.

**Alternatives considered**:

- Cancelling reminders on archive (rejected by clarification).
- Filtering archived clients' reminders out of lists (rejected: reminders must remain
  deliverable and visible).

## Decision 11: Frontend structure and design alignment

**Decision**: Rewrite `app/pages/today.vue` into the "Today" screen with `Overdue` and
`Today` sections, overdue count/badge, empty states, and row actions (complete, snooze,
edit, delete) using the existing design tokens and component patterns. Add a reminder
section and "Reminder" action to `app/pages/clients/[id].vue` with a bottom-sheet
`ReminderForm.vue` (preset chips 1/3/7/14/30 days, custom datetime input, kind chips,
optional title). Extend `SettingsForm.vue` with quiet-hours toggle and time inputs.
Format all reminder times in the owner's saved IANA time zone; compute presets in absolute
time (now + N days) in the browser and send ISO UTC to the endpoint. No optimistic
mutations; refresh affected data after actions; loading/empty/error states are explicit.
Update `docs/design-preview.html` and `docs/design-notes-interaction.md` to replace the
"Напоминание относится к Phase 1" placeholder with the reminder composer/action
prototype and interaction notes before/alongside implementation (Principle VIII).

**Rationale**: Matches existing Nuxt/UI patterns, `MASTER.md` tokens, native buttons and
the existing `Сегодня` design, satisfying FR-001, FR-002, FR-014–FR-017, SC-001/SC-006.

**Alternatives considered**:

- New state library or separate reminder store (rejected: existing composable/`call`
  pattern suffices).
- Client-side polling for live updates (rejected: not required; refresh on open/action;
  messages come from the bot).
- New visual style (rejected: Principle VIII requires the approved design system).

## Decision 12: Validation and isolation rules

**Decision**: New validation helpers in `lib/validation.js` cover: reminder id UUID;
`clientId` UUID and owned-client check; `kind` in `call|message|meeting|other`; `title`
trim 1–200 (default when empty, reject oversized, never truncate); `dueAt` valid ISO date
strictly in the future on create/update; `preset` in `1d|3d|1w`; `occurrence` optional
non-negative integer; quiet hours `HH:MM` (00:00–23:59) with `start !== end`;
`quietEnabled` boolean. Every reminder query includes `owner_tg_id`; a reminder owned by
another account is `NOT_FOUND` (no existence leak). Delete endpoints require no `confirm`
flag (single reminder, non-destructive to client history) but the UI confirms deletion.

**Rationale**: Satisfies FR-003, FR-004, FR-019, FR-020, FR-024, FR-025 and Principle V.
Matching Phase 0's owner scoping keeps isolation behavior uniform.

**Alternatives considered**:

- Reusing the client `confirm: true` requirement for reminder deletion (rejected:
  inconsistent with `deleteInteraction`, which deletes one record without a server
  confirm flag; the UI still confirms).
- Accepting `dueAt` in the past (rejected by FR-003/FR-005; snooze provides the past-to-now
  reschedule path).

## Decision 13: Error codes and frontend error mapping

**Decision**: Reuse Phase 0 codes: `VALIDATION_ERROR` (with `field`), `NOT_FOUND`,
`CONFLICT` (e.g., updating a done/cancelled reminder, id owned by another account),
`CONFIRM_REQUIRED` (unchanged deleteClient). Add no new error codes; add localized
messages/keys for reminder validation fields and stale action feedback. Bot callback
handler catches expected errors and answers with a localized message without exposing
details.

**Rationale**: Keeps frontend error mapping compatible with `errorText(code)` and
Principle V's machine-readable refusal contract.

**Alternatives considered**:

- New codes (`STALE_REMINDER`, `REMINDER_NOT_FOUND`) (rejected: `applied: false` result
  handles stale actions; `NOT_FOUND` suffices for missing records).

## Decision 14: Verification without a test framework

**Decision**: Verify backend changes with `npx tgcloud run` scenarios in `quickstart.md`
covering creation, validation, Today/Overdue, complete/snooze idempotency, quiet hours,
timezone boundaries, cascade deletion, archive behavior, isolation, and tasks; verify
frontend with typecheck/lint/generate and manual Telegram checks after deploy. Time-zone
and quiet-hours logic is exercised through `getToday`/`sweepReminders`/`sendReminder` runs
with explicit settings and reminder fixtures created via endpoints. Temporary test rows
are removed after checks; no temporary modules are committed.

**Rationale**: Consistent with Phase 0 and Principle VII; no new test dependency needed
for the feature's scope.

**Alternatives considered**:

- Adding Vitest/Node tests for `lib/time.js` (rejected for now: the isolate uses `sdk`
  imports and no test framework exists in the project; behavior is covered through
  platform runs).

## Resolved unknowns

| Item                     | Resolution                                                                          |
| ------------------------ | ----------------------------------------------------------------------------------- |
| Reminder states/buttons  | Status enum + due occurrence token; stale/double actions are no-ops (Decision 1)     |
| At-most-once delivery    | Conditional DB claim before send, rollback + retry on failure (Decision 2)          |
| Schedule and catch-up    | One-minute UTC `sweep-reminders`, 10 enqueues/run, `due_at <= now` catch-up (Decision 3) |
| Quiet hours behavior     | Hold until local window end; recomputed from settings each run (Decision 4)         |
| Time zone/DST math       | Pure `lib/time.js` with `Intl.DateTimeFormat` + documented DST rules (Decision 5)   |
| Settings migration       | New `quiet_enabled` column; reserved minute columns reused with code defaults (Decision 6) |
| Endpoint surface         | Roadmap endpoints + `updateReminder`/`deleteReminder`; extended client/settings (Decision 7) |
| Create idempotency/title | Client-generated UUID; localized default title; validation rules (Decision 8)       |
| Notification/callbacks   | Compact callback data, `web_app` Open card, occurrence-checked actions (Decision 9) |
| Cascade/archive          | Delete cascades reminders; archive leaves reminders active (Decision 10)            |
| Frontend/design          | Today + client card components following approved design, update preview (Decision 11) |
| Validation/isolation     | Owner-scoped queries, strict inputs, no new error codes (Decisions 12–13)           |
| Verification             | `tgcloud run` scenarios + frontend checks + manual Telegram; no test framework (Decision 14) |
