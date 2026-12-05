import { Camera, CloudMoon, Dumbbell, Wallet, Moon, Plus, Sparkles, Sun } from 'lucide-react'
import { colors, displayDate, moods, type Entry, type Tracker, type Day, type StickerSlot } from './model'
import { DailyReflection } from './Daily'
import { resolveSticker } from './stickers'
import { pushups, scheduled, spending, vnd } from './tracking'

export function Sticker({ image, fallback = '🌷', portrait = false }: { image?: string; fallback?: string; portrait?: boolean }) {
  return <span className={portrait && image ? 'sticker sticker-cutout' : 'sticker'} aria-hidden="true">{image ? <img src={image} alt="" /> : <span>{fallback}</span>}</span>
}
export function MoodFace({ index }: { index: number }) {
  const mouth = ['M13 24h16c-1 10-15 10-16 0Z', 'M14 24q7 9 14 0', 'M15 26h12', 'M16 27h10', 'M14 30q7-9 14 0'][index]
  return <svg viewBox="0 0 42 42" aria-hidden="true">
    {index === 0 || index > 2 ? <path d={index === 0 ? 'M11 19q3-6 7 0m6 0q3-6 7 0' : 'M11 17q3 6 7 0m6 0q3 6 7 0'} /> : <><circle cx="14" cy="18" r="1.5" /><circle cx="28" cy="18" r="1.5" /></>}
    <path d={mouth} />
  </svg>
}
type Props = {
  saving: boolean
  today: string
  tracker: Tracker
  saveDay: (patch: Partial<Day>) => Promise<void>
  update: (patch: Partial<Day>) => void
  entries: Entry[]
  edit: (entry?: Entry) => void
  profile: () => void
  metrics: () => void
}
export default function Home({ saving, today, tracker, saveDay, update, entries, edit, profile, metrics }: Props) {
  const day = tracker.days[today] ?? {}
  const done = day.done ?? []
  const habits = tracker.habits.filter(habit => scheduled(habit, today))
  const completed = habits.filter(habit => done.includes(habit.id)).length
  const hour = new Date().getHours()
  const todaysEntries = entries.filter(entry => entry.day === today)
  const stickerFor = (slot: StickerSlot) => tracker.stickerLibrary?.[tracker.stickers?.[slot] ?? '']?.image ?? resolveSticker(tracker.stickers?.[slot])
  const greetingSticker = stickerFor('greeting')
  const rightSticker = stickerFor('journal-right')
  return <main id="content" className="dashboard">
    <header className="welcome">
      <div><div className="eyebrow"><Sparkles size={13} /> THE ARCHIVE</div><h1>Chào buổi {hour < 12 ? 'sáng' : hour < 18 ? 'chiều' : 'tối'} {hour < 18 ? <Sun className="sun" /> : <Moon className="sun" />}</h1><p>{displayDate(today)}</p></div>
      <div className="welcome-stickers">
        {greetingSticker && <div className="greeting-sticker"><Sticker image={greetingSticker} portrait /></div>}
        <button className="avatar" aria-label="Mở cá nhân" onClick={profile}><Sticker image={tracker.avatar || undefined} /></button>
      </div>
    </header>
    <section className="mood-section" aria-labelledby="mood-title">
      <h2 id="mood-title">Hôm nay bạn thấy thế nào?</h2>
      <div className="mood-row">{moods.map((mood, i) => <button key={mood} aria-pressed={day.mood === i} onClick={() => update({ mood: i })}><span className="face" style={{ background: colors[i] }}><MoodFace index={i} /></span><span>{mood}</span></button>)}</div>
    </section>
    <section className="paper habits" aria-label="Thói quen hôm nay" aria-busy={saving}>
      <div className="card-sticker-row">
        <div className="section-head"><h2>Thói quen hôm nay</h2><span className="count">{completed}/{habits.length} hoàn thành</span></div>
        <div className="card-sticker habit-sticker"><Sticker image={stickerFor('habits')} fallback="🌼" portrait /></div>
      </div>
      {habits.length === 0 ? <div className="empty-habits"><p>Bắt đầu bằng một thói quen nhỏ mà bạn muốn duy trì.</p><button className="quiet" onClick={profile}><Plus size={16} /> Thêm thói quen</button></div> :
        <div className="habit-list">{habits.map(habit => <label key={habit.id}><input type="checkbox" checked={done.includes(habit.id)} onChange={event => update({ done: event.target.checked ? [...done, habit.id] : done.filter(id => id !== habit.id) })} />{habit.icon} {habit.label}</label>)}</div>}
      <progress aria-label="Tiến độ thói quen" max={habits.length || 1} value={completed} />
      <button className="quiet" onClick={metrics}>Lịch sử thói quen</button>
    </section>
    <section aria-label="Theo dõi hằng ngày" className="metric-row">
      <article className="metric pushups"><h2>Chống đẩy <Dumbbell size={17} /></h2><p>{pushups(day)} cái{tracker.pushupGoal ? ' / ' + tracker.pushupGoal : ''}</p><div className="metric-actions">{[5, 10].map(count => <button key={count} disabled={saving || (day.pushupSets?.length ?? 0) >= 1000} onClick={() => update({ pushupSets: [...day.pushupSets ?? [], count] })}>+{count}</button>)}</div><button className="quiet" onClick={metrics}>Chi tiết</button></article>
      <button className="metric sleep" onClick={metrics}><h2>Giấc ngủ <Moon size={16} /></h2><p>{day.sleep == null ? 'Chưa ghi' : day.sleep + ' giờ'}</p><CloudMoon className="metric-art" /></button>
      <button className="metric expenses" onClick={metrics}><h2>Số tiền đã chi hôm nay <Wallet size={16} /></h2><p>{vnd(spending(day))}</p></button>
    </section>
    <section className="paper journal today-journal">
      <div className="card-sticker-row journal-head">
        <div className="card-sticker journal-sticker"><Sticker image={stickerFor('journal')} fallback="🦋" portrait /></div>
        <h2>Nhật ký hôm nay</h2><span className="tape" aria-hidden="true" />
      </div>
      {todaysEntries.length > 0 ? todaysEntries.map(entry => <div key={entry.id} className="excerpt"><strong>{entry.title || 'Không có tiêu đề'}</strong><p>{entry.body || 'Bài viết có ảnh đính kèm.'}</p><button className="quiet" onClick={() => edit(entry)}>Mở bài <Camera size={15} aria-hidden="true" /></button></div>) : <p>Hôm nay có điều gì bạn muốn nhớ?</p>}
      <div className="journal-action">{rightSticker && <div className="card-sticker journal-right-sticker"><Sticker image={rightSticker} portrait /></div>}<button className="primary write-today" onClick={() => edit()}><Plus size={17} /> Thêm bài</button></div>
    </section>
    <DailyReflection key={today} day={day} save={saveDay} />
  </main>
}
