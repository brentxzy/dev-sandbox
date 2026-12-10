import {
  SignJWT,
  decodeJwt,
  decodeProtectedHeader,
  errors,
  importJWK,
  importSPKI,
  importX509,
  jwtVerify,
} from 'jose'
import type { JWK, JWTPayload, ProtectedHeaderParameters } from 'jose'

export const SAMPLE_JWT_SECRET = 'dev-sandbox-local-sample-secret-256'

export interface DecodedJwtData {
  header: ProtectedHeaderParameters
  payload: JWTPayload
  segments: {
    header: string
    payload: string
    signature: string
  }
}

export type TimestampClaimKey = 'exp' | 'iat' | 'nbf'

export interface TimestampClaimInfo {
  key: TimestampClaimKey
  label: string
  unixSeconds: number
  localFormatted: string
  utcFormatted: string
  relativeText: string
  isFuture: boolean
}

export interface ExpirationStatus {
  state: 'valid' | 'expired' | 'not-yet-valid'
  label: string
}

export type VerificationStatus =
  | { state: 'idle' }
  | { state: 'verifying' }
  | { state: 'verified'; alg: string; warning?: string }
  | { state: 'invalid'; message: string }

const TIMESTAMP_CLAIM_LABELS: Record<TimestampClaimKey, string> = {
  exp: 'Expiration Time (exp)',
  iat: 'Issued At (iat)',
  nbf: 'Not Before (nbf)',
}

const HMAC_ALGORITHMS = new Set(['HS256', 'HS384', 'HS512'])

/**
 * Formats a duration in seconds into a concise human-readable span.
 */
export function formatRelativeDuration(diffSeconds: number): string {
  const abs = Math.abs(Math.round(diffSeconds))
  if (abs < 60) {
    return `${abs}s`
  }
  const days = Math.floor(abs / 86400)
  const hours = Math.floor((abs % 86400) / 3600)
  const minutes = Math.floor((abs % 3600) / 60)
  const seconds = abs % 60

  if (days > 0) {
    return hours > 0 ? `${days}d ${hours}h` : `${days}d`
  }
  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`
  }
  return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`
}

/**
 * Decodes a compact JWT string into header, payload, and raw dot-separated segments.
 */
export function parseJwtToken(rawToken: string): {
  data?: DecodedJwtData
  error?: string
} {
  const trimmed = rawToken.trim()
  if (!trimmed) {
    return {}
  }

  const parts = trimmed.split('.')
  if (parts.length !== 3) {
    return {
      error: `Invalid JWT structure: expected 3 dot-separated segments, found ${parts.length}.`,
    }
  }

  try {
    const header = decodeProtectedHeader(trimmed)
    const payload = decodeJwt(trimmed)
    return {
      data: {
        header,
        payload,
        segments: {
          header: parts[0],
          payload: parts[1],
          signature: parts[2],
        },
      },
    }
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : 'Failed to decode JWT header or payload.',
    }
  }
}

/**
 * Extracts numeric exp/iat/nbf claims with local, UTC, and relative formatting.
 */
export function extractTimestampClaims(
  payload: JWTPayload,
  nowMs: number,
): TimestampClaimInfo[] {
  const keys: TimestampClaimKey[] = ['iat', 'nbf', 'exp']
  const nowSeconds = Math.floor(nowMs / 1000)
  const results: TimestampClaimInfo[] = []

  for (const key of keys) {
    const value = payload[key]
    if (typeof value !== 'number' || !Number.isFinite(value)) continue

    const date = new Date(value * 1000)
    const diff = value - nowSeconds
    const duration = formatRelativeDuration(diff)
    const isFuture = diff > 0

    results.push({
      key,
      label: TIMESTAMP_CLAIM_LABELS[key],
      unixSeconds: value,
      localFormatted: date.toLocaleString(),
      utcFormatted: date.toUTCString(),
      relativeText:
        diff === 0 ? 'now' : isFuture ? `in ${duration}` : `${duration} ago`,
      isFuture,
    })
  }

  return results
}

/**
 * Computes the prominent validity status pill from exp and nbf claims.
 */
export function computeExpirationStatus(
  payload: JWTPayload,
  nowMs: number,
): ExpirationStatus | null {
  const nowSeconds = Math.floor(nowMs / 1000)
  const exp = payload.exp
  const nbf = payload.nbf

  if (typeof exp === 'number' && Number.isFinite(exp)) {
    const diff = exp - nowSeconds
    if (diff <= 0) {
      return {
        state: 'expired',
        label: `Expired (${formatRelativeDuration(diff)} ago)`,
      }
    }
    if (typeof nbf === 'number' && Number.isFinite(nbf) && nbf > nowSeconds) {
      return {
        state: 'not-yet-valid',
        label: `Not yet valid (Active in ${formatRelativeDuration(nbf - nowSeconds)})`,
      }
    }
    return {
      state: 'valid',
      label: `Valid (Expires in ${formatRelativeDuration(diff)})`,
    }
  }

  if (typeof nbf === 'number' && Number.isFinite(nbf) && nbf > nowSeconds) {
    return {
      state: 'not-yet-valid',
      label: `Not yet valid (Active in ${formatRelativeDuration(nbf - nowSeconds)})`,
    }
  }

  return null
}

/**
 * Generates a fresh HS256 sample JWT with exp, iat, sub, and role claims.
 */
export async function createSampleJwt(): Promise<string> {
  const secret = new TextEncoder().encode(SAMPLE_JWT_SECRET)
  return new SignJWT({
    sub: 'usr_948271',
    role: 'admin',
    scope: 'tools:local',
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(secret)
}

function isHmacAlgorithm(alg: string): boolean {
  return HMAC_ALGORITHMS.has(alg)
}

async function resolveVerificationKey(
  alg: string,
  keyInput: string,
  hmacEncoding: 'utf8' | 'base64',
) {
  const trimmed = keyInput.trim()

  if (isHmacAlgorithm(alg)) {
    if (hmacEncoding === 'base64') {
      const normalized = trimmed.replace(/-/g, '+').replace(/_/g, '/')
      const binary = atob(normalized)
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i)
      }
      return bytes
    }
    return new TextEncoder().encode(keyInput)
  }

  if (trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed) as JWK
    return importJWK(parsed, alg)
  }

  if (trimmed.includes('BEGIN CERTIFICATE')) {
    return importX509(trimmed, alg)
  }

  if (trimmed.includes('BEGIN PUBLIC KEY')) {
    return importSPKI(trimmed, alg)
  }

  throw new Error(
    `Provide a PEM public key (SPKI / X.509 certificate) or JSON Web Key (JWK) for ${alg}.`,
  )
}

/**
 * Verifies a JWT signature locally using Web Crypto via jose.jwtVerify,
 * pinning the algorithm to header.alg and explicitly rejecting alg: "none".
 */
export async function verifyJwtSignature(
  rawToken: string,
  header: ProtectedHeaderParameters,
  keyInput: string,
  hmacEncoding: 'utf8' | 'base64',
): Promise<VerificationStatus> {
  const alg = header.alg

  if (!alg || typeof alg !== 'string') {
    return {
      state: 'invalid',
      message: 'Token header is missing a valid "alg" parameter.',
    }
  }

  if (alg.toLowerCase() === 'none') {
    return {
      state: 'invalid',
      message:
        'Unsecured algorithm "none" is explicitly rejected. Only signed JWTs can be verified.',
    }
  }

  if (!keyInput.trim()) {
    return {
      state: 'invalid',
      message: isHmacAlgorithm(alg)
        ? `Enter an HMAC secret to verify ${alg}.`
        : `Paste a PEM public key or JWK to verify ${alg}.`,
    }
  }

  try {
    const key = await resolveVerificationKey(alg, keyInput, hmacEncoding)
    await jwtVerify(rawToken.trim(), key, { algorithms: [alg] })
    return { state: 'verified', alg }
  } catch (err) {
    if (err instanceof errors.JWTExpired) {
      return {
        state: 'verified',
        alg,
        warning: 'Signature is valid, but the token exp claim is expired.',
      }
    }
    if (err instanceof errors.JWTClaimValidationFailed) {
      return {
        state: 'verified',
        alg,
        warning: `Signature is valid, but claim validation failed: ${err.message}`,
      }
    }
    if (err instanceof errors.JWSSignatureVerificationFailed) {
      return {
        state: 'invalid',
        message: `Invalid signature: verification failed for ${alg}.`,
      }
    }
    return {
      state: 'invalid',
      message:
        err instanceof Error
          ? err.message
          : 'Signature verification failed.',
    }
  }
}
