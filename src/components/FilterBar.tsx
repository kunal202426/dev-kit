import { AlertTriangle, CheckCircle2, EyeOff, FoldVertical, LayoutList, Circle, UnfoldVertical } from 'lucide-react'
import { FILTER_LABELS } from '../lib/filtering'
import { useSlidingIndicator } from '../hooks/useSlidingIndicator'
import type { FilterMode } from '../lib/filtering'

interface FilterCounts {
  all: number
  todo: number
  done: number
  gap: number
}

interface FilterBarProps {
  filter: FilterMode
  onFilterChange: (filter: FilterMode) => void
  hideCompleted: boolean
  onHideCompletedChange: (value: boolean) => void
  counts: FilterCounts
  onCollapseAll: () => void
  onExpandAll: () => void
  allCollapsed: boolean
}

const FILTER_ICONS = {
  all: LayoutList,
  todo: Circle,
  done: CheckCircle2,
  gap: AlertTriangle,
}

const MODES: FilterMode[] = ['all', 'todo', 'done', 'gap']

export function FilterBar({
  filter,
  onFilterChange,
  hideCompleted,
  onHideCompletedChange,
  counts,
  onCollapseAll,
  onExpandAll,
  allCollapsed,
}: FilterBarProps) {
  const indicator = useSlidingIndicator<HTMLDivElement>('[aria-pressed="true"]', filter)

  return (
    <div className="filter-bar glass sticky top-14 z-30 px-4 py-2.5 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-3xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div ref={indicator.ref} className="filter-scroll relative flex min-w-0 items-center gap-1 overflow-x-auto pb-0.5" role="group" aria-label="Filter checklist items">
          <span className="slide-indicator filter-indicator" style={indicator.style} aria-hidden="true" />
          {MODES.map((mode) => {
            const Icon = FILTER_ICONS[mode]
            const active = filter === mode
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onFilterChange(mode)}
                aria-pressed={active}
                className={`relative flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition sm:px-3 ${
                  active
                    ? 'border-transparent text-[var(--accent)]'
                    : 'border-transparent text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {FILTER_LABELS[mode]}
                <span key={counts[mode]} className="bump hidden tabular-nums opacity-75 sm:inline-block">{counts[mode]}</span>
              </button>
            )
          })}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onHideCompletedChange(!hideCompleted)}
            role="switch"
            aria-checked={hideCompleted}
            className={`flex h-8 items-center gap-2 rounded-lg border px-2.5 text-xs font-medium transition ${
              hideCompleted
                ? 'border-[var(--accent)]/25 bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-transparent text-[var(--muted)] hover:border-[var(--border)] hover:bg-[var(--panel)] hover:text-[var(--text)]'
            }`}
            title="Hide done and N/A items"
          >
            <EyeOff className="h-3.5 w-3.5" />
            <span className="sr-only">Hide completed</span>
            <span
              className={`relative h-4 w-7 rounded-full border border-[var(--border)] transition ${hideCompleted ? 'bg-[var(--accent)]' : 'bg-[var(--panel-muted)]'}`}
              aria-hidden="true"
            >
              <span
                className={`absolute top-0.5 h-3 w-3 rounded-full bg-[var(--switch-thumb)] shadow transition-all ${hideCompleted ? 'left-3.5' : 'left-0.5'}`}
              />
            </span>
          </button>
          <button
            type="button"
            onClick={allCollapsed ? onExpandAll : onCollapseAll}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-[var(--muted)] transition hover:border-[var(--border)] hover:bg-[var(--panel)] hover:text-[var(--text)]"
            aria-label={allCollapsed ? 'Expand all sections' : 'Collapse all sections'}
            title={allCollapsed ? 'Expand all sections' : 'Collapse all sections'}
          >
            {allCollapsed ? <UnfoldVertical className="h-4 w-4" /> : <FoldVertical className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  )
}
