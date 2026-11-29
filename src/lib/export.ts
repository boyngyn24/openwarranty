import { ARC_CHAIN_ID, REGISTRY_ADDRESS } from '@/contracts/registry'
import type { Product } from './types'

export function buildExport(address: string, products: Product[], includeSecrets: boolean) {
  return {
    app: 'OpenWarranty',
    exportedAt: new Date().toISOString(),
    controller: address,
    network: { chainId: ARC_CHAIN_ID, name: 'Arc Testnet', registry: REGISTRY_ADDRESS ?? null },
    includesSecrets: includeSecrets,
    products: products.map((p) => ({
      ...p,
      events: p.events.map((e) => (includeSecrets ? e : { ...e, salt: undefined })),
    })),
  }
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
