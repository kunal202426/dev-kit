import type { CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  BookOpenCheck,
  Bot,
  Brain,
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
import { ProgressBar } from './ProgressBar'
import { useProgress } from '../lib/progress'
import { plural } from '../lib/plural'
import { runViewTransition } from '../lib/viewTransition'
import type { Module } from '../types/content'

export function moduleLabel(module: Module): string {
  const match = module.title.match(/^(\d{2})\b/)
  return match ? `Module ${match[1]}` : 'Start here'
}

export function moduleAccentStyle(module: Module): CSSProperties {
  const number = module.slug.match(/^(\d{2})-/)?.[1]
  return { '--module-color': `var(${number ? `--module-${number}` : '--module-start'})` } as CSSProperties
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
  '11': Brain,
}

export function ModuleGlyph({ module, className = 'h-7 w-7' }: { module: Module; className?: string }) {
  const number = module.slug.match(/^(\d{2})-/)?.[1]
  const Icon = MODULE_GLYPHS[number ?? 'start'] ?? BookOpenCheck
  return <Icon className={className} strokeWidth={1.8} aria-hidden="true" />
}

export function moduleName(module: Module): string {
  return module.title.replace(/^\d{2}\s*[\u2014:]\s*/, '')
}

const SHORT_NAMES: Record<string, string> = {
  start: 'Start here',
  '01': 'Edge cases',
  '02': 'Security',
  '03': 'Backend',
  '04': 'Database',
  '05': 'Frontend',
  '06': 'Mobile',
  '07': 'Deployment',
  '08': 'Privacy',
  '09': 'Testing',
  '10': 'AI guardrails',
  '11': 'Fundamentals',
}

export function shortName(module: Module): string {
  return SHORT_NAMES[module.slug.match(/^(\d{2})-/)?.[1] ?? 'start'] ?? moduleName(module)
}

export function ModuleTile({ module, index }: { module: Module; index: number }) {
  const { counts } = useProgress()
  const stats = counts(module.stats.checkableIds)
  const navigate = useNavigate()

  return (
    <Link
      to={`/m/${module.slug}`}
      onClick={(event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return
        event.preventDefault()
        // Naming only the clicked tile lets it grow into the module header.
        event.currentTarget.style.viewTransitionName = 'module-panel'
        runViewTransition('morph', () => navigate(`/m/${module.slug}`))
      }}
      style={{ ...moduleAccentStyle(module), '--i': index } as CSSProperties}
      data-module={module.slug}
      className="module-tile"
      title={moduleName(module)}
    >
      <ModuleGlyph module={module} className="h-6 w-6 text-[var(--module-color)]" />
      <span className="mt-4 flex items-baseline justify-between gap-2">
        <span className="truncate text-base font-semibold">{shortName(module)}</span>
        {stats.gap > 0 && <span className="shrink-0 text-xs font-semibold text-[var(--status-gap)]">{plural(stats.gap, 'gap')}</span>}
      </span>
      <span className="mt-3 block">
        <ProgressBar percent={stats.percent} height={4} />
      </span>
    </Link>
  )
}
