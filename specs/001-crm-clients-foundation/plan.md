# Implementation Plan: CRM Foundation and Client Management (Phase 0)

**Branch**: `001-crm-clients-foundation` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-crm-clients-foundation/spec.md`

## Summary

Deliver the Phase 0 personal CRM in `smarCards_bot`: a static Nuxt Mini App
(`smarCards_bot/vite-project`) with a dashboard, client list and search, client cards with
editable interaction history, archive/restore/delete, and a settings screen (Russian and
English interface, time zone). The serverless backend in `smarCards_bot/tgcloud/` gains a
SQLite schema, owner-scoped endpoints, and rewritten bot handlers (`/start`, `/today`).
Every Telegram account owns an isolated workspace that is created automatically on first
open.

Technical approach: SQLite without foreign keys; client-generated UUID identifiers for
idempotent creation; every query scoped by `owner_tg_id`; a composite lowercased search
column updated in application code (so Cyrillic search is case-insensitive); a lightweight
in-app i18n dictionary (no new dependency); a promise wrapper around
`Telegram.WebApp.Serverless.call`; and a public `APP_URL` constant used by bot `web_app`
buttons. Phase 0 requires no tasks, schedules, timers, KV, or cache.

## Technical Context

**Language/Version**: JavaScript ES modules in the tgcloud V8 isolate; TypeScript 6 + Vue 3

- Nuxt 4.7 for the Mini App; Node.js for local CLI and build; pnpm 12.23.

**Primary Dependencies**: platform SDK `sdk` (`sdk/db`, `sdk/api`), `@tgcloud/cli` 0.3.0;
Nuxt 4.7.1, Nuxt UI 4.13.1, Tailwind CSS 4.3.5, `@iconify-json/lucide`,
`@iconify-json/simple-icons`, official `telegram-web-app.js`. No new dependencies are
planned.

**Storage**: Per-bot SQLite through `sdk/db` (no foreign keys; all calls awaited). Phase 0
uses only SQLite: no KV and no cache are required.

**Testing**: `npx tgcloud run <module> ... --ctx ...` for endpoints and handlers (local
code executed on the platform); frontend `typecheck`, `lint`, and `nuxt generate`;
deployment verification through `npx tgcloud status`, the deployed URL, and the bot. No
unit-test framework is required in Phase 0 (per clarification decision).

**Target Platform**: Telegram Serverless (V8 isolate, Bot API, SQLite) plus the static
Mini App hosted by tgcloud; Telegram mobile, desktop, and web clients.

**Project Type**: Web application — static SPA frontend and serverless backend in one
existing project (`smarCards_bot`).

**Performance Goals**: Save confirmation within 2 seconds on a mobile connection of at least 1 Mbps;
search over 500 clients within 1 second for at least 95% of queries; dashboard active
client count matches the active list; static assets served with immutable caching.

**Constraints**: Platform rules from `AGENTS.md` (only `sdk` and project modules in
`tgcloud/`; relative imports with `.js`; no npm, filesystem, environment variables, or
timers; no foreign keys; every DB call awaited); static SPA with `ssr: false`; interface in
Russian and English; Phase 0 exposes no quiet-hours controls and has no reminders, tasks,
or schedules; the workspace opens from the bot in at most two taps; no data may be visible
across Telegram accounts.

**Scale/Scope**: One isolated workspace per Telegram account; hundreds of clients per
workspace expected; 7 user stories, 23 functional requirements, 12 success criteria; Phase 0
scope only.

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

| Principle                                                          | Status | Evidence in this plan                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I. Platform-First (NON-NEGOTIABLE)                                 | PASS   | All backend code stays in `tgcloud/` using only `sdk` and project modules with `.js` relative imports; no npm, filesystem, env, or timers; no foreign keys; behavior follows `AGENTS.md` and `docs/tgcloud-sdk.md`.                                                                                                                |
| II. Static Client / Serverless Backend Boundary                    | PASS   | Frontend is a static Nuxt SPA (`ssr: false`); no DB, Bot API, or secrets in the browser; all privileged work lives in `tgcloud/endpoints` and `tgcloud/handlers`; calls go through `Telegram.WebApp.Serverless.call` only.                                                                                                         |
| III. Serverless Workflow Model (No Timers, At-Most-Once)           | PASS   | Phase 0 has no deferred actions, timers, tasks, or schedules; future reminder features are out of scope. Duplicate creates are prevented by client-generated UUID ids plus pending-state UI (FR-018).                                                                                                                              |
| IV. Explicit Data Integrity (No Foreign Keys, Separate Migrations) | PASS   | No `.references()` or `foreignKey()`; ownership columns and integrity rules live in `tgcloud/lib/`; client deletion removes interactions first; all DB calls awaited; schema changes are applied by a separate `migrate`; the starter `counters` table is deprecated via `.deprecated()` rather than deleted from the declaration. |
| V. Trust Boundary and Input Validation                             | PASS   | Identity comes only from verified `ctx.initData.user.id` (endpoints) or `message.from.id` (bot); every query is scoped by `owner_tg_id`; input is validated with `EndpointError` codes; no secrets are required in Phase 0; other accounts get `NOT_FOUND`-style refusals without data leakage.                                    |
| VI. Build-Before-Deploy and Verified Delivery                      | PASS   | Deployment uses `npm run deploy` (frontend build + `tgcloud push`) from `smarCards_bot`; schema changes use a separate `npx tgcloud migrate`; verification covers `status`, URL, and webhook; `tgcloud.jsonc` static settings stay as reviewed; `.tgcloud/` is never edited.                                                       |
| VII. Local Verification Before Deploy                              | PASS   | `quickstart.md` documents `npx tgcloud run` scenarios for every endpoint and bot command plus typecheck, lint, and `nuxt generate`; no success is reported without command output.                                                                                                                                                 |

**Post-design re-check**: PASS — the Phase 1 design (`data-model.md`, `contracts/`, and
`quickstart.md`) does not introduce any violation or exception.

## Project Structure

### Documentation (this feature)

```text
specs/001-crm-clients-foundation/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
│   ├── endpoints.md     # Mini App endpoint contracts
│   └── bot.md           # Bot command contracts
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
smarCards_bot/
├── tgcloud/
│   ├── schema.js                # owners, settings, clients, interactions, consents;
│   │                            # template counters marked .deprecated()
│   ├── lib/
│   │   ├── config.js            # public APP_URL, limits, defaults
│   │   ├── validation.js        # stages, field limits, ids, dates, time zones
│   │   ├── owners.js            # owner/settings upsert and access helpers
│   │   ├── clients.js           # owner-scoped clients/search/cascade operations
│   │   ├── interactions.js      # owner-scoped interaction operations
│   │   └── botMessages.js       # ru/en bot texts and web_app keyboards
│   ├── endpoints/
│   │   ├── getWorkspace.js
│   │   ├── listClients.js
│   │   ├── getClient.js
│   │   ├── createClient.js
│   │   ├── updateClient.js
│   │   ├── setClientArchived.js
│   │   ├── deleteClient.js
│   │   ├── createInteraction.js
│   │   ├── updateInteraction.js
│   │   ├── deleteInteraction.js
│   │   ├── getSettings.js
│   │   └── saveSettings.js
│   └── handlers/
│       └── message.js           # /start, /today
├── vite-project/
│   ├── app/
│   │   ├── app.vue              # UApp shell, navigation, Telegram sync
│   │   ├── pages/
│   │   │   ├── index.vue        # dashboard: count + Today placeholder
│   │   │   ├── clients/
│   │   │   │   ├── index.vue    # list, search, archived view
│   │   │   │   ├── new.vue      # create client form
│   │   │   │   └── [id].vue     # client card + interaction timeline
│   │   │   └── settings.vue     # language + time zone
│   │   ├── components/          # forms, list rows, timeline, empty states
│   │   ├── composables/
│   │   │   ├── useServerlessApi.ts
│   │   │   ├── useWorkspace.ts
│   │   │   ├── useI18n.ts
│   │   │   └── useTelegram.ts
│   │   ├── i18n/
│   │   │   ├── ru.ts
│   │   │   └── en.ts
│   │   └── assets/css/main.css
│   └── nuxt.config.ts           # existing: ssr false, static output, Telegram script
├── docs/tgcloud-sdk.md
├── AGENTS.md
├── tgcloud.jsonc                # existing static config; unchanged in Phase 0
└── package.json                 # existing build/deploy scripts
```

**Structure Decision**: Implement inside the existing `smarCards_bot` project, keeping its
current layout: serverless modules in `smarCards_bot/tgcloud/` (flat `endpoints/` and
`handlers/`, shared code in `lib/`, single `schema.js`) and the Nuxt frontend in the existing
`smarCards_bot/vite-project` directory (the static build folder is already declared in
`tgcloud.jsonc`). Feature specifications and design artifacts stay at the workspace root in
`specs/001-crm-clients-foundation/`.

## Complexity Tracking

No constitution violations and no complexity exceptions are required. The design uses the
existing project structure, existing dependencies, and a single storage engine (SQLite).
