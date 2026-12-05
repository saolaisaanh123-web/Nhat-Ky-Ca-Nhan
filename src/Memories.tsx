import { useState } from 'react'
import { displayDate, type Entry, type Memory } from './model'
import { ErrorNotice } from './Editor'

const categories = {
  milestone: 'Cột mốc',
  letter: 'Thư cho tương lai',
  decision: 'Quyết định',
  lesson: 'Bài học',
  experiment: 'Thử nghiệm',
  reflection: 'Suy nghĩ về bài cũ',
}
const prompts = {
  milestone: 'Điều gì đã xảy ra và vì sao đáng nhớ?',
  letter: 'Bạn muốn nhắn gì tới mình trong tương lai?',
  decision: 'Lựa chọn, lý do và kết quả bạn kỳ vọng',
  lesson: 'Điều gì bạn muốn ghi nhớ từ trải nghiệm này?',
  experiment: 'Giả thuyết, cách thực hiện và điều cần đo',
  reflection: 'Bạn nghĩ gì khi đọc lại bài này?',
}

export function Memories({ today, entries, records, save, open }: {
  today: string; entries: Entry[]; records: Memory[]; save: (records: Memory[]) => Promise<void>; open: (entry: Entry) => void
}) {
  const [kind, setKind] = useState<Memory['kind']>('milestone')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [editing, setEditing] = useState<Memory>()
  const [source, setSource] = useState('')
  const sameDay = entries.filter(entry => entry.day < today && entry.day.slice(5) === today.slice(5))

  async function persist(values: Memory[]) {
    setBusy(true)
    setError(false)
    try { await save(values); return true } catch { setError(true); return false }
    finally { setBusy(false) }
  }

  return <>
    <section className="paper form"><h2>Ngày này năm trước</h2>
      {sameDay.length === 0 ? <p>Chưa có bài viết cùng ngày từ các năm trước.</p> :
        <ul className="record-list">{sameDay.map(entry => <li key={entry.id}>
          <span><strong>{entry.title || 'Không có tiêu đề'}</strong><br />{entry.day}</span>
          <button className="quiet" onClick={() => open(entry)}>Mở bài cũ</button>
        </li>)}</ul>}
    </section>
    <section className="paper form"><h2>Ký ức và phát triển</h2>
      {error && <ErrorNotice>Chưa lưu được thay đổi. Hãy thử lại.</ErrorNotice>}
      <form key={editing?.id ?? 'new'} className="form" onSubmit={async event => {
        event.preventDefault()
        const form = event.currentTarget
        const input = new FormData(form)
        const title = String(input.get('title') ?? '').trim()
        const body = String(input.get('body') ?? '').trim()
        if (!title || !body || kind === 'reflection' && !source) return
        const date = String(input.get('date') ?? '') || undefined
        const outcome = String(input.get('outcome') ?? '').trim() || undefined
        const confidence = String(input.get('confidence') ?? '')
        const memory: Memory = { id: editing?.id ?? crypto.randomUUID(), kind, title, body,
          created: editing?.created ?? today, date, outcome, source: source || undefined,
          confidence: confidence ? Number(confidence) : undefined }
        if (await persist([memory, ...records.filter(value => value.id !== memory.id)])) {
          form.reset()
          setSource('')
          setEditing(undefined)
        }
      }}>
        <label>Loại ghi chép<select value={kind} onChange={event => setKind(event.target.value as Memory['kind'])}>
          {Object.entries(categories).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select></label>
        <label>Tiêu đề ký ức<input name="title" required maxLength={150} defaultValue={editing?.title} /></label>
        <label>{prompts[kind]}<textarea name="body" required rows={3} maxLength={10000} defaultValue={editing?.body} /></label>
        {kind === 'letter' && <label>Ngày mở thư<input name="date" type="date" min={today} required defaultValue={editing?.date} /></label>}
        {(kind === 'decision' || kind === 'experiment') && <>
          <label>Ngày xem lại<input name="date" type="date" defaultValue={editing?.date} /></label>
          {kind === 'decision' && <label>Mức tự tin (0–100%)<input name="confidence" type="number" min="0" max="100" defaultValue={editing?.confidence} /></label>}
          <label>Kết quả và kết luận<textarea name="outcome" rows={2} maxLength={10000} defaultValue={editing?.outcome} /></label>
        </>}
        {kind !== 'letter' && <label>Bài nhật ký liên quan<select required={kind === 'reflection'} value={source} onChange={event => setSource(event.target.value)}>
          <option value="">Chọn bài viết (tùy chọn)</option>
          {entries.map(entry => <option key={entry.id} value={entry.id}>{entry.day} · {entry.title || 'Không có tiêu đề'}</option>)}
        </select></label>}
        <div className="actions"><button className="primary" disabled={busy}>{editing ? 'Lưu thay đổi' : 'Thêm ghi chép'}</button>
          {editing && <button className="quiet" type="button" onClick={() => { setEditing(undefined); setSource('') }}>Hủy sửa</button>}
        </div>
      </form>
      <ol className="record-list memory-list">{[...records].sort((a, b) => b.created.localeCompare(a.created)).map(record => {
        const locked = record.kind === 'letter' && !!record.date && record.date > today
        const related = entries.find(entry => entry.id === record.source)
        return <li key={record.id}>
          <small>{categories[record.kind]} · {displayDate(record.created)}</small>
          <strong>{record.title}</strong>
          {locked ? <p>Mở vào {record.date}. Nội dung được ẩn trong giao diện.</p> : <>
            <p>{record.body}</p>
            {record.confidence !== undefined && <p>Mức tự tin: {record.confidence}%</p>}
            {record.outcome && <p>Kết quả: {record.outcome}</p>}
            {record.date && record.kind !== 'letter' && <p>{record.date <= today ? 'Đã đến ngày xem lại' : 'Xem lại vào'} {record.date}</p>}
          </>}
          <div className="actions">
            {related && !locked && <button className="quiet" onClick={() => open(related)}>Mở bài liên quan</button>}
            {!locked && <button className="quiet" onClick={() => { setKind(record.kind); setEditing(record); setSource(record.source ?? '') }}>Sửa ghi chép</button>}
            <button className="quiet" disabled={busy} onClick={() => { if (confirm('Xóa ghi chép này?')) void persist(records.filter(value => value.id !== record.id)) }}>Xóa ghi chép</button>
          </div>
        </li>
      })}</ol>
    </section>
  </>
}
