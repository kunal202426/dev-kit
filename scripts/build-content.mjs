import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const appDir = path.resolve(__dirname, '..')
const sourceDir = process.env.DEV_KIT_SOURCE
  ? path.resolve(process.env.DEV_KIT_SOURCE)
  : path.resolve(appDir, '..', 'dev-kit-master')
const outputFile = path.join(appDir, 'src', 'generated', 'content.json')

const MODULE_META = {
  'SKILL.md': { slug: 'start-here', accent: '#6366f1', emoji: '🧭' },
  'references/01-edge-cases-workflow.md': { slug: '01-edge-cases', accent: '#f59e0b', emoji: '🧩' },
  'references/02-security.md': { slug: '02-security', accent: '#ef4444', emoji: '🛡️' },
  'references/03-backend-api.md': { slug: '03-backend-api', accent: '#0ea5e9', emoji: '🔌' },
  'references/04-database-data.md': { slug: '04-database-data', accent: '#10b981', emoji: '🗄️' },
  'references/05-frontend-web.md': { slug: '05-frontend-web', accent: '#8b5cf6', emoji: '🖥️' },
  'references/06-mobile-and-store-policy.md': { slug: '06-mobile', accent: '#ec4899', emoji: '📱' },
  'references/07-deployment-devops.md': { slug: '07-devops', accent: '#14b8a6', emoji: '🚀' },
  'references/08-privacy-compliance.md': { slug: '08-privacy', accent: '#f97316', emoji: '🔐' },
  'references/09-testing-quality-observability.md': { slug: '09-testing', accent: '#84cc16', emoji: '🧪' },
  'references/10-ai-agent-guardrails-and-checklists.md': { slug: '10-guardrails', accent: '#06b6d4', emoji: '🤖' },
  'references/11-cs-fundamentals.md': { slug: '11-cs-fundamentals', accent: '#d946ef', emoji: '🧠' },
}

function hash(value) {
  return crypto.createHash('sha1').update(value).digest('hex').slice(0, 12)
}

function slugify(value) {
  return String(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
}

function stripInline(value) {
  return String(value)
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*|__/g, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function truncate(value, max = 170) {
  const text = String(value).replace(/\s+/g, ' ').trim()
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trim()}…`
}

function isTableSeparator(line) {
  const text = line.trim()
  if (!text.startsWith('|')) return false
  return /^\|?[\s:|-]+\|?$/.test(text) && text.includes('-')
}

function splitTableRow(line) {
  const parts = line.split('|')
  if (parts.length && parts[0].trim() === '') parts.shift()
  if (parts.length && parts[parts.length - 1].trim() === '') parts.pop()
  return parts.map((part) => part.trim())
}

function isListStart(line) {
  const text = line.trim()
  return (
    /^[-*]\s+\[[ xX]\]\s+/.test(text) ||
    /^[-*]\s+/.test(text) ||
    /^\d+\.\s+/.test(text)
  )
}

function nextMeaningfulLine(lines, start) {
  for (let i = start + 1; i < lines.length; i += 1) {
    const text = lines[i].trim()
    if (!text) continue
    if (/^---+$/.test(text)) continue
    return text
  }
  return ''
}

function parseFrontmatter(lines) {
  if (lines[0]?.trim() !== '---') return { frontmatter: null, start: 0 }
  let end = -1
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i].trim() === '---') {
      end = i
      break
    }
  }
  if (end === -1) return { frontmatter: null, start: 0 }

  const data = {}
  for (let i = 1; i < end; i += 1) {
    const match = lines[i].match(/^([A-Za-z0-9_-]+):\s*(.*)$/)
    if (match) data[match[1]] = match[2].trim()
  }
  return { frontmatter: data, start: end + 1 }
}

function parseScenario(body, makeId) {
  const match = body.match(/^\*\*([A-Z]{2}-\d{2})(\s*[—–:-]\s*)([\s\S]*?)\*\*([\s\S]*)$/)
  if (!match) return null

  const scenarioId = match[1]
  const separator = match[2].trim()
  const title = match[3].trim()
  const rest = match[4].trim()

  let problem = rest
  let fix = ''

  if (rest.startsWith('→')) {
    problem = ''
    fix = rest.replace(/^→\s*/, '').trim()
  } else {
    const arrowIndex = rest.lastIndexOf(' → ')
    if (arrowIndex !== -1) {
      problem = rest.slice(0, arrowIndex).trim()
      fix = rest.slice(arrowIndex + 3).trim()
    }
  }

  return {
    type: 'scenario',
    id: makeId(scenarioId),
    scenarioId,
    separator,
    title,
    problem,
    fix,
    raw: body,
  }
}

function blockStats(block) {
  if (block.type === 'scenario') return { checkable: 1, scenarios: 1, checkboxes: 0, tables: 0, tableRows: 0, code: 0, prose: 0, links: 0, blocks: 1 }
  if (block.type === 'item') return { checkable: 1, scenarios: 0, checkboxes: block.itemType === 'checkbox' ? 1 : 0, tables: 0, tableRows: 0, code: 0, prose: 0, links: 0, blocks: 1 }
  if (block.type === 'table') return { checkable: block.rows.length, scenarios: 0, checkboxes: 0, tables: 1, tableRows: block.rows.length, code: 0, prose: 0, links: 0, blocks: 1 }
  if (block.type === 'code') return { checkable: 0, scenarios: 0, checkboxes: 0, tables: 0, tableRows: 0, code: 1, prose: 0, links: 0, blocks: 1 }
  if (block.type === 'links') return { checkable: 0, scenarios: 0, checkboxes: 0, tables: 0, tableRows: 0, code: 0, prose: 0, links: block.items.length, blocks: 1 }
  return { checkable: 0, scenarios: 0, checkboxes: 0, tables: 0, tableRows: 0, code: 0, prose: block.type === 'prose' ? 1 : 0, links: 0, blocks: 1 }
}

function statsForBlocks(blocks) {
  return blocks.reduce(
    (acc, block) => {
      const stats = blockStats(block)
      for (const key of Object.keys(acc)) acc[key] += stats[key]
      return acc
    },
    { checkable: 0, scenarios: 0, checkboxes: 0, tables: 0, tableRows: 0, code: 0, prose: 0, links: 0, blocks: 0 },
  )
}

function parseModule(relativeFile) {
  const absoluteFile = path.join(sourceDir, relativeFile)
  const raw = fs.readFileSync(absoluteFile, 'utf8')
  const lines = raw.split(/\r?\n/)
  const meta = MODULE_META[relativeFile] ?? {
    slug: slugify(path.basename(relativeFile, '.md')),
    accent: '#6366f1',
    emoji: '📘',
  }

  const { frontmatter, start } = parseFrontmatter(lines)
  const moduleSlug = meta.slug
  const usedIds = new Set()
  const sectionSlugs = new Set()
  const subsectionSlugs = new Set()

  const uniqueId = (base) => {
    const clean = String(base || 'item').replace(/\s+/g, '-')
    let candidate = clean
    let counter = 2
    while (usedIds.has(candidate)) {
      candidate = `${clean}-${counter}`
      counter += 1
    }
    usedIds.add(candidate)
    return candidate
  }

  const uniqueSectionSlug = (title) => {
    const base = slugify(title) || `section-${sectionSlugs.size + 1}`
    let candidate = base
    let counter = 2
    while (sectionSlugs.has(candidate)) {
      candidate = `${base}-${counter}`
      counter += 1
    }
    sectionSlugs.add(candidate)
    return candidate
  }

  const uniqueSubsectionSlug = (title) => {
    const base = slugify(title) || `subsection-${subsectionSlugs.size + 1}`
    let candidate = base
    let counter = 2
    while (subsectionSlugs.has(candidate)) {
      candidate = `${base}-${counter}`
      counter += 1
    }
    subsectionSlugs.add(candidate)
    return candidate
  }

  let title = ''
  let intro = []
  let sections = []
  let currentSection = null
  let currentSubsection = null
  let inFence = false
  let fenceLang = ''
  let fenceLines = []

  const currentScope = () => currentSubsection ?? currentSection
  const currentScopeSlug = () => currentScope()?.slug ?? 'intro'

  const scopeForBlock = () => {
    if (currentSubsection) return currentSubsection.blocks
    if (currentSection) return currentSection.blocks
    return intro
  }

  const addBlock = (block) => {
    scopeForBlock().push(block)
  }

  const makeBlockId = (kind, value) =>
    uniqueId(`b--${moduleSlug}--${currentScopeSlug()}--${hash(`${kind}|${value}`)}`)

  const makeItemId = (kind, value) =>
    uniqueId(`i--${moduleSlug}--${currentScopeSlug()}--${hash(`${kind}|${value}`)}`)

  for (let i = start; i < lines.length; i += 1) {
    const line = lines[i]
    const trimmed = line.trim()

    if (inFence) {
      if (trimmed.startsWith('```')) {
        addBlock({
          type: 'code',
          id: makeBlockId('code', `${fenceLang}|${fenceLines.join('\n')}`),
          language: fenceLang,
          code: fenceLines.join('\n'),
        })
        inFence = false
        fenceLang = ''
        fenceLines = []
      } else {
        fenceLines.push(line)
      }
      continue
    }

    if (trimmed.startsWith('```')) {
      inFence = true
      fenceLang = trimmed.slice(3).trim()
      fenceLines = []
      continue
    }

    if (!trimmed) continue

    if (/^---+$/.test(trimmed)) continue

    const heading = trimmed.match(/^(#{1,6})\s+(.*)$/)
    if (heading) {
      const level = heading[1].length
      const headingText = heading[2].trim()
      if (level === 1) {
        if (!title) title = headingText
        continue
      }
      if (level === 2) {
        const sectionSlug = uniqueSectionSlug(headingText)
        currentSection = {
          id: uniqueId(`sec--${moduleSlug}--${sectionSlug}`),
          slug: sectionSlug,
          title: headingText,
          level: 2,
          blocks: [],
          subsections: [],
        }
        sections.push(currentSection)
        currentSubsection = null
        continue
      }
      if (level === 3) {
        if (!currentSection) {
          const introSectionSlug = uniqueSectionSlug('Introduction')
          currentSection = {
            id: uniqueId(`sec--${moduleSlug}--${introSectionSlug}`),
            slug: introSectionSlug,
            title: 'Introduction',
            level: 2,
            blocks: [],
            subsections: [],
          }
          sections.push(currentSection)
        }
        const subsectionSlug = uniqueSubsectionSlug(headingText)
        currentSubsection = {
          id: uniqueId(`sub--${moduleSlug}--${subsectionSlug}`),
          slug: subsectionSlug,
          title: headingText,
          level: 3,
          blocks: [],
        }
        currentSection.subsections.push(currentSubsection)
        continue
      }
      addBlock({
        type: 'prose',
        id: makeBlockId('heading', `${level}|${headingText}`),
        text: headingText,
        variant: 'label',
      })
      continue
    }

    if (trimmed.startsWith('|')) {
      const tableLines = []
      let j = i
      while (j < lines.length && lines[j].trim().startsWith('|')) {
        tableLines.push(lines[j].trim())
        j += 1
      }
      i = j - 1

      const headerRow = tableLines[0] ?? ''
      const headers = splitTableRow(headerRow)
      const bodyLines = tableLines.slice(1).filter((row) => !isTableSeparator(row))
      const tableValue = tableLines.join('\n')
      const rows = bodyLines.map((row, rowIndex) => {
        const cells = splitTableRow(row)
        const badge = stripInline(cells[0] ?? '')
        const rowTitle = cells.length >= 3 ? stripInline(cells[1] ?? '') : ''
        const body = cells.length >= 3 ? cells.slice(2).join(' · ') : cells.slice(1).join(' · ')
        return {
          id: uniqueId(`t--${moduleSlug}--${currentScopeSlug()}--${hash(`${row}|${rowIndex}`)}`),
          cells,
          badge,
          title: rowTitle,
          body,
          raw: row,
        }
      })
      addBlock({
        type: 'table',
        id: makeBlockId('table', tableValue),
        headers,
        rows,
      })
      continue
    }

    if (trimmed.startsWith('>')) {
      const quoted = []
      let j = i
      while (j < lines.length && lines[j].trim().startsWith('>')) {
        quoted.push(lines[j].trim().replace(/^>\s?/, ''))
        j += 1
      }
      i = j - 1
      const text = quoted.join(' ').trim()
      addBlock({
        type: 'prose',
        id: makeBlockId('note', text),
        text,
        variant: 'note',
      })
      continue
    }

    const checkbox = trimmed.match(/^[-*]\s+\[([ xX])\]\s+(.*)$/)
    if (checkbox) {
      const text = checkbox[2].trim()
      addBlock({
        type: 'item',
        id: makeItemId('checkbox', text),
        itemType: 'checkbox',
        text,
        sourceChecked: checkbox[1].toLowerCase() === 'x',
        raw: trimmed,
      })
      continue
    }

    const bullet = trimmed.match(/^[-*]\s+(.*)$/)
    if (bullet) {
      const body = bullet[1].trim()

      if (currentSubsection?.title.toLowerCase().startsWith('research sources')) {
        const linkMatch = body.match(/^\[([^\]]+)\]\(([^)]+)\)\s*(.*)$/)
        if (linkMatch) {
          const items = []
          let j = i
          while (j < lines.length) {
            const next = lines[j].trim().match(/^[-*]\s+\[([^\]]+)\]\(([^)]+)\)\s*(.*)$/)
            if (!next) break
            items.push({
              text: next[1].trim(),
              url: next[2].trim(),
              note: next[3].trim(),
              raw: lines[j].trim(),
            })
            j += 1
          }
          i = j - 1
          addBlock({
            type: 'links',
            id: makeBlockId('links', items.map((item) => item.raw).join('\n')),
            items,
          })
          continue
        }
      }

      if (moduleSlug === '01-edge-cases') {
        const scenario = parseScenario(body, uniqueId)
        if (scenario) {
          addBlock(scenario)
          continue
        }
      }

      addBlock({
        type: 'item',
        id: makeItemId('bullet', body),
        itemType: 'bullet',
        text: body,
        raw: trimmed,
      })
      continue
    }

    const numbered = trimmed.match(/^(\d+)\.\s+(.*)$/)
    if (numbered && currentSection?.title !== 'Contents') {
      addBlock({
        type: 'item',
        id: makeItemId('number', `${numbered[1]}|${numbered[2].trim()}`),
        itemType: 'number',
        number: numbered[1],
        text: numbered[2].trim(),
        raw: trimmed,
      })
      continue
    }

    if (currentSection?.title === 'Contents') {
      addBlock({
        type: 'prose',
        id: makeBlockId('contents', trimmed),
        text: trimmed,
        variant: 'contents',
      })
      continue
    }

    const isBoldOnly = /^\*\*[^*]+\*\*$/.test(trimmed)
    if (isBoldOnly && isListStart(nextMeaningfulLine(lines, i))) {
      const text = trimmed.replace(/^\*\*/, '').replace(/\*\*$/, '').trim()
      addBlock({
        type: 'group',
        id: makeBlockId('group', text),
        text,
      })
      continue
    }

    addBlock({
      type: 'prose',
      id: makeBlockId('prose', trimmed),
      text: trimmed,
      variant: 'paragraph',
    })
  }

  if (inFence) {
    addBlock({
      type: 'code',
      id: makeBlockId('code', `${fenceLang}|${fenceLines.join('\n')}`),
      language: fenceLang,
      code: fenceLines.join('\n'),
    })
  }

  const introStats = statsForBlocks(intro)
  const sectionStats = sections.map((section) => {
    const ownStats = statsForBlocks(section.blocks)
    const subStats = section.subsections.map((subsection) => ({
      ...subsection,
      stats: statsForBlocks(subsection.blocks),
    }))
    const combined = { ...ownStats }
    for (const subsection of subStats) {
      for (const key of Object.keys(combined)) combined[key] += subsection.stats[key]
    }
    return {
      ...section,
      subsections: subStats,
      stats: combined,
    }
  })

  const moduleStats = { ...introStats }
  for (const section of sectionStats) {
    for (const key of Object.keys(moduleStats)) moduleStats[key] += section.stats[key]
  }

  const resolvedTitle = title || path.basename(relativeFile, '.md')
  const contentsOverview = sections
    .find((section) => section.title === 'Contents')
    ?.blocks.find((block) => block.type === 'prose')?.text
  const introProse = intro.find((block) => block.type === 'prose')?.text
  const descriptionSource = introProse || frontmatter?.description || contentsOverview || resolvedTitle
  const description = stripInline(descriptionSource)
  const shortDescription = truncate(stripInline(descriptionSource).replace(/^\d+\.\s+/, ''))

  const nonBlankLines = lines.filter((line) => line.trim()).length
  const checkableIds = []
  const collectIds = (blocks) => {
    for (const block of blocks) {
      if (block.type === 'scenario' || block.type === 'item') checkableIds.push(block.id)
      if (block.type === 'table') for (const row of block.rows) checkableIds.push(row.id)
    }
  }
  collectIds(intro)
  for (const section of sectionStats) {
    collectIds(section.blocks)
    for (const subsection of section.subsections) collectIds(subsection.blocks)
  }

  return {
    slug: moduleSlug,
    file: relativeFile,
    title: resolvedTitle,
    name: frontmatter?.name || resolvedTitle,
    description,
    shortDescription: shortDescription || truncate(description),
    frontmatter,
    accent: meta.accent,
    emoji: meta.emoji,
    intro,
    sections: sectionStats,
    stats: {
      ...moduleStats,
      sourceLines: lines.length,
      nonBlankLines,
      sections: sections.length,
      subsections: sections.reduce((count, section) => count + section.subsections.length, 0),
      checkableIds,
    },
  }
}

function main() {
  if (!fs.existsSync(sourceDir)) {
    console.error(`Source folder not found: ${sourceDir}`)
    process.exit(1)
  }

  const referenceDir = path.join(sourceDir, 'references')
  const files = [
    'SKILL.md',
    ...(fs.existsSync(referenceDir)
      ? fs
          .readdirSync(referenceDir)
          .filter((file) => file.endsWith('.md'))
          .sort((a, b) => a.localeCompare(b, 'en'))
          .map((file) => `references/${file}`)
      : []),
  ]

  const modules = files.map((file) => parseModule(file))
  const totals = {
    modules: modules.length,
    checkable: 0,
    scenarios: 0,
    checkboxes: 0,
    tables: 0,
    tableRows: 0,
    code: 0,
    prose: 0,
    links: 0,
    blocks: 0,
    sourceLines: 0,
    nonBlankLines: 0,
    sections: 0,
    subsections: 0,
  }

  for (const module of modules) {
    for (const key of Object.keys(totals)) {
      if (key !== 'modules') totals[key] += module.stats[key] ?? 0
    }
  }

  const payload = {
    version: 1,
    generatedAt: new Date().toISOString(),
    source: path.relative(appDir, sourceDir).replace(/\\/g, '/'),
    modules,
    totals,
  }

  fs.mkdirSync(path.dirname(outputFile), { recursive: true })
  fs.writeFileSync(outputFile, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')

  console.log(`Built ${path.relative(appDir, outputFile)} from ${path.relative(appDir, sourceDir)}`)
  console.log(
    `Modules: ${totals.modules} | Checkable: ${totals.checkable} | Scenarios: ${totals.scenarios} | Checkboxes: ${totals.checkboxes} | Tables: ${totals.tables} | Code: ${totals.code}`,
  )
  for (const module of modules) {
    console.log(
      `  ${module.slug.padEnd(16)} checkable=${String(module.stats.checkable).padStart(3)} scenarios=${String(module.stats.scenarios).padStart(3)} checkboxes=${String(module.stats.checkboxes).padStart(3)} sections=${module.stats.sections}`,
    )
  }
}

main()
