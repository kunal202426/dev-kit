export type Status = 'todo' | 'done' | 'na' | 'gap'

export interface ProseBlock {
  type: 'prose'
  id: string
  text: string
  variant: 'paragraph' | 'note' | 'contents' | 'label'
}

export interface GroupBlock {
  type: 'group'
  id: string
  text: string
}

export interface ItemBlock {
  type: 'item'
  id: string
  itemType: 'bullet' | 'number' | 'checkbox'
  text: string
  number?: string
  sourceChecked?: boolean
  raw?: string
}

export interface ScenarioBlock {
  type: 'scenario'
  id: string
  scenarioId: string
  separator: string
  title: string
  problem: string
  fix: string
  raw?: string
}

export interface TableRow {
  id: string
  cells: string[]
  badge: string
  title: string
  body: string
  raw?: string
}

export interface TableBlock {
  type: 'table'
  id: string
  headers: string[]
  rows: TableRow[]
}

export interface CodeBlock {
  type: 'code'
  id: string
  language: string
  code: string
}

export interface LinkItem {
  text: string
  url: string
  note: string
  raw?: string
}

export interface LinksBlock {
  type: 'links'
  id: string
  items: LinkItem[]
}

export type Block =
  | ProseBlock
  | GroupBlock
  | ItemBlock
  | ScenarioBlock
  | TableBlock
  | CodeBlock
  | LinksBlock

export interface BlockStats {
  checkable: number
  scenarios: number
  checkboxes: number
  tables: number
  tableRows: number
  code: number
  prose: number
  links: number
  blocks: number
}

export interface Subsection {
  id: string
  slug: string
  title: string
  level: number
  blocks: Block[]
  stats: BlockStats
}

export interface Section {
  id: string
  slug: string
  title: string
  level: number
  blocks: Block[]
  subsections: Subsection[]
  stats: BlockStats
}

export interface ModuleStats extends BlockStats {
  sourceLines: number
  nonBlankLines: number
  sections: number
  subsections: number
  checkableIds: string[]
}

export interface Module {
  slug: string
  file: string
  title: string
  name: string
  description: string
  shortDescription: string
  frontmatter: Record<string, string> | null
  accent: string
  emoji: string
  intro: Block[]
  sections: Section[]
  stats: ModuleStats
}

export interface ContentTotals extends BlockStats {
  modules: number
  sourceLines: number
  nonBlankLines: number
  sections: number
  subsections: number
}

export interface Content {
  version: number
  generatedAt: string
  source: string
  modules: Module[]
  totals: ContentTotals
}

export interface FlatCheckable {
  id: string
  kind: 'item' | 'scenario' | 'table-row'
  moduleSlug: string
  moduleTitle: string
  moduleEmoji: string
  sectionId: string
  sectionTitle: string
  subsectionId?: string
  subsectionTitle?: string
  title: string
  text: string
  block?: ItemBlock | ScenarioBlock
  row?: TableRow
}

export interface ItemLocation {
  sectionId: string
  subsectionId?: string
}

export interface ModuleIndex {
  items: FlatCheckable[]
  byId: Map<string, FlatCheckable>
  locationByItemId: Map<string, ItemLocation>
  sectionItemIds: Map<string, string[]>
  subsectionItemIds: Map<string, string[]>
}
