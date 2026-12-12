import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Moon, Search, Settings2, Sun, Monitor } from 'lucide-react'
import { AppMark } from './AppMark'
import { ProgressBar } from './ProgressBar'
import { ModuleGlyph, moduleAccentStyle, shortName } from './ModuleCard'
import { useProgress } from '../lib/progress'
import { useTheme } from '../lib/theme'
import { runViewTransition } from '../lib/viewTransition'
import type { Module } from '../types/content'

interface AppHeaderProps {
  onSearch: () => void
  onSettings: () => void
  module?: Module
  percent?: number
}

function ThemeIcon({ mode }: { mode: 'system' | 'light' | 'dark' }) {
  if (mode === 'light') return <Sun className="h-4 w-4" />
  if (mode === 'dark') return <Moon className="h-4 w-4" />
  return <Monitor className="h-4 w-4" />
}

export function AppHeader({ onSearch, onSettings, module, percent = 0 }: AppHeaderProps) {
  const navigate = useNavigate()
  const { mode, cycleMode } = useTheme()
  const { active } = useProgress()
  const themeLabel = mode === 'system' ? 'System' : mode === 'light' ? 'Light' : 'Dark'
  const shortcutLabel = window.devkit?.platform === 'darwin' ? '⌘ F' : 'Ctrl F'

  return (
    <header className="glass sticky top-0 z-40" style={module ? moduleAccentStyle(module) : undefined}>
      <div className="mx-auto flex h-14 items-center gap-2.5 px-4 sm:gap-3 sm:px-6 lg:px-8">
        {module ? (
          <>
            <button
              type="button"
              onClick={() => runViewTransition('morph', () => navigate('/'))}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--panel)] text-[var(--muted)] transition hover:border-[var(--accent)]/35 hover:text-[var(--text)]"
              aria-label="Back to all modules"
              title="Back to all modules"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <ModuleGlyph module={module} className="h-4 w-4 shrink-0 text-[var(--module-color)]" />
            <p className="min-w-0 flex-1 truncate text-sm font-semibold">{shortName(module)}</p>
            <span className="project-chip">{active.name}</span>
          </>
        ) : (
          <Link to="/" className="flex min-w-0 items-center gap-2.5" aria-label="Dev Kit home">
            <AppMark size={28} />
            <span className="text-sm font-semibold tracking-tight">Dev Kit</span>
          </Link>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onSearch}
            className="flex h-9 items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--panel)] px-2.5 text-sm text-[var(--muted)] transition hover:border-[var(--accent)]/35 hover:text-[var(--text)] sm:px-3"
            aria-label="Search the playbook"
            title={`Search (${shortcutLabel})`}
          >
            <Search className="h-4 w-4" />
            <span className="hidden md:inline">Search</span>
          </button>
          <button
            type="button"
            onClick={(event) => {
              const box = event.currentTarget.getBoundingClientRect()
              const root = document.documentElement
              root.style.setProperty('--reveal-x', `${box.left + box.width / 2}px`)
              root.style.setProperty('--reveal-y', `${box.top + box.height / 2}px`)
              runViewTransition('theme', cycleMode)
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--panel)] text-[var(--muted)] transition hover:border-[var(--accent)]/35 hover:text-[var(--text)]"
            aria-label={`Theme: ${themeLabel}. Change theme`}
            title={`Theme: ${themeLabel} (click to change)`}
          >
            <span key={mode} className="spin-in">
              <ThemeIcon mode={mode} />
            </span>
          </button>
          <button
            type="button"
            onClick={onSettings}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--panel)] text-[var(--muted)] transition hover:border-[var(--accent)]/35 hover:text-[var(--text)]"
            aria-label="Open settings"
            title="Settings"
          >
            <Settings2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      {module && <ProgressBar percent={percent} height={2} className="absolute inset-x-0 -bottom-px" />}
    </header>
  )
}
