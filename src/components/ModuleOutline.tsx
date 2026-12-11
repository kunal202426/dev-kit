import { ArrowUp, ListTree } from 'lucide-react'
import { ProgressBar } from './ProgressBar'
import { useProgress } from '../lib/progress'
import { idsForSection } from '../lib/filtering'
import type { Section } from '../types/content'

interface ModuleOutlineProps {
  sections: Section[]
  activeId: string
  onNavigate: (sectionId: string) => void
}

export function ModuleOutline({ sections, activeId, onNavigate }: ModuleOutlineProps) {
  const { counts } = useProgress()

  const scrollToTop = () => {
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    window.scrollTo({ top: 0, behavior })
  }

  return (
    <aside className="hidden lg:block" aria-label="Module outline">
      <div className="module-outline surface rounded-xl p-2.5">
        <div className="flex items-center gap-2 px-2 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          <ListTree className="h-3.5 w-3.5" />
          On this page
        </div>
        <nav className="mt-1 flex flex-col gap-0.5">
          {sections.map((section) => {
            const stats = counts(idsForSection(section))
            const id = `section-${section.id}`
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => onNavigate(id)}
                data-active={activeId === id}
                className="outline-link rounded-r-lg px-2.5 py-2 text-left"
              >
                <div className="min-w-0">
                  <span className="line-clamp-2 text-xs font-medium leading-snug">{section.title}</span>
                  {stats.total > 0 && (
                    <div className="mt-1 flex items-center gap-2">
                      <ProgressBar percent={stats.percent} color="var(--accent)" height={3} className="flex-1" />
                      <span className="w-7 text-right text-xs font-semibold tabular-nums text-[var(--muted)]">
                        {stats.percent}%
                      </span>
                    </div>
                  )}
                </div>
              </button>
            )
          })}
        </nav>
        {sections.length === 0 && (
          <p className="px-2 py-4 text-xs text-[var(--muted)]">No sections match the current filter.</p>
        )}
        <div className="mt-2 border-t border-[var(--border)] pt-2">
          <button
            type="button"
            onClick={scrollToTop}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--muted)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
          >
            <ArrowUp className="h-3.5 w-3.5" />
            Back to top
          </button>
        </div>
      </div>
    </aside>
  )
}
