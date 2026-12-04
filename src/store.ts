import { openDB } from 'idb'
import { createClient } from '@supabase/supabase-js'
import type { Draft, Entry, Tracker } from './model'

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

export async function entriesFor(owner: string): Promise<Entry[]> {
  if (!supabase || owner === localOwner) {
    const database = await db()
    const range = IDBKeyRange.bound(owner + ':entry:', owner + ':entry:\uffff')
    const entries: Entry[] = await database.getAll('records', range)
    return entries.sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  }
  const { data, error } = await supabase.from('entries').select('id, day, title, body, image, updated_at, deleted_at').eq('user_id', owner).order('updated_at', { ascending: false })
  if (error) throw error
  return data
}
export async function saveEntry(owner: string, entry: Entry, previous?: Entry) {
  if (!supabase || owner === localOwner) {
    await write(owner + ':entry:' + entry.id, entry)
    return entry
  }
  const uploaded = entry.image?.startsWith('data:') ? owner + '/' + entry.id + '/' + crypto.randomUUID() : null
  if (uploaded && entry.image) {
    const blob = await (await fetch(entry.image)).blob()
    const { error } = await supabase.storage.from('entry-images').upload(uploaded, blob)
    if (error) throw error
  }
  const result = { ...entry, image: uploaded ?? entry.image }
  const { error } = await supabase.from('entries').upsert({ ...result, user_id: owner })
  if (error) {
    if (uploaded) await supabase.storage.from('entry-images').remove([uploaded])
    throw error
  }
  if (previous?.image && previous.image !== result.image) await supabase.storage.from('entry-images').remove([previous.image])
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
