import { table, integer, text, json, boolean, index, sql } from "sdk/db";

// CRM Phase 0 schema. No foreign keys are declared (the runtime disables them);
// referential integrity is enforced in tgcloud/lib/.

export const owners = table("owners", {
  tgId: integer("tg_id").primaryKey(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const settings = table("settings", {
  ownerTgId: integer("owner_tg_id").primaryKey(),
  language: text("language").notNull().default("ru"),
  timezone: text("timezone").notNull().default("UTC"),
  quietEnabled: boolean("quiet_enabled").notNull().default(true),
  quietStart: integer("quiet_start"),
  quietEnd: integer("quiet_end"),
  digestEnabled: boolean("digest_enabled").notNull().default(false),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const clients = table(
  "clients",
  {
    id: text("id").primaryKey(),
    ownerTgId: integer("owner_tg_id").notNull(),
    name: text("name").notNull(),
    tgUsername: text("tg_username"),
    phone: text("phone"),
    source: text("source"),
    stage: text("stage").notNull().default("lead"),
    tags: json("tags").notNull().default([]),
    searchText: text("search_text").notNull(),
    archivedAt: integer("archived_at", { mode: "timestamp" }),
    nextActionAt: integer("next_action_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    ownerArchivedIdx: index("idx_clients_owner_archived").on(
      t.ownerTgId,
      t.archivedAt,
    ),
    ownerIdx: index("idx_clients_owner").on(t.ownerTgId),
  }),
);

export const interactions = table(
  "interactions",
  {
    id: text("id").primaryKey(),
    ownerTgId: integer("owner_tg_id").notNull(),
    clientId: text("client_id").notNull(),
    type: text("type").notNull(),
    text: text("text").notNull(),
    occurredAt: integer("occurred_at", { mode: "timestamp" }).notNull(),
    authorTgId: integer("author_tg_id").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    ownerClientOccurredIdx: index("idx_interactions_owner_client_occurred").on(
      t.ownerTgId,
      t.clientId,
      t.occurredAt,
    ),
  }),
);

export const reminders = table(
  "reminders",
  {
    id: text("id").primaryKey(),
    ownerTgId: integer("owner_tg_id").notNull(),
    clientId: text("client_id").notNull(),
    kind: text("kind").notNull().default("call"),
    title: text("title").notNull(),
    dueAt: integer("due_at", { mode: "timestamp" }).notNull(),
    status: text("status").notNull().default("pending"),
    recurrence: text("recurrence"),
    notifiedAt: integer("notified_at", { mode: "timestamp" }),
    doneAt: integer("done_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    ownerStatusDueIdx: index("idx_reminders_owner_status_due").on(
      t.ownerTgId,
      t.status,
      t.dueAt,
    ),
    statusDueIdx: index("idx_reminders_status_due").on(t.status, t.dueAt),
    ownerClientIdx: index("idx_reminders_owner_client").on(
      t.ownerTgId,
      t.clientId,
    ),
  }),
);

export const consents = table("consents", {
  id: text("id").primaryKey(),
  ownerTgId: integer("owner_tg_id").notNull(),
  clientId: text("client_id").notNull(),
  clientTgId: integer("client_tg_id"),
  grantedAt: integer("granted_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  revokedAt: integer("revoked_at", { mode: "timestamp" }),
});

// Deprecated starter table. Kept as a declaration so the drop goes through migrate.
export const counters = table("counters", {
  chatId: integer("chat_id").primaryKey(),
  seen: integer("seen").notNull().default(0),
}).deprecated("Replaced by CRM Phase 0 schema");
