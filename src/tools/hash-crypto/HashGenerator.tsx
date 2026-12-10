import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Eraser,
  FileUp,
  Hash,
  KeyRound,
  Shield,
  XCircle,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { DragEvent } from 'react'
import { CopyButton } from './HashCopyButton'
import { HmacTab } from './HmacTab'
import { SecretsKeypairTab } from './SecretsKeypairTab'
import type {
  CryptoWorkerRequest,
  CryptoWorkerResponse,
  HashWorkerResponse,
  HmacAlgorithm,
  HmacWorkerResponse,
  KeypairAlgorithm,
  KeypairWorkerResponse,
} from './types'

type ActiveTab = 'hash' | 'hmac' | 'secrets'

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function matchExpectedChecksum(
  expectedChecksum: string,
  hashResult: HashWorkerResponse | null,
): { matched: boolean; label: string } | null {
  const expected = expectedChecksum.trim()
  if (!expected || !hashResult || hashResult.digests.length === 0) {
    return null
  }
  const lowerExpected = expected.toLowerCase()
  for (const digest of hashResult.digests) {
    if (digest.hex.toLowerCase() === lowerExpected) {
      return { matched: true, label: `${digest.algorithm} (Hex)` }
    }
    if (digest.base64.toLowerCase() === lowerExpected) {
      return { matched: true, label: `${digest.algorithm} (Base64)` }
    }
  }
  return { matched: false, label: 'Mismatch' }
}

/**
 * Hash, HMAC & Web Crypto Secrets / Keypair Generator.
 */
export function HashGenerator() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('hash')

  // Tab 1: Text & File Hashing
  const [hashText, setHashText] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [expectedChecksum, setExpectedChecksum] = useState('')
  const [hashResult, setHashResult] = useState<HashWorkerResponse | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Tab 2: HMAC
  const [hmacMessage, setHmacMessage] = useState('')
  const [hmacSecret, setHmacSecret] = useState('')
  const [hmacSecretEncoding, setHmacSecretEncoding] = useState<'utf8' | 'hex'>(
    'utf8',
  )
  const [hmacAlgorithm, setHmacAlgorithm] = useState<HmacAlgorithm>('SHA-256')
  const [hmacResult, setHmacResult] = useState<HmacWorkerResponse | null>(null)

  // Tab 3: Keypair
  const [keypairAlg, setKeypairAlg] = useState<KeypairAlgorithm>('ECDSA-P256')
  const [keypairResult, setKeypairResult] =
    useState<KeypairWorkerResponse | null>(null)
  const [isGeneratingKeypair, setIsGeneratingKeypair] = useState(false)

  // Worker management
  const [isWorkerBusy, setIsWorkerBusy] = useState(false)
  const workerRef = useRef<Worker | null>(null)
  const requestIdRef = useRef(0)
  const inFlightIdRef = useRef<number | null>(null)

  const spawnWorker = useCallback(() => {
    const worker = new Worker(
      new URL('./crypto.worker.ts', import.meta.url),
      { type: 'module' },
    )

    worker.onmessage = (event: MessageEvent<CryptoWorkerResponse>) => {
      const response = event.data
      if (response.requestId !== requestIdRef.current) {
        return
      }
      inFlightIdRef.current = null
      setIsWorkerBusy(false)

      if (response.type === 'hash') {
        setHashResult(response)
      } else if (response.type === 'hmac') {
        setHmacResult(response)
      } else {
        setIsGeneratingKeypair(false)
        setKeypairResult(response)
      }
    }

    worker.onerror = () => {
      inFlightIdRef.current = null
      setIsWorkerBusy(false)
      setIsGeneratingKeypair(false)
    }

    workerRef.current = worker
    return worker
  }, [])

  const postToWorker = useCallback(
    (
      payload:
        | Omit<Extract<CryptoWorkerRequest, { type: 'hash' }>, 'requestId'>
        | Omit<Extract<CryptoWorkerRequest, { type: 'hmac' }>, 'requestId'>
        | Omit<Extract<CryptoWorkerRequest, { type: 'keypair' }>, 'requestId'>,
    ) => {
      if (inFlightIdRef.current !== null && workerRef.current) {
        workerRef.current.terminate()
        workerRef.current = null
      }

      const worker = workerRef.current ?? spawnWorker()
      const nextId = requestIdRef.current + 1
      requestIdRef.current = nextId
      inFlightIdRef.current = nextId
      setIsWorkerBusy(true)
      worker.postMessage({ ...payload, requestId: nextId } as CryptoWorkerRequest)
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

  // Dispatch Tab 1 hashing
  useEffect(() => {
    if (activeTab !== 'hash') return
    const timer = window.setTimeout(() => {
      if (selectedFile) {
        postToWorker({ type: 'hash', file: selectedFile })
      } else {
        postToWorker({ type: 'hash', text: hashText })
      }
    }, 40)
    return () => window.clearTimeout(timer)
  }, [activeTab, hashText, selectedFile, postToWorker])

  // Dispatch Tab 2 HMAC
  useEffect(() => {
    if (activeTab !== 'hmac') return
    const timer = window.setTimeout(() => {
      postToWorker({
        type: 'hmac',
        message: hmacMessage,
        secret: hmacSecret,
        secretEncoding: hmacSecretEncoding,
        algorithm: hmacAlgorithm,
      })
    }, 40)
    return () => window.clearTimeout(timer)
  }, [
    activeTab,
    hmacMessage,
    hmacSecret,
    hmacSecretEncoding,
    hmacAlgorithm,
    postToWorker,
  ])

  const handleGenerateKeypair = () => {
    setIsGeneratingKeypair(true)
    postToWorker({ type: 'keypair', algorithm: keypairAlg })
  }

  const handleFilePicked = (file: File | undefined) => {
    if (!file) return
    setSelectedFile(file)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
    const dropped = event.dataTransfer.files?.[0]
    handleFilePicked(dropped)
  }

  const checksumMatch = matchExpectedChecksum(expectedChecksum, hashResult)

  return (
    <div className="flex h-full min-h-0 flex-col bg-zinc-950">
      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-4 py-2">
        <div className="inline-flex flex-wrap rounded-md border border-zinc-800 bg-zinc-900/70 p-0.5 font-mono text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('hash')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1 transition-colors ${
              activeTab === 'hash'
                ? 'bg-zinc-800 font-medium text-emerald-300'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Hash className="h-3.5 w-3.5" />
            Text &amp; File Hashing
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('hmac')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1 transition-colors ${
              activeTab === 'hmac'
                ? 'bg-zinc-800 font-medium text-emerald-300'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            HMAC Generator
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('secrets')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1 transition-colors ${
              activeTab === 'secrets'
                ? 'bg-zinc-800 font-medium text-emerald-300'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            Secrets &amp; Keypairs
          </button>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[11px] ${
            isWorkerBusy
              ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
              : 'border-zinc-800 bg-zinc-900 text-zinc-400'
          }`}
        >
          <Cpu className="h-3 w-3" />
          {isWorkerBusy ? 'Computing...' : 'Native Web Crypto'}
        </span>
      </div>

      {/* Tab Content */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {activeTab === 'hash' && (
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4">
            {/* Input Area: Text + Drag-and-Drop File */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="flex flex-col gap-1.5 lg:col-span-2">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="hash-text-input"
                    className="font-mono text-[11px] uppercase tracking-wider text-zinc-400"
                  >
                    {selectedFile
                      ? 'File Hashing Active (Clear file to hash text)'
                      : 'Text Input (UTF-8)'}
                  </label>
                  <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-500">
                    {hashResult && !hashResult.error && (
                      <span>{formatByteSize(hashResult.byteLength)}</span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setHashText('')
                        setSelectedFile(null)
                      }}
                      disabled={!hashText && !selectedFile}
                      className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-zinc-300 hover:border-zinc-700 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Eraser className="h-3 w-3" />
                      Clear
                    </button>
                  </div>
                </div>
                <textarea
                  id="hash-text-input"
                  value={hashText}
                  disabled={Boolean(selectedFile)}
                  onChange={(event) => setHashText(event.target.value)}
                  placeholder="Type or paste text to hash locally..."
                  spellCheck={false}
                  rows={5}
                  className="w-full resize-y rounded-md border border-zinc-800 bg-zinc-900/60 p-3 font-mono text-xs leading-relaxed text-zinc-100 placeholder-zinc-600 focus:border-emerald-500/60 focus:outline-none disabled:cursor-not-allowed disabled:opacity-45"
                />
              </div>

              {/* Local File Dropzone */}
              <div className="flex flex-col gap-1.5">
                <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                  Local File Drop (Zero Upload)
                </span>
                <div
                  onDragOver={(event) => {
                    event.preventDefault()
                    setIsDragging(true)
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      fileInputRef.current?.click()
                    }
                  }}
                  className={`flex flex-1 cursor-pointer flex-col items-center justify-center rounded-md border border-dashed p-4 text-center transition-colors ${
                    isDragging
                      ? 'border-emerald-400 bg-emerald-500/10 text-emerald-200'
                      : selectedFile
                        ? 'border-sky-500/50 bg-sky-500/10 text-sky-200'
                        : 'border-zinc-700 bg-zinc-900/40 text-zinc-400 hover:border-zinc-600 hover:bg-zinc-900/70'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={(event) =>
                      handleFilePicked(event.target.files?.[0])
                    }
                    className="hidden"
                  />
                  <FileUp className="h-5 w-5 text-zinc-400" />
                  {selectedFile ? (
                    <div className="mt-2 space-y-1 font-mono text-xs">
                      <p className="max-w-[200px] truncate font-medium text-sky-300">
                        {selectedFile.name}
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        {formatByteSize(selectedFile.size)}
                      </p>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation()
                          setSelectedFile(null)
                        }}
                        className="mt-1 rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 text-[10px] text-zinc-300 hover:text-zinc-100"
                      >
                        Switch back to text
                      </button>
                    </div>
                  ) : (
                    <div className="mt-2 space-y-1 font-mono text-[11px]">
                      <p className="text-zinc-300">
                        Drop file here or click to browse
                      </p>
                      <p className="text-[10px] text-zinc-500">
                        Hashed locally via file.arrayBuffer()
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Verify Expected Checksum */}
            <div className="flex flex-wrap items-center gap-3 rounded-md border border-zinc-800 bg-zinc-900/40 px-4 py-2.5">
              <label
                htmlFor="verify-expected-checksum"
                className="font-mono text-xs font-medium text-zinc-300"
              >
                Verify Expected Checksum
              </label>
              <input
                id="verify-expected-checksum"
                type="text"
                value={expectedChecksum}
                onChange={(event) => setExpectedChecksum(event.target.value)}
                placeholder="Paste expected Hex or Base64 hash (case-insensitive)..."
                spellCheck={false}
                autoComplete="off"
                className="min-w-[240px] flex-1 rounded border border-zinc-800 bg-zinc-950 px-3 py-1 font-mono text-xs text-zinc-100 placeholder-zinc-600 focus:border-emerald-500/60 focus:outline-none"
              />
              {checksumMatch && (
                <span
                  role="status"
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                    checksumMatch.matched
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {checksumMatch.matched ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 text-rose-400" />
                  )}
                  {checksumMatch.matched
                    ? `Match · ${checksumMatch.label}`
                    : 'Mismatch'}
                </span>
              )}
            </div>

            {hashResult?.error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 font-mono text-xs text-rose-300"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{hashResult.error}</span>
              </div>
            )}

            {/* Digest Cards */}
            <div className="space-y-3">
              {(hashResult?.digests ?? []).map((entry) => {
                const expectedLower = expectedChecksum.trim().toLowerCase()
                const hexMatched =
                  Boolean(expectedLower) &&
                  entry.hex.toLowerCase() === expectedLower
                const b64Matched =
                  Boolean(expectedLower) &&
                  entry.base64.toLowerCase() === expectedLower

                return (
                  <div
                    key={entry.algorithm}
                    className={`rounded-md border bg-zinc-900/40 p-3.5 ${
                      hexMatched || b64Matched
                        ? 'border-emerald-500/50'
                        : 'border-zinc-800'
                    }`}
                  >
                    <div className="mb-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-zinc-100">
                          {entry.algorithm}
                        </span>
                        {entry.legacy && (
                          <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                            Legacy (Non-cryptographic)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
                      <div className="rounded border border-zinc-800/90 bg-zinc-950 p-2.5">
                        <div className="mb-1 flex items-center justify-between">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                            Hex
                          </span>
                          <CopyButton value={entry.hex} label="Copy Hex" />
                        </div>
                        <p className="break-all font-mono text-xs text-emerald-300">
                          {entry.hex}
                        </p>
                      </div>

                      <div className="rounded border border-zinc-800/90 bg-zinc-950 p-2.5">
                        <div className="mb-1 flex items-center justify-between">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                            Base64
                          </span>
                          <CopyButton
                            value={entry.base64}
                            label="Copy Base64"
                          />
                        </div>
                        <p className="break-all font-mono text-xs text-sky-300">
                          {entry.base64}
                        </p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {activeTab === 'hmac' && (
          <HmacTab
            message={hmacMessage}
            onMessageChange={setHmacMessage}
            secret={hmacSecret}
            onSecretChange={setHmacSecret}
            secretEncoding={hmacSecretEncoding}
            onSecretEncodingChange={setHmacSecretEncoding}
            algorithm={hmacAlgorithm}
            onAlgorithmChange={setHmacAlgorithm}
            result={hmacResult}
          />
        )}

        {activeTab === 'secrets' && (
          <SecretsKeypairTab
            keypairAlg={keypairAlg}
            onKeypairAlgChange={setKeypairAlg}
            onGenerateKeypair={handleGenerateKeypair}
            isGeneratingKeypair={isGeneratingKeypair}
            keypairResult={keypairResult}
          />
        )}
      </div>
    </div>
  )
}
