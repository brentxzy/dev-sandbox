import { CornerDownLeft, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { ToolDefinition } from '../tools/registry'

interface CommandPaletteProps {
  tools: readonly ToolDefinition[]
  activeToolId: string
  onSelectTool: (toolId: string) => void
  onClose: () => void
}

function matchesQuery(tool: ToolDefinition, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true
  if (tool.name.toLowerCase().includes(normalizedQuery)) return true
  if (tool.category.toLowerCase().includes(normalizedQuery)) return true
  if (tool.description.toLowerCase().includes(normalizedQuery)) return true
  return (
    tool.keywords?.some((keyword) =>
      keyword.toLowerCase().includes(normalizedQuery),
    ) ?? false
  )
}

/**
 * Keyboard-first modal command palette (Ctrl+K / Cmd+K) for jumping to any tool.
 */
export function CommandPalette({
  tools,
  activeToolId,
  onSelectTool,
  onClose,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const filteredTools = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return tools.filter((tool) => matchesQuery(tool, normalized))
  }, [query, tools])

  const clampedIndex =
    filteredTools.length === 0
      ? 0
      : Math.min(selectedIndex, filteredTools.length - 1)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    const activeItem = listRef.current?.children[clampedIndex]
    if (activeItem instanceof HTMLElement) {
      activeItem.scrollIntoView({ block: 'nearest' })
    }
  }, [clampedIndex])

  const handleSelect = (toolId: string) => {
    onSelectTool(toolId)
    onClose()
  }

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }

    if (filteredTools.length === 0) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setSelectedIndex((prev) => (prev + 1) % filteredTools.length)
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setSelectedIndex(
        (prev) => (prev - 1 + filteredTools.length) % filteredTools.length,
      )
      return
    }

    if (event.key === 'Enter') {
      event.preventDefault()
      const target = filteredTools[clampedIndex]
      if (target) {
        handleSelect(target.id)
      }
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Jump to tool"
      onKeyDown={handleKeyDown}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[14vh] backdrop-blur-[1px]"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900 shadow-2xl"
      >
        <div className="flex items-center gap-2.5 border-b border-zinc-800 px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-zinc-500" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setSelectedIndex(0)
            }}
            placeholder="Search tools by name, category, or keyword..."
            aria-label="Search tools"
            aria-controls="command-palette-listbox"
            aria-activedescendant={
              filteredTools[clampedIndex]
                ? `palette-option-${filteredTools[clampedIndex].id}`
                : undefined
            }
            className="w-full bg-transparent text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded p-1 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul
          id="command-palette-listbox"
          ref={listRef}
          role="listbox"
          aria-label="Available tools"
          className="max-h-72 overflow-y-auto p-1.5"
        >
          {filteredTools.length === 0 ? (
            <li className="px-3 py-8 text-center font-mono text-xs text-zinc-500">
              No matching tools for &ldquo;{query.trim()}&rdquo;
            </li>
          ) : (
            filteredTools.map((tool, index) => {
              const Icon = tool.icon
              const isHighlighted = index === clampedIndex
              const isCurrent = tool.id === activeToolId

              return (
                <li
                  key={tool.id}
                  id={`palette-option-${tool.id}`}
                  role="option"
                  aria-selected={isHighlighted}
                >
                  <button
                    type="button"
                    onMouseEnter={() => setSelectedIndex(index)}
                    onClick={() => handleSelect(tool.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded px-3 py-2 text-left transition-colors ${
                      isHighlighted
                        ? 'bg-zinc-800 text-zinc-100'
                        : 'text-zinc-300 hover:bg-zinc-800/60'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isHighlighted ? 'text-emerald-400' : 'text-zinc-500'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs font-medium">
                            {tool.name}
                          </span>
                          {isCurrent && (
                            <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.2 font-mono text-[10px] text-emerald-400">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] text-zinc-500">
                          {tool.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded border border-zinc-700/80 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                        {tool.category}
                      </span>
                      {isHighlighted && (
                        <CornerDownLeft className="h-3.5 w-3.5 text-zinc-400" />
                      )}
                    </div>
                  </button>
                </li>
              )
            })
          )}
        </ul>

        <div className="flex items-center justify-between border-t border-zinc-800 bg-zinc-950/70 px-3.5 py-2 font-mono text-[10px] text-zinc-500">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="rounded border border-zinc-800 bg-zinc-900 px-1 py-0.5 text-zinc-300">
                ↑↓
              </kbd>{' '}
              navigate
            </span>
            <span>
              <kbd className="rounded border border-zinc-800 bg-zinc-900 px-1 py-0.5 text-zinc-300">
                ↵
              </kbd>{' '}
              open tool
            </span>
            <span>
              <kbd className="rounded border border-zinc-800 bg-zinc-900 px-1 py-0.5 text-zinc-300">
                esc
              </kbd>{' '}
              close
            </span>
          </div>
          <span>{filteredTools.length} tools</span>
        </div>
      </div>
    </div>
  )
}
