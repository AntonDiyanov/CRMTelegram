# Delivery Pipeline Contract (Phase 1)

**Feature**: `specs/002-call-reminders` | **Date**: 2026-12-14

Implements the roadmap pipeline `schedules.sweepReminders → tasks/sendReminder → bot
notification` using tgcloud tasks and a UTC cron schedule. No timers are used.

## Schedule configuration (`tgcloud.jsonc`)

Add the full `schedules` block (the block is the complete set; full `push` deploys it):

```jsonc
{
  "schedules": {
    "sweep-reminders": {
      "task": "sweepReminders",
      "cron": "* * * * *"
    }
  }
}
```

- Cron runs every minute, UTC only (platform minimum granularity is one minute).
- The previous commented example (`daily-digest`) is replaced by this block; no other
  schedules exist in Phase 1.
- Deployment requires a full `npx tgcloud push` (or `npm run deploy`), not a file-only
  push.

## Task: `tgcloud/tasks/sweepReminders.js`

Triggered by the schedule with `input = {}` and `ctx.task.schedule`. It also works when
invoked manually with `npx tgcloud run tasks/sweepReminders '{}'`.

**Algorithm**:

1. `now = new Date()`.
2. Select candidate reminders with `status IN ('pending','snoozed')` and
   `notified_at IS NULL` and `due_at <= now` (overdue catch-up), ordered by `due_at`
   ascending, bounded (for example limit 50) to keep the run short.
3. Load `settings` rows for the unique candidate `owner_tg_id`s (defaults for missing
   rows: timezone `UTC`, quiet enabled, 23:00–07:00).
4. For each candidate compute `effectiveDeliveryAt(dueAt, settings)` using
   `lib/time.js` (Decision 4 in `research.md`): `dueAt` normally, or the next local quiet
   window end when `dueAt` falls inside an enabled quiet window.
5. For candidates with `effectiveDeliveryAt <= now`, enqueue `sendReminder`
   (`tasks.enqueue('sendReminder', { reminderId })`) up to **10 enqueues per run**
   (platform limit). Remaining eligible reminders are picked up by the next one-minute
   tick.
6. Do not mark anything in the database here; marking/claiming is `sendReminder`'s job.
   Duplicate enqueues due to overlapping ticks are harmless because the claim is atomic.
7. Log counts (candidates, enqueued, skipped) with `console.info`; do not log client PII
   beyond ids.

**Failure behavior**: A failed sweep does not lose reminders — the next tick re-selects
by `due_at <= now`. `TaskError` from enqueue (e.g., `LIMIT_EXCEEDED`) is caught/logged and
the remainder waits for the next tick.

## Task: `tgcloud/tasks/sendReminder.js`

Input: `{ "reminderId": "uuid" }` (JSON object). Runs in the background without user
context.

**Algorithm**:

1. Validate `reminderId` shape; load the reminder by id. If missing → return.
2. Exit silently if status is not `pending`/`snoozed` or `notified_at IS NOT NULL`
   (already delivered, done, cancelled, or deleted).
3. Load owner settings; compute `effectiveDeliveryAt(dueAt, settings)`. If
   `effectiveDeliveryAt > now` (early run, quiet hours active again, or due changed) →
   return; the sweep will enqueue later when eligible.
4. **Atomic claim** (single DB statement with `RETURNING`):
   `UPDATE reminders SET status='notified', notified_at=now, updated_at=now WHERE id=? AND status IN ('pending','snoozed') AND notified_at IS NULL RETURNING id`.
   If no row returned → another task claimed it (or state changed); return without
   sending.
5. Load the owning client (must be owned by the reminder's `owner_tg_id`; if missing,
   revert the claim and return — deletion cascade should already have removed the
   reminder), settings language, and build the localized notification text and inline
   keyboard from `lib/botMessages.js` using `occurrence = floor(due_at unix)`.
6. Send via `api.sendMessage({ chat_id: ownerTgId, text, reply_markup })`.
7. **On success**: done (claim already marked `notified`).
8. **On Bot API failure** (`BotApiError`):
   - Revert the claim: `UPDATE reminders SET status='pending', notified_at=NULL, updated_at=now WHERE id=? AND status='notified' AND notified_at=<claimedAt>` (guarded so a concurrent new state is not clobbered). The reminder becomes eligible for the next sweep.
   - If `err.parameters.retry_after` is present (429) or the error is otherwise temporary
     (network/5xx), enqueue `sendReminder` again with `delay: retry_after ?? 60` (seconds,
     capped below 24 h) best-effort; log the failure.
   - If the corrected claim revert affects 0 rows, do not re-enqueue (state moved on).
9. **On unexpected error**: attempt the same guarded revert, log the error, and return
   (no automatic retry exists; the next sweep will pick the pending reminder up).

**At-most-once tradeoff**: Claiming before the external call guarantees concurrent or
duplicate tasks cannot send twice (SC-003). If the task is killed after the claim and
before `sendMessage`, that push is skipped, but the reminder remains visible as Overdue
in the Mini App until the owner handles it. This is the intended bias of the platform's
at-most-once model.

**Quiet-hours re-check**: Step 3 recomputes the effective time at task run, so a settings
change between enqueue and execution is respected.

## Guarantees and requirement mapping

| Guarantee                                                         | Mechanism                                                  | Requirements |
| ----------------------------------------------------------------- | ---------------------------------------------------------- | ------------ |
| Delivery near due time                                            | 1-minute sweep + immediate enqueue                         | FR-007, SC-002 |
| No duplicate notification per due occurrence                      | Conditional claim `RETURNING` + occurrence tokens          | FR-008, FR-012, SC-003, SC-007 |
| Prompt catch-up after downtime/quiet hours                        | Sweep selects `due_at <= now` + effective-time check       | FR-021, FR-022, SC-005 |
| Temporary failure/rate-limit retry                                | Revert claim + re-enqueue with `retry_after`/backoff       | FR-023 |
| At most 10 enqueues per run, sweep stays short                    | Bounded candidate selection + enqueue cap                  | Principle III |
| No timers/processes                                               | Cron schedule + tasks only                                 | Principle III |
| No foreign keys, explicit migration                               | `reminders` table + `settings.quiet_enabled` via `migrate`  | Principle IV |
| No secrets in code/frontend                                       | Not needed; messages use public config only                | Principle V |

## Testing commands

```bash
# Directly exercise delivery for a reminder created via saveReminder (local code, real API):
npx tgcloud run tasks/sendReminder '{ "reminderId": "<uuid>" }'

# Exercise the sweep (selects due reminders and enqueues sendReminder):
npx tgcloud run tasks/sweepReminders '{}'

# Inspect schedule and queue after deploy:
npx tgcloud tasks
```

Note: `npx tgcloud run tasks/sweepReminders` executes local sweep code and enqueues real
tasks that run the **deployed** `sendReminder` module — push tasks first or test
`sendReminder` directly before deploying the schedule. See `quickstart.md`.
