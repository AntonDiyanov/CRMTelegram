---
description: "Task list for CRM Foundation and Client Management (Phase 0)"
---

# Tasks: CRM Foundation and Client Management (Phase 0)

**Input**: Design documents from `/specs/001-crm-clients-foundation/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: No separate automated test tasks are included. The feature specification and
clarifications select `npx tgcloud run` scenarios, frontend typecheck/lint, and
`nuxt generate` as the validation approach; verification tasks below reference the exact
sections of `quickstart.md`.

**Organization**: Tasks are grouped by user story so each story can be implemented and
tested independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (US1, US2, ...)
- Every task includes exact file paths

## Path Conventions

All paths are relative to the workspace root (`clouseTelegram/`). Backend code lives in
`smarCards_bot/tgcloud/`; frontend code lives in `smarCards_bot/vite-project/app/`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Introduce shared configuration, types, and localization dictionaries used by
all stories.

- [X] T001 Create `smarCards_bot/tgcloud/lib/config.js` with public `APP_URL` (currently `https://app9190795335.tgcloud.ai/`), default language `ru`, default timezone `UTC`, field limits, and the stage catalogue (canonical keys plus Russian and English labels) matching `data-model.md Client.stage`.
- [X] T002 [P] Create `smarCards_bot/vite-project/app/types/crm.ts` with `Client`, `Interaction`, `Settings`, `Dashboard`, and API error types mirroring the shared shapes in `specs/001-crm-clients-foundation/contracts/endpoints.md`.
- [X] T003 [P] Create `smarCards_bot/vite-project/app/i18n/ru.ts` and `smarCards_bot/vite-project/app/i18n/en.ts` with keys for navigation, clients, interactions, settings, errors, empty states, and all six stage labels; Russian is the default bundle.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Database schema, validation, owner-scoped data helpers, workspace bootstrap,
and shared frontend infrastructure required by every user story.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T004 Replace the template in `smarCards_bot/tgcloud/schema.js` with tables `owners` (`data-model.md Owner.tgId`, `Owner.createdAt`), `settings` (`Settings.ownerTgId`, `Settings.language`, `Settings.timezone`, `Settings.quietStart`, `Settings.quietEnd`, `Settings.digestEnabled`, `Settings.updatedAt`), `clients` (`Client.id`, `Client.ownerTgId`, `Client.name`, `Client.tgUsername`, `Client.phone`, `Client.source`, `Client.stage`, `Client.tags`, `Client.searchText`, `Client.archivedAt`, `Client.nextActionAt`, `Client.createdAt`, `Client.updatedAt`), `interactions` (`Interaction.id`, `Interaction.ownerTgId`, `Interaction.clientId`, `Interaction.type`, `Interaction.text`, `Interaction.occurredAt`, `Interaction.authorTgId`, `Interaction.createdAt`, `Interaction.updatedAt`), and `consents` (`Consent.id`, `Consent.ownerTgId`, `Consent.clientId`, `Consent.clientTgId`, `Consent.grantedAt`, `Consent.revokedAt`); add the indexes listed in `data-model.md` and mark `counters` with `.deprecated('Replaced by CRM Phase 0 schema')`; declare no foreign keys.
- [X] T005 [P] Implement `smarCards_bot/tgcloud/lib/validation.js` with validators and normalizers for `data-model.md Client.id`, `Client.name`, `Client.tgUsername`, `Client.phone`, `Client.source`, `Client.stage`, `Client.tags`, `Interaction.id`, `Interaction.type`, `Interaction.text`, `Interaction.occurredAt`, `Settings.language`, and `Settings.timezone`; include UUID normalization, tag trimming/deduping, 4,000-character text limit, future-date rejection, `Intl.DateTimeFormat` time-zone check, and `LIKE` wildcard escaping.
- [X] T006 [P] Implement `smarCards_bot/tgcloud/lib/owners.js` with `ensureOwner(ownerTgId)`, `getSettings(ownerTgId)`, and `updateSettings(ownerTgId, patch)` performing idempotent upserts and defaults per `data-model.md Owner.tgId`, `Owner.createdAt`, `Settings.ownerTgId`, `Settings.language`, `Settings.timezone`, `Settings.quietStart`, `Settings.quietEnd`, `Settings.digestEnabled`, and `Settings.updatedAt`.
- [X] T007 Implement `smarCards_bot/tgcloud/endpoints/getWorkspace.js` to ensure owner/settings rows, compute active client count scoped by `data-model.md Client.ownerTgId` and `Client.archivedAt`, and return the `contracts/endpoints.md` `getWorkspace` result with `todayAvailable: false` and `today: []`.
- [X] T008 [P] Implement `smarCards_bot/tgcloud/lib/clients.js` with owner-scoped helpers for lookup, create, update, archive/restore, delete cascade, and search text building; compose `searchText` from name, contacts, source, tags, and stage key plus ru/en labels per `data-model.md Client.searchText`, `Client.stage`, `Client.tags`, and all `Client.*` field rules; delete `data-model.md Interaction.ownerTgId` + `Interaction.clientId` rows before deleting the client.
- [X] T009 [P] Implement `smarCards_bot/tgcloud/lib/interactions.js` with owner-scoped helpers to list by client, create, update, and delete, enforcing `data-model.md Interaction.ownerTgId`, `Interaction.id`, `Interaction.clientId`, `Interaction.type`, `Interaction.text`, `Interaction.occurredAt`, `Interaction.authorTgId`, `Interaction.createdAt`, and `Interaction.updatedAt`, and verifying the client belongs to the same owner with its own owner-scoped query independent of `clients.js`.
- [X] T010 [P] Create `smarCards_bot/vite-project/app/composables/useServerlessApi.ts` wrapping `Telegram.WebApp.Serverless.call` in a Promise, mapping `ENDPOINT_ERROR`/`INTERNAL` responses to structured errors with `code` and `field`, and supporting an optional `onError` handling path per `contracts/endpoints.md` common conventions.
- [X] T011 [P] Create `smarCards_bot/vite-project/app/composables/useTelegram.ts` to safely call `Telegram.WebApp.ready()` and `expand()`, sync Telegram theme with Nuxt UI color mode, and wire Back/Main button helpers with a graceful no-Telegram fallback.
- [X] T012 [P] Create `smarCards_bot/vite-project/app/composables/useI18n.ts` providing reactive `t(key, params)`, `language`, and `setLanguage` over `app/i18n/ru.ts` and `app/i18n/en.ts`, defaulting to `ru` and supporting immediate switching.
- [X] T013 Create `smarCards_bot/vite-project/app/composables/useWorkspace.ts` that loads `getWorkspace` through `useServerlessApi`, stores owner/settings/dashboard in Nuxt state, applies the stored language via `useI18n`, and exposes a refresh function; depends on T007, T010, and T012.
- [X] T014 Create the CRM app shell in `smarCards_bot/vite-project/app/app.vue` using `UApp`, navigation to Dashboard/Clients/Settings, Telegram setup from `useTelegram`, workspace bootstrap with loading/error states, and a global toast outlet; depends on T011–T013.

**Checkpoint**: Foundational schema, helpers, bootstrap endpoint, and frontend shell are ready; user stories can now be implemented.

---

## Phase 3: User Story 1 - Create and edit client cards (Priority: P1) 🎯 MVP

**Goal**: The owner can create, open, and edit client cards with validated fields and
persistent storage.

**Independent Test**: Create a client, reopen its card, and edit fields through the Mini
App or `npx tgcloud run`; confirm validation errors for bad input and persistence after
reopen.

- [X] T015 [US1] Implement `smarCards_bot/tgcloud/endpoints/createClient.js` using `clients.js` and `validation.js`: validate `data-model.md Client.id`, `Client.name`, `Client.tgUsername`, `Client.phone`, `Client.source`, `Client.stage`, `Client.tags`; return the existing owned client unchanged for a repeated `id`; reject another owner's `id` with `CONFLICT`; return `contracts/endpoints.md` `createClient` shape.
- [X] T016 [US1] Implement `smarCards_bot/tgcloud/endpoints/updateClient.js`: require an existing owned client (`NOT_FOUND` otherwise), support partial updates and explicit `null`/`[]` clearing per `contracts/endpoints.md`, validate all changed fields against `data-model.md Client.*`, and refresh `Client.searchText` and `Client.updatedAt`.
- [X] T017 [US1] Implement `smarCards_bot/tgcloud/endpoints/getClient.js` returning the owned `data-model.md Client` and its `Interaction` list ordered by `occurredAt` ascending then `createdAt` ascending, rejecting missing or not-owned ids with `NOT_FOUND` per `contracts/endpoints.md`.
- [X] T018 [P] [US1] Create `smarCards_bot/vite-project/app/components/ClientForm.vue` with inputs for name, Telegram username, phone, source, fixed stage select using localized stage labels, and tag editor; show localized validation errors and emit a complete client payload.
- [X] T019 [US1] Create `smarCards_bot/vite-project/app/pages/clients/new.vue` using `ClientForm.vue`, generating a client UUID v4 (`crypto.randomUUID()` with fallback), calling `createClient` through `useServerlessApi`, disabling submit while pending, showing success/error toasts, calling `useWorkspace().refresh()` after a successful create so the dashboard count stays current (SC-008), and navigating to the new card.
- [X] T020 [US1] Create `smarCards_bot/vite-project/app/pages/clients/[id].vue` with client loading through `getClient`, profile display, and editing through `updateClient` using `ClientForm.vue`; include loading, not-found, and save-error states and keep interaction history as a placeholder for US3.
- [X] T021 [US1] Verify US1: run `quickstart.md` sections 2 and 4 (client create/edit/validation/idempotency checks) with `npx tgcloud run`, then `typecheck`, `lint`, and `generate` for `smarCards_bot/vite-project`, recording actual results.

**Checkpoint**: Client cards can be created, edited, reopened, and validated independently.

---

## Phase 4: User Story 2 - Browse and search clients (Priority: P1)

**Goal**: The owner can browse active/archived clients, search by all specified fields,
and see archived matches marked.

**Independent Test**: With several clients (active and archived), open the list, search by
Cyrillic name fragment, phone, username, tag, stage label, and source; verify matches,
archived markers, ordering, and empty results.

- [X] T022 [US2] Implement `smarCards_bot/tgcloud/endpoints/listClients.js`: validate `query` and `view`, scope by owner, search lowercased `data-model.md Client.searchText` with escaped `LIKE` across active and archived clients when `query` is non-empty, filter by `Client.archivedAt` when empty, order by name ascending, and return `clients`, `total`, `truncated` with the 500-result cap per `contracts/endpoints.md`.
- [X] T023 [P] [US2] Create `smarCards_bot/vite-project/app/components/ClientList.vue` rendering client rows with name, primary contact, localized stage, tags, archived marker, and link to the client card; include empty-list rendering support.
- [X] T024 [US2] Create `smarCards_bot/vite-project/app/pages/clients/index.vue` with a debounced search input, active/archived/all view toggle, `ClientList.vue`, a create-client action, and loading/error/empty states wired to `listClients` through `useServerlessApi`.
- [X] T025 [US2] Verify US2: run `quickstart.md` section 3 search/list checks with `npx tgcloud run` (including Cyrillic case-insensitivity, tag/stage queries, archived marker, and second-owner isolation), then run frontend `typecheck`, `lint`, and `generate`.

**Checkpoint**: Client list and search work independently with archived marking and empty-state handling.

---

## Phase 5: User Story 3 - Record interaction notes (Priority: P1)

**Goal**: On a client card, the owner can add, edit, and delete interaction history entries
with manual dates and validation.

**Independent Test**: Add interactions of all types, edit one, delete one, set a past date,
confirm a future date is rejected, and verify chronological ordering and persistence.

- [X] T026 [US3] Implement `smarCards_bot/tgcloud/endpoints/createInteraction.js`: verify client ownership, validate `data-model.md Interaction.id`, `Interaction.clientId`, `Interaction.type`, `Interaction.text`, `Interaction.occurredAt`, default `occurredAt` to now, reject future dates, set `Interaction.authorTgId` from verified identity, return existing owned interaction unchanged on repeat `id`, and reject another owner's `id` with `CONFLICT`.
- [X] T027 [US3] Implement `smarCards_bot/tgcloud/endpoints/updateInteraction.js`: require an existing owned interaction (`NOT_FOUND`), allow partial updates of type/text/occurredAt, reject `clientId` changes with `VALIDATION_ERROR`, validate against `data-model.md Interaction.type`, `Interaction.text`, `Interaction.occurredAt`, and refresh `Interaction.updatedAt`.
- [X] T028 [US3] Implement `smarCards_bot/tgcloud/endpoints/deleteInteraction.js` to delete a single interaction scoped by `data-model.md Interaction.ownerTgId` and `Interaction.id`, returning `{ deleted: true }` or `NOT_FOUND`, leaving the client and other interactions untouched.
- [X] T029 [P] [US3] Create `smarCards_bot/vite-project/app/components/InteractionForm.vue` with type select (note/call/message/meeting), text input enforcing the 4,000-character limit, occurred-date/time input defaulting to now, client-side future-date guard, and create/edit modes with localized errors.
- [X] T030 [P] [US3] Create `smarCards_bot/vite-project/app/components/InteractionTimeline.vue` rendering interactions in server order with localized type, text, author, and date, plus edit and delete actions and an empty-history state.
- [X] T031 [US3] Extend `smarCards_bot/vite-project/app/pages/clients/[id].vue` to render `InteractionTimeline.vue`, add interactions through `InteractionForm.vue` and `createInteraction`, edit through `updateInteraction`, delete through `deleteInteraction`, refresh history after each mutation, and show localized errors.
- [X] T032 [US3] Verify US3: run `quickstart.md` section 4 interaction checks with `npx tgcloud run` (create/edit/delete, default date, future-date rejection, cross-owner `NOT_FOUND`, ordering), then frontend `typecheck`, `lint`, and `generate`.

**Checkpoint**: Interaction history is fully editable and validated on the client card.

---

## Phase 6: User Story 4 - Personal isolated workspace per Telegram account (Priority: P2)

**Goal**: Any Telegram account opens its own workspace from the bot in at most two taps,
with automatic workspace creation and strict cross-account isolation.

**Independent Test**: `/start` opens the Mini App from the menu/inline button; a second
Telegram account sees an empty workspace and receives `NOT_FOUND` for the first account's
records; invalid init data is rejected.

- [X] T033 [P] [US4] Create `smarCards_bot/tgcloud/lib/botMessages.js` with ru/en dictionaries for welcome, open-CRM button, menu-button label, `/today` placeholder, and help, plus a `web_app` keyboard builder using `APP_URL` from `config.js`.
- [X] T034 [US4] Rewrite `smarCards_bot/tgcloud/handlers/message.js` replacing the template handler: on `/start` (including `@botname`) ensure owner/settings rows, best-effort call `api.setChatMenuButton` with a `web_app` menu button, and send the localized welcome with a `web_app` inline button; ignore non-command/non-text messages; use `botMessages.js`.
- [ ] T035 [US4] Verify US4: run `quickstart.md` section 1 and section 4 cross-account checks with a second Telegram id, confirm automatic workspace creation and `NOT_FOUND` isolation, then run `handlers/message` `/start` with a test chat id per `quickstart.md` section 7 and confirm the opened URL and menu-button behavior.

**Checkpoint**: Workspace bootstrap, bot entry, and per-account isolation are verified.

---

## Phase 7: User Story 5 - Archive and delete clients (Priority: P2)

**Goal**: Archive and restore clients; permanently delete a client with explicit
confirmation and removal of all related interactions.

**Independent Test**: Archive hides a client from the active list and restore keeps history;
delete without confirmation is refused; confirmed delete removes the client and all
interactions.

- [X] T036 [US5] Implement `smarCards_bot/tgcloud/endpoints/setClientArchived.js`: validate `id` and boolean `archived`, scope by `data-model.md Client.ownerTgId`, set or clear `Client.archivedAt` idempotently, return the updated client, and reject missing/not-owned ids with `NOT_FOUND`.
- [X] T037 [US5] Implement `smarCards_bot/tgcloud/endpoints/deleteClient.js`: require `confirm: true` or reject with `CONFIRM_REQUIRED`; delete all `data-model.md Interaction.ownerTgId` + `Interaction.clientId` rows for the client first, then delete the client scoped by `Client.ownerTgId` and `Client.id`; return `{ deleted: true }` or `NOT_FOUND`.
- [X] T038 [US5] Extend `smarCards_bot/vite-project/app/pages/clients/[id].vue` with archive/restore actions calling `setClientArchived` and a delete action that opens an explicit confirmation dialog before calling `deleteClient` with `confirm: true`; refresh workspace/list state after archive, restore, and delete and show localized toasts.
- [X] T039 [US5] Verify US5: run `quickstart.md` section 5 checks with `npx tgcloud run` (archive/restore visibility, archived marker in search, `CONFIRM_REQUIRED`, confirmed cascade delete leaving no interactions), then frontend `typecheck`, `lint`, and `generate`.

**Checkpoint**: Archive, restore, and confirmed cascade delete work independently.

---

## Phase 8: User Story 6 - Entry points and empty states (Priority: P3)

**Goal**: Dashboard shows active client count and the Today placeholder; `/today` responds
with a localized placeholder; empty states guide the owner.

**Independent Test**: Open an empty workspace and see the create-first-client call to action;
after adding clients confirm dashboard count matches the list; send `/today` and receive a
placeholder with an open-workspace button.

- [X] T040 [US6] Create `smarCards_bot/vite-project/app/pages/index.vue` dashboard showing the active client count from `useWorkspace`, a "Today" section with a localized empty state while reminders are unavailable, quick actions (new client, clients, settings), and loading/error handling per `contracts/endpoints.md` `getWorkspace`; call `useWorkspace().refresh()` on mount so the active count is never stale (SC-008).
- [X] T041 [US6] Extend `smarCards_bot/tgcloud/handlers/message.js` with `/today` returning the localized placeholder and `web_app` button, unknown slash commands returning short localized help with the same button, and keeping non-text messages ignored, using `botMessages.js`.
- [X] T042 [US6] Refine empty states in `smarCards_bot/vite-project/app/pages/clients/index.vue` and `smarCards_bot/vite-project/app/pages/index.vue`: show a create-first-client call to action when no clients exist and a clear "no matches" message that preserves the search query when a search returns nothing.
- [ ] T043 [US6] Verify US6: run `quickstart.md` sections 1, 3, and 7 (dashboard count/empty state, `/today` and unknown-command responses via `npx tgcloud run`, search empty state); explicitly create a client and return to the dashboard to confirm the count increments without a reload (SC-008); then frontend `typecheck`, `lint`, and `generate`.

**Checkpoint**: Dashboard, `/today`, and empty states are complete and verified.

---

## Phase 9: User Story 7 - Settings for language and time zone (Priority: P3)

**Goal**: Settings screen lets the owner switch interface language and choose a time zone;
both persist and quiet-hours controls are absent in Phase 0.

**Independent Test**: Open settings, switch language, choose a valid time zone, reopen the
app and confirm both persist; confirm an invalid time zone is rejected and quiet-hours
controls do not appear.

- [X] T044 [US7] Implement `smarCards_bot/tgcloud/endpoints/getSettings.js` returning the owner's `Settings` from `owners.js` (ensuring rows exist) per `contracts/endpoints.md` `getSettings`.
- [X] T045 [US7] Implement `smarCards_bot/tgcloud/endpoints/saveSettings.js`: require at least one of `language` or `timezone` (otherwise `VALIDATION_ERROR`, `field: "settings"`), validate `data-model.md Settings.language` and `Settings.timezone`, upsert through `owners.js`, refresh `Settings.updatedAt`, and return the updated settings.
- [X] T046 [P] [US7] Create `smarCards_bot/vite-project/app/components/SettingsForm.vue` with a Russian/English language select and a time-zone select populated from `Intl.supportedValuesOf('timeZone')` with a curated fallback; omit quiet-hours controls; validate selection and expose save handling.
- [X] T047 [US7] Create `smarCards_bot/vite-project/app/pages/settings.vue` loading settings through `getSettings`, rendering `SettingsForm.vue`, saving through `saveSettings`, applying the new language immediately via `useI18n`, and showing localized success/error toasts and loading state.
- [X] T048 [US7] Verify US7: run `quickstart.md` section 6 checks with `npx tgcloud run` (defaults per owner, valid update persistence, invalid time-zone `VALIDATION_ERROR`, cross-owner isolation), then frontend `typecheck`, `lint`, and `generate`.

**Checkpoint**: Language and time-zone settings persist per owner and switch immediately.

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: Cross-story quality, cleanup, and end-to-end verification.

- [X] T049 [P] Audit `smarCards_bot/vite-project/app/composables/useServerlessApi.ts` and all CRM forms/pages (`app/components/ClientForm.vue`, `app/components/InteractionForm.vue`, `app/components/SettingsForm.vue`, `app/pages/clients/**`, `app/pages/settings.vue`) so every `VALIDATION_ERROR`, `NOT_FOUND`, `CONFIRM_REQUIRED`, and `CONFLICT` is shown as a localized message and every submit button is disabled while pending.
- [X] T050 [P] Remove unused starter components (`smarCards_bot/vite-project/app/components/AppLogo.vue`, `CodePanel.vue`, `ColorPicker.vue`, `TemplateMenu.vue`) and any starter page references, keeping `smarCards_bot/vite-project/app/assets/css/main.css` and confirm `nuxt generate` still succeeds.
- [X] T051 [P] Security and performance audit of `smarCards_bot/tgcloud/lib/clients.js`, `interactions.js`, and `owners.js`: confirm every query and mutation filters by `owner_tg_id`, `LIKE` wildcards are escaped, the 500-result cap is applied, and the indexes from `data-model.md` (client owner/archive and interaction owner/client/occurred) back the main queries.
- [X] T052 Verify SC-003 search performance: create a temporary local-only module `smarCards_bot/tgcloud/endpoints/_perfBench.js` (never committed and never pushed) that inserts 500 owner-scoped clients using `data-model.md Client.searchText`, `Client.ownerTgId`, and `Client.archivedAt` and runs 50 representative `listClients` queries via `npx tgcloud run endpoints/_perfBench`; confirm at least 95% complete within 1 second, delete the benchmark rows and the temporary module before deploy, and record actual timings.
- [ ] T053 Run the full `specs/001-crm-clients-foundation/quickstart.md` validation: backend sections 1–7 with `npx tgcloud run`, frontend section 8 (`typecheck`, `lint`, `generate`), manual Telegram end-to-end section 9 with a test account and test chat (open from the bot in at most two taps, reopen persistence, language and time-zone persistence), then section 10 (`npx tgcloud migrate --dry-run`, `npx tgcloud migrate`, `npm run deploy`, `npx tgcloud status`, `npx tgcloud webhook`, URL check), and record actual command and manual outcomes.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies; can start immediately.
- **Foundational (Phase 2)**: Depends on Setup; blocks all user stories.
- **User Stories (Phases 3–9)**: All depend on Foundational completion.
  - Logical data dependencies: US2, US3, and US5 read or modify clients created through
    US1; their verification scenarios assume US1 exists, though their implementation can
    proceed in parallel once Foundational is done.
  - US4 verifies bootstrap and isolation through shared endpoints; implementation is
    independent after Foundational.
  - US6 dashboard and empty states reuse `useWorkspace` and the clients list page from
    US1/US2.
  - US7 settings uses the foundational shell and workspace state and can proceed in
    parallel after Foundational.
- **Polish (Phase 10)**: Depends on all desired user stories being complete.

### Within Each User Story

- Endpoints and library helpers before frontend integration.
- Components before pages that render them.
- Verification task runs after implementation tasks of that story.

### Parallel Opportunities

- Setup: T002 and T003 can run in parallel with T001.
- Foundational: T005, T006, T008–T012 touch different files and can run in parallel once
  their inputs exist; T007 and T013–T014 follow their helper dependencies.
- US1: T018 can run alongside endpoint tasks T015–T017.
- US2: T023 runs alongside T022.
- US3: T029 and T030 run alongside endpoint tasks T026–T028.
- US4: T033 (bot messages) is parallelizable with its prerequisites.
- US7: T046 runs alongside endpoint tasks T044–T045.
- Polish: T049, T050, T051 touch different concerns and can run in parallel; T052 (performance benchmark) and T053 (full validation and deploy) run afterward, with T053 last.
- Different user stories can be worked on in parallel after Foundational completion,
  except for same-file page/handler edits (e.g., `pages/clients/[id].vue` is touched by
  US1, US3, US5; `handlers/message.js` by US4, US6).

---

## Parallel Example: User Story 3

```text
Task: "Create smarCards_bot/vite-project/app/components/InteractionForm.vue"
Task: "Create smarCards_bot/vite-project/app/components/InteractionTimeline.vue"
Task: "Implement smarCards_bot/tgcloud/endpoints/createInteraction.js"
Task: "Implement smarCards_bot/tgcloud/endpoints/updateInteraction.js"
Task: "Implement smarCards_bot/tgcloud/endpoints/deleteInteraction.js"
```

## Parallel Example: Foundational Frontend

```text
Task: "Create smarCards_bot/vite-project/app/composables/useServerlessApi.ts"
Task: "Create smarCards_bot/vite-project/app/composables/useTelegram.ts"
Task: "Create smarCards_bot/vite-project/app/composables/useI18n.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Complete Phase 1: Setup.
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories).
3. Complete Phase 3: User Story 1 (create/edit client cards with validation and persistence).
4. **STOP and VALIDATE**: Run US1 checks from `quickstart.md` and confirm the card flow
   works independently.
5. Deploy/demo if ready; note that the schema change requires `npx tgcloud migrate` after
   `push`, and deployment uses `npm run deploy`.

### Incremental Delivery

1. Setup + Foundational → foundation ready.
2. US1 → create/edit client cards → validate and demo (MVP).
3. US2 → list and search clients (needs clients from US1 to exercise) → validate and demo.
4. US3 → interaction history on the client card → validate and demo.
5. US4 → bot `/start` entry and isolation verification → validate and demo.
6. US5 → archive/restore and confirmed deletion → validate and demo.
7. US6 → dashboard, `/today`, empty states → validate and demo.
8. US7 → language and time-zone settings → validate and demo.
9. Polish → cleanup, audit, full quickstart validation and deploy verification.

### Parallel Team Strategy

With multiple developers after Foundational:

- Developer A: US1 → US2 → US3 (client-centric flow, avoiding conflicts in
  `pages/clients/index.vue` and `pages/clients/[id].vue`).
- Developer B: US4 → US6 (bot handler; coordinate with A before editing
  `handlers/message.js` and dashboard page).
- Developer C: US5 → US7 (archive/delete endpoints and settings; coordinate same-file edits
  with A).

---

## Notes

- `[P]` tasks touch different files and have no dependency on incomplete tasks.
- `[Story]` labels map tasks to user stories for traceability.
- Tests are not separate tasks per the feature specification; validation uses
  `quickstart.md`, `npx tgcloud run`, and frontend `typecheck`/`lint`/`generate`.
- No foreign keys are allowed; ownership scoping and cascade deletes live in
  `tgcloud/lib/`.
- Schema changes require a separate `npx tgcloud migrate` after `tgcloud push`; use
  `npm run deploy` for the build-and-push step and never edit `.tgcloud/`.
- Stop at each checkpoint to validate the story independently before proceeding.
