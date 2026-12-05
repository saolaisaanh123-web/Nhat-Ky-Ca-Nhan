import { useRef, useState } from 'react'
import type { LibrarySticker, StickerPlacement } from './model'

export function StickerBoard({ placements, library, change }: {
  placements: StickerPlacement[]
  library?: Record<string, LibrarySticker | null>
  change: (value: StickerPlacement[]) => void
}) {
  const [selected, select] = useState('')
  const board = useRef<HTMLDivElement>(null)
  const active = placements.find(piece => piece.id === selected)
  const items = Object.values(library ?? {}).filter(item => item !== null)
  function update(id: string, patch: Partial<StickerPlacement>) {
    change(placements.map(piece => piece.id === id ? { ...piece, ...patch } : piece))
  }
  const clamp = (value: number) => Math.min(100, Math.max(0, value))
  return <section className="form">
    <h2>Sticker của bài</h2>
    {items.length > 0 && <label>Dán sticker<select value="" disabled={placements.length >= 8} onChange={event => {
      const item = library?.[event.target.value]
      if (!item) return
      const id = crypto.randomUUID()
      change([...placements, { id, image: item.image, x: 50, y: 50, size: 24 }])
      select(id)
    }}><option value="">Chọn trong thư viện</option>{items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
    {placements.length > 0 && <div className="sticker-board" ref={board}>{placements.map((piece, index) => <button
      type="button" className="sticker-piece" key={piece.id} aria-label={'Sticker ' + (index + 1)} aria-pressed={piece.id === selected}
      style={{ left: piece.x + '%', top: piece.y + '%', width: piece.size + '%' }}
      onClick={() => select(piece.id)} onPointerDown={event => {
        select(piece.id)
        event.currentTarget.setPointerCapture(event.pointerId)
      }} onPointerMove={event => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId) || !board.current) return
        const rect = board.current.getBoundingClientRect()
        update(piece.id, { x: clamp(100 * (event.clientX - rect.left) / rect.width), y: clamp(100 * (event.clientY - rect.top) / rect.height) })
      }} onKeyDown={event => {
        const delta = { ArrowUp: [0, -2], ArrowDown: [0, 2], ArrowLeft: [-2, 0], ArrowRight: [2, 0] }[event.key]
        if (delta) { event.preventDefault(); update(piece.id, { x: clamp(piece.x + delta[0]), y: clamp(piece.y + delta[1]) }) }
      }}><img src={piece.image} alt="" draggable={false} /></button>)}</div>}
    {active && <div className="actions"><label>Cỡ sticker<input type="range" min="10" max="50" value={active.size}
      onChange={event => update(active.id, { size: Number(event.target.value) })} /></label>
      <button type="button" className="quiet" onClick={() => change(placements.filter(piece => piece.id !== selected))}>Gỡ sticker khỏi bài</button></div>}
  </section>
}
