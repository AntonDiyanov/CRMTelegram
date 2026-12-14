# Quickstart Validation Guide: CRM Foundation and Client Management (Phase 0)

**Feature**: `specs/001-crm-clients-foundation` | **Date**: 2026-12-14

This guide lists runnable checks that prove Phase 0 works end to end. Contracts are in
[`contracts/endpoints.md`](./contracts/endpoints.md) and [`contracts/bot.md`](./contracts/bot.md);
field rules and entities are in [`data-model.md`](./data-model.md).

> `npx tgcloud run` executes the **local** module on the platform with real side effects:
> endpoints read and write the real bot database, and `handlers/message` sends a real
> Telegram message. Use a test Telegram account and your own chat id for bot checks.

## Prerequisites

Run commands from `smarCards_bot` (the feature project) unless a step says otherwise.

```bash
cd smarCards_bot
npm install                                            # @tgcloud/cli + local pnpm
./node_modules/.bin/pnpm --dir vite-project install    # frontend dependencies
npx tgcloud status                                     # linked bot, local state known
```

All endpoint commands below run with `--ctx` providing the verified Telegram user. Use two
different ids (for example `101` and `202`) to check isolation.

## 1. Workspace bootstrap and isolation

**FR-001, FR-002, FR-014, FR-020; SC-004, SC-008**

```bash
npx tgcloud run endpoints/getWorkspace '{}' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected: owner `tgId` is `101`; settings default to `language: "ru"`, `timezone: "UTC"`;
`dashboard.activeClients` is `0`; `todayAvailable` is `false` and `today` is `[]`. Running
it a second time still returns one workspace.

Then run the same command with user `202` and confirm `dashboard.activeClients` is `0` even
after user `101` has created clients (repeat after step 2).

## 2. Create, edit, and duplicate-safe client creation

**FR-004, FR-005, FR-006, FR-016, FR-018, FR-021; SC-001, SC-002**

Create (use a fresh UUID for each scenario):

```bash
npx tgcloud run endpoints/createClient '{ id: "11111111-1111-4111-8111-111111111111", name: "Иван Петров", tgUsername: "@ivan", phone: "+7 999 123-45-67", source: "Telegram", stage: "lead", tags: ["vip", "Москва"] }' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected: `result.client` with the given values, `archived: false`, timestamps set.

Run the exact same command again: expected the same client, and `listClients` below still
reports `total: 1` (idempotent create).

Validation and conflicts:

- Empty/whitespace name → `ENDPOINT_ERROR`, `code: "VALIDATION_ERROR"`, `field: "name"`.
- `stage: "unknown"` → `VALIDATION_ERROR`, `field: "stage"`.
- Same name/phone as an existing client with a new id → succeeds; both clients exist
  (FR-005).

Update:

```bash
npx tgcloud run endpoints/updateClient '{ id: "11111111-1111-4111-8111-111111111111", stage: "meeting", tags: ["vip"] }' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected: `stage` is `meeting`, `tags` is `["vip"]`, other fields unchanged, `updatedAt`
advanced. Updating an unknown id → `NOT_FOUND` (no record created).

## 3. List and search

**FR-007, FR-008, FR-017; SC-003**

```bash
npx tgcloud run endpoints/listClients '{}' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/listClients '{ query: "иван" }' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/listClients '{ query: "встреча" }' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/listClients '{ query: "vip" }' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected:

- Default view returns the active list with `archived` flag, `total`, and `truncated`.
- Lowercase and mixed-case Cyrillic queries find the client (search is Unicode
  case-insensitive).
- Searching by the Russian stage label (`встреча`) finds the client whose stage is
  `meeting`; searching by tag (`vip`) finds tagged clients.
- A query matching nothing returns `clients: []`, `total: 0`.
- With user `202`, `total` is `0` (isolation).

**Performance check (SC-003)**: seed 500 owner-scoped clients with a temporary
local-only benchmark module (never committed and never pushed), run 50 representative
`listClients` queries via `npx tgcloud run`, confirm at least 95% complete within 1 second,
then delete the benchmark rows and the temporary module before deploy. Task T052 covers
this check; see `data-model.md` `Client.searchText` and `Client.ownerTgId` for the indexed
and scoped fields.

## 4. Client card and interaction history

**FR-009, FR-010, FR-011, FR-022; SC-011**

Add an interaction:

```bash
npx tgcloud run endpoints/createInteraction '{ id: "22222222-2222-4222-8222-222222222222", clientId: "11111111-1111-4111-8111-111111111111", type: "call", text: "Позвонил, договорились о встрече", occurredAt: "2026-12-13T12:00:00Z" }' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected: `result.interaction` with `authorTgId: 101`, the given `occurredAt`, and
timestamps. Repeating the same command returns the same interaction (idempotent).

Open the card:

```bash
npx tgcloud run endpoints/getClient '{ id: "11111111-1111-4111-8111-111111111111" }' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected: `client` plus `interactions` ordered by `occurredAt` ascending, then `createdAt`
ascending.

Validation and editing:

- Empty/whitespace text → `VALIDATION_ERROR`, `field: "text"`.
- Text over 4,000 characters → `VALIDATION_ERROR`, `field: "text"` (never truncated).
- `occurredAt: "2099-01-01T00:00:00Z"` → `VALIDATION_ERROR`, `field: "occurredAt"` (future
  dates rejected).
- Omitting `occurredAt` defaults to the current moment.
- `updateInteraction` with the same id and changed `type`/`text`/`occurredAt` updates the
  record and `updatedAt`; `deleteInteraction` with that id removes only that interaction.

Cross-owner checks (user `202`):

- `getClient` with user `101`'s client id → `NOT_FOUND`.
- `createInteraction` for user `101`'s client → `NOT_FOUND`.
- `updateInteraction`/`deleteInteraction` on user `101`'s interaction → `NOT_FOUND`.

## 5. Archive, restore, and delete cascade

**FR-012, FR-013; SC-006**

```bash
npx tgcloud run endpoints/setClientArchived '{ id: "11111111-1111-4111-8111-111111111111", archived: true }' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/listClients '{}' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/listClients '{ query: "иван" }' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/listClients '{ view: "archived" }' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected: archived client leaves the default active list, appears in the archived view,
and still appears in a text search marked `"archived": true` (FR-008).

Restore with `archived: false`; the client returns to the active list with history intact.

Delete without confirmation:

```bash
npx tgcloud run endpoints/deleteClient '{ id: "11111111-1111-4111-8111-111111111111" }' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected: `CONFIRM_REQUIRED`, nothing deleted.

Delete with confirmation after adding at least one interaction:

```bash
npx tgcloud run endpoints/deleteClient '{ id: "11111111-1111-4111-8111-111111111111", confirm: true }' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected: `{ "deleted": true }`; a subsequent `getClient` returns `NOT_FOUND`; no
interactions remain for that client (SC-006).

## 6. Settings and localization

**FR-019, FR-023; SC-010, SC-012**

```bash
npx tgcloud run endpoints/getSettings '{}' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/saveSettings '{ language: "en", timezone: "Europe/Moscow" }' --ctx '{ initData: { user: { id: 101 } } }'
npx tgcloud run endpoints/saveSettings '{ timezone: "Mars/Phobos" }' --ctx '{ initData: { user: { id: 101 } } }'
```

Expected: defaults `ru`/`UTC`; valid update returns `language: "en"`,
`timezone: "Europe/Moscow"`; invalid time zone returns `VALIDATION_ERROR` with
`field: "timezone"` and leaves the previous value unchanged. Settings are per owner: user
`202` still sees `ru`/`UTC`.

## 7. Bot commands

**FR-003, FR-015, FR-020; SC-007**

Use your own test chat id in place of `999999`:

```bash
npx tgcloud run handlers/message '{ chat: { id: 999999 }, from: { id: 999999 }, text: "/start" }'
npx tgcloud run handlers/message '{ chat: { id: 999999 }, from: { id: 999999 }, text: "/today" }'
npx tgcloud run handlers/message '{ chat: { id: 999999 }, from: { id: 999999 }, text: "/unknown" }'
```

Expected:

- `/start`: creates owner/settings rows if missing, sets the chat menu button (best effort)
  and sends a localized welcome with an inline `web_app` button opening `APP_URL`.
- `/today`: localized placeholder saying reminders are not available yet, with the same
  `web_app` button.
- Unknown command: short localized help with the same button.
- Plain text or messages without text: no reply, no error.

## 8. Frontend checks

```bash
./node_modules/.bin/pnpm --dir vite-project typecheck
./node_modules/.bin/pnpm --dir vite-project lint
./node_modules/.bin/pnpm --dir vite-project generate
```

Expected: all three exit with code 0; `smarCards_bot/vite-project/.output/public` contains
`index.html` and hashed assets.

## 9. Manual end-to-end in Telegram

After deployment, verify in the Telegram client:

1. Send `/start` to the bot and open the Mini App from the menu or inline button (≤2 taps).
2. Dashboard shows the active client count and the "Today" empty state (FR-014, US6).
3. Create a client; it appears in the list; reopen the app and confirm it persists.
4. Search by name, phone, Telegram username, tag, stage (in Russian and English UI) and by
   an archived client; confirm the archived marker.
5. Open the card; add, edit, and delete an interaction; set a past date; confirm a future
   date is rejected.
6. Archive and restore a client; delete another client after confirmation and confirm the
   card is gone.
7. Change language between Russian and English and set a time zone in settings; reopen the
   app and confirm both persist.
8. Repeat step 3 from a **different** Telegram account and confirm the first account's
   clients are not visible (SC-004).

## 10. Migrate and deploy

```bash
npx tgcloud status
npx tgcloud migrate --dry-run
npx tgcloud migrate
npm run deploy
npx tgcloud status
npx tgcloud webhook
```

Expected:

- `migrate --dry-run` shows the new CRM tables plus the deprecated `counters` drop waiting
  for confirmation.
- `migrate` applies the new schema and drops the deprecated template table after approval.
- `npm run deploy` builds the frontend (`nuxt generate`) and pushes code and static files;
  it prints the Mini App URL.
- `tgcloud status` reports the working directory clean and static up to date; `webhook`
  reports in sync.
- `https://app9190795335.tgcloud.ai/` returns `200` with the built `index.html`; the bot's
  `/start` button opens it (SC-007).
