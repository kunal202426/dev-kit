import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Moon, Search, Settings2, Sun, Monitor } from 'lucide-react'
import { AppMark } from './AppMark'
import { ProgressRing } from './ProgressRing'
import { ModuleGlyph, moduleAccentStyle } from './ModuleCard'
import { useTheme } from '../lib/theme'
import type { Module } from '../types/content'

interface AppHeaderProps {
  onSearch: () => void
  onSettings: () => void
  module?: Module
  percent?: number
  complete?: number
  total?: number
}

function ThemeIcon({ mode }: { mode: 'system' | 'light' | 'dark' }) {
  if (mode === 'light') return <Sun className="h-4 w-4" />
  if (mode === 'dark') return <Moon className="h-4 w-4" />
  return <Monitor className="h-4 w-4" />
}

export function AppHeader({ onSearch, onSettings, module, percent = 0, complete = 0, total = 0 }: AppHeaderProps) {
  const navigate = useNavigate()
  const { mode, cycleMode } = useTheme()
  const themeLabel = mode === 'system' ? 'System' : mode === 'light' ? 'Light' : 'Dark'
  const shortcutLabel = window.devkit?.platform === 'darwin' ? '⌘ F' : 'Ctrl F'

  return (
    <header className="glass sticky top-0 z-40" style={module ? moduleAccentStyle(module) : undefined}>
      <div className="mx-auto flex h-14 max-w-screen-2xl items-center gap-2.5 px-4 sm:gap-3 sm:px-6 lg:px-8">
        {module ? (
          <>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--panel)] text-[var(--muted)] transition hover:border-[var(--accent)]/35 hover:text-[var(--text)]"
              aria-label="Back to all modules"
              title="Back to all modules"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <span className="module-icon-tile module-icon-tile-small text-[var(--accent-ink)]">
              <ModuleGlyph module={module} className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold leading-tight">{module.title}</p>
              <p className="mt-0.5 truncate text-xs text-[var(--muted)]">
                {complete} of {total} complete <span className="px-1">·</span> {percent}%
              </p>
            </div>
          </>
        ) : (
          <Link to="/" className="group flex min-w-0 items-center gap-2.5 rounded-lg pr-2" aria-label="Dev Kit home">
            <AppMark size={32} />
            <span className="min-w-0">
              <span className="block text-sm font-bold leading-tight tracking-tight">Dev Kit</span>
              <span className="hidden text-xs text-[var(--muted)] sm:block">Offline engineering playbook</span>
            </span>
          </Link>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {module && (
            <ProgressRing
              percent={percent}
              size={34}
              stroke={3.5}
              className="mr-1 hidden sm:inline-flex"
              label={`${module.title}: ${percent}% complete`}
            >
              <span className="text-xs font-bold tabular-nums">{percent}%</span>
            </ProgressRing>
          )}
          <button
            type="button"
            onClick={onSearch}
            className="flex h-9 items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--panel)] px-2.5 text-sm text-[var(--muted)] transition hover:border-[var(--accent)]/35 hover:text-[var(--text)] sm:px-3"
            aria-label="Search the playbook"
            title={`Search (${shortcutLabel})`}
          >
            <Search className="h-4 w-4" />
            <span className="hidden md:inline">Search</span>
            <kbd className="hidden rounded border border-[var(--border)] bg-[var(--panel-muted)] px-1.5 py-0.5 text-xs font-medium text-[var(--muted)] lg:inline">
              {shortcutLabel}
            </kbd>
          </button>
          <button
            type="button"
            onClick={cycleMode}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--panel)] text-[var(--muted)] transition hover:border-[var(--accent)]/35 hover:text-[var(--text)]"
            aria-label={`Theme: ${themeLabel}. Change theme`}
            title={`Theme: ${themeLabel} (click to change)`}
          >
            <ThemeIcon mode={mode} />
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
    </header>
  )
}
