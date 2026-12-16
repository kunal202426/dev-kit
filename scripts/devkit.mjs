#!/usr/bin/env node
// Lets a coding agent record what it checked in a project, so the app can show it.
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const store = require('../electron/projectStore.cjs')
const content = require('../src/generated/content.json')

const USAGE = `Usage: node devkit.mjs <command> [--project <folder>]
  init [name]                               track this folder as a project
  find <words or code>                      search the checklist
  show <code or id>                         print one item in full
  mark <code or id> <done|gap|na|todo> "why" --proof <file:line>
                                            record a result (done and gap need proof)
  status                                    counts and open gaps
  verdict                                   SHIP or NOT YET, with what blocks and the fix
  install-skill [playbook folder]           add the manual "dev-kit" skill to Claude Code`

const LABELS = { done: 'done', gap: 'gap', na: 'not applicable', todo: 'not checked' }

function fail(message) {
  console.error(message)
  process.exit(1)
}

function allItems() {
  const items = []
  const add = (module, section, id, text, code, fix) => items.push({ module, section, id, text, code, fix })
  const walk = (module, section, blocks) => {
    for (const block of blocks) {
      if (block.type === 'scenario') {
        add(module, section, block.id, [block.title, block.problem, block.fix].filter(Boolean).join(' '), block.scenarioId, block.fix ?? '')
      }
      if (block.type === 'item') add(module, section, block.id, block.text, block.text.match(/^\**([A-Z]{2}-\d{2})\b/)?.[1])
      if (block.type === 'table') {
        for (const row of block.rows) add(module, section, row.id, row.cells.join(' | '))
      }
    }
  }
  for (const module of content.modules) {
    for (const section of module.sections) {
      walk(module.title, section.title, section.blocks)
      for (const sub of section.subsections ?? []) walk(module.title, sub.title, sub.blocks)
    }
  }
  return items
}

const shortId = (item) => item.id.split('--').pop()
const plain = (text) => text.replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim()
const describe = (item) => `${item.code ?? shortId(item)}  ${plain(item.text).slice(0, 110)}`

function findProject(start) {
  for (let folder = path.resolve(start); ; folder = path.dirname(folder)) {
    if (fs.existsSync(store.marksFile(folder))) return folder
    if (path.dirname(folder) === folder) return null
  }
}

function matching(items, query) {
  const wanted = query.toLowerCase()
  const exact = items.filter((item) => item.code?.toLowerCase() === wanted || shortId(item) === wanted)
  // A test list can quote a case's code. The case itself (the one with a fix field) wins.
  const cases = exact.filter((item) => item.fix !== undefined)
  if (exact.length) return cases.length ? cases : exact
  const words = wanted.split(/\s+/)
  return items.filter((item) => {
    const haystack = `${item.code ?? ''} ${item.section} ${item.text}`.toLowerCase()
    return words.every((word) => haystack.includes(word))
  })
}

// A mark is only as good as the line it points at, so the line has to exist inside the project.
function checkProof(folder, proof) {
  const match = proof?.match(/^(.+):(\d+)$/)
  if (!match) fail('Add --proof <file:line>: the code or test that shows it.')
  const [, name, line] = match
  const file = [path.resolve(name), path.resolve(folder, name)].find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile())
  if (!file) fail(`No such file: ${name}`)
  const relative = path.relative(folder, file)
  if (relative.startsWith('..') || path.isAbsolute(relative)) fail(`${name} is outside the project.`)
  const lines = fs.readFileSync(file, 'utf8').replace(/\n$/, '').split('\n').length
  if (Number(line) < 1 || Number(line) > lines) fail(`${name} has ${lines} lines, so line ${line} does not exist.`)
  return `${relative.replaceAll('\\', '/')}:${line}`
}

process.on('uncaughtException', (error) => fail(error instanceof SyntaxError ? `The marks file is damaged, so nothing was written: ${error.message}` : error.message))

function skillText(script, playbook) {
  const run = `node "${script}"`
  return `---
name: dev-kit
description: Manual only. Use when the user asks for Dev Kit by name ("use dev kit", "/dev-kit") to check the current project against the Dev Kit checklist and record the results. Never use it on your own.
---

# Dev Kit

The user asked for Dev Kit in this session. It applies to this session only.
${playbook ? `\nPlaybook: read \`${playbook}/SKILL.md\` first, then the files in \`${playbook}/references/\` that fit the task.\n` : ''}
## Record what you check

1. Once per project, from the project's top folder (the folder that holds all its worktrees, if there are several):
   \`${run} init "Project name"\`
2. Find the items that apply to the work: \`${run} find payment webhook\`, then \`${run} show PY-02\`.
3. After checking the real code, record each result with the line that shows it:
   - \`${run} mark PY-02 done "signature checked on the raw body" --proof api/webhook.ts:14\`
   - \`${run} mark PY-05 gap "success page unlocks the plan" --proof app/success/page.tsx:22\`
   - \`${run} mark MO-01 na "no mobile app"\`
4. Finish with \`${run} verdict\`. Tell the user SHIP or NOT YET, how many items were checked, and each gap with its fix.

How to check:
- List the entry points first (routes, jobs, webhooks, consumers, tools), with who may call each one and the check that enforces it.
- Prefer proof by test: one that fails while the flaw is there. Point \`--proof\` at it.
- If secret, dependency or code scanners are already set up in the project, judge each warning by whether the code can reach it. When unsure, keep it.

Rules:
- Mark \`done\` only for something you read or ran in this session. If unsure, leave it unmarked.
- Never say SHIP unless \`verdict\` did, and always say how much was checked.
- The marks are private project notes. Never commit \`.agent/devkit.json\`.
`
}

const args = process.argv.slice(2)
const option = (name) => {
  const at = args.indexOf(name)
  return at >= 0 ? args.splice(at, 2)[1] : null
}
const explicit = option('--project')
const proof = option('--proof')
const [command, ...rest] = args
const items = allItems()

function requireProject() {
  const folder = explicit ? path.resolve(explicit) : findProject(process.cwd())
  if (!folder) fail('No project here yet. Run "init" in the project folder first, or pass --project <folder>.')
  return folder
}

if (command === 'init') {
  const folder = path.resolve(explicit ?? process.cwd())
  const { project, excluded } = store.addProject(store.dataDir(), folder, rest.join(' '))
  store.patchState(store.marksFile(folder), {})
  console.log(`Tracking "${project.name}" at ${project.path}`)
  if (excluded) console.log('Added .agent/devkit.json to .git/info/exclude so it stays out of git.')
} else if (command === 'find') {
  if (!rest.length) fail(USAGE)
  const hits = matching(items, rest.join(' '))
  for (const item of hits.slice(0, 25)) console.log(describe(item))
  console.log(hits.length > 25 ? `25 of ${hits.length} shown. Add more words.` : `${hits.length} found.`)
} else if (command === 'show') {
  const hits = matching(items, rest.join(' '))
  if (hits.length !== 1) fail(`${hits.length} items match. Use one code or id from "find".`)
  console.log(`${hits[0].code ?? shortId(hits[0])}  (${hits[0].module} > ${hits[0].section})\n${hits[0].text}`)
} else if (command === 'install-skill') {
  const script = fileURLToPath(import.meta.url).replaceAll('\\', '/')
  const playbook = path.resolve(rest[0] ?? path.join(path.dirname(script), '..', '..', 'dev-kit-master'))
  const folder = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'skills', 'dev-kit')
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(path.join(folder, 'SKILL.md'), skillText(script, fs.existsSync(path.join(playbook, 'SKILL.md')) ? playbook.replaceAll('\\', '/') : null))
  console.log(`Skill written to ${path.join(folder, 'SKILL.md')}`)
} else if (command === 'mark') {
  const [query, status, ...why] = rest
  const reason = why.join(' ').trim()
  if (!query || !(status in LABELS)) fail(USAGE)
  if (status !== 'todo' && !reason) fail('Say why in one line: where you checked, or what is missing.')
  const hits = matching(items, query)
  if (hits.length !== 1) {
    fail(hits.length ? `"${query}" matches ${hits.length} items. Use one code or id:\n${hits.slice(0, 10).map(describe).join('\n')}` : `Nothing matches "${query}".`)
  }
  const [item] = hits
  const folder = requireProject()
  const shown = status === 'done' || status === 'gap' ? { proof: checkProof(folder, proof) } : {}
  const change = status === 'todo' ? null : { status, by: 'claude', reason, ...shown, code: item.code, text: plain(item.text).slice(0, 160) }
  store.patchState(store.marksFile(folder), { [item.id]: change })
  console.log(`${LABELS[status]}: ${describe(item)}`)
} else if (command === 'status') {
  const folder = requireProject()
  const { statuses, notes } = store.readState(store.marksFile(folder))
  const known = new Set(items.map((item) => item.id))
  const count = (status) => Object.entries(statuses).filter(([id, value]) => value === status && known.has(id)).length
  console.log(`${folder}\n${count('done')} done, ${count('gap')} gaps, ${count('na')} not applicable, ${items.length} items in total`)
  for (const item of items) {
    if (statuses[item.id] === 'gap') console.log(`gap  ${describe(item)}  (${notes[item.id]?.reason ?? 'no reason given'})`)
  }
} else if (command === 'verdict') {
  const folder = requireProject()
  const { statuses, notes } = store.readState(store.marksFile(folder))
  const gaps = items.filter((item) => statuses[item.id] === 'gap')
  const passed = items.filter((item) => statuses[item.id] === 'done' || statuses[item.id] === 'na')
  const unproven = passed.filter((item) => statuses[item.id] === 'done' && notes[item.id]?.by === 'claude' && !notes[item.id].proof)
  // Not applicable alone proves nothing, so SHIP needs at least one thing that was found done.
  const ship = !gaps.length && passed.some((item) => statuses[item.id] === 'done')
  console.log(`${ship ? 'SHIP' : 'NOT YET'}: ${gaps.length} ${gaps.length === 1 ? 'gap' : 'gaps'}, ${passed.length + gaps.length} of ${items.length} items checked`)
  for (const item of gaps) {
    const note = notes[item.id]
    console.log(`\nblocks  ${describe(item)}\n  found: ${note?.reason ?? 'no reason given'}${note?.proof ? ` (${note.proof})` : ''}`)
    if (item.fix) console.log(`  fix:   ${plain(item.fix)}`)
  }
  if (!ship && !gaps.length) console.log('Nothing has been marked done yet.')
  if (unproven.length) console.log(`\n${unproven.length} done marks have no proof. Check them again: ${unproven.slice(0, 20).map((item) => item.code ?? shortId(item)).join(', ')}${unproven.length > 20 ? ', and more' : ''}`)
  process.exitCode = ship ? 0 : 1
} else {
  fail(USAGE)
}
