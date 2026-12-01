/** Postgres-backed stores for the Supabase Edge Function. Uses the service role; RLS blocks every other role. */
import { createClient } from '@supabase/supabase-js'
import { env } from './env.ts'
import { MEDIA_MAX_FILES, MEDIA_MAX_TOTAL, newShareId, type Stores } from './stores.ts'

export function supabaseStores(): Stores {
  const url = env('SUPABASE_URL')
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required')
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

  return {
    shares: {
      async create(ct) {
        for (let attempt = 0; attempt < 5; attempt++) {
          const id = newShareId()
          const { error } = await db.from('shares').insert({ id, ct })
          if (!error) return id
          if (error.code !== '23505') throw new Error(`share insert failed: ${error.message}`)
        }
        throw new Error('share id space exhausted')
      },
      async get(id) {
        const { data, error } = await db.from('shares').select('ct').eq('id', id).gt('expires_at', new Date().toISOString()).maybeSingle()
        if (error) throw new Error(`share read failed: ${error.message}`)
        return (data?.ct as string | undefined) ?? null
      },
    },
    backups: {
      async get(address) {
        const { data, error } = await db.from('backups').select('blob, rev, updated_at').eq('address', address).maybeSingle()
        if (error) throw new Error(`backup read failed: ${error.message}`)
        return data ? { blob: data.blob as string, rev: data.rev as number, updatedAt: data.updated_at as string } : null
      },
      async put(address, blob, expected) {
        const { data, error } = await db.rpc('backup_put', { p_address: address, p_blob: blob, p_expected: expected })
        if (error) throw new Error(`backup write failed: ${error.message}`)
        const row = (Array.isArray(data) ? data[0] : data) as { r_ok: boolean; r_rev: number }
        return { ok: row.r_ok, rev: row.r_rev }
      },
      async del(address) {
        const { error } = await db.from('backups').delete().eq('address', address)
        if (error) throw new Error(`backup delete failed: ${error.message}`)
      },
    },
    media: {
      async list(address) {
        const { data, error } = await db.from('media_objects').select('doc_id, size').eq('address', address)
        if (error) throw new Error(`media list failed: ${error.message}`)
        return (data ?? []).map((r) => ({ docId: r.doc_id as string, size: r.size as number }))
      },
      async get(address, docId) {
        const { data, error } = await db.storage.from('media').download(`u/${address}/${docId}`)
        if (error || !data) return null
        return new Uint8Array(await data.arrayBuffer())
      },
      async put(address, docId, bytes) {
        const { data, error } = await db.from('media_objects').select('doc_id, size').eq('address', address)
        if (error) throw new Error(`media quota check failed: ${error.message}`)
        const others = (data ?? []).filter((r) => r.doc_id !== docId)
        const total = others.reduce((sum, r) => sum + (r.size as number), 0)
        if (others.length + 1 > MEDIA_MAX_FILES || total + bytes.length > MEDIA_MAX_TOTAL) return 'quota'
        const up = await db.storage.from('media').upload(`u/${address}/${docId}`, bytes, { upsert: true, contentType: 'application/octet-stream' })
        if (up.error) throw new Error(`media upload failed: ${up.error.message}`)
        const row = await db.from('media_objects').upsert({ address, doc_id: docId, size: bytes.length })
        if (row.error) throw new Error(`media row failed: ${row.error.message}`)
        return 'ok'
      },
      async del(address, docId) {
        await db.storage.from('media').remove([`u/${address}/${docId}`])
        await db.from('media_objects').delete().eq('address', address).eq('doc_id', docId)
      },
      async delAll(address) {
        const { data } = await db.from('media_objects').select('doc_id').eq('address', address)
        const paths = (data ?? []).map((r) => `u/${address}/${r.doc_id as string}`)
        for (let i = 0; i < paths.length; i += 100) await db.storage.from('media').remove(paths.slice(i, i + 100))
        await db.from('media_objects').delete().eq('address', address)
      },
      async publicCreate(bytes) {
        // Clear a few expired covers first so the bucket does not grow without bound.
        const { data: old } = await db.from('public_media').select('id').lt('expires_at', new Date().toISOString()).limit(20)
        if (old?.length) {
          await db.storage.from('media').remove(old.map((r) => `p/${r.id as string}`))
          await db.from('public_media').delete().in('id', old.map((r) => r.id as string))
        }
        for (let attempt = 0; attempt < 5; attempt++) {
          const id = newShareId()
          const row = await db.from('public_media').insert({ id, size: bytes.length })
          if (row.error) {
            if (row.error.code === '23505') continue
            throw new Error(`public media row failed: ${row.error.message}`)
          }
          const up = await db.storage.from('media').upload(`p/${id}`, bytes, { contentType: 'application/octet-stream' })
          if (up.error) {
            await db.from('public_media').delete().eq('id', id)
            throw new Error(`public media upload failed: ${up.error.message}`)
          }
          return id
        }
        throw new Error('public media id space exhausted')
      },
      async publicGet(id) {
        const { data } = await db.from('public_media').select('id').eq('id', id).gt('expires_at', new Date().toISOString()).maybeSingle()
        if (!data) return null
        const dl = await db.storage.from('media').download(`p/${id}`)
        if (dl.error || !dl.data) return null
        return new Uint8Array(await dl.data.arrayBuffer())
      },
    },
    limiter: {
      async limited(bucket, windowSeconds, max) {
        const { data, error } = await db.rpc('hit_rate_limit', { p_bucket: bucket, p_window: windowSeconds, p_max: max })
        if (error) return false // fail open: a rate-limit outage must not take the app down
        return data === true
      },
    },
  }
}
