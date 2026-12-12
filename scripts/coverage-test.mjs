import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const appDir = path.resolve(__dirname, '..')
const sourceDir = process.env.DEV_KIT_SOURCE
  ? path.resolve(process.env.DEV_KIT_SOURCE)
  : path.resolve(appDir, '..', 'dev-kit-master')
const contentFile = path.join(appDir, 'src', 'generated', 'content.json')

const expectedCheckboxes = {
  'SKILL.md': 12,
  'references/01-edge-cases-workflow.md': 0,
  'references/02-security.md': 0,
  'references/03-backend-api.md': 11,
  'references/04-database-data.md': 9,
  'references/05-frontend-web.md': 10,
  'references/06-mobile-and-store-policy.md': 12,
  'references/07-deployment-devops.md': 0,
  'references/08-privacy-compliance.md': 11,
  'references/09-testing-quality-observability.md': 0,
  'references/10-ai-agent-guardrails-and-checklists.md': 49,
  'references/11-cs-fundamentals.md': 0,
}

function normalizePart(value) {
  let text = String(value)
  text = text.normalize('NFKC')
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 $2')
  text = text.replace(/\*\*|__/g, '')
  text = text.replace(/[*_`~]/g, '')
  text = text.replace(/^\s*#{1,6}\s+/gm, '')
  text = text.replace(/^\s*>\s?/gm, '')
  text = text.replace(/^\s*[-*]\s+\[[ xX]\]\s*/gm, '')
  text = text.replace(/^\s*[-*]\s+/gm, '')
  text = text.replace(/^\s*\d+\.\s+/gm, '')
  text = text.replace(/\|/g, ' ')
  text = text.replace(/[ \t]+/g, ' ')
  text = text.replace(/\s*\n\s*/g, ' ')
  text = text.replace(/\s{2,}/g, ' ')
  text = text.replace(/\s+([:;,.!?])/g, '$1')
  return text.trim().toLowerCase()
}

function isTableSeparator(line) {
  const text = line.trim()
  if (!text.startsWith('|')) return false
  return /^\|?[\s:|-]+\|?$/.test(text) && text.includes('-')
}

function collectStrings(module) {
  const parts = []
  const add = (value) => {
    if (typeof value !== 'string') return
    const normalized = normalizePart(value)
    if (normalized) parts.push(normalized)
  }

  const addBlock = (block) => {
    switch (block.type) {
      case 'prose':
      case 'group':
      case 'item':
        add(block.text)
        break
      case 'scenario':
        add(block.scenarioId)
        add(block.separator)
        add(block.title)
        add(block.problem)
        if (block.fix) {
          add('\u2192')
          add(block.fix)
        }
        break
      case 'table':
        for (const header of block.headers) add(header)
        for (const row of block.rows) {
          for (const cell of row.cells) add(cell)
          add(row.badge)
          add(row.title)
          add(row.body)
        }
        break
      case 'code':
        add(block.code)
        break
      case 'links':
        for (const item of block.items) {
          add(item.text)
          add(item.url)
          add(item.note)
        }
        break
      default:
        break
    }
  }

  add(module.title)
  add(module.name)
  add(module.description)
  add(module.shortDescription)
  add(module.frontmatter?.name)
  add(module.frontmatter?.description)

  for (const block of module.intro) addBlock(block)
  for (const section of module.sections) {
    add(section.title)
    for (const block of section.blocks) addBlock(block)
    for (const subsection of section.subsections) {
      add(subsection.title)
      for (const block of subsection.blocks) addBlock(block)
    }
  }

  return parts.join(' ').replace(/\s+([:;,.!?])/g, '$1')
}

function collectCheckableIds(module) {
  const ids = []
  const addBlock = (block) => {
    if (block.type === 'scenario' || block.type === 'item') ids.push(block.id)
    if (block.type === 'table') for (const row of block.rows) ids.push(row.id)
  }
  for (const block of module.intro) addBlock(block)
  for (const section of module.sections) {
    for (const block of section.blocks) addBlock(block)
    for (const subsection of section.subsections) {
      for (const block of subsection.blocks) addBlock(block)
    }
  }
  return ids
}

function main() {
  if (!fs.existsSync(contentFile)) {
    console.error(`Missing ${path.relative(appDir, contentFile)}. Run npm run build:content first.`)
    process.exit(1)
  }

  const content = JSON.parse(fs.readFileSync(contentFile, 'utf8'))
  const referenceDir = path.join(sourceDir, 'references')
  const files = [
    'SKILL.md',
    ...fs
      .readdirSync(referenceDir)
      .filter((file) => file.endsWith('.md'))
      .sort((a, b) => a.localeCompare(b, 'en'))
      .map((file) => `references/${file}`),
  ]

  const moduleByFile = new Map(content.modules.map((module) => [module.file, module]))
  const failures = []
  const duplicateIds = []
  const seenIds = new Set()
  let checkedLines = 0
  let skippedLines = 0
  let totalScenarios = 0
  let totalCheckboxes = 0
  let totalTableRows = content.totals.tableRows
  let totalCodeBlocks = content.totals.code

  console.log('')
  console.log(
    `${'Module'.padEnd(18)} ${'Lines'.padStart(5)} ${'Sections'.padStart(8)} ${'Cards'.padStart(6)} ${'Scen.'.padStart(6)} ${'Checks'.padStart(6)} ${'Tables'.padStart(6)} ${'Code'.padStart(5)}  Coverage`,
  )
  console.log('-'.repeat(92))

  for (const file of files) {
    const module = moduleByFile.get(file)
    if (!module) {
      failures.push(`Missing module for ${file}`)
      continue
    }

    const raw = fs.readFileSync(path.join(sourceDir, file), 'utf8')
    const lines = raw.split(/\r?\n/)
    const haystack = collectStrings(module)
    let inFence = false
    let inFrontmatter = false
    let lineChecks = 0
    let lineFailures = 0

    for (let i = 0; i < lines.length; i += 1) {
      const rawLine = lines[i]
      const trimmed = rawLine.trim()

      if (i === 0 && trimmed === '---') {
        inFrontmatter = true
        continue
      }
      if (inFrontmatter) {
        if (trimmed === '---') {
          inFrontmatter = false
          continue
        }
        const keyMatch = trimmed.match(/^([A-Za-z0-9_-]+):\s*(.*)$/)
        if (keyMatch) {
          const expected = normalizePart(keyMatch[2])
          if (expected) {
            lineChecks += 1
            checkedLines += 1
            if (!haystack.includes(expected)) {
              lineFailures += 1
              failures.push(`${file}:${i + 1} frontmatter ${keyMatch[1]}: ${expected.slice(0, 120)}`)
            }
          }
        }
        continue
      }

      if (trimmed.startsWith('```')) {
        inFence = !inFence
        skippedLines += 1
        continue
      }

      if (!trimmed) {
        skippedLines += 1
        continue
      }

      if (!inFence && (/^---+$/.test(trimmed) || isTableSeparator(trimmed))) {
        skippedLines += 1
        continue
      }

      const expected = normalizePart(trimmed)
      if (!expected) {
        skippedLines += 1
        continue
      }

      lineChecks += 1
      checkedLines += 1
      if (!haystack.includes(expected)) {
        lineFailures += 1
        failures.push(`${file}:${i + 1}: ${expected.slice(0, 140)}`)
      }
    }

    const scenarioCount =
      file === 'references/01-edge-cases-workflow.md'
        ? lines.filter((line) => /^\s*-\s+\*\*[A-Z]{2}-\d{2}[\s:\u2014\u2013-]/.test(line)).length
        : 0
    const checkboxCount = lines.filter((line) => /^\s*[-*]\s+\[[ xX]\]/.test(line)).length

    totalScenarios += scenarioCount
    totalCheckboxes += checkboxCount

    if (file === 'references/01-edge-cases-workflow.md' && scenarioCount !== 419) {
      failures.push(`Expected 419 scenario lines in 01, found ${scenarioCount}`)
    }
    if (module.stats.scenarios !== scenarioCount) {
      failures.push(`${file}: scenario cards ${module.stats.scenarios}, source lines ${scenarioCount}`)
    }
    if (module.stats.checkboxes !== checkboxCount) {
      failures.push(`${file}: checkbox cards ${module.stats.checkboxes}, source lines ${checkboxCount}`)
    }
    if (expectedCheckboxes[file] !== checkboxCount) {
      failures.push(`${file}: expected ${expectedCheckboxes[file]} checkboxes, source has ${checkboxCount}`)
    }

    const ids = collectCheckableIds(module)
    for (const id of ids) {
      if (seenIds.has(id)) duplicateIds.push(id)
      seenIds.add(id)
    }
    if (ids.length !== module.stats.checkable) {
      failures.push(`${file}: collected ${ids.length} checkable ids, stats say ${module.stats.checkable}`)
    }

    const coverage = lineChecks ? ((lineChecks - lineFailures) / lineChecks) * 100 : 100
    console.log(
      `${module.slug.padEnd(18)} ${String(lines.length).padStart(5)} ${String(module.stats.sections).padStart(8)} ${String(module.stats.checkable).padStart(6)} ${String(module.stats.scenarios).padStart(6)} ${String(module.stats.checkboxes).padStart(6)} ${String(module.stats.tables).padStart(6)} ${String(module.stats.code).padStart(5)}  ${coverage.toFixed(1)}%`,
    )
  }

  console.log('-'.repeat(92))
  console.log(
    `${'TOTAL'.padEnd(18)} ${String(checkedLines + skippedLines).padStart(5)} ${String(content.totals.sections).padStart(8)} ${String(content.totals.checkable).padStart(6)} ${String(totalScenarios).padStart(6)} ${String(totalCheckboxes).padStart(6)} ${String(content.totals.tables).padStart(6)} ${String(content.totals.code).padStart(5)}  ${failures.length === 0 ? '100.0%' : 'FAILED'}`,
  )

  if (content.modules.length !== 12) failures.push(`Expected 12 modules, found ${content.modules.length}`)
  if (totalScenarios !== 419) failures.push(`Expected 419 scenario cards total, found ${totalScenarios}`)
  if (totalCheckboxes !== 114) failures.push(`Expected 114 existing checkboxes, found ${totalCheckboxes}`)
  if (content.totals.scenarios !== 419) failures.push(`content.json scenario count is ${content.totals.scenarios}`)
  if (content.totals.checkboxes !== 114) failures.push(`content.json checkbox count is ${content.totals.checkboxes}`)
  if (content.totals.tableRows !== totalTableRows) failures.push('Table row totals do not match')
  if (content.totals.code !== totalCodeBlocks) failures.push('Code block totals do not match')

  if (duplicateIds.length) {
    failures.push(`Duplicate checkable ids: ${[...new Set(duplicateIds)].slice(0, 10).join(', ')}`)
  }

  console.log('')
  console.log(`Non-blank lines checked: ${checkedLines} (${skippedLines} structural lines skipped)`)
  console.log(`Scenario cards: ${totalScenarios} (module 01: ${moduleByFile.get('references/01-edge-cases-workflow.md')?.stats.scenarios ?? 0})`)
  console.log(`Existing checkbox items preserved: ${totalCheckboxes}`)
  console.log(`Table rows: ${totalTableRows}`)
  console.log(`Code blocks: ${totalCodeBlocks}`)
  console.log(`Unique checkable ids: ${seenIds.size}`)

  if (failures.length) {
    console.log('')
    console.log(`FAIL: ${failures.length} issue(s)`)
    for (const failure of failures.slice(0, 30)) console.log(`  - ${failure}`)
    process.exit(1)
  }

  console.log('')
  console.log('PASS: every non-blank source line is represented in content.json.')
}

main()
