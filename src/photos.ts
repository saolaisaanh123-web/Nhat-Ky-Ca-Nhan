import type { Draft } from './model'

export const maxPhotos = 6
export const photoFormats = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']
export const photoAccept = [...photoFormats, 'image/heic', 'image/heif', '.heic', '.heif'].join(',')

export function entryPhotos(entry: Pick<Draft, 'image' | 'extra_images'>) {
  return [...(entry.image ? [entry.image] : []), ...entry.extra_images ?? []]
}

export async function decodePhoto(file: File, formats: string[]) {
  const heic = /\.(heic|heif)$/i.test(file.name) || /^image\/(heic|heif)$/.test(file.type)
  if (!heic && !formats.includes(file.type)) throw new Error('Định dạng ảnh này chưa được hỗ trợ.')
  const blob = heic
    ? await (await import('heic-to/csp')).heicTo({ blob: file, type: 'image/jpeg', quality: 0.85 })
    : file
  return createImageBitmap(blob)
}

export async function preparePhoto(file: File) {
  if (!file.size || file.size > 20 * 1024 * 1024) throw new Error('Mỗi ảnh gốc cần nhỏ hơn hoặc bằng 20 MB.')
  const bitmap = await decodePhoto(file, photoFormats)
  try {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Trình duyệt chưa xử lý được ảnh.')
    for (const edge of [1600, 1200, 900, 640, 480]) {
      const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height))
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      const image = canvas.toDataURL('image/webp', 0.78)
      if (image.length <= 800_000) return image
    }
    throw new Error('Ảnh quá lớn sau khi nén.')
  } finally {
    bitmap.close()
  }
}
