import { useState } from 'react'
import { type Habit } from './model'
import { ErrorNotice } from './Editor'

const days = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']


export function Habits({ habits, today, save }: { habits: Habit[]; today: string; save: (habits: Habit[]) => Promise<void> }) {
  const [current, setCurrent] = useState<Habit>()
  const [icon, setIcon] = useState('')
  const [label, setLabel] = useState('')
  const [weekdays, setWeekdays] = useState([0, 1, 2, 3, 4, 5, 6])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  function edit(habit?: Habit) {
    setCurrent(habit)
    setIcon(habit?.icon ?? '')
    setLabel(habit?.label ?? '')
    setWeekdays(habit?.weekdays ?? [0, 1, 2, 3, 4, 5, 6])
  }
  async function persist(next: Habit[]) {
    setBusy(true)
    setError(false)
    try { await save(next); return true } catch { setError(true); return false }
    finally { setBusy(false) }
  }
  function move(index: number, direction: number) {
    const next = [...habits]
    const target = index + direction
    const currentHabit = next[index]
    next[index] = next[target]
    next[target] = currentHabit
    void persist(next)
  }
  return <section className="paper form">
    <h2>Thói quen</h2>
    {error && <ErrorNotice>Chưa lưu được thói quen.</ErrorNotice>}
    <ul className="record-list memory-list">{habits.map((habit, index) => <li key={habit.id}>
      <span>{habit.icon} {habit.label}{habit.archived && ' · Đã lưu trữ'}</span>
      <div className="actions">
        <button className="quiet" disabled={busy} onClick={() => edit(habit)}>Sửa</button>
        <button className="quiet" disabled={busy || index === 0} aria-label={'Đưa lên: ' + habit.label} onClick={() => move(index, -1)}>↑</button>
        <button className="quiet" disabled={busy || index === habits.length - 1} aria-label={'Đưa xuống: ' + habit.label} onClick={() => move(index, 1)}>↓</button>
        <button className="quiet" disabled={busy || !!habit.archived} onClick={() => {
          if (confirm('Lưu trữ thói quen này? Lịch sử vẫn được giữ.')) void persist(habits.map(value => value.id === habit.id ? { ...value, archived: today } : value))
        }}>Lưu trữ</button>
      </div>
    </li>)}</ul>
    <form className="form" onSubmit={async event => {
      event.preventDefault()
      if (!label.trim() || !weekdays.length) return
      const priorSchedules = current && !current.priorSchedules?.some(schedule => schedule.until === today)
        ? [...current.priorSchedules ?? [], { until: today, weekdays: current.weekdays }]
        : current?.priorSchedules
      const habit = { ...current, id: current?.id ?? crypto.randomUUID(), label: label.trim(), icon: icon.trim(),
        created: current ? current.created : today, weekdays, priorSchedules }
      if (await persist(current ? habits.map(value => value.id === habit.id ? habit : value) : [...habits, habit])) edit()
    }}>
      <label>Tên thói quen<input value={label} onChange={event => setLabel(event.target.value)} maxLength={60} required /></label>
      <label>Biểu tượng <input value={icon} onChange={event => setIcon(event.target.value)} maxLength={12} /></label>
      <fieldset><legend>Lặp vào</legend><div className="actions weekdays">{days.map((day, index) => <label key={day}>
        <input type="checkbox" checked={weekdays.includes(index)} onChange={event =>
          setWeekdays(currentDays => event.target.checked ? [...currentDays, index] : currentDays.filter(value => value !== index))
        } /> {day}
      </label>)}</div></fieldset>
      <div className="actions"><button className="primary" disabled={busy || !weekdays.length}>{current ? 'Lưu sửa' : 'Thêm'}</button>
        {current && <button type="button" className="quiet" onClick={() => edit()}>Hủy sửa</button>}</div>
    </form>
  </section>
}
