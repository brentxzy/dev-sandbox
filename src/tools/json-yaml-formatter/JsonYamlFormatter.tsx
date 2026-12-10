import {
  AlertTriangle,
  ArrowDownAZ,
  Braces,
  Check,
  Columns2,
  Copy,
  Cpu,
  Download,
  Eraser,
  FileCode2,
  GitCompareArrows,
  Minimize2,
  Rows2,
  Sparkles,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  DataFormat,
  DiffRequest,
  DiffResponse,
  FormatRequest,
  FormatResponse,
  IndentOption,
  InputFormatMode,
  WorkerRequest,
  WorkerResponse,
} from './types'

type WorkspaceMode = 'format' | 'diff'
type DiffViewMode = 'unified' | 'split'

const SAMPLE_FORMAT_INPUT = `{
  "service": "dev-sandbox-api",
  "version": "2.4.0",
  "zeroNetwork": true,
  "limits": {
    "maxPayloadBytes": 10485760,
    "workerTimeoutMs": 5000
  },
  "features": ["jwt-decode", "json-yaml", "crypto-hash", "regex-worker"],
  "metadata": {
    "owner": "platform-team",
    "environment": "local-browser"
  }
}`

const SAMPLE_DIFF_ORIGINAL = `{
  "zebra": "last-key",
  "service": "auth-gateway",
  "port": 8080,
  "features": {
    "strictCsp": true,
    "offlineCache": false
  },
  "allowedAlgs": ["HS256", "RS256"]
}`

const SAMPLE_DIFF_MODIFIED = `service: auth-gateway
port: 8443
allowedAlgs:
  - HS256
  - ES256
features:
  offlineCache: true
  strictCsp: true
zebra: last-key
`

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function downloadTextFile(content: string, format: DataFormat): void {
  const mime = format === 'json' ? 'application/json' : 'text/yaml'
  const filename = `formatted.${format}`
  const blob = new Blob([content], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

/**
 * Worker-backed JSON / YAML Formatter, Bidirectional Converter, and Structural Diff tool.
 */
export function JsonYamlFormatter() {
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('format')

  // Format & Convert state
  const [inputText, setInputText] = useState('')
  const [inputFormat, setInputFormat] = useState<InputFormatMode>('auto')
  const [targetFormat, setTargetFormat] = useState<DataFormat>('json')
  const [indent, setIndent] = useState<IndentOption>('2')
  const [minify, setMinify] = useState(false)
  const [sortKeys, setSortKeys] = useState(false)
  const [copied, setCopied] = useState(false)
  const [formatResult, setFormatResult] = useState<FormatResponse | null>(null)

  // Diff Compare state
  const [diffOriginal, setDiffOriginal] = useState('')
  const [diffModified, setDiffModified] = useState('')
  const [formatAndSortDiff, setFormatAndSortDiff] = useState(true)
  const [diffViewMode, setDiffViewMode] = useState<DiffViewMode>('unified')
  const [diffResult, setDiffResult] = useState<DiffResponse | null>(null)

  // Worker state
  const [isWorkerBusy, setIsWorkerBusy] = useState(false)
  const [workerError, setWorkerError] = useState<string | null>(null)

  const workerRef = useRef<Worker | null>(null)
  const requestIdRef = useRef(0)
  const inFlightIdRef = useRef<number | null>(null)

  const spawnWorker = useCallback(() => {
    const worker = new Worker(
      new URL('./formatter.worker.ts', import.meta.url),
      { type: 'module' },
    )

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const response = event.data
      if (response.requestId !== requestIdRef.current) {
        return
      }
      inFlightIdRef.current = null
      setIsWorkerBusy(false)
      setWorkerError(null)

      if (response.type === 'format') {
        setFormatResult(response)
      } else {
        setDiffResult(response)
      }
    }

    worker.onerror = (event) => {
      inFlightIdRef.current = null
      setIsWorkerBusy(false)
      setWorkerError(event.message || 'Worker execution failed.')
    }

    workerRef.current = worker
    return worker
  }, [])

  const postToWorker = useCallback(
    (payload: Omit<FormatRequest, 'requestId'> | Omit<DiffRequest, 'requestId'>) => {
      // Cancel stale heavy computation immediately by terminating busy worker
      if (inFlightIdRef.current !== null && workerRef.current) {
        workerRef.current.terminate()
        workerRef.current = null
      }

      const worker = workerRef.current ?? spawnWorker()
      const nextId = requestIdRef.current + 1
      requestIdRef.current = nextId
      inFlightIdRef.current = nextId
      setIsWorkerBusy(true)

      worker.postMessage({ ...payload, requestId: nextId } as WorkerRequest)
    },
    [spawnWorker],
  )

  useEffect(() => {
    spawnWorker()
    return () => {
      workerRef.current?.terminate()
      workerRef.current = null
    }
  }, [spawnWorker])

  useEffect(() => {
    if (workspaceMode !== 'format') return
    const timer = window.setTimeout(() => {
      postToWorker({
        type: 'format',
        input: inputText,
        inputFormat,
        targetFormat,
        indent,
        minify,
        sortKeys,
      })
    }, 60)
    return () => window.clearTimeout(timer)
  }, [
    workspaceMode,
    inputText,
    inputFormat,
    targetFormat,
    indent,
    minify,
    sortKeys,
    postToWorker,
  ])

  useEffect(() => {
    if (workspaceMode !== 'diff') return
    const timer = window.setTimeout(() => {
      postToWorker({
        type: 'diff',
        original: diffOriginal,
        modified: diffModified,
        formatAndSort: formatAndSortDiff,
      })
    }, 80)
    return () => window.clearTimeout(timer)
  }, [
    workspaceMode,
    diffOriginal,
    diffModified,
    formatAndSortDiff,
    postToWorker,
  ])

  const handleCopyOutput = async () => {
    const text = formatResult?.output ?? ''
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard API unavailable
    }
  }

  const handleSelectIndent = (nextIndent: IndentOption) => {
    setIndent(nextIndent)
    setMinify(false)
  }

  const outputText = formatResult?.output ?? ''
  const syntaxError = formatResult?.error

  return (
    <div className="flex h-full min-h-0 flex-col bg-zinc-950">
      {/* Top Workspace Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-4 py-2">
        <div className="inline-flex rounded-md border border-zinc-800 bg-zinc-900/70 p-0.5 font-mono text-xs">
          <button
            type="button"
            onClick={() => setWorkspaceMode('format')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1 transition-colors ${
              workspaceMode === 'format'
                ? 'bg-zinc-800 font-medium text-emerald-300'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Braces className="h-3.5 w-3.5" />
            Format &amp; Convert
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceMode('diff')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1 transition-colors ${
              workspaceMode === 'diff'
                ? 'bg-zinc-800 font-medium text-emerald-300'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <GitCompareArrows className="h-3.5 w-3.5" />
            Diff Compare
          </button>
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px]">
          <span
            className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 ${
              isWorkerBusy
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                : 'border-zinc-800 bg-zinc-900 text-zinc-400'
            }`}
          >
            <Cpu className="h-3 w-3" />
            {isWorkerBusy ? 'Worker Processing...' : 'Web Worker Ready'}
          </span>
        </div>
      </div>

      {workerError && (
        <div
          role="alert"
          className="flex items-center gap-2 border-b border-rose-500/30 bg-rose-500/10 px-4 py-2 font-mono text-xs text-rose-300"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{workerError}</span>
        </div>
      )}

      {workspaceMode === 'format' ? (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Format & Convert Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900/30 px-4 py-2">
            <div className="flex flex-wrap items-center gap-2">
              {/* Prettify Indent Options */}
              <div
                role="group"
                aria-label="Prettify indentation"
                className="inline-flex overflow-hidden rounded border border-zinc-800 bg-zinc-950 font-mono text-[11px]"
              >
                <span className="border-r border-zinc-800 bg-zinc-900/70 px-2 py-1 text-zinc-500">
                  Prettify
                </span>
                {(['2', '4', 'tab'] as const).map((opt) => {
                  const active = !minify && indent === opt
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleSelectIndent(opt)}
                      className={`px-2 py-1 transition-colors ${
                        active
                          ? 'bg-emerald-500/15 font-medium text-emerald-300'
                          : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                      }`}
                    >
                      {opt === 'tab' ? 'Tab' : `${opt} sp`}
                    </button>
                  )
                })}
              </div>

              <button
                type="button"
                onClick={() => setMinify((prev) => !prev)}
                aria-pressed={minify}
                className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                  minify
                    ? 'border-emerald-500/40 bg-emerald-500/15 font-medium text-emerald-300'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900'
                }`}
              >
                <Minimize2 className="h-3 w-3" />
                Minify
              </button>

              <div className="inline-flex overflow-hidden rounded border border-zinc-800 bg-zinc-950 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => setTargetFormat('json')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 transition-colors ${
                    targetFormat === 'json'
                      ? 'bg-sky-500/15 font-medium text-sky-300'
                      : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                  }`}
                >
                  <FileCode2 className="h-3 w-3" />
                  Convert to JSON
                </button>
                <button
                  type="button"
                  onClick={() => setTargetFormat('yaml')}
                  className={`inline-flex items-center gap-1 border-l border-zinc-800 px-2.5 py-1 transition-colors ${
                    targetFormat === 'yaml'
                      ? 'bg-sky-500/15 font-medium text-sky-300'
                      : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                  }`}
                >
                  <FileCode2 className="h-3 w-3" />
                  Convert to YAML
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSortKeys((prev) => !prev)}
                aria-pressed={sortKeys}
                className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                  sortKeys
                    ? 'border-indigo-500/40 bg-indigo-500/15 font-medium text-indigo-300'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900'
                }`}
              >
                <ArrowDownAZ className="h-3.5 w-3.5" />
                Sort Keys A–Z
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setInputText(SAMPLE_FORMAT_INPUT)}
                className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] text-emerald-300 transition-colors hover:bg-emerald-500/20"
              >
                <Sparkles className="h-3 w-3" />
                Load Sample
              </button>
              <button
                type="button"
                onClick={() => setInputText('')}
                disabled={!inputText}
                className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 font-mono text-[11px] text-zinc-300 transition-colors hover:border-zinc-700 hover:bg-zinc-900 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Eraser className="h-3 w-3" />
                Clear
              </button>
            </div>
          </div>

          {syntaxError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-500/30 bg-rose-500/10 px-4 py-2 font-mono text-xs text-rose-300"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>
                  <strong className="uppercase">{syntaxError.format}</strong>{' '}
                  syntax error
                  {syntaxError.line !== undefined && (
                    <>
                      {' '}
                      at line <strong>{syntaxError.line}</strong>
                      {syntaxError.column !== undefined && (
                        <>
                          , column <strong>{syntaxError.column}</strong>
                        </>
                      )}
                    </>
                  )}
                  : {syntaxError.message}
                </span>
              </div>
            </div>
          )}

          {formatResult?.warning && !syntaxError && (
            <div className="border-b border-amber-500/25 bg-amber-500/10 px-4 py-1.5 font-mono text-[11px] text-amber-300">
              {formatResult.warning}
            </div>
          )}

          {/* Split-Pane Editor */}
          <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-zinc-800 lg:grid-cols-2 lg:divide-x lg:divide-y-0">
            {/* Input Pane */}
            <div className="flex min-h-0 flex-col">
              <div className="flex items-center justify-between border-b border-zinc-800/80 px-4 py-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-medium text-zinc-200">
                    Input
                  </span>
                  {inputFormat === 'auto' && formatResult?.detectedFormat && (
                    <span className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] uppercase text-zinc-300">
                      Detected: {formatResult.detectedFormat}
                    </span>
                  )}
                </div>

                <div
                  role="group"
                  aria-label="Input format mode"
                  className="inline-flex overflow-hidden rounded border border-zinc-800 bg-zinc-950 font-mono text-[10px]"
                >
                  {(['auto', 'json', 'yaml'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setInputFormat(mode)}
                      className={`px-2 py-0.5 uppercase transition-colors ${
                        inputFormat === mode
                          ? 'bg-zinc-800 font-semibold text-zinc-100'
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                aria-label="JSON or YAML input"
                value={inputText}
                onChange={(event) => setInputText(event.target.value)}
                placeholder="Paste JSON or YAML here, or click Load Sample..."
                spellCheck={false}
                autoComplete="off"
                className="min-h-[260px] flex-1 resize-none bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-100 placeholder-zinc-600 focus:outline-none"
              />
            </div>

            {/* Output Pane */}
            <div className="flex min-h-0 flex-col">
              <div className="flex items-center justify-between border-b border-zinc-800/80 px-4 py-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-medium text-zinc-200">
                    Formatted Output
                  </span>
                  <span className="rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-sky-300">
                    .{targetFormat}
                  </span>
                  {formatResult?.stats && outputText && (
                    <span className="font-mono text-[10px] text-zinc-500">
                      {formatResult.stats.lines} lines ·{' '}
                      {formatBytes(formatResult.stats.bytes)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyOutput()}
                    disabled={!outputText}
                    className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[11px] text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadTextFile(outputText, targetFormat)}
                    disabled={!outputText}
                    className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[11px] text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Download className="h-3 w-3" />
                    .{targetFormat}
                  </button>
                </div>
              </div>

              <textarea
                aria-label="Formatted output"
                readOnly
                value={outputText}
                placeholder="Formatted output will appear here..."
                spellCheck={false}
                className="min-h-[260px] flex-1 resize-none bg-zinc-900/30 p-4 font-mono text-xs leading-relaxed text-zinc-200 placeholder-zinc-600 focus:outline-none"
              />
            </div>
          </div>
        </div>
      ) : (
        /* Diff Compare Mode */
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Diff Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900/30 px-4 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFormatAndSortDiff((prev) => !prev)}
                aria-pressed={formatAndSortDiff}
                className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                  formatAndSortDiff
                    ? 'border-indigo-500/40 bg-indigo-500/15 font-medium text-indigo-300'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900'
                }`}
              >
                <ArrowDownAZ className="h-3.5 w-3.5" />
                Format &amp; Sort Before Diff
              </button>

              <div className="inline-flex overflow-hidden rounded border border-zinc-800 bg-zinc-950 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => setDiffViewMode('unified')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 transition-colors ${
                    diffViewMode === 'unified'
                      ? 'bg-zinc-800 font-medium text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Rows2 className="h-3 w-3" />
                  Unified
                </button>
                <button
                  type="button"
                  onClick={() => setDiffViewMode('split')}
                  className={`inline-flex items-center gap-1 border-l border-zinc-800 px-2.5 py-1 transition-colors ${
                    diffViewMode === 'split'
                      ? 'bg-zinc-800 font-medium text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Columns2 className="h-3 w-3" />
                  Split
                </button>
              </div>

              {diffResult && !diffResult.error && (
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                    +{diffResult.additions} added
                  </span>
                  <span className="rounded border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-rose-300">
                    -{diffResult.deletions} removed
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDiffOriginal(SAMPLE_DIFF_ORIGINAL)
                  setDiffModified(SAMPLE_DIFF_MODIFIED)
                }}
                className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] text-emerald-300 transition-colors hover:bg-emerald-500/20"
              >
                <Sparkles className="h-3 w-3" />
                Load Sample Diff
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiffOriginal('')
                  setDiffModified('')
                }}
                disabled={!diffOriginal && !diffModified}
                className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 font-mono text-[11px] text-zinc-300 transition-colors hover:border-zinc-700 hover:bg-zinc-900 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Eraser className="h-3 w-3" />
                Clear
              </button>
            </div>
          </div>

          {diffResult?.error && (
            <div
              role="alert"
              className="flex items-start gap-2 border-b border-rose-500/30 bg-rose-500/10 px-4 py-2 font-mono text-xs text-rose-300"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>
                <strong className="uppercase">{diffResult.error.pane}</strong>{' '}
                pane ({diffResult.error.detail.format.toUpperCase()}) syntax error
                {diffResult.error.detail.line !== undefined && (
                  <>
                    {' '}
                    at line <strong>{diffResult.error.detail.line}</strong>
                    {diffResult.error.detail.column !== undefined && (
                      <>
                        , column <strong>{diffResult.error.detail.column}</strong>
                      </>
                    )}
                  </>
                )}
                : {diffResult.error.detail.message}
              </span>
            </div>
          )}

          {/* Two Side-by-Side Input Panes */}
          <div className="grid h-56 shrink-0 grid-cols-1 divide-y divide-zinc-800 border-b border-zinc-800 md:grid-cols-2 md:divide-x md:divide-y-0">
            <div className="flex min-h-0 flex-col">
              <div className="border-b border-zinc-800/80 px-4 py-1.5 font-mono text-[11px] font-medium text-zinc-300">
                Original
              </div>
              <textarea
                aria-label="Original text"
                value={diffOriginal}
                onChange={(event) => setDiffOriginal(event.target.value)}
                placeholder="Paste original JSON or YAML..."
                spellCheck={false}
                className="flex-1 resize-none bg-zinc-950 p-3 font-mono text-xs leading-relaxed text-zinc-100 placeholder-zinc-600 focus:outline-none"
              />
            </div>

            <div className="flex min-h-0 flex-col">
              <div className="border-b border-zinc-800/80 px-4 py-1.5 font-mono text-[11px] font-medium text-zinc-300">
                Modified
              </div>
              <textarea
                aria-label="Modified text"
                value={diffModified}
                onChange={(event) => setDiffModified(event.target.value)}
                placeholder="Paste modified JSON or YAML..."
                spellCheck={false}
                className="flex-1 resize-none bg-zinc-950 p-3 font-mono text-xs leading-relaxed text-zinc-100 placeholder-zinc-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Diff Output Pane */}
          <div className="min-h-0 flex-1 overflow-auto bg-zinc-950">
            {!diffOriginal && !diffModified ? (
              <div className="flex h-full items-center justify-center p-6 font-mono text-xs text-zinc-600">
                Paste Original and Modified JSON/YAML above or click &ldquo;Load Sample Diff&rdquo;.
              </div>
            ) : diffResult &&
              !diffResult.error &&
              diffResult.additions === 0 &&
              diffResult.deletions === 0 ? (
              <div className="flex items-center justify-center gap-2 border-b border-zinc-800/60 bg-emerald-500/5 px-4 py-3 font-mono text-xs text-emerald-300">
                <Check className="h-4 w-4" />
                <span>
                  {formatAndSortDiff
                    ? 'No structural differences found (whitespace & key order normalized).'
                    : 'Inputs are identical.'}
                </span>
              </div>
            ) : null}

            {diffResult &&
              !diffResult.error &&
              diffViewMode === 'unified' &&
              diffResult.unifiedLines.length > 0 && (
                <div className="font-mono text-xs">
                  {diffResult.unifiedLines.map((line, idx) => {
                    const rowStyle =
                      line.kind === 'added'
                        ? 'bg-emerald-500/10 text-emerald-300'
                        : line.kind === 'removed'
                          ? 'bg-rose-500/10 text-rose-300'
                          : 'text-zinc-400'
                    const marker =
                      line.kind === 'added'
                        ? '+'
                        : line.kind === 'removed'
                          ? '-'
                          : ' '

                    return (
                      <div
                        key={`${idx}-${line.oldLineNumber ?? 'n'}-${line.newLineNumber ?? 'n'}`}
                        className={`flex border-b border-zinc-900/60 ${rowStyle}`}
                      >
                        <span className="w-10 shrink-0 select-none border-r border-zinc-800/70 px-2 py-0.5 text-right text-[11px] text-zinc-600">
                          {line.oldLineNumber ?? ''}
                        </span>
                        <span className="w-10 shrink-0 select-none border-r border-zinc-800/70 px-2 py-0.5 text-right text-[11px] text-zinc-600">
                          {line.newLineNumber ?? ''}
                        </span>
                        <span className="w-6 shrink-0 select-none py-0.5 text-center font-semibold">
                          {marker}
                        </span>
                        <pre className="flex-1 whitespace-pre-wrap break-all py-0.5 pr-4">
                          {line.text}
                        </pre>
                      </div>
                    )
                  })}
                </div>
              )}

            {diffResult &&
              !diffResult.error &&
              diffViewMode === 'split' &&
              diffResult.splitRows.length > 0 && (
                <div className="font-mono text-xs">
                  {diffResult.splitRows.map((row, idx) => {
                    const leftStyle =
                      row.left.kind === 'removed'
                        ? 'bg-rose-500/10 text-rose-300'
                        : row.left.kind === 'empty'
                          ? 'bg-zinc-900/40 text-zinc-700'
                          : 'text-zinc-400'
                    const rightStyle =
                      row.right.kind === 'added'
                        ? 'bg-emerald-500/10 text-emerald-300'
                        : row.right.kind === 'empty'
                          ? 'bg-zinc-900/40 text-zinc-700'
                          : 'text-zinc-400'

                    return (
                      <div
                        key={idx}
                        className="grid grid-cols-2 divide-x divide-zinc-800 border-b border-zinc-900/60"
                      >
                        <div className={`flex min-w-0 ${leftStyle}`}>
                          <span className="w-10 shrink-0 select-none border-r border-zinc-800/70 px-2 py-0.5 text-right text-[11px] text-zinc-600">
                            {row.left.lineNumber ?? ''}
                          </span>
                          <span className="w-5 shrink-0 select-none py-0.5 text-center">
                            {row.left.kind === 'removed' ? '-' : ''}
                          </span>
                          <pre className="min-w-0 flex-1 whitespace-pre-wrap break-all py-0.5 pr-3">
                            {row.left.text}
                          </pre>
                        </div>

                        <div className={`flex min-w-0 ${rightStyle}`}>
                          <span className="w-10 shrink-0 select-none border-r border-zinc-800/70 px-2 py-0.5 text-right text-[11px] text-zinc-600">
                            {row.right.lineNumber ?? ''}
                          </span>
                          <span className="w-5 shrink-0 select-none py-0.5 text-center">
                            {row.right.kind === 'added' ? '+' : ''}
                          </span>
                          <pre className="min-w-0 flex-1 whitespace-pre-wrap break-all py-0.5 pr-3">
                            {row.right.text}
                          </pre>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
          </div>
        </div>
      )}
    </div>
  )
}
