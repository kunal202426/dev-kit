import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

const STORAGE_KEY = 'devkit.reading.fontSize'
const DEFAULT_SIZE = 17
const MIN_SIZE = 14
const MAX_SIZE = 22

interface FontSizeContextValue {
  size: number
  increase: () => void
  decrease: () => void
  reset: () => void
  canIncrease: boolean
  canDecrease: boolean
}

const FontSizeContext = createContext<FontSizeContextValue | null>(null)

function clamp(value: number): number {
  return Math.min(MAX_SIZE, Math.max(MIN_SIZE, value))
}

function readStoredSize(): number {
  try {
    const value = Number(window.localStorage.getItem(STORAGE_KEY))
    if (Number.isFinite(value) && value >= MIN_SIZE && value <= MAX_SIZE) return value
  } catch {
    // Fall back to the default size.
  }
  return DEFAULT_SIZE
}

export function FontSizeProvider({ children }: { children: ReactNode }) {
  const [size, setSize] = useState(readStoredSize)

  useEffect(() => {
    document.documentElement.style.setProperty('--reading-size', `${size}px`)
    document.documentElement.dataset.readingSize = String(size)
    try {
      window.localStorage.setItem(STORAGE_KEY, String(size))
    } catch {
      // The size still applies for this session.
    }
  }, [size])

  const increase = useCallback(() => setSize((current) => clamp(current + 1)), [])
  const decrease = useCallback(() => setSize((current) => clamp(current - 1)), [])
  const reset = useCallback(() => setSize(DEFAULT_SIZE), [])

  const value = useMemo(
    () => ({
      size,
      increase,
      decrease,
      reset,
      canIncrease: size < MAX_SIZE,
      canDecrease: size > MIN_SIZE,
    }),
    [size, increase, decrease, reset],
  )

  return <FontSizeContext.Provider value={value}>{children}</FontSizeContext.Provider>
}

export function useFontSize(): FontSizeContextValue {
  const context = useContext(FontSizeContext)
  if (!context) throw new Error('useFontSize must be used inside FontSizeProvider')
  return context
}
