import { flushSync } from 'react-dom'

export function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// The attribute scopes the transition CSS, so a theme change and a page morph never share styles.
export function runViewTransition(kind: 'morph' | 'theme', update: () => void): void {
  if (!document.startViewTransition || reducedMotion()) {
    update()
    return
  }
  const root = document.documentElement
  root.dataset.transition = kind
  const transition = document.startViewTransition(() => flushSync(update))
  void transition.finished.finally(() => delete root.dataset.transition)
}
