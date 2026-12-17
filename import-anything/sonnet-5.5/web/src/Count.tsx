// A number that travels to its new value, so a change in the book is something you see happen.

import { useEffect, useRef, useState } from 'preact/hooks'
import { num } from './format'

export function Count({ to, from = to, ms = 900 }: { to: number; from?: number; ms?: number }) {
  const [v, setV] = useState(from)
  const at = useRef(from)
  useEffect(() => {
    const start = at.current
    if (start === to || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      at.current = to
      return setV(to)
    }
    const t0 = performance.now()
    let frame = requestAnimationFrame(function step() {
      const k = Math.min(1, (performance.now() - t0) / ms)
      at.current = Math.round(start + (to - start) * (1 - Math.pow(1 - k, 3)))
      setV(at.current)
      if (k < 1) frame = requestAnimationFrame(step)
    })
    // if the page is not being painted, still end on the true figure
    const settle = setTimeout(() => {
      at.current = to
      setV(to)
    }, ms + 200)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(settle)
    }
  }, [to])
  return <>{num(v)}</>
}
