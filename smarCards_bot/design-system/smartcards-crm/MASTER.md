# Design System Master File — SmartCards CRM

> **Project:** `smarCards_bot` — personal CRM inside Telegram Mini App
> **Selected UX direction:** Variant C — «Список как чаты» (Chat-list CRM)
> **Scope of this file:** global visual and interaction rules.
> **Page overrides:** check `design-system/smartcards-crm/pages/[page-name].md` first.

---

## Sources and constraints

This system was assembled with the `ui-ux-pro-max` skill and then **verified against the project's own decisions** in `docs/design-variants.md`, `roadmap.md`, and `vite-project/app/assets/css/main.css`.

Applied skill findings:

- **Flat Design / Minimalism & Swiss Style** — clean geometry, high contrast, typography-first, no decorative effects.
- **Micro-interactions** — 50–150 ms feedback, pressed states, haptics, clear success/error states.
- **UX rules** — inline validation, visible focus, accessible labels, keyboard-friendly overlays, focus not obscured by sticky bars, reduced motion.

Project constraints override generic palette/font suggestions:

- Telegram Mini App must look **native to Telegram**: system font stack, no decorative web fonts.
- Existing brand accent is **green** (Nuxt UI `primary: green`, `--ui-color-green-*`), not blue/teal.
- Flat surfaces with restrained shadows; no gradients, glassmorphism, 3D, or heavy ornament.
- Mobile-first: 320–430 px, touch targets ≥ 44 px, safe areas respected.
- Icons are **Lucide only** (`i-lucide-*` / inline SVG), never emojis as structural icons.

---

## Color tokens

Define once and map per theme. Never hard-code per-screen hex values.

### Light

| Role                         | Value                                    | Notes                               |
| ---------------------------- | ---------------------------------------- | ----------------------------------- |
| Background / muted canvas    | `var(--ui-bg-muted)` (`#f4f4f5` neutral) | App shell                           |
| Surface / card               | `var(--ui-bg)` (`#ffffff`)               | Lists, bubbles, sheets              |
| Elevated surface             | `var(--ui-bg-elevated)`                  | Tabs track, secondary buttons       |
| Primary / accent             | `#00a155` (`green-600`)                  | Brand, active states                |
| Accent strong (text on tint) | `#047857` (`green-700`)                  | Safe 4.5:1 on light tints           |
| Accent fill (button)         | `#047857` (`green-700`)                  | White text ≥ 4.5:1                  |
| Accent soft background       | `#ecfdf5` (`green-50`)                   | Selected note bubble, positive tile |
| Accent border                | `#a7f3d0` (`green-200`)                  | Tinted cards                        |
| Text primary                 | `#111827` / neutral-950                  | Headings, names                     |
| Text muted                   | neutral-600 (`#52525b`+)                 | Secondary metadata, ≥ 4.5:1         |
| Text dimmed                  | neutral-500                              | Only large or decorative text       |
| Border                       | neutral-200 (`#e5e7eb`)                  | Dividers, card outlines             |
| Danger                       | `#dc2626`                                | Delete, overdue, errors             |
| Danger soft                  | `#fef2f2` / border `#fecaca`             | Error alerts, overdue badge         |
| Warning                      | `#b45309`                                | Archived, caution                   |
| Warning soft                 | `#fffbeb` / border `#fde68a`             | Warnings                            |

### Dark

| Role                   | Value                                                  | Notes                           |
| ---------------------- | ------------------------------------------------------ | ------------------------------- |
| Background             | `neutral-950` (`#09090b`) / muted mix                  | Telegram dark shell             |
| Surface                | `neutral-900` (`#18181b`)                              | Cards, sheets, bubbles          |
| Elevated surface       | `neutral-800`                                          | Tabs track, secondary buttons   |
| Text primary           | `neutral-50` (`#fafafa`)                               | ≥ 4.5:1 on surface              |
| Text muted             | `neutral-400` (`#a1a1aa`)                              | ≥ 4.5:1 on neutral-900          |
| Accent strong (text)   | `#6ee7b7` (`green-300`)                                | On tinted/dark surfaces         |
| Accent fill            | `#047857` or bright `#10b981` with dark text `#052e16` | Check contrast per usage        |
| Accent soft background | `color-mix(in oklab, #10b981 18%, var(--ui-bg))`       | Note bubble tint                |
| Border                 | `neutral-800` (`#27272a`)                              | Visible separators in dark mode |
| Danger                 | `#f87171`                                              | Error text/icons in dark        |
| Warning                | `#fcd34d`                                              | Warning text in dark            |

### Contrast rules

- Normal text ≥ 4.5:1 in **both** themes; large text ≥ 3:1.
- Meaningful icons and control boundaries ≥ 3:1.
- Never use color as the only signal: pair stage/status with a label or icon.
- Modal/sheet scrim must isolate the sheet from the real background behind it.

---

## Typography

- **Family:** system Telegram stack — `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`.
- **Mono (rare):** `"JetBrains Mono", monospace` only for technical values.
- No external font imports in the Mini App.

| Role                         | Size     | Weight  | Line height |
| ---------------------------- | -------- | ------- | ----------- |
| Screen title (native header) | 15–16 px | 700     | 1.25        |
| Profile / client name        | 19–20 px | 650–700 | 1.25        |
| Section heading              | 14–15 px | 650     | 1.35        |
| List title                   | 14–15 px | 600     | 1.35        |
| Body / note text             | 14 px    | 400     | 1.45–1.5    |
| Metadata                     | 12 px    | 500     | 1.35        |
| Tiny label / time            | 10–11 px | 500–600 | 1.3         |
| Badge                        | 10–11 px | 650     | 1.2         |

Long note text is clamped to 4 lines in the timeline with an explicit «Показать полностью» control.

---

## Spacing, radii, depth, motion

- **Spacing rhythm:** 4 / 8 / 12 / 16 / 24 / 32 px. Card padding 12–16 px, screen padding 12–16 px, list row 10–12 px vertical.
- **Radii:** controls 10–12 px; cards 16 px; bubbles 16 px with a 6 px speech-side corner; bottom sheet 20 px top corners; pills 999 px.
- **Depth:** use the existing `--crm-shadow-sm / md / lg` tokens sparingly. Flat Design priority: borders and tonal surfaces first, shadow only to separate layers (sheet, sticky bar, primary surface).
- **Motion:**
  - micro feedback 50–150 ms;
  - sheet enter 180–220 ms ease-out;
  - layout/color transitions 150–200 ms;
  - list stagger optional 20–40 ms only for short lists;
  - `prefers-reduced-motion: reduce` disables transforms/animations and renders final state.
- **Touch targets:** ≥ 44 px. Visual chips may be compact, but their hit area must expand to 44 px. Bottom actions 44–48 px.

---

## Core components

### Tabs (root navigation)

- Segmented control at the top: `Клиенты | Сегодня`; default `Клиенты`.
- Height 38–40 px, pill/rounded track, active segment uses surface + subtle shadow.
- Root tabs are hidden on nested screens; nested screens use native BackButton.

### Chat-list row (client)

- Avatar 40 px with initials, 2 px surface border and tinted background.
- Body: name (600), last interaction preview (`Тип: текст`), stage badge.
- Meta right: due time, overdue badge (`! +2д`), or last activity date.
- Whole row is a single button with 44 px+ height; pressed state uses tonal overlay, no layout shift.

### Search and filter chips

- Search is the first element in the list; clear button appears when non-empty.
- Chips are horizontal, wrapping, single-select; selected chip uses accent tint + border, not color alone (also bold/active state).
- Haptic `selectionChanged` on filter change (only when value actually changes).

### Timeline bubble

- Day separator with a centered label (`Сегодня`, `Вчера`, date).
- `note` (user-authored) → right-aligned, accent-tinted bubble.
- `call` / `message` / `meeting` → left-aligned, neutral surface bubble.
- Bubble header: type icon + type label; actions behind a 44 px «…» button.
- Note body preserves line breaks; long text clamps to 4 lines with expand control.
- Time in the bottom-right corner, 10–11 px muted.

### Bottom sheet / composer

- Slides from bottom inside the screen area; scrim covers content; native MainButton/SecondaryButton stay available in Telegram.
- Autofocus on the text field, appropriate keyboard (`enterkeyhint`, `inputmode`).
- Type selection is a row of icon chips, not a select dropdown.
- Time defaults to «Сейчас»; «Указать время» reveals a datetime input (past only).
- Save is disabled while empty or saving; loading state uses native progress/spinner; errors are inline and announced.
- Closing with a non-empty new note preserves a draft per client; reopening restores it with a clear notice.
- Destructive actions always confirm (`showConfirm` natively).

### Action sheet

- Opened from a bubble's «…» control; lists `Редактировать`, `Копировать текст`, `Удалить`.
- Delete opens an explicit confirm state; cancel returns to actions.
- Focus moves into the sheet, Escape/Back closes it, focus returns to the trigger.

---

## Notes interaction rules (summary)

1. **One-tap capture** from the client card (`Заметка` / «Написать заметку…») and from any client in context.
2. **Minimal friction:** type chips, text first, time defaults to now.
3. **Never lose text:** draft per client; confirm when closing an edited note with changes.
4. **Readable history:** newest first, grouped by day, type clearly labelled, long notes collapsible.
5. **Safe editing:** actions under «…», delete confirmed, copy available.
6. **Findability:** filter by type and search inside the client timeline.
7. **Clear feedback:** saving → success/error haptic + toast; failed save keeps the text and shows a retry path.

Detailed spec: `docs/design-notes-interaction.md`.

---

## Accessibility and QA checklist

- [ ] System font, no external decorative fonts.
- [ ] All interactive controls ≥ 44 px hit area, visible pressed and focus states.
- [ ] Labels associated with inputs; no placeholder-only labels.
- [ ] Inline validation; errors linked/announced; focus moves to the first invalid field.
- [ ] Sheets/dialogs use `role="dialog"`/`alertdialog`, `aria-modal`, labelled title, focus trap, Escape/Back close.
- [ ] Decorative icons `aria-hidden="true"`; icon-only controls have accessible names.
- [ ] Color is never the sole indicator (stage, overdue, selected filters also have text/icon/shape).
- [ ] Light and dark themes verified independently for 4.5:1 text contrast.
- [ ] Safe areas via `--tg-safe-area-inset-*` / `--tg-content-safe-area-inset-*`; scroll content not hidden behind bars.
- [ ] Reduced motion supported; no layout-shifting hover/press transforms.
- [ ] No emojis as icons; Lucide icon family only.
- [ ] Works 320–430 px and with the on-screen keyboard open.

## Anti-patterns

- ❌ Blue/teal palette or serif fonts from generic templates — this product is Telegram-native green.
- ❌ Dropdown select for the note type on mobile.
- ❌ Tiny always-visible edit/delete icons inside bubbles.
- ❌ Losing typed note text when closing the composer.
- ❌ Hidden gestures as the only way to edit/delete.
- ❌ Auto-focusing or auto-opening the composer without a user action.
- ❌ Hiding content behind fixed bars or covering focused controls.
- ❌ Emojis in structural UI, heavy gradients, glassmorphism, 3D.
