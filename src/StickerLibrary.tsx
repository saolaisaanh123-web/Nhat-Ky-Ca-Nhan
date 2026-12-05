import { useState } from 'react'
import { stickerSlots, type Tracker } from './model'
import { prepareSticker, resolveSticker, stickerPack } from './stickers'

export function StickerLibrary({ tracker, save }: { tracker: Tracker; save: (value: Tracker) => Promise<void> }) {
  const [image, setImage] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [samples, setSamples] = useState(false)
  const library = tracker.stickerLibrary ?? {}
  const stickers = Object.values(library).filter(item => item !== null)
  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try { await action() } catch (reason) { setError(reason instanceof Error ? reason.message : 'Chưa lưu được sticker.') }
    finally { setBusy(false) }
  }
  return <section className="paper form">
    <h2>Thư viện sticker</h2>
    {error && <p className="error" role="alert">{error}</p>}
    <form className="form" onSubmit={event => {
      event.preventDefault()
      if (!image) return
      const id = crypto.randomUUID()
      void run(async () => {
        await save({ ...tracker, stickerLibrary: { ...library, [id]: { id, image, name: name.trim() || 'Sticker' } } })
        setImage('')
        setName('')
      })
    }}>
      <label className="quiet file-button">Chọn ảnh sticker<input type="file" disabled={busy} accept="image/png,image/jpeg,image/webp,image/gif,image/heic,image/heif,.heic,.heif" onChange={event => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (file) void run(async () => { setImage(''); setImage(await prepareSticker(file)) })
      }} /></label>
      {image && <img className="sticker-preview" src={image} alt="Xem trước sticker" />}
      <label>Tên sticker (tùy chọn)<input value={name} onChange={event => setName(event.target.value)} maxLength={60} /></label>
      <button className="primary" disabled={busy || !image}>Lưu sticker</button>
    </form>
    <ul className="record-list">{stickers.map(sticker => <li key={sticker.id}>
      <img className="sticker-preview" src={sticker.image} alt="" />
      <form className="inline-form" onSubmit={event => {
        event.preventDefault()
        const name = String(new FormData(event.currentTarget).get('name')).trim()
        if (name) void run(() => save({ ...tracker, stickerLibrary: { ...library, [sticker.id]: { ...sticker, name } } }))
      }}><label>Tên của {sticker.name}<input key={sticker.name} name="name" defaultValue={sticker.name} maxLength={60} required /></label>
        <button className="quiet" disabled={busy}>Đổi tên</button></form>
      <button className="quiet" disabled={busy} onClick={() => {
        if (!confirm('Xóa khỏi thư viện? Sticker đã dán trong bài vẫn hiển thị.')) return
        void run(() => save({ ...tracker, stickerLibrary: { ...library, [sticker.id]: null },
          stickers: Object.fromEntries(Object.entries(tracker.stickers ?? {}).map(([slot, choice]) => [slot, choice === sticker.id ? '' : choice])) }))
      }}>Xóa sticker</button>
    </li>)}</ul>
    <h3>Sticker trang chủ</h3>
    <label><input type="checkbox" checked={samples} onChange={event => setSamples(event.target.checked)} /> Hiện gợi ý từ bộ ảnh cũ</label>
    {stickerSlots.map(({ id, label }) => {
      const choice = tracker.stickers?.[id] ?? ''
      const preview = library[choice]?.image ?? resolveSticker(choice)
      const options = [...stickers.map(item => ({ id: item.id, label: item.name })),
        ...stickerPack.filter(item => samples || item.id === choice)]
      return <div className="actions" key={id}>
        {preview && <img className="sticker-preview" src={preview} alt="" />}
        <label>{label}<select value={choice} disabled={busy} onChange={event => {
          const selected = event.target.value
          void run(() => save({ ...tracker, stickers: { ...tracker.stickers, [id]: selected } }))
        }}><option value="">Ẩn ảnh</option>
          {choice.startsWith('data:') && <option value={choice}>Ảnh đã tải trước đây</option>}
          {options.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select></label>
      </div>
    })}
  </section>
}
