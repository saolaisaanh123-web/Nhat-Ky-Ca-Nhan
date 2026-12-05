import { emptyTracker, type Tracker } from './model'

export type AccountRecord = { record_key: string; payload: unknown; updated_at: string }
const legacy = '1970-01-01T00:00:00.000Z'

export function trackerRecords(value: Tracker, updated_at = legacy) {
  const { days, notes, stickerLibrary, ...settings } = value
  return [
    ...Object.entries(settings).filter(([, payload]) => payload !== undefined)
      .map(([field, payload]) => ({ record_key: 'setting:' + field, payload, updated_at })),
    ...Object.entries(stickerLibrary ?? {}).map(([id, payload]) => ({ record_key: 'sticker:' + id, payload, updated_at })),
    ...Object.entries(days).map(([date, payload]) => ({ record_key: 'day:' + date, payload, updated_at })),
    ...(notes ?? []).map(payload => ({ record_key: 'note:' + payload.id, payload, updated_at })),
  ]
}

export function recordChanges(previous: Tracker, next: Tracker, updated_at: string) {
  const before = new Map(trackerRecords(previous).map(record => [record.record_key, record.payload]))
  const after = new Map(trackerRecords(next).map(record => [record.record_key, record.payload]))
  return [...new Set([...before.keys(), ...after.keys()])].flatMap(record_key => {
    const oldValue = before.get(record_key)
    const payload = after.get(record_key) ?? null
    if (oldValue === payload || JSON.stringify(oldValue) === JSON.stringify(payload)) return []
    return [{ record_key, payload, updated_at }]
  })
}

export function trackerFromRecords(records: AccountRecord[]): Tracker {
  const settings = new Map<string, unknown>()
  for (const record of records) {
    if (record.record_key.startsWith('setting:') && record.payload !== null)
      settings.set(record.record_key.slice(8), record.payload)
  }
  const days = records.filter(record => /^day:\d{4}-\d{2}-\d{2}$/.test(record.record_key) && record.payload !== null)
  const notes = records.filter(record => record.record_key.startsWith('note:') && record.payload !== null)
  return {
    ...emptyTracker,
    ...Object.fromEntries(settings),
    stickerLibrary: Object.fromEntries(records.filter(record => record.record_key.startsWith('sticker:')).map(record =>
      [record.record_key.slice(8), record.payload as NonNullable<Tracker['stickerLibrary']>[string]])),
    days: Object.fromEntries(days.map(record => [record.record_key.slice(4), record.payload as Tracker['days'][string]])),
    notes: notes.map(record => record.payload as NonNullable<Tracker['notes']>[number])
      .sort((a, b) => b.day.localeCompare(a.day)),
  }
}

export function compareStamps(first: string, second: string) {
  return Date.parse(first) - Date.parse(second)
}

export async function blobData(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

export async function encodeRecord(record: AccountRecord): Promise<AccountRecord> {
  if (!record.record_key.startsWith('note:') || !record.payload) return record
  const note = record.payload as NonNullable<Tracker['notes']>[number]
  return note.audio instanceof Blob
    ? { ...record, payload: { ...note, audio: await blobData(note.audio) } }
    : record
}

export function dataBlob(value: string) {
  const separator = value.indexOf(',')
  const type = value.slice(5, separator).replace(/;base64$/, '')
  return new Blob([Uint8Array.from(atob(value.slice(separator + 1)), character => character.charCodeAt(0))], { type })
}

export async function decodeRecord(record: AccountRecord): Promise<AccountRecord> {
  if (!record.record_key.startsWith('note:') || !record.payload) return record
  const note = record.payload as { audio?: string }
  if (typeof note.audio !== 'string' || !/^data:audio\/[\w.+-]+(?:;codecs=[\w.,+-]+)?;base64,/i.test(note.audio)) return record
  return { ...record, payload: { ...note, audio: dataBlob(note.audio) } }
}

function mergeList<T>(incoming: T[], existing: T[], key: (item: T) => string) {
  const present = new Set(existing.map(key))
  const missing = incoming.filter(item => !present.has(key(item)))
  return missing.length ? [...existing, ...missing] : existing
}

export function mergeBackupPayload(backup: AccountRecord, current: AccountRecord) {
  if (backup.payload === null || current.payload === null) return current.payload
  if (backup.record_key === 'setting:habits') {
    return mergeList(backup.payload as Tracker['habits'], current.payload as Tracker['habits'], item => item.id)
  }
  if (backup.record_key === 'setting:memories') {
    type Memories = NonNullable<Tracker['memories']>
    return mergeList(backup.payload as Memories, current.payload as Memories, item => item.id)
  }
  if (backup.record_key === 'setting:english') {
    type English = NonNullable<Tracker['english']>
    const older = backup.payload as English
    const latest = current.payload as English
    const words = mergeList(older.words, latest.words, item => item.id)
    const translations = mergeList(older.translations, latest.translations, item => JSON.stringify([item.id, item.level, item.version]))
    return words !== latest.words || translations !== latest.translations ? { ...latest, words, translations } : latest
  }
  if (backup.record_key.startsWith('day:') || backup.record_key === 'setting:stickers') {
    const original = current.payload as Record<string, unknown>
    const backupFields = backup.payload as Record<string, unknown>
    const missing = Object.entries(backupFields).filter(([key]) =>
      !Object.hasOwn(original, key) && key !== '__proto__' && key !== 'constructor' && key !== 'prototype')
    const merged = Object.fromEntries(missing)
    if (Array.isArray(original.expenses) && Array.isArray(backupFields.expenses)) {
      const expenses = mergeList(backupFields.expenses, original.expenses, item => item.id)
      if (expenses !== original.expenses) merged.expenses = expenses
    }
    return Object.keys(merged).length ? { ...original, ...merged } : original
  }
  return current.payload
}

export function samePayload(left: unknown, right: unknown): boolean {
  if (left === right) return true
  if (Array.isArray(left) && Array.isArray(right))
    return left.length === right.length && left.every((item, index) => samePayload(item, right[index]))
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object' ||
    Array.isArray(left) || Array.isArray(right)) return false
  const a = left as Record<string, unknown>
  const b = right as Record<string, unknown>
  const keys = Object.keys(a).filter(key => a[key] !== undefined)
  return keys.length === Object.values(b).filter(value => value !== undefined).length &&
    keys.every(key => Object.hasOwn(b, key) && samePayload(a[key], b[key]))
}
