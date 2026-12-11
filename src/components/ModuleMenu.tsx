import { useEffect, useRef, useState } from 'react'
import { MoreHorizontal, RotateCcw } from 'lucide-react'
import type { Module } from '../types/content'

type Density = 'comfortable' | 'compact'

interface ModuleMenuProps {
  module: Module
  density: Density
  onDensityChange: (density: Density) => void
  onReset: () => void
}

export function ModuleMenu({ module, density, onDensityChange, onReset }: ModuleMenuProps) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const { frontmatter } = module

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={root} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label="Module options"
        title="Module options"
        className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-[var(--panel-muted)] hover:text-[var(--text)]"
      >
        <MoreHorizontal className="h-5 w-5" />
      </button>

      {open && (
        <div className="menu-panel absolute right-0 top-11 z-30 w-64 rounded-2xl border border-[var(--border)] bg-[var(--panel-raised)] p-2 shadow-[var(--shadow-lift)]">
          {module.stats.scenarios > 0 && (
            <div className="mb-1 flex gap-1 rounded-xl bg-[var(--panel-muted)] p-1" role="group" aria-label="Scenario card density">
              {(['comfortable', 'compact'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => onDensityChange(option)}
                  aria-pressed={density === option}
                  className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold capitalize transition ${
                    density === option ? 'bg-[var(--panel)] text-[var(--accent-ink)] shadow-sm' : 'text-[var(--muted)]'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onReset()
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition hover:bg-[var(--panel-muted)]"
          >
            <RotateCcw className="h-4 w-4" />
            Reset progress
          </button>

          {frontmatter && (frontmatter.name || frontmatter.description) && (
            <details className="mt-1 border-t border-[var(--border)] px-3 pt-2 text-xs text-[var(--muted)]">
              <summary className="cursor-pointer py-1 font-semibold">About this file</summary>
              <div className="max-h-48 space-y-1 overflow-y-auto pb-1 leading-relaxed">
                {frontmatter.name && <code className="font-mono text-[var(--text)]">{frontmatter.name}</code>}
                {frontmatter.description && <p>{frontmatter.description}</p>}
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  )
}
