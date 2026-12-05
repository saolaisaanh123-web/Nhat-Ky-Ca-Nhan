import { maxPhotos } from './photos'
import { strFromU8, strToU8, unzipSync, zipSync, type Unzipped } from 'fflate'
import { blobData, dataBlob, decodeRecord, encodeRecord, type AccountRecord } from './accountData'
import type { Entry, StickerPlacement } from './model'

const version = 4
const maxSize = 100 * 1024 * 1024
const uuid = /^[a-z0-9]{8}-(?:[a-z0-9]{4}-){3}[a-z0-9]{12}$/i
const formats = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']
const safeKey = /^(?:day:\d{4}-\d{2}-\d{2}|(?:draft|note|revisions|sticker):[a-z0-9-]{1,80}|setting:(?:english|memories|habits|goal|sleepGoal|stepGoal|pushupGoal|avatar|stickers)|sync-conflict:[\w:.+-]{1,175})$/
const fail = () => { throw new Error('Tệp ZIP sai định dạng hoặc dùng phiên bản chưa hỗ trợ.') }

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function date(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && validStamp(value)
}

function validStamp(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
}

function validText(item: Record<string, unknown>) {
  return typeof item.title === 'string' && item.title.length <= 150 &&
    typeof item.body === 'string' && item.body.length <= 50000
}

function validGallery(value: unknown) {
  return value == null || Array.isArray(value) && value.length < maxPhotos && value.every(path => typeof path === 'string')
}

function validPlacements(value: unknown): boolean {
  return value === undefined || value === null || Array.isArray(value) && value.length <= 8 && value.every(item =>
    object(item) && typeof item.id === 'string' && uuid.test(item.id) && typeof item.image === 'string' &&
    typeof item.x === 'number' && item.x >= 0 && item.x <= 100 &&
    typeof item.y === 'number' && item.y >= 0 && item.y <= 100 &&
    typeof item.size === 'number' && item.size >= 10 && item.size <= 50)
}

function validAmount(value: unknown, max: number) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= max
}

function validPayload(key: string, value: unknown): boolean {
  if (value === null) return true
  if (key.startsWith('sticker:')) return object(value) && typeof value.id === 'string' && uuid.test(value.id) && key === 'sticker:' + value.id && typeof value.name === 'string' && value.name.length <= 60 && typeof value.image === 'string'
  if (key.startsWith('draft:')) return object(value) && validText(value) && validPlacements(value.sticker_placements) && validGallery(value.extra_images) && (value.image === null || typeof value.image === 'string')
  if (key.startsWith('day:')) return object(value) &&
    (value.pushupSets === undefined || Array.isArray(value.pushupSets) && value.pushupSets.length <= 1000 &&
      value.pushupSets.every(count => validAmount(count, 10000))) &&
    (value.expenses === undefined || Array.isArray(value.expenses) && value.expenses.every(item =>
      object(item) && typeof item.id === 'string' && uuid.test(item.id) && validAmount(item.amount, 1_000_000_000) &&
      typeof item.note === 'string' && item.note.length <= 120 && typeof item.category === 'string' && item.category.length <= 40)) &&
    (value.done === undefined || Array.isArray(value.done) && value.done.every(item => typeof item === 'string')) &&
    (value.mood === undefined || Number.isInteger(value.mood) && Number(value.mood) >= 0 && Number(value.mood) <= 4)
  if (key.startsWith('note:')) return object(value) && typeof value.id === 'string' && typeof value.text === 'string' && date(value.day)
  if (key.startsWith('revisions:')) return Array.isArray(value) && value.length <= 20 &&
    value.every(item => object(item) && validText(item) && validStamp(item.updated_at))
  if (key.startsWith('sync-conflict:')) return object(value) && typeof value.record_key === 'string' &&
    safeKey.test(value.record_key) && !value.record_key.startsWith('sync-conflict:') &&
    validStamp(value.updated_at) && validPayload(value.record_key, value.payload)
  if (key === 'setting:avatar') return typeof value === 'string'
  if (key === 'setting:stickers') return object(value) && Object.values(value).every(item => typeof item === 'string')
  if (key === 'setting:habits') return Array.isArray(value) && value.every(item => object(item) && typeof item.id === 'string' &&
    typeof item.label === 'string' && (item.weekdays === undefined || Array.isArray(item.weekdays)))
  if (key === 'setting:memories') return Array.isArray(value) && value.every(item => object(item) && typeof item.id === 'string' &&
    typeof item.title === 'string' && typeof item.body === 'string' && date(item.created))
  if (key === 'setting:english') return object(value) &&
    Array.isArray(value.words) && value.words.every(word => object(word) && typeof word.term === 'string' && date(word.due)) &&
    Array.isArray(value.translations) && value.translations.every(item => object(item) && typeof item.text === 'string')
  return typeof value === 'number' && Number.isFinite(value)
}

async function packImage(value: string, folder: string, files: Unzipped, load: (path: string) => Promise<Blob>) {
  const blob = value.startsWith('data:') ? dataBlob(value) : await load(value)
  const extension = blob.type.split('/')[1]
  if (!formats.includes(blob.type) || blob.size > 5 * 1024 * 1024) fail()
  const path = folder + '/' + crypto.randomUUID() + '.' + extension
  files[path] = new Uint8Array(await blob.arrayBuffer())
  return path
}

async function mapPlacements(placements: StickerPlacement[], map: (value: string, folder: string) => Promise<string>) {
  return Promise.all(placements.map(async item => ({ ...item, image: await map(item.image, 'stickers') })))
}

async function mapImages(record: AccountRecord, map: (value: string, folder: string) => Promise<string>): Promise<AccountRecord> {
  const payload = record.payload
  if (record.record_key === 'setting:avatar' && typeof payload === 'string' && payload)
    return { ...record, payload: await map(payload, 'stickers') }
  if (record.record_key === 'setting:stickers' && object(payload))
    return { ...record, payload: Object.fromEntries(await Promise.all(Object.entries(payload).map(async ([key, value]) =>
      [key, typeof value === 'string' && (value.startsWith('data:') || value.startsWith('stickers/')) ? await map(value, 'stickers') : value]))) }
  if (record.record_key.startsWith('sticker:') && object(payload) && typeof payload.image === 'string')
    return { ...record, payload: { ...payload, image: await map(payload.image, 'stickers') } }
  if (record.record_key.startsWith('draft:') && object(payload))
    return { ...record, payload: { ...payload,
      image: typeof payload.image === 'string' && payload.image ? await map(payload.image, 'images') : payload.image,
      ...(Array.isArray(payload.extra_images) ? { extra_images: await Promise.all(payload.extra_images.map(path => map(path, 'images'))) } : {}),
      ...(Array.isArray(payload.sticker_placements) ? { sticker_placements: await mapPlacements(payload.sticker_placements, map) } : {}),
    } }
  if (record.record_key.startsWith('sync-conflict:') && object(payload))
    return { ...record, payload: await mapImages(payload as AccountRecord, map) }
  return record
}

export async function createArchive(entries: Entry[], records: AccountRecord[], load: (path: string) => Promise<Blob>) {
  const files: Unzipped = {}
  const map = (value: string, folder: string) => packImage(value, folder, files, load)
  const packedEntries: Entry[] = []
  for (const entry of entries) packedEntries.push({ ...entry, image: entry.image ? await map(entry.image, 'images') : null,
    ...(entry.extra_images ? { extra_images: await Promise.all(entry.extra_images.map(path => map(path, 'images'))) } : {}),
    ...(entry.sticker_placements ? { sticker_placements: await mapPlacements(entry.sticker_placements, map) } : {}) })
  const packedRecords: AccountRecord[] = []
  for (const record of records) packedRecords.push(await mapImages(await encodeRecord(record), map))
  files['archive.json'] = strToU8(JSON.stringify({ format: 'the-archive', version, entries: packedEntries, records: packedRecords }))
  if (Object.values(files).reduce((total, file) => total + file.length, 0) > maxSize)
    throw new Error('Bản sao lưu vượt quá 100 MB.')
  return zipSync(files, { level: 0 })
}

export async function openArchive(file: Blob) {
  if (file.size > maxSize) throw new Error('Tệp vượt quá 100 MB.')
  let size = 0
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter(info) {
    size += info.originalSize
    if (size > maxSize) throw new Error('Dữ liệu giải nén vượt quá 100 MB.')
    return info.name === 'archive.json' || /^(?:images|stickers)\/[a-z0-9-]+\.(?:jpeg|png|webp|avif)$/i.test(info.name)
  } })
  const manifest: unknown = JSON.parse(strFromU8(files['archive.json'] ?? new Uint8Array()))
  if (!object(manifest) || manifest.format !== 'the-archive' || (manifest.version !== version && manifest.version !== 3 && manifest.version !== 2) ||
    !Array.isArray(manifest.entries) || !Array.isArray(manifest.records)) return fail()
  async function unpack(path: string, folder: string) {
    const filename = new RegExp('^' + folder + '/[a-z0-9-]+\\.(jpeg|png|webp|avif)$', 'i').exec(path)
    if (!filename || !Object.hasOwn(files, path) || files[path].length > 5 * 1024 * 1024) return fail()
    return blobData(new Blob([files[path].slice().buffer], { type: 'image/' + filename[1].toLowerCase() }))
  }
  const entries: Entry[] = []
  const ids = new Set<string>()
  for (const item of manifest.entries) {
    if (!object(item) || typeof item.id !== 'string' || !uuid.test(item.id) || !date(item.day) || !validText(item) || !validPlacements(item.sticker_placements) || !validGallery(item.extra_images) ||
      !validStamp(item.updated_at) || !(item.deleted_at === null || validStamp(item.deleted_at)) ||
      !(item.image === null || typeof item.image === 'string') || ids.has(item.id)) return fail()
    ids.add(item.id)
    entries.push({ id: item.id, day: item.day, title: item.title as string, body: item.body as string,
      updated_at: item.updated_at, deleted_at: item.deleted_at, image: item.image ? await unpack(item.image, 'images') : null,
      ...(Array.isArray(item.extra_images) ? { extra_images: await Promise.all(item.extra_images.map(path => unpack(path, 'images'))) } : {}),
      ...(Array.isArray(item.sticker_placements) ? { sticker_placements: await mapPlacements(item.sticker_placements, unpack) } : {}) })
  }
  const records: AccountRecord[] = []
  for (const item of manifest.records) {
    if (!object(item) || typeof item.record_key !== 'string' || !safeKey.test(item.record_key) ||
      !validStamp(item.updated_at) || !validPayload(item.record_key, item.payload)) return fail()
    records.push(await decodeRecord(await mapImages({ record_key: item.record_key, updated_at: item.updated_at, payload: item.payload }, unpack)))
  }
  return { entries, records }
}

export async function legacyId(item: unknown) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', strToU8(JSON.stringify(item))))
  const hex = Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('')
  return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-4' + hex.slice(13, 16) + '-a' + hex.slice(17, 20) + '-' + hex.slice(20, 32)
}
