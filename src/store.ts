import { openDB } from 'idb'
import { createClient } from '@supabase/supabase-js'
import type { Draft, Entry, EntryRevision, Tracker } from './model'

function configureSupabase() {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
  if (!url && !key) return { client: null, error: '' }
  if (!url || !key) {
    return { client: null, error: 'Cấu hình đăng nhập thiếu Project URL hoặc khóa Publishable của Supabase.' }
  }

  try {
    return { client: createClient(url, key), error: '' }
  } catch {
    return {
      client: null,
      error: 'Không khởi tạo được đăng nhập. Kiểm tra VITE_SUPABASE_URL là Project URL đầy đủ, dạng https://mã-dự-án.supabase.co, và VITE_SUPABASE_ANON_KEY là khóa Publishable hoặc anon.',
    }
  }
}

export const { client: supabase, error: supabaseConfigError } = configureSupabase()
export const localOwner = 'device'

let database: ReturnType<typeof openDB> | undefined
function db() {
  return database ??= openDB('the-archive', 1, { upgrade: value => { value.createObjectStore('records') } })
}
export async function read<T>(key: string): Promise<T | undefined> {
  return (await db()).get('records', key)
}
export async function write(key: string, value: unknown) {
  await (await db()).put('records', value, key)
}
export async function discard(key: string) {
  await (await db()).delete('records', key)
}
export function draftKey(owner: string, day: string, id?: string) {
  return owner + ':draft:' + (id ?? day)
}
export const loadDraft = (owner: string, day: string, id?: string) => read<Draft>(draftKey(owner, day, id))
export const loadTracker = (owner: string) => read<Tracker>(owner + ':tracker')

const entryFields = 'id, day, title, body, image, updated_at, deleted_at'
type PendingEntry = { entry: Entry; baseVersion: string | null }

async function recordsFor<T>(prefix: string): Promise<T[]> {
  return (await db()).getAll('records', IDBKeyRange.bound(prefix, prefix + '\uffff'))
}

const outboxPrefix = (owner: string) => owner + ':outbox:'
const cachedEntries = (owner: string) => owner + ':entry-cache'
const revisionKey = (owner: string, id: string) => owner + ':revisions:' + id
export const entryHistory = (owner: string, id: string) => read<EntryRevision[]>(revisionKey(owner, id))

async function rememberRevision(owner: string, entry: Entry, previous?: Entry) {
  if (!previous || (previous.title === entry.title && previous.body === entry.body)) return
  const tx = (await db()).transaction('records', 'readwrite')
  const key = revisionKey(owner, entry.id)
  const revisions: EntryRevision[] = (await tx.store.get(key)) ?? []
  await tx.store.put([
    { title: previous.title, body: previous.body, updated_at: previous.updated_at },
    ...revisions.filter(revision => revision.updated_at !== previous.updated_at),
  ].slice(0, 20), key)
  await tx.done
}


export async function hasPendingEntries(owner: string) {
  return (await recordsFor<PendingEntry>(outboxPrefix(owner))).length > 0
}

export async function entriesFor(owner: string): Promise<Entry[]> {
  let entries: Entry[]
  if (!supabase || owner === localOwner) {
    entries = await recordsFor<Entry>(owner + ':entry:')
  } else if (navigator.onLine) {
    entries = []
    const pageSize = 500
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await supabase.from('entries').select(entryFields)
        .eq('user_id', owner).order('id').range(offset, offset + pageSize - 1)
      if (error) throw error
      entries.push(...data)
      if (data.length < pageSize) break
    }
    await write(cachedEntries(owner), entries)
  } else {
    entries = (await read<Entry[]>(cachedEntries(owner))) ?? []
  }
  const merged = new Map(entries.map(entry => [entry.id, entry]))
  for (const { entry } of await recordsFor<PendingEntry>(outboxPrefix(owner))) merged.set(entry.id, entry)
  return [...merged.values()].sort((a, b) => b.updated_at.localeCompare(a.updated_at))
}

async function queueEntry(owner: string, entry: Entry, previous?: Entry) {
  const database = await db()
  const transaction = database.transaction('records', 'readwrite')
  const bucket = transaction.objectStore('records')
  const key = outboxPrefix(owner) + entry.id
  const pending: PendingEntry | undefined = await bucket.get(key)
  await bucket.put({ entry, baseVersion: pending ? pending.baseVersion : previous?.updated_at ?? null }, key)
  await transaction.done
  return entry
}

export async function syncEntries(owner: string) {
  if (!supabase || owner === localOwner || !navigator.onLine) return 0
  const client = supabase
  const flush = async () => {
    let conflicts = 0
    for (const pending of await recordsFor<PendingEntry>(outboxPrefix(owner))) {
      const { entry, baseVersion } = pending
      const { data: current, error } = await client.from('entries').select(entryFields).eq('user_id', owner).eq('id', entry.id).maybeSingle()
      if (error) throw error
      const matches = current?.updated_at && Date.parse(current.updated_at) === Date.parse(entry.updated_at)
      if (!matches) {
        const expected = baseVersion === null ? !current : !!current && Date.parse(current.updated_at) === Date.parse(baseVersion)
        if (expected) {
          await pushEntry(owner, entry, current ?? undefined)
        } else {
          conflicts++
          if (!entry.deleted_at) {
            const copyId = conflictId(entry.id, entry.updated_at)
            const { data: copy, error: lookupError } = await client.from('entries').select('id').eq('user_id', owner).eq('id', copyId).maybeSingle()
            if (lookupError) throw lookupError
            if (!copy) await pushEntry(owner, { ...entry, id: copyId, title: (entry.title || 'Không có tiêu đề').slice(0, 127) + ' (bản ngoại tuyến)' })
          }
        }
      }
      const database = await db()
      const tx = database.transaction('records', 'readwrite')
      const key = outboxPrefix(owner) + entry.id
      const newer: PendingEntry | undefined = await tx.store.get(key)
      if (newer?.entry.updated_at === entry.updated_at) await tx.store.delete(key)
      else if (newer) {
        const localVersionWasSaved = matches || (baseVersion === null ? !current : !!current && Date.parse(current.updated_at) === Date.parse(baseVersion))
        if (localVersionWasSaved) await tx.store.put({ ...newer, baseVersion: entry.updated_at }, key)
      }
      await tx.done
    }
    return conflicts
  }
  return 'locks' in navigator ? navigator.locks.request('the-archive-sync:' + owner, flush) : flush()
}

function conflictId(id: string, timestamp: string) {
  const suffix = Date.parse(timestamp).toString(16).padStart(12, '0')
  return id.slice(0, 24) + suffix
}

export async function saveEntry(owner: string, entry: Entry, previous?: Entry) {
  await rememberRevision(owner, entry, previous)
  if (!supabase || owner === localOwner) {
    await write(owner + ':entry:' + entry.id, entry)
    return entry
  }
  if (!navigator.onLine || await read(outboxPrefix(owner) + entry.id)) return queueEntry(owner, entry, previous)
  const result = await pushEntry(owner, entry, previous)
  const database = await db()
  const transaction = database.transaction('records', 'readwrite')
  const cached: Entry[] = (await transaction.store.get(cachedEntries(owner))) ?? []
  await transaction.store.put([result, ...cached.filter(value => value.id !== entry.id)], cachedEntries(owner))
  await transaction.done
  return result
}

export class EntryConflict extends Error {
  constructor() {
    super('Bài này đã thay đổi trên thiết bị khác. Nội dung đang sửa vẫn có thể lưu làm bản nháp.')
  }
}

async function pushEntry(owner: string, entry: Entry, previous?: Entry) {
  const client = supabase!
  const uploaded = entry.image?.startsWith('data:') ? owner + '/' + entry.id + '/' + crypto.randomUUID() : null
  if (uploaded && entry.image) {
    const blob = await (await fetch(entry.image)).blob()
    const { error } = await client.storage.from('entry-images').upload(uploaded, blob)
    if (error) throw error
  }
  const result = { ...entry, image: uploaded ?? entry.image }
  const row = { ...result, user_id: owner }
  const response = previous
    ? await client.from('entries').update(row).eq('id', entry.id).eq('user_id', owner).eq('updated_at', previous.updated_at).select('id').maybeSingle()
    : await client.from('entries').insert(row)
  if (response.error || (previous && !response.data)) {
    if (uploaded && response.status > 0) await client.storage.from('entry-images').remove([uploaded])
    if (!response.error || response.error.code === '23505') throw new EntryConflict()
    throw response.error
  }
  return result
}
export async function imageUrl(image: string) {
  if (image.startsWith('data:')) return image
  const { data, error } = await supabase!.storage.from('entry-images').createSignedUrl(image, 600)
  if (error) throw error
  return data.signedUrl
}
export function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      reject(new Error('Chọn ảnh JPEG, PNG, WebP hoặc AVIF tối đa 5 MB.'))
      return
    }
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Không thể đọc ảnh.'))
    reader.readAsDataURL(file)
  })
}
export async function clearOwner(owner: string) {
  const database = await db()
  await database.delete('records', IDBKeyRange.bound(owner + ':', owner + ':\uffff'))
}
