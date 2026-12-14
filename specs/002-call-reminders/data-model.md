# Data Model: Call Reminders ("Call back in N days") — Phase 1

**Feature**: `specs/002-call-reminders` | **Date**: 2026-12-14

All tables live in `smarCards_bot/tgcloud/schema.js`. Per-bot SQLite via `sdk/db`.
**No foreign keys** are declared; referential integrity is enforced in `tgcloud/lib/`.
Timestamps are stored as unix seconds (`integer(..., { mode: 'timestamp' })`, returned as
`Date` by the SDK) and exposed by endpoint contracts as ISO 8601 UTC strings. Reminder
identifiers are client-generated UUID v4 strings. Every query/mutation is scoped by
`owner_tg_id` taken from verified identity.

## Entities

### Reminder — table `reminders` (new)

A scheduled follow-up for one of the owner's clients.

| Field                        | Type      | Constraints / rules                                                                                  |
| ---------------------------- | --------- | ---------------------------------------------------------------------------------------------------- |
| `id` (`id`)                  | text      | Primary key; client-generated UUID v4; immutable                                                     |
| `ownerTgId` (`owner_tg_id`)  | integer   | Not null; owning account; set from verified identity                                                 |
| `clientId` (`client_id`)     | text      | Not null; logical link to `clients.id`; must belong to the same owner (no FK)                        |
| `kind` (`kind`)              | text      | Not null; default `'call'`; enum: `call`, `message`, `meeting`, `other`                              |
| `title` (`title`)            | text      | Not null; trimmed length 1–200; defaulted server-side when empty; never truncated                    |
| `dueAt` (`due_at`)           | timestamp | Not null; absolute UTC due moment; strictly in the future on create/update; unchanged by quiet hours |
| `status` (`status`)          | text      | Not null; default `'pending'`; enum: `pending`, `snoozed`, `notified`, `done`, `cancelled`           |
| `recurrence` (`recurrence`)  | text      | Nullable; reserved for Phase 4; always `null` in Phase 1; not accepted from input                    |
| `notifiedAt` (`notified_at`) | timestamp | Nullable; set atomically when delivery is claimed; cleared on snooze/reschedule                      |
| `doneAt` (`done_at`)         | timestamp | Nullable; set when status becomes `done`; cleared on snooze/reschedule                               |
| `createdAt` (`created_at`)   | timestamp | Not null; default `(unixepoch())`                                                                    |
| `updatedAt` (`updated_at`)   | timestamp | Not null; refreshed on every change                                                                  |

**Indexes**:

- `idx_reminders_owner_status_due` on `(owner_tg_id, status, due_at)` — owner lists
  (Today/Overdue, active reminders) and delivery queries.
- `idx_reminders_status_due` on `(status, due_at)` — sweep across owners, bounded batch.
- `idx_reminders_owner_client` on `(owner_tg_id, client_id)` — client card active reminders
  and cascade deletion.

**Status roles**:

- `pending` — created reminder waiting for delivery.
- `snoozed` — rescheduled reminder waiting for its new due time (deliverable like pending).
- `notified` — delivery claimed and message sent; remains visible in Today/Overdue until
  the owner handles it.
- `done` — completed by the owner; terminal, hidden from active lists, never delivered.
- `cancelled` — terminal non-deliverable state recognized by all queries; Phase 1 removal
  is a hard delete, so the value is reserved for future flows.

**Default title** (stored at creation when `title` is empty/omitted), using the owner's
language and the client's name:

| Kind      | Russian default             | English default          |
| --------- | --------------------------- | ------------------------ |
| `call`    | `Позвонить: {clientName}`   | `Call: {clientName}`     |
| `message` | `Написать: {clientName}`    | `Message: {clientName}`  |
| `meeting` | `Встреча: {clientName}`     | `Meeting: {clientName}`  |
| `other`   | `Напоминание: {clientName}` | `Reminder: {clientName}` |

### Settings — table `settings` (extended)

Per-owner preferences; one row per owner. Phase 0 already declared `quietStart`/`quietEnd`
as reserved nullable integers; Phase 1 exposes them and adds one column.

| Field                              | Type      | Constraints / rules                                                                                     |
| ---------------------------------- | --------- | ------------------------------------------------------------------------------------------------------- |
| `ownerTgId` (`owner_tg_id`)        | integer   | Primary key; owner Telegram id                                                                          |
| `language` (`language`)            | text      | Not null; default `'ru'`; one of `ru`, `en`                                                             |
| `timezone` (`timezone`)            | text      | Not null; default `'UTC'`; valid IANA time zone name; used for all reminder display/day/quiet-hour math |
| `quietEnabled` (`quiet_enabled`)   | boolean   | Not null; default `true` (new column)                                                                   |
| `quietStart` (`quiet_start`)       | integer   | Nullable in storage; local minutes after midnight 0–1439; default/fallback `1380` (23:00)               |
| `quietEnd` (`quiet_end`)           | integer   | Nullable in storage; local minutes after midnight 0–1439; default/fallback `420` (07:00)                |
| `digestEnabled` (`digest_enabled`) | boolean   | Not null; default `false`; still reserved for Phase 4                                                   |
| `updatedAt` (`updated_at`)         | timestamp | Not null; updated on every change                                                                       |

**Defaults and legacy rows**: `ensureOwner` inserts `quietEnabled: true`,
`quietStart: 1380`, `quietEnd: 420` for newly created settings rows. Rows created in
Phase 0 may have `quiet_start`/`quiet_end = null`; `lib/owners.js` maps `null` to the
defaults when reading, and the new `quiet_enabled` column defaults to `true` on migration.
No data backfill is required. `getSettings` exposes `quietStart`/`quietEnd` as `"HH:MM"`
strings; `saveSettings` converts them to minutes. `quietStart` must not equal `quietEnd`.

### Client — table `clients` (existing, behavior extended)

No schema change. Reminders reference `clients.id` logically with the same `owner_tg_id`.

- Deleting a client deletes all its reminders first (then interactions, then the client).
- Archiving a client does **not** affect its reminders: they remain active, listed, and
  deliverable (clarification B).
- `clients.next_action_at` remains reserved/unused in Phase 1 (reminders live in their own
  table; Phase 3 may derive it).

## Relationships (logical, enforced in code)

- `owners` 1—* `reminders` via `owner_tg_id`.
- `clients` 1—* `reminders` via `client_id` **and** the same `owner_tg_id`.
- `owners` 1—1 `settings` via `owner_tg_id` (quiet hours and time zone drive reminder
  evaluation).

Every reminder query includes the `owner_tg_id` predicate. A reminder owned by another
Telegram account is treated exactly like a missing record (`NOT_FOUND`), never revealing
existence.

## Reminder output shape (contract convenience)

Reminder payloads include client context without extra calls:

- `id`, `clientId`, `clientName`, `clientArchived`, `kind`, `title`, `dueAt`, `status`,
  `recurrence` (always `null`), `notifiedAt`, `doneAt`, `createdAt`, `updatedAt`.
- `clientName` and `clientArchived` are resolved from the owned client row at read time.

## Validation rules (summary)

| Rule                                                  | Behavior                                                                                                                                                    |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reminder `id`, `clientId`                             | Must be UUID strings; invalid → `VALIDATION_ERROR` with `field`                                                                                             |
| Client ownership                                      | `clientId` must exist and belong to the owner; otherwise `NOT_FOUND`                                                                                        |
| `kind`                                                | One of `call`, `message`, `meeting`, `other`; omitted on create → `call`                                                                                    |
| `title`                                               | Trim; empty/omitted on create → localized default title; empty/whitespace on update → `VALIDATION_ERROR`; > 200 chars → `VALIDATION_ERROR`, never truncated |
| `dueAt`                                               | Valid ISO date; omitted on create → `VALIDATION_ERROR`; must be strictly in the future on create/update                                                     |
| `recurrence`                                          | Not accepted in Phase 1 input (ignored/rejected as unknown); always stored `null`                                                                           |
| `status` (input)                                      | Never accepted from clients; only changed by dedicated actions                                                                                              |
| `snoozeReminder.preset`                               | One of `1d`, `3d`, `1w` → +1/+3/+7 days from the action moment                                                                                              |
| `occurrence` (optional)                               | Non-negative integer unix seconds; when present, action applies only if current status/due matches                                                          |
| `quietEnabled`                                        | Boolean; non-boolean → `VALIDATION_ERROR`                                                                                                                   |
| `quietStart` / `quietEnd`                             | `"HH:MM"` 24-hour format, 00:00–23:59; must differ from each other                                                                                          |
| `settings` patch                                      | `saveSettings` requires at least one of `language`, `timezone`, `quietEnabled`, `quietStart`, `quietEnd`                                                    |
| Other-owner record                                    | `NOT_FOUND` (same as missing)                                                                                                                               |
| Duplicate create (same owned id)                      | Returns existing reminder unchanged (idempotent); id owned by another account → `CONFLICT`                                                                  |
| Update/complete/snooze done/cancelled (no occurrence) | `CONFLICT` (stale bot occurrence returns `applied: false` unchanged)                                                                                        |

## State transitions

```text
                 create (idempotent by id)
                          │
                          ▼
                     pending ◀──────── snooze / reschedule (due_at future)
                     │     │                    ▲
         sweep+task  │     │ complete            │
        claim+send   │     └───────────────────┐│
                     ▼                         ││
                  notified ──complete──▶ done  ││
                     │                         ││
                     ├─snooze (new due_at,     ││
                     │  notified_at=null) ─────┘│
                     │                          │
                     └─snooze/update────────────┘
                     │
                     └────────delete──────────▶ (row removed)

  pending / snoozed / notified ──delete──▶ row removed
  done / cancelled ──delete──▶ row removed
```

### Lifecycle rules

- **Create** (`saveReminder`): verifies owned client; validates kind/title/dueAt; if the
  same owned id already exists, returns it unchanged (idempotent); builds default title
  when empty; inserts `status='pending'`, `notified_at=null`, `done_at=null`,
  `recurrence=null`.
- **Update** (`updateReminder`): requires an owned active reminder (`pending`, `snoozed`,
  or `notified`); `clientId` cannot change; omitted fields keep existing values; an explicit
  empty/whitespace `title` → `VALIDATION_ERROR`; a changed future `dueAt` resets
  `status='pending'`, `notifiedAt=null`, `doneAt=null`; changing only title/kind preserves
  status/notifiedAt. Editing done/cancelled → `CONFLICT`.
- **Delete** (`deleteReminder`): hard deletes the owned reminder; missing/not-owned →
  `NOT_FOUND`.
- **Complete** (`completeReminder`): without `occurrence`, requires an owned active
  reminder; sets `status='done'`, `doneAt=now`, `updatedAt=now`; already done returns it
  unchanged (idempotent). With `occurrence`, applies only when the reminder is `notified`
  and its current `due_at` unix seconds equals `occurrence`; otherwise returns
  `{ reminder, applied: false }` with no change (already done/cancelled also returns
  `applied: false` when occurrence is present).
- **Snooze** (`snoozeReminder`): without `occurrence`, requires an owned active reminder;
  with `occurrence`, requires `status='notified'` and matching `due_at` occurrence,
  otherwise returns `{ reminder, applied: false }`. On apply: `dueAt = now + preset`,
  `status='snoozed'`, `notifiedAt=null`, `doneAt=null`, `updatedAt=now`. A double tap or
  second snooze button uses the old occurrence and is a no-op.
- **Delivery claim** (`sendReminder`): conditional update
  `status IN ('pending','snoozed') AND notified_at IS NULL` → `status='notified'`,
  `notified_at=now`; zero rows returned means exit. On Bot API failure the claim is
  reverted to `pending` with `notified_at=null` and retried later.
- **Client delete** (`deleteClient`): deletes reminders for `(owner_tg_id, client_id)`
  first, then interactions, then the client.
- **Client archive** (`setClientArchived`): unchanged; does not modify reminders.

## Time and quiet-hours rules

- All stored moments are UTC; `now` is evaluated server-side in `tgcloud/lib/time.js`.
- **Local day ("Today")**: `now` converted to the owner's `settings.timezone`; Today is
  `due_at` within `[local day start, local day end)` converted back to UTC, with status
  `pending`, `snoozed`, or `notified` (done/cancelled excluded — a reminder completed today
  disappears from Today).
- **Overdue**: status in `pending`, `snoozed`, `notified` and `due_at < now` (in absolute
  time), regardless of owner's time zone; also listed before delivery during quiet-hours
  holding once its original `due_at` has passed.
- **Quiet window membership**: `quietEnabled` true and local minute-of-day `m` satisfies
  `start < end ? start <= m < end : m >= start || m < end`.
- **Effective delivery time**: `dueAt` if not in quiet window; otherwise the next local
  `quietEnd` strictly after `dueAt` converted to UTC. `dueAt` itself is never modified by
  quiet hours. The sweep and `sendReminder` recompute this from current settings on every
  run, so changing time zone/quiet hours applies on the next tick.
- **Timezone/DST**: IANA zone math via `Intl.DateTimeFormat`; DST gaps resolve to the
  post-jump instant, ambiguous fall-back times choose the earlier instant; both transitions
  are exercised in quickstart checks.
