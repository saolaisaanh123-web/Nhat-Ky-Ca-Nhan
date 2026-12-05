import { stickerImagePattern } from './stickers'
import { openDB } from 'idb'
import { createClient } from '@supabase/supabase-js'
import { blobData, compareStamps, dataBlob, decodeRecord, encodeRecord, mergeBackupPayload, recordChanges, samePayload, trackerFromRecords, trackerRecords, type AccountRecord } from './accountData'
import { trashDays, type Draft, type Entry, type EntryRevision, type LibrarySticker, type Tracker } from './model'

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

const entryFields = 'id, day, title, body, image, updated_at, deleted_at, sticker_placements, extra_images'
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
    const cutoff = Date.now() - trashDays * 86400000
    const expired = entries.filter(entry => entry.deleted_at && Date.parse(entry.deleted_at) <= cutoff)
    for (const entry of expired) await eraseLocalEntry(owner, entry)
    entries = entries.filter(entry => !expired.includes(entry))
  } else if (navigator.onLine) {
    entries = []
    const pageSize = 500
    for (let offset = 0; ; offset += pageSize) {
      const { data, error, status } = await supabase.from('entries').select(entryFields)
        .eq('user_id', owner).order('id').range(offset, offset + pageSize - 1)
      if (error && status === 0) {
        entries = (await read<Entry[]>(cachedEntries(owner))) ?? []
        break
      }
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

async function eraseLocalEntry(owner: string, entry: Entry) {
  const tx = (await db()).transaction('records', 'readwrite')
  for (const key of [owner + ':entry:' + entry.id, outboxPrefix(owner) + entry.id,
    revisionKey(owner, entry.id), draftKey(owner, entry.day, entry.id),
    owner + ':account:draft:' + entry.id, owner + ':account-outbox:draft:' + entry.id]) {
    await tx.store.delete(key)
  }
  const cached: Entry[] | undefined = await tx.store.get(cachedEntries(owner))
  if (cached) await tx.store.put(cached.filter(item => item.id !== entry.id), cachedEntries(owner))
  await tx.done
}

export async function purgeEntry(owner: string, entry: Entry) {
  if (!entry.deleted_at) throw new Error('Chỉ có thể xóa vĩnh viễn bài trong thùng rác.')
  if (supabase && owner !== localOwner) {
    if (!navigator.onLine) throw new Error('Cần kết nối mạng để xóa vĩnh viễn bài trên tài khoản.')
    await syncEntries(owner)
    const { data, error } = await supabase.rpc('purge_trashed_entry', { target: entry.id, expected: entry.updated_at })
    if (error) throw new Error('Chưa thể xóa vĩnh viễn. Hãy thử lại.')
    if (!data) throw new Error('Bài đã thay đổi trên thiết bị khác. Tải lại trước khi xóa.')
  }
  await eraseLocalEntry(owner, entry)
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
      if (!current) {
        const { data: purged, error: lookup } = await client.from('purged_entries')
          .select('entry_id').eq('user_id', owner).eq('entry_id', entry.id).maybeSingle()
        if (lookup) throw lookup
        if (purged) { await eraseLocalEntry(owner, entry); continue }
      }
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
  let result: Entry
  try { result = await pushEntry(owner, entry, previous) }
  catch (reason) {
    if (reason instanceof EntryNetworkError || !navigator.onLine) return queueEntry(owner, entry, previous)
    throw reason
  }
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

class EntryNetworkError extends Error {}

async function pushEntry(owner: string, entry: Entry, previous?: Entry) {
  const client = supabase!
  const uploaded: string[] = []
  async function upload(image: string) {
    if (!image.startsWith('data:')) return image
    const path = owner + '/' + entry.id + '/' + crypto.randomUUID()
    const { error } = await client.storage.from('entry-images').upload(path, dataBlob(image))
    if (error) {
      if (error.name === 'StorageUnknownError' && 'originalError' in error && error.originalError instanceof TypeError) throw new EntryNetworkError()
      throw error
    }
    uploaded.push(path)
    return path
  }
  let result: Entry
  try {
    const image = entry.image ? await upload(entry.image) : null
    const extra_images: string[] = []
    for (const photo of entry.extra_images ?? []) extra_images.push(await upload(photo))
    result = { ...entry, image, ...(entry.extra_images != null ? { extra_images } : {}) }
  } catch (error) {
    if (uploaded.length) await client.storage.from('entry-images').remove(uploaded).catch(() => {})
    throw error
  }
  const row = { ...result, user_id: owner }
  const response = previous
    ? await client.from('entries').update(row).eq('id', entry.id).eq('user_id', owner).eq('updated_at', previous.updated_at).select('id').maybeSingle()
    : await client.from('entries').insert(row)
  if (response.error || (previous && !response.data)) {
    if (uploaded.length && response.status > 0) await client.storage.from('entry-images').remove(uploaded).catch(() => {})
    if (response.status === 0) throw new EntryNetworkError()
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

const accountPrefix = (owner: string) => owner + ':account:'
const pendingAccountPrefix = (owner: string) => owner + ':account-outbox:'
const importedAccountKey = (owner: string) => owner + ':account-initialized'
const legacyStamp = '1970-01-01T00:00:00.000Z'
type PendingAccountRecord = AccountRecord & { baseStamp?: string | null }

export async function initializeAccount(owner: string) {
  if (!supabase || owner === localOwner) return
  const transaction = (await db()).transaction('records', 'readwrite')
  const bucket = transaction.store
  if (await bucket.get(importedAccountKey(owner))) { await transaction.done; return }
  const tracker: Tracker | undefined = await bucket.get(owner + ':tracker')
  const drafts = owner + ':draft:'
  const records = tracker ? trackerRecords(tracker) : []
  for await (const cursor of bucket.iterate(IDBKeyRange.bound(drafts, drafts + '\uffff'))) {
    records.push({ record_key: 'draft:' + String(cursor.key).slice(drafts.length), payload: cursor.value, updated_at: legacyStamp })
  }
  for (const record of records) {
    await bucket.put(record, accountPrefix(owner) + record.record_key)
    await bucket.put(record, pendingAccountPrefix(owner) + record.record_key)
  }
  await bucket.put(true, importedAccountKey(owner))
  await transaction.done
}

export async function saveTrackerData(owner: string, previous: Tracker, next: Tracker) {
  if (!supabase || owner === localOwner) return write(owner + ':tracker', next)
  await initializeAccount(owner)
  const tx = (await db()).transaction('records', 'readwrite')
  for (const record of recordChanges(previous, next, new Date().toISOString())) {
    const key = accountPrefix(owner) + record.record_key
    const old: AccountRecord | undefined = await tx.store.get(key)
    if (old && compareStamps(record.updated_at, old.updated_at) <= 0)
      record.updated_at = new Date(Date.parse(old.updated_at) + 1).toISOString()
    await tx.store.put(record, key)
    const pendingKey = pendingAccountPrefix(owner) + record.record_key
    const pending: PendingAccountRecord | undefined = await tx.store.get(pendingKey)
    await tx.store.put({ ...record, baseStamp: pending ? pending.baseStamp : old?.updated_at ?? null }, pendingKey)
  }
  const prefix = accountPrefix(owner)
  const materialized = trackerFromRecords(await tx.store.getAll(IDBKeyRange.bound(prefix, prefix + '\uffff')))
  await tx.store.put(materialized, owner + ':tracker')
  await tx.done
}

export async function saveDraftData(owner: string, day: string, id: string | undefined, payload: Draft | null) {
  const key = draftKey(owner, day, id)
  if (!supabase || owner === localOwner) return payload ? write(key, payload) : discard(key)
  await initializeAccount(owner)
  const record_key = 'draft:' + (id ?? day)
  const tx = (await db()).transaction('records', 'readwrite')
  const accountKey = accountPrefix(owner) + record_key
  const previous: AccountRecord | undefined = await tx.store.get(accountKey)
  const record = { record_key, payload, updated_at: new Date(Math.max(Date.now(), previous ? Date.parse(previous.updated_at) + 1 : 0)).toISOString() }
  await tx.store.put(record, accountKey)
  const pendingKey = pendingAccountPrefix(owner) + record_key
  const pending: PendingAccountRecord | undefined = await tx.store.get(pendingKey)
  await tx.store.put({ ...record, baseStamp: pending ? pending.baseStamp : previous?.updated_at ?? null }, pendingKey)
  if (payload) await tx.store.put(payload, key)
  else await tx.store.delete(key)
  await tx.done
}

export async function pendingAccountData(owner: string) {
  return (await recordsFor<AccountRecord>(pendingAccountPrefix(owner))).length > 0
}

function validRecordKey(key: string) {
  return /^(setting:[A-Za-z][A-Za-z0-9_]{0,63}|day:\d{4}-\d{2}-\d{2}|(?:draft|note|sticker):[a-z0-9-]{1,80})$/.test(key)
}

async function uploadStickerRecord(owner: string, record: AccountRecord) {
  if (!record.record_key.startsWith('sticker:') || !record.payload) return encodeRecord(record)
  const sticker = record.payload as LibrarySticker
  if (!stickerImagePattern.test(sticker.image)) throw new Error('Ảnh sticker không hợp lệ.')
  const blob = dataBlob(sticker.image)
  const hash = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  const fingerprint = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('')
  const path = owner + '/' + sticker.id + '/' + fingerprint
  const key = owner + ':sticker-cache:' + path
  if (!(await read(key))) {
    const { error } = await supabase!.storage.from('journal-stickers').upload(path, blob, { upsert: true })
    if (error) throw error
    await write(key, sticker.image)
  }
  return { ...record, payload: { ...sticker, image: path } }
}

async function readStickerRecord(owner: string, record: AccountRecord) {
  if (!record.record_key.startsWith('sticker:') || !record.payload) return decodeRecord(record)
  const sticker = record.payload as LibrarySticker
  const path = sticker.image
  if (!path.startsWith(owner + '/')) throw new Error('Đường dẫn sticker không hợp lệ.')
  const key = owner + ':sticker-cache:' + path
  let image = await read<string>(key)
  if (!image) {
    const { data, error } = await supabase!.storage.from('journal-stickers').download(path)
    if (error) throw error
    image = await blobData(data)
    if (!stickerImagePattern.test(image)) throw new Error('Ảnh sticker không hợp lệ.')
    await write(key, image)
  }
  return { ...record, payload: { ...sticker, image } }
}

export async function syncAccount(owner: string) {
  if (!supabase || owner === localOwner) return 0
  await initializeAccount(owner)
  if (!navigator.onLine) return 0
  const client = supabase
  const sync = async () => {
    let conflicts = 0
    const sent = await recordsFor<PendingAccountRecord>(pendingAccountPrefix(owner))
    for (const record of sent) {
      if (!validRecordKey(record.record_key)) continue
      const remoteBefore = await client.from('account_records').select('record_key,payload,updated_at')
        .eq('user_id', owner).eq('record_key', record.record_key).maybeSingle()
      if (remoteBefore.error) throw remoteBefore.error
      const serverCopy = remoteBefore.data as AccountRecord | null
      const { payload } = await uploadStickerRecord(owner, record)
      const { data, error } = await client.rpc('merge_account_record', {
        key: record.record_key, value: payload, stamp: record.updated_at,
      }).single()
      if (error) throw error
      const returned = data as AccountRecord
      const winner = await readStickerRecord(owner, returned)
      const winnerDiffers = compareStamps(winner.updated_at, record.updated_at) !== 0 ||
        !samePayload(payload, returned.payload)
      const serverLost = serverCopy && compareStamps(winner.updated_at, serverCopy.updated_at) > 0 &&
        (!record.baseStamp || compareStamps(serverCopy.updated_at, record.baseStamp) > 0)
      const prior = serverLost ? await readStickerRecord(owner, serverCopy) : null
      const tx = (await db()).transaction('records', 'readwrite')
      const outboxKey = pendingAccountPrefix(owner) + record.record_key
      const pending: PendingAccountRecord | undefined = await tx.store.get(outboxKey)
      if (prior) {
        conflicts++
        await tx.store.put(prior, owner + ':sync-conflict:' + prior.record_key + ':' + prior.updated_at)
      }
      if (pending?.updated_at === record.updated_at) {
        if (winnerDiffers) {
          conflicts++
          await tx.store.put(record, owner + ':sync-conflict:' + record.record_key + ':' + record.updated_at)
        }
        await tx.store.put(winner, accountPrefix(owner) + winner.record_key)
        await tx.store.delete(outboxKey)
      } else if (pending && !winnerDiffers) {
        await tx.store.put({ ...pending, baseStamp: winner.updated_at }, outboxKey)
      }
      await tx.done
    }
    const received: AccountRecord[] = []
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await client.from('account_records').select('record_key,payload,updated_at')
        .eq('user_id', owner).order('record_key').range(offset, offset + 99)
      if (error) throw error
      for (const record of data) if (validRecordKey(record.record_key)) received.push(await readStickerRecord(owner, record))
      if (data.length < 100) break
    }
    const tx = (await db()).transaction('records', 'readwrite')
    const prefix = accountPrefix(owner)
    for (const remote of received) {
      const key = prefix + remote.record_key
      const local: AccountRecord | undefined = await tx.store.get(key)
      if (!local || compareStamps(remote.updated_at, local.updated_at) > 0) {
        if (local && local.payload !== null) {
          conflicts++
          await tx.store.put(local, owner + ':sync-conflict:' + local.record_key + ':' + local.updated_at)
        }
        await tx.store.put(remote, key)
      }
    }
    const records: AccountRecord[] = await tx.store.getAll(IDBKeyRange.bound(prefix, prefix + '\uffff'))
    for (const record of records) {
      if (!record.record_key.startsWith('draft:')) continue
      const draft = owner + ':' + record.record_key
      if (record.payload === null) await tx.store.delete(draft)
      else await tx.store.put(record.payload, draft)
    }
    await tx.store.put(trackerFromRecords(records), owner + ':tracker')
    await tx.done
    return conflicts
  }
  return 'locks' in navigator ? navigator.locks.request('the-archive-account:' + owner, sync) : sync()
}

export async function accountBackup(owner: string) {
  await initializeAccount(owner)
  const bucket = (await db()).transaction('records').store
  const records: AccountRecord[] = []
  const cloud = supabase && owner !== localOwner
  if (!cloud) {
    const tracker: Tracker | undefined = await bucket.get(owner + ':tracker')
    if (tracker) records.push(...trackerRecords(tracker))
  }
  for (const prefix of [cloud ? accountPrefix(owner) : owner + ':draft:', owner + ':sync-conflict:', owner + ':revisions:']) {
    for await (const cursor of bucket.iterate(IDBKeyRange.bound(prefix, prefix + '\uffff'))) {
      if (prefix === accountPrefix(owner)) records.push(cursor.value)
      else {
        const record_key = String(cursor.key).slice(owner.length + 1)
        records.push({ record_key, payload: cursor.value, updated_at: legacyStamp })
      }
    }
  }
  return records
}

export async function importAccountBackup(owner: string, records: AccountRecord[]) {
  await initializeAccount(owner)
  const tx = (await db()).transaction('records', 'readwrite')
  const cloud = supabase && owner !== localOwner
  const prefix = accountPrefix(owner)
  const trackerBefore: Tracker | undefined = await tx.store.get(owner + ':tracker')
  const known: AccountRecord[] = cloud
    ? await tx.store.getAll(IDBKeyRange.bound(prefix, prefix + '\uffff'))
    : trackerBefore ? trackerRecords(trackerBefore) : []
  const merged = new Map(known.map(record => [record.record_key, record]))
  for (const record of records) {
    if (record.record_key.startsWith('revisions:') || record.record_key.startsWith('sync-conflict:')) {
      const key = owner + ':' + record.record_key
      if (!(await tx.store.get(key))) await tx.store.put(record.payload, key)
      continue
    }
    if (!validRecordKey(record.record_key)) continue
    let restored = record
    const current = merged.get(record.record_key)
    if (current) {
      const payload = mergeBackupPayload(record, current)
      if (payload === current.payload) continue
      restored = { ...record, payload, updated_at: new Date(Math.max(Date.now(), Date.parse(current.updated_at) + 1)).toISOString() }
    }
    if (record.record_key.startsWith('draft:')) {
      const key = owner + ':' + record.record_key
      if (await tx.store.get(key)) continue
      if (record.payload !== null) await tx.store.put(record.payload, key)
    }
    merged.set(record.record_key, restored)
    if (cloud) {
      await tx.store.put(restored, prefix + record.record_key)
      const pendingKey = pendingAccountPrefix(owner) + record.record_key
      const pending: PendingAccountRecord | undefined = await tx.store.get(pendingKey)
      await tx.store.put({ ...restored, baseStamp: pending ? pending.baseStamp : current?.updated_at ?? null }, pendingKey)
    }
  }
  const tracker = trackerFromRecords([...merged.values()])
  await tx.store.put(tracker, owner + ':tracker')
  await tx.done
  return tracker
}
