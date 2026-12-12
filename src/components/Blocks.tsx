import { useState } from 'react'
import type { MouseEvent } from 'react'
import { Check, Copy, ExternalLink, Info } from 'lucide-react'
import { InlineMarkdown } from './InlineMarkdown'
import { MarkNoteLine } from './MarkNoteLine'
import { StatusButton } from './StatusButton'
import { useProgress } from '../lib/progress'
import { isBlockVisible, isGroupVisible, statusOf } from '../lib/filtering'
import type { FilterMode } from '../lib/filtering'
import { openExternalUrl } from '../lib/openExternal'
import type {
  Block,
  CodeBlock,
  GroupBlock,
  ItemBlock,
  LinksBlock,
  ProseBlock,
  ScenarioBlock,
  TableBlock,
  TableRow,
} from '../types/content'

interface BlockListProps {
  blocks: Block[]
  filter: FilterMode
  hideCompleted: boolean
  highlightId?: string
  compact?: boolean
  scenarioDensity?: 'comfortable' | 'compact'
}

function cardClickHandler(id: string, cycleStatus: (id: string) => void) {
  return (event: MouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement
    if (target.closest('a,button,input,select,textarea,summary,details')) return
    if (window.getSelection()?.toString()) return
    cycleStatus(id)
  }
}

function highlightClass(id: string, highlightId?: string): string {
  return highlightId === id ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg)]' : ''
}

function textExcerpt(text: string, maxLength: number): string | null {
  const plainText = text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

  if (plainText.length <= maxLength) return null

  const sentenceEnd = plainText.slice(0, maxLength).search(/[.!?](?=\s|$)/)
  if (sentenceEnd >= maxLength * 0.45) return plainText.slice(0, sentenceEnd + 1)

  const wordEnd = plainText.lastIndexOf(' ', maxLength)
  const end = wordEnd >= maxLength * 0.65 ? wordEnd : maxLength
  return `${plainText.slice(0, end).trimEnd()}…`
}

function TextPreview({ text, maxLength = 170 }: { text: string; maxLength?: number }) {
  const excerpt = textExcerpt(text, maxLength)

  if (!excerpt) return <InlineMarkdown text={text} />

  return (
    <div className="text-preview">
      <span>{excerpt}</span>
      <details className="text-preview-details">
        <summary>More</summary>
        <div className="text-preview-full">
          <InlineMarkdown text={text} />
        </div>
      </details>
    </div>
  )
}

// Entries written as "**Title.** detail" show the title and keep the rest one click away.
function ItemText({ text, maxLength }: { text: string; maxLength: number }) {
  const lead = text.match(/^\*\*(.+?)\*\*\s*(.+)$/s)
  if (!lead) return <TextPreview text={text} maxLength={maxLength} />

  return (
    <div className="text-preview">
      <span className="font-medium">
        <InlineMarkdown text={lead[1]} />
      </span>
      <details className="text-preview-details">
        <summary>More</summary>
        <div className="text-preview-full">
          <InlineMarkdown text={lead[2]} />
        </div>
      </details>
    </div>
  )
}

function ProseView({ block }: { block: ProseBlock }) {
  if (block.variant === 'note') {
    return (
      <div id={`block-${block.id}`} className="prose-note flex gap-3 rounded-2xl p-4">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--note-ink)]" />
        <div className="reading-text"><TextPreview text={block.text} maxLength={230} /></div>
      </div>
    )
  }

  if (block.variant === 'contents') {
    return (
      <div id={`block-${block.id}`} className="reading-text measure flex gap-3 text-[var(--muted)]">
        <span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-[var(--accent)]" />
        <div><TextPreview text={block.text} maxLength={210} /></div>
      </div>
    )
  }

  if (block.variant === 'label') {
    return (
      <h4 id={`block-${block.id}`} className="text-sm font-bold uppercase tracking-wide text-[var(--muted)]">
        <InlineMarkdown text={block.text} />
      </h4>
    )
  }

  return (
    <div id={`block-${block.id}`} className="reading-text measure">
      <TextPreview text={block.text} maxLength={230} />
    </div>
  )
}

function GroupView({ block }: { block: GroupBlock }) {
  return (
    <div className="flex items-center gap-3 pt-2" id={`block-${block.id}`}>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" aria-hidden="true" />
      <h4 className="text-sm font-bold uppercase tracking-wide">
        <InlineMarkdown text={block.text} />
      </h4>
      <span className="h-px flex-1 bg-[var(--border)]" aria-hidden="true" />
    </div>
  )
}

function ItemCard({
  block,
  status,
  onCycle,
  highlightId,
  compact,
}: {
  block: ItemBlock
  status: ReturnType<typeof statusOf>
  onCycle: () => void
  highlightId?: string
  compact: boolean
}) {
  return (
    <article
      id={`item-${block.id}`}
      data-status={status}
      onClick={cardClickHandler(block.id, () => onCycle())}
      className={`item-card relative cursor-pointer rounded-xl p-3.5 pl-3 sm:p-4 sm:pl-3.5 ${highlightClass(block.id, highlightId)}`}
    >
      <div className="flex items-start gap-3">
        <StatusButton status={status} onCycle={onCycle} size="sm" />
        <div className="item-body min-w-0 flex-1">
          {block.itemType === 'number' && (
            <span className="mr-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-[var(--accent-soft)] px-1 text-xs font-bold tabular-nums text-[var(--accent-ink)]">
              {block.number}
            </span>
          )}
          <div className="reading-text item-text">
            <ItemText text={block.text} maxLength={compact ? 90 : 110} />
          </div>
          {block.itemType === 'checkbox' && block.sourceChecked && (
            <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-[var(--source-checked-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--source-checked-ink)]">
              <Check className="h-2.5 w-2.5" /> Checked in source
            </span>
          )}
          <MarkNoteLine id={block.id} />
        </div>
      </div>
    </article>
  )
}

function ScenarioCard({
  block,
  status,
  onCycle,
  highlightId,
  density,
}: {
  block: ScenarioBlock
  status: ReturnType<typeof statusOf>
  onCycle: () => void
  highlightId?: string
  density: 'comfortable' | 'compact'
}) {
  return (
    <article
      id={`item-${block.id}`}
      data-status={status}
      data-density={density}
      className={`item-card scenario-card relative ${highlightClass(block.id, highlightId)}`}
    >
      <div className="flex items-start gap-4">
        <StatusButton status={status} onCycle={onCycle} size="sm" />
        <div className="min-w-0 flex-1">
          <h3 className="item-text reading-text font-medium">
            <span className="mr-2 font-mono text-xs text-[var(--faint)]">{block.scenarioId}</span>
            <InlineMarkdown text={block.title} />
          </h3>
          {(block.problem || block.fix) && (
            <details className="text-preview-details" open={density === 'comfortable' || undefined}>
              <summary>{block.fix ? 'Fix' : 'More'}</summary>
              <div className="text-preview-full reading-text space-y-3">
                {block.problem && (
                  <p className="text-[var(--muted)]">
                    <InlineMarkdown text={block.problem} />
                  </p>
                )}
                {block.fix && (
                  <div className="scenario-fix">
                    <InlineMarkdown text={block.fix} />
                  </div>
                )}
              </div>
            </details>
          )}
        </div>
      </div>
      <MarkNoteLine id={block.id} />
    </article>
  )
}

function TableRowCard({
  row,
  headers,
  status,
  onCycle,
  highlightId,
}: {
  row: TableRow
  headers: string[]
  status: ReturnType<typeof statusOf>
  onCycle: () => void
  highlightId?: string
}) {
  const [first, second, ...rest] = row.cells
  const hasTitle = row.cells.length >= 3
  return (
    <div
      id={`item-${row.id}`}
      data-status={status}
      onClick={cardClickHandler(row.id, onCycle)}
      className={`item-card relative flex cursor-pointer gap-3 rounded-lg p-3 ${highlightClass(row.id, highlightId)}`}
    >
      <StatusButton status={status} onCycle={onCycle} size="sm" />
      <div className="item-body min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {first && (
            <span className="rounded-md bg-[var(--panel-muted)] px-1.5 py-0.5 font-mono text-xs font-semibold text-[var(--text)]">
              <InlineMarkdown text={first} />
            </span>
          )}
          {hasTitle && second && (
            <span className="text-sm font-semibold">
              <InlineMarkdown text={second} />
            </span>
          )}
        </div>
        {hasTitle ? (
          rest.length > 0 && (
            <div className="reading-text item-text mt-1.5 text-[var(--muted)]">
              <TextPreview text={rest.join(' ')} maxLength={160} />
            </div>
          )
        ) : (
          second && (
            <div className="reading-text item-text mt-1">
              <TextPreview text={second} maxLength={160} />
            </div>
          )
        )}
        <p className="sr-only">{headers.join(', ')}</p>
        <MarkNoteLine id={row.id} />
      </div>
    </div>
  )
}

function TableView({
  block,
  filter,
  hideCompleted,
  statuses,
  onCycle,
  highlightId,
}: {
  block: TableBlock
  filter: FilterMode
  hideCompleted: boolean
  statuses: Record<string, ReturnType<typeof statusOf>>
  onCycle: (id: string) => void
  highlightId?: string
}) {
  const rows = block.rows.filter((row) => {
    const status = statusOf(statuses, row.id)
    if (hideCompleted && (status === 'done' || status === 'na')) return false
    if (filter === 'todo') return status === 'todo'
    if (filter === 'done') return status === 'done' || status === 'na'
    if (filter === 'gap') return status === 'gap'
    return true
  })

  if (rows.length === 0) return null

  return (
    <div className="surface overflow-hidden rounded-2xl">
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] bg-[var(--panel-muted)] px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
        {block.headers.map((header, index) => (
          <span key={`${header}-${index}`} className="after:mx-1.5 after:content-['·'] last:after:content-['']">
            {header}
          </span>
        ))}
      </div>
      <div className="divide-y divide-[var(--border)]">
        {rows.map((row) => (
          <TableRowCard
            key={row.id}
            row={row}
            headers={block.headers}
            status={statusOf(statuses, row.id)}
            onCycle={() => onCycle(row.id)}
            highlightId={highlightId}
          />
        ))}
      </div>
    </div>
  )
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const area = document.createElement('textarea')
      area.value = text
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      const ok = document.execCommand('copy')
      area.remove()
      return ok
    } catch {
      return false
    }
  }
}

function CodeView({ block }: { block: CodeBlock }) {
  const [copied, setCopied] = useState(false)

  const onCopy = async () => {
    const ok = await copyText(block.code)
    if (!ok) return
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="code-surface overflow-hidden rounded-2xl" id={`block-${block.id}`}>
      <div className="flex items-center justify-between gap-3 border-b border-[var(--code-control-border)] px-4 py-2.5">
        <span className="code-label font-mono text-xs font-semibold uppercase tracking-wide">
          {block.language || 'code'}
        </span>
        <button
          type="button"
          onClick={onCopy}
          className="flex items-center gap-1.5 rounded-lg border border-[var(--code-control-border)] bg-[var(--code-control-bg)] px-2 py-1 text-xs font-medium text-[var(--code-text)] transition hover:bg-[var(--code-control-hover)]"
          aria-label="Copy code"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="code-pre overflow-auto p-4 text-sm leading-relaxed">
        <code className="font-mono">{block.code}</code>
      </pre>
    </div>
  )
}

function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

function LinksView({ block }: { block: LinksBlock }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2" id={`block-${block.id}`}>
      {block.items.map((item, index) => (
        <button
          key={`${item.url}-${index}`}
          type="button"
          onClick={() => openExternalUrl(item.url)}
          className="surface flex items-start gap-3 rounded-2xl p-3.5 text-left transition hover:border-[var(--accent)]/40 hover:shadow-soft"
        >
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
            <ExternalLink className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold leading-snug">{item.text}</span>
            {item.note && (
              <div className="mt-0.5 text-xs leading-relaxed text-[var(--muted)]">
                <TextPreview text={item.note} maxLength={90} />
              </div>
            )}
            <span className="mt-1 block truncate font-mono text-xs text-[var(--muted)]">{domainOf(item.url)}</span>
          </span>
        </button>
      ))}
    </div>
  )
}

export function BlockList({ blocks, filter, hideCompleted, highlightId, compact = false, scenarioDensity = 'comfortable' }: BlockListProps) {
  const { statuses, getStatus, cycleStatus } = useProgress()

  const rendered = blocks.map((block, index) => {
    if (block.type === 'group') {
      if (!isGroupVisible(blocks, index, statuses, filter, hideCompleted)) return null
      return <GroupView key={block.id} block={block} />
    }

    if (block.type === 'item') {
      if (!isBlockVisible(block, statuses, filter, hideCompleted)) return null
      return (
        <ItemCard
          key={block.id}
          block={block}
          status={getStatus(block.id)}
          onCycle={() => cycleStatus(block.id)}
          highlightId={highlightId}
          compact={compact}
        />
      )
    }

    if (block.type === 'scenario') {
      if (!isBlockVisible(block, statuses, filter, hideCompleted)) return null
      return (
        <ScenarioCard
          key={block.id}
          block={block}
          status={getStatus(block.id)}
          onCycle={() => cycleStatus(block.id)}
          highlightId={highlightId}
          density={scenarioDensity}
        />
      )
    }

    if (block.type === 'table') {
      return (
        <TableView
          key={block.id}
          block={block}
          filter={filter}
          hideCompleted={hideCompleted}
          statuses={statuses}
          onCycle={cycleStatus}
          highlightId={highlightId}
        />
      )
    }

    if (block.type === 'code') return <CodeView key={block.id} block={block} />
    if (block.type === 'links') return <LinksView key={block.id} block={block} />
    if (block.type === 'prose') return <ProseView key={block.id} block={block} />
    return null
  })

  return <div className={`cascade ${compact ? 'space-y-3' : 'space-y-4'}`}>{rendered}</div>
}
