import { createClient } from 'npm:@supabase/supabase-js@2'

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

Deno.serve(async request => {
  if (request.method !== 'POST') return response({ error: 'Method not allowed' }, 405)
  const secret = Deno.env.get('TRASH_CLEANUP_SECRET')
  if (!secret || request.headers.get('x-cleanup-secret') !== secret) return response({ error: 'Unauthorized' }, 401)
  const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: count, error: purgeError } = await client.rpc('purge_expired_entries')
  if (purgeError) {
    console.error('Expired entry cleanup failed', purgeError.code)
    return response({ error: 'Entry cleanup failed' }, 500)
  }
  const { data: rows, error: listError } = await client.rpc('removable_entry_images')
  if (listError) {
    console.error('Image queue failed', listError.code)
    return response({ error: 'Image queue failed' }, 500)
  }
  const paths: string[] = rows.map((row: { path: string }) => row.path)
  if (paths.length) {
    const { error } = await client.storage.from('entry-images').remove(paths)
    if (error) return response({ error: 'Storage removal failed; queued for retry' }, 502)
    const { error: ackError } = await client.from('entry_image_cleanup').delete().in('path', paths)
    if (ackError) return response({ error: 'Queue acknowledgement failed; queued for retry' }, 500)
  }
  return response({ entries: count, images: paths.length })
})
