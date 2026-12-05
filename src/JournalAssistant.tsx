import { useState } from 'react'
import { type Entry } from './model'
import { ErrorNotice } from './Editor'
import { supabase } from './store'

export function JournalAssistant({ entries, open }: { entries: Entry[]; open: (entry: Entry) => void }) {
  const [selected, setSelected] = useState<string[]>([])
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState<{ text: string; sources: Entry[] }>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const sources = entries.filter(entry => selected.includes(entry.id))
  return <section className="paper form">
    <h2>Trợ lý nhật ký</h2>
    <p>Chọn tối đa 5 bài làm nguồn. Câu trả lời dựa trên nội dung bạn gửi.</p>
    <form className="form" onSubmit={async event => {
      event.preventDefault()
      if (!supabase || !sources.length) return
      const text = JSON.stringify({
        question: question.trim() || 'Tóm tắt các chủ đề lặp lại và gợi ý thẻ.',
        sources: sources.map((entry, index) => ({ reference: index + 1, day: entry.day, title: entry.title, body: entry.body })),
      })
      setError('')
      if (text.length > 12000) { setError('Các bài đã chọn quá dài. Hãy chọn ít bài hơn.'); return }
      if (!confirm('Gửi câu hỏi và nội dung ' + sources.length + ' bài đã chọn tới dịch vụ AI?')) return
      setBusy(true)
      try {
        const { data, error: failure } = await supabase.functions.invoke('archive-ai', { body: { kind: 'journal', text, level: 'B1' } })
        if (failure || typeof data?.text !== 'string') throw new Error()
        setAnswer({ text: data.text, sources })
      } catch { setError('Chưa nhận được câu trả lời. Kiểm tra cấu hình hoặc thử lại sau.') }
      finally { setBusy(false) }
    }}>
      <label>Chọn bài<select value="" onChange={event => {
        const id = event.target.value
        if (id && selected.length < 5 && !selected.includes(id)) setSelected([...selected, id])
      }}>
        <option value="">Thêm nguồn</option>
        {entries.filter(entry => !selected.includes(entry.id)).map(entry => <option value={entry.id} key={entry.id}>{entry.day} · {entry.title || 'Không có tiêu đề'}</option>)}
      </select></label>
      <div className="actions">{sources.map(entry => <button key={entry.id} type="button" className="quiet"
        onClick={() => setSelected(selected.filter(id => id !== entry.id))}>Bỏ {entry.title || entry.day}</button>)}</div>
      <label>Câu hỏi cho trợ lý<textarea value={question} onChange={event => setQuestion(event.target.value)} maxLength={1500} rows={2} placeholder="Ví dụ: Tuần này tôi hay viết về điều gì?" /></label>
      <button className="primary" disabled={busy || !sources.length}>{busy ? 'Đang xử lý…' : 'Hỏi hoặc tóm tắt'}</button>
    </form>
    {error && <ErrorNotice>{error}</ErrorNotice>}
    {answer && <div className="form" aria-live="polite"><p className="preserve-lines">{answer.text}</p>
      <ol className="record-list">{answer.sources.map((item, index) => <li key={item.id}>
        <span>[{index + 1}] {item.day} · {item.title}</span><button className="quiet" onClick={() => open(item)}>Mở nguồn</button>
      </li>)}</ol>
    </div>}
  </section>
}
