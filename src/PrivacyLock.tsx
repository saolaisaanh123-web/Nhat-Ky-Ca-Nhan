import { useEffect, useRef, useState, type ReactNode } from 'react'
import { loadPin, lockMinutes, pinDigest, pinKey, type PinConfig } from './pin'

export type PrivacyControls = { enabled: boolean; lock: () => void; settings: ReactNode }

export function PrivacyLock({ owner, children }: { owner: string; children: (controls: PrivacyControls) => ReactNode }) {
  const [config, setConfig] = useState(() => loadPin(owner))
  const [locked, setLocked] = useState(() => !!config)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const lastActivity = useRef(Date.now())
  const blocked = useRef(0)
  const attempts = useRef(0)
  useEffect(() => {
    if (locked || !config) return
    const check = () => {
      if (Date.now() - lastActivity.current >= config.minutes * 60000) {
        setLocked(true)
        return true
      }
      return false
    }
    const activity = () => { if (!check() && document.visibilityState === 'visible') lastActivity.current = Date.now() }
    const interval = window.setInterval(check, 1000)
    document.addEventListener('pointerdown', activity, true)
    document.addEventListener('keydown', activity, true)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('pointerdown', activity, true)
      document.removeEventListener('keydown', activity, true)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('focus', check)
    }
  }, [config, locked])
  useEffect(() => {
    const update = (event: StorageEvent) => {
      if (event.key !== pinKey(owner) && event.key !== null) return
      const next = loadPin(owner)
      setConfig(next)
      setLocked(!!next)
      setError('')
    }
    window.addEventListener('storage', update)
    return () => window.removeEventListener('storage', update)
  }, [owner])

  async function perform(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try { await action() }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Thao tác chưa hoàn tất.') }
    finally { setBusy(false) }
  }
  function storeConfig(value: PinConfig | null) {
    if (value) localStorage.setItem(pinKey(owner), JSON.stringify(value))
    else localStorage.removeItem(pinKey(owner))
    lastActivity.current = Date.now()
    setConfig(value)
  }
  async function verify(value: string) {
    if (!config) return
    if (Date.now() < blocked.current) throw new Error('Thử lại sau 30 giây.')
    if (await pinDigest(value, config.salt) !== config.digest) {
      attempts.current++
      if (attempts.current >= 5) {
        attempts.current = 0
        blocked.current = Date.now() + 30000
        throw new Error('Sai mã nhiều lần. Thử lại sau 30 giây.')
      }
      throw new Error('Mã PIN chưa đúng.')
    }
    attempts.current = 0
  }
  const lock = () => { setError(''); if (config) setLocked(true) }
  const settings = <section className="paper form">
    <h2>Khóa nhật ký trên thiết bị</h2>
    <p>PIN khóa giao diện. Dữ liệu nhật ký vẫn lưu dưới dạng đọc được trên thiết bị.</p>
    <form key={config?.digest ?? 'setup'} className="form" onSubmit={event => {
      event.preventDefault()
      const form = event.currentTarget
      const values = new FormData(form)
      const remove = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'remove'
      void perform(async () => {
        await verify(String(values.get('current') ?? ''))
        if (remove) { storeConfig(null); return }
        const pin = String(values.get('new') ?? '')
        if (!config || pin) {
          if (pin !== values.get('repeat')) throw new Error('Hai mã PIN mới chưa khớp.')
          const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)))
          storeConfig({ salt, digest: await pinDigest(pin, salt), minutes: Number(values.get('minutes')) })
        } else storeConfig({ ...config, minutes: Number(values.get('minutes')) })
        form.reset()
      })
    }}>
      {config && <label>PIN hiện tại<input type="password" name="current" inputMode="numeric" pattern="[0-9]{6,12}" maxLength={12} autoComplete="off" required /></label>}
      <label>PIN mới<input type="password" name="new" inputMode="numeric" pattern="[0-9]{6,12}" maxLength={12} autoComplete="off" required={!config} /></label>
      <label>Nhập lại PIN mới<input type="password" name="repeat" inputMode="numeric" pattern="[0-9]{6,12}" maxLength={12} autoComplete="off" required={!config} /></label>
      <label>Khóa sau khi không hoạt động<select name="minutes" defaultValue={config?.minutes ?? 5}>{lockMinutes.map(value => <option key={value} value={value}>{value} phút</option>)}</select></label>
      <div className="actions"><button className="primary" disabled={busy}>{config ? 'Lưu cài đặt PIN' : 'Bật khóa PIN'}</button>
        {config && <button className="quiet" value="remove" disabled={busy}>Tắt khóa PIN</button>}</div>
    </form>
    {error && !locked && <p role="alert" className="error">{error}</p>}
  </section>
  return <>
    <div hidden={locked} inert={locked}>{children({ enabled: !!config, lock, settings })}</div>
    {locked && <main className="subpage sign-in privacy-screen">
      <h1>Nhật ký đã khóa</h1>
      <form className="paper form" onSubmit={event => {
        event.preventDefault()
        const form = event.currentTarget
        const value = String(new FormData(form).get('pin') ?? '')
        form.reset()
        void perform(async () => { await verify(value); lastActivity.current = Date.now(); setLocked(false) })
      }}>
        <label>Mã PIN<input name="pin" type="password" inputMode="numeric" pattern="[0-9]{6,12}" maxLength={12} autoComplete="off" required /></label>
        <button className="primary" disabled={busy}>Mở khóa</button>
        {error && <p role="alert" className="error">{error}</p>}
      </form>
    </main>}
  </>
}
