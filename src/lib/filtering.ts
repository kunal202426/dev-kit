import type { Block, Section, Status } from '../types/content'

export type FilterMode = 'all' | 'todo' | 'done' | 'gap'

export type StatusMap = Record<string, Status>

export const FILTER_LABELS: Record<FilterMode, string> = {
  all: 'All',
  todo: 'Todo',
  done: 'Done',
  gap: 'Gaps',
}

export function statusOf(statuses: StatusMap, id: string): Status {
  return statuses[id] ?? 'todo'
}

export function isCompleted(status: Status): boolean {
  return status === 'done' || status === 'na'
}

export function matchesFilter(status: Status, filter: FilterMode, hideCompleted: boolean): boolean {
  if (hideCompleted && isCompleted(status)) return false
  if (filter === 'all') return true
  if (filter === 'todo') return status === 'todo'
  if (filter === 'done') return isCompleted(status)
  return status === 'gap'
}

function checkableIdsOfBlock(block: Block): string[] {
  if (block.type === 'item' || block.type === 'scenario') return [block.id]
  if (block.type === 'table') return block.rows.map((row) => row.id)
  return []
}

export function blockCheckableCount(block: Block): number {
  return checkableIdsOfBlock(block).length
}

export function visibleBlockIds(block: Block, statuses: StatusMap, filter: FilterMode, hideCompleted: boolean): string[] {
  return checkableIdsOfBlock(block).filter((id) => matchesFilter(statusOf(statuses, id), filter, hideCompleted))
}

export function isBlockVisible(block: Block, statuses: StatusMap, filter: FilterMode, hideCompleted: boolean): boolean {
  const ids = checkableIdsOfBlock(block)
  if (ids.length === 0) return true
  return ids.some((id) => matchesFilter(statusOf(statuses, id), filter, hideCompleted))
}

export function hasVisibleContent(blocks: Block[], statuses: StatusMap, filter: FilterMode, hideCompleted: boolean): boolean {
  let hasCheckable = false
  for (const block of blocks) {
    if (blockCheckableCount(block) > 0) {
      hasCheckable = true
      if (isBlockVisible(block, statuses, filter, hideCompleted)) return true
    }
  }
  return !hasCheckable
}

export function sectionHasVisibleContent(section: Section, statuses: StatusMap, filter: FilterMode, hideCompleted: boolean): boolean {
  const hasCheckable =
    section.blocks.some((block) => blockCheckableCount(block) > 0) ||
    section.subsections.some((subsection) => subsection.blocks.some((block) => blockCheckableCount(block) > 0))
  if (!hasCheckable) return filter === 'all' && !hideCompleted
  if (hasVisibleContent(section.blocks, statuses, filter, hideCompleted)) return true
  return section.subsections.some((subsection) => hasVisibleContent(subsection.blocks, statuses, filter, hideCompleted))
}

export function isGroupVisible(
  blocks: Block[],
  groupIndex: number,
  statuses: StatusMap,
  filter: FilterMode,
  hideCompleted: boolean,
): boolean {
  if (filter === 'all' && !hideCompleted) return true
  let hasCheckable = false
  for (let index = groupIndex + 1; index < blocks.length; index += 1) {
    const block = blocks[index]
    if (block.type === 'group') break
    if (blockCheckableCount(block) === 0) continue
    hasCheckable = true
    if (isBlockVisible(block, statuses, filter, hideCompleted)) return true
  }
  return !hasCheckable
}

export function idsForSection(section: Section): string[] {
  const ids: string[] = []
  for (const block of section.blocks) ids.push(...checkableIdsOfBlock(block))
  for (const subsection of section.subsections) {
    for (const block of subsection.blocks) ids.push(...checkableIdsOfBlock(block))
  }
  return [...new Set(ids)]
}

export function idsForBlocks(blocks: Block[]): string[] {
  const ids: string[] = []
  for (const block of blocks) ids.push(...checkableIdsOfBlock(block))
  return [...new Set(ids)]
}
