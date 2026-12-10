import {
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Wifi,
  WifiOff,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useEnvironmentStatus } from '../hooks/useEnvironmentStatus'
import type { ToolDefinition } from '../tools/registry'
import { getToolsGroupedByCategory } from '../tools/registry'

interface LayoutProps {
  activeTool: ToolDefinition
  onSelectTool: (toolId: string) => void
  isSidebarCollapsed: boolean
  onToggleSidebar: () => void
  onOpenCommandPalette: () => void
  children: ReactNode
}

const isMac =
  typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform)
const shortcutLabel = isMac ? '⌘K' : 'Ctrl+K'

/**
 * High-density dark-mode application shell with collapsible category sidebar,
 * active tool header, and live Zero-Network / Offline Ready trust indicators.
 */
export function Layout({
  activeTool,
  onSelectTool,
  isSidebarCollapsed,
  onToggleSidebar,
  onOpenCommandPalette,
  children,
}: LayoutProps) {
  const { isOnline, swStatus, cspEnforced } = useEnvironmentStatus()
  const groups = getToolsGroupedByCategory()
  const ActiveIcon = activeTool.icon

  const offlineLabel =
    swStatus === 'ready'
      ? isOnline
        ? 'Offline Ready'
        : 'Offline Ready · Offline'
      : swStatus === 'registering'
        ? isOnline
          ? 'SW Registering'
          : 'Offline · SW Pending'
        : isOnline
          ? 'Online · No SW'
          : 'Offline'

  return (
    <div className="flex h-screen w-full overflow-hidden bg-zinc-950 text-zinc-100">
      <aside
        aria-label="Developer tools sidebar"
        className={`flex shrink-0 flex-col border-r border-zinc-800 bg-zinc-950 transition-[width] duration-150 ${
          isSidebarCollapsed ? 'w-14' : 'w-64'
        }`}
      >
        <div className="flex h-11 items-center justify-between border-b border-zinc-800 px-3">
          {!isSidebarCollapsed && (
            <div className="flex items-center gap-2 overflow-hidden">
              <Terminal className="h-4 w-4 shrink-0 text-emerald-400" />
              <span className="truncate text-xs font-semibold tracking-tight text-zinc-100">
                Dev Sandbox
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-expanded={!isSidebarCollapsed}
            aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`flex h-7 w-7 items-center justify-center rounded text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-emerald-500 ${
              isSidebarCollapsed ? 'mx-auto' : ''
            }`}
          >
            {isSidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="border-b border-zinc-800 p-2">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label={`Search tools (${shortcutLabel})`}
            title={`Search tools (${shortcutLabel})`}
            className={`flex w-full items-center rounded border border-zinc-800 bg-zinc-900/70 text-xs text-zinc-400 transition-colors hover:border-zinc-700 hover:bg-zinc-900 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-emerald-500 ${
              isSidebarCollapsed ? 'h-8 justify-center px-0' : 'justify-between px-2.5 py-1.5'
            }`}
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
              {!isSidebarCollapsed && <span>Find tool...</span>}
            </span>
            {!isSidebarCollapsed && (
              <kbd className="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                {shortcutLabel}
              </kbd>
            )}
          </button>
        </div>

        <nav
          aria-label="Tool categories"
          className="flex-1 space-y-4 overflow-y-auto px-2 py-3"
        >
          {groups.map((group) => (
            <div key={group.category}>
              {!isSidebarCollapsed ? (
                <div className="mb-1 px-2 font-mono text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  {group.category}
                </div>
              ) : (
                <div className="mx-2 mb-1.5 border-t border-zinc-800/80 first:hidden" />
              )}
              <ul className="space-y-0.5">
                {group.tools.map((tool) => {
                  const Icon = tool.icon
                  const isActive = tool.id === activeTool.id
                  return (
                    <li key={tool.id}>
                      <button
                        type="button"
                        onClick={() => onSelectTool(tool.id)}
                        aria-current={isActive ? 'page' : undefined}
                        title={
                          isSidebarCollapsed
                            ? `${tool.name} · ${tool.category}`
                            : tool.description
                        }
                        className={`flex w-full items-center rounded text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-emerald-500 ${
                          isSidebarCollapsed
                            ? 'h-8 justify-center px-0'
                            : 'gap-2.5 px-2.5 py-1.5'
                        } ${
                          isActive
                            ? 'bg-zinc-900 font-medium text-emerald-400 ring-1 ring-inset ring-zinc-800'
                            : 'text-zinc-400 hover:bg-zinc-900/60 hover:text-zinc-100'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? 'text-emerald-400' : 'text-zinc-500'
                          }`}
                        />
                        {!isSidebarCollapsed && (
                          <span className="truncate">{tool.name}</span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-zinc-800 px-3 py-2 font-mono text-[10px] text-zinc-500">
          {isSidebarCollapsed ? (
            <span className="block text-center" title="100% Local Processing">
              100%
            </span>
          ) : (
            <div className="flex items-center justify-between">
              <span>Local Runtime</span>
              <span className="text-zinc-400">v0.1</span>
            </div>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-11 shrink-0 items-center justify-between gap-4 border-b border-zinc-800 bg-zinc-950 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <ActiveIcon className="h-4 w-4 shrink-0 text-emerald-400" />
            <h1 className="truncate text-sm font-semibold text-zinc-100">
              {activeTool.name}
            </h1>
            <span className="hidden rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline-block">
              {activeTool.category}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2 font-mono text-[11px]">
            <span
              title={
                cspEnforced
                  ? "Strict CSP active: connect-src 'none' blocks all outbound requests"
                  : 'CSP connect-src verification failed'
              }
              className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 ${
                cspEnforced
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                  : 'border-rose-500/30 bg-rose-500/10 text-rose-400'
              }`}
            >
              {cspEnforced ? (
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="hidden md:inline">
                Zero-Network Verified (connect-src &apos;none&apos;)
              </span>
              <span className="md:hidden">Zero-Network</span>
            </span>

            <span
              title={`Browser: ${isOnline ? 'online' : 'offline'} | Service Worker: ${swStatus}`}
              className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 ${
                swStatus === 'ready'
                  ? 'border-sky-500/30 bg-sky-500/10 text-sky-400'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-400'
              }`}
            >
              {isOnline ? (
                <Wifi className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{offlineLabel}</span>
            </span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-zinc-950">{children}</main>
      </div>
    </div>
  )
}
