import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, CheckCircle2, Circle, MinusCircle } from 'lucide-react'
import { AppHeader } from '../components/AppHeader'
import { CountUp } from '../components/CountUp'
import { ModuleCard } from '../components/ModuleCard'
import { ProgressRing } from '../components/ProgressRing'
import { useProgress } from '../lib/progress'
import { allCheckableIds, modules } from '../lib/content'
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
  const lastSlug = getLastModule()
  const continueModule = modules.find((module) => module.slug === lastSlug) ?? modules[0]
  const hasStarted = Boolean(lastSlug && lastSlug !== 'start-here')
  const stats = [
    { label: 'Done', value: overall.done, icon: CheckCircle2, tone: 'text-[var(--status-done)]' },
    { label: 'Todo', value: overall.todo, icon: Circle, tone: 'text-[var(--status-todo)]' },
    { label: 'N/A', value: overall.na, icon: MinusCircle, tone: 'text-[var(--status-na)]' },
    { label: 'Gaps', value: overall.gap, icon: AlertTriangle, tone: 'text-[var(--status-gap)]' },
  ]

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [])

  return (
    <div className="app-bg min-h-screen">
      <AppHeader onSearch={onSearch} onSettings={onSettings} />

      <main className="page-enter mx-auto max-w-screen-xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        <h1 className="sr-only">Dev Kit</h1>

        <section className="home-summary flex flex-wrap items-center gap-x-8 gap-y-5 p-6 sm:p-7" aria-label="Overall progress">
          <ProgressRing percent={overall.percent} size={104} stroke={9}>
            <span className="text-2xl font-bold tabular-nums leading-none">
              <CountUp value={overall.percent} />%
            </span>
          </ProgressRing>

          <div className="min-w-0 flex-1">
            <p className="text-2xl font-bold tracking-tight tabular-nums">
              <CountUp value={overall.complete} />
              <span className="font-medium text-[var(--muted)]"> of {overall.total.toLocaleString()}</span>
            </p>
            <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {stats.map(({ label, value, icon: Icon, tone }) => (
                <div key={label} className="flex items-center gap-1.5">
                  <Icon className={`h-4 w-4 ${tone}`} aria-hidden="true" />
                  <dt className="text-[var(--muted)]">{label}</dt>
                  <dd className="font-semibold tabular-nums">{value.toLocaleString()}</dd>
                </div>
              ))}
            </dl>
          </div>

          <Link
            to={`/m/${continueModule.slug}`}
            className="primary-action group inline-flex min-h-12 items-center gap-2.5 rounded-full px-6 py-3 text-sm font-semibold"
            title={continueModule.title}
          >
            {hasStarted ? 'Continue' : 'Start here'}
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        </section>

        <section className="stagger mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Playbook modules">
          {modules.map((module, index) => (
            <ModuleCard key={module.slug} module={module} index={index} />
          ))}
        </section>
      </main>
    </div>
  )
}
