// Pure time-zone, DST and quiet-hours helpers built on the isolate's Intl API.

import {
  DEFAULT_QUIET_END,
  DEFAULT_QUIET_START,
  DEFAULT_TIMEZONE
} from './config.js';

const formatterCache = new Map();

function getFormatter(timeZone) {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

export function zonedParts(date, timeZone = DEFAULT_TIMEZONE) {
  const d = date instanceof Date ? date : new Date(date);
  const parts = getFormatter(timeZone || DEFAULT_TIMEZONE).formatToParts(d);
  const out = {};
  for (const part of parts) {
    if (part.type === 'year') out.year = Number(part.value);
    else if (part.type === 'month') out.month = Number(part.value);
    else if (part.type === 'day') out.day = Number(part.value);
    else if (part.type === 'hour') out.hour = Number(part.value);
    else if (part.type === 'minute') out.minute = Number(part.value);
    else if (part.type === 'second') out.second = Number(part.value);
  }
  return out;
}

function wallAsUtcMs(parts) {
  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
}

function offsetMsAt(dateMs, timeZone) {
  const truncated = Math.floor(dateMs / 1000) * 1000;
  const parts = zonedParts(new Date(truncated), timeZone);
  return wallAsUtcMs(parts) - truncated;
}

function wallMatches(utcMs, year, month, day, hour, minute, timeZone) {
  const parts = zonedParts(new Date(utcMs), timeZone);
  return (
    parts.year === year &&
    parts.month === month &&
    parts.day === day &&
    parts.hour === hour &&
    parts.minute === minute
  );
}

/**
 * Convert local wall-clock time in an IANA zone to a UTC Date.
 * DST gap (spring forward) resolves to the post-jump instant; ambiguous
 * fall-back times choose the earlier instant.
 */
export function localTimeToUtc(year, month, day, hour, minute, timeZone) {
  const tz = timeZone || DEFAULT_TIMEZONE;
  const guess = Date.UTC(year, month - 1, day, hour, minute, 0);
  const offsetBefore = offsetMsAt(guess - 24 * 3600 * 1000, tz);
  const offsetAfter = offsetMsAt(guess + 24 * 3600 * 1000, tz);
  const candidateA = guess - offsetBefore;
  const candidateB = guess - offsetAfter;
  const matchesA = wallMatches(candidateA, year, month, day, hour, minute, tz);
  const matchesB = wallMatches(candidateB, year, month, day, hour, minute, tz);

  if (matchesA && matchesB) {
    return new Date(Math.min(candidateA, candidateB));
  }
  if (matchesA) return new Date(candidateA);
  if (matchesB) return new Date(candidateB);
  // Nonexistent local time (DST gap): resolve to the post-jump instant.
  return new Date(Math.max(candidateA, candidateB));
}

/** UTC bounds [start, end) of the owner's local calendar day containing `date`. */
export function localDayBounds(date, timeZone) {
  const d = date instanceof Date ? date : new Date(date);
  const tz = timeZone || DEFAULT_TIMEZONE;
  const parts = zonedParts(d, tz);
  const start = localTimeToUtc(parts.year, parts.month, parts.day, 0, 0, tz);
  const next = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day) + 24 * 3600 * 1000
  );
  const end = localTimeToUtc(
    next.getUTCFullYear(),
    next.getUTCMonth() + 1,
    next.getUTCDate(),
    0,
    0,
    tz
  );
  return { start, end };
}

export function parseMinutes(value, fallback) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
    if (match) return Number(match[1]) * 60 + Number(match[2]);
  }
  return fallback;
}

export function formatMinutes(minutes) {
  const safe = Math.max(0, Math.min(1439, Math.floor(Number(minutes) || 0)));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function inQuietWindow(date, timeZone, startMinutes, endMinutes) {
  const tz = timeZone || DEFAULT_TIMEZONE;
  const start = Number.isFinite(startMinutes) ? startMinutes : DEFAULT_QUIET_START;
  const end = Number.isFinite(endMinutes) ? endMinutes : DEFAULT_QUIET_END;
  if (start === end) return false;
  const parts = zonedParts(date, tz);
  const minuteOfDay = parts.hour * 60 + parts.minute;
  if (start < end) return minuteOfDay >= start && minuteOfDay < end;
  return minuteOfDay >= start || minuteOfDay < end;
}

/**
 * Effective delivery time: dueAt when quiet hours are disabled or dueAt is
 * outside the quiet window; otherwise the next local quietEnd strictly after
 * dueAt, converted to UTC.
 */
export function effectiveDeliveryAt(dueAt, settings) {
  const due = dueAt instanceof Date ? dueAt : new Date(dueAt);
  const s = settings || {};
  if (s.quietEnabled === false) return due;
  const tz = s.timezone || DEFAULT_TIMEZONE;
  const start = parseMinutes(s.quietStart, DEFAULT_QUIET_START);
  const end = parseMinutes(s.quietEnd, DEFAULT_QUIET_END);
  if (!inQuietWindow(due, tz, start, end)) return due;

  const endHour = Math.floor(end / 60);
  const endMinute = end % 60;
  const parts = zonedParts(due, tz);
  const dayStartUtc = Date.UTC(parts.year, parts.month - 1, parts.day);

  for (let i = 0; i < 4; i += 1) {
    const day = new Date(dayStartUtc + i * 24 * 3600 * 1000);
    const candidate = localTimeToUtc(
      day.getUTCFullYear(),
      day.getUTCMonth() + 1,
      day.getUTCDate(),
      endHour,
      endMinute,
      tz
    );
    if (candidate.getTime() > due.getTime()) return candidate;
  }
  return new Date(due.getTime() + 24 * 3600 * 1000);
}
