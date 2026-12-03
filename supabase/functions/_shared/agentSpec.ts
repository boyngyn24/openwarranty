/**
 * The tools the in-app agent may call. The server sends only these to the model, and the browser
 * re-checks every call against this list before it runs. `risk` decides what the app asks of the user:
 *  - read: runs at once, only reads the signed-in wallet's records or public chain data
 *  - write: changes the records on this device, so the user must confirm
 *  - tx: sends a transaction to Arc, so the user must confirm and then approve in the wallet
 */
export type ToolRisk = 'read' | 'write' | 'tx'

export interface ToolSpec {
  name: string
  description: string
  risk: ToolRisk
  parameters: Record<string, unknown>
}

const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: 'object', properties, ...(required.length ? { required } : {}) })
const str = (description?: string) => (description ? { type: 'string', description } : { type: 'string' })
const product = str('Device id or name')
const date = str('YYYY-MM-DD')
const currency = { type: 'string', enum: ['VND', 'USD', 'EUR'] }

export const AGENT_TOOLS: ToolSpec[] = [
  { name: 'get_wallet', risk: 'read', description: 'Signed-in wallet: sign-in method, address, USDC balance on Arc, devices, events it anchored.', parameters: obj({}) },
  { name: 'get_overview', risk: 'read', description: 'Statistics: warranty status counts, events by anchor status, repairs, spending, categories.', parameters: obj({}) },
  { name: 'list_products', risk: 'read', description: 'All devices with id, warranty status and end date, repairs, anchored/waiting/failed events.', parameters: obj({}) },
  { name: 'get_product', risk: 'read', description: 'One device in detail: purchase, warranty, repairs, every event with anchor status.', parameters: obj({ product }, ['product']) },
  { name: 'get_registry_stats', risk: 'read', description: 'Public registry numbers on Arc: events, products, wallets, this wallet share.', parameters: obj({}) },
  { name: 'search_help', risk: 'read', description: 'Search the app docs.', parameters: obj({ query: str() }, ['query']) },
  { name: 'verify_events', risk: 'read', description: 'Check events against the Arc registry. Omit product for all devices.', parameters: obj({ product }) },
  { name: 'navigate', risk: 'read', description: 'Open a page.', parameters: obj({ page: { type: 'string', enum: ['overview', 'products', 'warranties', 'repairs', 'passports', 'verify', 'analysis', 'flow', 'docs', 'settings', 'new-product'] }, product }, ['page']) },
  { name: 'set_language', risk: 'read', description: 'Switch app language.', parameters: obj({ lang: { type: 'string', enum: ['vi', 'en'] } }, ['lang']) },
  { name: 'set_theme', risk: 'read', description: 'Switch dark or light theme.', parameters: obj({ theme: { type: 'string', enum: ['dark', 'light'] } }, ['theme']) },
  {
    name: 'add_product',
    risk: 'write',
    description: 'Register a device. Needs name and category.',
    parameters: obj(
      {
        name: str(),
        category: { type: 'string', enum: ['smartphone', 'tablet', 'laptop', 'camera', 'smartwatch', 'wearable', 'audio', 'console', 'accessory'] },
        brand: str(),
        model: str(),
        purchaseDate: date,
        seller: str(),
        price: str('digits only'),
        currency,
        warrantyProvider: str(),
        warrantyStart: date,
        warrantyEnd: date,
      },
      ['name', 'category'],
    ),
  },
  { name: 'update_warranty', risk: 'write', description: 'Set or change warranty dates.', parameters: obj({ product, provider: str(), start: date, end: date, type: str(), terms: str() }, ['product', 'end']) },
  { name: 'add_repair', risk: 'write', description: 'Record a repair.', parameters: obj({ product, date, issue: str(), provider: str(), result: str(), cost: str('digits only'), currency }, ['product', 'date', 'issue']) },
  { name: 'correct_record', risk: 'write', description: 'Correct one detail; the old value stays in history.', parameters: obj({ product, field: { type: 'string', enum: ['name', 'brand', 'model', 'variant', 'purchaseDate', 'seller', 'price', 'currency'] }, value: str(), reason: str() }, ['product', 'field', 'value', 'reason']) },
  { name: 'archive_product', risk: 'write', description: 'Archive a device (no deleting).', parameters: obj({ product, reason: str() }, ['product']) },
  { name: 'set_reminder', risk: 'write', description: 'Warranty reminders on/off and days before expiry.', parameters: obj({ product, enabled: { type: 'boolean' }, days: { type: 'array', items: { type: 'integer' } } }, ['product']) },
  { name: 'create_share_link', risk: 'write', description: 'Create a read-only passport link. preset public hides sensitive fields.', parameters: obj({ product, preset: { type: 'string', enum: ['public', 'all'] }, includeCover: { type: 'boolean' } }, ['product']) },
  { name: 'export_data', risk: 'write', description: 'Download all records as JSON.', parameters: obj({}) },
  { name: 'backup_now', risk: 'write', description: 'Save the encrypted backup (must be unlocked in Settings).', parameters: obj({}) },
  { name: 'anchor_events', risk: 'tx', description: 'Anchor all not-yet-anchored events on Arc; the wallet asks approval. Omit product for all devices.', parameters: obj({ product }) },
]

export const TOOL_BY_NAME = new Map(AGENT_TOOLS.map((t) => [t.name, t]))
