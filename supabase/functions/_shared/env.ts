/** Reads a setting from Deno (Supabase Edge Functions) or from process.env (Bun dev server). */
export function env(name: string): string | undefined {
  const g = globalThis as unknown as {
    Deno?: { env: { get(k: string): string | undefined } }
    process?: { env: Record<string, string | undefined> }
  }
  const v = g.Deno?.env.get(name) ?? g.process?.env[name]
  return v && v.length > 0 ? v : undefined
}

export const registryAddress = (): string | undefined => {
  const v = env('REGISTRY_ADDRESS') ?? env('VITE_REGISTRY_ADDRESS')
  return v && /^0x[0-9a-fA-F]{40}$/.test(v) ? v : undefined
}
