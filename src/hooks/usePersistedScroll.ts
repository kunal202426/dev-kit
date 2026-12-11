import { useEffect, useRef } from 'react'

const PREFIX = 'devkit.scroll.'

export function getSavedScroll(key: string): number {
  try {
    const value = Number(window.localStorage.getItem(`${PREFIX}${key}`))
    return Number.isFinite(value) && value > 0 ? value : 0
  } catch {
    return 0
  }
}

export function usePersistedScroll(key: string, skipRestore: boolean): void {
  const ready = useRef(false)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    ready.current = false
    if (skipRestore) {
      ready.current = true
      return
    }

    const saved = getSavedScroll(key)
    if (saved > 0) {
      const restoreTimer = window.setTimeout(() => {
        window.scrollTo({ top: saved, behavior: 'auto' })
        window.setTimeout(() => {
          ready.current = true
        }, 120)
      }, 60)
      return () => window.clearTimeout(restoreTimer)
    }

    ready.current = true
    return undefined
  }, [key, skipRestore])

  useEffect(() => {
    const save = () => {
      if (!ready.current) return
      try {
        window.localStorage.setItem(`${PREFIX}${key}`, String(Math.round(window.scrollY)))
      } catch {
        // Scroll memory is a convenience only.
      }
    }

    const onScroll = () => {
      if (timer.current) window.clearTimeout(timer.current)
      timer.current = window.setTimeout(save, 250)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (timer.current) {
        window.clearTimeout(timer.current)
        save()
      }
    }
  }, [key])
}
