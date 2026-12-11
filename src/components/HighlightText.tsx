import type { ReactNode } from 'react'

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function HighlightText({ text, query, className = '' }: { text: string; query: string; className?: string }) {
  const trimmed = query.trim()
  if (!trimmed) return <span className={className}>{text}</span>

  const pattern = new RegExp(`(${escapeRegExp(trimmed)})`, 'gi')
  const parts = text.split(pattern)
  const lower = trimmed.toLowerCase()

  const nodes: ReactNode[] = parts.map((part, index) =>
    part.toLowerCase() === lower ? <mark key={index}>{part}</mark> : <span key={index}>{part}</span>,
  )

  return <span className={className}>{nodes}</span>
}
