import {
  AlertTriangle,
  Download,
  Key,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { useState } from 'react'
import {
  generateRandomSecret,
  generateSecurePassword,
  generateUuids,
} from './cryptoUtils'
import { CopyButton } from './HashCopyButton'
import type { KeypairAlgorithm, KeypairWorkerResponse } from './types'

interface SecretsKeypairTabProps {
  keypairAlg: KeypairAlgorithm
  onKeypairAlgChange: (alg: KeypairAlgorithm) => void
  onGenerateKeypair: () => void
  isGeneratingKeypair: boolean
  keypairResult: KeypairWorkerResponse | null
}

function downloadPem(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'application/x-pem-file;charset=utf-8' })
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
 * Tab 3: CSPRNG UUID/Secret/Password Generator & Web Crypto Keypair Generator.
 */
export function SecretsKeypairTab({
  keypairAlg,
  onKeypairAlgChange,
  onGenerateKeypair,
  isGeneratingKeypair,
  keypairResult,
}: SecretsKeypairTabProps) {
  // UUID state
  const [uuidCount, setUuidCount] = useState(4)
  const [uuids, setUuids] = useState<string[]>(() => generateUuids(4))

  // API Secret state
  const [secretBytes, setSecretBytes] = useState(32)
  const [apiSecret, setApiSecret] = useState(() => generateRandomSecret(32))

  // Password state
  const [pwLength, setPwLength] = useState(20)
  const [uppercase, setUppercase] = useState(true)
  const [lowercase, setLowercase] = useState(true)
  const [numbers, setNumbers] = useState(true)
  const [symbols, setSymbols] = useState(true)
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(false)
  const [passwordResult, setPasswordResult] = useState(() =>
    generateSecurePassword({
      length: 20,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: false,
    }),
  )

  const refreshPassword = (overrides?: {
    length?: number
    uppercase?: boolean
    lowercase?: boolean
    numbers?: boolean
    symbols?: boolean
    excludeAmbiguous?: boolean
  }) => {
    const nextOpts = {
      length: overrides?.length ?? pwLength,
      uppercase: overrides?.uppercase ?? uppercase,
      lowercase: overrides?.lowercase ?? lowercase,
      numbers: overrides?.numbers ?? numbers,
      symbols: overrides?.symbols ?? symbols,
      excludeAmbiguous: overrides?.excludeAmbiguous ?? excludeAmbiguous,
    }
    setPasswordResult(generateSecurePassword(nextOpts))
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 p-4">
      {/* Row 1: UUID + API Secret */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* UUID v4 Generator */}
        <section className="flex flex-col gap-3 rounded-md border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2">
            <div className="flex items-center gap-2">
              <Key className="h-4 w-4 text-emerald-400" />
              <h3 className="font-mono text-xs font-semibold text-zinc-200">
                UUID v4 (crypto.randomUUID)
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="UUID count"
                value={uuidCount}
                onChange={(event) => {
                  const count = Number(event.target.value)
                  setUuidCount(count)
                  setUuids(generateUuids(count))
                }}
                className="rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5 font-mono text-[11px] text-zinc-300 focus:outline-none"
              >
                {[1, 4, 8, 12].map((n) => (
                  <option key={n} value={n}>
                    {n}x
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setUuids(generateUuids(uuidCount))}
                className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] text-emerald-300 hover:bg-emerald-500/20"
              >
                <RefreshCw className="h-3 w-3" />
                Regenerate
              </button>
              <CopyButton value={uuids.join('\n')} label="Copy All" />
            </div>
          </div>

          <div className="space-y-1.5">
            {uuids.map((id) => (
              <div
                key={id}
                className="flex items-center justify-between gap-2 rounded border border-zinc-800 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-zinc-200"
              >
                <span className="truncate">{id}</span>
                <CopyButton value={id} label="Copy UUID" />
              </div>
            ))}
          </div>
        </section>

        {/* High-Entropy API Secret Generator */}
        <section className="flex flex-col gap-3 rounded-md border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-sky-400" />
              <h3 className="font-mono text-xs font-semibold text-zinc-200">
                API Secret ({apiSecret.entropyBits}-bit)
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Secret byte length"
                value={secretBytes}
                onChange={(event) => {
                  const len = Number(event.target.value)
                  setSecretBytes(len)
                  setApiSecret(generateRandomSecret(len))
                }}
                className="rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5 font-mono text-[11px] text-zinc-300 focus:outline-none"
              >
                <option value={16}>16 bytes (128-bit)</option>
                <option value={32}>32 bytes (256-bit)</option>
                <option value={48}>48 bytes (384-bit)</option>
                <option value={64}>64 bytes (512-bit)</option>
              </select>
              <button
                type="button"
                onClick={() => setApiSecret(generateRandomSecret(secretBytes))}
                className="inline-flex items-center gap-1 rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-mono text-[11px] text-sky-300 hover:bg-sky-500/20"
              >
                <RefreshCw className="h-3 w-3" />
                Regenerate
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="rounded border border-zinc-800 bg-zinc-950 p-2.5">
              <div className="mb-1 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Base64URL Token
                </span>
                <CopyButton value={apiSecret.base64Url} label="Copy Base64URL" />
              </div>
              <p className="break-all font-mono text-xs text-sky-300">
                {apiSecret.base64Url}
              </p>
            </div>

            <div className="rounded border border-zinc-800 bg-zinc-950 p-2.5">
              <div className="mb-1 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Hex Secret
                </span>
                <CopyButton value={apiSecret.hex} label="Copy Hex" />
              </div>
              <p className="break-all font-mono text-xs text-emerald-300">
                {apiSecret.hex}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Password Generator (Unbiased Rejection Sampling) */}
      <section className="flex flex-col gap-3 rounded-md border border-zinc-800 bg-zinc-900/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 pb-2">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-indigo-400" />
            <h3 className="font-mono text-xs font-semibold text-zinc-200">
              Password Generator (Unbiased Rejection Sampling)
            </h3>
            <span className="rounded border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
              ~{passwordResult.entropyBits} bits entropy
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => refreshPassword()}
              className="inline-flex items-center gap-1 rounded border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 font-mono text-[11px] text-indigo-300 hover:bg-indigo-500/20"
            >
              <RefreshCw className="h-3 w-3" />
              Generate
            </button>
            <CopyButton
              value={passwordResult.password}
              label="Copy Password"
            />
          </div>
        </div>

        <div className="rounded border border-zinc-800 bg-zinc-950 p-3 font-mono text-sm tracking-wide break-all text-zinc-100">
          {passwordResult.password || (
            <span className="text-xs text-amber-400">
              Enable at least one character set below.
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-zinc-300">
          <label className="flex items-center gap-2">
            <span className="text-zinc-400">Length: {pwLength}</span>
            <input
              type="range"
              min={8}
              max={128}
              value={pwLength}
              onChange={(event) => {
                const nextLen = Number(event.target.value)
                setPwLength(nextLen)
                refreshPassword({ length: nextLen })
              }}
              className="accent-indigo-400"
            />
          </label>

          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={uppercase}
              onChange={(event) => {
                const next = event.target.checked
                setUppercase(next)
                refreshPassword({ uppercase: next })
              }}
              className="accent-indigo-400"
            />
            A-Z
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={lowercase}
              onChange={(event) => {
                const next = event.target.checked
                setLowercase(next)
                refreshPassword({ lowercase: next })
              }}
              className="accent-indigo-400"
            />
            a-z
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={numbers}
              onChange={(event) => {
                const next = event.target.checked
                setNumbers(next)
                refreshPassword({ numbers: next })
              }}
              className="accent-indigo-400"
            />
            0-9
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={symbols}
              onChange={(event) => {
                const next = event.target.checked
                setSymbols(next)
                refreshPassword({ symbols: next })
              }}
              className="accent-indigo-400"
            />
            Symbols
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-zinc-400">
            <input
              type="checkbox"
              checked={excludeAmbiguous}
              onChange={(event) => {
                const next = event.target.checked
                setExcludeAmbiguous(next)
                refreshPassword({ excludeAmbiguous: next })
              }}
              className="accent-indigo-400"
            />
            No 0O1lI
          </label>
        </div>
      </section>

      {/* Asymmetric Keypair Generator */}
      <section className="flex flex-col gap-3 rounded-md border border-zinc-800 bg-zinc-900/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 pb-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <h3 className="font-mono text-xs font-semibold text-zinc-200">
              Asymmetric Keypair Generator (SPKI / PKCS8 PEM)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex overflow-hidden rounded border border-zinc-800 bg-zinc-950 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => onKeypairAlgChange('ECDSA-P256')}
                className={`px-2.5 py-1 transition-colors ${
                  keypairAlg === 'ECDSA-P256'
                    ? 'bg-emerald-500/15 font-medium text-emerald-300'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                ECDSA (P-256)
              </button>
              <button
                type="button"
                onClick={() => onKeypairAlgChange('RSA-OAEP-2048')}
                className={`border-l border-zinc-800 px-2.5 py-1 transition-colors ${
                  keypairAlg === 'RSA-OAEP-2048'
                    ? 'bg-emerald-500/15 font-medium text-emerald-300'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                RSA-OAEP (2048-bit)
              </button>
            </div>

            <button
              type="button"
              onClick={onGenerateKeypair}
              disabled={isGeneratingKeypair}
              className="inline-flex items-center gap-1.5 rounded border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isGeneratingKeypair ? 'animate-spin' : ''}`}
              />
              {isGeneratingKeypair ? 'Generating...' : 'Generate Keypair'}
            </button>
          </div>
        </div>

        {keypairResult?.error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded border border-rose-500/30 bg-rose-500/10 px-3 py-2 font-mono text-xs text-rose-300"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{keypairResult.error}</span>
          </div>
        )}

        {keypairResult && !keypairResult.error ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="overflow-hidden rounded border border-zinc-800 bg-zinc-950">
              <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2">
                <span className="font-mono text-[11px] font-medium text-emerald-300">
                  Public Key (SPKI · {keypairResult.algorithm})
                </span>
                <div className="flex items-center gap-1.5">
                  <CopyButton value={keypairResult.publicPem} label="Copy" />
                  <button
                    type="button"
                    onClick={() =>
                      downloadPem(
                        keypairResult.publicPem,
                        `${keypairResult.algorithm.toLowerCase()}-public.pem`,
                      )
                    }
                    className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[11px] text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
                  >
                    <Download className="h-3 w-3" />
                    .pem
                  </button>
                </div>
              </div>
              <pre className="max-h-56 overflow-auto p-3 font-mono text-[11px] leading-relaxed text-zinc-200">
                {keypairResult.publicPem}
              </pre>
            </div>

            <div className="overflow-hidden rounded border border-zinc-800 bg-zinc-950">
              <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2">
                <span className="font-mono text-[11px] font-medium text-amber-300">
                  Private Key (PKCS8 · Keep Secret)
                </span>
                <div className="flex items-center gap-1.5">
                  <CopyButton value={keypairResult.privatePem} label="Copy" />
                  <button
                    type="button"
                    onClick={() =>
                      downloadPem(
                        keypairResult.privatePem,
                        `${keypairResult.algorithm.toLowerCase()}-private.pem`,
                      )
                    }
                    className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[11px] text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
                  >
                    <Download className="h-3 w-3" />
                    .pem
                  </button>
                </div>
              </div>
              <pre className="max-h-56 overflow-auto p-3 font-mono text-[11px] leading-relaxed text-zinc-200">
                {keypairResult.privatePem}
              </pre>
            </div>
          </div>
        ) : (
          <p className="py-4 text-center font-mono text-xs text-zinc-500">
            Select ECDSA (P-256) or RSA-OAEP (2048-bit) and click &ldquo;Generate Keypair&rdquo; to mint extractable PEM keys locally.
          </p>
        )}
      </section>
    </div>
  )
}
