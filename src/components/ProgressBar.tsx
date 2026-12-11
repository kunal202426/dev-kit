interface ProgressBarProps {
  percent: number
  color?: string
  className?: string
  height?: number
}

export function ProgressBar({ percent, color = 'var(--accent)', className = '', height = 6 }: ProgressBarProps) {
  const safePercent = Math.max(0, Math.min(100, percent))
  return (
    <div
      className={`progress-track overflow-hidden rounded-full ${className}`}
      style={{ height }}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(safePercent)}
    >
      <div
        className="h-full rounded-full transition-[width] duration-500 ease-out"
        style={{ width: `${safePercent}%`, backgroundColor: color }}
      />
    </div>
  )
}
