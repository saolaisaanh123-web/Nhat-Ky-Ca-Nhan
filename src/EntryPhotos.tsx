import { useEffect, useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { imageUrl } from './store'
import { maxPhotos, photoAccept } from './photos'

function Photo({ source, index, total }: { source: string; index: number; total: number }) {
  const [loaded, setLoaded] = useState<{ source: string; url: string }>()
  const [failedSource, setFailedSource] = useState('')
  const url = source.startsWith('data:') ? source : loaded?.source === source ? loaded.url : ''
  const failed = failedSource === source
  useEffect(() => {
    let active = true
    void imageUrl(source).then(value => { if (active) setLoaded({ source, url: value }) }, () => { if (active) setFailedSource(source) })
    return () => { active = false }
  }, [source])
  const alt = 'Ảnh đính kèm bài viết' + (total > 1 ? ' ' + (index + 1) : '')
  return url && !failed ? <img className="entry-image" src={url} alt={alt} onError={() => setFailedSource(source)} />
    : <p role="status">{failed ? 'Ảnh chưa mở được. Kiểm tra kết nối rồi mở lại bài.' : 'Đang tải ảnh…'}</p>
}

export function EntryPhotos({ photos, busy, add, remove }: {
  photos: string[]; busy?: boolean; add?: (files: File[]) => void; remove?: (index: number) => void
}) {
  return <>
    {photos.length > 0 && <div className="entry-photos" aria-label="Ảnh đính kèm">{photos.map((source, index) =>
      <figure key={index + ':' + source.slice(-40)}>
        <Photo source={source} index={index} total={photos.length} />
        {remove && <button type="button" className="quiet" disabled={busy} onClick={() => remove(index)}>Gỡ ảnh {index + 1}</button>}
      </figure>)}</div>}
    {add && <div className="actions"><label className="quiet file-button"><ImagePlus size={18} /> Chọn ảnh
      <input type="file" multiple accept={photoAccept} disabled={busy || photos.length >= maxPhotos} onChange={event => {
        const files = Array.from(event.target.files ?? [])
        event.target.value = ''
        if (files.length) add(files)
      }} />
    </label><small>{photos.length}/{maxPhotos} ảnh</small></div>}
  </>
}
