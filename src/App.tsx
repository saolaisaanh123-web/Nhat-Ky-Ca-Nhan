import { useTheme } from './theme'
import { PrivacyLock, type PrivacyControls } from './PrivacyLock'
import { useInstallApp } from './InstallApp'
import { TrackingPage } from './TrackingPage'
import { useEffect, useRef, useState } from 'react'
import { CalendarDays, ChartNoAxesColumn, House, Plus, UserRound } from 'lucide-react'
import Home from './Home'
import { QuickCapture } from './QuickCapture'
import Editor, { ErrorNotice } from './Editor'
import { Archive, Insights, Profile } from './Pages'
import { dateKey, emptyDraft, emptyTracker, visibleEntries, type Day, type Draft, type Entry, type Tracker } from './model'
import { clearOwner, entriesFor, hasPendingEntries, importAccountBackup, loadDraft, loadTracker, localOwner, saveEntry, supabase, supabaseConfigError, syncAccount, syncEntries, pendingAccountData, purgeEntry, saveDraftData, saveTrackerData } from './store'

const nav = [
  { id: 'home', label: 'Trang chủ', icon: House },
  { id: 'calendar', label: 'Lịch', icon: CalendarDays },
  { id: 'insights', label: 'Phân tích', icon: ChartNoAxesColumn },
  { id: 'profile', label: 'Cá nhân', icon: UserRound },
] as const
type Tab = typeof nav[number]['id']
type Editing = { day: string; entry?: Entry; initial: Draft; id: string }

function SignIn({ enter }: { enter: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return <main id="content" className="subpage sign-in">
    <div className="eyebrow">THE ARCHIVE</div><h1>Nhật ký của riêng tôi</h1>
    {supabaseConfigError && <ErrorNotice>{supabaseConfigError}</ErrorNotice>}
    {supabase ? <form className="paper form" onSubmit={async event => {
      event.preventDefault()
      const form = new FormData(event.currentTarget)
      setError('')
      setBusy(true)
      try {
        const result = await supabase!.auth.signInWithPassword({ email: String(form.get('email')), password: String(form.get('password')) })
        if (result.error) setError('Không đăng nhập được. Kiểm tra email, mật khẩu hoặc kết nối rồi thử lại.')
      } catch { setError('Không thể kết nối. Hãy thử lại.') } finally { setBusy(false) }
    }}>
      <label>Email<input name="email" type="email" autoComplete="email" required /></label>
      <label>Mật khẩu<input name="password" type="password" autoComplete="current-password" required /></label>
      {error && <ErrorNotice>{error}</ErrorNotice>}
      <button className="primary" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
    </form> : <section className="paper form"><p>Bạn có thể dùng nhật ký trên thiết bị này. Dữ liệu chỉ được lưu trong trình duyệt hiện tại.</p><button className="primary" onClick={enter}>Dùng trên thiết bị</button></section>}
  </main>
}

function Workspace({ owner, exit, privacy, theme }: { owner: string; exit: () => void; privacy: PrivacyControls; theme: React.ReactNode }) {
  const install = useInstallApp()
  const [tab, setTab] = useState<Tab>('home')
  const [entries, setEntries] = useState<Entry[]>([])
  const [tracker, setTracker] = useState<Tracker>(emptyTracker)
  const [pendingTrackerWrites, setPendingTrackerWrites] = useState(0)
  const trackerRef = useRef(emptyTracker)
  const [editing, setEditing] = useState<Editing>()
  const [opening, setOpening] = useState(false)
  const [metric, setMetric] = useState(false)
  const [loading, setLoading] = useState(true)
  const [reload, setReload] = useState(0)
  const [error, setError] = useState('')
  const [offline, setOffline] = useState(!navigator.onLine)
  const [today, setToday] = useState(dateKey)
  const [accountNotice, setAccountNotice] = useState('')
  const [logoutPrompt, setLogoutPrompt] = useState(false)
  const [syncConflict, setSyncConflict] = useState(false)
  const [calendarDate, setCalendarDate] = useState('')
  const [englishEntry, setEnglishEntry] = useState('')
  const [quick, setQuick] = useState(false)
  useEffect(() => {
    const update = () => { setOffline(!navigator.onLine); setToday(dateKey()) }
    const timer = window.setInterval(update, 30000)
    window.addEventListener('online', update); window.addEventListener('offline', update)
    return () => { window.clearInterval(timer); window.removeEventListener('online', update); window.removeEventListener('offline', update) }
  }, [])
  useEffect(() => {
    let active = true
    void Promise.all([syncEntries(owner).then(count => { if (active && count) setSyncConflict(true) }).catch(() => { if (active) setError('Chưa đồng bộ được bài ngoại tuyến. Bản lưu vẫn còn trên thiết bị.') }).then(() => entriesFor(owner)), syncAccount(owner).then(count => {
      if (active && count) setAccountNotice('Có dữ liệu mới hơn từ thiết bị khác. Bản cũ được giữ trong bản sao lưu.')
    }).catch(() => {
      if (active) setAccountNotice('Dữ liệu cá nhân đang giữ trên máy. Chưa kết nối được dịch vụ đồng bộ.')
    }).then(() => loadTracker(owner))]).then(([storedEntries, storedTracker]) => {
      if (!active) return
      setEntries(storedEntries)
      trackerRef.current = storedTracker ?? emptyTracker
      setTracker(trackerRef.current)
    }, () => { if (active) setError('Chưa thể tải nhật ký.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [owner, reload])

  useEffect(() => {
    if (!supabase || owner === localOwner) return
    let active = true
    const sync = () => {
      void syncEntries(owner).then(count => {
        if (active && count) setSyncConflict(true)
        return entriesFor(owner)
      }).then(value => {
        if (active) setEntries(value)
      }).catch(() => {
        if (active) setError('Chưa đồng bộ được bài ngoại tuyến. Hãy thử lại.')
      })
    }
    const syncSettings = () => {
      void syncAccount(owner).then(async count => {
        if (!active) return
        const latest = await loadTracker(owner)
        if (!active) return
        if (latest) {
          trackerRef.current = latest
          setTracker(latest)
        }
        setAccountNotice(count ? 'Có dữ liệu mới hơn từ thiết bị khác. Bản cũ được giữ trong bản sao lưu.' : '')
      }).catch(() => {
        if (active) setAccountNotice('Dữ liệu cá nhân đang giữ trên máy. Chưa kết nối được dịch vụ đồng bộ.')
      })
    }
    const reconnect = () => { sync(); syncSettings() }
    const timer = window.setInterval(() => {
      if (navigator.onLine && document.visibilityState === 'visible') reconnect()
    }, 20000)
    const resume = () => { if (navigator.onLine && document.visibilityState === 'visible') reconnect() }
    window.addEventListener('online', reconnect)
    document.addEventListener('visibilitychange', resume)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('online', reconnect)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [owner])

  async function open(entry?: Entry, day = today, append?: string) {
    setOpening(true)
    setError('')
    try {
      const initial = await loadDraft(owner, day, entry?.id) ?? entry ?? emptyDraft
      const prepared = append ? { ...initial, body: [initial.body, append].filter(Boolean).join('\n\n') } : initial
      if (prepared.body.length > 50000) { setError('Bản nháp quá dài để thêm ghi nhanh.'); return }
      if (append) await saveDraftData(owner, day, entry?.id, prepared)
      setQuick(false)
      setEditing({ day: entry?.day ?? day, entry, initial: prepared, id: entry?.id ?? crypto.randomUUID() })
      window.scrollTo(0, 0)
    } catch { setError('Chưa thể mở trình viết.') } finally { setOpening(false) }
  }
  async function persist(entry: Entry, previous?: Entry) {
    const saved = await saveEntry(owner, entry, previous)
    setEntries(current => [saved, ...current.filter(value => value.id !== saved.id)])
  }
  async function finishEditor(draft?: Draft) {
    if (!editing) return
    if (draft) {
      await persist({ title: draft.title, body: draft.body, image: draft.image, extra_images: draft.extra_images, sticker_placements: draft.sticker_placements, id: editing.id, day: editing.day, deleted_at: null, updated_at: new Date().toISOString() }, editing.entry)
    } else if (editing.entry) {
      await persist({ ...editing.entry, deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() }, editing.entry)
    }
    await saveDraftData(owner, editing.day, editing.entry?.id, null)
    setEditing(undefined)
  }
  async function saveTracker(value: Tracker) {
    const previous = trackerRef.current
    trackerRef.current = value
    setTracker(value)
    setPendingTrackerWrites(count => count + 1)
    try {
      await saveTrackerData(owner, previous, value)
    } catch (reason) {
      if (trackerRef.current === value) {
        trackerRef.current = previous
        setTracker(previous)
      }
      throw reason
    } finally {
      setPendingTrackerWrites(count => count - 1)
    }
  }
  function updateDay(patch: Partial<Day>, date = today) {
    const current = trackerRef.current
    return saveTracker({ ...current, days: { ...current.days, [date]: { ...current.days[date], ...patch } } })
  }
  function navigate(next: Tab) { setEnglishEntry(''); setTab(next); setMetric(false); setQuick(false); window.scrollTo(0, 0) }
  async function signOut(choice?: 'sync' | 'keep') {
    if (supabase && owner !== localOwner) {
      const pending = await hasPendingEntries(owner) || await pendingAccountData(owner)
      if (pending && !choice) { setLogoutPrompt(true); return }
      if (pending && choice === 'sync') {
        await syncEntries(owner)
        await syncAccount(owner)
        if (await hasPendingEntries(owner) || await pendingAccountData(owner))
          throw new Error('Vẫn còn dữ liệu chờ. Kết nối mạng hoặc chọn giữ lại trên thiết bị.')
      }
      const { error } = await supabase.auth.signOut({ scope: 'local' })
      if (error) throw error
    }
    exit()
  }
  const active = visibleEntries(entries, false)
  return <div className="shell">
    <a href="#content" className="skip">Tới nội dung</a>
    {privacy.enabled && <button className="quiet lock-now" onClick={privacy.lock}>Khóa ngay</button>}
    {logoutPrompt && <section className="paper form" aria-label="Dữ liệu chờ đồng bộ">
      <h2>Còn dữ liệu chờ đồng bộ</h2>
      <p>Bạn có thể đồng bộ trước hoặc đăng xuất và giữ phần đang chờ trong trình duyệt này.</p>
      <div className="actions">
        <button className="primary" onClick={() => void signOut('sync').catch(() => setError('Chưa đồng bộ xong. Hãy thử lại hoặc chọn giữ dữ liệu.'))}>Đồng bộ rồi đăng xuất</button>
        <button className="quiet" onClick={() => void signOut('keep').catch(() => setError('Chưa đăng xuất được.'))}>Đăng xuất và giữ lại</button>
        <button className="quiet" onClick={() => setLogoutPrompt(false)}>Quay lại</button>
      </div>
    </section>}
    {accountNotice && <p className="offline" role="status">{accountNotice}</p>}
    {offline && <p className="offline" role="status">Đang ngoại tuyến. Bài mới sẽ lưu trên thiết bị và đồng bộ khi có mạng.</p>}
    {syncConflict && <p className="offline" role="status">Có bài thay đổi trên thiết bị khác. Bản trên máy chủ được giữ lại. Bài sửa ngoại tuyến được lưu riêng để bạn đối chiếu.</p>}
    {error && <ErrorNotice retry={() => { setError(''); setLoading(true); setReload(count => count + 1) }}>{error}</ErrorNotice>}
    {loading || opening ? <main id="content" className="subpage" aria-busy="true"><p role="status">Đang tải…</p><div className="skeleton" /><div className="skeleton" /></main> : editing ?
      <Editor library={tracker.stickerLibrary} owner={owner} day={editing.day} existing={editing.entry} initial={editing.initial} onSave={finishEditor} onTrash={() => finishEditor()} onClose={() => setEditing(undefined)} onEnglish={() => {
        navigate('profile')
        setEnglishEntry(editing.id)
        setEditing(undefined)
      }} /> :
      <>
        {quick ? <main id="content" className="subpage">
          <div className="actions"><button className="primary" onClick={() => void open()}>Viết nhật ký</button><button className="quiet" onClick={() => setQuick(false)}>Đóng</button></div>
          <QuickCapture day={today} notes={tracker.notes ?? []} save={notes => saveTracker({ ...trackerRef.current, notes })} openEntry={body => { void open(undefined, today, body) }} />
        </main> : metric ? <TrackingPage tracker={tracker} today={today} save={(date, patch) => updateDay(patch, date)} close={() => setMetric(false)} /> :
          tab === 'home' ? <Home saving={pendingTrackerWrites > 0} today={today} tracker={tracker} saveDay={updateDay} update={patch => { void updateDay(patch).catch(() => setError('Chưa thể lưu thông tin theo dõi.')) }} entries={active} edit={entry => { void open(entry) }} profile={() => navigate('profile')} metrics={() => setMetric(true)} /> :
          tab === 'calendar' ? <Archive erase={async entry => { await purgeEntry(owner, entry); setEntries(current => current.filter(item => item.id !== entry.id)) }} entries={entries} today={today} tracker={tracker} initialDate={calendarDate} edit={(entry, day) => { void open(entry, day) }} restore={entry => persist({ ...entry, deleted_at: null, updated_at: new Date().toISOString() }, entry)} /> :
          tab === 'insights' ? <Insights entries={active} tracker={tracker} today={today} open={entry => { void open(entry) }} choose={day => { setCalendarDate(day); navigate('calendar') }} /> :
          <Profile extras={<><section className="paper form"><h2>Hiển thị</h2>{theme}</section>{privacy.settings}{install}</>} owner={owner} allEntries={entries} restoreAccount={async records => {
            const restored = await importAccountBackup(owner, records)
            trackerRef.current = restored
            setTracker(restored)
          }} englishEntry={englishEntry} importEntry={persist} today={today} entries={active} open={entry => { void open(entry) }} tracker={tracker} save={saveTracker} signOut={signOut} local={owner === localOwner} clear={async () => { await clearOwner(owner); trackerRef.current = emptyTracker; setTracker(emptyTracker); if (owner === localOwner) setEntries([]) }} />}
        <nav className="bottom-nav" aria-label="Điều hướng chính">
          {nav.map(({ id, label, icon: Icon }, index) => <div className="nav-item" key={id}>
            {index === 2 && <button className="nav-add" aria-label="Thêm ghi chép" onClick={() => setQuick(value => !value)}><Plus size={30} /></button>}
            <button aria-current={tab === id ? 'page' : undefined} onClick={() => navigate(id)}><Icon size={22} /><span>{label}</span></button>
          </div>)}
        </nav>
      </>}
  </div>
}

export default function App() {
  const theme = useTheme()
  const [owner, setOwner] = useState<string | null | undefined>(() => supabase ? undefined : localStorage.getItem('archive-device') ? localOwner : null)
  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setOwner(session?.user.id ?? null))
    return () => data.subscription.unsubscribe()
  }, [])
  if (owner === undefined) return <main className="subpage" aria-busy="true"><p role="status">Đang kiểm tra đăng nhập…</p><div className="skeleton" /></main>
  if (owner === null) return <SignIn enter={() => { localStorage.setItem('archive-device', '1'); setOwner(localOwner) }} />
  return <PrivacyLock key={owner} owner={owner}>{privacy =>
    <Workspace theme={theme} privacy={privacy} owner={owner} exit={() => { localStorage.removeItem('archive-device'); setOwner(null) }} />
  }</PrivacyLock>
}
