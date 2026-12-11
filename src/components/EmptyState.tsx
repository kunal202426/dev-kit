import type { ReactNode } from 'react'
import { SearchX } from 'lucide-react'

export function EmptyState({
  title,
  children,
  action,
  icon,
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="surface flex flex-col items-center justify-center rounded-2xl px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
        {icon ?? <SearchX className="h-6 w-6" />}
      </span>
      <h3 className="mt-4 text-base font-semibold">{title}</h3>
      {children && <div className="mt-1.5 max-w-md text-sm leading-relaxed text-[var(--muted)]">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
