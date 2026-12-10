import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Eraser,
  Replace,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { REGEX_PRESETS } from './presets'
import type {
  RegexFlag,
  RegexMatchEntry,
  RegexWorkerRequest,
  RegexWorkerResponse,
} from './types'

const REDOS_TIMEOUT_MS = 1500

const FLAG_META: ReadonlyArray<{ flag: RegexFlag; label: string }> = [
  { flag: 'g', label: 'Global (find all matches)' },
  { flag: 'i', label: 'Case-insensitive' },
  { flag: 'm', label: 'Multiline (^ and $ match line boundaries)' },
  { flag: 's', label: 'DotAll (. matches newlines)' },
  { flag: 'u', label: 'Unicode mode' },
]

function buildHighlightedNodes(
  text: string,
  matches: readonly RegexMatchEntry[],
): ReactNode[] {
  if (!text) return []
  if (matches.length === 0) return [text]

  const nodes: ReactNode[] = []
  let cursor = 0

  for (let i = 0; i < matches.length; i++) {
    const m = matches[i]
    if (m.start < cursor) {
      continue
    }
    if (m.start > cursor) {
      nodes.push(text.slice(cursor, m.start))
    }

    const isEven = i % 2 === 0
    const colorClass = isEven
      ? 'rounded-[2px] bg-emerald-500/25 text-emerald-200 ring-1 ring-inset ring-emerald-500/40'
      : 'rounded-[2px] bg-sky-500/25 text-sky-200 ring-1 ring-inset ring-sky-500/40'

    if (m.end === m.start) {
      nodes.push(
        <span
          key={`zero-${m.matchIndex}-${m.start}`}
          className="inline-block h-4 w-0 border-l-2 border-amber-400 align-middle"
        />,
      )
    } else {
      nodes.push(
        <mark key={`match-${m.matchIndex}-${m.start}`} className={colorClass}>
          {text.slice(m.start, m.end)}
        </mark>,
      )
    }

    cursor = m.end
  }

  if (cursor < text.length) {
    nodes.push(text.slice(cursor))
  }

  return nodes
}

/**
 * ReDoS-protected Regex Tester with Web Worker isolation, live match highlighting,
 * capture/named group inspection, and Replace mode.
 */
export function RegexTester() {
  const defaultPreset = REGEX_PRESETS[0]

  const [pattern, setPattern] = useState(defaultPreset.pattern)
  const [flags, setFlags] = useState<RegexFlag[]>(defaultPreset.flags)
  const [testText, setTestText] = useState(defaultPreset.testText)
  const [selectedPresetId, setSelectedPresetId] = useState(defaultPreset.id)

  const [replaceEnabled, setReplaceEnabled] = useState(false)
  const [replacement, setReplacement] = useState(
    defaultPreset.replacement ?? '',
  )
  const [copiedReplace, setCopiedReplace] = useState(false)

  const [result, setResult] = useState<RegexWorkerResponse | null>(null)
  const [isExecuting, setIsExecuting] = useState(false)
  const [redosAborted, setRedosAborted] = useState(false)

  const workerRef = useRef<Worker | null>(null)
  const requestIdRef = useRef(0)
  const inFlightIdRef = useRef<number | null>(null)
  const timeoutRef = useRef<number | null>(null)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)

  const clearTimer = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
  }, [])

  const spawnWorker = useCallback(() => {
    const worker = new Worker(new URL('./regex.worker.ts', import.meta.url), {
      type: 'module',
    })

    worker.onmessage = (event: MessageEvent<RegexWorkerResponse>) => {
      const response = event.data
      if (response.requestId !== requestIdRef.current) {
        return
      }
      clearTimer()
      inFlightIdRef.current = null
      setIsExecuting(false)
      setRedosAborted(false)
      setResult(response)
    }

    worker.onerror = () => {
      clearTimer()
      inFlightIdRef.current = null
      setIsExecuting(false)
    }

    workerRef.current = worker
    return worker
  }, [clearTimer])

  const dispatchRegex = useCallback(
    (payload: Omit<RegexWorkerRequest, 'requestId'>) => {
      clearTimer()

      // Terminate busy worker if superseding a slow pattern
      if (inFlightIdRef.current !== null && workerRef.current) {
        workerRef.current.terminate()
        workerRef.current = null
      }

      const worker = workerRef.current ?? spawnWorker()
      const nextId = requestIdRef.current + 1
      requestIdRef.current = nextId
      inFlightIdRef.current = nextId
      setIsExecuting(true)
      setRedosAborted(false)

      timeoutRef.current = window.setTimeout(() => {
        if (inFlightIdRef.current !== nextId) return
        worker.terminate()
        workerRef.current = null
        inFlightIdRef.current = null
        timeoutRef.current = null
        spawnWorker()
        setIsExecuting(false)
        setRedosAborted(true)
        setResult(null)
      }, REDOS_TIMEOUT_MS)

      worker.postMessage({ ...payload, requestId: nextId } as RegexWorkerRequest)
    },
    [clearTimer, spawnWorker],
  )

  useEffect(() => {
    spawnWorker()
    return () => {
      clearTimer()
      workerRef.current?.terminate()
      workerRef.current = null
    }
  }, [clearTimer, spawnWorker])

  const activeFlagsString = FLAG_META.map((f) => f.flag)
    .filter((f) => flags.includes(f))
    .join('')

  useEffect(() => {
    const debounce = window.setTimeout(() => {
      dispatchRegex({
        pattern,
        flags: activeFlagsString,
        text: testText,
        replaceEnabled,
        replacement,
      })
    }, 60)

    return () => window.clearTimeout(debounce)
  }, [
    pattern,
    activeFlagsString,
    testText,
    replaceEnabled,
    replacement,
    dispatchRegex,
  ])

  const handleToggleFlag = (flag: RegexFlag) => {
    setFlags((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag],
    )
  }

  const handleSelectPreset = (presetId: string) => {
    setSelectedPresetId(presetId)
    const preset = REGEX_PRESETS.find((p) => p.id === presetId)
    if (!preset) return
    setPattern(preset.pattern)
    setFlags(preset.flags)
    setTestText(preset.testText)
    if (preset.replacement !== undefined) {
      setReplacement(preset.replacement)
    }
  }

  const handleClear = () => {
    setPattern('')
    setTestText('')
    setReplacement('')
    setSelectedPresetId('')
    setRedosAborted(false)
  }

  const handleScrollSync = () => {
    if (textareaRef.current && backdropRef.current) {
      backdropRef.current.scrollTop = textareaRef.current.scrollTop
      backdropRef.current.scrollLeft = textareaRef.current.scrollLeft
    }
  }

  const handleCopyReplaced = async () => {
    const text = result?.replacedText ?? ''
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setCopiedReplace(true)
      window.setTimeout(() => setCopiedReplace(false), 1400)
    } catch {
      // Clipboard unavailable
    }
  }

  const matches = result?.matches ?? []
  const syntaxError = result?.error
  const highlightedNodes =
    !syntaxError && !redosAborted
      ? buildHighlightedNodes(testText, matches)
      : [testText]

  return (
    <div className="flex h-full min-h-0 flex-col bg-zinc-950">
      {/* Pattern & Flags Bar */}
      <div className="space-y-2 border-b border-zinc-800 bg-zinc-900/30 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Framed Regex Input */}
          <div
            className={`flex min-w-[260px] flex-1 items-center rounded-md border bg-zinc-950 px-3 py-1.5 font-mono text-xs ${
              syntaxError
                ? 'border-rose-500/60'
                : 'border-zinc-800 focus-within:border-emerald-500/60'
            }`}
          >
            <span className="select-none pr-1.5 text-sm font-semibold text-zinc-500">
              /
            </span>
            <input
              type="text"
              aria-label="Regular expression pattern"
              value={pattern}
              onChange={(event) => {
                setPattern(event.target.value)
                setSelectedPresetId('')
              }}
              placeholder="Enter regular expression..."
              spellCheck={false}
              autoComplete="off"
              className="w-full bg-transparent text-zinc-100 placeholder-zinc-600 focus:outline-none"
            />
            <span className="select-none pl-1.5 text-sm font-semibold text-zinc-500">
              /
            </span>
            <span className="pl-1 font-semibold text-emerald-400">
              {activeFlagsString}
            </span>
          </div>

          {/* Flag Pills */}
          <div
            role="group"
            aria-label="Regex flags"
            className="inline-flex overflow-hidden rounded-md border border-zinc-800 bg-zinc-950 font-mono text-xs"
          >
            {FLAG_META.map(({ flag, label }) => {
              const active = flags.includes(flag)
              return (
                <button
                  key={flag}
                  type="button"
                  title={label}
                  aria-label={`Toggle ${flag} flag: ${label}`}
                  aria-pressed={active}
                  onClick={() => handleToggleFlag(flag)}
                  className={`border-l border-zinc-800 px-2.5 py-1.5 transition-colors first:border-l-0 ${
                    active
                      ? 'bg-emerald-500/15 font-semibold text-emerald-300'
                      : 'text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200'
                  }`}
                >
                  {flag}
                </button>
              )
            })}
          </div>

          {/* Presets Dropdown */}
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
            <select
              aria-label="Presets"
              value={selectedPresetId}
              onChange={(event) => handleSelectPreset(event.target.value)}
              className="rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-200 focus:border-emerald-500/60 focus:outline-none"
            >
              <option value="" disabled>
                Presets...
              </option>
              {REGEX_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>

          {/* Replace Mode Toggle + Clear */}
          <button
            type="button"
            onClick={() => setReplaceEnabled((prev) => !prev)}
            aria-pressed={replaceEnabled}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-mono text-xs transition-colors ${
              replaceEnabled
                ? 'border-sky-500/40 bg-sky-500/15 font-medium text-sky-300'
                : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900'
            }`}
          >
            <Replace className="h-3.5 w-3.5" />
            Replace
          </button>

          <button
            type="button"
            onClick={handleClear}
            disabled={!pattern && !testText}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-300 transition-colors hover:border-zinc-700 hover:bg-zinc-900 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Eraser className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>

        {/* Inline Syntax Error Banner */}
        {syntaxError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 font-mono text-xs text-rose-300"
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
            <span>{syntaxError}</span>
          </div>
        )}

        {/* ReDoS Protection Banner */}
        {redosAborted && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded border border-amber-500/40 bg-amber-500/15 px-3 py-2 font-mono text-xs font-medium text-amber-200"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Execution Aborted (ReDoS Protection): Pattern took &gt;1.5s due to
              catastrophic backtracking
            </span>
          </div>
        )}
      </div>

      {/* Main Split Body */}
      <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-zinc-800 lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        {/* Left: Test String with Highlighted Backdrop + Optional Replace */}
        <section
          aria-label="Test String and Replace"
          className="flex min-h-0 flex-col bg-zinc-950"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-4 py-2">
            <span className="font-mono text-xs font-medium text-zinc-200">
              Test String
            </span>
            <div className="flex items-center gap-2 font-mono text-[11px]">
              <span
                className={`rounded border px-2 py-0.5 ${
                  redosAborted
                    ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                    : result && result.totalMatchCount > 0
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                }`}
              >
                {redosAborted
                  ? 'Aborted'
                  : `${result?.totalMatchCount ?? 0} ${
                      result?.totalMatchCount === 1 ? 'match' : 'matches'
                    }`}
              </span>

              <span className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-zinc-400">
                <Clock className="h-3 w-3" />
                {isExecuting
                  ? 'Running...'
                  : result
                    ? `${result.durationMs.toFixed(2)} ms`
                    : '—'}
              </span>
            </div>
          </div>

          {/* Synchronized Highlight Overlay + Textarea */}
          <div className="relative min-h-[240px] flex-1 overflow-hidden bg-zinc-950">
            <div
              ref={backdropRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-auto p-4 font-mono text-xs leading-6 whitespace-pre-wrap break-words text-zinc-200 [font-variant-ligatures:none] [scrollbar-gutter:stable]"
            >
              {highlightedNodes}
              {testText.endsWith('\n') ? '\n' : null}
            </div>
            <textarea
              ref={textareaRef}
              aria-label="Test string input"
              value={testText}
              onChange={(event) => setTestText(event.target.value)}
              onScroll={handleScrollSync}
              placeholder="Enter test text here..."
              spellCheck={false}
              autoComplete="off"
              className="relative z-10 h-full w-full resize-none overflow-auto bg-transparent p-4 font-mono text-xs leading-6 whitespace-pre-wrap break-words text-transparent caret-zinc-100 placeholder-zinc-600 selection:bg-sky-500/30 selection:text-transparent focus:outline-none [font-variant-ligatures:none] [scrollbar-gutter:stable]"
            />
          </div>

          {/* Optional Replace Mode Drawer */}
          {replaceEnabled && (
            <div className="flex flex-col gap-2 border-t border-zinc-800 bg-zinc-900/30 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="regex-replacement-input"
                  className="font-mono text-[11px] uppercase tracking-wider text-sky-300"
                >
                  Replacement Pattern
                </label>
                <button
                  type="button"
                  onClick={() => void handleCopyReplaced()}
                  disabled={!result?.replacedText}
                  className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[11px] text-zinc-300 hover:border-zinc-700 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {copiedReplace ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy Output</span>
                    </>
                  )}
                </button>
              </div>

              <input
                id="regex-replacement-input"
                type="text"
                value={replacement}
                onChange={(event) => setReplacement(event.target.value)}
                placeholder="e.g. [$1] or $<name> or $&"
                spellCheck={false}
                autoComplete="off"
                className="w-full rounded border border-zinc-800 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-zinc-100 placeholder-zinc-600 focus:border-sky-500/60 focus:outline-none"
              />

              <textarea
                aria-label="Transformed replace output"
                readOnly
                rows={4}
                value={
                  redosAborted
                    ? ''
                    : syntaxError
                      ? ''
                      : (result?.replacedText ?? '')
                }
                placeholder="Transformed output will appear here..."
                spellCheck={false}
                className="w-full resize-y rounded border border-zinc-800 bg-zinc-950 p-2.5 font-mono text-xs leading-relaxed text-sky-200 placeholder-zinc-600 focus:outline-none"
              />
            </div>
          )}
        </section>

        {/* Right: Matches & Capture Groups Inspector */}
        <section
          aria-label="Matches and Capture Groups"
          className="flex min-h-0 flex-col bg-zinc-950"
        >
          <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2">
            <span className="font-mono text-xs font-medium text-zinc-200">
              Matches &amp; Capture Groups
            </span>
            {result?.truncated && (
              <span className="font-mono text-[10px] text-amber-300">
                Showing first {matches.length} of {result.totalMatchCount} matches
              </span>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {redosAborted ? (
              <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-4 font-mono text-xs text-amber-200">
                Worker was terminated after 1,500ms to protect UI responsiveness.
                Edit the pattern or test string to re-run safely.
              </div>
            ) : matches.length === 0 ? (
              <div className="flex h-full min-h-[160px] items-center justify-center rounded-md border border-dashed border-zinc-800 p-6 text-center font-mono text-xs text-zinc-600">
                {syntaxError
                  ? 'Fix the regular expression syntax error to inspect matches.'
                  : pattern
                    ? 'No matches found in the test string.'
                    : 'Enter a regular expression pattern above to see matches.'}
              </div>
            ) : (
              <div className="space-y-2">
                {matches.map((match, idx) => {
                  const isEven = idx % 2 === 0
                  const accentBorder = isEven
                    ? 'border-emerald-500/30'
                    : 'border-sky-500/30'
                  const badgeColor = isEven
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-sky-500/15 text-sky-300'

                  return (
                    <div
                      key={`${match.matchIndex}-${match.start}`}
                      className={`rounded-md border bg-zinc-900/40 p-2.5 font-mono text-xs ${accentBorder}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${badgeColor}`}
                          >
                            Match #{match.matchIndex}
                          </span>
                          <span className="text-[11px] text-zinc-500">
                            [{match.start}..{match.end}]
                          </span>
                        </div>
                        <span className="text-[10px] text-zinc-500">
                          len: {match.end - match.start}
                        </span>
                      </div>

                      <div className="mt-1.5 break-all rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-zinc-100">
                        {match.text === '' ? (
                          <span className="italic text-amber-400">
                            (empty match)
                          </span>
                        ) : (
                          match.text
                        )}
                      </div>

                      {(match.captures.length > 0 ||
                        match.namedGroups.length > 0) && (
                        <div className="mt-2 space-y-1 border-t border-zinc-800/80 pt-2">
                          {match.captures.map((cap) => (
                            <div
                              key={cap.index}
                              className="flex items-baseline gap-2 text-[11px]"
                            >
                              <span className="w-10 shrink-0 text-indigo-400">
                                ${cap.index}
                              </span>
                              <span className="break-all text-zinc-300">
                                {cap.value === undefined ? (
                                  <span className="italic text-zinc-600">
                                    undefined
                                  </span>
                                ) : cap.value === '' ? (
                                  <span className="italic text-zinc-500">
                                    (empty)
                                  </span>
                                ) : (
                                  cap.value
                                )}
                              </span>
                            </div>
                          ))}

                          {match.namedGroups.map((ng) => (
                            <div
                              key={ng.name}
                              className="flex items-baseline gap-2 text-[11px]"
                            >
                              <span className="shrink-0 rounded bg-amber-500/10 px-1 text-amber-300">
                                ?&lt;{ng.name}&gt;
                              </span>
                              <span className="break-all text-zinc-300">
                                {ng.value === undefined ? (
                                  <span className="italic text-zinc-600">
                                    undefined
                                  </span>
                                ) : ng.value === '' ? (
                                  <span className="italic text-zinc-500">
                                    (empty)
                                  </span>
                                ) : (
                                  ng.value
                                )}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
