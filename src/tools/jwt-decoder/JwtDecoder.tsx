import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Eraser,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  SAMPLE_JWT_SECRET,
  computeExpirationStatus,
  createSampleJwt,
  extractTimestampClaims,
  parseJwtToken,
  verifyJwtSignature,
} from './jwtUtils'
import type { VerificationStatus } from './jwtUtils'

interface CopyButtonProps {
  text: string
  label: string
}

function CopyButton({ text, label }: CopyButtonProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard API unavailable in restricted context
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={label}
      className="inline-flex items-center gap-1 rounded border border-zinc-700/80 bg-zinc-900 px-2 py-0.5 font-mono text-[11px] text-zinc-300 transition-colors hover:border-zinc-600 hover:bg-zinc-800 hover:text-zinc-100"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-emerald-400" />
          <span className="text-emerald-400">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3 text-zinc-400" />
          <span>Copy</span>
        </>
      )}
    </button>
  )
}

/**
 * Split-pane JWT Decoder & Web Crypto Signature Verifier.
 */
export function JwtDecoder() {
  const [rawToken, setRawToken] = useState('')
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [isVerifyOpen, setIsVerifyOpen] = useState(true)
  const [keyInput, setKeyInput] = useState('')
  const [hmacEncoding, setHmacEncoding] = useState<'utf8' | 'base64'>('utf8')
  const [asyncVerification, setAsyncVerification] = useState<{
    requestKey: string
    status: VerificationStatus
  } | null>(null)

  const { data: decoded, error: parseError } = useMemo(
    () => parseJwtToken(rawToken),
    [rawToken],
  )

  const headerAlg =
    typeof decoded?.header.alg === 'string' ? decoded.header.alg : undefined
  const isAlgNone = headerAlg?.toLowerCase() === 'none'
  const isHmac =
    headerAlg === 'HS256' || headerAlg === 'HS384' || headerAlg === 'HS512'

  const verifyRequestKey =
    decoded && !isAlgNone && keyInput.trim()
      ? `${rawToken.trim()}\0${keyInput}\0${hmacEncoding}`
      : ''

  const verification: VerificationStatus = !decoded
    ? { state: 'idle' }
    : isAlgNone
      ? {
          state: 'invalid',
          message:
            'Unsecured algorithm "none" is explicitly rejected. Only signed JWTs can be verified.',
        }
      : !keyInput.trim()
        ? { state: 'idle' }
        : asyncVerification?.requestKey === verifyRequestKey
          ? asyncVerification.status
          : { state: 'verifying' }

  const hasTimeClaims =
    decoded !== undefined &&
    (typeof decoded.payload.exp === 'number' ||
      typeof decoded.payload.nbf === 'number' ||
      typeof decoded.payload.iat === 'number')

  useEffect(() => {
    if (!hasTimeClaims) return
    const timer = window.setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [hasTimeClaims])

  useEffect(() => {
    if (!decoded || isAlgNone || !verifyRequestKey) {
      return
    }

    let cancelled = false
    const currentKey = verifyRequestKey

    void verifyJwtSignature(rawToken, decoded.header, keyInput, hmacEncoding).then(
      (result) => {
        if (!cancelled) {
          setAsyncVerification({ requestKey: currentKey, status: result })
        }
      },
    )

    return () => {
      cancelled = true
    }
  }, [decoded, isAlgNone, verifyRequestKey, rawToken, keyInput, hmacEncoding])

  const handleLoadSample = async () => {
    const sample = await createSampleJwt()
    setRawToken(sample)
    setNowMs(Date.now())
  }

  const handleClear = () => {
    setRawToken('')
    setKeyInput('')
    setAsyncVerification(null)
  }

  const handleManualVerify = async () => {
    if (!decoded || !verifyRequestKey) return
    const currentKey = verifyRequestKey
    const result = await verifyJwtSignature(
      rawToken,
      decoded.header,
      keyInput,
      hmacEncoding,
    )
    setAsyncVerification({ requestKey: currentKey, status: result })
  }

  const expirationStatus = useMemo(
    () => (decoded ? computeExpirationStatus(decoded.payload, nowMs) : null),
    [decoded, nowMs],
  )

  const timestampClaims = useMemo(
    () => (decoded ? extractTimestampClaims(decoded.payload, nowMs) : []),
    [decoded, nowMs],
  )

  const headerJson = useMemo(
    () => (decoded ? JSON.stringify(decoded.header, null, 2) : ''),
    [decoded],
  )

  const payloadJson = useMemo(
    () => (decoded ? JSON.stringify(decoded.payload, null, 2) : ''),
    [decoded],
  )

  const rawParts = useMemo(() => {
    const trimmed = rawToken.trim()
    return trimmed ? trimmed.split('.') : []
  }, [rawToken])

  return (
    <div className="grid h-full min-h-0 grid-cols-1 divide-y divide-zinc-800 lg:grid-cols-2 lg:divide-x lg:divide-y-0">
      {/* Left Pane: Input & Color-Coded Token Breakdown */}
      <section
        aria-label="JWT Input"
        className="flex min-h-0 flex-col bg-zinc-950"
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-medium text-zinc-200">
              Encoded JWT
            </span>
            {rawParts.length > 0 && (
              <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                {rawParts.length} {rawParts.length === 1 ? 'segment' : 'segments'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleLoadSample()}
              className="inline-flex items-center gap-1.5 rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Load Sample JWT
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={!rawToken && !keyInput}
              className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono text-[11px] text-zinc-300 transition-colors hover:border-zinc-700 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Eraser className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="jwt-raw-input"
              className="font-mono text-[11px] uppercase tracking-wider text-zinc-500"
            >
              Paste Token
            </label>
            <textarea
              id="jwt-raw-input"
              value={rawToken}
              onChange={(event) => setRawToken(event.target.value)}
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3JfOTQ4MjcxIiwicm9sZSI6ImFkbWluIn0...."
              spellCheck={false}
              autoComplete="off"
              rows={7}
              className="w-full resize-y rounded-md border border-zinc-800 bg-zinc-900/70 p-3 font-mono text-xs leading-relaxed text-zinc-100 placeholder-zinc-600 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>

          {parseError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span className="font-mono">{parseError}</span>
            </div>
          )}

          {/* Color-Coded Segment Breakdown */}
          <div className="flex flex-col gap-2 rounded-md border border-zinc-800 bg-zinc-900/40 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 pb-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                Token Segment Breakdown
              </span>
              <div className="flex items-center gap-3 font-mono text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-rose-400">
                  <span className="h-2 w-2 rounded-full bg-rose-400" />
                  Header
                </span>
                <span className="inline-flex items-center gap-1.5 text-indigo-400">
                  <span className="h-2 w-2 rounded-full bg-indigo-400" />
                  Payload
                </span>
                <span className="inline-flex items-center gap-1.5 text-cyan-400">
                  <span className="h-2 w-2 rounded-full bg-cyan-400" />
                  Signature
                </span>
              </div>
            </div>

            {rawParts.length === 0 ? (
              <p className="py-4 text-center font-mono text-xs text-zinc-600">
                Paste a JWT above or click &ldquo;Load Sample JWT&rdquo; to inspect its color-coded segments.
              </p>
            ) : (
              <div className="break-all rounded border border-zinc-800/80 bg-zinc-950 p-3 font-mono text-xs leading-relaxed">
                {rawParts.map((part, index) => {
                  const colorClass =
                    index === 0
                      ? 'text-rose-400'
                      : index === 1
                        ? 'text-indigo-400'
                        : index === 2
                          ? 'text-cyan-400'
                          : 'text-zinc-500'
                  return (
                    <span key={`${index}-${part.slice(0, 8)}`}>
                      {index > 0 && <span className="text-zinc-500">.</span>}
                      <span className={colorClass}>{part}</span>
                    </span>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Right Pane: Decoded Output, Smart Claims & Signature Verification */}
      <section
        aria-label="Decoded JWT Output"
        className="flex min-h-0 flex-col bg-zinc-950"
      >
        <div className="flex min-h-[45px] flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-4 py-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-medium text-zinc-200">
              Decoded Output
            </span>
            {headerAlg && (
              <span
                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                  isAlgNone
                    ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                    : 'border-zinc-700 bg-zinc-900 text-zinc-300'
                }`}
              >
                alg: {headerAlg}
              </span>
            )}
          </div>

          {expirationStatus && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                expirationStatus.state === 'valid'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : expirationStatus.state === 'expired'
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
              }`}
            >
              {expirationStatus.state === 'valid' ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              ) : expirationStatus.state === 'expired' ? (
                <XCircle className="h-3.5 w-3.5 text-rose-400" />
              ) : (
                <Clock className="h-3.5 w-3.5 text-amber-400" />
              )}
              {expirationStatus.label}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
          {!decoded ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-md border border-dashed border-zinc-800 p-8 text-center">
              <KeyRound className="h-7 w-7 text-zinc-700" />
              <p className="mt-3 text-sm font-medium text-zinc-400">
                No valid JWT decoded
              </p>
              <p className="mt-1 max-w-xs font-mono text-xs text-zinc-600">
                Decoding and signature verification run 100% locally in your browser via Web Crypto.
              </p>
            </div>
          ) : (
            <>
              {/* Decoded Header Card */}
              <div className="overflow-hidden rounded-md border border-zinc-800 bg-zinc-900/40">
                <div className="flex items-center justify-between border-b border-zinc-800 px-3.5 py-2">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-rose-400" />
                    <span className="font-mono text-xs font-medium text-rose-300">
                      Decoded Header
                    </span>
                    <span className="font-mono text-[10px] text-zinc-500">
                      ALGORITHM &amp; TOKEN TYPE
                    </span>
                  </div>
                  <CopyButton text={headerJson} label="Copy decoded header JSON" />
                </div>
                <pre className="overflow-x-auto bg-zinc-950/70 p-3.5 font-mono text-xs leading-relaxed text-zinc-200">
                  {headerJson}
                </pre>
              </div>

              {/* Decoded Payload Card */}
              <div className="overflow-hidden rounded-md border border-zinc-800 bg-zinc-900/40">
                <div className="flex items-center justify-between border-b border-zinc-800 px-3.5 py-2">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-indigo-400" />
                    <span className="font-mono text-xs font-medium text-indigo-300">
                      Decoded Payload
                    </span>
                    <span className="font-mono text-[10px] text-zinc-500">
                      DATA &amp; CLAIMS
                    </span>
                  </div>
                  <CopyButton text={payloadJson} label="Copy decoded payload JSON" />
                </div>
                <pre className="overflow-x-auto bg-zinc-950/70 p-3.5 font-mono text-xs leading-relaxed text-zinc-200">
                  {payloadJson}
                </pre>

                {timestampClaims.length > 0 && (
                  <div className="border-t border-zinc-800 bg-zinc-900/60 p-3">
                    <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      <Clock className="h-3 w-3" />
                      Timestamp Claims
                    </div>
                    <div className="space-y-1.5">
                      {timestampClaims.map((claim) => (
                        <div
                          key={claim.key}
                          title={`Local: ${claim.localFormatted}\nUTC: ${claim.utcFormatted}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded border border-zinc-800/80 bg-zinc-950 px-2.5 py-1.5 font-mono text-[11px]"
                        >
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 font-semibold text-indigo-300">
                              {claim.key}
                            </span>
                            <span className="text-zinc-400">
                              {claim.unixSeconds}
                            </span>
                            <span className="text-zinc-500">
                              ({claim.relativeText})
                            </span>
                          </div>
                          <div className="flex flex-col text-right text-[10px] text-zinc-400 sm:flex-row sm:items-center sm:gap-2">
                            <span>Local: {claim.localFormatted}</span>
                            <span className="hidden text-zinc-700 sm:inline">
                              |
                            </span>
                            <span className="text-zinc-500">
                              UTC: {claim.utcFormatted}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Local Signature Verification Panel */}
              <div className="overflow-hidden rounded-md border border-zinc-800 bg-zinc-900/40">
                <button
                  type="button"
                  onClick={() => setIsVerifyOpen((prev) => !prev)}
                  aria-expanded={isVerifyOpen}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left transition-colors hover:bg-zinc-900"
                >
                  <div className="flex items-center gap-2">
                    {isVerifyOpen ? (
                      <ChevronDown className="h-4 w-4 text-zinc-400" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-zinc-400" />
                    )}
                    <span className="h-2 w-2 rounded-full bg-cyan-400" />
                    <span className="font-mono text-xs font-medium text-cyan-300">
                      Verify Signature (Local Web Crypto)
                    </span>
                  </div>

                  {verification.state === 'verified' && (
                    <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                      <ShieldCheck className="h-3 w-3" />
                      Verified
                    </span>
                  )}
                  {verification.state === 'invalid' && (
                    <span className="inline-flex items-center gap-1 rounded border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 font-mono text-[10px] text-rose-300">
                      <ShieldAlert className="h-3 w-3" />
                      Invalid
                    </span>
                  )}
                </button>

                {isVerifyOpen && (
                  <div className="space-y-3 border-t border-zinc-800 p-3.5">
                    {isAlgNone ? (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded border border-rose-500/30 bg-rose-500/10 p-3 font-mono text-xs text-rose-300"
                      >
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                        <span>
                          Algorithm <code className="font-semibold">&quot;none&quot;</code> is explicitly rejected. Unsigned tokens cannot pass cryptographic verification.
                        </span>
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-zinc-400">
                            Algorithm pinned to header:{' '}
                            <code className="rounded bg-zinc-950 px-1.5 py-0.5 text-cyan-300">
                              {headerAlg ?? 'unknown'}
                            </code>
                          </span>

                          {isHmac && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setHmacEncoding('utf8')
                                  setKeyInput(SAMPLE_JWT_SECRET)
                                }}
                                className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] text-zinc-300 transition-colors hover:border-zinc-600 hover:text-zinc-100"
                              >
                                Use Sample Secret
                              </button>
                              <div className="inline-flex overflow-hidden rounded border border-zinc-800 font-mono text-[10px]">
                                <button
                                  type="button"
                                  onClick={() => setHmacEncoding('utf8')}
                                  className={`px-2 py-0.5 ${
                                    hmacEncoding === 'utf8'
                                      ? 'bg-zinc-800 text-zinc-100'
                                      : 'bg-zinc-950 text-zinc-500 hover:text-zinc-300'
                                  }`}
                                >
                                  UTF-8
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setHmacEncoding('base64')}
                                  className={`px-2 py-0.5 ${
                                    hmacEncoding === 'base64'
                                      ? 'bg-zinc-800 text-zinc-100'
                                      : 'bg-zinc-950 text-zinc-500 hover:text-zinc-300'
                                  }`}
                                >
                                  Base64
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="jwt-verify-key"
                            className="block font-mono text-[11px] text-zinc-400"
                          >
                            {isHmac
                              ? `HMAC Secret (${headerAlg})`
                              : `Public Key in PEM (SPKI / X.509) or JWK JSON (${headerAlg ?? 'Asymmetric'})`}
                          </label>
                          <textarea
                            id="jwt-verify-key"
                            value={keyInput}
                            onChange={(event) => setKeyInput(event.target.value)}
                            placeholder={
                              isHmac
                                ? 'Enter your secret key...'
                                : '-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----\n\nor {"kty": "RSA", ...}'
                            }
                            spellCheck={false}
                            autoComplete="off"
                            rows={isHmac ? 2 : 4}
                            className="w-full resize-y rounded border border-zinc-800 bg-zinc-950 p-2.5 font-mono text-xs text-zinc-100 placeholder-zinc-600 focus:border-cyan-500/60 focus:outline-none"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => void handleManualVerify()}
                            disabled={
                              !keyInput.trim() ||
                              verification.state === 'verifying'
                            }
                            className="inline-flex items-center gap-1.5 rounded border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 font-mono text-xs font-medium text-cyan-300 transition-colors hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {verification.state === 'verifying'
                              ? 'Verifying...'
                              : 'Verify Signature'}
                          </button>
                          <span className="font-mono text-[10px] text-zinc-500">
                            Keys never leave browser memory
                          </span>
                        </div>

                        {verification.state === 'verified' && (
                          <div
                            role="status"
                            className={`flex items-start gap-2 rounded border px-3 py-2 font-mono text-xs ${
                              verification.warning
                                ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                            }`}
                          >
                            <ShieldCheck
                              className={`mt-0.5 h-4 w-4 shrink-0 ${
                                verification.warning
                                  ? 'text-amber-400'
                                  : 'text-emerald-400'
                              }`}
                            />
                            <div>
                              <p className="font-semibold">
                                Signature Verified ({verification.alg})
                              </p>
                              {verification.warning && (
                                <p className="mt-0.5 text-[11px] opacity-90">
                                  {verification.warning}
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        {verification.state === 'invalid' && (
                          <div
                            role="alert"
                            className="flex items-start gap-2 rounded border border-rose-500/30 bg-rose-500/10 px-3 py-2 font-mono text-xs text-rose-300"
                          >
                            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                            <span>{verification.message}</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  )
}
