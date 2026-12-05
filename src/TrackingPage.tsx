import { useState } from 'react'
import { displayDate, type Day, type Tracker } from './model'
import { habitStats, moveDate, positiveInteger, pushups, scheduled, spending, vnd } from './tracking'

export function TrackingPage({ tracker, today, save, close }: {
  tracker: Tracker; today: string; save: (date: string, patch: Partial<Day>) => Promise<void>; close: () => void
}) {
  const [date, setDate] = useState(today)
  const [range, setRange] = useState(7)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const day = tracker.days[date] ?? {}
  const done = day.done ?? []
  const sets = day.pushupSets ?? []
  const rows = Array.from({ length: range }, (_, index) => {
    const key = moveDate(date, -index)
    return { key, cost: spending(tracker.days[key]), reps: pushups(tracker.days[key]) }
  }).reverse()
  async function write(patch: Partial<Day>) {
    setBusy(true)
    setError('')
    try { await save(date, patch); return true } catch { setError('Chưa lưu được thay đổi. Hãy thử lại.'); return false }
    finally { setBusy(false) }
  }
  function parse(value: string, max: number) {
    const number = positiveInteger(value, max)
    if (!number) setError('Nhập số nguyên từ 1 đến ' + max.toLocaleString('vi-VN') + '.')
    return number
  }
  return <main id="content" className="subpage">
    <div className="page-head"><h1>Theo dõi hằng ngày</h1><button className="quiet" onClick={close}>Quay lại</button></div>
    <section className="paper form">
      <label>Ngày theo dõi<input type="date" max={today} value={date} onChange={event => {
        if (event.target.value && event.target.value <= today) setDate(event.target.value)
      }} /></label>
      {error && <p role="alert" className="error">{error}</p>}
      <h2>Thói quen</h2>
      {tracker.habits.filter(habit => scheduled(habit, date) || done.includes(habit.id)).map(habit =>
        <label key={habit.id}><input type="checkbox" disabled={busy} checked={done.includes(habit.id)} onChange={event =>
          void write({ done: event.target.checked ? [...done, habit.id] : done.filter(id => id !== habit.id) })} /> {habit.icon} {habit.label}</label>)}
      <ul className="record-list">{tracker.habits.map(habit => {
        const { streak, week, month } = habitStats(habit, tracker.days, date)
        return <li key={habit.id}>{habit.icon} {habit.label}<small>{streak} kỳ liên tiếp · 7 ngày {week === null ? '—' : week + '%'} · 30 ngày {month === null ? '—' : month + '%'}</small></li>
      })}</ul>
    </section>
    <section className="paper form"><h2>Số tiền đã chi</h2><strong>{vnd(spending(day))}</strong>
      <form className="form" onSubmit={async event => {
        event.preventDefault()
        const form = event.currentTarget
        const fields = new FormData(form)
        const amount = parse(String(fields.get('amount')), 1_000_000_000)
        if (!amount) return
        const saved = await write({ expenses: [...day.expenses ?? [], { id: crypto.randomUUID(), amount,
          note: String(fields.get('note')).trim(), category: String(fields.get('category')).trim() }] })
        if (saved) form.reset()
      }}>
        <label>Số tiền (VND)<input name="amount" inputMode="numeric" pattern="[0-9]+" maxLength={10} required /></label>
        <label>Ghi chú<input name="note" maxLength={120} /></label>
        <label>Danh mục (tùy chọn)<input name="category" maxLength={40} /></label>
        <button className="primary" disabled={busy}>Thêm khoản chi</button>
      </form>
      <ul className="record-list">{day.expenses?.map(item => <li key={item.id}>
        <span>{vnd(item.amount)}{item.note && ' · ' + item.note}{item.category && ' · ' + item.category}</span>
        <button className="quiet" disabled={busy} onClick={() => {
          if (confirm('Xóa khoản chi này?')) void write({ expenses: day.expenses?.filter(expense => expense.id !== item.id) })
        }}>Xóa khoản chi</button>
      </li>)}</ul>
    </section>
    <section className="paper form"><h2>Chống đẩy</h2><strong>{pushups(day)} cái{tracker.pushupGoal ? ' / ' + tracker.pushupGoal : ''}</strong>
      <div className="actions">{[5, 10].map(count => <button className="quiet" disabled={busy || sets.length >= 1000} key={count} onClick={() => void write({ pushupSets: [...sets, count] })}>+{count}</button>)}
        <button className="quiet" disabled={busy || !sets.length} onClick={() => void write({ pushupSets: sets.slice(0, -1) })}>Hoàn tác set cuối</button></div>
      <form className="inline-form" onSubmit={async event => {
        event.preventDefault()
        const form = event.currentTarget
        const value = parse(String(new FormData(form).get('reps')), 10000)
        if (!value) return
        const saved = await write({ pushupSets: [...sets, value] })
        if (saved) form.reset()
      }}><label>Số cái tùy chỉnh<input name="reps" inputMode="numeric" pattern="[0-9]+" maxLength={5} required /></label>
        <button className="quiet" disabled={busy || sets.length >= 1000}>Thêm set</button></form>
      {sets.map((count, index) => <form className="inline-form" key={date + ':' + index + ':' + count} onSubmit={event => {
        event.preventDefault()
        const value = parse(String(new FormData(event.currentTarget).get('count')), 10000)
        if (value) void write({ pushupSets: sets.map((amount, position) => index === position ? value : amount) })
      }}><label>Set {index + 1}<input name="count" defaultValue={count} inputMode="numeric" maxLength={5} required /></label>
        <button className="quiet" disabled={busy}>Sửa set</button></form>)}
    </section>
    <form className="paper form" key={date} onSubmit={event => {
      event.preventDefault()
      const value = String(new FormData(event.currentTarget).get('sleep') ?? '')
      void write({ sleep: value === '' ? undefined : Number(value) })
    }}><h2>Giấc ngủ</h2><label>Số giờ ngủ<input name="sleep" type="number" min="0" max="24" step="0.1" defaultValue={day.sleep} /></label>
      <button className="quiet" disabled={busy}>Lưu giờ ngủ</button>
    </form>
    <section className="paper form"><h2>Lịch sử chi tiêu và chống đẩy</h2>
      <label>Khoảng thời gian<select value={range} onChange={event => setRange(Number(event.target.value))}>
        <option value={1}>Ngày</option><option value={7}>7 ngày</option><option value={30}>30 ngày</option>
      </select></label>
      <p>{vnd(rows.reduce((sum, row) => sum + row.cost, 0))} · {rows.reduce((sum, row) => sum + row.reps, 0)} cái</p>
      {rows.map(({ key, cost, reps }) => <div className="tracking-bars" key={key}>
        <strong>{displayDate(key)}</strong>
        <label>Chi {vnd(cost)}<progress value={cost} max={Math.max(1, ...rows.map(row => row.cost))} /></label>
        <label>{reps} cái<progress value={reps} max={Math.max(1, ...rows.map(row => row.reps))} /></label>
      </div>)}
    </section>
  </main>
}
