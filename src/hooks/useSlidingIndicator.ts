import { useLayoutEffect, useRef, useState } from 'react'

export function useSlidingIndicator<T extends HTMLElement>(activeSelector: string, key: string) {
  const ref = useRef<T>(null)
  const [box, setBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null)

  useLayoutEffect(() => {
    const active = ref.current?.querySelector<HTMLElement>(activeSelector)
    if (!active) {
      setBox(null)
      return
    }
    const measure = () =>
      setBox({ x: active.offsetLeft, y: active.offsetTop, width: active.offsetWidth, height: active.offsetHeight })
    measure()
    // Late font loads and window resizes change the target's size.
    const observer = new ResizeObserver(measure)
    observer.observe(active)
    return () => observer.disconnect()
  }, [activeSelector, key])

  const style = box
    ? { width: box.width, height: box.height, transform: `translate(${box.x}px, ${box.y}px)` }
    : { opacity: 0 }

  return { ref, style }
}
