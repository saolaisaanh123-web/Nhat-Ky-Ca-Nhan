import { useEffect, useState } from 'react'
import { CalendarDays, ChartNoAxesColumn, ImagePlus, Plus, Trash2 } from 'lucide-react'
import { dateKey, displayDate, entryTags, moods, normalize, stickerSlots, visibleEntries, type Day, type Entry, type Tracker } from './model'
import { ErrorNotice } from './Editor'
import { Sticker } from './Home'
import { resolveSticker, stickerPack } from './stickers'
import { JournalAssistant } from './JournalAssistant'
import { Habits } from './Habits'
import { English } from './English'
import type { AccountRecord } from './accountData'
import { Backup } from './Backup'
import { Memories } from './Memories'
import { MonthCalendar, YearPixels } from './Daily'
import { readImage, supabase } from './store'

export function Archive({ entries, today, tracker, initialDate, edit, restore }: {
  entries: Entry[]; today: string; tracker: Tracker; initialDate: string; edit: (entry?: Entry, day?: string) => void; restore: (entry: Entry) => Promise<void>
}) {
  const [date, setDate] = useState(initialDate)
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState('')
  const [trash, setTrash] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const visible = visibleEntries(entries, trash)
  const tags = [...new Set(visible.flatMap(entry => entryTags(entry.body)))].sort()
  const results = visible.filter(entry => (!tag || entryTags(entry.body).includes(tag)) && (!date || date === entry.day) && normalize(entry.title + ' ' + entry.body).includes(normalize(query.trim())))
  return <main id="content" className="subpage"><div className="page-head"><div><CalendarDays size={22} /><h1>Lịch nhật ký</h1></div><button className="primary" onClick={() => edit(undefined, date || today)}><Plus size={17} /> Thêm bài</button></div>
    <section className="paper form"><div className="actions"><button className="quiet" aria-pressed={!trash} onClick={() => { setTrash(false); setTag(''); setError('') }}>Bài viết</button><button className="quiet" aria-pressed={trash} onClick={() => { setTrash(true); setTag(''); setError('') }}><Trash2 size={16} /> Thùng rác</button></div>
      {!trash && <MonthCalendar key={date.slice(0, 7) || today.slice(0, 7)} today={today} selected={date} entries={visibleEntries(entries, false)} days={tracker.days} choose={setDate} />}
      <label>Tìm bài viết<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
      {tags.length > 0 && <label>Lọc theo thẻ<select value={tag} onChange={event => setTag(event.target.value)}>
        <option value="">Tất cả thẻ</option>{tags.map(value => <option key={value}>{value}</option>)}
      </select></label>}
      <label>Lọc theo ngày<input type="date" value={date} onChange={event => setDate(event.target.value)} /></label>
      {trash && <p>Bạn có thể khôi phục bài trong 30 ngày kể từ khi chuyển vào thùng rác.</p>}
      {error && <ErrorNotice>{error}</ErrorNotice>}
      {results.length === 0 ? <p>Chưa có bài viết phù hợp.</p> : <ul className="record-list">{results.map(entry => <li key={entry.id}><div><strong>{entry.title || 'Không có tiêu đề'}</strong><p>{displayDate(entry.day)}</p></div>{trash ? <button className="quiet" disabled={busy} onClick={async () => { setBusy(true); setError(''); try { await restore(entry) } catch { setError('Khôi phục chưa thành công. Hãy thử lại.') } finally { setBusy(false) } }}>Khôi phục</button> : <button className="quiet" onClick={() => edit(entry)}>Mở bài</button>}</li>)}</ul>}
    </section></main>
}

export function Insights({ tracker, entries, today, choose, open }: { tracker: Tracker; entries: Entry[]; today: string; choose: (day: string) => void; open: (entry: Entry) => void }) {
  const days = Object.values(tracker.days)
  const counts = moods.map((_, index) => days.filter(day => day.mood === index).length)
  const [range, setRange] = useState(7)
  const [topic, setTopic] = useState('')
  const start = new Date(today + 'T12:00:00')
  start.setDate(start.getDate() - range + 1)
  const recent = entries.filter(entry => entry.day >= dateKey(start) && entry.day <= today)
  const tagCounts = new Map<string, number>()
  for (const entry of recent) for (const tag of entryTags(entry.body)) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1)
  const matches = topic ? recent.filter(entry => entryTags(entry.body).includes(topic)) : []
  const relatedTags = [...new Set(matches.flatMap(entry => entryTags(entry.body)))].filter(tag => tag !== topic)
  const sleepAndMood = Object.entries(tracker.days).filter(([date, day]) =>
    date >= dateKey(start) && date <= today && day.sleep !== undefined && day.mood !== undefined).map(([, day]) => day)
  const rested = sleepAndMood.filter(day => day.sleep! >= (tracker.sleepGoal ?? 8))
  const shorter = sleepAndMood.filter(day => day.sleep! < (tracker.sleepGoal ?? 8))
  const positive = (group: Day[]) => group.filter(day => day.mood! < 2).length
  const topics = [...tagCounts].sort((a, b) => b[1] - a[1])
  const total = counts.reduce((sum, count) => sum + count, 0)
  return <main id="content" className="subpage"><div className="page-head"><div><ChartNoAxesColumn size={22} /><h1>Phân tích</h1></div></div>
    <section className="paper form"><h2>Cảm xúc đã ghi</h2><p>{total} ngày có ghi cảm xúc trên thiết bị này.</p>
      {total === 0 ? <p>Hãy ghi cảm xúc để bắt đầu theo dõi.</p> : moods.map((mood, i) => <div key={mood} className="stat"><span>{mood}</span><progress aria-label={mood} value={counts[i]} max={total} /><span>{counts[i]}</span></div>)}
      <h2>Nhật ký</h2><p>{entries.length} bài đang lưu.</p></section>
    <section className="paper form"><h2>Tổng kết nhật ký</h2>
      <label>Khoảng thời gian<select value={range} onChange={event => { setRange(Number(event.target.value)); setTopic('') }}><option value={7}>7 ngày</option><option value={30}>30 ngày</option><option value={365}>365 ngày</option></select></label>
      <p>{recent.length} bài trong {range} ngày</p>
      {topics.length > 0 ? <ul>{topics.map(([tag, count]) => <li key={tag}><button type="button" className="quiet" aria-pressed={topic === tag} onClick={() => setTopic(tag)}>#{tag} · {count} bài</button></li>)}</ul> : <p>Chưa có thẻ trong khoảng thời gian này.</p>}
      {topic && <div className="form"><h3>Bài và thẻ liên quan đến #{topic}</h3>
        <div className="actions">{relatedTags.map(tag => <button key={tag} className="quiet" onClick={() => setTopic(tag)}>#{tag}</button>)}</div>
        <ul className="record-list">{matches.map(entry => <li key={entry.id}><span>{entry.title || 'Không có tiêu đề'}</span><button className="quiet" onClick={() => open(entry)}>Mở bài</button></li>)}</ul>
      </div>}
      <h3>Giấc ngủ và cảm xúc</h3>
      {rested.length < 3 || shorter.length < 3 ? <p>Chưa đủ dữ liệu so sánh. Đã ghi cả hai chỉ số trong {sleepAndMood.length} ngày.</p> :
        <p>Cảm xúc vui hoặc rất vui xuất hiện trong {positive(rested)}/{rested.length} ngày đạt mục tiêu ngủ và {positive(shorter)}/{shorter.length} ngày ngủ ít hơn mục tiêu. Số liệu mô tả những ngày đã ghi.</p>}
    </section>
    {supabase && tracker.english?.ai && import.meta.env.VITE_ARCHIVE_AI_ENABLED === 'true' && <JournalAssistant entries={entries} open={open} />}
    <YearPixels days={tracker.days} today={today} choose={choose} /></main>
}

export function Profile({ owner, allEntries, restoreAccount, tracker, save, signOut, local, clear, today, entries, open, importEntry, englishEntry }: {
  owner: string; allEntries: Entry[]; restoreAccount: (records: AccountRecord[]) => Promise<void>
  tracker: Tracker; save: (value: Tracker) => Promise<void>; signOut: () => Promise<void>; local: boolean; clear: () => Promise<void>; today: string; entries: Entry[]; open: (entry: Entry) => void; importEntry: (entry: Entry) => Promise<void>; englishEntry: string
}) {
  useEffect(() => {
    if (englishEntry) document.getElementById('english-journal')?.scrollIntoView()
  }, [englishEntry])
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
      <p>{local ? 'Ảnh đại diện và thông tin theo dõi được lưu trên thiết bị này.' : 'Các thay đổi được lưu trên thiết bị và đồng bộ theo tài khoản khi có mạng.'}</p>
      <div className="actions"><label className="quiet file-button"><ImagePlus size={17} /> Chọn ảnh đại diện<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={busy} onChange={event => { const file = event.target.files?.[0]; if (file) void perform(async () => save({ ...tracker, avatar: await readImage(file) })); event.target.value = '' }} /></label>
      {tracker.avatar && <button className="quiet" disabled={busy} onClick={() => void perform(() => save({ ...tracker, avatar: '' }))}>Gỡ ảnh</button>}</div>
      <form className="inline-form" onSubmit={event => {
        event.preventDefault()
        const fields = new FormData(event.currentTarget)
        const sleepGoal = Number(fields.get('sleepGoal')) || undefined
        const stepGoal = Number(fields.get('stepGoal')) || undefined
        void perform(() => save({ ...tracker, goal: Number(goal), sleepGoal, stepGoal }))
      }}><label>Mục tiêu nước (ly/ngày)<input value={goal} onChange={event => setGoal(event.target.value)} required type="number" min="1" max="30" /></label>
      <label>Mục tiêu ngủ (giờ)<input name="sleepGoal" type="number" min="1" max="24" step="0.5" defaultValue={tracker.sleepGoal} /></label>
      <label>Mục tiêu bước chân<input name="stepGoal" type="number" min="1" max="100000" defaultValue={tracker.stepGoal} /></label>
      <button className="primary" disabled={busy}>Lưu mục tiêu</button></form>
    </section>
    <section className="paper form"><h2>Sticker trang chủ</h2>
      <p>Chọn ảnh ở từng vị trí.</p>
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
    <Habits habits={tracker.habits} save={habits => save({ ...tracker, habits })} />
    <Memories today={today} entries={entries} records={tracker.memories ?? []} save={memories => save({ ...tracker, memories })} open={open} />
    <English initialEntry={englishEntry} entries={entries} data={tracker.english} save={english => save({ ...tracker, english })} />
    <Backup owner={owner} entries={entries} allEntries={allEntries} restore={importEntry} restoreAccount={restoreAccount} />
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
