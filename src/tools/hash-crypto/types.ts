export type HashAlgorithm = 'SHA-256' | 'SHA-512' | 'SHA-384' | 'SHA-1'
export type HmacAlgorithm = 'SHA-256' | 'SHA-384' | 'SHA-512'
export type KeypairAlgorithm = 'ECDSA-P256' | 'RSA-OAEP-2048'

export interface DigestEntry {
  algorithm: HashAlgorithm
  legacy?: boolean
  hex: string
  base64: string
}

export interface HashWorkerRequest {
  requestId: number
  type: 'hash'
  text?: string
  file?: File
}

export interface HmacWorkerRequest {
  requestId: number
  type: 'hmac'
  message: string
  secret: string
  secretEncoding: 'utf8' | 'hex'
  algorithm: HmacAlgorithm
}

export interface KeypairWorkerRequest {
  requestId: number
  type: 'keypair'
  algorithm: KeypairAlgorithm
}

export type CryptoWorkerRequest =
  | HashWorkerRequest
  | HmacWorkerRequest
  | KeypairWorkerRequest

export interface HashWorkerResponse {
  requestId: number
  type: 'hash'
  digests: DigestEntry[]
  byteLength: number
  error?: string
}

export interface HmacWorkerResponse {
  requestId: number
  type: 'hmac'
  hex: string
  base64: string
  error?: string
}

export interface KeypairWorkerResponse {
  requestId: number
  type: 'keypair'
  algorithm: KeypairAlgorithm
  publicPem: string
  privatePem: string
  error?: string
}

export type CryptoWorkerResponse =
  | HashWorkerResponse
  | HmacWorkerResponse
  | KeypairWorkerResponse
