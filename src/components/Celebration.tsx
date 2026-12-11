import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { useProgress } from '../lib/progress'
import { idsForSection } from '../lib/filtering'
import type { Section } from '../types/content'

const COLORS = ['var(--accent)', 'var(--status-done)', 'var(--status-gap)', 'var(--brand-teal)']

const PIECES = Array.from({ length: 40 }, (_, index) => {
  const angle = (index / 40) * Math.PI * 2
  const distance = 110 + (index % 5) * 45
  return {
    '--x': `${Math.round(Math.cos(angle) * distance)}px`,
    '--y': `${Math.round(Math.sin(angle) * distance)}px`,
    '--spin': `${(index % 2 ? 1 : -1) * (180 + (index % 4) * 90)}deg`,
    backgroundColor: COLORS[index % COLORS.length],
    animationDelay: `${(index % 3) * 40}ms`,
  } as CSSProperties
})

export function Celebration({ sections }: { sections: Section[] }) {
  const { counts, loaded } = useProgress()
  const completed = sections.filter((section) => {
    const stats = counts(idsForSection(section))
    return stats.total > 0 && stats.complete === stats.total
  }).length
  const previous = useRef<number | null>(null)
  const [active, setActive] = useState(false)

  useEffect(() => {
    // Saved progress arriving from disk is not an achievement.
    if (!loaded) return
    if (previous.current !== null && completed > previous.current) setActive(true)
    previous.current = completed
  }, [completed, loaded])

  useEffect(() => {
    if (!active) return
    const timer = window.setTimeout(() => setActive(false), 1500)
    return () => window.clearTimeout(timer)
  }, [active])

  if (!active) return null

  return (
    <div className="confetti" aria-hidden="true">
      {PIECES.map((style, index) => (
        <span key={index} style={style} />
      ))}
    </div>
  )
}
