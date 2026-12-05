import { ArrowDown, ArrowUp, Camera, CloudMoon, Droplet, Footprints, Moon, Plus, Sparkles, Sun } from 'lucide-react'
import { colors, displayDate, moods, type Entry, type Tracker, type Day, type StickerSlot } from './model'
import { DailyReflection } from './Daily'
import { defaultAvatar, resolveSticker } from './stickers'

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
  const weekday = new Date(today + 'T12:00:00').getDay()
  const habits = tracker.habits.filter(habit => !habit.weekdays || habit.weekdays.includes(weekday))
  const completed = habits.filter(habit => done.includes(habit.id)).length
  const hour = new Date().getHours()
  const first = entries.find(entry => entry.day === today)
  const stickerFor = (slot: StickerSlot) => resolveSticker(slot, tracker.stickers?.[slot])
  const greetingSticker = stickerFor('greeting')
  const rightSticker = stickerFor('journal-right')
  const water = day.water ?? 0
  return <main id="content" className="dashboard">
    <header className="welcome">
      <div><div className="eyebrow"><Sparkles size={13} /> THE ARCHIVE</div><h1>Chào buổi {hour < 12 ? 'sáng' : hour < 18 ? 'chiều' : 'tối'} {hour < 18 ? <Sun className="sun" /> : <Moon className="sun" />}</h1><p>{displayDate(today)}</p></div>
      <div className="welcome-stickers">
        {greetingSticker && <div className="greeting-sticker"><Sticker image={greetingSticker} portrait /></div>}
        <button className="avatar" aria-label="Mở cá nhân" onClick={profile}><Sticker image={tracker.avatar || defaultAvatar} /></button>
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
        <div className="habit-list">{habits.map(habit => <label key={habit.id}><input type="checkbox" checked={done.includes(habit.id)} onChange={event => update({ done: event.target.checked ? [...done, habit.id] : done.filter(id => id !== habit.id) })} />{habit.label}</label>)}</div>}
      <progress aria-label="Tiến độ thói quen" max={habits.length || 1} value={completed} />
    </section>
    <section aria-label="Theo dõi hằng ngày" className="metric-row">
      <article className="metric water"><h2>Nước <Droplet size={17} /></h2><p><strong>{water}</strong> / {tracker.goal} ly</p><div className="water-actions"><button aria-label="Bớt một ly nước" disabled={water === 0} onClick={() => update({ water: water - 1 })}><ArrowDown size={16} /></button><button aria-label="Thêm một ly nước" onClick={() => update({ water: water + 1 })}><ArrowUp size={16} /></button></div></article>
      <button className="metric sleep" onClick={metrics}><h2>Giấc ngủ <Moon size={16} /></h2><p>{day.sleep == null ? 'Chưa ghi' : day.sleep + (tracker.sleepGoal ? ' / ' + tracker.sleepGoal : '') + ' giờ'}</p><CloudMoon className="metric-art" /></button>
      <button className="metric steps" onClick={metrics}><h2>Bước chân <Footprints size={16} /></h2><p>{day.steps == null ? 'Chưa ghi' : day.steps.toLocaleString('vi-VN') + (tracker.stepGoal ? ' / ' + tracker.stepGoal.toLocaleString('vi-VN') : '') + ' bước'}</p><Footprints className="metric-art" /></button>
    </section>
    <section className="paper journal">
      <div className="card-sticker-row journal-head">
        <div className="card-sticker journal-sticker"><Sticker image={stickerFor('journal')} fallback="🦋" portrait /></div>
        <h2>Nhật ký hôm nay</h2><span className="tape" aria-hidden="true" />
      </div>
      {first ? <div className="excerpt"><strong>{first.title || 'Không có tiêu đề'}</strong><p>{first.body || 'Bài viết có ảnh đính kèm.'}</p><button className="quiet" onClick={() => edit(first)}>Mở bài <Camera size={15} aria-hidden="true" /></button></div> : <p>Hôm nay có điều gì bạn muốn nhớ?</p>}
      <div className="journal-action">{rightSticker && <div className="card-sticker journal-right-sticker"><Sticker image={rightSticker} portrait /></div>}<button className="primary" onClick={() => edit()}><Plus size={17} /> Thêm bài</button></div>
    </section>
    <DailyReflection key={today} day={day} save={saveDay} />
  </main>
}
