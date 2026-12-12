import { useMemo } from 'react'
import {
  Download,
  Keyboard,
  Minus,
  Monitor,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
  Upload,
  Info,
} from 'lucide-react'
import { Modal } from './Modal'
import { ProgressRing } from './ProgressRing'
import { useProgress } from '../lib/progress'
import { useFontSize } from '../lib/fontSize'
import { useTheme } from '../lib/theme'
import { useToast } from '../lib/toast'
import { allCheckableIds, modules } from '../lib/content'
import type { ThemeMode } from '../lib/theme'

interface SettingsDialogProps {
  open: boolean
  onClose: () => void
  onShowShortcuts: () => void
  onShowAbout: () => void
}

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
]

const THEME_SWATCHES: Record<ThemeMode, string> = {
  system: 'var(--swatch-system)',
  light: 'var(--swatch-light)',
  dark: 'var(--swatch-dark)',
}

export function SettingsDialog({ open, onClose, onShowShortcuts, onShowAbout }: SettingsDialogProps) {
  const { mode, setMode } = useTheme()
  const { size, increase, decrease, reset, canIncrease, canDecrease } = useFontSize()
  const { active, counts, exportToFile, importFromFile, replaceStatuses, resetAll } = useProgress()
  const { showToast } = useToast()
  const stats = useMemo(() => counts(allCheckableIds), [counts])

  const onExport = async () => {
    const result = await exportToFile()
    if (result.canceled) return
    if (!result.ok) {
      showToast(result.error ?? 'Could not export progress.', 'error')
      return
    }
    showToast(result.path ? `Progress exported to ${result.path}` : 'Progress exported.', 'success')
  }

  const onImport = async () => {
    const result = await importFromFile()
    if (result.canceled) return
    if (!result.ok) {
      showToast(result.error ?? 'Could not import progress.', 'error')
      return
    }
    const count = result.count ?? 0
    const confirmed = window.confirm(
      `Import ${count} saved status${count === 1 ? '' : 'es'} and replace the marks in ${active.name}?`,
    )
    if (!confirmed) return
    replaceStatuses(result.statuses ?? {})
    showToast(`Imported ${count} status${count === 1 ? '' : 'es'}.`, 'success')
  }

  const onReset = () => {
    const confirmed = window.confirm(`Reset all marks in ${active.name}? Other projects are not touched.`)
    if (!confirmed) return
    resetAll()
    showToast(`All marks in ${active.name} reset.`, 'success')
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Settings"
      description={`Reading and appearance. Export, import and reset apply to ${active.name}.`}
      size="lg"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[var(--muted)]">Progress saves automatically on this computer.</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[var(--action-bg)] px-4 py-2 text-sm font-semibold text-[var(--action-text)] transition hover:opacity-90"
          >
            Done
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        <section>
          <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--muted)]">Appearance</h3>
          <div className="mt-2.5 grid grid-cols-3 gap-2.5">
            {THEME_OPTIONS.map((option) => {
              const Icon = option.icon
              const active = mode === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setMode(option.value)}
                  aria-pressed={active}
                  className={`flex flex-col overflow-hidden rounded-2xl border text-left transition ${
                    active ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/25' : 'border-[var(--border)] hover:border-[var(--accent)]/40'
                  }`}
                >
                  <span className="h-12 w-full" style={{ background: THEME_SWATCHES[option.value] }} />
                  <span className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold">
                    <Icon className="h-3.5 w-3.5" />
                    {option.label}
                  </span>
                </button>
              )
            })}
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">System follows your OS setting and updates live.</p>
        </section>

        <section>
          <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--muted)]">Reading size</h3>
          <div className="mt-2.5 flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--panel-muted)] p-3">
            <button
              type="button"
              onClick={decrease}
              disabled={!canDecrease}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--panel)] transition hover:border-[var(--accent)]/40 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Decrease reading size"
            >
              <Minus className="h-4 w-4" />
            </button>
            <div className="min-w-[5rem] text-center">
              <span className="block text-lg font-bold tabular-nums leading-none">{size}px</span>
              <span className="text-xs uppercase tracking-wide text-[var(--muted)]">Body text</span>
            </div>
            <button
              type="button"
              onClick={increase}
              disabled={!canIncrease}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--panel)] transition hover:border-[var(--accent)]/40 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Increase reading size"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={reset}
              className="ml-auto flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--panel)] px-3 py-2 text-xs font-medium transition hover:border-[var(--accent)]/40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset to 17px
            </button>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">Shortcuts: Ctrl and +, Ctrl and -, Ctrl and 0.</p>
        </section>

        <section>
          <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--muted)]">Progress</h3>
          <div className="mt-2.5 flex flex-col gap-4 rounded-2xl border border-[var(--border)] p-4 sm:flex-row sm:items-center">
            <ProgressRing percent={stats.percent} size={78} stroke={8} color="var(--accent)">
              <span className="text-base font-bold tabular-nums">{stats.percent}%</span>
            </ProgressRing>
            <div className="grid flex-1 grid-cols-2 gap-x-5 gap-y-2 text-sm">
              <span className="flex items-center justify-between gap-2">
                <span className="text-[var(--muted)]">Complete</span>
                <span className="font-semibold tabular-nums">
                  {stats.complete}/{stats.total}
                </span>
              </span>
              <span className="flex items-center justify-between gap-2">
                <span className="text-[var(--muted)]">Open</span>
                <span className="font-semibold tabular-nums">{stats.todo}</span>
              </span>
              <span className="flex items-center justify-between gap-2">
                <span className="text-[var(--muted)]">Gaps</span>
                <span className="font-semibold tabular-nums text-[var(--status-gap)]">{stats.gap}</span>
              </span>
              <span className="flex items-center justify-between gap-2">
                <span className="text-[var(--muted)]">N/A</span>
                <span className="font-semibold tabular-nums">{stats.na}</span>
              </span>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onExport}
              className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--panel)] px-3 py-2 text-xs font-medium transition hover:border-[var(--accent)]/40"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={onImport}
              className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--panel)] px-3 py-2 text-xs font-medium transition hover:border-[var(--accent)]/40"
            >
              <Upload className="h-3.5 w-3.5" />
              Import JSON
            </button>
            <button
              type="button"
              onClick={onReset}
              className="flex items-center gap-1.5 rounded-xl border border-[var(--danger-soft-border)] bg-[var(--danger-soft-bg)] px-3 py-2 text-xs font-medium text-[var(--danger-soft-ink)] transition hover:brightness-95"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Reset all progress
            </button>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">
            Stored as JSON in the app data folder. Export to move progress to another computer.
          </p>
        </section>

        <section>
          <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--muted)]">Help</h3>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onShowShortcuts}
              className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--panel)] px-3 py-2 text-xs font-medium transition hover:border-[var(--accent)]/40"
            >
              <Keyboard className="h-3.5 w-3.5" />
              Keyboard shortcuts
            </button>
            <button
              type="button"
              onClick={onShowAbout}
              className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--panel)] px-3 py-2 text-xs font-medium transition hover:border-[var(--accent)]/40"
            >
              <Info className="h-3.5 w-3.5" />
              About Dev Kit
            </button>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[var(--muted)]">
            {modules.length} modules, {stats.total.toLocaleString()} checkable items, fully offline. No content leaves this
            computer.
          </p>
        </section>
      </div>
    </Modal>
  )
}
