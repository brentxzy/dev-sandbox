import { AlertTriangle, KeyRound } from 'lucide-react'
import { CopyButton } from './HashCopyButton'
import type { HmacAlgorithm, HmacWorkerResponse } from './types'

interface HmacTabProps {
  message: string
  onMessageChange: (value: string) => void
  secret: string
  onSecretChange: (value: string) => void
  secretEncoding: 'utf8' | 'hex'
  onSecretEncodingChange: (encoding: 'utf8' | 'hex') => void
  algorithm: HmacAlgorithm
  onAlgorithmChange: (alg: HmacAlgorithm) => void
  result: HmacWorkerResponse | null
}

const HMAC_ALGORITHMS: ReadonlyArray<{ id: HmacAlgorithm; label: string }> = [
  { id: 'SHA-256', label: 'HMAC-SHA256' },
  { id: 'SHA-384', label: 'HMAC-SHA384' },
  { id: 'SHA-512', label: 'HMAC-SHA512' },
]

/**
 * Tab 2: Local HMAC signature generator using crypto.subtle.sign.
 */
export function HmacTab({
  message,
  onMessageChange,
  secret,
  onSecretChange,
  secretEncoding,
  onSecretEncodingChange,
  algorithm,
  onAlgorithmChange,
  result,
}: HmacTabProps) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4">
      {/* Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-800 bg-zinc-900/40 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-emerald-400" />
          <span className="font-mono text-xs font-medium text-zinc-200">
            Algorithm
          </span>
          <div className="inline-flex overflow-hidden rounded border border-zinc-800 bg-zinc-950 font-mono text-[11px]">
            {HMAC_ALGORITHMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onAlgorithmChange(item.id)}
                className={`border-l border-zinc-800 px-2.5 py-1 first:border-l-0 transition-colors ${
                  algorithm === item.id
                    ? 'bg-emerald-500/15 font-medium text-emerald-300'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <span className="font-mono text-[11px] text-zinc-500">
          Web Crypto · crypto.subtle.sign
        </span>
      </div>

      {/* Message + Secret Inputs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="hmac-message-input"
            className="font-mono text-[11px] uppercase tracking-wider text-zinc-400"
          >
            Message Payload
          </label>
          <textarea
            id="hmac-message-input"
            value={message}
            onChange={(event) => onMessageChange(event.target.value)}
            placeholder="Enter message payload to authenticate..."
            spellCheck={false}
            rows={7}
            className="w-full resize-y rounded-md border border-zinc-800 bg-zinc-900/60 p-3 font-mono text-xs leading-relaxed text-zinc-100 placeholder-zinc-600 focus:border-emerald-500/60 focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="hmac-secret-input"
              className="font-mono text-[11px] uppercase tracking-wider text-zinc-400"
            >
              Secret Key
            </label>
            <div className="inline-flex overflow-hidden rounded border border-zinc-800 bg-zinc-950 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => onSecretEncodingChange('utf8')}
                className={`px-2 py-0.5 transition-colors ${
                  secretEncoding === 'utf8'
                    ? 'bg-zinc-800 font-semibold text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                UTF-8 Text
              </button>
              <button
                type="button"
                onClick={() => onSecretEncodingChange('hex')}
                className={`border-l border-zinc-800 px-2 py-0.5 transition-colors ${
                  secretEncoding === 'hex'
                    ? 'bg-zinc-800 font-semibold text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                Hex Bytes
              </button>
            </div>
          </div>
          <textarea
            id="hmac-secret-input"
            value={secret}
            onChange={(event) => onSecretChange(event.target.value)}
            placeholder={
              secretEncoding === 'hex'
                ? 'Enter hex-encoded key (e.g., 4a6f686e...)'
                : 'Enter shared secret key...'
            }
            spellCheck={false}
            autoComplete="off"
            rows={7}
            className="w-full resize-y rounded-md border border-zinc-800 bg-zinc-900/60 p-3 font-mono text-xs leading-relaxed text-zinc-100 placeholder-zinc-600 focus:border-emerald-500/60 focus:outline-none"
          />
        </div>
      </div>

      {result?.error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 font-mono text-xs text-rose-300"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{result.error}</span>
        </div>
      )}

      {/* Signature Outputs */}
      <div className="space-y-3 rounded-md border border-zinc-800 bg-zinc-900/40 p-4">
        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2">
          <span className="font-mono text-xs font-medium text-zinc-200">
            HMAC-{algorithm} Signature
          </span>
          {!secret.trim() && (
            <span className="font-mono text-[11px] text-zinc-500">
              Enter a secret key to compute signature
            </span>
          )}
        </div>

        <div className="space-y-2.5">
          <div className="rounded border border-zinc-800 bg-zinc-950 p-3">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Hexadecimal
              </span>
              <CopyButton value={result?.hex ?? ''} label="Copy Hex" />
            </div>
            <p className="break-all font-mono text-xs text-emerald-300">
              {result?.hex || <span className="text-zinc-700">—</span>}
            </p>
          </div>

          <div className="rounded border border-zinc-800 bg-zinc-950 p-3">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Base64
              </span>
              <CopyButton value={result?.base64 ?? ''} label="Copy Base64" />
            </div>
            <p className="break-all font-mono text-xs text-sky-300">
              {result?.base64 || <span className="text-zinc-700">—</span>}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
