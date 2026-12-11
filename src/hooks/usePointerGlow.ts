import { useEffect } from 'react'

// One delegated listener feeds every `.glow` element, so long checklists need no per-card handlers.
export function usePointerGlow(): void {
  useEffect(() => {
    let frame = 0
    const onPointerMove = (event: PointerEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const element = (event.target as Element).closest<HTMLElement>('.glow')
        if (!element) return
        const box = element.getBoundingClientRect()
        const x = event.clientX - box.left
        const y = event.clientY - box.top
        element.style.setProperty('--mx', `${x}px`)
        element.style.setProperty('--my', `${y}px`)
        element.style.setProperty('--tilt-x', (x / box.width - 0.5).toFixed(3))
        element.style.setProperty('--tilt-y', (y / box.height - 0.5).toFixed(3))
      })
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      cancelAnimationFrame(frame)
    }
  }, [])
}
