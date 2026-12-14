const pad = (value: number) => String(value).padStart(2, '0')

export function toLocalInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function dayKey(date: Date, timezone = 'UTC'): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(date)
  } catch {
    return date.toISOString().slice(0, 10)
  }
}

export function formatClock(
  date: Date,
  timezone = 'UTC',
  locale = 'ru'
): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: timezone || 'UTC',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).format(date)
  } catch {
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`
  }
}

export function formatShortDate(
  date: Date,
  timezone = 'UTC',
  locale = 'ru'
): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: timezone || 'UTC',
      day: '2-digit',
      month: '2-digit'
    }).format(date)
  } catch {
    return date.toISOString().slice(0, 10)
  }
}

export function formatLongDate(
  date: Date,
  timezone = 'UTC',
  locale = 'ru'
): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: timezone || 'UTC',
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date)
  } catch {
    return formatClock(date, timezone, locale)
  }
}

export function formatDayLabel(
  date: Date,
  timezone = 'UTC',
  locale = 'ru',
  todayLabel = 'Сегодня',
  yesterdayLabel = 'Вчера'
): string {
  const key = dayKey(date, timezone)
  const now = new Date()
  if (key === dayKey(now, timezone)) return todayLabel
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000)
  if (key === dayKey(yesterday, timezone)) return yesterdayLabel
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: timezone || 'UTC',
      day: 'numeric',
      month: 'long'
    }).format(date)
  } catch {
    return key
  }
}

export function isSameLocalDay(
  a: Date,
  b: Date,
  timezone = 'UTC'
): boolean {
  return dayKey(a, timezone) === dayKey(b, timezone)
}
