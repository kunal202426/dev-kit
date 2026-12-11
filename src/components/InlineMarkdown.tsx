import type { ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'
import { openExternalUrl } from '../lib/openExternal'

const TOKEN_PATTERN = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|\*[^*]+\*)/g

function renderLink(label: string, url: string, key: string): ReactNode {
  const safe = /^https?:\/\//i.test(url)
  if (!safe) return <span key={key}>{label}</span>
  return (
    <button
      key={key}
      type="button"
      onClick={(event) => {
        event.stopPropagation()
        openExternalUrl(url)
      }}
      className="inline items-baseline gap-1 rounded-sm font-medium text-sky-700 underline decoration-sky-300 decoration-1 underline-offset-2 transition hover:text-sky-900 hover:decoration-sky-500 dark:text-sky-300 dark:decoration-sky-700 dark:hover:text-sky-100"
      title={url}
    >
      {label}
      <ExternalLink className="ml-0.5 inline h-3 w-3 align-baseline" />
    </button>
  )
}

function renderToken(token: string, key: number): ReactNode {
  if (token.startsWith('**') && token.endsWith('**')) {
    return (
      <strong key={key} className="font-semibold text-[var(--text)]">
        <InlineMarkdown text={token.slice(2, -2)} />
      </strong>
    )
  }
  if (token.startsWith('`') && token.endsWith('`')) {
    return (
      <code
        key={key}
        className="rounded-md border border-[var(--border)] bg-[var(--panel-muted)] px-1.5 py-0.5 font-mono text-[0.86em] text-[var(--text)]"
      >
        {token.slice(1, -1)}
      </code>
    )
  }
  if (token.startsWith('[')) {
    const match = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
    if (match) return renderLink(match[1], match[2], String(key))
  }
  if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
    return (
      <em key={key} className="italic text-[var(--text)]">
        <InlineMarkdown text={token.slice(1, -1)} />
      </em>
    )
  }
  return <span key={key}>{token}</span>
}

export function InlineMarkdown({ text, className = '' }: { text: string; className?: string }) {
  const parts: ReactNode[] = []
  const pattern = new RegExp(TOKEN_PATTERN.source, 'g')
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(<span key={`text-${lastIndex}`}>{text.slice(lastIndex, match.index)}</span>)
    }
    parts.push(renderToken(match[0], match.index))
    lastIndex = match.index + match[0].length
  }

  if (lastIndex < text.length) {
    parts.push(<span key={`text-${lastIndex}`}>{text.slice(lastIndex)}</span>)
  }

  return <span className={className}>{parts.length ? parts : text}</span>
}
