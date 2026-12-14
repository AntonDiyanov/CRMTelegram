import type { Reminder, ReminderKind, ReminderStatus } from '~/types/crm'

export const REMINDER_PRESETS: Array<{ days: number, labelKey: string }> = [
  { days: 1, labelKey: 'reminder.preset.1d' },
  { days: 3, labelKey: 'reminder.preset.3d' },
  { days: 7, labelKey: 'reminder.preset.7d' },
  { days: 14, labelKey: 'reminder.preset.14d' },
  { days: 30, labelKey: 'reminder.preset.30d' }
]

export const REMINDER_KINDS: ReminderKind[] = [
  'call',
  'message',
  'meeting',
  'other'
]

export const SNOOZE_PRESETS: Array<{ preset: '1d' | '3d' | '1w', labelKey: string }> = [
  { preset: '1d', labelKey: 'reminder.snooze.1d' },
  { preset: '3d', labelKey: 'reminder.snooze.3d' },
  { preset: '1w', labelKey: 'reminder.snooze.1w' }
]

export const REMINDER_STATUSES: ReminderStatus[] = [
  'pending',
  'snoozed',
  'notified',
  'done',
  'cancelled'
]

export function presetDueAt(days: number, now: Date = new Date()): string {
  return new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString()
}

const pad = (value: number) => String(value).padStart(2, '0')

export function toLocalInputValue(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function fromLocalInputValue(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

export function formatReminderTime(iso: string, timeZone = 'UTC'): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  try {
    const formatter = new Intl.DateTimeFormat('ru-RU', {
      timeZone: timeZone || 'UTC',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    })
    const parts = formatter.formatToParts(date)
    const map: Record<string, string> = {}
    for (const part of parts) map[part.type] = part.value
    return `${map.day}.${map.month}.${map.year}, ${map.hour}:${map.minute}`
  } catch {
    return date.toISOString()
  }
}

export function isOverdue(reminder: Reminder, now: Date = new Date()): boolean {
  return new Date(reminder.dueAt).getTime() < now.getTime()
}

export function kindLabelKey(kind: ReminderKind): string {
  return `reminder.kind.${kind}`
}

export function statusLabelKey(status: ReminderStatus): string {
  return `reminder.status.${status}`
}
