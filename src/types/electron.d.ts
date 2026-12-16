export interface ProgressFile {
  version: number
  updatedAt?: string
  statuses: Record<string, string>
}

export interface MarkNote {
  by: 'you' | 'claude'
  at: string
  reason?: string
  code?: string
  proof?: string
  text: string
}

export type MarkChanges = Record<string, ({ status: 'done' | 'na' | 'gap' } & Omit<MarkNote, 'at'>) | null>

export interface ProjectRecord {
  id: string
  name: string
  path: string
  statuses: Record<string, string>
  notes: Record<string, MarkNote>
  missing?: boolean
  broken?: boolean
}

export interface ActionResult {
  ok: boolean
  canceled?: boolean
  error?: string
}

export interface ExportResult {
  ok: boolean
  canceled?: boolean
  path?: string
  error?: string
}

export interface ImportResult {
  ok: boolean
  canceled?: boolean
  path?: string
  data?: ProgressFile
  error?: string
}

export interface AppInfo {
  name: string
  version: string
  electron: string
  platform: string
}

export interface DevKitBridge {
  getAppInfo: () => Promise<AppInfo>
  listProjects: () => Promise<ProjectRecord[]>
  markProject: (id: string, changes: MarkChanges) => Promise<ActionResult>
  addProject: () => Promise<ActionResult & { project?: { id: string; name: string; path: string }; excluded?: boolean }>
  removeProject: (id: string) => Promise<ActionResult>
  onProjectsChanged: (callback: () => void) => () => void
  exportProgress: (data: ProgressFile) => Promise<ExportResult>
  importProgress: () => Promise<ImportResult>
  openExternal: (url: string) => Promise<{ ok: boolean; error?: string }>
  onMenuCommand: (callback: (command: string) => void) => () => void
  platform: string
}

declare global {
  interface Window {
    devkit?: DevKitBridge
  }
}

export {}
