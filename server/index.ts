/**
 * Local development server (Bun). Production runs the same handler as a Supabase Edge Function
 * (supabase/functions/api). Vite proxies /api to this port and strips the prefix.
 */
import { createHandler } from '../supabase/functions/_shared/router.ts'
import { fileStores } from '../supabase/functions/_shared/store-file.ts'

const PORT = Number(process.env.SHARES_PORT ?? 3001)
const handle = createHandler(fileStores(process.env.DATA_DIR ?? './data'))

Bun.serve({ port: PORT, hostname: '0.0.0.0', fetch: handle })

console.log(`api server listening on :${PORT}`)
