import { addRepair, createProduct } from './records'
import type { Product } from './types'
import { addMonths, toDateInput } from './warranty'

const DAY = 24 * 60 * 60 * 1000

/** Fictional sample products so a new wallet can try the app. They are flagged as samples. */
export function buildSamples(): Product[] {
  const now = Date.now()

  const phoneBought = toDateInput(now - 300 * DAY)
  const phone = createProduct(
    {
      core: { name: 'Acme Phone X1', category: 'smartphone', brand: 'Acme', model: 'X1', variant: '256 GB, Graphite', serialSuffix: '' },
      purchase: { date: phoneBought, seller: 'Sample Mobile Store', price: '18990000', currency: 'VND' },
      warranty: {
        provider: 'Acme Vietnam',
        type: 'Manufacturer',
        start: phoneBought,
        end: addMonths(phoneBought, 12),
        terms: 'Sample data: 12 months, manufacturing defects only.',
      },
      documents: [],
    },
    true,
  )

  const laptopBought = toDateInput(now - 350 * DAY)
  let laptop = createProduct(
    {
      core: { name: 'Nimbus Book 14', category: 'laptop', brand: 'Nimbus', model: 'NB14', variant: '16 GB / 512 GB', serialSuffix: '' },
      purchase: { date: laptopBought, seller: 'Sample Electronics', price: '24500000', currency: 'VND' },
      warranty: {
        provider: 'Nimbus Service',
        type: 'Manufacturer',
        start: laptopBought,
        end: toDateInput(now + 12 * DAY),
        terms: 'Sample data: 12 months on parts and labor.',
      },
      documents: [],
    },
    true,
  )
  laptop = addRepair(laptop, {
    date: toDateInput(now - 90 * DAY),
    provider: 'Nimbus Service Center',
    issue: 'Keyboard key not responding',
    result: 'Keyboard module replaced',
    cost: '0',
    currency: 'VND',
    documents: [],
  })

  return [phone, laptop]
}
