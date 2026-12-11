import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, ChevronDown, SearchX } from 'lucide-react'
import { AppHeader } from '../components/AppHeader'
import { BlockList } from '../components/Blocks'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { FilterBar } from '../components/FilterBar'
import { ModuleOutline } from '../components/ModuleOutline'
import { Celebration } from '../components/Celebration'
import { CountUp } from '../components/CountUp'
import { ModuleMenu } from '../components/ModuleMenu'
import { ProgressRing } from '../components/ProgressRing'
import { useProgress } from '../lib/progress'
import { useToast } from '../lib/toast'
import { getModuleIndex, getNeighbors, moduleBySlug } from '../lib/content'
import {
  idsForBlocks,
  idsForSection,
  sectionHasVisibleContent,
} from '../lib/filtering'
import type { FilterMode } from '../lib/filtering'
import { rememberModule } from '../lib/prefs'
import { usePersistedScroll } from '../hooks/usePersistedScroll'
import { useScrollSpy } from '../hooks/useScrollSpy'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { ModuleGlyph, moduleAccentStyle, moduleLabel, moduleName } from '../components/ModuleCard'
import type { Section, Subsection } from '../types/content'

interface ModulePageProps {
  onSearch: () => void
  onSettings: () => void
}

interface ModuleNavState {
  targetItemId?: string
  targetBlockId?: string
  targetSectionId?: string
  nonce?: number
}

function scrollToAnchor(anchor: string): void {
  const element = document.getElementById(anchor)
  const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  if (element) element.scrollIntoView({ behavior, block: 'start' })
}

function SectionView({
  section,
  collapsed,
  onToggle,
  filter,
  hideCompleted,
  highlightId,
  scenarioDensity,
}: {
  section: Section
  collapsed: boolean
  onToggle: () => void
  filter: FilterMode
  hideCompleted: boolean
  highlightId?: string
  scenarioDensity: 'comfortable' | 'compact'
}) {
  const { counts } = useProgress()
  const stats = counts(idsForSection(section))
  const isComplete = stats.total > 0 && stats.complete === stats.total

  return (
    <section id={`section-${section.id}`} className="scroll-mt-32" aria-labelledby={`section-title-${section.id}`}>
      <div className="section-heading" data-complete={isComplete}>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          aria-controls={`section-body-${section.id}`}
          className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
        >
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[var(--muted)] transition-transform duration-300 ${collapsed ? '-rotate-90' : ''}`}
          />
          <h2 id={`section-title-${section.id}`} className="min-w-0 flex-1 text-base font-semibold leading-snug">
            {section.title}
          </h2>
          {stats.total > 0 && (
            <>
              <span className="text-xs font-semibold tabular-nums text-[var(--muted)]">
                {stats.complete}/{stats.total}
              </span>
              <ProgressRing
                percent={stats.percent}
                size={26}
                stroke={3.5}
                color={isComplete ? 'var(--status-done)' : 'var(--accent)'}
                label={`${section.title}: ${stats.percent}% complete`}
              >
                {isComplete && <Check className="check-pop h-3.5 w-3.5 text-[var(--status-done)]" strokeWidth={3} />}
              </ProgressRing>
            </>
          )}
        </button>
      </div>

      {!collapsed && (
        <div id={`section-body-${section.id}`} className="content-enter mt-3 space-y-4">
          <BlockList
            blocks={section.blocks}
            filter={filter}
            hideCompleted={hideCompleted}
            highlightId={highlightId}
            scenarioDensity={scenarioDensity}
          />
          {section.subsections.map((subsection: Subsection) => {
            const subStats = counts(idsForBlocks(subsection.blocks))
            return (
              <div key={subsection.id} id={`subsection-${subsection.id}`} className="scroll-mt-36">
                <div className="mb-2 flex flex-wrap items-baseline gap-2 px-1">
                  <h3 className="text-sm font-semibold leading-snug sm:text-base">{subsection.title}</h3>
                  {subStats.total > 0 && (
                    <span className="text-xs font-semibold tabular-nums text-[var(--muted)]">
                      {subStats.complete}/{subStats.total}
                    </span>
                  )}
                </div>
                <BlockList
                  blocks={subsection.blocks}
                  filter={filter}
                  hideCompleted={hideCompleted}
                  highlightId={highlightId}
                  scenarioDensity={scenarioDensity}
                />
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

export function ModulePage({ onSearch, onSettings }: ModulePageProps) {
  const { slug = '' } = useParams()
  const location = useLocation()
  const module = moduleBySlug.get(slug)
  const { statuses, counts, resetModule } = useProgress()
  const { showToast } = useToast()
  useDocumentTitle(module ? `${module.title} · Dev Kit` : 'Module not found · Dev Kit')

  const [filter, setFilter] = useState<FilterMode>('all')
  const [hideCompleted, setHideCompleted] = useState(false)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [highlightId, setHighlightId] = useState<string | undefined>(undefined)
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false)
  const [scenarioDensity, setScenarioDensity] = useState<'comfortable' | 'compact'>('compact')

  const navState = (location.state ?? null) as ModuleNavState | null
  const targetItemId = navState?.targetItemId
  const targetBlockId = navState?.targetBlockId
  const targetSectionId = navState?.targetSectionId
  const hasTarget = Boolean(targetItemId || targetBlockId || targetSectionId)
  const targetKey = `${targetItemId ?? ''}|${targetBlockId ?? ''}|${targetSectionId ?? ''}|${navState?.nonce ?? ''}`

  usePersistedScroll(module?.slug ?? 'missing', hasTarget)

  useEffect(() => {
    setFilter('all')
    setHideCompleted(false)
    setCollapsed(new Set((module?.sections.slice(1) ?? []).map((section) => section.id)))
    setHighlightId(undefined)
    setScenarioDensity('compact')
  }, [slug])

  useEffect(() => {
    if (module) rememberModule(module.slug)
  }, [module])

  useEffect(() => {
    if (!module || !hasTarget) return

    setFilter('all')
    setHideCompleted(false)

    let sectionToExpand = targetSectionId
    if (targetItemId) {
      const locationInfo = getModuleIndex(module).locationByItemId.get(targetItemId)
      if (locationInfo) sectionToExpand = locationInfo.sectionId
    }

    if (sectionToExpand) {
      setCollapsed((current) => {
        if (!current.has(sectionToExpand as string)) return current
        const next = new Set(current)
        next.delete(sectionToExpand as string)
        return next
      })
    }

    const timer = window.setTimeout(() => {
      const element = targetItemId
        ? document.getElementById(`item-${targetItemId}`)
        : targetBlockId
          ? document.getElementById(`block-${targetBlockId}`)
          : targetSectionId
            ? document.getElementById(`section-${targetSectionId}`)
            : null
      if (!element) return
      element.scrollIntoView({ behavior: 'auto', block: 'start' })
      if (targetItemId || targetBlockId) {
        setHighlightId(targetItemId ?? targetBlockId)
        window.setTimeout(() => setHighlightId(undefined), 2600)
      }
    }, 180)

    return () => window.clearTimeout(timer)
  }, [targetKey, hasTarget, module, targetItemId, targetBlockId, targetSectionId])

  const moduleStats = counts(module?.stats.checkableIds ?? [])
  const visibleSections = useMemo(
    () => (module?.sections ?? []).filter((section) => sectionHasVisibleContent(section, statuses, filter, hideCompleted)),
    [module, statuses, filter, hideCompleted],
  )

  const sectionAnchors = useMemo(() => visibleSections.map((section) => `section-${section.id}`), [visibleSections])
  const activeSectionId = useScrollSpy(sectionAnchors)

  if (!module) {
    return (
      <div className="app-bg min-h-screen">
        <AppHeader onSearch={onSearch} onSettings={onSettings} />
        <main className="mx-auto max-w-3xl px-4 py-16">
          <EmptyState
            title="Module not found"
            icon={<SearchX className="h-6 w-6" />}
            action={
              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--action-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--action-text)]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to all modules
              </Link>
            }
          >
            The module “{slug}” does not exist in the bundled playbook. It may have been renamed in the source Markdown;
            rebuild the app content to refresh the index.
          </EmptyState>
        </main>
      </div>
    )
  }

  const filterCounts = {
    all: moduleStats.total,
    todo: moduleStats.todo,
    done: moduleStats.done + moduleStats.na,
    gap: moduleStats.gap,
  }
  const allCollapsed = module.sections.length > 0 && module.sections.every((section) => collapsed.has(section.id))
  const selectedAnchor = sectionAnchors.includes(activeSectionId)
    ? activeSectionId
    : sectionAnchors[0] ?? ''
  const { previous, next } = getNeighbors(module.slug)
  const hasActiveFilter = filter !== 'all' || hideCompleted
  const toggleSection = (sectionId: string) => {
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(sectionId)) next.delete(sectionId)
      else next.add(sectionId)
      return next
    })
  }

  const onResetModule = () => {
    resetModule(module)
    setResetConfirmOpen(false)
    showToast('Module progress reset.', 'success')
  }

  const clearFilters = () => {
    setFilter('all')
    setHideCompleted(false)
  }

  return (
    <div className="app-bg min-h-screen" style={moduleAccentStyle(module)}>
      <AppHeader
        onSearch={onSearch}
        onSettings={onSettings}
        module={module}
        percent={moduleStats.percent}
      />

      <FilterBar
        filter={filter}
        onFilterChange={setFilter}
        hideCompleted={hideCompleted}
        onHideCompletedChange={setHideCompleted}
        counts={filterCounts}
        onCollapseAll={() => setCollapsed(new Set(module.sections.map((section) => section.id)))}
        onExpandAll={() => setCollapsed(new Set())}
        allCollapsed={allCollapsed}
      />

      <main className="page-enter mx-auto max-w-screen-2xl px-4 pb-12 pt-4 sm:px-6 lg:px-8">
        <div className="module-layout grid gap-5">
          <div className="min-w-0">
            <section className="module-hero p-5 sm:p-6">
              <div className="flex items-center gap-4">
                <span className="module-icon-tile text-[var(--accent-ink)]">
                  <ModuleGlyph module={module} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[var(--accent-ink)]">{moduleLabel(module)}</p>
                  <h1 className="mt-0.5 text-xl font-bold leading-tight tracking-tight sm:text-2xl">
                    {moduleName(module)}
                  </h1>
                </div>
                <ProgressRing
                  percent={moduleStats.percent}
                  size={60}
                  stroke={6}
                  label={`${module.title}: ${moduleStats.percent}% complete`}
                >
                  <span className="text-sm font-bold tabular-nums">
                    <CountUp value={moduleStats.percent} />%
                  </span>
                </ProgressRing>
                <ModuleMenu
                  module={module}
                  density={scenarioDensity}
                  onDensityChange={setScenarioDensity}
                  onReset={() => setResetConfirmOpen(true)}
                />
              </div>

              {module.intro.length > 0 && (
                <div className="mt-4">
                  <BlockList
                    blocks={module.intro}
                    filter={filter}
                    hideCompleted={hideCompleted}
                    highlightId={highlightId}
                    compact
                  />
                </div>
              )}
            </section>

            {visibleSections.length > 0 && (
              <div className="mt-4 lg:hidden">
                <label htmlFor="section-jump" className="mb-1 block text-xs font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                  Jump to section
                </label>
                <select
                  id="section-jump"
                  value={selectedAnchor}
                  onChange={(event) => scrollToAnchor(event.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--panel)] px-3 py-2.5 text-sm font-medium outline-none focus:border-[var(--accent)]"
                >
                  {visibleSections.map((section) => (
                    <option key={section.id} value={`section-${section.id}`}>
                      {section.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="mt-4 space-y-6">
              {visibleSections.map((section) => (
                <SectionView
                  key={section.id}
                  section={section}
                  collapsed={collapsed.has(section.id)}
                  onToggle={() => toggleSection(section.id)}
                  filter={filter}
                  hideCompleted={hideCompleted}
                  highlightId={highlightId}
                  scenarioDensity={scenarioDensity}
                />
              ))}
            </div>

            {visibleSections.length === 0 && (
              <div className="mt-6">
                <EmptyState
                  title="Nothing matches this filter"
                  icon={<SearchX className="h-6 w-6" />}
                  action={
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="rounded-xl bg-[var(--action-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--action-text)]"
                    >
                      Show everything
                    </button>
                  }
                >
                  {hasActiveFilter
                    ? 'No items in this module match the current filter. Clear it to see the full content.'
                    : 'This module has no sections in the generated content. Rebuild the app content from the source Markdown.'}
                </EmptyState>
              </div>
            )}

            <nav className="mt-10 grid gap-3 sm:grid-cols-2" aria-label="Module navigation">
              {previous ? (
                <Link
                  to={`/m/${previous.slug}`}
                  className="surface group flex items-center gap-3 rounded-xl p-3.5 transition hover:border-[var(--accent)]/40 hover:shadow-soft"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0 text-[var(--muted)] transition group-hover:-translate-x-0.5" />
                  <span className="min-w-0">
                    <span className="block text-xs font-bold uppercase tracking-wide text-[var(--muted)]">Previous</span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold">
                      <ModuleGlyph module={previous} className="h-4 w-4 shrink-0 text-[var(--accent-ink)]" />
                      <span className="line-clamp-1">{moduleName(previous)}</span>
                    </span>
                  </span>
                </Link>
              ) : (
                <span className="hidden sm:block" />
              )}
              {next ? (
                <Link
                  to={`/m/${next.slug}`}
                  className="surface group flex items-center justify-end gap-3 rounded-xl p-3.5 text-right transition hover:border-[var(--accent)]/40 hover:shadow-soft"
                >
                  <span className="min-w-0">
                    <span className="block text-xs font-bold uppercase tracking-wide text-[var(--muted)]">Next</span>
                    <span className="mt-0.5 flex items-center justify-end gap-1.5 text-sm font-semibold">
                      <span className="line-clamp-1">{moduleName(next)}</span>
                      <ModuleGlyph module={next} className="h-4 w-4 shrink-0 text-[var(--accent-ink)]" />
                    </span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--muted)] transition group-hover:translate-x-0.5" />
                </Link>
              ) : (
                <Link
                  to="/"
                  className="surface group flex items-center justify-end gap-3 rounded-xl p-3.5 text-right transition hover:border-[var(--accent)]/40 hover:shadow-soft"
                >
                  <span>
                    <span className="block text-xs font-bold uppercase tracking-wide text-[var(--muted)]">Finish</span>
                    <span className="mt-0.5 text-sm font-semibold">Back to all modules</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--muted)] transition group-hover:translate-x-0.5" />
                </Link>
              )}
            </nav>
          </div>

          <ModuleOutline
            sections={visibleSections}
            activeId={activeSectionId}
            onNavigate={scrollToAnchor}
          />
        </div>
      </main>

      <Celebration key={module.slug} sections={module.sections} />

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset this module?"
        confirmLabel="Reset module"
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={onResetModule}
      >
        This clears the status of every checkable item in “{module.title}”. Progress in other modules is not affected. This
        cannot be undone.
      </ConfirmDialog>
    </div>
  )
}
