# Feature Specification: Call Reminders ("Call back in N days") — Phase 1

**Feature Branch**: `002-call-reminders`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "Phase 1 — Напоминания «позвонить через N дней» (Phase 1 of the smarCards_bot CRM roadmap: owner reminders to call or follow up with a client after N days, delivered through the Telegram bot and Mini App)."

## Clarifications

### Session 2026-12-14

- Q: Как система должна определять часовой пояс владельца при первом открытии приложения? → A: По умолчанию всегда используется UTC, пока владелец вручную не выберет часовой пояс в настройках.
- Q: Что должно происходить с активными (ещё не сработавшими) напоминаниями при архивации клиента? → A: Оставлять напоминания активными и продолжать их доставлять, пока владелец сам их не закроет или не удалит.
- Q: Должен ли владелец в Phase 1 выбирать вид напоминания, или все напоминания этого этапа будут только «позвонить»? → A: В интерфейсе доступен выбор вида из фиксированного набора: звонок, сообщение, встреча, другое; по умолчанию «звонок».
- Q: Нужен ли на дашборде отдельный раздел со всеми будущими напоминаниями, кроме разделов «Сегодня» и «Просрочено»? → A: Только «Сегодня» и «Просрочено» на дашборде; будущие напоминания видны на карточке клиента, без отдельного списка.
- Q: Должны ли тихие часы быть включены по умолчанию у нового владельца? → A: Тихие часы включены по умолчанию, окно 23:00–07:00 по местному времени владельца; владелец может изменить или отключить.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Set a "call back in N days" reminder from a client card (Priority: P1)

The owner is on a client card and wants to be reminded to call this client later. They pick a
quick preset — 1, 3, 7, 14, or 30 days — or choose a custom date and time, optionally add a
short title, and save the reminder. The reminder appears on the client card and in the
owner's reminder lists.

**Why this priority**: Creating a reminder is the entry point of the whole phase; without it
nothing else in the feature can happen.

**Independent Test**: Open a client card, create a reminder with the "3 days" preset, confirm
it is listed with the expected due time, then create another with a custom date and time and
confirm both persist after reopening the application.

**Acceptance Scenarios**:

1. **Given** an open client card, **When** the owner selects the "7 days" preset and saves,
   **Then** a reminder is created for that client due 7 days from the current moment,
   shown on the client card and in the dashboard lists at the right local time when due.
2. **Given** an open client card, **When** the owner picks a custom future date and time and
   saves, **Then** the reminder is created with exactly that due moment.
3. **Given** the owner leaves the reminder title empty, **When** they save, **Then** the
   reminder is saved with a default title that identifies the client (for example,
   "Call <client name>").
4. **Given** the owner picks a custom date/time in the past, **When** they try to save,
   **Then** the save is rejected with a clear validation message and no reminder is created.
5. **Given** the save fails, **When** the owner retries or reopens the card, **Then** no
   partially saved reminder exists and the error is shown instead of a false success.
6. **Given** the owner creates a reminder with a chosen kind (call, message, meeting, or
   other), **When** the notification is delivered, **Then** it reflects the chosen kind;
   when no kind is chosen, the reminder is treated as a call.

---

### User Story 2 - Receive the reminder in Telegram at the right time (Priority: P1)

When a reminder becomes due, the owner receives a Telegram message from the bot identifying
the client and the reminder, with action buttons: "Done", "Snooze" (1 day, 3 days, 1 week),
and "Open card". The message arrives according to the owner's time zone and never during
their configured quiet hours. A reminder is delivered only once per due occurrence, even if
delivery is retried or processed several times.

**Why this priority**: Delivery is the core value of the phase — the owner must not forget
the next touch; duplicate or mistimed messages erode trust immediately.

**Independent Test**: Create a reminder due in a few minutes, wait for the notification, and
confirm it arrives once with all buttons; press "Done" and confirm it stops reappearing.

**Acceptance Scenarios**:

1. **Given** a pending reminder becomes due outside quiet hours, **When** the due time
   arrives, **Then** the owner receives one Telegram message with the client name, reminder
   title, and "Done", "Snooze (1 day / 3 days / 1 week)", and "Open card" actions.
2. **Given** the same reminder and due occurrence are processed more than once, **When**
   the reminder was already notified, **Then** no second message is sent.
3. **Given** a reminder becomes due during the owner's quiet hours, **When** the quiet
   period is active, **Then** no message is sent during quiet hours and the reminder is
   delivered shortly after quiet hours end.
4. **Given** the owner presses "Done" in the notification, **When** the action is processed,
   **Then** the reminder is marked done with the completion time and disappears from the
   active lists.
5. **Given** the owner presses "Snooze 3 days", **When** the action is processed, **Then**
   the reminder is rescheduled 3 days from that moment, becomes pending again, and is
   delivered once more when the new due time arrives.
6. **Given** the owner presses the same notification button twice (double tap or retry),
   **When** both actions arrive, **Then** the reminder changes state only once and no error
   or duplicate change is shown.
7. **Given** the owner presses "Open card", **When** the action is processed, **Then** the
   client card opens in the Mini App.

---

### User Story 3 - See Today and Overdue reminders and act on them in the Mini App (Priority: P2)

The owner opens the Mini App dashboard to see what needs attention today and which
reminders are overdue. From the list they can complete, snooze, reschedule, or delete a
reminder, and the dashboard no longer shows the Phase 0 "reminders not available yet"
placeholder.

**Why this priority**: The bot message covers the moment of delivery; the in-app list gives
the owner a reliable overview between notifications and a recovery path if a message was
missed.

**Independent Test**: With reminders due today, overdue, and in the future, open the
dashboard and confirm each appears in the correct section; complete one, snooze another, and
reschedule a third, then reopen and confirm the new states persist.

**Acceptance Scenarios**:

1. **Given** the owner has reminders due today and reminders past due that are not completed,
   **When** they open the dashboard, **Then** today's reminders appear under "Today" and past
   due reminders appear under "Overdue", each with client name, title, and local due time.
2. **Given** an overdue reminder, **When** the owner views the dashboard, **Then** the
   dashboard shows a visible overdue indicator and count.
3. **Given** a reminder in the list, **When** the owner marks it done, snoozes it, changes
   its due date/time, or deletes it, **Then** the list updates immediately and the change
   persists after reopening the application.
4. **Given** the owner has no reminders for today, **When** they open the "Today" section,
   **Then** a clear empty state is shown.
5. **Given** the owner sends the `/today` command to the bot, **When** the bot responds,
   **Then** the bot lists the owner's today and overdue reminders (or a clear empty state)
   and offers an action to open the workspace, replacing the Phase 0 placeholder.

---

### User Story 4 - Configure time zone and quiet hours (Priority: P2)

The owner sets their time zone and can adjust quiet hours, which are enabled by default
(23:00–07:00 local time), in settings. Reminder times are shown and evaluated in that time
zone, and reminders that become due during quiet hours are held until quiet hours end.

**Why this priority**: Correct time zone and quiet hours are required for reminders to fire
at a sensible local time; the roadmap explicitly includes them in Phase 1.

**Independent Test**: Set a time zone and a quiet-hours window, view a reminder's due time,
and confirm it is shown in local time; create a reminder due inside quiet hours and confirm
no message arrives until the window ends.

**Acceptance Scenarios**:

1. **Given** the owner selects a time zone in settings, **When** they save, **Then** all
   reminder due times are displayed in that time zone and the setting persists across
   sessions and devices.
2. **Given** the owner has quiet hours enabled with a start and end local time (by default
   23:00–07:00), **When** they save, **Then** reminders becoming due within that window are
   not delivered until the window ends.
3. **Given** quiet hours are disabled by the owner, **When** a reminder becomes due at any
   local time, **Then** it is delivered without waiting.
4. **Given** the owner has not set a time zone, **When** reminders are displayed or
   delivered, **Then** UTC is used and settings prompts the owner to choose a time zone.

---

### Edge Cases

- A reminder becomes due while the service is unavailable or while the owner is offline;
  when processing resumes outside quiet hours, the owner still receives the reminder once
  and it appears as overdue in the app until handled.
- Quiet hours span midnight (for example, 22:00–08:00): the reminder is held until the local
  end time (08:00) on the correct day.
- The owner's time zone changes after a reminder was created: due moments remain fixed in
  absolute time and are shown in the new time zone; "Today" is computed in the new local day.
- Daylight-saving transitions create a non-existent or duplicated local time; reminders
  remain due at their absolute moment and are not delivered twice or skipped.
- A reminder is completed or deleted in the app just before its notification is sent: no
  notification is sent for a completed, cancelled, or deleted reminder.
- A reminder is delivered and then the owner changes its due time: the new due occurrence is
  delivered when it arrives; the earlier occurrence is not delivered again.
- A snooze or Done button is pressed on an old message after the reminder was already
  handled or rescheduled: the action is acknowledged idempotently and does not overwrite the
  newer state.
- The owner deletes or archives the client that owns pending reminders: deleting the client
  removes all its reminders; archiving the client does not affect its reminders — they
  remain active and are delivered as usual until the owner handles or deletes them.
- Multiple reminders for the same client or the same due time all deliver independently;
  they are never merged.
- The bot delivery hit a rate limit or temporary failure: the reminder is retried later
  without creating duplicate notifications.
- A reminder title exceeds the allowed length: the save is rejected with a clear validation
  message and the text is not silently truncated.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: Owner MUST be able to create a reminder on any of their active clients with a
  due date and time, an optional title, and a kind chosen from the fixed set — call, message,
  meeting, other — defaulting to call.
- **FR-002**: System MUST offer quick due-time presets of 1, 3, 7, 14, and 30 days from the
  current moment and a custom date/time option.
- **FR-003**: System MUST reject a custom due time in the past with a clear validation
  message and MUST NOT create the reminder.
- **FR-004**: System MUST default an empty reminder title to a title identifying the client
  (for example, "Call <client name>") and MUST reject oversized titles instead of truncating.
- **FR-005**: Owner MUST be able to edit a reminder's title, kind, and due date/time, and
  delete a reminder.
- **FR-006**: System MUST track reminder state: pending, notified, snoozed, done, cancelled;
  a reminder in the snoozed state is scheduled for a new due time and becomes deliverable
  for delivery at that time (claimed by the delivery task like a pending reminder).
- **FR-007**: System MUST deliver a reminder to its owner as a Telegram bot message when it
  becomes due, including client name, reminder title, and actions "Done", "Snooze (1 day)",
  "Snooze (3 days)", "Snooze (1 week)", and "Open card".
- **FR-008**: System MUST deliver each reminder at most once per due occurrence; repeated
  processing, retries, or overlapping runs MUST NOT send duplicate notifications.
- **FR-009**: System MUST NOT deliver a reminder that is done, cancelled, or deleted before
  delivery.
- **FR-010**: "Done" MUST mark the reminder done with the completion time and remove it
  from active lists and future delivery.
- **FR-011**: "Snooze" MUST reschedule the reminder relative to the action moment (1 day,
  3 days, or 1 week), set its status to snoozed (deliverable like pending), and deliver it
  again at the new due time.
- **FR-012**: Notification button actions MUST be idempotent: pressing the same button more
  than once, or acting on a stale message, MUST change state at most once and MUST NOT
  overwrite a newer state.
- **FR-013**: "Open card" MUST open the client card associated with the reminder in the Mini
  App.
- **FR-014**: Mini App MUST show "Today" (reminders due within the owner's current local
  day) and "Overdue" (uncompleted reminders whose due moment has passed) sections, each with
  client name, title, and local due time; the dashboard MUST show an overdue indicator and
  count.
- **FR-015**: Owner MUST be able to complete, snooze, reschedule, and delete a reminder from
  the Mini App, with the list updating immediately and changes persisting after reopening.
- **FR-016**: Owner MUST be able to edit and delete reminders from the client card, and a
  client card MUST show its active reminders.
- **FR-017**: System MUST show a clear empty state when there are no reminders for today.
- **FR-018**: The bot `/today` command MUST return the owner's today and overdue reminders
  (or a clear empty state) and an action to open the workspace, replacing the Phase 0
  placeholder.
- **FR-019**: System MUST evaluate and display all reminder times in the owner's configured
  time zone, including correct handling of day boundaries, midnight-crossing quiet hours,
  and daylight-saving transitions; if no time zone is set, UTC MUST be used with a prompt to
  choose one.
- **FR-020**: Settings MUST provide quiet-hours start and end times in the owner's local
  time zone, enabled by default with the window 23:00–07:00 local time; the owner MUST be
  able to change the window or disable quiet hours, and both time zone and quiet hours MUST
  persist across sessions and devices.
- **FR-021**: When an owner has quiet hours enabled, reminders whose due moment falls inside
  the quiet window MUST NOT be delivered during that window and MUST be delivered after the
  window ends (subject to no later changes to the reminder).
- **FR-022**: Reminders that become due while processing is unavailable MUST be delivered on
  the next processing opportunity outside quiet hours, caught up rather than lost, and MUST
  appear as overdue until handled.
- **FR-023**: Temporary delivery failures and rate limiting MUST be retried later without
  creating duplicates or losing the reminder.
- **FR-024**: Reminders MUST be visible and actionable only to their owner; another Telegram
  account MUST NOT view, change, or infer the existence of another owner's reminders.
- **FR-025**: System MUST prevent duplicate reminder creation when the same create action is
  submitted more than once (double tap or retry).
- **FR-026**: System MUST preserve all reminders, states, and settings across reloads, new
  devices, and deployments, and MUST show a clear error without reporting success when a
  save or action fails.
- **FR-027**: Deleting a client MUST remove all reminders belonging to that client; archiving
  a client MUST NOT cancel, hide, or reschedule its reminders — they remain active, are
  listed, and are delivered until the owner completes, snoozes, or deletes them.
- **FR-028**: Reminder recurrence MUST be reserved for a later phase; Phase 1 MUST NOT offer
  recurring-reminder creation and MUST treat every reminder as one-off.
- **FR-029**: Completing a reminder MUST NOT automatically create an interaction note unless
  the owner does so explicitly.

### Key Entities _(include if feature involves data)_

- **Reminder**: a scheduled follow-up for a client, owned by one owner; has a client
  reference, owner reference, kind (call, message, meeting, other), title, due moment in
  absolute time, status (pending, notified, snoozed, done, cancelled), optional recurrence
  reserved for a later phase, notified moment, done moment, and created/updated times.
- **Owner settings (extended)**: the owner's time zone (already present from Phase 0) is used
  for all reminder evaluation and display, extended with quiet-hours enabled flag and local
  start/end times.
- **Client (existing)**: reminders belong to a client; deleting a client removes its
  reminders, while archiving a client leaves its reminders active and deliverable.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A first-time owner can create a reminder from a client card using a preset in
  under 30 seconds.
- **SC-002**: At least 95% of reminders that become due outside quiet hours are delivered to
  the owner within 5 minutes of the due time.
- **SC-003**: Across repeated processing, retries, and overlapping runs, 0% of reminders
  produce a duplicate notification for the same due occurrence.
- **SC-004**: 0% of reminder notifications are delivered inside an enabled quiet-hours
  window.
- **SC-005**: Reminders due during quiet hours are delivered within 5 minutes after the
  quiet window ends in at least 95% of cases.
- **SC-006**: The "Today" and "Overdue" lists and the dashboard overdue count match the
  stored reminder state in 100% of checks.
- **SC-007**: In 100% of double-tap and stale-button checks, the reminder's state changes at
  most once and matches the most recent valid action.
- **SC-008**: Reminder due times and day boundaries are correct for owners in time zones
  spanning UTC-12 to UTC+14, including daylight-saving transitions, in 100% of checked
  cases.
- **SC-009**: 100% of saved reminders, states, and quiet-hour settings remain available after
  reopening the application, switching devices, and redeploying.
- **SC-010**: In 100% of attempts by one Telegram account to access another account's
  reminders, no reminder or client details are exposed.
- **SC-011**: In 100% of checks after deleting a client, zero of its reminders remain
  accessible and none are delivered; after archiving, its reminders continue to be listed
  and delivered as usual in 100% of checks.
- **SC-012**: The bot `/today` command returns the owner's current today and overdue
  reminders matching the app lists in 100% of checks.

## Assumptions

- **Affected project**: `smarCards_bot`; this feature builds on Phase 0 (`001-crm-clients-foundation`)
  and assumes clients, the settings screen, and the per-owner workspace already exist.
- **Scope boundary**: this phase delivers reminders to the owner only; client-facing
  reminders, meetings, and the client contour are Phase 2, recurring reminders and the
  morning digest are Phase 4.
- **Presets**: the roadmap's 1/3/7/14/30-day presets are available in the client card, plus a
  custom date/time picker; snooze actions use 1 day, 3 days, and 1 week from the action
  moment.
- **Quiet hours default**: quiet hours are enabled by default for a new owner with the local
  window 23:00–07:00 and can be changed or disabled in settings; when enabled they are a
  local start/end window that may cross midnight. Holding a reminder means no notification
  during the window, delivered after it ends, not cancellation.
- **Default time zone**: if the owner has not chosen a time zone, UTC is used and settings
  prompts them to select one.
- **Time handling**: due moments are absolute; changing the owner's time zone changes display
  and "Today" boundaries but not already-scheduled absolute due moments.
- **Completion semantics**: marking a reminder done does not automatically log an interaction;
  the owner can log one separately on the client card.
- **Archiving and deletion**: deleting a client removes all its reminders (consistent with
  Phase 0's no-orphan rule); archiving a client does not affect its reminders, which remain
  active and are delivered until the owner handles them.
- **Reminder kind**: fixed set call, message, meeting, other, defaulting to call; Phase 1
  focuses on "call back in N days" but kind is stored for later phases.
- **Recurrence**: the recurrence field is reserved and not configurable in Phase 1.
- **Dashboard scope**: the dashboard shows only the "Today" and "Overdue" sections; future
  reminders are viewed on their client's card, and no separate "Upcoming" or "All reminders"
  screen is included in Phase 1.
- **Limits**: a reminder title is trimmed and limited to 200 characters (see
  `data-model.md` Reminder.title); empty input gets a localized default on create, and
  oversized input is rejected, never truncated.
- **Devices and language**: reminders work in Telegram mobile, desktop, and web clients and
  follow the owner's chosen interface language (Russian or English).
