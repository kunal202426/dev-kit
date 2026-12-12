import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { allCheckableIds, getModuleIndex, modules, stripInline } from './content'
import { useToast } from './toast'
import type { MarkChanges, MarkNote, ProgressFile, ProjectRecord } from '../types/electron'
import type { Module, Status } from '../types/content'

const STORAGE_KEY = 'devkit.progress.v1'
const ACTIVE_KEY = 'devkit.project'
export const GENERAL_ID = 'general'
const VALID_STATUSES = new Set<Status>(['done', 'na', 'gap'])
const knownIds = new Set(allCheckableIds)

type StatusMap = Record<string, Status>

export interface Project {
  id: string
  name: string
  path: string
  missing: boolean
  broken: boolean
  statuses: StatusMap
  notes: Record<string, MarkNote>
  /** Marks whose checklist item was reworded or removed. They stay in the file. */
  unmatched: number
  /** Stored id for a mark that was re-attached to a reworded item by its code. */
  movedFrom: Record<string, string>
}

export interface Counts {
  total: number
  done: number
  na: number
  gap: number
  todo: number
  complete: number
  percent: number
}

interface ProgressContextValue {
  projects: Project[]
  active: Project
  selectProject: (id: string) => void
  addProject: () => Promise<void>
  removeProject: (id: string) => Promise<void>
  statuses: StatusMap
  loaded: boolean
  getStatus: (id: string) => Status
  noteFor: (id: string) => MarkNote | undefined
  setStatus: (id: string, status: Status) => void
  cycleStatus: (id: string) => void
  counts: (ids: string[]) => Counts
  resetIds: (ids: string[]) => void
  resetModule: (module: Module) => void
  resetAll: () => void
  exportToFile: () => Promise<{ ok: boolean; canceled?: boolean; path?: string; error?: string }>
  importFromFile: () => Promise<{ ok: boolean; canceled?: boolean; path?: string; count?: number; error?: string; statuses?: StatusMap }>
  replaceStatuses: (next: StatusMap) => void
}

const ProgressContext = createContext<ProgressContextValue | null>(null)

let itemCache: { byId: Map<string, { code?: string; text: string }>; byCode: Map<string, string> } | null = null

function itemIndex() {
  if (itemCache) return itemCache
  const byId = new Map<string, { code?: string; text: string }>()
  const byCode = new Map<string, string>()
  for (const module of modules) {
    for (const item of getModuleIndex(module).items) {
      const text = stripInline(item.text)
      const code = item.kind === 'scenario' ? item.title : text.match(/^([A-Z]{2}-\d{2})\b/)?.[1]
      byId.set(item.id, { code, text: text.slice(0, 160) })
      if (code) byCode.set(code, item.id)
    }
  }
  itemCache = { byId, byCode }
  return itemCache
}

export function countStatuses(statuses: StatusMap, ids: string[]): Counts {
  const found = { done: 0, na: 0, gap: 0, todo: 0 }
  for (const id of ids) found[statuses[id] ?? 'todo'] += 1
  const total = ids.length
  const complete = found.done + found.na
  return { total, ...found, complete, percent: total ? Math.round((complete / total) * 100) : 100 }
}

// A handful of marks in a long list rounds to 0, which reads as untouched.
export function percentLabel({ complete, percent }: Counts): string {
  return complete && !percent ? '<1%' : `${percent}%`
}

function toProject(record: ProjectRecord): Project {
  const statuses: StatusMap = {}
  const notes: Record<string, MarkNote> = {}
  const movedFrom: Record<string, string> = {}
  let unmatched = 0
  for (const [storedId, value] of Object.entries(record.statuses ?? {})) {
    if (!VALID_STATUSES.has(value as Status)) continue
    const note = record.notes?.[storedId]
    let id = storedId
    if (!knownIds.has(id)) {
      const moved = note?.code ? itemIndex().byCode.get(note.code) : undefined
      if (!moved || record.statuses[moved]) {
        unmatched += 1
        continue
      }
      id = moved
      movedFrom[id] = storedId
    }
    statuses[id] = value as Status
    if (note) notes[id] = note
  }
  return {
    id: record.id,
    name: record.name,
    path: record.path,
    missing: Boolean(record.missing),
    broken: Boolean(record.broken),
    statuses,
    notes,
    unmatched,
    movedFrom,
  }
}

// Without the desktop bridge (a plain browser tab) there is only the general checklist.
function readBrowserRecords(): ProjectRecord[] {
  let statuses: Record<string, string> = {}
  try {
    statuses = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}').statuses ?? {}
  } catch {
    // Unreadable browser storage starts empty.
  }
  return [{ id: GENERAL_ID, name: 'General', path: '', statuses, notes: {} }]
}

function applyToRecord(record: ProjectRecord, changes: MarkChanges): ProjectRecord {
  const statuses = { ...record.statuses }
  const notes = { ...record.notes }
  const at = new Date().toISOString()
  for (const [id, change] of Object.entries(changes)) {
    if (change) {
      const { status, ...note } = change
      statuses[id] = status
      notes[id] = { ...note, at }
    } else {
      delete statuses[id]
      delete notes[id]
    }
  }
  return { ...record, statuses, notes }
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const { showToast } = useToast()
  const [records, setRecords] = useState<ProjectRecord[]>([{ id: GENERAL_ID, name: 'General', path: '', statuses: {}, notes: {} }])
  const [activeId, setActiveId] = useState(() => window.localStorage.getItem(ACTIVE_KEY) ?? GENERAL_ID)
  const [loaded, setLoaded] = useState(false)
  // Two quick clicks must see each other's result before React has re-rendered.
  const recordsRef = useRef(records)

  const replaceRecords = useCallback((next: ProjectRecord[]) => {
    recordsRef.current = next
    setRecords(next)
  }, [])

  const reload = useCallback(async () => {
    try {
      replaceRecords(window.devkit ? await window.devkit.listProjects() : readBrowserRecords())
    } catch {
      showToast('Could not read your projects.', 'error')
    }
    setLoaded(true)
  }, [replaceRecords, showToast])

  useEffect(() => {
    void reload()
    return window.devkit?.onProjectsChanged(() => void reload())
  }, [reload])

  const projects = useMemo(() => records.map(toProject), [records])
  const active = projects.find((project) => project.id === activeId) ?? projects[0]
  const { statuses } = active

  const selectProject = useCallback((id: string) => {
    window.localStorage.setItem(ACTIVE_KEY, id)
    setActiveId(id)
  }, [])

  const currentProject = useCallback(() => {
    const record = recordsRef.current.find((entry) => entry.id === activeId) ?? recordsRef.current[0]
    return { record, project: toProject(record) }
  }, [activeId])

  const save = useCallback(
    (projectId: string, changes: MarkChanges) => {
      const next = recordsRef.current.map((record) => (record.id === projectId ? applyToRecord(record, changes) : record))
      replaceRecords(next)
      if (!window.devkit) {
        const general = next.find((record) => record.id === GENERAL_ID)
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, statuses: general?.statuses ?? {} }))
        return
      }
      void window.devkit.markProject(projectId, changes).then((result) => {
        if (result.ok) return
        showToast(result.error ?? 'Could not save.', 'error')
        void reload()
      })
    },
    [reload, replaceRecords, showToast],
  )

  const setMany = useCallback(
    (wanted: StatusMap) => {
      const { record, project } = currentProject()
      const changes: MarkChanges = {}
      for (const [id, status] of Object.entries(wanted)) {
        if (project.movedFrom[id]) changes[project.movedFrom[id]] = null
        const item = itemIndex().byId.get(id)
        changes[id] = status === 'todo' ? null : { status, by: 'you', code: item?.code, text: item?.text ?? '' }
      }
      if (Object.keys(changes).length) save(record.id, changes)
    },
    [currentProject, save],
  )

  const getStatus = useCallback((id: string): Status => statuses[id] ?? 'todo', [statuses])
  const noteFor = useCallback((id: string) => active.notes[id], [active])
  const setStatus = useCallback((id: string, status: Status) => setMany({ [id]: status }), [setMany])

  const cycleStatus = useCallback(
    (id: string) => {
      const order: Status[] = ['todo', 'done', 'na', 'gap']
      const status = currentProject().project.statuses[id] ?? 'todo'
      setMany({ [id]: order[(order.indexOf(status) + 1) % order.length] })
    },
    [currentProject, setMany],
  )

  const counts = useCallback((ids: string[]) => countStatuses(statuses, ids), [statuses])

  const resetIds = useCallback(
    (ids: string[]) => {
      const { project } = currentProject()
      setMany(Object.fromEntries(ids.filter((id) => project.statuses[id]).map((id) => [id, 'todo' as Status])))
    },
    [currentProject, setMany],
  )

  const resetModule = useCallback((module: Module) => resetIds(module.stats.checkableIds), [resetIds])

  const resetAll = useCallback(() => {
    const { record } = currentProject()
    save(record.id, Object.fromEntries(Object.keys(record.statuses).map((id) => [id, null])))
  }, [currentProject, save])

  const replaceStatuses = useCallback(
    (next: StatusMap) => {
      const { record } = currentProject()
      const cleared: StatusMap = Object.fromEntries(Object.keys(currentProject().project.statuses).map((id) => [id, 'todo' as Status]))
      save(record.id, Object.fromEntries(Object.keys(record.statuses).map((id) => [id, null])))
      setMany({ ...cleared, ...next })
    },
    [currentProject, save, setMany],
  )

  const exportToFile = useCallback(async () => {
    const file: ProgressFile = { version: 1, updatedAt: new Date().toISOString(), statuses }
    if (window.devkit) return window.devkit.exportProgress(file)
    const blob = new Blob([`${JSON.stringify(file, null, 2)}\n`], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'dev-kit-progress.json'
    anchor.click()
    URL.revokeObjectURL(url)
    return { ok: true }
  }, [statuses])

  const importFromFile = useCallback(async () => {
    if (!window.devkit) return { ok: false, error: 'Import is available in the desktop app.' }
    const result = await window.devkit.importProgress()
    if (!result.ok || !result.data) return result
    const entries = Object.entries(result.data.statuses).filter(
      ([id, value]) => knownIds.has(id) && VALID_STATUSES.has(value as Status),
    )
    return { ...result, count: entries.length, statuses: Object.fromEntries(entries) as StatusMap }
  }, [])

  const addProject = useCallback(async () => {
    if (!window.devkit) return showToast('Adding projects works in the desktop app.', 'error')
    const result = await window.devkit.addProject()
    if (result.canceled) return
    if (!result.ok || !result.project) return showToast(result.error ?? 'Could not add the project.', 'error')
    await reload()
    selectProject(result.project.id)
    showToast(
      result.excluded ? `${result.project.name} added. Its marks file is excluded from git.` : `${result.project.name} added.`,
      'success',
    )
  }, [reload, selectProject, showToast])

  const removeProject = useCallback(
    async (id: string) => {
      const result = await window.devkit?.removeProject(id)
      if (result && !result.ok) return showToast(result.error ?? 'Could not remove the project.', 'error')
      selectProject(GENERAL_ID)
      await reload()
    },
    [reload, selectProject, showToast],
  )

  const value = useMemo<ProgressContextValue>(
    () => ({
      projects,
      active,
      selectProject,
      addProject,
      removeProject,
      statuses,
      loaded,
      getStatus,
      noteFor,
      setStatus,
      cycleStatus,
      counts,
      resetIds,
      resetModule,
      resetAll,
      exportToFile,
      importFromFile,
      replaceStatuses,
    }),
    [projects, active, selectProject, addProject, removeProject, statuses, loaded, getStatus, noteFor, setStatus, cycleStatus, counts, resetIds, resetModule, resetAll, exportToFile, importFromFile, replaceStatuses],
  )

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>
}

export function useProgress(): ProgressContextValue {
  const context = useContext(ProgressContext)
  if (!context) throw new Error('useProgress must be used inside ProgressProvider')
  return context
}
