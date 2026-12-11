import { useEffect, useRef, useState } from 'react'

const DURATION_MS = 800

export function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0)
  const current = useRef(0)

  useEffect(() => {
    const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const from = current.current
    const start = performance.now()
    let frame = 0

    const tick = (now: number) => {
      const t = instant ? 1 : Math.min(1, Math.max(0, (now - start) / DURATION_MS))
      current.current = Math.round(from + (value - from) * (1 - (1 - t) ** 3))
      setShown(current.current)
      if (t < 1) frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])

  return <>{shown.toLocaleString()}</>
}
