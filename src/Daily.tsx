import { useState } from 'react'
import { colors, dateKey, displayDate, moods, type Day, type Entry, type Tracker } from './model'
import { ErrorNotice } from './Editor'

const monthLabel = new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric' })

function monthDays(year: number, month: number) {
  return Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, index) =>
    dateKey(new Date(year, month, index + 1)),
  )
}

export function MonthCalendar({ today, selected, entries, days, choose }: {
  today: string; selected: string; entries: Entry[]; days: Tracker['days']; choose: (day: string) => void
}) {
  const focus = new Date((selected || today) + 'T12:00:00')
  const [month, setMonth] = useState(() => new Date(focus.getFullYear(), focus.getMonth(), 1))
  const year = month.getFullYear()
  const index = month.getMonth()
  const offset = (month.getDay() + 6) % 7
  const written = new Set(entries.map(entry => entry.day))
  return <div className="calendar">
    <div className="section-head">
      <button className="quiet" type="button" aria-label="Tháng trước" onClick={() => setMonth(new Date(year, index - 1, 1))}>‹</button>
      <strong>{monthLabel.format(month)}</strong>
      <button className="quiet" type="button" aria-label="Tháng sau" onClick={() => setMonth(new Date(year, index + 1, 1))}>›</button>
    </div>
    <div className="calendar-grid">
      {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(day => <span key={day}>{day}</span>)}
      {Array.from({ length: offset }, (_, i) => <span key={i} />)}
      {monthDays(year, index).map(day => {
        const mood = days[day]?.mood
        return <button type="button" key={day} aria-pressed={day === selected} aria-current={day === today ? 'date' : undefined}
          aria-label={displayDate(day) + (written.has(day) ? ', có nhật ký' : '') + (mood === undefined ? '' : ', ' + moods[mood])}
          onClick={() => choose(day)} style={{ background: mood === undefined ? undefined : colors[mood] }}>
          {Number(day.slice(-2))}{written.has(day) && <span aria-hidden="true"> ·</span>}
        </button>
      })}
    </div>
    <div className="calendar-legend"><small>· Có bài</small>{moods.map((mood, index) => <span key={mood} style={{ background: colors[index] }}>{mood}</span>)}</div>
  </div>
}

export function YearPixels({ days, today, choose }: {
  days: Tracker['days']; today: string; choose: (day: string) => void
}) {
  const current = Number(today.slice(0, 4))
  const [year, setYear] = useState(current)
  const years = [...new Set([current, ...Object.keys(days).map(day => Number(day.slice(0, 4)))])].sort((a, b) => b - a)
  return <section className="paper form"><h2>Một năm qua từng ô</h2>
    <label>Năm<select value={year} onChange={event => setYear(Number(event.target.value))}>{years.map(value => <option key={value}>{value}</option>)}</select></label>
    <div className="year-months">{Array.from({ length: 12 }, (_, month) => <div key={month}>
      <strong>Tháng {month + 1}</strong>
      <div className="pixel-grid">{monthDays(year, month).map(day => {
        const mood = days[day]?.mood
        return <button key={day} type="button" aria-label={displayDate(day) + (mood === undefined ? ', chưa ghi' : ', ' + moods[mood])}
          style={{ background: mood === undefined ? undefined : colors[mood] }} onClick={() => choose(day)}>
          {Number(day.slice(-2))}
        </button>
      })}</div>
    </div>)}</div>
    <div className="actions">{moods.map((mood, i) => <span className="mood-key" key={mood} style={{ background: colors[i] }}>{mood}</span>)}</div>
  </section>
}

export function DailyReflection({ day, save }: { day: Day; save: (patch: Partial<Day>) => Promise<void> }) {
  const [status, setStatus] = useState('')
  const [error, setError] = useState(false)
  const [saving, setSaving] = useState(false)
  return <form className="paper form" onSubmit={async event => {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    setSaving(true)
    setError(false)
    setStatus('')
    try {
      const energy = String(values.get('energy') ?? '')
      await save({ intention: String(values.get('intention') ?? '').trim(), reflection: String(values.get('reflection') ?? '').trim(),
        moodNote: String(values.get('moodNote') ?? '').trim(), energy: energy ? Number(energy) : undefined })
      setStatus('Đã lưu ghi chép hôm nay')
    } catch { setError(true) } finally { setSaving(false) }
  }}>
    <h2>Buổi sáng và buổi tối</h2>
    <label>Dự định buổi sáng<textarea name="intention" defaultValue={day.intention} rows={2} maxLength={2000} /></label>
    <label>Nhìn lại buổi tối<textarea name="reflection" defaultValue={day.reflection} rows={2} maxLength={2000} /></label>
    <label>Năng lượng (1–5)<input name="energy" type="number" min="1" max="5" defaultValue={day.energy} /></label>
    <label>Ghi chú cảm xúc<input name="moodNote" maxLength={300} defaultValue={day.moodNote} /></label>
    <button className="quiet" disabled={saving}>Lưu ghi chép</button>
    {error && <ErrorNotice>Chưa lưu được ghi chép. Hãy thử lại.</ErrorNotice>}
    <p role="status">{status}</p>
  </form>
}
