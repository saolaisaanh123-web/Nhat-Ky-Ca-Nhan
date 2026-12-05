export type StickerPlacement = { id: string; image: string; x: number; y: number; size: number }
export type LibrarySticker = { id: string; name: string; image: string }
export type Expense = { id: string; amount: number; note: string; category: string }
export type Habit = { id: string; label: string; icon?: string; created?: string; archived?: string; weekdays?: number[]; priorSchedules?: { until: string; weekdays?: number[] }[] }
export type Entry = {
  sticker_placements?: StickerPlacement[]
  id: string
  day: string
  title: string
  body: string
  image: string | null
  extra_images?: string[] | null
  updated_at: string
  deleted_at: string | null
}
export type EntryRevision = Pick<Entry, 'title' | 'body' | 'updated_at'>
export type Draft = Pick<Entry, 'title' | 'body' | 'image' | 'extra_images' | 'sticker_placements'>
export type Day = { expenses?: Expense[]; pushupSets?: number[]; mood?: number; water?: number; sleep?: number; steps?: number; done?: string[]; intention?: string; reflection?: string; moodNote?: string; energy?: number }
export const stickerSlots = [
  { id: 'greeting', label: 'Lời chào' },
  { id: 'habits', label: 'Thói quen' },
  { id: 'journal', label: 'Nhật ký' },
  { id: 'journal-right', label: 'Góc phải nhật ký' },
] as const
export type StickerSlot = typeof stickerSlots[number]['id']
export type JournalNote = { id: string; day: string; text: string; audio?: Blob }
export type Memory = {
  id: string
  kind: 'milestone' | 'letter' | 'decision' | 'lesson' | 'experiment' | 'reflection'
  title: string
  body: string
  created: string
  date?: string
  outcome?: string
  source?: string
  confidence?: number
}
export type Word = { id: string; term: string; meaning: string; due: string; interval: number; ease?: number; repetitions?: number }
export type EnglishData = {
  words: Word[]
  translations: { id: string; level: string; version: string; text: string }[]
  practice?: string
  feedback?: string
  studyNotes?: Record<string, string>
  ai?: boolean
}
export type Tracker = {
  english?: EnglishData
  memories?: Memory[]
  notes?: JournalNote[]
  days: Record<string, Day>
  habits: Habit[]
  stickerLibrary?: Record<string, LibrarySticker | null>
  pushupGoal?: number
  goal: number
  sleepGoal?: number
  stepGoal?: number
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

export function entryTags(body: string) {
  return [...new Set(Array.from(body.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]{1,40})(?=\s|$|[,.;!?])/gu), match => normalize(match[1])))]
}
