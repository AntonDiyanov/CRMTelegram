# Data Model: CRM Foundation and Client Management (Phase 0)

**Feature**: `specs/001-crm-clients-foundation` | **Date**: 2026-12-14

All tables live in `smarCards_bot/tgcloud/schema.js`. The database is per-bot SQLite via
`sdk/db`. **No foreign keys** are declared — the runtime disables them and the DSL rejects
`.references()`/`foreignKey()`. Referential integrity is enforced in `tgcloud/lib/`.

Timestamps are stored as unix seconds (`integer(..., { mode: 'timestamp' })`, returned as
`Date` by the SDK) and exposed by endpoint contracts as ISO 8601 UTC strings. Identifiers
for clients and interactions are client-generated UUID v4 strings. All queries and
mutations are scoped by `owner_tg_id` taken from verified identity.

## Entities

### Owner — table `owners`

Represents one Telegram account that owns its own isolated workspace.

| Field                      | Type      | Constraints / rules                                                    |
| -------------------------- | --------- | ---------------------------------------------------------------------- |
| `tgId` (`tg_id`)           | integer   | Primary key; Telegram user id from verified identity; positive integer |
| `createdAt` (`created_at`) | timestamp | Not null; default `(unixepoch())`                                      |

No preconfigured owner exists. The row is created lazily on first workspace open or
`/start`. There is exactly one owner per Telegram account.

### Settings — table `settings`

Per-owner preferences. One row per owner.

| Field                              | Type      | Constraints / rules                                         |
| ---------------------------------- | --------- | ----------------------------------------------------------- |
| `ownerTgId` (`owner_tg_id`)        | integer   | Primary key; owner Telegram id                              |
| `language` (`language`)            | text      | Not null; default `'ru'`; one of `ru`, `en`                 |
| `timezone` (`timezone`)            | text      | Not null; default `'UTC'`; valid IANA time zone name        |
| `quietStart` (`quiet_start`)       | integer   | Nullable; reserved for Phase 1, not exposed in Phase 0      |
| `quietEnd` (`quiet_end`)           | integer   | Nullable; reserved for Phase 1, not exposed in Phase 0      |
| `digestEnabled` (`digest_enabled`) | boolean   | Not null; default `false`; reserved, not exposed in Phase 0 |
| `updatedAt` (`updated_at`)         | timestamp | Not null; updated on every change                           |

The row is created lazily together with the owner; `saveSettings` performs an upsert of the
provided subset and requires at least one of `language` or `timezone` (otherwise
`VALIDATION_ERROR` with `field: "settings"`).

### Client — table `clients`

A person in a workspace's CRM. Multiple clients may share the same name or contacts.

| Field                             | Type      | Constraints / rules                                                                       |
| --------------------------------- | --------- | ----------------------------------------------------------------------------------------- |
| `id` (`id`)                       | text      | Primary key; client-generated UUID v4; immutable                                          |
| `ownerTgId` (`owner_tg_id`)       | integer   | Not null; owning account; set from verified identity                                      |
| `name` (`name`)                   | text      | Not null; trimmed length 1–200 characters                                                 |
| `tgUsername` (`tg_username`)      | text      | Nullable; trimmed, leading `@` removed, length 0–64                                       |
| `phone` (`phone`)                 | text      | Nullable; trimmed, length 0–64; free-form text                                            |
| `source` (`source`)               | text      | Nullable; trimmed, length 0–200; free-form text                                           |
| `stage` (`stage`)                 | text      | Not null; default `'lead'`; enum: `lead`, `contact`, `meeting`, `proposal`, `won`, `lost` |
| `tags` (`tags`)                   | json      | Array of up to 20 unique strings, each trimmed length 1–50; empty array when omitted      |
| `searchText` (`search_text`)      | text      | Not null; computed on every save (see Search normalization)                               |
| `archivedAt` (`archived_at`)      | timestamp | Nullable; set when archived, cleared on restore                                           |
| `nextActionAt` (`next_action_at`) | timestamp | Nullable; reserved for reminders, not exposed in Phase 0                                  |
| `createdAt` (`created_at`)        | timestamp | Not null; default `(unixepoch())`                                                         |
| `updatedAt` (`updated_at`)        | timestamp | Not null; refreshed on every save                                                         |

**Indexes**: `(owner_tg_id, archived_at)` for active/archived lists; `(owner_tg_id)`
supporting owner-scoped lookups and deletions. Search uses `owner_tg_id` plus `LIKE` on
`search_text`.

**Stage values and labels**:

| Canonical key | Russian label | English label |
| ------------- | ------------- | ------------- |
| `lead`        | лид           | Lead          |
| `contact`     | контакт       | Contact       |
| `meeting`     | встреча       | Meeting       |
| `proposal`    | предложение   | Proposal      |
| `won`         | успех         | Won           |
| `lost`        | отказ         | Lost          |

### Interaction — table `interactions`

A record on a client's history.

| Field                         | Type      | Constraints / rules                                                           |
| ----------------------------- | --------- | ----------------------------------------------------------------------------- |
| `id` (`id`)                   | text      | Primary key; client-generated UUID v4; immutable                              |
| `ownerTgId` (`owner_tg_id`)   | integer   | Not null; owning account; set from verified identity                          |
| `clientId` (`client_id`)      | text      | Not null; logical link to `clients.id` (no FK); must belong to the same owner |
| `type` (`type`)               | text      | Not null; enum: `note`, `call`, `message`, `meeting`                          |
| `text` (`text`)               | text      | Not null; trimmed length 1–4000 characters                                    |
| `occurredAt` (`occurred_at`)  | timestamp | Not null; defaults to current moment; cannot be in the future                 |
| `authorTgId` (`author_tg_id`) | integer   | Not null; verified identity of the owner who created it                       |
| `createdAt` (`created_at`)    | timestamp | Not null; default `(unixepoch())`                                             |
| `updatedAt` (`updated_at`)    | timestamp | Not null; refreshed on every edit                                             |

**Indexes**: `(owner_tg_id, client_id, occurred_at)` for loading a client's ordered
history and cascade deletion. On update, `client_id` and `author_tg_id` keep their original
values; only `type`, `text`, `occurred_at`, and `updatedAt` may change.

### Consent — table `consents`

Reserved for Phase 2 (client linking); no endpoint reads or writes it in Phase 0.

| Field                         | Type      | Constraints / rules                    |
| ----------------------------- | --------- | -------------------------------------- |
| `id` (`id`)                   | text      | Primary key; UUID                      |
| `ownerTgId` (`owner_tg_id`)   | integer   | Not null                               |
| `clientId` (`client_id`)      | text      | Not null; logical link to `clients.id` |
| `clientTgId` (`client_tg_id`) | integer   | Nullable; linked Telegram account      |
| `grantedAt` (`granted_at`)    | timestamp | Not null; default `(unixepoch())`      |
| `revokedAt` (`revoked_at`)    | timestamp | Nullable                               |

### Deprecated starter table — `counters`

The template `counters` table is marked `.deprecated('Replaced by CRM Phase 0 schema')`.
The declaration remains until an explicit `npx tgcloud migrate` drops it; no Phase 0 code
reads or writes it.

## Relationships (logical, enforced in code)

- `owners` 1—1 `settings` via `owner_tg_id`.
- `owners` 1—* `clients` via `owner_tg_id`.
- `clients` 1—* `interactions` via `client_id` **and** the same `owner_tg_id`.
- `clients` 1—* `consents` via `client_id` (reserved, Phase 2).

Every query includes the `owner_tg_id` predicate. A record owned by another telegram account
is treated exactly like a missing record (`NOT_FOUND`) so its existence is never revealed.

## Search normalization

`search_text` is computed in `tgcloud/lib/` on every client create/update and is the
lowercased (JavaScript `toLowerCase()`, Unicode-aware for Cyrillic) concatenation of:

1. `name`, `phone`, `tg_username`, `source`;
2. each tag;
3. the canonical `stage` key and its Russian and English display labels.

Search queries lowercase the trimmed query in JavaScript, escape `LIKE` wildcards (`%`,
`_`, and the escape character), and match with a parameterized `LIKE '%<escaped>%'` against
`search_text`, scoped by `owner_tg_id`. When the query is non-empty, active and archived
clients are both returned with an `archived` flag; when the query is empty, results are
filtered by the requested view (`active`, `archived`, or `all`).

## Validation rules (summary)

| Rule                          | Behavior                                                                                                             |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Client `id`, interaction `id` | Must be a UUID string; otherwise `VALIDATION_ERROR` with `field`                                                     |
| Client `name`                 | Trim; required; 1–200 chars; whitespace-only rejected                                                                |
| `tgUsername`                  | Trim; strip one leading `@`; max 64 chars; empty becomes `null`                                                      |
| `phone`, `source`             | Trim; max lengths 64 and 200; empty becomes `null`                                                                   |
| `stage`                       | Must be one of the six canonical keys; anything else rejected                                                        |
| `tags`                        | Array; non-string element rejected; each trimmed; empty removed; exact duplicates removed; max 20; each max 50 chars |
| Interaction `type`            | One of `note`, `call`, `message`, `meeting`                                                                          |
| Interaction `text`            | Trim; 1–4000 chars; whitespace-only rejected; never truncated                                                        |
| `occurredAt`                  | Valid date; not later than the current moment; omitted defaults to now                                               |
| `language`                    | `ru` or `en`                                                                                                         |
| `timezone`                    | Valid IANA time zone accepted by `Intl.DateTimeFormat`                                                               |
| `confirm` on delete           | Must be exactly `true`, otherwise `CONFIRM_REQUIRED`                                                                 |

## State transitions

### Client lifecycle

```text
create (active) ──archive──▶ archived ──restore──▶ active
       │                        │
       └────────delete──────────┴──▶ deleted (interactions removed first)
```

- **Create**: `createClient` inserts by `(owner_tg_id, id)`; if the same owned id already
  exists, it returns that client unchanged (idempotent); sets `created_at`/`updated_at`
  and `search_text`.
- **Update**: `updateClient` requires an existing owned client (otherwise `NOT_FOUND`);
  refreshes `updated_at` and `search_text`.
- **Archive**: `setClientArchived(id, true)` sets `archived_at`; hidden from the active
  list, still searchable (marked) and visible in the archived view.
- **Restore**: `setClientArchived(id, false)` clears `archived_at`; history stays intact.
- **Delete**: requires `confirm: true`; deletes interactions for `(owner_tg_id, client_id)`
  first, then the client; no orphaned interactions remain.

### Interaction lifecycle

```text
create ──edit──▶ edited ──delete──▶ deleted
   └────────────────delete──────────▶ deleted
```

- **Create**: `createInteraction` verifies the client belongs to the same owner; validates
  text/type/date; if the same owned id already exists, returns it unchanged (idempotent).
- **Edit**: `updateInteraction` requires the same `id` and owner (otherwise `NOT_FOUND`);
  cannot move to another client; updates text/type/date and `updated_at`.
- **Delete**: removes the single interaction scoped by owner.

### Workspace bootstrap

```text
first open / first /start ──▶ owner row + settings row ensured (idempotent upsert)
```

`getWorkspace` and `getSettings` ensure both rows exist; repeated calls are idempotent and
never create duplicates.
