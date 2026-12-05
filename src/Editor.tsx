import { useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import { ImagePlus, Save, Trash2, X } from 'lucide-react'
import { displayDate, type Draft, type Entry } from './model'
import { EntryConflict, draftKey, imageUrl, readImage, write } from './store'

export function ErrorNotice({ children, retry }: { children: string; retry?: () => void }) {
  return <p className="error" role="alert">{children}{retry && <button className="quiet" onClick={retry}>Thử lại</button>}</p>
}

export default function Editor({ owner, day, existing, initial, onSave, onTrash, onClose, onEnglish }: {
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
  const bodyInput = useRef<HTMLTextAreaElement>(null)
  const [dirty, setDirty] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState('')
  const [busy, setBusy] = useState(false)
  const key = draftKey(owner, day, existing?.id)
  useEffect(() => {
    if (!dirty || busy) return
    const timer = window.setTimeout(() => {
      void write(key, draft).then(() => setStatus('Đã lưu bản nháp trên thiết bị'), () => setError('Không thể lưu bản nháp trên thiết bị.'))
    }, 450)
    return () => window.clearTimeout(timer)
  }, [key, draft, dirty, busy])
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
    <div className="page-head"><div><p>{displayDate(day)}</p><h1>{existing ? 'Sửa bài viết' : 'Viết nhật ký'}</h1></div><button className="icon-button" aria-label="Đóng trình viết" disabled={busy} onClick={() => void perform(async () => { if (dirty) await write(key, draft); onClose() }, 'Chưa thể lưu bản nháp. Hãy thử lại.') }><X /></button></div>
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
      {error && <ErrorNotice>{error}</ErrorNotice>}
      <p className="status" role="status">{status}</p>
      <div className="actions">
        {existing && <button type="button" className="quiet" disabled={busy} onClick={() => void perform(async () => {
          if (dirty) await write(key, draft)
          onEnglish()
        }, 'Chưa thể lưu bản nháp. Hãy thử lại.')}>Bản tiếng Anh của bài đã lưu</button>}
        <button className="primary" disabled={busy || !draft.title.trim() && !draft.body.trim() && !draft.image}><Save size={17} /> Lưu bài</button>
        {existing && <button type="button" className="quiet" disabled={busy} onClick={() => { if (window.confirm('Chuyển bài vào thùng rác? Bạn có thể khôi phục trong 30 ngày.')) void perform(onTrash, 'Chưa thể chuyển bài vào thùng rác.') }}><Trash2 size={17} /> Chuyển vào thùng rác</button>}
      </div>
    </form>
  </main>
}
