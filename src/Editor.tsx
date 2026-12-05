import { StickerBoard } from './StickerBoard'
import { useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import { ImagePlus, Save, Trash2, X } from 'lucide-react'
import { displayDate, type Draft, type Entry, type EntryRevision, type Tracker } from './model'
import { EntryConflict, entryHistory, imageUrl, readImage, saveDraftData } from './store'

export function ErrorNotice({ children, retry }: { children: string; retry?: () => void }) {
  return <p className="error" role="alert">{children}{retry && <button className="quiet" onClick={retry}>Thử lại</button>}</p>
}

export default function Editor({ library, owner, day, existing, initial, onSave, onTrash, onClose, onEnglish }: {
  library: Tracker['stickerLibrary']
  owner: string
  day: string
  existing?: Entry
  initial: Draft
  onSave: (draft: Draft) => Promise<void>
  onTrash: () => Promise<void>
  onClose: () => void
  onEnglish: () => void
}) {
  const [draft, setDraft] = useState(initial)
  const [showPreview, setShowPreview] = useState(false)
  const [history, setHistory] = useState<EntryRevision[]>([])
  const [viewing, setViewing] = useState<EntryRevision>()
  const originalId = existing?.id
  useEffect(() => {
    if (!originalId) return
    let active = true
    void entryHistory(owner, originalId).then(revisions => {
      if (active) setHistory(revisions ?? [])
    }).catch(() => {
      if (active) setError('Không đọc được lịch sử bài trên thiết bị này.')
    })
    return () => { active = false }
  }, [owner, originalId])
  const bodyInput = useRef<HTMLTextAreaElement>(null)
  const [dirty, setDirty] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!dirty || busy) return
    const timer = window.setTimeout(() => {
      void saveDraftData(owner, day, originalId, draft).then(() => setStatus('Đã lưu bản nháp trên thiết bị'), () => setError('Không thể lưu bản nháp trên thiết bị.'))
    }, 450)
    return () => window.clearTimeout(timer)
  }, [owner, day, originalId, draft, dirty, busy])
  useEffect(() => {
    if (!draft.image) return
    let active = true
    void imageUrl(draft.image).then(url => { if (active) setPreview(url) }, () => { if (active) setError('Không thể mở ảnh đính kèm.') })
    return () => { active = false }
  }, [draft.image])
  function update(patch: Partial<Draft>) {
    setDirty(true)
    setStatus('')
    setDraft(value => ({ ...value, ...patch }))
  }
  function format(prefix: string, suffix = '') {
    const field = bodyInput.current
    if (!field) return
    const start = field.selectionStart
    const end = field.selectionEnd
    const selection = draft.body.slice(start, end)
    const body = draft.body.slice(0, start) + prefix + selection + suffix + draft.body.slice(end)
    if (body.length > 50000) return
    update({ body })
    requestAnimationFrame(() => {
      field.focus()
      field.setSelectionRange(start + prefix.length, end + prefix.length)
    })
  }
  async function perform(action: () => Promise<void>, failure: string) {
    setBusy(true)
    setError('')
    try { await action() } catch (reason) { setError(reason instanceof EntryConflict ? reason.message : failure) } finally { setBusy(false) }
  }
  return <main id="content" className="subpage">
    <div className="page-head"><div><p>{displayDate(day)}</p><h1>{existing ? 'Sửa bài viết' : 'Viết nhật ký'}</h1></div><button className="icon-button" aria-label="Đóng trình viết" disabled={busy} onClick={() => void perform(async () => { if (dirty) await saveDraftData(owner, day, originalId, draft); onClose() }, 'Chưa thể lưu bản nháp. Hãy thử lại.') }><X /></button></div>
    <form className="paper form" onSubmit={event => { event.preventDefault(); void perform(() => onSave(draft), 'Lưu bài chưa thành công. Hãy thử lại.') }}>
      <label>Tiêu đề<input value={draft.title} maxLength={150} onChange={event => update({ title: event.target.value })} /></label>
      <div className="actions" aria-label="Định dạng bài viết">
        <button type="button" className="quiet" disabled={showPreview} onClick={() => format('**', '**')}>Đậm</button>
        <button type="button" className="quiet" disabled={showPreview} onClick={() => format('*', '*')}>Nghiêng</button>
        <button type="button" className="quiet" disabled={showPreview} onClick={() => format('\n## ')}>Tiêu đề đoạn</button>
        <button type="button" className="quiet" disabled={showPreview} onClick={() => format('\n- ')}>Danh sách</button>
        <button type="button" className="quiet" aria-pressed={showPreview} onClick={() => setShowPreview(value => !value)}>{showPreview ? 'Sửa nội dung' : 'Xem trước'}</button>
      </div>
      {showPreview ? <div className="journal-preview"><Markdown skipHtml disallowedElements={['a', 'img']} unwrapDisallowed>{draft.body}</Markdown></div> :
      <label>Nội dung<textarea ref={bodyInput} value={draft.body} rows={10} maxLength={50000} onChange={event => update({ body: event.target.value })} placeholder="Viết vài dòng cho chính mình…" /></label>}
      <small>Dùng #the để nhóm các bài viết theo chủ đề.</small>
      {draft.image && preview && <img className="entry-image" src={preview} alt="Ảnh đính kèm bài viết" />}
      <div className="actions"><label className="quiet file-button"><ImagePlus size={18} /> Chọn ảnh<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={busy} onChange={event => { const file = event.target.files?.[0]; if (file) void readImage(file).then(image => { setError(''); update({ image }) }, reason => setError(reason.message)); event.target.value = '' }} /></label>{draft.image && <button type="button" className="quiet" onClick={() => { setPreview(''); update({ image: null }) }}>Gỡ ảnh</button>}</div>
      {(Object.values(library ?? {}).some(item => item !== null) || !!draft.sticker_placements?.length) && <StickerBoard library={library} placements={draft.sticker_placements ?? []} change={sticker_placements => update({ sticker_placements })} />}
      {error && <ErrorNotice>{error}</ErrorNotice>}
      <p className="status" role="status">{status}</p>
      <div className="actions">
        {existing && <button type="button" className="quiet" disabled={busy} onClick={() => void perform(async () => {
          if (dirty) await saveDraftData(owner, day, originalId, draft)
          onEnglish()
        }, 'Chưa thể lưu bản nháp. Hãy thử lại.')}>Bản tiếng Anh của bài đã lưu</button>}
        <button className="primary" disabled={busy || !draft.title.trim() && !draft.body.trim() && !draft.image && !draft.sticker_placements?.length}><Save size={17} /> Lưu bài</button>
        {existing && <button type="button" className="quiet" disabled={busy} onClick={() => { if (window.confirm('Chuyển bài vào thùng rác? Bạn có thể khôi phục trong 30 ngày.')) void perform(onTrash, 'Chưa thể chuyển bài vào thùng rác.') }}><Trash2 size={17} /> Chuyển vào thùng rác</button>}
      </div>
    </form>
    {history.length > 0 && <section className="paper form">
      <h2>Lịch sử chỉnh sửa</h2>
      <p>Phiên bản chữ được lưu trên thiết bị này.</p>
      <ul className="record-list">{history.map(revision => <li key={revision.updated_at}>
        <div><strong>{revision.title || 'Không có tiêu đề'}</strong><br />
          <small>{new Date(revision.updated_at).toLocaleString('vi-VN')}</small></div>
        <button type="button" className="quiet" onClick={() => setViewing(revision)}>Xem phiên bản</button>
      </li>)}</ul>
      {viewing && <div className="form">
        <strong>{viewing.title || 'Không có tiêu đề'}</strong>
        <p className="preserve-lines">{viewing.body}</p>
        <div className="actions">
          <button type="button" className="quiet" disabled={busy} onClick={() => {
            if (dirty && !confirm('Thay phần chữ đang sửa bằng nội dung phiên bản này?')) return
            update({ title: viewing.title, body: viewing.body })
            setShowPreview(false)
            setViewing(undefined)
            bodyInput.current?.scrollIntoView({ block: 'center' })
          }}>Đưa vào bản nháp</button>
          <button type="button" className="quiet" onClick={() => setViewing(undefined)}>Đóng phiên bản</button>
        </div>
      </div>}
    </section>}
  </main>
}
