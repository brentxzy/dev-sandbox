import {
  bytesToBase64,
  bytesToHex,
  derToPem,
  parseHexBytes,
} from './cryptoUtils'
import type {
  CryptoWorkerRequest,
  CryptoWorkerResponse,
  DigestEntry,
  HashAlgorithm,
  HashWorkerRequest,
  HashWorkerResponse,
  HmacWorkerRequest,
  HmacWorkerResponse,
  KeypairWorkerRequest,
  KeypairWorkerResponse,
} from './types'

interface WorkerScope {
  postMessage: (message: CryptoWorkerResponse) => void
  addEventListener: (
    type: 'message',
    listener: (event: MessageEvent<CryptoWorkerRequest>) => void,
  ) => void
}

const workerScope = globalThis as unknown as WorkerScope

const HASH_ALGORITHMS: ReadonlyArray<{
  algorithm: HashAlgorithm
  legacy?: boolean
}> = [
  { algorithm: 'SHA-256' },
  { algorithm: 'SHA-512' },
  { algorithm: 'SHA-384' },
  { algorithm: 'SHA-1', legacy: true },
]

function assertSubtleCrypto(): SubtleCrypto {
  if (!globalThis.crypto?.subtle) {
    throw new Error(
      'Web Crypto API (crypto.subtle) is unavailable in this context. Serve over HTTPS or localhost.',
    )
  }
  return globalThis.crypto.subtle
}

async function handleHash(req: HashWorkerRequest): Promise<HashWorkerResponse> {
  try {
    const subtle = assertSubtleCrypto()
    let dataBuffer: ArrayBuffer

    if (req.file) {
      dataBuffer = await req.file.arrayBuffer()
    } else {
      const encoded = new TextEncoder().encode(req.text ?? '')
      dataBuffer = encoded.buffer
    }

    const digests: DigestEntry[] = await Promise.all(
      HASH_ALGORITHMS.map(async ({ algorithm, legacy }) => {
        const digestBuffer = await subtle.digest(algorithm, dataBuffer)
        return {
          algorithm,
          legacy,
          hex: bytesToHex(digestBuffer),
          base64: bytesToBase64(digestBuffer),
        }
      }),
    )

    return {
      requestId: req.requestId,
      type: 'hash',
      digests,
      byteLength: dataBuffer.byteLength,
    }
  } catch (err) {
    return {
      requestId: req.requestId,
      type: 'hash',
      digests: [],
      byteLength: 0,
      error: err instanceof Error ? err.message : 'Hashing failed.',
    }
  }
}

async function handleHmac(req: HmacWorkerRequest): Promise<HmacWorkerResponse> {
  try {
    const subtle = assertSubtleCrypto()
    const keyBytes =
      req.secretEncoding === 'hex'
        ? parseHexBytes(req.secret)
        : new TextEncoder().encode(req.secret)

    if (keyBytes.byteLength === 0) {
      return {
        requestId: req.requestId,
        type: 'hmac',
        hex: '',
        base64: '',
      }
    }

    const cryptoKey = await subtle.importKey(
      'raw',
      keyBytes,
      { name: 'HMAC', hash: req.algorithm },
      false,
      ['sign'],
    )

    const messageBytes = new TextEncoder().encode(req.message)
    const signature = await subtle.sign('HMAC', cryptoKey, messageBytes)

    return {
      requestId: req.requestId,
      type: 'hmac',
      hex: bytesToHex(signature),
      base64: bytesToBase64(signature),
    }
  } catch (err) {
    return {
      requestId: req.requestId,
      type: 'hmac',
      hex: '',
      base64: '',
      error: err instanceof Error ? err.message : 'HMAC generation failed.',
    }
  }
}

async function handleKeypair(
  req: KeypairWorkerRequest,
): Promise<KeypairWorkerResponse> {
  try {
    const subtle = assertSubtleCrypto()

    const keyPair =
      req.algorithm === 'ECDSA-P256'
        ? await subtle.generateKey(
            { name: 'ECDSA', namedCurve: 'P-256' },
            true,
            ['sign', 'verify'],
          )
        : await subtle.generateKey(
            {
              name: 'RSA-OAEP',
              modulusLength: 2048,
              publicExponent: new Uint8Array([1, 0, 1]),
              hash: 'SHA-256',
            },
            true,
            ['encrypt', 'decrypt'],
          )

    const [spki, pkcs8] = await Promise.all([
      subtle.exportKey('spki', keyPair.publicKey),
      subtle.exportKey('pkcs8', keyPair.privateKey),
    ])

    return {
      requestId: req.requestId,
      type: 'keypair',
      algorithm: req.algorithm,
      publicPem: derToPem(spki, 'PUBLIC KEY'),
      privatePem: derToPem(pkcs8, 'PRIVATE KEY'),
    }
  } catch (err) {
    return {
      requestId: req.requestId,
      type: 'keypair',
      algorithm: req.algorithm,
      publicPem: '',
      privatePem: '',
      error: err instanceof Error ? err.message : 'Keypair generation failed.',
    }
  }
}

workerScope.addEventListener(
  'message',
  (event: MessageEvent<CryptoWorkerRequest>) => {
    const payload = event.data
    if (payload.type === 'hash') {
      void handleHash(payload).then((res) => workerScope.postMessage(res))
      return
    }
    if (payload.type === 'hmac') {
      void handleHmac(payload).then((res) => workerScope.postMessage(res))
      return
    }
    if (payload.type === 'keypair') {
      void handleKeypair(payload).then((res) => workerScope.postMessage(res))
    }
  },
)
