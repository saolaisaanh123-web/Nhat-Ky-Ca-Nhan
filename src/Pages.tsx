import { useState } from 'react'
import { CalendarDays, ChartNoAxesColumn, ImagePlus, Plus, Trash2 } from 'lucide-react'
import { displayDate, moods, normalize, stickerSlots, visibleEntries, type Day, type Entry, type Tracker } from './model'
import { ErrorNotice } from './Editor'
import { Sticker } from './Home'
import { resolveSticker, stickerPack } from './stickers'
import { readImage } from './store'

export function Archive({ entries, today, edit, restore }: {
  entries: Entry[]; today: string; edit: (entry?: Entry, day?: string) => void; restore: (entry: Entry) => Promise<void>
}) {
  const [date, setDate] = useState('')
  const [query, setQuery] = useState('')
  const [trash, setTrash] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const results = visibleEntries(entries, trash).filter(entry => (!date || date === entry.day) && normalize(entry.title + ' ' + entry.body).includes(normalize(query.trim())))
  return <main id="content" className="subpage"><div className="page-head"><div><CalendarDays size={22} /><h1>Lịch nhật ký</h1></div><button className="primary" onClick={() => edit(undefined, date || today)}><Plus size={17} /> Thêm bài</button></div>
    <section className="paper form"><div className="actions"><button className="quiet" aria-pressed={!trash} onClick={() => { setTrash(false); setError('') }}>Bài viết</button><button className="quiet" aria-pressed={trash} onClick={() => { setTrash(true); setError('') }}><Trash2 size={16} /> Thùng rác</button></div>
      <label>Tìm bài viết<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <label>Lọc theo ngày<input type="date" value={date} onChange={event => setDate(event.target.value)} /></label>
      {trash && <p>Bạn có thể khôi phục bài trong 30 ngày kể từ khi chuyển vào thùng rác.</p>}
      {error && <ErrorNotice>{error}</ErrorNotice>}
      {results.length === 0 ? <p>Chưa có bài viết phù hợp.</p> : <ul className="record-list">{results.map(entry => <li key={entry.id}><div><strong>{entry.title || 'Không có tiêu đề'}</strong><p>{displayDate(entry.day)}</p></div>{trash ? <button className="quiet" disabled={busy} onClick={async () => { setBusy(true); setError(''); try { await restore(entry) } catch { setError('Khôi phục chưa thành công. Hãy thử lại.') } finally { setBusy(false) } }}>Khôi phục</button> : <button className="quiet" onClick={() => edit(entry)}>Mở bài</button>}</li>)}</ul>}
    </section></main>
}

export function Insights({ tracker, entries }: { tracker: Tracker; entries: Entry[] }) {
  const days = Object.values(tracker.days)
  const counts = moods.map((_, index) => days.filter(day => day.mood === index).length)
  const total = counts.reduce((sum, count) => sum + count, 0)
  return <main id="content" className="subpage"><div className="page-head"><div><ChartNoAxesColumn size={22} /><h1>Phân tích</h1></div></div>
    <section className="paper form"><h2>Cảm xúc đã ghi</h2><p>{total} ngày có ghi cảm xúc trên thiết bị này.</p>
      {total === 0 ? <p>Hãy ghi cảm xúc để bắt đầu theo dõi.</p> : moods.map((mood, i) => <div key={mood} className="stat"><span>{mood}</span><progress aria-label={mood} value={counts[i]} max={total} /><span>{counts[i]}</span></div>)}
      <h2>Nhật ký</h2><p>{entries.length} bài đang lưu.</p></section></main>
}

export function Profile({ tracker, save, signOut, local, clear }: {
  tracker: Tracker; save: (value: Tracker) => Promise<void>; signOut: () => Promise<void>; local: boolean; clear: () => Promise<void>
}) {
  const [habit, setHabit] = useState('')
  const [goal, setGoal] = useState(String(tracker.goal))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function perform(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try { await action() } catch (reason) { setError(reason instanceof Error ? reason.message : 'Thao tác chưa thành công. Hãy thử lại.') } finally { setBusy(false) }
  }
  return <main id="content" className="subpage"><div className="page-head"><h1>Cá nhân</h1></div>
    {error && <ErrorNotice>{error}</ErrorNotice>}
    <section className="paper form"><h2>Góc của bạn</h2>
      <p>Ảnh đại diện và thông tin theo dõi được lưu trên thiết bị này.</p>
      <div className="actions"><label className="quiet file-button"><ImagePlus size={17} /> Chọn ảnh đại diện<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={busy} onChange={event => { const file = event.target.files?.[0]; if (file) void perform(async () => save({ ...tracker, avatar: await readImage(file) })); event.target.value = '' }} /></label>
      {tracker.avatar && <button className="quiet" disabled={busy} onClick={() => void perform(() => save({ ...tracker, avatar: '' }))}>Gỡ ảnh</button>}</div>
      <form className="inline-form" onSubmit={event => { event.preventDefault(); void perform(() => save({ ...tracker, goal: Number(goal) })) }}><label>Mục tiêu nước (ly/ngày)<input value={goal} onChange={event => setGoal(event.target.value)} required type="number" min="1" max="30" /></label><button className="primary" disabled={busy}>Lưu mục tiêu</button></form>
    </section>
    <section className="paper form"><h2>Sticker trang chủ</h2>
      <p>Chọn ảnh ở từng vị trí. Ảnh được lưu trên thiết bị này.</p>
      <ul className="record-list sticker-settings">{stickerSlots.map(({ id, label }) => {
        const choice = tracker.stickers?.[id]
        const image = resolveSticker(id, choice)
        return <li key={id}>
          <Sticker image={image} portrait fallback={id === 'habits' ? '🌼' : '🦋'} />
          <div className="actions">
            <label className="quiet file-button">Chọn ảnh sticker {label.toLowerCase()}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={busy} onChange={event => {
              const file = event.target.files?.[0]
              if (file) void perform(async () => save({ ...tracker, stickers: { ...tracker.stickers, [id]: await readImage(file) } }))
              event.target.value = ''
            }} /></label>
            <label>Ảnh có sẵn cho {label.toLowerCase()}
              <select disabled={busy} value={choice === undefined ? 'default' : choice && !choice.startsWith('data:') ? choice : choice ? 'custom' : 'none'} onChange={event => {
                const selected = event.target.value
                void perform(() => save({ ...tracker, stickers: { ...tracker.stickers, [id]: selected === 'default' ? undefined : selected === 'none' ? '' : selected } }))
              }}>
                <option value="default">Ảnh mặc định</option>
                <option value="none">Ẩn ảnh</option>
                {choice?.startsWith('data:') && <option value="custom" disabled>Ảnh đã tải lên</option>}
                {stickerPack.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
            {choice && <button className="quiet" disabled={busy} onClick={() => void perform(() => save({ ...tracker, stickers: { ...tracker.stickers, [id]: '' } }))}>Gỡ ảnh {label.toLowerCase()}</button>}
          </div>
        </li>
      })}</ul>
    </section>
    <section className="paper form"><h2>Thói quen</h2>
      <ul className="record-list">{tracker.habits.map(item => <li key={item.id}><span>{item.label}</span><button className="quiet" disabled={busy} onClick={() => { if (confirm('Xóa thói quen này?')) void perform(() => save({ ...tracker, habits: tracker.habits.filter(value => value.id !== item.id) })) }}>Xóa</button></li>)}</ul>
      <form className="inline-form" onSubmit={event => { event.preventDefault(); if (habit.trim()) void perform(async () => { await save({ ...tracker, habits: [...tracker.habits, { id: crypto.randomUUID(), label: habit.trim() }] }); setHabit('') }) }}><label>Tên thói quen<input value={habit} onChange={event => setHabit(event.target.value)} maxLength={60} required /></label><button className="primary" disabled={busy}>Thêm</button></form>
    </section>
    <section className="paper form"><h2>Dữ liệu cá nhân</h2><p>{local ? 'Bạn đang dùng chế độ trên thiết bị. Nhật ký chỉ có trong trình duyệt này.' : 'Nhật ký đã lưu thuộc tài khoản Supabase của bạn.'}</p>
      <div className="actions"><button className="quiet" disabled={busy} onClick={() => { if (confirm('Xóa vĩnh viễn dữ liệu trên thiết bị này?')) void perform(async () => { await clear(); setGoal('8') }) }}>Xóa dữ liệu trên thiết bị</button><button className="quiet" disabled={busy} onClick={() => void perform(signOut)}>{local ? 'Thoát chế độ thiết bị' : 'Đăng xuất'}</button></div>
    </section></main>
}

export function Metrics({ day, save, close }: { day: Day; save: (patch: Partial<Day>) => Promise<void>; close: () => void }) {
  const [sleep, setSleep] = useState(day.sleep?.toString() ?? '')
  const [steps, setSteps] = useState(day.steps?.toString() ?? '')
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  return <main id="content" className="subpage"><div className="page-head"><h1>Chỉ số hôm nay</h1></div>
    <form className="paper form" onSubmit={async event => { event.preventDefault(); setBusy(true); try { await save({ sleep: sleep === '' ? undefined : Number(sleep), steps: steps === '' ? undefined : Number(steps) }); close() } catch { setError(true) } finally { setBusy(false) } }}>
      <label>Giấc ngủ (giờ)<input type="number" min="0" max="24" step="0.1" value={sleep} onChange={event => setSleep(event.target.value)} /></label>
      <label>Bước chân<input type="number" min="0" step="1" value={steps} onChange={event => setSteps(event.target.value)} /></label>
      {error && <ErrorNotice>Không lưu được chỉ số. Hãy thử lại.</ErrorNotice>}
      <div className="actions"><button className="primary" disabled={busy}>Lưu chỉ số</button><button className="quiet" type="button" disabled={busy} onClick={close}>Quay lại</button></div>
    </form></main>
}
