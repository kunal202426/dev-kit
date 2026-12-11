import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  MinusCircle,
  Search,
  WifiOff,
} from 'lucide-react'
import { AppHeader } from '../components/AppHeader'
import { ModuleCard, ModuleGlyph } from '../components/ModuleCard'
import { ProgressBar } from '../components/ProgressBar'
import { ProgressRing } from '../components/ProgressRing'
import { useProgress } from '../lib/progress'
import { allCheckableIds, content, modules } from '../lib/content'
import { getLastModule } from '../lib/prefs'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

interface HomePageProps {
  onSearch: () => void
  onSettings: () => void
}

export function HomePage({ onSearch, onSettings }: HomePageProps) {
  useDocumentTitle('Dev Kit · Offline engineering playbook')
  const { counts } = useProgress()
  const overall = counts(allCheckableIds)
  const shortcutLabel = window.devkit?.platform === 'darwin' ? '⌘ F' : 'Ctrl F'

  const lastSlug = getLastModule()
  const continueModule = modules.find((module) => module.slug === lastSlug) ?? modules[0]
  const continueStats = counts(continueModule.stats.checkableIds)
  const continueLabel = lastSlug && lastSlug !== 'start-here' ? 'Continue where you left off' : 'Start here'

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [])

  return (
    <div className="app-bg min-h-screen">
      <AppHeader onSearch={onSearch} onSettings={onSettings} />

      <main className="mx-auto max-w-screen-2xl px-4 pb-12 pt-6 sm:px-6 sm:pt-8 lg:px-8 lg:pt-10">
        <div className="page-enter">
          <section className="home-hero grid gap-5 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-stretch lg:gap-8 lg:p-9">
            <div className="flex min-w-0 flex-col justify-center py-1">
              <p className="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-[var(--accent-ink)]">
                <WifiOff className="h-4 w-4" /> Offline engineering playbook
              </p>
              <h1 className="mt-5 max-w-4xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                The engineering playbook that survives real users.
              </h1>
              <p className="reading-text measure mt-4 text-[var(--muted)]">
                Edge cases and checklists for real applications.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to={`/m/${continueModule.slug}`}
                  className="group inline-flex min-h-11 items-center gap-2.5 rounded-xl bg-[var(--action-bg)] px-4 py-3 text-sm font-semibold text-[var(--action-text)] shadow-sm transition hover:brightness-110 active:scale-[0.99]"
                >
                  <ModuleGlyph module={continueModule} className="h-5 w-5" />
                  {continueLabel}
                  <span className="rounded-full bg-[var(--action-tint)] px-2 py-1 text-xs font-bold tabular-nums">
                    {continueStats.percent}%
                  </span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
                <button
                  type="button"
                  onClick={onSearch}
                  className="inline-flex min-h-11 items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--panel)] px-4 py-3 text-sm font-semibold transition hover:border-[var(--accent)] hover:bg-[var(--panel-muted)]"
                >
                  <Search className="h-4 w-4 text-[var(--accent-ink)]" />
                  Search the playbook
                  <kbd className="rounded-md border border-[var(--border)] bg-[var(--panel-muted)] px-2 py-1 text-xs font-medium text-[var(--muted)]">
                    {shortcutLabel}
                  </kbd>
                </button>
              </div>

              <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-[var(--muted)]">
                <span>{modules.length} modules</span>
                <span>{content.totals.scenarios} scenarios</span>
                <span>{content.totals.checkable.toLocaleString()} checks</span>
              </div>
            </div>

            <section className="home-progress p-5 sm:p-6" aria-label="Overall progress">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-[var(--muted)]">Overall progress</p>
                </div>
                <span className="rounded-lg bg-[var(--panel-muted)] px-3 py-1.5 text-xs font-semibold tabular-nums text-[var(--muted)]">
                  {overall.complete.toLocaleString()} / {overall.total.toLocaleString()}
                </span>
              </div>

              <div className="mt-6 flex items-center gap-5">
                <ProgressRing percent={overall.percent} size={104} stroke={9} color="var(--accent)">
                  <span className="text-2xl font-bold tabular-nums leading-none">{overall.percent}%</span>
                  <span className="mt-1 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">complete</span>
                </ProgressRing>
                <dl className="grid min-w-0 flex-1 gap-3 text-sm">
                  <div className="home-stat">
                    <dt className="flex items-center gap-2 text-[var(--muted)]"><CheckCircle2 className="h-4 w-4 text-[var(--status-done)]" /> Done</dt>
                    <dd className="font-bold tabular-nums">{overall.done}</dd>
                  </div>
                  <div className="home-stat">
                    <dt className="flex items-center gap-2 text-[var(--muted)]"><Circle className="h-4 w-4 text-[var(--status-todo)]" /> Todo</dt>
                    <dd className="font-bold tabular-nums">{overall.todo}</dd>
                  </div>
                  <div className="home-stat">
                    <dt className="flex items-center gap-2 text-[var(--muted)]"><MinusCircle className="h-4 w-4 text-[var(--status-na)]" /> N/A</dt>
                    <dd className="font-bold tabular-nums">{overall.na}</dd>
                  </div>
                  <div className="home-stat">
                    <dt className="flex items-center gap-2 text-[var(--muted)]"><AlertTriangle className="h-4 w-4 text-[var(--status-gap)]" /> Gaps</dt>
                    <dd className="font-bold tabular-nums text-[var(--status-gap)]">{overall.gap}</dd>
                  </div>
                </dl>
              </div>
              <ProgressBar percent={overall.percent} className="mt-5" height={6} />
            </section>
          </section>

          <section className="mt-12" aria-labelledby="modules-heading">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-4">
              <div>
                <h2 id="modules-heading" className="text-2xl font-bold tracking-tight">Playbook modules</h2>
              </div>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {modules.map((module) => (
                <ModuleCard key={module.slug} module={module} />
              ))}
            </div>
          </section>
        </div>

      </main>
    </div>
  )
}
