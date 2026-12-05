import { describe, expect, it } from 'vitest'
import { compareStamps, mergeBackupPayload, recordChanges, samePayload, trackerFromRecords, trackerRecords } from './accountData'
import { createArchive, openArchive } from './archiveZip'
import { emptyTracker } from './model'

const stamp = '2026-12-05T10:00:00.000Z'
describe('dữ liệu theo tài khoản', () => {
  it('giữ dữ liệu ngày cũ và chỉ ghi các khóa có thay đổi', () => {
    const previous = { ...emptyTracker, days: { '2026-12-04': { steps: 900, water: 2 } } }
    const changed = { ...previous, days: { ...previous.days, '2026-12-05': { mood: 0 } } }
    expect(recordChanges(previous, changed, stamp)).toEqual([
      { record_key: 'day:2026-12-05', payload: { mood: 0 }, updated_at: stamp },
    ])
    expect(trackerFromRecords(trackerRecords(changed, stamp)).days).toEqual(changed.days)
  })

  it('đánh dấu xóa rõ ràng và so sánh thời gian không lệ thuộc múi giờ', () => {
    const previous = { ...emptyTracker, stepGoal: 8000 }
    expect(recordChanges(previous, emptyTracker, stamp)[0].payload).toBeNull()
    expect(compareStamps(stamp, '2026-12-05T17:00:00+07:00')).toBe(0)
  })

  it('khôi phục thói quen còn thiếu và giữ tên hiện tại', () => {
    const record_key = 'setting:habits'
    const updated_at = stamp
    const current = { record_key, updated_at, payload: [{ id: '1', label: 'Tên mới' }] }
    const backup = { record_key, updated_at, payload: [{ id: '1', label: 'Tên cũ' }, { id: '2', label: 'Đọc sách' }] }
    expect(mergeBackupPayload(backup, current)).toEqual([{ id: '1', label: 'Tên mới' }, { id: '2', label: 'Đọc sách' }])
  })

  it('so sánh payload không phụ thuộc thứ tự khóa do PostgreSQL trả về', () => {
    expect(samePayload({ mood: 1, done: ['a'], water: undefined }, { done: ['a'], mood: 1 })).toBe(true)
    expect(samePayload({ mood: 1 }, { mood: 2 })).toBe(false)
  })

  it('đọc lại bản ZIP có cùng ID và giữ các ngày cũ', async () => {
    const records = trackerRecords({ ...emptyTracker, days: { '2026-12-04': { steps: 900 } } }, stamp)
    const entry = { id: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa', day: '2026-12-04', title: 'Cũ', body: 'Nhật ký', image: null, updated_at: stamp, deleted_at: null }
    const zip = await createArchive([entry], records, async () => { throw new Error('Unexpected asset') })
    const parsed = await openArchive(new Blob([zip.slice().buffer]))
    expect(parsed.entries).toEqual([entry])
    expect(trackerFromRecords(parsed.records).days).toEqual({ '2026-12-04': { steps: 900 } })
  })
})
