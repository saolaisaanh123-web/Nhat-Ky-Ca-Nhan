import { describe, expect, it } from 'vitest'
import { dateKey, normalize, visibleEntries, type Entry } from './model'

const entry: Entry = {
  id: 'fiction',
  title: 'Một ngày',
  day: '2026-12-04',
  body: '',
  image: null,
  updated_at: '2026-12-04T00:00:00Z',
  deleted_at: null,
}
describe('nhật ký', () => {
  it('lưu ngày trên lịch địa phương', () => {
    expect(dateKey(new Date(2026, 11, 4, 23))).toBe('2026-12-04')
  })
  it('tìm được các từ tiếng Việt có hoặc không dấu', () => {
    expect(normalize('Đường về nhà')).toBe('duong ve nha')
  })
  it('ẩn bài đã xóa khỏi nhật ký, kể cả trước khi hết hạn', () => {
    expect(visibleEntries([entry, { ...entry, deleted_at: entry.updated_at }], false)).toEqual([entry])
  })
  it('chỉ hiện bài trong thùng rác trước mốc 30 ngày', () => {
    const deleted = { ...entry, deleted_at: entry.updated_at }
    const limit = Date.parse(entry.updated_at) + 30 * 86400000
    expect(visibleEntries([deleted], true, limit - 1)).toEqual([deleted])
    expect(visibleEntries([deleted], true, limit)).toEqual([])
  })
})
