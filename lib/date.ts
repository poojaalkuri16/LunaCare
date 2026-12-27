import {
  addDays,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subDays,
} from 'date-fns'
import type { DateKey } from './types'

export function toKey(date: Date): DateKey {
  return format(date, 'yyyy-MM-dd')
}

export function parseKey(key: DateKey): Date {
  return parseISO(`${key}T00:00:00`)
}

export function todayKey(): DateKey {
  return toKey(new Date())
}

export function addDaysKey(key: DateKey, amount: number): DateKey {
  return toKey(addDays(parseKey(key), amount))
}

/** a - b in calendar days */
export function diffDays(a: DateKey, b: DateKey): number {
  return differenceInCalendarDays(parseKey(a), parseKey(b))
}

export function isBefore(a: DateKey, b: DateKey): boolean {
  return diffDays(a, b) < 0
}

export function isAfter(a: DateKey, b: DateKey): boolean {
  return diffDays(a, b) > 0
}

export function clampKey(key: DateKey, min: DateKey, max: DateKey): DateKey {
  if (isBefore(key, min)) return min
  if (isAfter(key, max)) return max
  return key
}

export function formatLong(key: DateKey): string {
  return format(parseKey(key), 'EEEE, d MMMM')
}

export function formatMedium(key: DateKey): string {
  return format(parseKey(key), 'd MMM yyyy')
}

export function formatShort(key: DateKey): string {
  return format(parseKey(key), 'd MMM')
}

export function formatDayMonth(key: DateKey): string {
  return format(parseKey(key), 'd MMM')
}

export function weekdayShort(key: DateKey): string {
  return format(parseKey(key), 'EEE')
}

export function weekdayNarrow(key: DateKey): string {
  return format(parseKey(key), 'EEEEE')
}

export function dayOfMonth(key: DateKey): number {
  return Number(format(parseKey(key), 'd'))
}

/** Inclusive list of the last n days ending at endKey, oldest first. */
export function lastNDays(n: number, endKey: DateKey = todayKey()): DateKey[] {
  const end = parseKey(endKey)
  return eachDayOfInterval({ start: subDays(end, n - 1), end }).map(toKey)
}

export function startOfWeekKey(key: DateKey = todayKey()): DateKey {
  return toKey(startOfWeek(parseKey(key), { weekStartsOn: 1 }))
}

export function endOfWeekKey(key: DateKey = todayKey()): DateKey {
  return toKey(endOfWeek(parseKey(key), { weekStartsOn: 1 }))
}

export function relativeDayLabel(key: DateKey, today: DateKey = todayKey()): string {
  const delta = diffDays(key, today)
  if (delta === 0) return 'Today'
  if (delta === -1) return 'Yesterday'
  if (delta === 1) return 'Tomorrow'
  return delta < 0 ? `${Math.abs(delta)} days ago` : `In ${delta} days`
}

export interface CalendarCell {
  key: DateKey | null
  day: number | null
  isCurrentMonth: boolean
}

/** Monday-first calendar matrix for the given month. */
export function monthMatrix(year: number, month: number): CalendarCell[][] {
  const first = new Date(year, month, 1)
  const last = endOfMonth(first)
  const gridStart = startOfWeek(first, { weekStartsOn: 1 })
  const gridEnd = endOfWeek(last, { weekStartsOn: 1 })
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd })
  const cells: CalendarCell[] = days.map((d) => ({
    key: toKey(d),
    day: Number(format(d, 'd')),
    isCurrentMonth: isSameMonth(d, first),
  }))
  const weeks: CalendarCell[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

export function greetingForHour(hour: number): string {
  if (hour < 5) return 'Good night'
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function formatDateLong(date: Date): string {
  return format(date, 'EEEE, d MMMM yyyy')
}

export function isSameKey(a: DateKey, b: DateKey): boolean {
  return isSameDay(parseKey(a), parseKey(b))
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return 0
  return h * 60 + m
}

/** Minutes from bedtime to wake time, wrapping past midnight. */
export function sleepDurationMinutes(bedtime: string, wakeTime: string): number {
  const bed = timeToMinutes(bedtime)
  const wake = timeToMinutes(wakeTime)
  const diff = wake - bed
  return diff >= 0 ? diff : diff + 24 * 60
}

export function formatHoursMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  if (h === 0) return `${m}m`
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

export function monthLabel(year: number, month: number): string {
  return format(new Date(year, month, 1), 'MMMM yyyy')
}
