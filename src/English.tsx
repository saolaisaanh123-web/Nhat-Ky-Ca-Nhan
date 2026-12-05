import { JournalText } from './JournalText'
import { useState } from 'react'
import { dateKey, type Entry, type EnglishData, type Word } from './model'
import { ErrorNotice } from './Editor'
import { reviewWord } from './review'
import { supabase } from './store'

const empty: EnglishData = { words: [], translations: [] }
const levels = ['A2', 'B1', 'B2', 'C1']

export function English({ entries, data = empty, initialEntry = '', save }: {
  entries: Entry[]; data?: EnglishData; initialEntry?: string; save: (next: EnglishData) => Promise<void>
}) {
  const [entryId, setEntryId] = useState(initialEntry)
  const [reading, setReading] = useState<'vi' | 'en' | 'both'>('both')
  const [rate, setRate] = useState(1)
  const [level, setLevel] = useState('B1')
  const [transcript, setTranscript] = useState('')
  const [practice, setPractice] = useState(data.practice ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const entry = entries.find(item => item.id === entryId)
  const translation = entry && data.translations.find(item => item.id === entry.id && item.level === level && item.version === entry.updated_at)
  const due = data.words.filter(word => word.due <= dateKey())
  const aiAvailable = !!supabase && import.meta.env.VITE_ARCHIVE_AI_ENABLED === 'true'
  const canSpeak = typeof speechSynthesis !== 'undefined'
  async function perform(task: () => Promise<void>) {
    setBusy(true)
    setError('')
    setStatus('')
    try { await task() } catch (reason) { setError(reason instanceof Error ? reason.message : 'Chưa thể hoàn tất. Hãy thử lại.') }
    finally { setBusy(false) }
  }
  function speak(text: string) {
    speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-US'
    utterance.rate = rate
    speechSynthesis.speak(utterance)
  }
  async function saveTranslation(text: string) {
    if (!entry || !text.trim()) return
    const item = { id: entry.id, level, version: entry.updated_at, text: text.trim() }
    await save({ ...data, translations: [item, ...data.translations.filter(old => old.id !== item.id || old.level !== item.level || old.version !== item.version)] })
    setTranscript('')
    setStatus('Đã lưu bản tiếng Anh')
  }
  async function requestAI(kind: 'translate' | 'correct' | 'grammar' | 'vocabulary', text: string) {
    if (!supabase || !text.trim() || !confirm('Gửi đoạn văn đang chọn tới dịch vụ AI để xử lý?')) return
    const { data: result, error: failure } = await supabase.functions.invoke('archive-ai', { body: { kind, text, level } })
    if (failure || typeof result?.text !== 'string') throw new Error('AI chưa được bật hoặc chưa trả được kết quả. Bạn vẫn có thể ghi và lưu thủ công.')
    if (kind === 'translate') await saveTranslation(result.text)
    else if (kind === 'correct') await save({ ...data, practice, feedback: result.text })
    else if (entry) await save({ ...data, studyNotes: { ...data.studyNotes, [entry.id]: result.text } })
  }
  async function review(word: Word, remembered: boolean) {
    await save({ ...data, words: data.words.map(value => value.id === word.id ? reviewWord(word, remembered) : value) })
  }
  return <section className="paper form" id="english-journal">
    <h2>Nhật ký tiếng Anh</h2>
    {error && <ErrorNotice>{error}</ErrorNotice>}
    {status && <p role="status">{status}</p>}
    <label>Bài nhật ký<select value={entryId} onChange={event => { setEntryId(event.target.value); setTranscript('') }}>
      <option value="">Chọn bài</option>{entries.map(item => <option key={item.id} value={item.id}>{item.day} · {item.title || 'Không có tiêu đề'}</option>)}
    </select></label>
    {entry && <>
      <label>Trình độ<select value={level} onChange={event => { setLevel(event.target.value); setTranscript('') }}>{levels.map(value => <option key={value}>{value}</option>)}</select></label>
      <div className="actions" aria-label="Chế độ đọc">
        {([['vi', 'Tiếng Việt'], ['en', 'Tiếng Anh'], ['both', 'Song ngữ']] as const).map(([value, label]) =>
          <button key={value} className="quiet" aria-pressed={reading === value} onClick={() => setReading(value)}>{label}</button>)}
      </div>
      <div className={reading === 'both' && translation ? 'bilingual' : 'preserve-lines'}>
        {reading !== 'en' && <JournalText language="vi" body={entry.body} />}
        {reading !== 'vi' && (translation ? <JournalText language="en" body={translation.text} /> : <p>Chưa có bản tiếng Anh cho phiên bản và trình độ này.</p>)}
      </div>
      {!translation && data.translations.some(item => item.id === entry.id && item.level === level) && <p>Bản tiếng Anh trước đó thuộc phiên bản cũ của bài.</p>}
      <label>Bản tiếng Anh<textarea value={transcript} rows={3} maxLength={20000} onChange={event => setTranscript(event.target.value)} /></label>
      <div className="actions">
        <button className="quiet" type="button" disabled={busy || !transcript.trim()} onClick={() => void perform(() => saveTranslation(transcript))}>Lưu bản tiếng Anh</button>
        {canSpeak && translation && <><label>Tốc độ đọc<select value={rate} onChange={event => setRate(Number(event.target.value))}>
          <option value={0.75}>Chậm</option><option value={1}>Bình thường</option><option value={1.25}>Nhanh</option>
        </select></label><button className="quiet" type="button" onClick={() => speak(translation.text)}>Nghe bản tiếng Anh</button><button className="quiet" type="button" onClick={() => speechSynthesis.cancel()}>Dừng đọc</button></>}
        {data.ai && aiAvailable && <><button className="quiet" disabled={busy || !entry.body.trim()} type="button" onClick={() => void perform(() => requestAI('translate', entry.body))}>Dịch với AI</button>
          {translation && <><button className="quiet" disabled={busy} type="button" onClick={() => void perform(() => requestAI('grammar', translation.text))}>Giải thích ngữ pháp</button>
            <button className="quiet" disabled={busy} type="button" onClick={() => void perform(() => requestAI('vocabulary', translation.text))}>Gợi ý từ vựng</button></>}
        </>}
      </div>
      {data.studyNotes?.[entry.id] && <p className="preserve-lines">{data.studyNotes[entry.id]}</p>}
    </>}
    <h3>Luyện viết</h3>
    <label>Đoạn văn tiếng Anh<textarea value={practice} rows={3} maxLength={12000} onChange={event => setPractice(event.target.value)} /></label>
    <div className="actions"><button className="quiet" disabled={busy} onClick={() => void perform(async () => { await save({ ...data, practice }); setStatus('Đã lưu đoạn luyện viết') })}>Lưu đoạn luyện viết</button>
      {data.ai && aiAvailable && <button className="quiet" disabled={busy || !practice.trim()} onClick={() => void perform(() => requestAI('correct', practice))}>Góp ý với AI</button>}</div>
    {data.feedback && <p className="preserve-lines">{data.feedback}</p>}
    <h3>Từ vựng</h3>
    <form className="form" onSubmit={event => {
      event.preventDefault()
      const form = event.currentTarget
      const fields = new FormData(form)
      const term = String(fields.get('term')).trim()
      const meaning = String(fields.get('meaning')).trim()
      if (!term || !meaning) return
      void perform(async () => {
        await save({ ...data, words: [{ id: crypto.randomUUID(), term, meaning, due: dateKey(), interval: 0 }, ...data.words] })
        form.reset()
      })
    }}>
      <label>Từ tiếng Anh<input name="term" maxLength={100} required /></label>
      <label>Nghĩa hoặc ví dụ<input name="meaning" maxLength={300} required /></label>
      <button className="quiet" disabled={busy}>Lưu từ vựng</button>
    </form>
    <p>{due.length} từ đến hạn ôn · {data.words.length} từ đã lưu</p>
    <ul className="record-list memory-list">{data.words.map(word => <li key={word.id}>
      <details><summary lang="en">{word.term}</summary><p>{word.meaning}</p></details>
      {word.due <= dateKey() && <div className="actions"><button className="quiet" disabled={busy} onClick={() => void perform(() => review(word, true))}>Đã nhớ</button>
        <button className="quiet" disabled={busy} onClick={() => void perform(() => review(word, false))}>Cần ôn lại</button></div>}
    </li>)}</ul>
    {aiAvailable && <label className="ai-opt-in"><input type="checkbox" checked={!!data.ai} disabled={busy} onChange={event => {
      const ai = event.target.checked
      void perform(() => save({ ...data, ai }))
    }} /> Bật công cụ AI tùy chọn</label>}
  </section>
}
