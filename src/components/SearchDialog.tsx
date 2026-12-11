import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  CheckSquare,
  ChevronRight,
  FileCode2,
  FileText,
  Heading,
  Link2,
  Loader2,
  Search,
  Table2,
} from 'lucide-react'
import { Modal } from './Modal'
import { HighlightText } from './HighlightText'
import { createSearchIndex, makeSnippet, searchDocs } from '../lib/searchIndex'
import type { SearchDoc, SearchHit } from '../lib/searchIndex'
import { useProgress } from '../lib/progress'
import { content } from '../lib/content'
import type { Status } from '../types/content'

interface SearchDialogProps {
  open: boolean
  onClose: () => void
}

const KIND_LABELS: Record<SearchDoc['kind'], string> = {
  scenario: 'Scenario',
  item: 'Checklist',
  'table-row': 'Table row',
  section: 'Section',
  prose: 'Text',
  code: 'Code',
  links: 'Links',
}

const KIND_ICONS: Record<SearchDoc['kind'], typeof FileText> = {
  scenario: AlertTriangle,
  item: CheckSquare,
  'table-row': Table2,
  section: Heading,
  prose: FileText,
  code: FileCode2,
  links: Link2,
}

const STATUS_LABEL: Record<Status, string> = {
  todo: 'Todo',
  done: 'Done',
  na: 'N/A',
  gap: 'Gap',
}

export function SearchDialog({ open, onClose }: SearchDialogProps) {
  const navigate = useNavigate()
  const { getStatus } = useProgress()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const [indexReady, setIndexReady] = useState(false)
  const indexRef = useRef<ReturnType<typeof createSearchIndex> | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (!open) return
    setQuery('')
    setSelected(0)
    if (indexRef.current) {
      setIndexReady(true)
      return
    }
    const timer = window.setTimeout(() => {
      indexRef.current = createSearchIndex()
      setIndexReady(true)
    }, 10)
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60)
    return () => window.clearTimeout(timer)
  }, [open])

  const results = useMemo<SearchHit[]>(() => {
    if (!open || !indexRef.current || query.trim().length < 2) return []
    return searchDocs(indexRef.current, query)
  }, [open, query, indexReady])

  useEffect(() => {
    setSelected(0)
  }, [query])

  useEffect(() => {
    if (!open) return
    const element = document.getElementById(`search-result-${selected}`)
    element?.scrollIntoView({ block: 'nearest' })
  }, [selected, open])

  const goTo = (hit: SearchHit) => {
    onClose()
    navigate(`/m/${hit.moduleSlug}`, {
      state: {
        targetItemId: hit.itemId,
        targetBlockId: hit.blockId,
        targetSectionId: hit.sectionId,
        nonce: Date.now(),
      },
    })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setSelected((current) => Math.min(current + 1, Math.max(results.length - 1, 0)))
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setSelected((current) => Math.max(current - 1, 0))
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      const hit = results[selected]
      if (hit) goTo(hit)
    }
  }

  const trimmed = query.trim()

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Search the playbook"
      description="Rules, scenarios, checklist items, sections, code, and links. Try an ID like ON-20 or a word like webhook."
      size="xl"
      panelClassName="!max-h-[calc(100vh-2.5rem)]"
    >
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={`Search ${content.totals.modules} modules, ${content.totals.scenarios} scenarios, ${content.totals.checkable.toLocaleString()} checks...`}
          className="w-full rounded-2xl border border-[var(--border)] bg-[var(--panel-muted)] py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[var(--accent)]"
          aria-label="Search query"
          role="combobox"
          aria-expanded={results.length > 0}
          aria-controls="search-results"
          autoComplete="off"
          spellCheck={false}
        />
        {!indexReady && open && (
          <span className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1.5 text-xs text-[var(--muted)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Indexing
          </span>
        )}
      </div>

      <div className="mt-3 min-h-56">
        {trimmed.length < 2 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] px-6 py-12 text-center">
            <Search className="h-6 w-6 text-[var(--muted)]" />
            <p className="mt-3 text-sm font-medium">Start typing to search everything.</p>
            <p className="mt-1 text-xs text-[var(--muted)]">Use Arrow Up and Arrow Down to move, Enter to jump.</p>
          </div>
        ) : results.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] px-6 py-12 text-center">
            <Search className="h-6 w-6 text-[var(--muted)]" />
            <p className="mt-3 text-sm font-medium">No matches for “{trimmed}”.</p>
            <p className="mt-1 text-xs text-[var(--muted)]">Try a shorter word, a scenario ID (AU-13), or a section topic.</p>
          </div>
        ) : (
          <div id="search-results" role="listbox" aria-label="Search results" className="flex flex-col gap-1.5">
            {results.map((hit, index) => {
              const Icon = KIND_ICONS[hit.kind]
              const status = hit.itemId ? getStatus(hit.itemId) : null
              const snippet = makeSnippet(hit.text, query)
              return (
                <button
                  key={hit.id}
                  id={`search-result-${index}`}
                  type="button"
                  role="option"
                  aria-selected={index === selected}
                  onMouseEnter={() => setSelected(index)}
                  onClick={() => goTo(hit)}
                  className={`group flex w-full items-start gap-3 rounded-2xl border px-3.5 py-3 text-left transition ${
                    index === selected
                      ? 'border-[var(--accent)]/45 bg-[var(--accent-soft)]'
                      : 'border-transparent hover:border-[var(--border)] hover:bg-[var(--panel-muted)]'
                  }`}
                >
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--panel)] text-[var(--accent)] ring-1 ring-[var(--border)]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[var(--muted)]">
                      <span className="inline-flex items-center gap-1">
                        <span aria-hidden="true">{hit.moduleEmoji}</span>
                        <span className="max-w-[16rem] truncate">{hit.moduleTitle}</span>
                      </span>
                      <ChevronRight className="h-3 w-3" />
                      <span className="max-w-[15rem] truncate">{hit.sectionTitle}</span>
                      {hit.subsectionTitle && (
                        <>
                          <ChevronRight className="h-3 w-3" />
                          <span className="max-w-[13rem] truncate">{hit.subsectionTitle}</span>
                        </>
                      )}
                    </span>
                    <span className="mt-0.5 flex items-center gap-2">
                      {status && (
                        <span className="search-status" data-status={status}>
                          <span className="status-dot" aria-hidden="true" /> {STATUS_LABEL[status]}
                        </span>
                      )}
                      <span className="truncate text-sm font-semibold">
                        <HighlightText text={hit.title} query={query} />
                      </span>
                      <span className="shrink-0 rounded-full bg-[var(--panel)] px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-[var(--muted)] ring-1 ring-[var(--border)]">
                        {KIND_LABELS[hit.kind]}
                      </span>
                    </span>
                    {snippet && (
                      <span className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">
                        <HighlightText text={snippet} query={query} />
                      </span>
                    )}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
        <span>{results.length > 0 ? `${results.length} result${results.length === 1 ? '' : 's'}` : 'Global search'}</span>
        <span className="flex items-center gap-3">
          <span>
            <kbd className="rounded border border-[var(--border)] bg-[var(--panel-muted)] px-1">↑</kbd>{' '}
            <kbd className="rounded border border-[var(--border)] bg-[var(--panel-muted)] px-1">↓</kbd> move
          </span>
          <span>
            <kbd className="rounded border border-[var(--border)] bg-[var(--panel-muted)] px-1">Enter</kbd> jump
          </span>
        </span>
      </div>
    </Modal>
  )
}
