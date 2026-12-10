import { useCallback, useEffect, useState } from 'react'
import { CommandPalette } from './components/CommandPalette'
import { Layout } from './components/Layout'
import { TOOL_REGISTRY, getToolById } from './tools/registry'

function resolveInitialToolId(): string {
  const hashId =
    typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '') : ''
  if (hashId && getToolById(hashId)) {
    return hashId
  }
  return TOOL_REGISTRY[0].id
}

function App() {
  const [activeToolId, setActiveToolId] = useState<string>(resolveInitialToolId)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [isPaletteOpen, setIsPaletteOpen] = useState(false)

  const activeTool = getToolById(activeToolId) ?? TOOL_REGISTRY[0]
  const ActiveToolComponent = activeTool.component

  const selectTool = useCallback((toolId: string) => {
    if (!getToolById(toolId)) return
    setActiveToolId(toolId)
    if (window.location.hash !== `#${toolId}`) {
      window.history.replaceState(null, '', `#${toolId}`)
    }
  }, [])

  useEffect(() => {
    const handleHashChange = () => {
      const hashId = window.location.hash.replace(/^#/, '')
      if (hashId && getToolById(hashId)) {
        setActiveToolId(hashId)
      }
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setIsPaletteOpen((prev) => !prev)
      }
    }

    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => window.removeEventListener('keydown', handleGlobalKeyDown)
  }, [])

  return (
    <>
      <Layout
        activeTool={activeTool}
        onSelectTool={selectTool}
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
        onOpenCommandPalette={() => setIsPaletteOpen(true)}
      >
        <ActiveToolComponent />
      </Layout>

      {isPaletteOpen && (
        <CommandPalette
          tools={TOOL_REGISTRY}
          activeToolId={activeTool.id}
          onSelectTool={selectTool}
          onClose={() => setIsPaletteOpen(false)}
        />
      )}
    </>
  )
}

export default App
