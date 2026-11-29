/**
 * Scrolls the diagram box (not the page) so the element with this id sits in the middle.
 * Used while Live plays at a zoom where the diagram is taller than its box.
 */
export function followInBox(id: string | null): void {
  if (!id || typeof document === 'undefined') return
  const el = document.getElementById(id)
  const box = el?.closest<HTMLElement>('[data-flow-box]')
  if (!el || !box) return
  const b = box.getBoundingClientRect()
  const r = el.getBoundingClientRect()
  const top = box.scrollTop + (r.top - b.top) - (b.height - r.height) / 2
  const left = box.scrollLeft + (r.left - b.left) - (b.width - r.width) / 2
  box.scrollTo({ top: Math.max(0, top), left: Math.max(0, left), behavior: 'smooth' })
}
