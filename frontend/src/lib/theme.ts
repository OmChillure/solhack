import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

const KEY = 'tape-theme'
const listeners = new Set<() => void>()

/** The theme on <html data-theme>; index.html sets it before first paint. */
function read(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#000000' : '#ffffff')
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    /* private mode: the choice just won't persist */
  }
  listeners.forEach((l) => l())
  // Canvas-painted parts of the landing page listen for this to repaint.
  window.dispatchEvent(new CustomEvent('tape-theme', { detail: theme }))
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, read, () => 'light' as Theme)
  return { theme, toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark') }
}
