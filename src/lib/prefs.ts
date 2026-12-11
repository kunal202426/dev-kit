const LAST_MODULE_KEY = 'devkit.lastModule'

export function rememberModule(slug: string): void {
  try {
    window.localStorage.setItem(LAST_MODULE_KEY, slug)
  } catch {
    // Last module is a convenience only.
  }
}

export function getLastModule(): string | null {
  try {
    return window.localStorage.getItem(LAST_MODULE_KEY)
  } catch {
    return null
  }
}
