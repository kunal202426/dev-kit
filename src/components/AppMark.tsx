interface AppMarkProps {
  size?: number
  className?: string
}

export function AppMark({ size = 36, className = '' }: AppMarkProps) {
  return (
    <span
      className={`app-mark relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[28%] text-[var(--brand-mark-ink)] shadow-soft ${className}`}
      style={{
        width: size,
        height: size,
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" width={size * 0.62} height={size * 0.62} fill="none">
        <path d="M7 16.5 12.6 22 25 9.5" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="app-mark-highlight pointer-events-none absolute inset-0" />
    </span>
  )
}
