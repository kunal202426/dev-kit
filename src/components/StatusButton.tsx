import { AlertTriangle, Circle, CircleCheck, MinusCircle } from 'lucide-react'
import type { Status } from '../types/content'

const STATUS_LABELS: Record<Status, string> = {
  todo: 'Todo',
  done: 'Done',
  na: 'N/A',
  gap: 'Gap',
}

const STATUS_ICONS = {
  todo: Circle,
  done: CircleCheck,
  na: MinusCircle,
  gap: AlertTriangle,
}

interface StatusButtonProps {
  status: Status
  onCycle: () => void
  size?: 'sm' | 'md'
}

export function StatusButton({ status, onCycle, size = 'md' }: StatusButtonProps) {
  const Icon = STATUS_ICONS[status]
  const spacing = size === 'sm' ? 'gap-1 px-2.5 py-1.5' : 'gap-1.5 px-3 py-2'
  const iconSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation()
        onCycle()
      }}
      className={`status-control inline-flex shrink-0 items-center justify-center ${spacing} active:scale-95`}
      aria-label={`Status: ${STATUS_LABELS[status]}. Click to change.`}
      title={`${STATUS_LABELS[status]} - click to cycle`}
      data-status={status}
    >
      <Icon className={iconSize} strokeWidth={2.2} />
      <span>{STATUS_LABELS[status]}</span>
    </button>
  )
}

export function statusLabel(status: Status): string {
  return STATUS_LABELS[status]
}
