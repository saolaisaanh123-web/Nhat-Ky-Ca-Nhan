import { dateKey, type Day, type Habit, type Tracker } from './model'

const currency = new Intl.NumberFormat('vi-VN')
export const vnd = (amount: number) => currency.format(amount) + ' ₫'
export const spending = (day?: Day) => (day?.expenses ?? []).reduce((sum, item) => sum + item.amount, 0)
export const pushups = (day?: Day) => (day?.pushupSets ?? []).reduce((sum, count) => sum + count, 0)

export function positiveInteger(input: string, max: number) {
  const value = Number(input)
  return /^\d+$/.test(input) && Number.isSafeInteger(value) && value > 0 && value <= max ? value : null
}

export function moveDate(day: string, by: number) {
  const value = new Date(day + 'T12:00:00')
  value.setDate(value.getDate() + by)
  return dateKey(value)
}

export function scheduled(habit: Habit, day: string) {
  if ((habit.created && day < habit.created) || (habit.archived && day >= habit.archived)) return false
  const prior = habit.priorSchedules?.find(schedule => day < schedule.until)
  const weekdays = prior ? prior.weekdays : habit.weekdays
  return !weekdays || weekdays.includes(new Date(day + 'T12:00:00').getDay())
}

export function habitStats(habit: Habit, days: Tracker['days'], today: string) {
  const start = habit.created ?? Object.keys(days).sort()[0] ?? today
  const hasDone = (day: string) => days[day]?.done?.includes(habit.id) ?? false
  const previous = (day: string) => moveDate(day, -1)
  let streak = 0
  for (let day = today; day >= start; day = previous(day)) {
    if (scheduled(habit, day) || hasDone(day)) {
      if (hasDone(day)) streak++
      else if (day !== today) break
    }
  }
  function rate(length: number) {
    const period = Array.from({ length }, (_, index) => moveDate(today, -index))
      .filter(day => scheduled(habit, day) || hasDone(day))
    return period.length ? Math.round(100 * period.filter(hasDone).length / period.length) : null
  }
  return { streak, week: rate(7), month: rate(30) }
}
