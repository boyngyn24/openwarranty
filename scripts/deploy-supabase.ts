/**
 * Applies the SQL migrations, sets the function secrets and deploys the `api` Edge Function.
 *   bun run scripts/deploy-supabase.ts [migrate|secrets|function|all]
 *
 * Reads SUPABASE_ACCESS_TOKEN and VITE_SUPABASE_URL from .env. Secret values are never printed.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const TOKEN = process.env.SUPABASE_ACCESS_TOKEN
const URL_ENV = process.env.VITE_SUPABASE_URL
if (!TOKEN || !URL_ENV) {
  console.error('SUPABASE_ACCESS_TOKEN and VITE_SUPABASE_URL must be set in .env')
  process.exit(1)
}
const REF = new URL(URL_ENV).hostname.split('.')[0]
const MGMT = `https://api.supabase.com/v1/projects/${REF}`
const auth = { Authorization: `Bearer ${TOKEN}` }
const step = process.argv[2] ?? 'all'

async function migrate() {
  const dir = 'supabase/migrations'
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.sql')).sort()) {
    const query = readFileSync(join(dir, f), 'utf8')
    const res = await fetch(`${MGMT}/database/query`, {
      method: 'POST',
      headers: { ...auth, 'content-type': 'application/json' },
      body: JSON.stringify({ query }),
    })
    console.log(`migration ${f}: HTTP ${res.status}${res.ok ? '' : ' ' + (await res.text()).slice(0, 300)}`)
    if (!res.ok) process.exit(1)
  }
}

async function secrets() {
  const wanted: Record<string, string | undefined> = {
    CIRCLE_API_KEY: process.env.CIRCLE_API_KEY,
    BACKUP_HMAC_SECRET: process.env.BACKUP_HMAC_SECRET,
    ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,
    REGISTRY_ADDRESS: process.env.VITE_REGISTRY_ADDRESS,
  }
  // Optional Ask AI provider credentials and routing preferences. Values remain server-side.
  const optional: Record<string, string | undefined> = {
    AI_DEFAULT_PROVIDER: process.env.AI_DEFAULT_PROVIDER,
    AI_API_KEY: process.env.AI_API_KEY,
    AI_BASE_URL: process.env.AI_BASE_URL,
    AI_MODEL: process.env.AI_MODEL,
    AI_MODELS: process.env.AI_MODELS,
    GROQ_API_KEY: process.env.GROQ_API_KEY,
    GROQ_MODEL: process.env.GROQ_MODEL,
    GROQ_MODELS: process.env.GROQ_MODELS,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL,
    GEMINI_MODELS: process.env.GEMINI_MODELS,
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
    OPENROUTER_MODEL: process.env.OPENROUTER_MODEL,
    OPENROUTER_MODELS: process.env.OPENROUTER_MODELS,
    CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN,
    CLOUDFLARE_ACCOUNT_ID: process.env.CLOUDFLARE_ACCOUNT_ID,
    CLOUDFLARE_MODEL: process.env.CLOUDFLARE_MODEL,
    CLOUDFLARE_MODELS: process.env.CLOUDFLARE_MODELS,
  }
  const body = Object.entries({ ...wanted, ...optional })
    .filter(([, v]) => Boolean(v))
    .map(([name, value]) => ({ name, value }))
  const missing = Object.entries(wanted).filter(([, v]) => !v).map(([k]) => k)
  const res = await fetch(`${MGMT}/secrets`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify(body) })
  console.log(`secrets set: ${body.map((s) => s.name).join(', ')} -> HTTP ${res.status}${res.ok ? '' : ' ' + (await res.text()).slice(0, 300)}`)
  if (missing.length) console.log(`not set (missing locally): ${missing.join(', ')}`)
  if (!res.ok) process.exit(1)
}

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listFiles(join(dir, e.name)) : [join(dir, e.name)]))
}

async function deployFunction() {
  const root = 'supabase/functions'
  const form = new FormData()
  form.set(
    'metadata',
    JSON.stringify({ name: 'api', entrypoint_path: 'api/index.ts', import_map_path: 'deno.json', verify_jwt: false }),
  )
  for (const file of listFiles(root)) {
    const rel = relative(root, file)
    form.append('file', new Blob([readFileSync(file)], { type: 'application/typescript' }), rel)
  }
  const res = await fetch(`${MGMT}/functions/deploy?slug=api`, { method: 'POST', headers: auth, body: form })
  const text = await res.text()
  console.log(`function deploy: HTTP ${res.status} ${text.slice(0, 300)}`)
  if (!res.ok) process.exit(1)
}

if (step === 'migrate' || step === 'all') await migrate()
if (step === 'secrets' || step === 'all') await secrets()
if (step === 'function' || step === 'all') await deployFunction()
if (step === 'all' || step === 'function') {
  const base = `${URL_ENV.replace(/\/$/, '')}/functions/v1/api`
  await new Promise((r) => setTimeout(r, 4000))
  const h = await fetch(`${base}/health`).catch(() => null)
  console.log(`health ${base}/health -> ${h ? h.status : 'unreachable'}`)
}
