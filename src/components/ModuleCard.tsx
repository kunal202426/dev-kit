import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  BookOpenCheck,
  Bot,
  Compass,
  Database,
  FlaskConical,
  LockKeyhole,
  ListChecks,
  Monitor,
  Plug,
  Rocket,
  ShieldCheck,
  Smartphone,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { ProgressRing } from './ProgressRing'
import { ProgressBar } from './ProgressBar'
import { useProgress } from '../lib/progress'
import type { Module } from '../types/content'

export function moduleLabel(module: Module): string {
  const match = module.title.match(/^(\d{2})\b/)
  return match ? `Module ${match[1]}` : 'Start here'
}

export function moduleAccentStyle(module: Module): CSSProperties {
  const number = module.slug.match(/^(\d{2})-/)?.[1]
  const token = number ? `--module-${number}` : '--module-start'
  return {
    '--accent': `var(${token})`,
    '--accent-ink': `var(${token})`,
    '--accent-soft': `color-mix(in srgb, var(${token}) 13%, transparent)`,
  } as CSSProperties
}

const MODULE_GLYPHS: Record<string, LucideIcon> = {
  start: Compass,
  '01': ListChecks,
  '02': ShieldCheck,
  '03': Plug,
  '04': Database,
  '05': Monitor,
  '06': Smartphone,
  '07': Rocket,
  '08': LockKeyhole,
  '09': FlaskConical,
  '10': Bot,
}

export function ModuleGlyph({ module, className = 'h-7 w-7' }: { module: Module; className?: string }) {
  const number = module.slug.match(/^(\d{2})-/)?.[1]
  const Icon = MODULE_GLYPHS[number ?? 'start'] ?? BookOpenCheck
  return <Icon className={className} strokeWidth={1.8} aria-hidden="true" />
}

interface ModuleCardProps {
  module: Module
  featured?: boolean
}

export function ModuleCard({ module, featured = false }: ModuleCardProps) {
  const { counts } = useProgress()
  const stats = counts(module.stats.checkableIds)

  return (
    <Link
      to={`/m/${module.slug}`}
      style={moduleAccentStyle(module)}
      data-module={module.slug}
      className={`module-card surface group block ${featured ? 'sm:col-span-2' : ''}`}
      aria-label={`Open ${module.title}`}
    >
      <div className="module-card-header flex items-start gap-4 p-5">
        <span className="module-icon-tile text-[var(--accent-ink)]"><ModuleGlyph module={module} /></span>
        <span className="min-w-0 flex-1 pt-1">
          <span className="block text-xs font-bold uppercase tracking-[0.12em] text-[var(--accent-ink)]">{moduleLabel(module)}</span>
          <span className="mt-1 block text-base font-bold leading-snug tracking-tight text-[var(--text)] sm:text-lg">
            {module.title}
          </span>
        </span>
        <ProgressRing
          percent={stats.percent}
          size={56}
          stroke={5}
          color="var(--accent)"
          label={`${module.title}: ${stats.percent}% complete`}
        >
          <span className="text-xs font-bold tabular-nums">{stats.percent}%</span>
        </ProgressRing>
      </div>

      <div className="p-5 pt-4">
        <div className="mt-4 flex items-center gap-3">
          <ProgressBar percent={stats.percent} color="var(--accent)" height={6} className="flex-1" />
          <span className="shrink-0 text-xs font-bold tabular-nums text-[var(--accent-ink)]">{stats.percent}%</span>
        </div>
        <span className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[var(--muted)]">
          <span className="font-semibold text-[var(--text)]">{stats.complete}/{stats.total} complete</span>
          <span>{stats.todo} open</span>
          <span>{module.stats.sections} sections</span>
          <span>{module.stats.checkable} checks</span>
          {stats.gap > 0 && <span className="font-semibold text-[var(--status-gap)]">{stats.gap} gaps</span>}
        </span>
      </div>

      <span className="flex items-center justify-between border-t border-[var(--border)] px-5 py-3 text-sm font-semibold text-[var(--accent-ink)]">
        Open <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </span>
    </Link>
  )
}
