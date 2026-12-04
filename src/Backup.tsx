import { useState } from 'react'
import { type Entry } from './model'
import { ErrorNotice } from './Editor'
import { imageUrl } from './store'

type BackupEntry = Pick<Entry, 'day' | 'title' | 'body' | 'image'>
const format = 'the-archive-journal-v1'

function download(name: string, contents: string, type: string) {
  const url = URL.createObjectURL(new Blob([contents], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

async function inlineImage(src: string | null) {
  if (!src || src.startsWith('data:')) return src
  const response = await fetch(await imageUrl(src))
  if (!response.ok) throw new Error('Không tải được ảnh để sao lưu.')
  const blob = await response.blob()
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

function isBackupEntry(value: unknown): value is BackupEntry {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  if (typeof item.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(item.day)) return false
  const day = new Date(item.day + 'T12:00:00Z')
  return Number.isFinite(day.valueOf()) && day.toISOString().slice(0, 10) === item.day &&
    typeof item.title === 'string' && item.title.length <= 150 &&
    typeof item.body === 'string' && item.body.length <= 50000 &&
    (item.image === null || typeof item.image === 'string' && item.image.length <= 6990600 &&
      /^data:image\/(jpeg|png|webp|avif);base64,[A-Za-z0-9+/]+={0,2}$/.test(item.image))
}

export function Backup({ entries, restore }: { entries: Entry[]; restore: (entry: Entry) => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  async function run(task: () => Promise<void>) {
    setBusy(true)
    setError('')
    setStatus('')
    try { await task() } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể hoàn tất thao tác.') }
    finally { setBusy(false) }
  }
  return <section className="paper form">
    <h2>Sao lưu bài nhật ký</h2>
    <p>JSON chứa các bài đang lưu và ảnh đính kèm. Tệp tải xuống có thể đọc trực tiếp.</p>
    <div className="actions">
      <button className="quiet" disabled={busy || !entries.length} onClick={() => void run(async () => {
        const items: BackupEntry[] = []
        for (const entry of entries) items.push({ day: entry.day, title: entry.title, body: entry.body, image: await inlineImage(entry.image) })
        download('the-archive.json', JSON.stringify({ format, entries: items }, null, 2), 'application/json')
        setStatus('Đã xuất bản sao JSON')
      })}>Xuất JSON</button>
      <button className="quiet" disabled={busy || !entries.length} onClick={() => {
        download('the-archive.md', entries.map(entry => '# ' + (entry.title || 'Không có tiêu đề') + '\n\n' + entry.day + '\n\n' + entry.body).join('\n\n---\n\n'), 'text/markdown;charset=utf-8')
      }}>Xuất Markdown</button>
      <button className="quiet" disabled={busy || !entries.length} onClick={() => window.print()}>In hoặc lưu PDF</button>
      <label className="quiet file-button">Nhập bản sao JSON<input type="file" accept=".json,application/json" disabled={busy} onChange={event => {
        const file = event.currentTarget.files?.[0]
        event.currentTarget.value = ''
        if (!file) return
        void run(async () => {
          if (file.size > 100 * 1024 * 1024) throw new Error('Tệp vượt quá 100 MB.')
          const parsed: unknown = JSON.parse(await file.text())
          if (!parsed || typeof parsed !== 'object' || !('format' in parsed) || parsed.format !== format ||
            !('entries' in parsed) || !Array.isArray(parsed.entries) || !parsed.entries.every(isBackupEntry)) {
            throw new Error('Tệp không đúng định dạng sao lưu The Archive.')
          }
          if (!confirm('Thêm ' + parsed.entries.length + ' bài từ bản sao? Các bài hiện có sẽ được giữ lại.')) return
          let restored = 0
          for (const item of parsed.entries as BackupEntry[]) {
            try {
              await restore({ day: item.day, title: item.title, body: item.body, image: item.image,
                id: crypto.randomUUID(), updated_at: new Date().toISOString(), deleted_at: null })
              restored++
            } catch { throw new Error('Đã nhập ' + restored + ' bài trước khi gặp lỗi. Kiểm tra nhật ký trước khi thử lại.') }
          }
          setStatus('Đã nhập ' + restored + ' bài')
        })
      }} /></label>
    </div>
    <div className="print-journal">
      <h1>The Archive</h1>
      {entries.map(entry => <article key={entry.id}><h2>{entry.title || 'Không có tiêu đề'}</h2><p>{entry.day}</p><p>{entry.body}</p></article>)}
    </div>
    {status && <p role="status">{status}</p>}
    {error && <ErrorNotice>{error}</ErrorNotice>}
  </section>
}
