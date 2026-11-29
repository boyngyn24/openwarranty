import { createHandler } from '../_shared/router.ts'
import { supabaseStores } from '../_shared/store-supabase.ts'

declare const Deno: { serve(handler: (req: Request) => Response | Promise<Response>): void }

Deno.serve(createHandler(supabaseStores()))
