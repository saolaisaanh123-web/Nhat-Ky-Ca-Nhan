import { useEffect, useRef, useState } from 'react'
import { displayDate, type JournalNote } from './model'
import { ErrorNotice } from './Editor'

export function QuickCapture({ day, notes, save, openEntry }: {
  day: string; notes: JournalNote[]; save: (next: JournalNote[]) => Promise<void>; openEntry: (body: string) => void
}) {
  const [text, setText] = useState('')
  const [audio, setAudio] = useState<Blob>()
  const [recording, setRecording] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const recorder = useRef<MediaRecorder>(null)
  const stream = useRef<MediaStream>(null)
  const timer = useRef<number>(null)
  const active = useRef(false)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
      stream.current?.getTracks().forEach(track => track.stop())
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [])

  async function record() {
    setError('')
    setBusy(true)
    try {
      const input = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!active.current) {
        input.getTracks().forEach(track => track.stop())
        return
      }
      stream.current = input
      const next = new MediaRecorder(input)
      const chunks: Blob[] = []
      next.ondataavailable = event => chunks.push(event.data)
      next.onstop = () => {
        input.getTracks().forEach(track => track.stop())
        if (timer.current !== null) window.clearTimeout(timer.current)
        if (!active.current) return
        setAudio(new Blob(chunks, { type: next.mimeType }))
        setRecording(false)
      }
      recorder.current = next
      next.start()
      timer.current = window.setTimeout(() => { if (next.state === 'recording') next.stop() }, 120000)
      setRecording(true)
    } catch {
      stream.current?.getTracks().forEach(track => track.stop())
      setError('Không mở được micrô. Kiểm tra quyền ghi âm của trình duyệt.')
    } finally { if (active.current) setBusy(false) }
  }

  async function persist(next: JournalNote[]) {
    setBusy(true)
    setError('')
    try { await save(next); return true } catch { setError('Chưa lưu được ghi nhanh. Hãy thử lại.'); return false }
    finally { setBusy(false) }
  }

  return <section className="paper form">
    <h2>Ghi nhanh</h2>
    <form className="form" onSubmit={async event => {
      event.preventDefault()
      if (!text.trim() && !audio?.size) return
      if (await persist([{ id: crypto.randomUUID(), day, text: text.trim(), audio }, ...notes])) {
        setText('')
        setAudio(undefined)
      }
    }}>
      <label>Nội dung ghi nhanh<textarea rows={2} value={text} maxLength={2000} onChange={event => setText(event.target.value)} /></label>
      {typeof MediaRecorder !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function' && <div className="actions">
        {recording ? <button className="quiet" type="button" onClick={() => { if (recorder.current?.state === 'recording') recorder.current.stop() }}>Dừng ghi âm</button> :
          <button className="quiet" type="button" disabled={busy} onClick={() => void record()}>Ghi âm (tối đa 2 phút)</button>}
        {audio && <><AudioNote blob={audio} /><button className="quiet" type="button" onClick={() => setAudio(undefined)}>Gỡ bản ghi</button></>}
      </div>}
      <button className="primary" disabled={busy || recording || !text.trim() && !audio?.size}>Lưu ghi nhanh</button>
    </form>
    {error && <ErrorNotice>{error}</ErrorNotice>}
    {notes.length > 0 && <ul className="record-list note-list">{notes.map(note => <li key={note.id}>
      <div><small>{displayDate(note.day)}</small><p>{note.text}</p>{note.audio && <AudioNote blob={note.audio} />}</div>
      <div className="actions">{note.text && <button className="quiet" type="button" onClick={() => openEntry(note.text)}>Đưa vào nhật ký</button>}
        <button className="quiet" type="button" disabled={busy} onClick={() => { if (confirm('Xóa ghi nhanh này?')) void persist(notes.filter(value => value.id !== note.id)) }}>Xóa ghi nhanh</button></div>
    </li>)}</ul>}
  </section>
}

function AudioNote({ blob }: { blob: Blob }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const value = URL.createObjectURL(blob)
    setUrl(value)
    return () => URL.revokeObjectURL(value)
  }, [blob])
  return url ? <audio controls src={url} aria-label="Bản ghi âm" /> : null
}
