---
description: "Task list for Call Reminders (Phase 1)"
---

# Tasks: Call Reminders ("Call back in N days") — Phase 1

**Input**: Design documents from `/specs/002-call-reminders/`

**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/endpoints.md`, `contracts/bot.md`, `contracts/delivery.md`, `quickstart.md`

**Tests**: No automated test framework is requested by the specification; verification tasks use `npx tgcloud run` scenarios from `quickstart.md`, frontend typecheck/lint/generate, and manual Telegram checks (consistent with Phase 0 and Constitution Principle VII).

**Organization**: Tasks are grouped by user story to enable independent implementation and testing. Field constraints are canonical in `data-model.md`; implementing tasks cite the relevant `Entity.field` entries rather than duplicating constraints.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3, US4)
- Include exact file paths in descriptions

## Path Conventions

All paths are workspace-relative under `smarCards_bot/`:

- Serverless backend: `smarCards_bot/tgcloud/` (`schema.js`, `lib/`, `endpoints/`, `handlers/`, `tasks/`)
- Schedule config: `smarCards_bot/tgcloud.jsonc`
- Static Nuxt Mini App: `smarCards_bot/vite-project/app/`
- Design docs: `smarCards_bot/docs/`
- Feature artifacts: `specs/002-call-reminders/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Align the design project and add shared reminder configuration before foundation work.

- [x] T001 Update `smarCards_bot/docs/design-preview.html` and `smarCards_bot/docs/design-notes-interaction.md` to replace the "Напоминание относится к Phase 1" placeholder with the reminder composer, Today/Overdue row actions, and quiet-hours settings patterns (Constitution Principle VIII); reuse existing bottom-sheet composer, native buttons, ≥44 px targets, Lucide icons, and design tokens from `smarCards_bot/design-system/smartcards-crm/MASTER.md`.
- [x] T002 [P] Extend `smarCards_bot/tgcloud/lib/config.js` with reminder constants and defaults: kinds (`call`, `message`, `meeting`, `other`), statuses (`pending`, `snoozed`, `notified`, `done`, `cancelled`), snooze presets (`1d`, `3d`, `1w`), title max, list limit, sweep batch limit (10 enqueues), and default quiet window (`1380`/`420` minutes, enabled) matching `data-model.md` Reminder.kind, Reminder.status, Reminder.title and Settings.quietEnabled, Settings.quietStart, Settings.quietEnd.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core schema, time/quiet-hours math, validation, owner settings, shared reminder library, bot message helpers, cascade, and frontend shared types/i18n required by all stories.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [x] T003 Extend `smarCards_bot/tgcloud/schema.js`: add the `reminders` table (no foreign keys) with fields/indexes per `data-model.md` Reminder.id, Reminder.ownerTgId, Reminder.clientId, Reminder.kind, Reminder.title, Reminder.dueAt, Reminder.status, Reminder.recurrence, Reminder.notifiedAt, Reminder.doneAt, Reminder.createdAt, Reminder.updatedAt, and add `settings.quietEnabled` per `data-model.md` Settings.quietEnabled (keep existing Settings.quietStart/Settings.quietEnd columns declared; no `.references()`/`foreignKey()`).
- [x] T004 [P] Update `smarCards_bot/tgcloud/lib/owners.js` to persist/return quiet-hours settings using `data-model.md` Settings.ownerTgId, Settings.quietEnabled, Settings.quietStart, Settings.quietEnd, Settings.updatedAt: `ensureOwner` writes defaults for new rows; legacy null minute values fall back to 23:00/07:00 enabled; expose `HH:MM` conversions as needed by endpoints; keep `language`/`timezone` behavior from `data-model.md` Settings.language, Settings.timezone and preserve Settings.digestEnabled unchanged.
- [x] T005 [P] Create `smarCards_bot/tgcloud/lib/time.js` with pure helpers using `Intl.DateTimeFormat`: zoned date parts, `localDayBounds`, `localTimeToUtc` (DST gap resolves post-jump, fold chooses earlier instant), `inQuietWindow`, and `effectiveDeliveryAt` per `data-model.md` Reminder.dueAt and Settings.timezone, Settings.quietEnabled, Settings.quietStart, Settings.quietEnd (Decision 4–5 in `research.md`).
- [x] T006 [P] Extend `smarCards_bot/tgcloud/lib/validation.js` with reminder/quiet-hours normalizers for `data-model.md` Reminder.id, Reminder.clientId, Reminder.kind, Reminder.title, Reminder.dueAt, Reminder.recurrence, reject/ignore any client-supplied `Reminder.status` input per the `data-model.md` validation table, snooze `preset`, optional `occurrence`, and Settings.quietEnabled, Settings.quietStart, Settings.quietEnd (reject past due on create/update, equal quiet start/end, oversized title; never truncate).
- [x] T007 Create `smarCards_bot/tgcloud/lib/reminders.js` core owner-scoped CRUD/read operations: row mapping with `clientName`/`clientArchived`, idempotent create with localized default title, update (active-only, due change resets state), hard delete, active list (optional clientId), Today/Overdue queries with local-day bounds, all scoped by `owner_tg_id`. Cite and follow `data-model.md` Reminder.id, Reminder.ownerTgId, Reminder.clientId, Reminder.kind, Reminder.title, Reminder.dueAt, Reminder.status, Reminder.recurrence, Reminder.notifiedAt, Reminder.doneAt, Reminder.createdAt, Reminder.updatedAt and Settings.language, Settings.timezone.
- [x] T008 Extend `smarCards_bot/tgcloud/lib/reminders.js` with state-transition and delivery helpers: complete/snooze with optional occurrence token, delivered-occurrence checks, atomic claim (`status='notified'`, `notified_at` guarded update with `returning`), and guarded claim revert; follow `data-model.md` Reminder.status, Reminder.dueAt, Reminder.notifiedAt, Reminder.doneAt, Reminder.updatedAt and validation rules for `occurrence`/`preset` (depends on T007).
- [x] T009 [P] Extend `smarCards_bot/tgcloud/lib/botMessages.js` with localized (ru/en) notification text/keyboard builders (Done + Snooze 1d/3d/1w callback data `r:d:`/`r:s:` + `web_app` Open card `${APP_URL}clients/<clientId>`), callback answer texts, `/today` list formatting helpers, and updated help text; use `data-model.md` Reminder.id, Reminder.kind, Reminder.title, Reminder.dueAt, Reminder.clientId, Reminder.clientName, Reminder.clientArchived and Settings.language, Settings.timezone.
- [x] T010 [P] Update `smarCards_bot/tgcloud/lib/clients.js` so `deleteClient` removes the owner's reminders for the client before interactions and the client, while `setClientArchived` leaves reminders untouched (decisions 10 in `research.md`; cite `data-model.md` Reminder.ownerTgId, Reminder.clientId and Client behavior).
- [x] T011 [P] Extend `smarCards_bot/vite-project/app/types/crm.ts` with `ReminderKind`, `ReminderStatus`, `Reminder`, `TodayResult`, extended `Settings` (quiet fields), extended `SettingsFormPayload`, extended `Dashboard`, and `ClientDetail.reminders`, matching `data-model.md` Reminder.id, Reminder.clientId, Reminder.clientName, Reminder.clientArchived, Reminder.kind, Reminder.title, Reminder.dueAt, Reminder.status, Reminder.recurrence, Reminder.notifiedAt, Reminder.doneAt, Reminder.createdAt, Reminder.updatedAt and Settings.quietEnabled, Settings.quietStart, Settings.quietEnd.
- [x] T012 [P] Add reminder/quiet-hours/notification i18n keys to `smarCards_bot/vite-project/app/i18n/ru.ts` and `smarCards_bot/vite-project/app/i18n/en.ts`: Today/Overdue sections, kind/status labels, reminder form (presets, custom date/time, title, errors), row actions (done, snooze 1d/3d/1w, edit, delete), archived-client badge, settings quiet-hours labels/errors, updated dashboard texts (remove the Phase 0 placeholder key usage per `spec.md` FR-014/FR-018), and a settings time-zone prompt/banner (shown while `timezone` is still the default `UTC`) with title, body, and action label.

**Checkpoint**: Foundational library, schema, time math, settings plumbing, shared types, and design alignment ready — user stories can begin.

---

## Phase 3: User Story 1 - Set a "call back in N days" reminder from a client card (Priority: P1) 🎯 MVP

**Goal**: Owner creates, edits, and deletes reminders on a client card with 1/3/7/14/30-day presets or custom date/time, kind selection, and default title.

**Independent Test**: Open a client card, create a reminder with the 3-day preset and another with a custom future date/time, verify default title and validation (past date rejected), edit and delete, and confirm persistence/reload via `getClient`/`listReminders` (`quickstart.md` sections 2–3).

### Implementation for User Story 1

- [x] T013 [US1] Implement `smarCards_bot/tgcloud/endpoints/saveReminder.js`: identity from `ctx.initData.user.id`, validate `id`, `clientId`, `kind`, `title`, `dueAt` per `contracts/endpoints.md` and `data-model.md` Reminder.id, Reminder.clientId, Reminder.kind, Reminder.title, Reminder.dueAt (reject `recurrence`/past due; idempotent owned id; `CONFLICT` for another owner; `NOT_FOUND` for unowned client), return `{ reminder }`.
- [x] T014 [US1] Implement `smarCards_bot/tgcloud/endpoints/updateReminder.js`: validate `id`, optional `kind`/`title`/`dueAt`, forbid `clientId` change, reject past due and done/cancelled reminders (`CONFLICT`), delegate to `lib/reminders.js`, return `{ reminder }` per `contracts/endpoints.md` and `data-model.md` Reminder.id, Reminder.clientId, Reminder.kind, Reminder.title, Reminder.dueAt, Reminder.status, Reminder.notifiedAt, Reminder.doneAt, Reminder.updatedAt.
- [x] T015 [P] [US1] Implement `smarCards_bot/tgcloud/endpoints/deleteReminder.js`: validate UUID `id`, delete owned reminder, return `{ deleted: true }`, `NOT_FOUND` for missing/not-owned per `contracts/endpoints.md` and `data-model.md` Reminder.id, Reminder.ownerTgId.
- [x] T016 [P] [US1] Implement `smarCards_bot/tgcloud/endpoints/listReminders.js`: optional owned `clientId` filter, return active reminders (`pending`/`snoozed`/`notified`) ordered `dueAt`, `createdAt` with `total` and client context per `contracts/endpoints.md` and `data-model.md` Reminder.ownerTgId, Reminder.clientId, Reminder.status, Reminder.dueAt, Reminder.createdAt, Reminder.clientName, Reminder.clientArchived.
- [x] T017 [US1] Update `smarCards_bot/tgcloud/endpoints/getClient.js` to include the client's active reminders in the result alongside `client` and `interactions` (per `contracts/endpoints.md` `getClient` and `data-model.md` Reminder.clientId, Reminder.status, Reminder.dueAt).
- [x] T018 [P] [US1] Create `smarCards_bot/vite-project/app/utils/reminder.ts` with helpers: preset due-time computation (now + 1/3/7/14/30 days as ISO UTC), `datetime-local` ↔ ISO conversion in the browser, due formatting in the owner's IANA timezone, kind/status labels, and overdue/today display helpers (uses `Reminder.dueAt`, `Reminder.kind`, `Reminder.status` from `data-model.md`).
- [x] T019 [US1] Create `smarCards_bot/vite-project/app/components/ReminderForm.vue`: preset chips 1/3/7/14/30 days, custom date/time input, kind selection chips, optional title input, client-side validation (future due required, title length, kind), pending/disabled states, `hide-submit` pattern for native MainButton; follow the design patterns updated in T001 and `Reminder.kind`, `Reminder.title`, `Reminder.dueAt` from `data-model.md`.
- [x] T020 [US1] Update `smarCards_bot/vite-project/app/pages/clients/[id].vue`: show active reminders section on the client card, add a Reminder action (native MainButton/SecondaryButton per design), open `ReminderForm` in a bottom sheet/modal for create and edit, wire `saveReminder`, `updateReminder`, `deleteReminder`, refresh client/card state after mutations, show validation errors/toasts, and show archived badge on client/reminder context (`data-model.md` Reminder.kind, Reminder.title, Reminder.dueAt, Reminder.status, Reminder.clientArchived).
- [x] T021 [US1] Verify User Story 1 with `npx tgcloud run` per `specs/002-call-reminders/quickstart.md` sections 2–3: create with preset-style ISO, default title, custom kind/title/time, idempotent repeat, past due/oversized/unknown-kind validation, update, delete, `getClient.reminders`, and `listReminders` (use test user id `101`).

**Checkpoint**: User Story 1 is fully functional and independently testable.

---

## Phase 4: User Story 2 - Receive the reminder in Telegram at the right time (Priority: P1)

**Goal**: Reminders are delivered at the effective due time (respecting time zone and quiet hours) with Done/Snooze/Open card buttons, at most once per due occurrence; button actions are idempotent; retries/catch-up handled.

**Independent Test**: Create a reminder due in ~2 minutes, run `sendReminder` (or wait for sweep), confirm one notification with buttons; re-run task and confirm no duplicate; test stale/double callback data returns `applied: false`; hold a reminder during quiet hours and deliver after the window (quickstart sections 5–7).

### Implementation for User Story 2

- [x] T022 [P] [US2] Implement `smarCards_bot/tgcloud/endpoints/completeReminder.js`: optional `occurrence`, delegate to `lib/reminders.js` complete logic, return `{ reminder, applied }`; enforce `data-model.md` Reminder.id, Reminder.status, Reminder.dueAt, Reminder.notifiedAt, Reminder.doneAt, Reminder.updatedAt and `contracts/endpoints.md` idempotency/occurrence rules.
- [x] T023 [P] [US2] Implement `smarCards_bot/tgcloud/endpoints/snoozeReminder.js`: required `preset` (`1d`/`3d`/`1w`) and optional `occurrence`, delegate to `lib/reminders.js` snooze logic, return `{ reminder, applied }`; follow `contracts/endpoints.md` and `data-model.md` Reminder.id, Reminder.status, Reminder.dueAt, Reminder.notifiedAt, Reminder.doneAt, Reminder.updatedAt.
- [x] T024 [US2] Implement `smarCards_bot/tgcloud/handlers/callback_query.js`: parse compact callback data (`r:d:<uuid>:<occ>`, `r:s:<1|3|7>:<uuid>:<occ>`), validate shape, use `callback_query.from.id` as owner, call complete/snooze library functions with occurrence, answer callback best-effort with localized text, clear message keyboard on applied action, ignore/answer malformed callbacks without DB access, and keep handler non-throwing per `contracts/bot.md`.
- [x] T025 [US2] Implement `smarCards_bot/tgcloud/tasks/sendReminder.js`: validate `reminderId`, exit on missing/non-active/already-notified, recheck `effectiveDeliveryAt` with `lib/time.js` and owner settings, perform atomic claim with guarded update/`returning`, load client/settings and build notification via `lib/botMessages.js`, send with `api.sendMessage` to `owner_tg_id`, and on temporary `BotApiError` (e.g. 429 `retry_after`, network/5xx) revert the claim guardedly and re-enqueue with `retry_after`/backoff (best-effort), while on unexpected errors only revert the claim guardedly and log without re-enqueue (the next sweep picks the pending reminder up); follow `contracts/delivery.md` and `data-model.md` Reminder.id, Reminder.ownerTgId, Reminder.clientId, Reminder.kind, Reminder.title, Reminder.dueAt, Reminder.status, Reminder.notifiedAt, Reminder.updatedAt.
- [x] T026 [US2] Implement `smarCards_bot/tgcloud/tasks/sweepReminders.js`: select bounded candidates (`status` in pending/snoozed, `notified_at` null, `due_at <= now`) ordered by due, load per-owner settings, compute effective delivery with `lib/time.js`, enqueue up to 10 `sendReminder` tasks via `tasks.enqueue`, log counts, and catch/log `TaskError` per `contracts/delivery.md` and `data-model.md` Reminder.ownerTgId, Reminder.status, Reminder.dueAt, Reminder.notifiedAt, Settings.timezone, Settings.quietEnabled, Settings.quietStart, Settings.quietEnd.
- [x] T027 [US2] Add the full `schedules` block to `smarCards_bot/tgcloud.jsonc` with `"sweep-reminders": { "task": "sweepReminders", "cron": "* * * * *" }` (replace the commented example; keep static config unchanged) per `contracts/delivery.md`.
- [x] T028 [US2] Verify User Story 2 per `specs/002-call-reminders/quickstart.md` sections 5–7: create a near-term reminder, wait until due, run `sendReminder` (one message, correct localized text/buttons/callback data), re-run to confirm no duplicate, test quiet-hours holding then delivery after disabling/moving window, test complete/snooze idempotency and stale occurrence via endpoints and `handlers/callback_query` (use your test chat id; note synthetic callback ids may log a Bot API error by design).

**Checkpoint**: User Stories 1 AND 2 work independently; notification pipeline is delivery-safe.

---

## Phase 5: User Story 3 - See Today and Overdue reminders and act on them in the Mini App (Priority: P2)

**Goal**: Mini App "Today" screen shows Overdue and Today reminders with overdue indication and actions; `/today` bot command lists them; workspace dashboard reflects counts; delete/archive behavior validated.

**Independent Test**: With due-today, overdue, and future reminders, open Today screen and verify sections/counts/empty states; complete/snooze/reschedule/delete from rows; run `/today`; verify isolation and delete/archive behavior (`quickstart.md` sections 4, 8, 9, 10).

### Implementation for User Story 3

- [x] T029 [US3] Implement `smarCards_bot/tgcloud/endpoints/getToday.js`: return `today`, `overdue`, `overdueCount`, `timezone` using `lib/reminders.js` and `lib/time.js` local-day bounds/scoping per `contracts/endpoints.md` and `data-model.md` Reminder.status, Reminder.dueAt, Reminder.createdAt, Reminder.clientName, Reminder.clientArchived, Settings.timezone.
- [x] T030 [P] [US3] Update `smarCards_bot/tgcloud/endpoints/getWorkspace.js` dashboard to `todayAvailable: true`, `todayCount`, `overdueCount` (computed via reminder library/time helpers) per `contracts/endpoints.md` and `data-model.md` Reminder.status, Reminder.dueAt, Settings.timezone.
- [x] T031 [US3] Update `smarCards_bot/tgcloud/handlers/message.js` `/today`: replace the Phase 0 placeholder with localized Today/Overdue lists (up to 10 each, "+N more", empty state) using shared formatting helpers and the open-CRM `web_app` button; update help text to reflect `/today` reminders; keep `/start` and non-command behavior unchanged per `contracts/bot.md` and `data-model.md` Reminder.title, Reminder.dueAt, Reminder.status, Reminder.clientName, Settings.language, Settings.timezone.
- [x] T032 [US3] Create `smarCards_bot/vite-project/app/components/ReminderList.vue`: rows for Today/Overdue/client lists showing title, client name, local due time, kind/status, archived-client badge, overdue indicator; actions for complete, snooze (1d/3d/1w), edit (opens `ReminderForm`), delete (with confirm); touch targets ≥44 px and design tokens per T001 and `data-model.md` Reminder.id, Reminder.kind, Reminder.title, Reminder.dueAt, Reminder.status, Reminder.clientName, Reminder.clientArchived.
- [x] T033 [US3] Rewrite `smarCards_bot/vite-project/app/pages/today.vue`: load `getToday` (and workspace counts), render Overdue and Today sections with overdue badge/count, empty states, loading/error/retry, pull/refresh action, row actions wired to `completeReminder`/`snoozeReminder`/`updateReminder`/`deleteReminder`, and edit via `ReminderForm` bottom sheet; refresh after actions per `contracts/endpoints.md` and spec FR-014–FR-017.
- [x] T034 [US3] Verify User Story 3 per `specs/002-call-reminders/quickstart.md` sections 4, 8, 9, 10: `getToday`/`getWorkspace` counts and local-day membership, `/today` message with lists/empty state, user `202` isolation for lists/actions, and archived-client reminders remaining listed/deliverable while deleting a client removes its reminders.

**Checkpoint**: User Story 3 works independently and integrates with US1/US2.

---

## Phase 6: User Story 4 - Configure time zone and quiet hours (Priority: P2)

**Goal**: Owner can configure time zone and quiet hours (enabled by default 23:00–07:00) that persist and affect reminder display and delivery.

**Independent Test**: `getSettings` defaults are `UTC`, quiet enabled `23:00`–`07:00`; `saveSettings` persists valid changes and rejects invalid `HH:MM`/equal times; changing time zone changes Today boundaries and display; quiet hours hold delivery until window end (`quickstart.md` sections 1, 4, 5, 11).

### Implementation for User Story 4

- [x] T035 [US4] Update `smarCards_bot/tgcloud/endpoints/getSettings.js` and `smarCards_bot/tgcloud/endpoints/saveSettings.js` to expose/accept `quietEnabled`, `quietStart`, `quietEnd` (alongside `language`/`timezone`), requiring at least one setting and returning full extended settings; follow `contracts/endpoints.md` `getSettings`/`saveSettings` and `data-model.md` Settings.language, Settings.timezone, Settings.quietEnabled, Settings.quietStart, Settings.quietEnd, Settings.updatedAt.
- [x] T036 [US4] Update `smarCards_bot/vite-project/app/components/SettingsForm.vue` and `smarCards_bot/vite-project/app/pages/settings.vue` to show a quiet-hours toggle and start/end time inputs (`HH:MM`) with validation, include them in `SettingsFormPayload`, save via `saveSettings`, and reflect returned values; when `settings.timezone` is still the default `UTC`, show a visible prompt/banner asking the owner to choose a time zone (with a control/action that focuses the time-zone selector), keeping UTC behavior until they choose; follow design tokens/controls from T001 and `data-model.md` Settings.timezone, Settings.quietEnabled, Settings.quietStart, Settings.quietEnd.
- [x] T037 [US4] Verify User Story 4 per `specs/002-call-reminders/quickstart.md` sections 1, 4, 5, 11: default values, valid/invalid quiet-hours saves, legacy/null fallback behavior, time-zone day-boundary effect on `getToday`, the "choose a time zone" prompt appearing for the default `UTC` and disappearing/persisting after selecting a zone, quiet-hours holding/delivery effect via `sendReminder`, and the temporary local-only DST/quiet-hours helper check (delete the temporary module before committing/pushing).

**Checkpoint**: All four user stories are independently functional.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Final quality gates, design parity, security/isolation audit, full validation, and deploy verification.

- [x] T038 [P] Audit implemented reminder UI against updated `smarCards_bot/docs/design-preview.html` and `smarCards_bot/docs/design-notes-interaction.md`; align spacing, states, touch targets, icons, native buttons, and localization, and update design docs if any intentional deviation arose (Constitution Principle VIII).
- [x] T039 Run `./node_modules/.bin/pnpm --dir vite-project typecheck`, `./node_modules/.bin/pnpm --dir vite-project lint`, and `./node_modules/.bin/pnpm --dir vite-project generate` from `smarCards_bot`; fix all errors and confirm `.output/public` contains `index.html` and hashed assets.
- [x] T040 [P] Security/isolation audit across `smarCards_bot/tgcloud/endpoints/`, `handlers/`, `tasks/`, and `lib/reminders.js`: confirm every reminder query is scoped by `owner_tg_id` from verified identity, callback data is validated before DB access, no secrets/PII beyond owner ids are logged, and error codes match `contracts/endpoints.md`/`contracts/bot.md`; fix any gaps.
- [x] T041 Run the full backend validation in `specs/002-call-reminders/quickstart.md` sections 1–11 (endpoints, tasks, handlers, isolation, cascade, DST helper) and remove temporary test fixtures/modules; confirm no `NEEDS` or placeholder behavior remains (Phase 0 placeholder removed).
- [x] T042 Review schema diff with `npx tgcloud migrate --dry-run` from `smarCards_bot`, then deploy in the required order: `npm run deploy` (frontend build + push code/schedules), `npx tgcloud migrate` (apply new `reminders` table and `settings.quiet_enabled`), then verify `npx tgcloud status`, `npx tgcloud webhook`, `npx tgcloud tasks` (schedule next run listed), the deployed URL responds, and complete the manual Telegram scenarios in `specs/002-call-reminders/quickstart.md` section 14 (do not edit `.tgcloud/`).

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately.
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories.
- **User Stories (Phases 3–6)**: All depend on Foundational completion.
  - US1 and US2 are both P1 and can proceed in parallel after Phase 2 if staffed (different files; US2 depends on shared library/keyboard helpers from Phase 2, not on US1 endpoints).
  - US3 depends on US1/US2 components for UI actions and delivery semantics but its endpoints/UI can be built after Phase 2 and tested with fixtures.
  - US4 depends on Phase 2 settings library/time helpers; independent of other stories.
- **Polish (Phase 7)**: Depends on all desired user stories being complete.

### User Story Dependencies

- **US1 (P1)**: Can start after Phase 2 — no dependency on other stories.
- **US2 (P1)**: Can start after Phase 2 — uses foundational reminder/time/botMessages libraries; independent of US1 endpoints (verified via direct endpoints/tasks).
- **US3 (P2)**: Can start after Phase 2; UI actions reuse `completeReminder`/`snoozeReminder` endpoints from US2 and reminder form from US1, so schedule after US1/US2 or integrate once they exist.
- **US4 (P2)**: Can start after Phase 2 — uses `lib/owners.js` and `lib/time.js`; independent.

### Within Each User Story

- Library/helpers and validation before endpoints/tasks.
- Backend endpoints/tasks before frontend integration where applicable.
- Story verification task runs after all story implementation tasks.
- Foundational tasks marked `[P]` touch different files and can run in parallel after T003 schema/config coordination.

### Parallel Opportunities

- Setup: T002 can run alongside T001.
- Foundational: T004, T005, T006, T009, T010, T011, T012 are different files and can run in parallel after T003; T007 → T008 are sequential within `lib/reminders.js`.
- US1: T015 and T016 are independent endpoints; T018 util can run parallel with backend endpoints; T019/T020 are sequential UI integration.
- US2: T022 and T023 are independent endpoints; T025 and T026 are separate task files; T024 handler is independent; T027 config independent.
- US3: T030 can run parallel with T029/T031; T032 component before T033 page.
- US4: T035 backend and T036 frontend can be worked in parallel after foundational, then T037 verification.
- Polish: T038 and T040 are parallel; T039 and T041 can run once stories complete.

---

## Parallel Example: User Story 1

```bash
# After Foundational phase:
Task: "Implement saveReminder.js (T013)"
Task: "Implement updateReminder.js (T014)"
Task: "Implement deleteReminder.js (T015)"          # parallel with T016/T018
Task: "Implement listReminders.js (T016)"          # parallel
Task: "Create utils/reminder.ts (T018)"            # parallel
Task: "Update getClient.js reminders (T017)"
Task: "Create ReminderForm.vue (T019)"
Task: "Update clients/[id].vue (T020)"
```

## Parallel Example: User Story 2

```bash
Task: "Implement completeReminder.js (T022)"
Task: "Implement snoozeReminder.js (T023)"
Task: "Implement callback_query.js (T024)"
Task: "Implement sendReminder task (T025)"
Task: "Implement sweepReminders task (T026)"
Task: "Add schedules block to tgcloud.jsonc (T027)"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup.
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories).
3. Complete Phase 3: User Story 1 (create/edit/delete reminders on client card).
4. **STOP and VALIDATE**: Run `quickstart.md` sections 2–3 and frontend checks for the reminder form.
5. Deploy/demo if ready.

### Incremental Delivery

1. Setup + Foundational → foundation ready.
2. US1 → reminders can be created/edited on client cards (MVP).
3. US2 → notifications and bot buttons deliver at due time with idempotency and quiet-hours holding.
4. US3 → Today/Overdue screen, row actions, `/today` bot command, dashboard counts.
5. US4 → quiet-hours/time-zone settings UI and full persistence.
6. Polish → design parity, typecheck/lint/generate, security audit, full quickstart, migrate/deploy.

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together.
2. After Foundational:
   - Developer A: US1 (client card reminders)
   - Developer B: US2 (delivery pipeline + callbacks)
   - Developer C: US4 (settings/quiet hours)
3. Once US1/US2 endpoints exist, Developer D (or A/B) builds US3 Today screen and `/today`.
4. Stories integrate independently; Polish runs after all chosen stories.

---

## Notes

- `[P]` tasks touch different files and have no incomplete dependencies.
- `[Story]` labels map each task to a user story for traceability.
- No automated test tasks were added because the specification does not request a test framework; verification tasks use `npx tgcloud run` per `quickstart.md`.
- Every constrained field in `data-model.md` is cited by at least one implementing task (see T003–T011, T013–T020, T022–T030, T032–T036).
- Do not commit or push temporary test modules/fixtures; remove them after verification.
- Follow deployment order strictly: `npm run deploy` then `npx tgcloud migrate`; never edit `.tgcloud/`.

---

## Phase 8: Convergence

- [x] T043 Fix `smarCards_bot/tgcloud/handlers/message.js` `/today` (and/or `smarCards_bot/tgcloud/lib/botMessages.js`) so reminder times are formatted in the owner's configured time zone rather than UTC — map `result.timezone` to the helper's `timeZone` input or accept `timezone` in `buildTodayMessage` per FR-019, contracts/bot.md, T031 (contradicts). Verify `/today` output shows local time after the fix.
- [x] T044 Add a Today-section empty state to `smarCards_bot/vite-project/app/pages/today.vue` whenever `todayList` is empty, including when `overdueList` is non-empty (reuse the shared empty-state card/text) per FR-017, US3/AC4, T033 (partial). Keep the existing full-empty state behavior and ensure typecheck/lint/generate stay green.
- [x] T045 In `smarCards_bot/tgcloud/handlers/callback_query.js`, parse and validate callback data before any database access; only load settings/owner rows after validation succeeds, and answer malformed/unknown callbacks with the localized unavailable message without touching the database per contracts/bot.md `handlers/callback_query.js`, T024, Constitution V (contradicts). Preserve localized answers for valid callbacks and keep the handler non-throwing.
- [x] T046 In `smarCards_bot/tgcloud/endpoints/saveReminder.js` / `smarCards_bot/tgcloud/lib/reminders.js`, perform the owned-id idempotency lookup before future-`dueAt` validation so a retried create for an existing owned reminder returns it unchanged even after its due time passes (still `CONFLICT` for another owner's id) per contracts/endpoints.md `saveReminder`, FR-025 (partial).
