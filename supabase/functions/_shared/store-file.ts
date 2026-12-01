/** File-backed stores for local development (Bun). Production uses store-supabase.ts. */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { MEDIA_MAX_FILES, MEDIA_MAX_TOTAL, newShareId, type BackupRecord, type Stores } from './stores.ts'

function jsonFile<T>(file: string, fallback: T) {
  let data: T = fallback
  try {
    if (existsSync(file)) data = JSON.parse(readFileSync(file, 'utf8')) as T
  } catch {
    data = fallback
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  const save = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      try {
        mkdirSync(dirname(file), { recursive: true })
        const tmp = `${file}.tmp`
        writeFileSync(tmp, JSON.stringify(data))
        renameSync(tmp, file)
      } catch (e) {
        console.error('save failed', e)
      }
    }, 200)
  }
  return { get: () => data, save }
}

const DAY = 86_400_000

export function fileStores(dir = './data'): Stores {
  const shares = jsonFile<Record<string, { ct: string; createdAt: number }>>(`${dir}/shares.json`, {})
  const backups = jsonFile<Record<string, { blob: string; rev: number; updatedAt: number }>>(`${dir}/backups.json`, {})
  const hits = new Map<string, { n: number; reset: number }>()

  return {
    shares: {
      async create(ct) {
        const store = shares.get()
        const ids = Object.keys(store)
        if (ids.length >= 20000) {
          const oldest = ids.sort((a, b) => store[a].createdAt - store[b].createdAt).slice(0, ids.length - 19999)
          for (const k of oldest) delete store[k]
        }
        let id = newShareId()
        while (store[id]) id = newShareId()
        store[id] = { ct, createdAt: Date.now() }
        shares.save()
        return id
      },
      async get(id) {
        const rec = shares.get()[id]
        if (!rec) return null
        if (Date.now() - rec.createdAt > 180 * DAY) return null
        return rec.ct
      },
    },
    backups: {
      async get(address) {
        const r = backups.get()[address]
        return r ? ({ blob: r.blob, rev: r.rev, updatedAt: new Date(r.updatedAt).toISOString() } satisfies BackupRecord) : null
      },
      async put(address, blob, expected) {
        const store = backups.get()
        const cur = store[address]
        if (!cur) {
          if (expected !== 0) return { ok: false, rev: 0 }
          store[address] = { blob, rev: 1, updatedAt: Date.now() }
          backups.save()
          return { ok: true, rev: 1 }
        }
        if (cur.rev !== expected) return { ok: false, rev: cur.rev }
        store[address] = { blob, rev: cur.rev + 1, updatedAt: Date.now() }
        backups.save()
        return { ok: true, rev: cur.rev + 1 }
      },
      async del(address) {
        delete backups.get()[address]
        backups.save()
      },
    },
    media: {
      async list(address) {
        const d = `${dir}/media/u/${address}`
        if (!existsSync(d)) return []
        return readdirSync(d).map((docId) => ({ docId, size: statSync(`${d}/${docId}`).size }))
      },
      async get(address, docId) {
        const f = `${dir}/media/u/${address}/${docId}`
        return existsSync(f) ? new Uint8Array(readFileSync(f)) : null
      },
      async put(address, docId, bytes) {
        const d = `${dir}/media/u/${address}`
        mkdirSync(d, { recursive: true })
        const others = readdirSync(d).filter((n) => n !== docId)
        const total = others.reduce((sum, n) => sum + statSync(`${d}/${n}`).size, 0)
        if (others.length + 1 > MEDIA_MAX_FILES || total + bytes.length > MEDIA_MAX_TOTAL) return 'quota'
        writeFileSync(`${d}/${docId}`, bytes)
        return 'ok'
      },
      async del(address, docId) {
        const f = `${dir}/media/u/${address}/${docId}`
        if (existsSync(f)) unlinkSync(f)
      },
      async delAll(address) {
        rmSync(`${dir}/media/u/${address}`, { recursive: true, force: true })
      },
      async publicCreate(bytes) {
        const d = `${dir}/media/p`
        mkdirSync(d, { recursive: true })
        let id = newShareId()
        while (existsSync(`${d}/${id}`)) id = newShareId()
        writeFileSync(`${d}/${id}`, bytes)
        return id
      },
      async publicGet(id) {
        const f = `${dir}/media/p/${id}`
        if (!existsSync(f)) return null
        if (Date.now() - statSync(f).mtimeMs > 180 * DAY) return null
        return new Uint8Array(readFileSync(f))
      },
    },
    limiter: {
      async limited(bucket, windowSeconds, max) {
        const now = Date.now()
        const h = hits.get(bucket)
        if (!h || h.reset < now) {
          hits.set(bucket, { n: 1, reset: now + windowSeconds * 1000 })
          return false
        }
        h.n += 1
        return h.n > max
      },
    },
  }
}
