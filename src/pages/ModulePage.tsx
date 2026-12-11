import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ChevronDown, RotateCcw, SearchX } from 'lucide-react'
import { AppHeader } from '../components/AppHeader'
import { BlockList } from '../components/Blocks'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { FilterBar } from '../components/FilterBar'
import { ModuleOutline } from '../components/ModuleOutline'
import { ProgressBar } from '../components/ProgressBar'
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
import { plural } from '../lib/plural'
import { rememberModule } from '../lib/prefs'
import { usePersistedScroll } from '../hooks/usePersistedScroll'
import { useScrollSpy } from '../hooks/useScrollSpy'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { ModuleGlyph, moduleAccentStyle, moduleLabel } from '../components/ModuleCard'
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

  return (
    <section id={`section-${section.id}`} className="scroll-mt-32" aria-labelledby={`section-title-${section.id}`}>
      <div className="section-heading surface border border-[var(--border)] shadow-[var(--shadow-card)]">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          aria-controls={`section-body-${section.id}`}
          className="flex w-full items-start gap-3 p-3.5 text-left transition hover:bg-[var(--panel-muted)] sm:p-4"
        >
          <ChevronDown
            className={`mt-1 h-4 w-4 shrink-0 text-[var(--muted)] transition-transform duration-200 ${collapsed ? '-rotate-90' : ''}`}
          />
          <div className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {stats.total === 0 && (
                <span className="rounded-full bg-[var(--panel-muted)] px-1.5 py-0.5 text-xs font-semibold normal-case tracking-normal">
                  Reference
                </span>
              )}
            </span>
            <h2
              id={`section-title-${section.id}`}
              className="mt-0.5 text-base font-bold leading-snug tracking-tight sm:text-lg"
            >
              {section.title}
            </h2>
            {stats.total > 0 && (
              <div className="mt-2 flex max-w-sm items-center gap-2">
                <ProgressBar percent={stats.percent} color="var(--accent)" height={4} className="flex-1" />
                <span className="shrink-0 text-xs font-semibold tabular-nums text-[var(--muted)]">
                  {stats.complete}/{stats.total} · {stats.percent}%
                </span>
              </div>
            )}
          </div>
          {stats.total > 0 && (
            <ProgressRing
              percent={stats.percent}
              size={38}
              stroke={4}
              color="var(--accent)"
              className="hidden sm:inline-flex"
              label={`${section.title}: ${stats.percent}% complete`}
            >
              <span className="text-xs font-bold tabular-nums">{stats.percent}%</span>
            </ProgressRing>
          )}
        </button>
      </div>

      {!collapsed && (
        <div id={`section-body-${section.id}`} className="content-enter mt-2.5 space-y-4">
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
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="text-sm font-black text-[var(--accent)]" aria-hidden="true">
                    #
                  </span>
                  <h3 className="text-sm font-bold leading-snug tracking-tight sm:text-base">{subsection.title}</h3>
                  {subStats.total > 0 && (
                    <span className="rounded-full bg-[var(--panel-muted)] px-2 py-0.5 text-xs font-semibold tabular-nums text-[var(--muted)]">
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
  const chips: { label: string; tone?: string }[] = [
    { label: `${moduleStats.complete}/${moduleStats.total} complete` },
    { label: `${moduleStats.todo} open` },
    {
      label: plural(moduleStats.gap, 'gap'),
      tone: moduleStats.gap > 0 ? 'text-[var(--status-gap)]' : '',
    },
    { label: plural(module.stats.sections, 'section') },
    ...(module.stats.scenarios > 0 ? [{ label: plural(module.stats.scenarios, 'scenario') }] : []),
    ...(module.stats.checkboxes > 0 ? [{ label: `${module.stats.checkboxes} source checklists` }] : []),
    ...(module.stats.code > 0 ? [{ label: plural(module.stats.code, 'code block') }] : []),
  ]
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
        complete={moduleStats.complete}
        total={moduleStats.total}
      />

      <div className="mx-auto max-w-screen-2xl px-4 sm:px-6 lg:px-8">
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
      </div>

      <main className="page-enter mx-auto max-w-screen-2xl px-4 pb-12 pt-4 sm:px-6 lg:px-8">
        <div className="module-layout grid gap-5">
          <div className="min-w-0">
            <section className="module-hero relative p-5 sm:p-7">
              <div className="relative flex flex-wrap items-start gap-4">
                <span className="module-icon-tile text-[var(--accent-ink)]">
                  <ModuleGlyph module={module} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold uppercase tracking-[0.14em] text-[var(--accent-ink)]">
                    {moduleLabel(module)}
                  </p>
                  <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
                    {module.title}
                  </h1>
                </div>
                <ProgressRing
                  percent={moduleStats.percent}
                  size={70}
                  stroke={7}
                  color="var(--accent)"
                  className="ml-auto"
                  label={`${module.title}: ${moduleStats.percent}% complete`}
                >
                  <span className="text-base font-bold tabular-nums leading-none">{moduleStats.percent}%</span>
                  <span className="mt-1 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">complete</span>
                </ProgressRing>
              </div>

              {module.intro.length > 0 && (
                <div className="relative mt-5">
                  <BlockList
                    blocks={module.intro}
                    filter={filter}
                    hideCompleted={hideCompleted}
                    highlightId={highlightId}
                    compact
                  />
                </div>
              )}

              <div className="relative mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-[var(--border)] pt-3">
                {chips.map((chip) => (
                  <span
                    key={chip.label}
                    className={`text-xs font-medium ${chip.tone ?? 'text-[var(--muted)]'}`}
                  >
                    {chip.label}
                  </span>
                ))}
              </div>

              <div className="relative mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                <button
                  type="button"
                  onClick={() => setResetConfirmOpen(true)}
                  className="flex min-h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--panel)]/80 px-2.5 py-1.5 text-xs font-medium transition hover:border-[var(--accent)]/40"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset module progress
                </button>
                {module.stats.scenarios > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Scenario card density">
                    <span className="mr-1 text-xs font-medium text-[var(--muted)]">Density</span>
                    {(['comfortable', 'compact'] as const).map((density) => (
                      <button
                        key={density}
                        type="button"
                        onClick={() => setScenarioDensity(density)}
                        aria-pressed={scenarioDensity === density}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold capitalize transition ${
                          scenarioDensity === density
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                            : 'border-[var(--border)] bg-[var(--panel)] text-[var(--muted)] hover:border-[var(--accent)]'
                        }`}
                      >
                        {density}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {module.frontmatter && (module.frontmatter.name || module.frontmatter.description) && (
                <details className="relative mt-4 rounded-xl border border-[var(--border)] bg-[var(--panel)]/70 p-3">
                  <summary className="cursor-pointer text-xs font-semibold text-[var(--muted)]">
                    Skill metadata (frontmatter)
                  </summary>
                  <div className="mt-2 space-y-2 text-xs leading-relaxed text-[var(--muted)]">
                    {module.frontmatter.name && (
                      <p>
                        <span className="font-semibold text-[var(--text)]">name:</span>{' '}
                        <code className="font-mono">{module.frontmatter.name}</code>
                      </p>
                    )}
                    {module.frontmatter.description && <p>{module.frontmatter.description}</p>}
                  </div>
                </details>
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
                      <span className="line-clamp-1">{previous.title}</span>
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
                      <span className="line-clamp-1">{next.title}</span>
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
