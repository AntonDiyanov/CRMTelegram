# Feature Specification: CRM Foundation and Client Management (Phase 0)

**Feature Branch**: `001-crm-clients-foundation`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "Phase 0 of the smarCards_bot CRM roadmap — foundation and
client management: the owner workspace with client cards, search, and interaction
notes, accessible from the Telegram bot."

## Clarifications

### Session 2026-12-14

- Q: Как система должна определять, какой именно Telegram-аккаунт является владельцем CRM? → A: Каждый Telegram ID — отдельный владелец своей CRM; пользуются все, данные изолированы между аккаунтами; интерфейс на русском и английском.
- Q: Должны ли стадия, источник и теги клиента выбираться из фиксированных списков или вводиться произвольным текстом? → A: Стадия — фиксированный список (лид, контакт, встреча, предложение, успех, отказ), теги и источник — свободный ввод.
- Q: Должен ли владелец иметь возможность редактировать и удалять записи в истории взаимодействий и вручную указывать дату и время взаимодействия? → A: Добавление, редактирование и удаление записей; дату и время можно указать вручную, по умолчанию — текущий момент.
- Q: Что именно должен находить поиск клиентов в Phase 0? → A: Имя, телефон, Telegram-username, теги, стадия и источник; активные и архивные клиенты, архивные — с пометкой.
- Q: Нужен ли в Phase 0 отдельный экран настроек и какие настройки в нём должны быть доступны владельцу? → A: Экран настроек с выбором языка и часового пояса; тихие часы — в Phase 1.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Create and edit client cards (Priority: P1)

The owner opens the CRM workspace and adds a new client with the key details they need
to work with them: a name, optional Telegram username and phone number, where the client
came from, the current stage, and tags. Later the owner reopens the card and updates any
field when their understanding of the client changes.

**Why this priority**: Without the ability to create and maintain client cards, the
workspace has no value; this is the first usable slice of the CRM.

**Independent Test**: Open the workspace, create a client with name and optional
contacts, save, reopen the card, change a field and save again; all values are shown
correctly and persist after reopening the application.

**Acceptance Scenarios**:

1. **Given** the owner is in the workspace with no clients, **When** they create a client
   with a name and optional contact details, **Then** the client appears in the active
   list and the card shows all saved values.
2. **Given** an existing client, **When** the owner edits the name, phone, stage, tags,
   or source and saves, **Then** the updated values are shown immediately and remain
   after reopening the application.
3. **Given** the owner submits a new client without a name, **When** they try to save,
   **Then** the save is rejected with a clear validation message and nothing is created.
4. **Given** an existing client with the same name or contact as another client, **When**
   the owner saves the new client, **Then** both clients exist as separate records and
   neither is silently merged or overwritten.

---

### User Story 2 - Browse and search clients (Priority: P1)

The owner opens the workspace to see their active clients and quickly finds a specific
person by typing part of a name, phone number, or Telegram username; the search also
matches tags, stage, and source, and archived clients appear marked as archived.
Opening a client from the list shows the client card.

**Why this priority**: The client list and search are the primary entry point for every
daily CRM action; without them the owner cannot find existing clients.

**Independent Test**: With several clients present, type a partial name, phone fragment,
username, tag, stage, and source in different cases; confirm archived clients are found
with an "archived" marker; select one and confirm its card opens.

**Acceptance Scenarios**:

1. **Given** the owner has several active clients, **When** they open the workspace,
   **Then** the active client list is shown with at least name, primary contact, stage,
   and tags for each client.
2. **Given** the owner types part of a client's name in any letter case, **When** the
   search runs, **Then** all matching clients are listed and non-matching clients are
   excluded.
3. **Given** the owner types part of a phone number or Telegram username, **When** the
   search runs, **Then** matching clients are found even with extra spaces or mixed case.
4. **Given** the owner searches by a tag, stage, or source, **When** the search runs,
   **Then** clients matching that tag, stage, or source are listed.
5. **Given** an archived client matches the query, **When** the results are shown,
   **Then** the client appears with an "archived" marker and can be opened.
6. **Given** a search matches nothing, **When** the results are shown, **Then** a clear
   empty-state message appears and the entered query remains editable.
7. **Given** a search result, **When** the owner selects a client, **Then** that client's
   card opens with its profile and interaction history.

---

### User Story 3 - Record interaction notes (Priority: P1)

While working with a client, the owner records an interaction: a note, a call, a message,
or a meeting. The history on the client card shows these interactions in chronological
order with the author and time recorded automatically.

**Why this priority**: The interaction history is the "vision of the client" the CRM
exists to provide; it must be captured from the beginning.

**Independent Test**: Open a client card, add interactions of each type, reopen the card,
and verify they appear in chronological order with correct text, type, author, and time.

**Acceptance Scenarios**:

1. **Given** an open client card, **When** the owner adds a note with text, **Then** the
   interaction is saved and appears in the client's history with the owner as author and
   the current time.
2. **Given** a client with existing interactions, **When** the owner adds a call, message,
   or meeting interaction, **Then** it appears in chronological order alongside the
   existing interactions.
3. **Given** the owner submits empty or whitespace-only interaction text, **When** they
   attempt to save, **Then** the save is rejected with a clear validation message and
   nothing is recorded.
4. **Given** the owner submits interaction text longer than the allowed limit, **When**
   they attempt to save, **Then** the save is rejected with a clear validation message
   and the text is not silently truncated.

---

### User Story 4 - Personal isolated workspace per Telegram account (Priority: P2)

Any Telegram account opens the workspace from the bot with one action and gets its own
CRM containing only its own clients. A different Telegram account sees only its own
workspace and can never view or change another account's clients or interactions.

**Why this priority**: Every Telegram user can use the CRM as the owner of their own
workspace, so data isolation between accounts must be guaranteed from the start.

**Independent Test**: From one Telegram account create a client; then from a different
Telegram account open the workspace and confirm the first account's client is not
visible and cannot be accessed; confirm the second account's changes do not affect the
first account's data.

**Acceptance Scenarios**:

1. **Given** any Telegram account starts the bot, **When** they use the action to open
   the workspace, **Then** the workspace opens for them in at most two taps and shows
   only that account's clients.
2. **Given** one Telegram account has clients and interactions, **When** a different
   Telegram account opens the workspace or interacts with the bot, **Then** it sees none
   of the first account's clients or interactions and cannot modify them.
3. **Given** a Telegram account opens the workspace for the first time, **When** it
   loads, **Then** an empty workspace is created automatically and shown with the empty
   state.
4. **Given** a request without valid Telegram identity information, **When** it reaches
   the workspace, **Then** it is denied with a clear message and no partial changes occur.

---

### User Story 5 - Archive and delete clients (Priority: P2)

The owner archives clients they no longer actively work with so the active list stays
focused, and can restore them later. When a client must be removed permanently, the owner
deletes them after explicit confirmation, and the client's interaction history is removed
with them.

**Why this priority**: Keeps the working list clean and prevents stale or orphaned data;
needed soon after real usage starts, but not for the first usable slice.

**Independent Test**: Archive a client and confirm it disappears from the active list and
can be restored with its history intact; delete another client with interactions after
confirmation and confirm neither the client nor their interactions remain accessible.

**Acceptance Scenarios**:

1. **Given** an active client, **When** the owner archives them, **Then** the client is
   hidden from the active list and appears in the archived view.
2. **Given** an archived client, **When** the owner restores them, **Then** the client
   returns to the active list with all interactions intact.
3. **Given** a client with interactions, **When** the owner confirms deletion, **Then**
   the client and all interactions belonging to that client are removed and no related
   records remain accessible.
4. **Given** a delete action, **When** the owner cancels the confirmation, **Then**
   nothing is deleted.

---

### User Story 6 - Entry points and empty states (Priority: P3)

The owner sees a workspace dashboard with the number of active clients, a clear "Today"
placeholder while reminders are not yet available, and helpful empty states when there
are no clients yet or no search matches. The bot's `/today` command responds with a
friendly placeholder that offers to open the workspace.

**Why this priority**: Sets expectations and provides obvious next steps while reminder
features arrive in later phases; improves first-run experience.

**Independent Test**: Open the workspace with zero clients and confirm the empty state
and create action; add clients and confirm the dashboard count matches the active list;
send `/today` to the bot and confirm a placeholder response with an action to open the
workspace.

**Acceptance Scenarios**:

1. **Given** the workspace has no clients, **When** the owner opens it, **Then** an empty
   state explains how to add the first client and offers a create action.
2. **Given** active clients exist, **When** the owner opens the dashboard, **Then** the
   displayed active client count equals the number of clients in the active list.
3. **Given** the owner sends `/today` to the bot, **When** the bot replies, **Then** the
   reply states that reminders are not available yet and offers an action to open the
   workspace.
4. **Given** reminders are not yet available, **When** the dashboard is shown, **Then**
   the "Today" section displays a clear empty state rather than an error.

### User Story 7 - Settings for language and time zone (Priority: P3)

The owner opens a settings screen inside the workspace, switches the interface language
between Russian and English, and selects their time zone. Both choices are saved and
restored the next time the workspace is opened.

**Why this priority**: Language and time zone are needed as part of the owner's profile
now, while quiet hours become relevant only when reminders arrive in Phase 1.

**Independent Test**: Open settings, switch the language, set a time zone, reopen the
workspace and confirm both values are preserved and the interface is shown in the chosen
language.

**Acceptance Scenarios**:

1. **Given** the owner is in settings, **When** they switch the interface language from
   Russian to English or back, **Then** the interface updates immediately and keeps the
   chosen language after reopening.
2. **Given** the owner is in settings, **When** they select a time zone and save, **Then**
   the selected time zone is stored and shown again after reopening.
3. **Given** the owner opens settings in Phase 0, **When** the screen is shown, **Then**
   it offers language and time zone controls and does not show quiet-hours controls.

---

### Edge Cases

- Another Telegram account opens the bot, the workspace, or attempts direct access: it
  sees only its own workspace and never another account's clients or interactions, and
  a direct attempt does not reveal whether such data exists.
- A Telegram account opens the workspace for the first time: an empty workspace is
  created automatically.
- Telegram identity information is missing, invalid, or expired: access denied and no
  partial writes occur.
- Owner opens the workspace before creating any clients: empty state with a create action.
- Search matches nothing: empty state shown and the query remains editable.
- Search input contains mixed case, partial phone digits, Russian and English characters,
  or leading/trailing spaces: matching still works as expected.
- A search matches an archived client: the client appears in results marked as archived
  and can be opened.
- Two clients share the same name, phone number, or Telegram username: both are allowed
  and neither is silently merged or overwritten.
- The owner double-taps save or create: only one client or interaction is created and the
  action reflects a pending state while saving.
- A save fails due to an interruption or unavailable service: a clear error is shown, no
  success confirmation is displayed, and the owner can retry without data loss.
- Interaction text is whitespace-only or exceeds the allowed limit: rejected with a clear
  validation message and never silently truncated.
- An unknown or invalid stage value is submitted: the save is rejected with a clear
  validation message and nothing is changed.
- An interaction date is invalid or in the future: rejected with a clear validation
  message and no record is saved.
- Deleting an interaction: only that interaction is removed; the client and other
  interactions remain unchanged.
- Editing an interaction: the updated text, type, or date is shown in the history and
  persists after reopening.
- An invalid time zone is submitted in settings: rejected with a clear validation message
  and the previous value is kept.
- Deleting a client with many interactions: explicit confirmation is required, and all
  related interactions are removed with no orphaned records.
- Restoring an archived client: the client returns to the active list with its history
  intact.
- Editing a client that was deleted in another session: a clear message is shown and no
  partial data is written.
- A client base with hundreds of clients: the workspace remains usable and search stays
  responsive.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: System MUST treat every Telegram account as the owner of its own separate
  CRM workspace, with exactly one workspace per Telegram account.
- **FR-002**: System MUST isolate CRM data per Telegram account: a user MUST see and
  modify only their own clients and interactions and MUST NOT access another account's
  data on any surface, without revealing whether such data exists.
- **FR-003**: Owner MUST be able to open the CRM workspace from the bot in at most two
  taps.
- **FR-004**: Owner MUST be able to create a client with a required display name and
  optional Telegram username, phone number, source, stage, and tags.
- **FR-005**: System MUST allow multiple clients with identical names or contacts and
  MUST NOT silently merge or overwrite them.
- **FR-006**: Owner MUST be able to edit any client field.
- **FR-007**: Owner MUST be able to view the active client list showing at least name,
  primary contact, stage, and tags.
- **FR-008**: Owner MUST be able to search clients by partial name, phone number,
  Telegram username, tags, stage, and source across both active and archived clients;
  search MUST be case-insensitive, tolerate leading and trailing spaces, and mark
  archived clients in the results as archived.
- **FR-009**: Owner MUST be able to open a client card showing the client's profile and
  chronological interaction history.
- **FR-010**: Owner MUST be able to add an interaction of type note, call, message, or
  meeting with required text; the system MUST record the author automatically and
  default the occurred time to the current moment.
- **FR-011**: System MUST reject empty or oversized interaction text with a clear
  validation message and MUST NOT silently truncate the text.
- **FR-012**: Owner MUST be able to archive a client so it is hidden from the active list,
  view archived clients, and restore an archived client with its history intact.
- **FR-013**: Owner MUST be able to delete a client after explicit confirmation; deletion
  MUST also remove all interactions belonging to that client, leaving no orphaned records.
- **FR-014**: Owner MUST be able to view a workspace dashboard showing the number of
  active clients, and the "Today" section MUST display a clear empty state while
  reminders are not yet available.
- **FR-015**: Bot MUST respond to the `/today` command with a friendly placeholder message
  stating that reminders are not available yet and offering an action to open the
  workspace.
- **FR-016**: System MUST preserve all saved clients and interactions across reloads, new
  devices, and deployments, and MUST show a clear error without reporting success when a
  save fails.
- **FR-017**: System MUST show helpful empty states when no clients exist or a search
  returns no matches.
- **FR-018**: System MUST prevent duplicate client or interaction creation when the same
  create action is submitted more than once (for example, a double tap or a retry).
- **FR-019**: System MUST support Russian and English user interface languages and MUST
  allow the owner to switch the language; the selected language MUST persist across
  sessions and devices.
- **FR-020**: System MUST automatically create an empty workspace when a Telegram account
  opens the workspace for the first time.
- **FR-021**: System MUST present the client stage as a fixed set of six values — Lead,
  Contact, Meeting, Proposal, Won, Lost (Russian: лид, контакт, встреча, предложение,
  успех, отказ) — MUST accept tags as free-form text, and MUST accept source as
  free-form text.
- **FR-022**: Owner MUST be able to edit and delete an interaction and MUST be able to set
  or change the occurred date and time manually (defaulting to the current moment);
  invalid or future dates MUST be rejected with a clear validation message.
- **FR-023**: System MUST provide a settings screen where the owner can choose the
  interface language and time zone; both choices MUST persist across sessions and
  devices, and quiet-hours controls MUST NOT be shown in Phase 0.

### Key Entities _(include if feature involves data)_

- **Owner**: any Telegram account acting as the owner of its own isolated CRM workspace
  (one Telegram account = one owner); holds the access scope for their own data and the
  interface language, time zone, and quiet-hours preferences used by this and later
  features.
- **Client**: a person in the CRM with a display name, optional Telegram username or
  linked Telegram account (linking arrives in a later phase), phone number, free-form
  source, current stage from the fixed six-stage set, free-form tags, archive status,
  created and updated times, and reserved next-action time for reminders.
- **Interaction**: a record on a client's history with a type (note, call, message,
  meeting), text, occurred time (defaults to now, editable), author, and the client it
  belongs to; the owner can edit and delete interactions.
- **Settings**: per-owner preferences; Phase 0 exposes interface language and time zone
  on a settings screen, while quiet hours and digest remain reserved for later phases.
- **Consent**: a record that a client agreed to receive notifications, with grant and
  revoke times; it is created when client linking is introduced in a later phase.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A first-time owner can create a complete client card and see it in the
  active list within 60 seconds of opening the workspace.
- **SC-002**: Creating, editing, and saving a client or interaction shows visible
  confirmation within 2 seconds on a mobile connection of at least 1 Mbps.
- **SC-003**: With a base of 500 clients, search returns matching results within 1 second
  for at least 95% of queries.
- **SC-004**: In 100% of attempts by one Telegram account to access another account's
  clients or interactions, no CRM clients, interactions, or details are exposed.
- **SC-005**: 100% of saved clients and interactions remain available after reopening the
  application, switching devices, and redeploying.
- **SC-006**: After deleting a client, zero interactions belonging to that client remain
  accessible.
- **SC-007**: The owner reaches the workspace from the bot in at most two taps.
- **SC-008**: The dashboard's active client count matches the active list count in 100% of
  checks.
- **SC-009**: In usability checks with first-time owners, at least 90% create their first
  client without assistance.
- **SC-010**: A user can switch the interface language between Russian and English, and
  the chosen language persists after reopening the application on the same or another
  device.
- **SC-011**: The owner can correct an interaction or log a past interaction with a
  manually chosen date, and the updated history is shown immediately and persists after
  reopening.
- **SC-012**: The owner can set the time zone in settings, and the saved value persists
  after reopening the application.

## Assumptions

- **Affected project**: `smarCards_bot` (the workspace's Telegram Mini App and bot).
- **Variant**: personal CRM where every Telegram account is the owner of its own
  isolated workspace; data is never shared between accounts, and team roles or shared
  workspaces are out of scope for Phase 0.
- **Client creation**: in Phase 0 all clients are created manually by the owner of that
  workspace; client self-linking via invite, client-facing notifications, and booking
  are Phase 2.
- **Controlled vocabulary**: the stage list is fixed to the six Phase 0 values; custom
  stage lists and custom fields are out of scope.
- **Settings scope**: Phase 0 exposes interface language and time zone in settings;
  quiet hours and the daily digest are Phase 1 or later.
- **Out of scope for Phase 0**: reminders, meetings, pipeline analytics, automation, and
  client self-service; only the placeholders described above are included.
- **Owner setup**: no preconfigured owner account exists; any Telegram account becomes the
  owner of its own empty workspace on first open.
- **Language**: the interface is available in Russian and English, switchable by the
  owner, with Russian as the default; the choice is stored in the owner's settings.
- **Devices**: mobile-first, usable in Telegram mobile, desktop, and web clients.
- **Data retention**: no automatic expiry in Phase 0; data remains until the owner
  archives or deletes it (retention policy is tracked as an open question in the roadmap).
- **Limits**: interaction text is limited to 4,000 characters; the workspace is expected
  to stay usable with hundreds of clients.
- **Identity**: Telegram is the identity provider; no separate login or password is used.
