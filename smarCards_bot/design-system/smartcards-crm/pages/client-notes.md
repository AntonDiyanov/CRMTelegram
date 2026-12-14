# Page Override — Client card & notes composer

> Overrides `design-system/smartcards-crm/MASTER.md` for the Variant C client card, timeline, composer sheet, and note actions.
> Preview: `docs/design-preview.html` (interactive prototype).
> Full UX spec: `docs/design-notes-interaction.md`.

## Layout

- **Client card** (`/clients/:id`): profile header card → quick note trigger → timeline toolbar (count, search toggle, filter chips) → day-grouped timeline → next-action card.
- **Root navigation:** tabs `Клиенты | Сегодня` only on root screens. Nested client card uses native `BackButton`.
- **Native buttons:**
  - Client card: Secondary `Заметка` → open composer; Main `Напоминание`.
  - Composer open: Secondary `Отмена`; Main `Сохранить заметку` / `Сохранить изменения`.
  - Root clients: Main `+ Новый клиент`.

## Notes timeline

- Newest interaction first; grouped by local day (`Сегодня`, `Вчера`, then formatted date) using owner timezone.
- `note` bubbles right-aligned and accent-tinted; `call`, `message`, `meeting` left-aligned neutral.
- Each bubble: icon + type label, text, time, and a 44 px «…» actions button.
- Long note (> ~180–220 chars) clamps to 4 lines with «Показать полностью» / «Свернуть».
- Empty timeline: short prompt + CTA to write the first note.
- Filtered empty: clear message + «Сбросить фильтры».

## Quick note trigger

- A 44 px row below the profile: icon + «Написать заметку…».
- Opens the composer in one tap; no intermediate screen.
- Archived client: composer remains available but shows an archive notice; destructive actions still confirmed.

## Composer bottom sheet

- Title: `Новая заметка` or `Редактировать заметку`; optional client name subtitle.
- Type chips (single-select, icon + label): `Заметка`, `Звонок`, `Сообщение`, `Встреча`. Haptic `selectionChanged` only when changed.
- Textarea: autofocus, `maxlength=4000`, 4+ rows, char counter near the limit, inline error if empty.
- Time: segmented `Сейчас | Указать время`. Default `Сейчас`. Custom datetime cannot be in the future; inline error otherwise.
- Draft: new notes are saved per client while typing; closing with text keeps the draft and shows `Черновик сохранён`; reopening restores it with `Черновик восстановлен`. Draft is cleared after successful save.
- Save: disabled when text is empty or while saving; native progress; success → haptic + toast + new bubble highlighted; failure → keep text, show inline error and retry path.
- Cancel/scrim/Escape: closes sheet; non-empty new note keeps draft; edited existing note with changes asks for confirmation.

## Note actions

- Tapping «…» opens an action sheet with the note preview and:
  - `Редактировать` → opens the composer prefilled (same type/text/time).
  - `Копировать текст` → copies text, toast `Текст скопирован`.
  - `Удалить` → confirm state `Удалить заметку?` with `Отмена` / `Удалить`.
- Do not use tiny always-visible edit/delete icons in bubbles.
- Focus moves into the sheet, Escape/Back closes topmost layer, focus returns to the trigger.

## Search and filters

- A search toggle in the timeline toolbar reveals a field `Поиск по заметкам…` filtering by note text and type label.
- Type chips: `Все`, `Заметки`, `Звонки`, `Сообщения`, `Встречи`.
- Filtering is client-side over the loaded `getClient` interactions; count updates; active filter works together with search.
- No results state provides a one-tap reset.

## States to design and test

| State | Behaviour |
|---|---|
| Empty | Prompt + CTA to add first note |
| Draft restored | Notice in composer, text restored, save enabled |
| Saving | Main button loading/disabled, cancel disabled |
| Save error | Text preserved, inline error/alert, retry available |
| Validation | Empty text / future date inline under field, focus to field |
| Long note | 4-line clamp + expand/collapse |
| No filter results | Message + reset filters |
| Deleted note | Confirm first, then toast; list updates |

## Implementation hooks

- Existing endpoints: `getClient`, `createInteraction`, `updateInteraction`, `deleteInteraction` require no API changes for this scope.
- `InteractionType` remains `note | call | message | meeting`.
- Draft storage: client-side per client id (session/local storage) — clear on save/delete.
- Native: use `MainButton`, `SecondaryButton` (fallback for < 7.10), `BackButton`, `HapticFeedback`, `showConfirm`, `enableClosingConfirmation` on dirty composer.
- Accessibility: dialog roles, labels, focus trap, Escape, aria-live for char counter/errors/toasts, reduced motion.
