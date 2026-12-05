import { expect, it } from 'vitest'
import { periodStart, summarize, writingHeatmap } from './journalSummary'
import type { Entry } from './model'

const entry = (day: string, deleted_at: string | null = null): Entry =>
  ({ id: day, day, title: '', body: '', image: null, updated_at: day, deleted_at })

it('uses Monday and calendar month boundaries and excludes trash', () => {
  expect(periodStart('2026-12-06', 'week')).toBe('2026-11-30')
  expect(periodStart('2026-12-06', 'month')).toBe('2026-12-01')
  expect(summarize([entry('2026-11-30'), entry('2026-12-01'), entry('2026-12-01'),
    entry('2026-12-02', '2026-12-05'), entry('2026-12-07')], {
    '2026-12-01': { mood: 0, pushupSets: [5, 10], expenses: [{ id: 'a', amount: 45000, note: '', category: '' }] },
  }, '2026-12-06', 'month')).toEqual({ start: '2026-12-01', written: 2, writingDays: 1, moods: 1, spending: 45000, pushups: 15 })
})

it('fills 26 weeks and leaves future days inactive', () => {
  const heatmap = writingHeatmap([entry('2026-12-05'), entry('2026-12-05', '2026-12-05')], '2026-12-05')
  expect(heatmap).toHaveLength(182)
  expect(heatmap.at(-2)).toEqual({ day: '2026-12-05', count: 1, future: false })
  expect(heatmap.at(-1)).toEqual({ day: '2026-12-06', count: 0, future: true })
})
