# Implementation Plan: Call Reminders ("Call back in N days") — Phase 1

**Branch**: `002-call-reminders` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-call-reminders/spec.md`

## Summary

Deliver Phase 1 of the `smarCards_bot` CRM: owner reminders to call or follow up with a
client after N days. The Mini App gains reminder creation on the client card (presets
1/3/7/14/30 days plus custom date/time, kind selection, title), a "Today"/"Overdue" screen
with complete/snooze/reschedule/delete actions, and quiet-hours/time-zone settings. The
serverless backend in `smarCards_bot/tgcloud/` gains a `reminders` table, owner-scoped
reminder endpoints, a `callback_query` handler for notification buttons, an updated `/today`
bot command, and a cron-driven delivery pipeline (`sweepReminders` → `sendReminder`) with
atomic delivery claims, quiet-hours holding, overdue catch-up and Bot API retry handling.
All times are stored in UTC, displayed and reasoned about in the owner's IANA time zone,
and quiet hours are enabled by default (23:00–07:00 local).

Technical approach: SQLite (no foreign keys) with owner-scoped queries and code-enforced
cascade; client-generated UUID reminder ids for idempotent creation; a `lib/time.js` module
that uses `Intl.DateTimeFormat` for IANA zone/DST math and quiet-window effective delivery
time; conditional `UPDATE ... RETURNING` claims in `sendReminder` for at-most-once
notifications; a one-minute UTC schedule invoking `sweepReminders`, which enqueues at most
10 `sendReminder` tasks per run; compact callback data carrying the reminder id and due
occurrence token so stale/double-tapped buttons are no-ops.

## Technical Context

**Language/Version**: JavaScript ES modules in the tgcloud V8 isolate; TypeScript 6 + Vue 3,
Nuxt 4.7 for the Mini App; Node.js for local CLI/build; pnpm 12.23.

**Primary Dependencies**: platform SDK `sdk` (`sdk/db`, `sdk/api`, `sdk/tasks`), `@tgcloud/cli`
0.3.0; existing Nuxt 4.7.1, Nuxt UI 4.13.1, Tailwind CSS 4.3.5, `@iconify-json/lucide`,
official `telegram-web-app.js`. No new dependencies. Time-zone math uses the built-in
`Intl.DateTimeFormat` available in the isolate (already used for time-zone validation in
Phase 0).

**Storage**: Per-bot SQLite through `sdk/db` only. New `reminders` table; one new boolean
column `settings.quiet_enabled` (quiet start/end columns already exist as reserved integers
in minutes). No KV and no cache are required: delivery claims and idempotency live in
SQLite.

**Testing**: `npx tgcloud run` for every endpoint, handler, task and schedule behaviour;
frontend `typecheck`, `lint`, and `nuxt generate`; deployment verification through
`npx tgcloud status`, the deployed URL, `npx tgcloud webhook`, and manual Telegram checks.
No unit-test framework is added (consistent with Phase 0).

**Target Platform**: Telegram Serverless (V8 isolate, Bot API, SQLite, background tasks,
UTC cron schedules) plus the static Mini App hosted by tgcloud; Telegram mobile, desktop,
and web clients.

**Project Type**: Web application — static SPA frontend and serverless backend in the
existing `smarCards_bot` project.

**Performance Goals**: 95% of reminders due outside quiet hours delivered within 5 minutes;
Today/Overdue lists render from a single endpoint call; creating/updating a reminder shows
confirmation within 2 seconds on a mobile connection of at least 1 Mbps; sweep stays short
and enqueues at most 10 tasks per run.

**Constraints**: Platform rules from `AGENTS.md` (only `sdk` and project modules in
`tgcloud/`; `.js` relative imports; no npm/filesystem/env/timers; no foreign keys; awaited
DB calls); tasks are at-most-once with no automatic retries, max 24 h ahead and 10 enqueues
per run; cron is UTC-only with at least one-minute granularity; no WebSocket/SSE (Mini App
refreshes on open/actions); static SPA; Russian/English UI; no secrets required; all data
isolated per Telegram account; UI follows `docs/design-preview.html` and
`design-system/smartcards-crm/MASTER.md` (Principle VIII).

**Scale/Scope**: Hundreds of clients per owner and up to low thousands of reminders per
owner; sweep processes bounded batches (10 enqueues per run, backlog drains across ticks);
4 user stories, 29 functional requirements, 12 success criteria.

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

| Principle                                                          | Status | Evidence in this plan                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I. Platform-First (NON-NEGOTIABLE)                                 | PASS   | All backend code stays in `tgcloud/` using only `sdk` and project modules with `.js` imports; no npm/filesystem/env/timers; time math uses `Intl` (already used in Phase 0) and `Date`; delivery uses `tasks.enqueue` and `tgcloud.jsonc` schedules only; no foreign keys.                                                                                                                                                                                                                                                                                      |
| II. Static Client / Serverless Backend Boundary                    | PASS   | Frontend remains a static Nuxt SPA; no DB, Bot API, or secrets in the browser; all reminder reads/writes and bot callbacks live in `tgcloud/endpoints`, `tgcloud/handlers`, and `tgcloud/tasks`; frontend calls endpoints only through `Telegram.WebApp.Serverless.call`.                                                                                                                                                                                                                                                                                       |
| III. Serverless Workflow Model (No Timers, At-Most-Once)           | PASS   | No timers. A one-minute UTC schedule triggers `sweepReminders`, which re-enqueues itself via the schedule and enqueues at most 10 `sendReminder` tasks per run. `sendReminder` uses a conditional DB claim (`status`/`notified_at`) for at-most-once notification, reverts on failure, re-enqueues with `retry_after` on 429, and sweep catches overdue reminders. Button actions are idempotent via occurrence tokens.                                                                                                                                         |
| IV. Explicit Data Integrity (No Foreign Keys, Separate Migrations) | PASS   | No `.references()`/`foreignKey()`; `reminders` carries `owner_tg_id` and `client_id`; all queries scoped by owner; `deleteClient` deletes the client's reminders first; all DB calls awaited; schema changes (`reminders` table + `settings.quiet_enabled`) applied through explicit `npx tgcloud migrate`; storage choice is SQLite for authoritative data.                                                                                                                                                                                                    |
| V. Trust Boundary and Input Validation                             | PASS   | Endpoint identity only from verified `ctx.initData.user.id`; bot identity from `message.from.id`/`callback_query.from.id`; every query scoped by `owner_tg_id`; input validated with `EndpointError` codes; other owners get `NOT_FOUND`; no secrets introduced; callback data validated and occurrence-checked before state changes.                                                                                                                                                                                                                           |
| VI. Build-Before-Deploy and Verified Delivery                      | PASS   | Deployment through root `npm run deploy`; schema changes applied separately with `npx tgcloud migrate --dry-run` then `npx tgcloud migrate`; schedules declared in the reviewed `tgcloud.jsonc` block and deployed by full `push`; verification covers `status`, URL, webhook, `tgcloud tasks`; `.tgcloud/` untouched.                                                                                                                                                                                                                                          |
| VII. Local Verification Before Deploy                              | PASS   | `quickstart.md` documents `npx tgcloud run` checks for every new/changed endpoint, handler, and task, plus frontend typecheck/lint/generate; pure time/quiet-hour logic is isolated in `tgcloud/lib/time.js` so it can be exercised through endpoints/tasks and `tgcloud run`.                                                                                                                                                                                                                                                                                  |
| VIII. Design-Driven Components (NON-NEGOTIABLE)                    | PASS   | UI reuses the approved design system: `design-preview.html` already prototypes the `Сегодня` tab with `Просрочено`/`Сегодня` sections, client rows with due labels, and `Напоминание` action buttons; `design-notes-interaction.md` defines bottom-sheet composer, native MainButton/SecondaryButton/BackButton, ≥44 px targets, Lucide icons. During implementation the reminder composer and action sheet are added to the design preview/notes (placeholder currently says Phase 1), per the principle's "reflect new pattern in design project first" rule. |

**Post-design re-check**: PASS — the Phase 1 design (`research.md`, `data-model.md`,
`contracts/`, `quickstart.md`) introduces no violation or exception. No complexity
tracking entries are required.

## Project Structure

### Documentation (this feature)

```text
specs/002-call-reminders/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
│   ├── endpoints.md     # Mini App endpoint contracts
│   ├── bot.md           # Bot command, notification and callback contracts
│   └── delivery.md      # Schedule/task delivery pipeline contract
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
smarCards_bot/
├── tgcloud/
│   ├── schema.js                    # + reminders table; + settings.quietEnabled
│   ├── lib/
│   │   ├── config.js                # + reminder kinds/statuses/limits/default quiet hours
│   │   ├── validation.js            # + reminder/quiet-hours validation helpers
│   │   ├── time.js                  # NEW: IANA zone parts, local-day bounds, quiet hours, DST
│   │   ├── owners.js                # + quiet-hours defaults/read/write
│   │   ├── clients.js               # deleteClient cascades reminders
│   │   ├── reminders.js             # NEW: owner-scoped CRUD, state transitions, today/overdue, claim
│   │   └── botMessages.js           # + notification, callback answers, /today formatting
│   ├── endpoints/
│   │   ├── saveReminder.js          # NEW: idempotent create
│   │   ├── updateReminder.js        # NEW: edit title/kind/dueAt
│   │   ├── deleteReminder.js        # NEW
│   │   ├── completeReminder.js      # NEW: idempotent done (+ occurrence token)
│   │   ├── snoozeReminder.js        # NEW: snooze preset (+ occurrence token)
│   │   ├── listReminders.js         # NEW: owner-scoped active reminders (optional clientId)
│   │   ├── getToday.js              # NEW: Today + Overdue lists + counts
│   │   ├── getClient.js             # + active reminders in client card result
│   │   ├── getWorkspace.js          # dashboard todayAvailable=true + today/overdue counts
│   │   ├── getSettings.js           # + quiet hours fields
│   │   └── saveSettings.js          # + quietEnabled/quietStart/quietEnd
│   ├── handlers/
│   │   ├── message.js               # /today lists today + overdue; help updated
│   │   └── callback_query.js        # NEW: Done / Snooze notification buttons, idempotent
│   └── tasks/
│       ├── sweepReminders.js        # NEW: cron sweep, quiet-hours-aware, enqueue up to 10
│       └── sendReminder.js          # NEW: atomic claim, Bot API send, retry on 429
├── tgcloud.jsonc                    # + schedules block: sweep-reminders every minute (UTC)
├── vite-project/app/
│   ├── pages/
│   │   ├── today.vue                # Today + Overdue sections, actions, empty states
│   │   └── clients/[id].vue         # active reminders section + create/edit/delete
│   ├── components/
│   │   ├── ReminderForm.vue         # NEW: presets 1/3/7/14/30d + custom date/time, kind, title
│   │   ├── ReminderList.vue         # NEW: Today/Overdue/client reminder rows with actions
│   │   └── SettingsForm.vue         # + quiet hours toggle/start/end
│   ├── composables/                 # existing + optional useReminders.ts
│   ├── types/crm.ts                 # + Reminder, ReminderKind, ReminderStatus, quiet hours
│   ├── utils/reminder.ts            # NEW: presets, timezone formatting, kind labels
│   └── i18n/{ru,en}.ts              # + reminder/quiet-hours/error keys
├── docs/design-preview.html         # update prototype: reminder composer + actions
├── docs/design-notes-interaction.md # update notes for reminder flows
├── docs/tgcloud-sdk.md              # unchanged reference
├── AGENTS.md                        # unchanged reference
└── package.json                     # unchanged build/deploy scripts
```

**Structure Decision**: Implement inside the existing `smarCards_bot` project keeping its
layout: serverless modules in `smarCards_bot/tgcloud/` (`endpoints/`, `handlers/`,
`tasks/`, `lib/`, single `schema.js`) and the Nuxt frontend in `smarCards_bot/vite-project`.
The delivery schedule is added to `tgcloud.jsonc`; static serving configuration stays
unchanged. Feature design artifacts live at
`specs/002-call-reminders/`.

## Complexity Tracking

No constitution violations and no complexity exceptions are required. The design reuses
the existing storage engine, module layout, UI design system, and platform task/schedule
primitives; no new dependencies or extra services are introduced.
