import { Shield } from 'lucide-react'
import { ToolStub } from '../../components/ToolStub'

/**
 * Placeholder component for the Hash & Crypto Generator utility.
 */
export function HashCryptoGenerator() {
  return (
    <ToolStub
      name="Hash & Crypto Generator"
      category="Security/Crypto"
      description="Compute cryptographic digests, HMACs, UUIDs, and secure random tokens via Web Crypto."
      icon={Shield}
      workerPlanned
      plannedFeatures={[
        'SHA-256 / SHA-384 / SHA-512 / SHA-1 digests',
        'HMAC generation & key-derived PBKDF2',
        'CSPRNG UUID v4 & entropy token generator',
        'File & large-buffer hashing in Web Worker',
      ]}
    />
  )
}
