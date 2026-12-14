export type Stage =
  "lead" | "contact" | "meeting" | "proposal" | "won" | "lost";

export type InteractionType = "note" | "call" | "message" | "meeting";

export type ReminderKind = "call" | "message" | "meeting" | "other";

export type ReminderStatus =
  "pending" | "snoozed" | "notified" | "done" | "cancelled";

export type Language = "ru" | "en";

export type ClientListView = "active" | "archived" | "all";

export interface InteractionPreview {
  id: string;
  type: InteractionType;
  text: string;
  occurredAt: string;
}

export interface ReminderPreview {
  id: string;
  kind: ReminderKind;
  title: string;
  dueAt: string;
  status: ReminderStatus;
}

export interface Client {
  id: string;
  name: string;
  tgUsername: string | null;
  phone: string | null;
  source: string | null;
  stage: Stage;
  tags: string[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClientListItem extends Client {
  lastInteraction?: InteractionPreview | null;
  nextReminder?: ReminderPreview | null;
}

export interface Interaction {
  id: string;
  clientId: string;
  type: InteractionType;
  text: string;
  occurredAt: string;
  authorTgId: number;
  createdAt: string;
  updatedAt: string;
}

export interface Reminder {
  id: string;
  clientId: string;
  clientName: string | null;
  clientArchived: boolean;
  kind: ReminderKind;
  title: string;
  dueAt: string;
  status: ReminderStatus;
  recurrence: null;
  notifiedAt: string | null;
  doneAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RecentNote {
  id: string;
  clientId: string;
  clientName: string | null;
  type: InteractionType;
  text: string;
  occurredAt: string;
}

export interface TodayResult {
  today: Reminder[];
  overdue: Reminder[];
  overdueCount: number;
  timezone: string;
  recentNotes?: RecentNote[];
}

export interface Settings {
  language: Language;
  timezone: string;
  quietEnabled: boolean;
  quietStart: string;
  quietEnd: string;
}

export interface Dashboard {
  activeClients: number;
  todayAvailable: boolean;
  todayCount: number;
  overdueCount: number;
}

export interface WorkspaceData {
  owner: { tgId: number };
  settings: Settings;
  dashboard: Dashboard;
}

export interface ClientListResult {
  clients: ClientListItem[];
  total: number;
  truncated: boolean;
}

export interface ClientDetail {
  client: Client;
  interactions: Interaction[];
  reminders: Reminder[];
}

export interface ReminderFormPayload {
  kind: ReminderKind;
  title: string;
  dueAt?: string;
}

export interface ReminderSheetPayload extends ReminderFormPayload {
  clientId: string;
}

export interface ClientFormPayload {
  name: string;
  tgUsername: string | null;
  phone: string | null;
  source: string | null;
  stage: Stage;
  tags: string[];
}

export interface InteractionFormPayload {
  type: InteractionType;
  text: string;
  occurredAt: string;
}

export interface SettingsFormPayload {
  language: Language;
  timezone: string;
  quietEnabled: boolean;
  quietStart: string;
  quietEnd: string;
}

export interface ApiError {
  code: string;
  field?: string;
  message: string;
  type: string;
}
