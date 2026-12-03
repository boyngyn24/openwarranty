import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '@/lib/motion'

/** A number that eases from its previous value to the new one. Shows the final value at once for reduced motion. */
export default function CountUp({ value, duration = 700 }: { value: number; duration?: number }) {
  const reduce = usePrefersReducedMotion()
  const [shown, setShown] = useState(0)
  const from = useRef(0)

  useEffect(() => {
    const start = performance.now()
    const begin = from.current
    const frame = { id: 0 }
    const tick = (now: number) => {
      const k = reduce ? 1 : Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - k, 3)
      const next = Math.round(begin + (value - begin) * eased)
      setShown(next)
      from.current = next
      if (k < 1) frame.id = requestAnimationFrame(tick)
    }
    frame.id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame.id)
  }, [value, duration, reduce])

  return <span className="tabular-nums">{shown}</span>
}
