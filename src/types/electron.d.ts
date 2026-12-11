export interface ProgressFile {
  version: number
  updatedAt?: string
  statuses: Record<string, string>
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
  loadProgress: () => Promise<ProgressFile | null>
  saveProgress: (data: ProgressFile) => Promise<{ ok: boolean; error?: string }>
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
