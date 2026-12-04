import { dateKey, type Word } from './model'

export function reviewWord(word: Word, remembered: boolean, today = new Date()): Word {
  const quality = remembered ? 5 : 2
  const gap = 5 - quality
  const previousEase = word.ease ?? 2.5
  const ease = Math.max(1.3, previousEase + 0.1 - gap * (0.08 + gap * 0.02))
  const repetitions = remembered ? (word.repetitions ?? 0) + 1 : 0
  const interval = repetitions < 2 ? 1 : repetitions === 2 ? 6 : Math.round(word.interval * previousEase)
  const due = new Date(today)
  due.setDate(due.getDate() + interval)
  return { ...word, ease, repetitions, interval, due: dateKey(due) }
}
