import { describe, expect, it } from 'vitest'
import { reviewWord } from './review'

const word = { id: '1', term: 'write', meaning: 'viết', due: '2026-12-04', interval: 0 }
const today = new Date(2026, 11, 4, 12)
describe('lịch ôn từ vựng', () => {
  it('tăng khoảng cách sau các lượt nhớ đúng', () => {
    const first = reviewWord(word, true, today)
    expect(first.due).toBe('2026-12-05')
    const second = reviewWord(first, true, today)
    expect(second.interval).toBe(6)
    expect(reviewWord(second, true, today).interval).toBeGreaterThan(6)
  })
  it('lên lịch ngày mai sau khi quên', () => {
    const result = reviewWord({ ...word, repetitions: 4, interval: 60, ease: 1.3 }, false, today)
    expect(result).toMatchObject({ interval: 1, repetitions: 0, ease: 1.3, due: '2026-12-05' })
  })
})
