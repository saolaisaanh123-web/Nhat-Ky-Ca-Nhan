import type { StickerSlot } from './model'

const files = import.meta.glob<string>('./sticker-assets/*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
})

const labels = {
  'black-glasses': 'Kính đen',
  'red-vest': 'Áo ghi lê đỏ',
  'black-top': 'Áo đen',
  'white-tee': 'Áo thun trắng',
  headphones: 'Tai nghe xanh',
  'off-shoulder': 'Áo trắng lệch vai',
  denim: 'Áo denim',
}
export const stickerPack = Object.entries(labels).flatMap(([id, label]) => {
  const url = files['./sticker-assets/' + id + '.webp']
  return url ? [{ id, label, url }] : []
})
const assets = new Map(stickerPack.map(({ id, url }) => [id, url]))
export const defaultAvatar = assets.get('black-top')
export const defaultStickers: Partial<Record<StickerSlot, string>> = {
  greeting: assets.get('black-glasses'),
  habits: assets.get('headphones'),
  journal: assets.get('red-vest'),
  'journal-right': assets.get('white-tee'),
}

export function resolveSticker(slot: StickerSlot, choice?: string) {
  if (choice === undefined) return defaultStickers[slot]
  if (choice.startsWith('data:')) return choice
  return assets.get(choice)
}
