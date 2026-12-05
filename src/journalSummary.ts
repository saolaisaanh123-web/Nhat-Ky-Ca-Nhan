import { type Entry, type Tracker } from './model'
import { moveDate, pushups, spending } from './tracking'

export type Period = 'week' | 'month'

export function periodStart(day: string, period: Period) {
  if (period === 'month') return day.slice(0, 7) + '-01'
  const weekday = new Date(day + 'T12:00:00').getDay()
  return moveDate(day, -((weekday + 6) % 7))
}

export function summarize(entries: Entry[], days: Tracker['days'], end: string, period: Period) {
  const start = periodStart(end, period)
  const includes = (day: string) => day >= start && day <= end
  const written = entries.filter(entry => !entry.deleted_at && includes(entry.day))
  const recorded = Object.entries(days).filter(([day]) => includes(day)).map(([, day]) => day)
  return {
    start,
    written: written.length,
    writingDays: new Set(written.map(entry => entry.day)).size,
    moods: recorded.filter(day => day.mood !== undefined).length,
    spending: recorded.reduce((total, day) => total + spending(day), 0),
    pushups: recorded.reduce((total, day) => total + pushups(day), 0),
  }
}

export function writingHeatmap(entries: Entry[], today: string) {
  const counts = new Map<string, number>()
  for (const entry of entries) {
    if (!entry.deleted_at) counts.set(entry.day, (counts.get(entry.day) ?? 0) + 1)
  }
  const start = moveDate(periodStart(today, 'week'), -7 * 25)
  const days = Array.from({ length: 26 * 7 }, (_, offset) => {
    const day = moveDate(start, offset)
    return { day, count: counts.get(day) ?? 0, future: day > today }
  })
  return days
}
