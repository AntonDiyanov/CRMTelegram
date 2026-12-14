<!--
Sync Impact Report
Version change: 1.0.0 → 1.1.0
Modified principles: none renamed
Added principles:
- VIII. Design-Driven Components (NON-NEGOTIABLE)
Added content:
- Development Workflow and Quality Gates: UI component check against the design project
Removed sections: none
Follow-up TODOs: none
-->

# clouseTelegram Constitution

## Core Principles

### I. Platform-First (NON-NEGOTIABLE)

All runtime code in `tgcloud/` MUST conform to the project's `AGENTS.md` and
`docs/tgcloud-sdk.md`. Inside the runtime only `sdk` (and its submodules) and
project modules exist: relative imports MUST end in `.js`, and npm packages,
filesystem access, environment variables, `setTimeout`/`setInterval`, and
undocumented APIs MUST NOT be used. Each tgcloud project runs `tgcloud init` and
keeps its own `AGENTS.md` as the factual reference for that project. When a
requirement conflicts with the runtime, the design MUST change — the platform
rule MUST NOT be bent or bypassed.

Rationale: the V8 isolate has no Node.js surface; violating these rules produces
code that cannot be deployed or silently fails at runtime.

### II. Static Client / Serverless Backend Boundary

The Mini App MUST be a static build served by tgcloud. The frontend MUST NOT
contain database access, Bot API calls, secrets, or authoritative business
state. All server-side work lives in `tgcloud/` in its designated place:
`handlers/` for Bot updates, `endpoints/` for Mini App calls, `tasks/` for
deferred work, `lib/` for shared code, `schema.js` for the database schema. The
frontend communicates with the backend ONLY through endpoints invoked with
`Telegram.WebApp.Serverless.call` (never hand-rolled `fetch` plus init data).

Rationale: the frontend is untrusted browser code; everything privileged must
live behind the platform-verified endpoint boundary.

### III. Serverless Workflow Model (No Timers, At-Most-Once)

Timers, intervals, and long-lived processes MUST NOT be used. Any deferred
action MUST be a `tasks.enqueue(...)` call (at most 24 h ahead, at most 10
enqueues per run) or a cron schedule in `tgcloud.jsonc` (UTC, minimum one
minute, declared as the full set). Because tasks run at most once with no
retries, every task MUST be idempotent or resumable: progress is stored in the
database or KV, long jobs re-enqueue themselves with a cursor, and cancellation
is a marker stored in the database and checked at task start. Bot API rate
limits (`retry_after`) MUST be handled by re-enqueueing with an explicit delay.

Rationale: there are no timers in the isolate and task delivery is at-most-once;
without idempotency, retries and failures silently corrupt state.

### IV. Explicit Data Integrity (No Foreign Keys, Separate Migrations)

Foreign keys MUST NOT be declared (`.references()` and `foreignKey()` are
forbidden). Referential integrity MUST be enforced in application code: insert
parents before children, delete children before parents, and clean orphans
explicitly. Every database call MUST be awaited. Schema changes MUST be applied
as a separate explicit step: `push` never migrates, `migrate` is run
deliberately, drops happen only through `.deprecated()`, and type changes are
performed manually via `db.run(...)`. Storage choice MUST be explicit: SQLite for
authoritative data, `kv` for durable state, `cache` only for data that may be
lost at any moment.

Rationale: the runtime runs with foreign keys disabled and never applies schema
changes implicitly; integrity and storage semantics must be owned by code.

### V. Trust Boundary and Input Validation

User identity MUST come only from the platform-verified `ctx.initData.user`;
it MUST NOT be read from `input`. All endpoint input MUST be validated. Expected
refusals MUST throw `EndpointError` with a machine-readable `code` in
`parameters`; unexpected exceptions remain generic `500` responses and are
logged server-side. Secrets (API keys, tokens) MUST be stored server-side in the
database or `kv` (never in `cache`, never in the frontend, never as literals in
the repository, specs, plans, or tasks) and injected or rotated through an
explicit server-side admin operation. Admin-only operations MUST verify
authorization against the database. Abuse-prone operations SHOULD use `cache`
or `kv` counters for rate limiting.

Rationale: endpoint identity is only trustworthy through verified init data,
and the client cannot keep secrets.

### VI. Build-Before-Deploy and Verified Delivery

Deployment MUST happen through the single root command `npm run deploy`, which
builds the frontend and then runs `tgcloud push`. Running `tgcloud push` alone
after frontend changes MUST NOT be used, because `push` uploads the build folder
as it is on disk and never builds. When `tgcloud/schema.js` changes, the order
MUST be `push` then `migrate`; `push` never touches the database. Deployment MUST
be verified afterward: `tgcloud status` is clean, the deployed URL responds, and
the webhook is in sync. `.tgcloud/` state MUST NOT be edited manually.
`tgcloud.jsonc` static serving configuration (`source`, `spa`, `immutable`,
build folder) is a reviewed project file, not an afterthought.

Rationale: unbuilt or stale static artifacts and unapplied migrations are the
most common deployment failures; verification makes delivery observable.

### VII. Local Verification Before Deploy

Every changed handler, endpoint, or task MUST be exercised locally with
`npx tgcloud run <module> ... --ctx ...` before deployment. The frontend MUST
pass typecheck, lint, and static build (`nuxt generate`) with zero errors.
Pure logic SHOULD be extracted into `lib/` so it can be exercised in isolation.
A task MUST NOT be reported as complete or deployed unless the actual command
output confirms it.

Rationale: there is no local server runtime; `tgcloud run` plus build checks are
the only fast feedback loop available before touching production.

### VIII. Design-Driven Components (NON-NEGOTIABLE)

UI components MUST be designed from the approved design project rather than
invented ad hoc. For `smarCards_bot`, the visual source of truth is
`smarCards_bot/docs/design-preview.html` (project-relative
`docs/design-preview.html`), read together with `docs/design-variants.md`,
`docs/design-notes-interaction.md`, and the design system under
`design-system/smartcards-crm/` (`MASTER.md` and its page overrides). Before
creating or restyling any frontend component, the design preview MUST be
consulted, and the component MUST match its layout, visual tokens, states, and
Telegram Mini App conventions (native MainButton/SecondaryButton/BackButton,
Telegram theme parameters, Lucide icons, touch targets ≥ 44 px). Any new pattern
or intentional deviation MUST be reflected in the design project first, or
explicitly justified in the feature's `plan.md`.

Rationale: a shared, inspectable design preview keeps screens consistent,
prevents one-off styling drift, and preserves the Telegram-native UX already
validated for the product.

## Stack and Constraints

- **Frontend default stack**: Nuxt 4 + Nuxt UI 4 + TypeScript + pnpm. Nuxt
  modules are allowed only if they work with static hosting (for example
  localization or editor modules); `@nuxt/image` with the default IPX provider
  MUST NOT be used because it requires a server.
- **Frontend escape hatch**: a different static frontend stack (React, Vue,
  Svelte, Vite, …) is allowed only when explicitly justified in the feature's
  `plan.md`. Principles II, V, and VI still apply unchanged.
- **Static output**: build with `nuxt generate` into `.output/public` and
  declare it in `tgcloud.jsonc` with `static.source`, `spa: true`, and
  `immutable: ["/_nuxt/*"]`. `ssr: false` (SPA) is the default; `ssr: true` with
  full prerendering requires a justification in the plan. Include the official
  `telegram-web-app.js` in the app head. Do not add `X-Frame-Options` or
  restrictive `frame-ancestors`.
- **Project layout convention for new projects**: `<project>/tgcloud/`,
  `<project>/web/` for Nuxt frontend sources (not `app/`, which Nuxt 4 uses as
  its source directory), `<project>/AGENTS.md`, `<project>/docs/tgcloud-sdk.md`,
  `<project>/tgcloud.jsonc`, and a root `<project>/package.json` with build and
  deploy scripts. Existing projects keep their folder names;
  `tgcloud.jsonc → static.source` is always the source of truth.
- **Secrets**: database or `kv` only; `cache` is forbidden for secrets; values
  are never placed in frontend code, repository literals, specs, plans, or
  tasks.
- **Platform limits as design inputs**: `kv`/`cache` values up to 64 KB, keys up
  to 128 characters, TTL up to 30 days, paginated and rate-limited listings;
  Bot API upload limits (50 MB per file, 10 MB per photo), `getFile` download
  limit 20 MB, outbound `fetch` response limit 30 MB. WebSocket and SSE are not
  available: real-time UX uses polling from the Mini App or Bot API messages.
- **Workspace and specs**: one constitution covers the whole `clouseTelegram/`
  workspace and all applications and bots in it. Feature specs live in
  `specs/NNN-<name>/` at the workspace root; each spec and plan names the
  affected project(s), and a single feature may span multiple projects.
  `example_app` is a reference playground unless it becomes a real product.

## Development Workflow and Quality Gates

1. **Spec-driven flow**: features proceed through specification, plan, tasks,
   and implementation using the Spec Kit workflow. Each feature MUST state the
   affected project(s) and the endpoints, handlers, tasks, and storage it adds
   or changes.
2. **Compliance during design**: plans MUST map every implementation task to the
   principles above. Any intentional deviation or added complexity MUST be
   justified in `plan.md`.
3. **Quality gates before a task is considered done**:
   - changed handlers, endpoints, and tasks were run with
     `npx tgcloud run <module> ... --ctx ...`;
   - the frontend passes typecheck and lint, and `nuxt generate` succeeds;
   - new or changed UI components match the design project
     (`smarCards_bot/docs/design-preview.html`);
   - `npx tgcloud status` is clean;
   - deployment used `npm run deploy`, and if the schema changed, `migrate` was
     run separately;
   - the deployed URL was checked and the webhook is in sync;
   - no command output was fabricated or assumed.
4. **Never touch machine state**: `.tgcloud/` MUST NOT be edited or committed.
   `AGENTS.md` is kept aligned with the tgcloud CLI version that generated it.

## Governance

- **Precedence**: platform facts in the project's `AGENTS.md` and
  `docs/tgcloud-sdk.md` override this constitution; this constitution overrides
  feature specs, plans, and tasks. The constitution MUST NOT contradict
  `AGENTS.md`; when the platform changes, amend the constitution instead of
  ignoring the platform reference.
- **Amendments**: proposed changes MUST be written down, approved, and recorded
  here with an updated version and date. Versioning follows semantic
  versioning: MAJOR for incompatible removal or redefinition of a principle;
  MINOR for a new principle or section or material expansion of guidance;
  PATCH for clarifications and wording fixes.
- **Compliance review**: every plan, task list, and change review MUST verify
  compliance with these principles. Non-compliant work blocks completion until
  corrected or an amendment is approved. Complexity must be justified against
  the principles.
- **Runtime guidance**: `AGENTS.md` in each project and `docs/tgcloud-sdk.md`
  are the operational guides for agents and developers; this constitution is the
  governing policy.

**Version**: 1.1.0 | **Ratified**: 2026-12-14 | **Last Amended**: 2026-12-14
