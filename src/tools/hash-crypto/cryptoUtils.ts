/**
 * Converts an ArrayBuffer or Uint8Array to lowercase hexadecimal string.
 */
export function bytesToHex(input: ArrayBuffer | Uint8Array): string {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  let out = ''
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0')
  }
  return out
}

/**
 * Converts an ArrayBuffer or Uint8Array to standard Base64 string.
 */
export function bytesToBase64(input: ArrayBuffer | Uint8Array): string {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  const chunkSize = 0x8000
  let binary = ''
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...chunk)
  }
  return btoa(binary)
}

/**
 * Converts an ArrayBuffer or Uint8Array to URL-safe Base64 without padding.
 */
export function bytesToBase64Url(input: ArrayBuffer | Uint8Array): string {
  return bytesToBase64(input)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

/**
 * Parses a hexadecimal string (ignoring spaces/colons) into a Uint8Array.
 */
export function parseHexBytes(rawHex: string): Uint8Array<ArrayBuffer> {
  const cleaned = rawHex.replace(/[\s:]/g, '')
  if (!cleaned) {
    return new Uint8Array(0)
  }
  if (cleaned.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(cleaned)) {
    throw new Error(
      'Invalid Hex key: must contain an even number of hexadecimal characters (0-9, a-f).',
    )
  }
  const buffer = new ArrayBuffer(cleaned.length / 2)
  const bytes = new Uint8Array(buffer)
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(cleaned.slice(i * 2, i * 2 + 2), 16)
  }
  return bytes
}

/**
 * Formats DER bytes as a standard 64-character-wrapped PEM block.
 */
export function derToPem(
  der: ArrayBuffer,
  label: 'PUBLIC KEY' | 'PRIVATE KEY',
): string {
  const base64 = bytesToBase64(der)
  const wrapped = base64.match(/.{1,64}/g)?.join('\n') ?? base64
  return `-----BEGIN ${label}-----\n${wrapped}\n-----END ${label}-----`
}

/**
 * Returns an unbiased random integer in [0, maxExclusive) using rejection sampling
 * over crypto.getRandomValues().
 */
export function randomIntUnbiased(maxExclusive: number): number {
  if (maxExclusive <= 0 || maxExclusive > 0x100000000) {
    throw new RangeError('maxExclusive must be between 1 and 2^32')
  }
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive
  const buf = new Uint32Array(1)
  while (true) {
    globalThis.crypto.getRandomValues(buf)
    if (buf[0] < limit) {
      return buf[0] % maxExclusive
    }
  }
}

export interface PasswordOptions {
  length: number
  uppercase: boolean
  lowercase: boolean
  numbers: boolean
  symbols: boolean
  excludeAmbiguous: boolean
}

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const LOWER = 'abcdefghijklmnopqrstuvwxyz'
const DIGITS = '0123456789'
const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.<>?'
const AMBIGUOUS = new Set(['0', 'O', '1', 'l', 'I'])

function filterAmbiguous(chars: string, exclude: boolean): string {
  if (!exclude) return chars
  return Array.from(chars)
    .filter((ch) => !AMBIGUOUS.has(ch))
    .join('')
}

/**
 * Generates a cryptographically secure password using unbiased rejection sampling.
 */
export function generateSecurePassword(options: PasswordOptions): {
  password: string
  entropyBits: number
} {
  const pools: string[] = []
  if (options.uppercase) {
    pools.push(filterAmbiguous(UPPER, options.excludeAmbiguous))
  }
  if (options.lowercase) {
    pools.push(filterAmbiguous(LOWER, options.excludeAmbiguous))
  }
  if (options.numbers) {
    pools.push(filterAmbiguous(DIGITS, options.excludeAmbiguous))
  }
  if (options.symbols) {
    pools.push(SYMBOLS)
  }

  const combined = pools.join('')
  if (!combined) {
    return { password: '', entropyBits: 0 }
  }

  const chars: string[] = []
  for (let i = 0; i < options.length; i++) {
    chars.push(combined[randomIntUnbiased(combined.length)])
  }

  const entropyBits = Math.round(options.length * Math.log2(combined.length))
  return {
    password: chars.join(''),
    entropyBits,
  }
}

/**
 * Generates high-entropy random bytes formatted in both Hex and Base64URL.
 */
export function generateRandomSecret(byteLength: number): {
  hex: string
  base64Url: string
  entropyBits: number
} {
  const bytes = new Uint8Array(byteLength)
  globalThis.crypto.getRandomValues(bytes)
  return {
    hex: bytesToHex(bytes),
    base64Url: bytesToBase64Url(bytes),
    entropyBits: byteLength * 8,
  }
}

/**
 * Generates one or more RFC 4122 v4 UUIDs via crypto.randomUUID().
 */
export function generateUuids(count: number): string[] {
  const list: string[] = []
  for (let i = 0; i < count; i++) {
    list.push(globalThis.crypto.randomUUID())
  }
  return list
}
