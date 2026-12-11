import MiniSearch from 'minisearch'
import { modules, stripInline, truncate } from './content'
import type { Block, Module, Section, Subsection } from '../types/content'

export interface SearchDoc {
  id: string
  moduleSlug: string
  moduleTitle: string
  moduleEmoji: string
  sectionId: string
  sectionTitle: string
  subsectionId?: string
  subsectionTitle?: string
  itemId?: string
  blockId?: string
  kind: 'scenario' | 'item' | 'table-row' | 'prose' | 'code' | 'links' | 'section'
  title: string
  text: string
}

export interface SearchHit extends SearchDoc {
  score: number
}

function blockText(block: Block): string {
  if (block.type === 'prose' || block.type === 'group') return block.text
  if (block.type === 'item') return block.text
  if (block.type === 'scenario') return [block.title, block.problem, block.fix].filter(Boolean).join(' ')
  if (block.type === 'table') return block.rows.map((row) => row.cells.join(' ')).join(' ')
  if (block.type === 'code') return block.code
  if (block.type === 'links') return block.items.map((item) => `${item.text} ${item.note} ${item.url}`).join(' ')
  return ''
}

function addBlockDocs(
  docs: SearchDoc[],
  module: Module,
  section: Section,
  subsection: Subsection | undefined,
  blocks: Block[],
): void {
  const base = {
    moduleSlug: module.slug,
    moduleTitle: module.title,
    moduleEmoji: module.emoji,
    sectionId: section.id,
    sectionTitle: section.title,
    subsectionId: subsection?.id,
    subsectionTitle: subsection?.title,
  }

  for (const block of blocks) {
    if (block.type === 'item' || block.type === 'scenario') {
      docs.push({
        ...base,
        id: `doc-${block.id}`,
        itemId: block.id,
        blockId: block.id,
        kind: block.type === 'scenario' ? 'scenario' : 'item',
        title:
          block.type === 'scenario'
            ? `${block.scenarioId} ${stripInline(block.title)}`
            : truncate(block.text, 100),
        text: blockText(block),
      })
      continue
    }

    if (block.type === 'table') {
      for (const row of block.rows) {
        docs.push({
          ...base,
          id: `doc-${row.id}`,
          itemId: row.id,
          blockId: row.id,
          kind: 'table-row',
          title: [row.badge, row.title].filter(Boolean).join(' ') || truncate(row.body, 100),
          text: row.cells.join(' '),
        })
      }
      continue
    }

    if (block.type === 'code') {
      docs.push({
        ...base,
        id: `doc-${block.id}`,
        blockId: block.id,
        kind: 'code',
        title: `Code: ${truncate(block.code.split('\n')[0] ?? '', 90)}`,
        text: block.code,
      })
      continue
    }

    if (block.type === 'links') {
      docs.push({
        ...base,
        id: `doc-${block.id}`,
        blockId: block.id,
        kind: 'links',
        title: truncate(block.items.map((item) => item.text).join(', '), 100),
        text: blockText(block),
      })
      continue
    }

    if (block.type === 'group') continue

    docs.push({
      ...base,
      id: `doc-${block.id}`,
      blockId: block.id,
      kind: 'prose',
      title: truncate(block.text, 100),
      text: block.text,
    })
  }
}

export function buildSearchDocs(): SearchDoc[] {
  const docs: SearchDoc[] = []

  for (const module of modules) {
    for (const section of module.sections) {
      docs.push({
        id: `doc-heading-${section.id}`,
        moduleSlug: module.slug,
        moduleTitle: module.title,
        moduleEmoji: module.emoji,
        sectionId: section.id,
        sectionTitle: section.title,
        kind: 'section',
        title: section.title,
        text: '',
      })

      addBlockDocs(docs, module, section, undefined, section.blocks)
      for (const subsection of section.subsections) {
        docs.push({
          id: `doc-heading-${subsection.id}`,
          moduleSlug: module.slug,
          moduleTitle: module.title,
          moduleEmoji: module.emoji,
          sectionId: section.id,
          sectionTitle: section.title,
          subsectionId: subsection.id,
          subsectionTitle: subsection.title,
          kind: 'section',
          title: subsection.title,
          text: '',
        })
        addBlockDocs(docs, module, section, subsection, subsection.blocks)
      }
    }
  }

  return docs
}

export function createSearchIndex() {
  const index = new MiniSearch<SearchDoc>({
    fields: ['title', 'text', 'moduleTitle', 'sectionTitle', 'subsectionTitle'],
    storeFields: [
      'moduleSlug',
      'moduleTitle',
      'moduleEmoji',
      'sectionId',
      'sectionTitle',
      'subsectionId',
      'subsectionTitle',
      'itemId',
      'kind',
      'title',
      'text',
    ],
    idField: 'id',
    searchOptions: {
      boost: { title: 3, sectionTitle: 1.6, moduleTitle: 1.2, subsectionTitle: 1.4 },
      fuzzy: 0.2,
      prefix: true,
      combineWith: 'AND',
    },
  })
  index.addAll(buildSearchDocs())
  return index
}

export function searchDocs(index: ReturnType<typeof createSearchIndex>, query: string, limit = 60): SearchHit[] {
  const trimmed = query.trim()
  if (trimmed.length < 2) return []
  return index.search(trimmed).slice(0, limit) as unknown as SearchHit[]
}

export function makeSnippet(text: string, query: string, max = 180): string {
  const plain = stripInline(text)
  const lower = plain.toLowerCase()
  const needle = query.trim().toLowerCase()
  const index = needle ? lower.indexOf(needle) : -1
  if (index === -1) return truncate(plain, max)
  const start = Math.max(0, index - 50)
  const end = Math.min(plain.length, index + needle.length + max - 50)
  return `${start > 0 ? '...' : ''}${plain.slice(start, end).trim()}${end < plain.length ? '...' : ''}`
}
