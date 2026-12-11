import rawContent from '../generated/content.json'
import type {
  Block,
  Content,
  FlatCheckable,
  ItemLocation,
  Module,
  ModuleIndex,
  Section,
  Subsection,
} from '../types/content'

export const content = rawContent as Content
export const modules = content.modules

export const moduleBySlug = new Map(modules.map((module) => [module.slug, module]))

export const allCheckableIds = modules.flatMap((module) => module.stats.checkableIds)

export function stripInline(value: string): string {
  return value
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*|__/g, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function truncate(value: string, max = 120): string {
  const text = stripInline(value)
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim()}...`
}

function checkableIdsFromBlocks(blocks: Block[]): string[] {
  const ids: string[] = []
  for (const block of blocks) {
    if (block.type === 'item' || block.type === 'scenario') ids.push(block.id)
    if (block.type === 'table') for (const row of block.rows) ids.push(row.id)
  }
  return ids
}

function collectFromSection(
  section: Section,
  module: Module,
  items: FlatCheckable[],
  locationByItemId: Map<string, ItemLocation>,
  sectionItemIds: Map<string, string[]>,
  subsectionItemIds: Map<string, string[]>,
): void {
  const sectionIds = checkableIdsFromBlocks(section.blocks)
  const addBlock = (block: Block, subsection?: Subsection) => {
    const base = {
      moduleSlug: module.slug,
      moduleTitle: module.title,
      moduleEmoji: module.emoji,
      sectionId: section.id,
      sectionTitle: section.title,
      subsectionId: subsection?.id,
      subsectionTitle: subsection?.title,
    }

    if (block.type === 'scenario') {
      items.push({
        ...base,
        id: block.id,
        kind: 'scenario',
        title: block.scenarioId,
        text: [block.title, block.problem, block.fix].filter(Boolean).join(' '),
        block,
      })
      locationByItemId.set(block.id, { sectionId: section.id, subsectionId: subsection?.id })
      return
    }

    if (block.type === 'item') {
      items.push({
        ...base,
        id: block.id,
        kind: 'item',
        title: truncate(block.text, 90),
        text: block.text,
        block,
      })
      locationByItemId.set(block.id, { sectionId: section.id, subsectionId: subsection?.id })
      return
    }

    if (block.type === 'table') {
      for (const row of block.rows) {
        items.push({
          ...base,
          id: row.id,
          kind: 'table-row',
          title: row.title || row.badge,
          text: [row.badge, row.title, row.body].filter(Boolean).join(' '),
          row,
        })
        locationByItemId.set(row.id, { sectionId: section.id, subsectionId: subsection?.id })
      }
    }
  }

  for (const block of section.blocks) {
    addBlock(block)
    if (block.type === 'item' || block.type === 'scenario') sectionIds.push(block.id)
    if (block.type === 'table') for (const row of block.rows) sectionIds.push(row.id)
  }

  for (const subsection of section.subsections) {
    const subsectionIds: string[] = []
    for (const block of subsection.blocks) {
      addBlock(block, subsection)
      if (block.type === 'item' || block.type === 'scenario') subsectionIds.push(block.id)
      if (block.type === 'table') for (const row of block.rows) subsectionIds.push(row.id)
    }
    subsectionItemIds.set(subsection.id, subsectionIds)
    sectionIds.push(...subsectionIds)
  }

  sectionItemIds.set(section.id, [...new Set(sectionIds)])
}

const indexCache = new Map<string, ModuleIndex>()

export function getModuleIndex(module: Module): ModuleIndex {
  const cached = indexCache.get(module.slug)
  if (cached) return cached

  const items: FlatCheckable[] = []
  const locationByItemId = new Map<string, ItemLocation>()
  const sectionItemIds = new Map<string, string[]>()
  const subsectionItemIds = new Map<string, string[]>()

  for (const section of module.sections) {
    collectFromSection(section, module, items, locationByItemId, sectionItemIds, subsectionItemIds)
  }

  const index: ModuleIndex = {
    items,
    byId: new Map(items.map((item) => [item.id, item])),
    locationByItemId,
    sectionItemIds,
    subsectionItemIds,
  }
  indexCache.set(module.slug, index)
  return index
}

export function findSection(module: Module, sectionId: string): Section | undefined {
  return module.sections.find((section) => section.id === sectionId)
}

export function findItem(module: Module, itemId: string): FlatCheckable | undefined {
  return getModuleIndex(module).byId.get(itemId)
}

export function getNeighbors(slug: string): { previous: Module | null; next: Module | null } {
  const index = modules.findIndex((module) => module.slug === slug)
  return {
    previous: index > 0 ? modules[index - 1] : null,
    next: index >= 0 && index < modules.length - 1 ? modules[index + 1] : null,
  }
}

