export type Entry = {
  id: string
  day: string
  title: string
  body: string
  image: string | null
  updated_at: string
  deleted_at: string | null
}
export type Draft = Pick<Entry, 'title' | 'body' | 'image'>
export type Day = { mood?: number; water?: number; sleep?: number; steps?: number; done?: string[] }
export const stickerSlots = [
  { id: 'greeting', label: 'Lời chào' },
  { id: 'habits', label: 'Thói quen' },
  { id: 'journal', label: 'Nhật ký' },
  { id: 'journal-right', label: 'Góc phải nhật ký' },
] as const
export type StickerSlot = typeof stickerSlots[number]['id']
export type Tracker = {
  days: Record<string, Day>
  habits: { id: string; label: string }[]
  goal: number
  avatar: string
  stickers?: Partial<Record<StickerSlot, string>>
}
export const emptyTracker: Tracker = { days: {}, habits: [], goal: 8, avatar: '' }
export const emptyDraft: Draft = { title: '', body: '', image: null }
export const moods = ['Rất vui', 'Vui', 'Bình thường', 'Mệt mỏi', 'Buồn']
export const colors = ['#f9b8b3', '#f8c8b0', '#fceba9', '#c3e8d8', '#c6dcf7']
export const trashDays = 30
export function dateKey(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}
export function displayDate(day: string) {
  return new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' }).format(new Date(day + 'T12:00:00'))
}
export function visibleEntries(entries: Entry[], trash: boolean, now = Date.now()) {
  return entries.filter(entry => trash
    ? entry.deleted_at && now - Date.parse(entry.deleted_at) < trashDays * 86400000
    : !entry.deleted_at)
}
export function normalize(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')
}
