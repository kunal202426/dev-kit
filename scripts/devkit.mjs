#!/usr/bin/env node
// Lets a coding agent record what it checked in a project, so the app can show it.
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(import.meta.url)
const store = require('../electron/projectStore.cjs')
const content = require('../src/generated/content.json')

const USAGE = `Usage: node devkit.mjs <command> [--project <folder>]
  init [name]                               track this folder as a project
  find <words or code>                      search the checklist
  mark <code or id> <done|gap|na|todo> "why" record a result
  status                                    counts and open gaps`

const LABELS = { done: 'done', gap: 'gap', na: 'not applicable', todo: 'not checked' }

function fail(message) {
  console.error(message)
  process.exit(1)
}

function allItems() {
  const items = []
  const add = (module, section, id, text, code) => items.push({ module, section, id, text, code })
  const walk = (module, section, blocks) => {
    for (const block of blocks) {
      if (block.type === 'scenario') add(module, section, block.id, block.title, block.scenarioId)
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
  if (exact.length) return exact
  const words = wanted.split(/\s+/)
  return items.filter((item) => {
    const haystack = `${item.code ?? ''} ${item.section} ${item.text}`.toLowerCase()
    return words.every((word) => haystack.includes(word))
  })
}

process.on('uncaughtException', (error) => fail(error instanceof SyntaxError ? `The marks file is damaged, so nothing was written: ${error.message}` : error.message))

const args = process.argv.slice(2)
const flag = args.indexOf('--project')
const explicit = flag >= 0 ? args.splice(flag, 2)[1] : null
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
  const change = status === 'todo' ? null : { status, by: 'claude', reason, code: item.code, text: plain(item.text).slice(0, 160) }
  store.patchState(store.marksFile(requireProject()), { [item.id]: change })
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
} else {
  fail(USAGE)
}
