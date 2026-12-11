import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { allCheckableIds, modules } from './content'
import type { ProgressFile } from '../types/electron'
import type { Module, Status } from '../types/content'

const STORAGE_KEY = 'devkit.progress.v1'
const VALID_STATUSES = new Set<Status>(['todo', 'done', 'na', 'gap'])
const knownIds = new Set(allCheckableIds)

type StatusMap = Record<string, Status>

interface ProgressContextValue {
  statuses: StatusMap
  loaded: boolean
  getStatus: (id: string) => Status
  setStatus: (id: string, status: Status) => void
  cycleStatus: (id: string) => void
  counts: (ids: string[]) => { total: number; done: number; na: number; gap: number; todo: number; complete: number; percent: number }
  resetIds: (ids: string[]) => void
  resetModule: (module: Module) => void
  resetAll: () => void
  exportData: () => ProgressFile
  exportToFile: () => Promise<{ ok: boolean; canceled?: boolean; path?: string; error?: string }>
  importFromFile: () => Promise<{ ok: boolean; canceled?: boolean; path?: string; count?: number; error?: string; statuses?: Record<string, Status> }>
  replaceStatuses: (next: StatusMap) => void
}

const ProgressContext = createContext<ProgressContextValue | null>(null)

function sanitizeStatuses(input: unknown, filterUnknown = true): StatusMap {
  if (!input || typeof input !== 'object') return {}
  const result: StatusMap = {}
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (typeof value !== 'string' || !VALID_STATUSES.has(value as Status)) continue
    if (filterUnknown && !knownIds.has(key)) continue
    result[key] = value as Status
  }
  return result
}

function readBrowserStorage(): StatusMap {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as { statuses?: unknown }
    return sanitizeStatuses(parsed.statuses)
  } catch {
    return {}
  }
}

function writeBrowserStorage(statuses: StatusMap): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), statuses }))
  } catch {
    // Browser storage is only a fallback when the Electron bridge is unavailable.
  }
}

function makeProgressFile(statuses: StatusMap): ProgressFile {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    statuses,
  }
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [statuses, setStatuses] = useState<StatusMap>({})
  const [loaded, setLoaded] = useState(false)
  const ignoreNextSave = useRef(true)
  const saveTimer = useRef<number | null>(null)

  useEffect(() => {
    let active = true
    const load = async () => {
      if (window.devkit) {
        try {
          const file = await window.devkit.loadProgress()
          if (active) setStatuses(sanitizeStatuses(file?.statuses))
        } catch {
          if (active) setStatuses(readBrowserStorage())
        }
      } else if (active) {
        setStatuses(readBrowserStorage())
      }
      if (active) {
        setLoaded(true)
        ignoreNextSave.current = true
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!loaded) return
    if (ignoreNextSave.current) {
      ignoreNextSave.current = false
      return
    }
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => {
      const file = makeProgressFile(statuses)
      if (window.devkit) {
        void window.devkit.saveProgress(file)
      } else {
        writeBrowserStorage(statuses)
      }
    }, 350)
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current)
    }
  }, [loaded, statuses])

  const getStatus = useCallback((id: string): Status => statuses[id] ?? 'todo', [statuses])

  const setStatus = useCallback((id: string, status: Status) => {
    setStatuses((current) => {
      if (status === 'todo') {
        if (!(id in current)) return current
        const next = { ...current }
        delete next[id]
        return next
      }
      if (current[id] === status) return current
      return { ...current, [id]: status }
    })
  }, [])

  const cycleStatus = useCallback(
    (id: string) => {
      setStatuses((current) => {
        const order: Status[] = ['todo', 'done', 'na', 'gap']
        const currentStatus = current[id] ?? 'todo'
        const next = order[(order.indexOf(currentStatus) + 1) % order.length]
        const copy = { ...current }
        if (next === 'todo') delete copy[id]
        else copy[id] = next
        return copy
      })
    },
    [],
  )

  const counts = useCallback(
    (ids: string[]) => {
      let done = 0
      let na = 0
      let gap = 0
      let todo = 0
      for (const id of ids) {
        const status = statuses[id] ?? 'todo'
        if (status === 'done') done += 1
        else if (status === 'na') na += 1
        else if (status === 'gap') gap += 1
        else todo += 1
      }
      const total = ids.length
      const complete = done + na
      return {
        total,
        done,
        na,
        gap,
        todo,
        complete,
        percent: total ? Math.round((complete / total) * 100) : 100,
      }
    },
    [statuses],
  )

  const resetIds = useCallback((ids: string[]) => {
    const remove = new Set(ids)
    setStatuses((current) => {
      const next = { ...current }
      for (const id of remove) delete next[id]
      return next
    })
  }, [])

  const resetModule = useCallback(
    (module: Module) => {
      resetIds(module.stats.checkableIds)
    },
    [resetIds],
  )

  const resetAll = useCallback(() => {
    setStatuses({})
  }, [])

  const exportData = useCallback(() => makeProgressFile(statuses), [statuses])

  const replaceStatuses = useCallback((next: StatusMap) => {
    setStatuses(sanitizeStatuses(next))
  }, [])

  const exportToFile = useCallback(async () => {
    const file = makeProgressFile(statuses)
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
    if (window.devkit) {
      const result = await window.devkit.importProgress()
      if (!result.ok || !result.data) return result
      const next = sanitizeStatuses(result.data.statuses)
      return { ...result, count: Object.keys(next).length, statuses: next }
    }
    return { ok: false, error: 'Import is available in the desktop app.' }
  }, [])

  const value = useMemo<ProgressContextValue>(
    () => ({
      statuses,
      loaded,
      getStatus,
      setStatus,
      cycleStatus,
      counts,
      resetIds,
      resetModule,
      resetAll,
      exportData,
      exportToFile,
      importFromFile,
      replaceStatuses,
    }),
    [statuses, loaded, getStatus, setStatus, cycleStatus, counts, resetIds, resetModule, resetAll, exportData, exportToFile, importFromFile, replaceStatuses],
  )

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>
}

export function useProgress(): ProgressContextValue {
  const context = useContext(ProgressContext)
  if (!context) throw new Error('useProgress must be used inside ProgressProvider')
  return context
}

export function totalCheckableCount(): number {
  return modules.reduce((total, module) => total + module.stats.checkable, 0)
}
