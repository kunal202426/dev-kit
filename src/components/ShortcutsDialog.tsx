import { Modal } from './Modal'

interface ShortcutsDialogProps {
  open: boolean
  onClose: () => void
}

const SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ['Ctrl', 'F'], label: 'Search the whole playbook' },
  { keys: ['Ctrl', 'K'], label: 'Search from anywhere' },
  { keys: ['Ctrl', '+'], label: 'Increase reading size' },
  { keys: ['Ctrl', '-'], label: 'Decrease reading size' },
  { keys: ['Ctrl', '0'], label: 'Reset reading size to 17px' },
  { keys: ['Ctrl', 'Shift', 'E'], label: 'Export progress as JSON' },
  { keys: ['Ctrl', 'Shift', 'I'], label: 'Import progress from JSON' },
  { keys: ['↑', '↓'], label: 'Move through search results' },
  { keys: ['Enter'], label: 'Jump to the selected search result' },
  { keys: ['Esc'], label: 'Close search or a dialog' },
  { keys: ['Click'], label: 'Cycle a check: Todo, Done, N/A, Gap' },
]

export function ShortcutsDialog({ open, onClose }: ShortcutsDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Keyboard shortcuts"
      description="The menu has the same actions if you prefer a mouse."
      size="md"
      footer={
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[var(--action-bg)] px-4 py-2 text-sm font-semibold text-[var(--action-text)] transition hover:opacity-90"
          >
            Got it
          </button>
        </div>
      }
    >
      <ul className="divide-y divide-[var(--border)]">
        {SHORTCUTS.map((shortcut) => (
          <li key={shortcut.label} className="flex items-center justify-between gap-4 py-2.5">
            <span className="text-sm">{shortcut.label}</span>
            <span className="flex shrink-0 items-center gap-1">
              {shortcut.keys.map((key) => (
                <kbd
                  key={key}
                  className="rounded-md border border-[var(--border)] bg-[var(--panel-muted)] px-1.5 py-0.5 text-xs font-semibold text-[var(--text)]"
                >
                  {key}
                </kbd>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-[var(--muted)]">
        On macOS, use Cmd instead of Ctrl. The menu shows the exact accelerator for each action.
      </p>
    </Modal>
  )
}
