export function openExternalUrl(url: string): void {
  if (!/^https?:\/\//i.test(url)) return
  if (window.devkit) {
    void window.devkit.openExternal(url)
  } else {
    window.open(url, '_blank', 'noopener,noreferrer')
  }
}
