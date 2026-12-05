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
export function resolveSticker(choice?: string) {
  if (!choice) return undefined
  if (choice.startsWith('data:')) return choice
  return assets.get(choice)
}

export async function prepareSticker(file: File) {
  if (!file.size || file.size > 2 * 1024 * 1024) throw new Error('Ảnh phải có dung lượng tối đa 2 MB.')
  const heic = /\.(heic|heif)$/i.test(file.name) || /^image\/(heic|heif)$/.test(file.type)
  if (!heic && !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type))
    throw new Error('Chọn PNG, JPG, WebP, GIF hoặc HEIC.')
  const blob = heic
    ? await (await import('heic-to/csp')).heicTo({ blob: file, type: 'image/jpeg', quality: 0.85 })
    : file
  const bitmap = await createImageBitmap(blob)
  try {
    const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Không thể xử lý ảnh trên trình duyệt này.')
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/webp', 0.8)
  } finally {
    bitmap.close()
  }
}

export const stickerImagePattern = /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/
