import { useEffect, useState } from 'react'
import { AppMark } from './AppMark'
import { Modal } from './Modal'
import { content } from '../lib/content'
import type { AppInfo } from '../types/electron'

interface AboutDialogProps {
  open: boolean
  onClose: () => void
}

export function AboutDialog({ open, onClose }: AboutDialogProps) {
  const [info, setInfo] = useState<AppInfo | null>(null)

  useEffect(() => {
    if (!open || !window.devkit) return
    let active = true
    void window.devkit.getAppInfo().then((value) => {
      if (active) setInfo(value)
    })
    return () => {
      active = false
    }
  }, [open])

  const generated = new Date(content.generatedAt)

  return (
    <Modal open={open} onClose={onClose} size="md" title="About Dev Kit">
      <div className="flex flex-col items-center text-center">
        <AppMark size={68} />
        <h3 className="mt-4 text-xl font-bold tracking-tight">Dev Kit</h3>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Version {info?.version ?? '1.0.0'} · Offline desktop edition
        </p>
        <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--muted)]">
          A complete reader and progress tracker for the Dev Kit Master playbook. The source Markdown stays read-only; this
          app only reads it at build time and bundles the result.
        </p>
        <dl className="mt-5 w-full divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] text-left text-sm">
          <div className="flex items-center justify-between gap-4 px-4 py-2.5">
            <dt className="text-[var(--muted)]">Modules</dt>
            <dd className="font-semibold tabular-nums">{content.modules.length}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-2.5">
            <dt className="text-[var(--muted)]">Checkable items</dt>
            <dd className="font-semibold tabular-nums">{content.totals.checkable.toLocaleString()}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-2.5">
            <dt className="text-[var(--muted)]">Content built</dt>
            <dd className="font-medium">{Number.isNaN(generated.getTime()) ? content.generatedAt : generated.toLocaleString()}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-2.5">
            <dt className="text-[var(--muted)]">Source</dt>
            <dd className="truncate font-mono text-xs">{content.source}</dd>
          </div>
          {info?.electron && (
            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
              <dt className="text-[var(--muted)]">Electron</dt>
              <dd className="font-mono text-xs">{info.electron}</dd>
            </div>
          )}
        </dl>
        <p className="mt-4 text-xs text-[var(--muted)]">
          No accounts, no telemetry, no network calls. The general checklist is stored in the app data folder; a project&apos;s marks are stored in its own .agent folder.
        </p>
      </div>
    </Modal>
  )
}
