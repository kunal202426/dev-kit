import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, FolderPlus, Trash2 } from 'lucide-react'
import { AppHeader } from '../components/AppHeader'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { ModuleTile } from '../components/ModuleCard'
import { ProgressRing } from '../components/ProgressRing'
import { countStatuses, GENERAL_ID, percentLabel, useProgress } from '../lib/progress'
import type { Project } from '../lib/progress'
import { allCheckableIds, modules } from '../lib/content'
import { getLastModule } from '../lib/prefs'
import { plural } from '../lib/plural'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

interface HomePageProps {
  onSearch: () => void
  onSettings: () => void
}

function ProjectCard({ project, active, onSelect, index }: { project: Project; active: boolean; onSelect: () => void; index: number }) {
  const stats = countStatuses(project.statuses, allCheckableIds)
  // Same rule as `devkit.mjs verdict`. The personal checklist is not a release, so it gets none.
  const verdict = project.id === GENERAL_ID ? null : stats.gap ? 'Not yet' : stats.done ? 'Ship' : null
  const problem = project.missing ? 'Folder not found' : project.broken ? 'Marks file damaged' : null

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      title={project.path || 'Your personal checklist'}
      className="project-card"
      style={{ '--i': index } as CSSProperties}
    >
      <ProgressRing percent={stats.percent} size={52} stroke={5}>
        <span className="text-xs font-semibold tabular-nums">{percentLabel(stats)}</span>
      </ProgressRing>
      <span className="min-w-0">
        <span className="block truncate text-base font-semibold">{project.name}</span>
        <span className="mt-0.5 block truncate text-sm text-[var(--muted)]">
          {problem ? (
            <span className="text-[var(--status-gap)]">{problem}</span>
          ) : verdict ? (
            <>
              <span className={`font-semibold ${stats.gap ? 'text-[var(--status-gap)]' : 'text-[var(--status-done)]'}`}>{verdict}</span>
              {' · '}
              {stats.gap ? plural(stats.gap, 'gap') : `${stats.complete} done`}
            </>
          ) : stats.complete || stats.gap ? (
            <>
              {stats.complete} done
              {stats.gap > 0 && <span className="text-[var(--status-gap)]"> · {plural(stats.gap, 'gap')}</span>}
            </>
          ) : (
            'Not started'
          )}
        </span>
      </span>
    </button>
  )
}

export function HomePage({ onSearch, onSettings }: HomePageProps) {
  useDocumentTitle('Dev Kit · Offline engineering playbook')
  const { projects, active, selectProject, addProject, removeProject } = useProgress()
  const [removing, setRemoving] = useState(false)
  const lastSlug = getLastModule()
  const continueModule = modules.find((module) => module.slug === lastSlug) ?? modules[0]
  const hasStarted = Boolean(lastSlug && lastSlug !== 'start-here')

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [])

  return (
    <div className="min-h-screen">
      <AppHeader onSearch={onSearch} onSettings={onSettings} />

      <main className="page-enter mx-auto max-w-5xl px-6 pb-20 pt-10">
        <h1 className="sr-only">Dev Kit</h1>

        <section className="stagger grid grid-cols-3 gap-4 xl:grid-cols-4" aria-label="Projects">
          {projects.map((project, index) => (
            <ProjectCard
              key={project.id}
              project={project}
              index={index}
              active={project.id === active.id}
              onSelect={() => selectProject(project.id)}
            />
          ))}
          <button type="button" onClick={() => void addProject()} className="project-card project-card-add">
            <FolderPlus className="h-5 w-5" />
            Add project
          </button>
        </section>

        <section className="mt-14" aria-labelledby="active-title">
          <div className="flex items-center justify-between gap-4">
            <h2 id="active-title" className="min-w-0 truncate text-2xl font-semibold tracking-tight">{active.name}</h2>
            <div className="flex items-center gap-2">
              {active.id !== GENERAL_ID && (
                <button type="button" onClick={() => setRemoving(true)} className="button-quiet" aria-label={`Remove ${active.name} from the list`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <Link to={`/m/${continueModule.slug}`} className="primary-action group">
                {hasStarted ? 'Continue' : 'Start'}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
          {active.unmatched > 0 && (
            <p className="mt-2 text-sm text-[var(--muted)]">{plural(active.unmatched, 'older mark')} no longer match the checklist.</p>
          )}

          <div key={active.id} className="stagger mt-6 grid grid-cols-3 gap-4 xl:grid-cols-4">
            {modules.map((module, index) => (
              <ModuleTile key={module.slug} module={module} index={index} />
            ))}
          </div>
        </section>
      </main>

      <ConfirmDialog
        open={removing}
        title={`Remove ${active.name}?`}
        confirmLabel="Remove from list"
        onCancel={() => setRemoving(false)}
        onConfirm={() => {
          setRemoving(false)
          void removeProject(active.id)
        }}
      >
        It only leaves this list. The folder and its marks file stay where they are, and adding it again brings the marks back.
      </ConfirmDialog>
    </div>
  )
}
