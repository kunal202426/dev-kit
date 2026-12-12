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
import { ProgressRing } from './ProgressRing'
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

export function ModuleCard({ module, index }: { module: Module; index: number }) {
  const { counts } = useProgress()
  const stats = counts(module.stats.checkableIds)
  const navigate = useNavigate()

  return (
    <Link
      to={`/m/${module.slug}`}
      onClick={(event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return
        event.preventDefault()
        // Naming only the clicked card lets it grow into the module header.
        event.currentTarget.style.viewTransitionName = 'module-panel'
        runViewTransition('morph', () => navigate(`/m/${module.slug}`))
      }}
      style={{ ...moduleAccentStyle(module), '--i': index } as CSSProperties}
      data-module={module.slug}
      className="module-card glow group flex items-center gap-4 p-5"
      aria-label={`Open ${module.title}`}
    >
      <span className="module-icon-tile text-[var(--accent-ink)]"><ModuleGlyph module={module} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold text-[var(--accent-ink)]">{moduleLabel(module)}</span>
        <span className="mt-0.5 line-clamp-2 text-base font-semibold leading-snug text-[var(--text)]">
          {moduleName(module)}
        </span>
        {stats.gap > 0 && (
          <span className="mt-1 block text-xs font-semibold text-[var(--status-gap)]">{plural(stats.gap, 'gap')}</span>
        )}
      </span>
      <ProgressRing
        percent={stats.percent}
        size={48}
        stroke={4.5}
        label={`${module.title}: ${stats.percent}% complete`}
      />
    </Link>
  )
}
