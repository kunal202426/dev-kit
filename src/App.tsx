import { useCallback, useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AboutDialog } from './components/AboutDialog'
import { ConfirmDialog } from './components/ConfirmDialog'
import { SearchDialog } from './components/SearchDialog'
import { SettingsDialog } from './components/SettingsDialog'
import { ShortcutsDialog } from './components/ShortcutsDialog'
import { HomePage } from './pages/HomePage'
import { ModulePage } from './pages/ModulePage'
import { usePointerGlow } from './hooks/usePointerGlow'
import { FontSizeProvider, useFontSize } from './lib/fontSize'
import { ProgressProvider, useProgress } from './lib/progress'
import { ThemeProvider, useTheme } from './lib/theme'
import { ToastProvider, useToast } from './lib/toast'

function AppShell() {
  const [searchOpen, setSearchOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)

  const { exportToFile, importFromFile, replaceStatuses, resetAll } = useProgress()
  const { increase, decrease, reset } = useFontSize()
  const { setMode } = useTheme()
  const { showToast } = useToast()
  usePointerGlow()

  const openSearch = useCallback(() => setSearchOpen(true), [])
  const openSettings = useCallback(() => setSettingsOpen(true), [])

  const handleExport = useCallback(async () => {
    const result = await exportToFile()
    if (result.canceled) return
    if (!result.ok) {
      showToast(result.error ?? 'Could not export progress.', 'error')
      return
    }
    showToast(result.path ? `Progress exported to ${result.path}` : 'Progress exported.', 'success')
  }, [exportToFile, showToast])

  const handleImport = useCallback(async () => {
    const result = await importFromFile()
    if (result.canceled) return
    if (!result.ok) {
      showToast(result.error ?? 'Could not import progress.', 'error')
      return
    }
    const count = result.count ?? 0
    const confirmed = window.confirm(
      `Import ${count} saved status${count === 1 ? '' : 'es'} and replace your current progress?`,
    )
    if (!confirmed) return
    replaceStatuses(result.statuses ?? {})
    showToast(`Imported ${count} status${count === 1 ? '' : 'es'}.`, 'success')
  }, [importFromFile, replaceStatuses, showToast])

  useEffect(() => {
    const unsubscribe = window.devkit?.onMenuCommand((command) => {
      switch (command) {
        case 'find':
          openSearch()
          break
        case 'font-increase':
          increase()
          break
        case 'font-decrease':
          decrease()
          break
        case 'font-reset':
          reset()
          break
        case 'theme-system':
          setMode('system')
          break
        case 'theme-light':
          setMode('light')
          break
        case 'theme-dark':
          setMode('dark')
          break
        case 'export-progress':
          void handleExport()
          break
        case 'import-progress':
          void handleImport()
          break
        case 'reset-all':
          setResetOpen(true)
          break
        case 'show-shortcuts':
          setShortcutsOpen(true)
          break
        case 'about':
          setAboutOpen(true)
          break
        default:
          break
      }
    })
    return () => unsubscribe?.()
  }, [openSearch, increase, decrease, reset, setMode, handleExport, handleImport])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      const key = event.key.toLowerCase()
      if (key === 'f' || key === 'k') {
        event.preventDefault()
        openSearch()
        return
      }
      if (event.key === '=' || event.key === '+') {
        event.preventDefault()
        increase()
        return
      }
      if (event.key === '-') {
        event.preventDefault()
        decrease()
        return
      }
      if (event.key === '0') {
        event.preventDefault()
        reset()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [openSearch, increase, decrease, reset])

  return (
    <>
      <Routes>
        <Route path="/" element={<HomePage onSearch={openSearch} onSettings={openSettings} />} />
        <Route path="/m/:slug" element={<ModulePage onSearch={openSearch} onSettings={openSettings} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onShowShortcuts={() => {
          setSettingsOpen(false)
          setShortcutsOpen(true)
        }}
        onShowAbout={() => {
          setSettingsOpen(false)
          setAboutOpen(true)
        }}
      />
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <AboutDialog open={aboutOpen} onClose={() => setAboutOpen(false)} />
      <ConfirmDialog
        open={resetOpen}
        title="Reset all progress?"
        confirmLabel="Reset everything"
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          resetAll()
          setResetOpen(false)
          showToast('All progress reset.', 'success')
        }}
      >
        This clears the status of every checkable item in all modules on this computer. Export a JSON backup first if you
        might need it later.
      </ConfirmDialog>
    </>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <FontSizeProvider>
        <ToastProvider>
          <ProgressProvider>
            <AppShell />
          </ProgressProvider>
        </ToastProvider>
      </FontSizeProvider>
    </ThemeProvider>
  )
}
