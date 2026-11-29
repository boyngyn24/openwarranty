/** Postgres-backed stores for the Supabase Edge Function. Uses the service role; RLS blocks every other role. */
import { createClient } from '@supabase/supabase-js'
import { env } from './env.ts'
import { newShareId, type Stores } from './stores.ts'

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
    limiter: {
      async limited(bucket, windowSeconds, max) {
        const { data, error } = await db.rpc('hit_rate_limit', { p_bucket: bucket, p_window: windowSeconds, p_max: max })
        if (error) return false // fail open: a rate-limit outage must not take the app down
        return data === true
      },
    },
  }
}
