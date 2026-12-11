import type { CSSProperties, ReactNode } from 'react'

interface ProgressRingProps {
  percent: number
  size?: number
  stroke?: number
  color?: string
  trackColor?: string
  label?: string
  children?: ReactNode
  className?: string
}

export function ProgressRing({
  percent,
  size = 64,
  stroke = 7,
  color = 'var(--accent)',
  trackColor = 'var(--ring-track)',
  label,
  children,
  className = '',
}: ProgressRingProps) {
  const safePercent = Math.max(0, Math.min(100, Math.round(percent)))
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - safePercent / 100)

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? `${safePercent}% complete`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={trackColor} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="progress-ring-value"
          style={{ '--ring-length': circumference } as CSSProperties}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">{children ?? <span className="text-xs font-bold tabular-nums">{safePercent}%</span>}</span>
    </div>
  )
}
