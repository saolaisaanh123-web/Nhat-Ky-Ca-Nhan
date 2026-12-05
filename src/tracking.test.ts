import { expect, it } from 'vitest'
import { habitStats, positiveInteger, pushups, spending, vnd } from './tracking'

it('keeps completed logs in the weekly rate and streak after archive', () => {
  const habit = { id: 'read', label: 'Reading', created: '2026-12-01', archived: '2026-12-04' }
  const days = { '2026-12-02': { done: ['read'] }, '2026-12-03': { done: ['read'] } }
  expect(habitStats(habit, days, '2026-12-05')).toEqual({ streak: 2, week: 67, month: 67 })
})

it('uses the previous schedule for historical completion rates', () => {
  const habit = { id: 'read', label: 'Reading', created: '2026-12-01', weekdays: [6],
    priorSchedules: [{ until: '2026-12-05', weekdays: [3, 4] }] }
  expect(habitStats(habit, { '2026-12-03': { done: ['read'] } }, '2026-12-05')).toEqual({
    streak: 1, week: 33, month: 33,
  })
})

it('formats integer VND and totals push-up sets', () => {
  expect(vnd(spending({ expenses: [{ id: '1', amount: 45000, note: '', category: '' }] }))).toBe('45.000 ₫')
  expect(pushups({ pushupSets: [5, 10] })).toBe(15)
  for (const input of ['0', '-1', '1.1', '1e3', '1001']) expect(positiveInteger(input, 1000)).toBeNull()
})
