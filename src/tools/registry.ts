import type { LucideIcon } from 'lucide-react'
import { Braces, KeyRound, Regex, Shield } from 'lucide-react'
import type { ComponentType } from 'react'
import { HashGenerator } from './hash-crypto/HashGenerator'
import { JsonYamlFormatter } from './json-yaml-formatter/JsonYamlFormatter'
import { JwtDecoder } from './jwt-decoder/JwtDecoder'
import { RegexTester } from './regex-tester/RegexTester'

export const TOOL_CATEGORIES = [
  'Encoders/Decoders',
  'Formatters',
  'Security/Crypto',
  'Text/Regex',
] as const

export type ToolCategory = (typeof TOOL_CATEGORIES)[number]

export interface ToolDefinition {
  id: string
  name: string
  description: string
  category: ToolCategory
  icon: LucideIcon
  component: ComponentType
  keywords?: string[]
}

export const TOOL_REGISTRY: readonly ToolDefinition[] = [
  {
    id: 'jwt-decoder',
    name: 'JWT Decoder & Verifier',
    description:
      'Decode JSON Web Tokens, inspect timestamp claims, and verify signatures locally via Web Crypto.',
    category: 'Encoders/Decoders',
    icon: KeyRound,
    component: JwtDecoder,
    keywords: [
      'jwt',
      'token',
      'auth',
      'bearer',
      'base64',
      'claims',
      'verify',
      'signature',
      'jwk',
      'pem',
      'hs256',
      'rs256',
      'es256',
    ],
  },
  {
    id: 'json-yaml-formatter',
    name: 'JSON / YAML Formatter & Diff',
    description:
      'Format, minify, sort keys, convert JSON ↔ YAML, and diff payloads in a Web Worker.',
    category: 'Formatters',
    icon: Braces,
    component: JsonYamlFormatter,
    keywords: [
      'json',
      'yaml',
      'yml',
      'pretty',
      'minify',
      'lint',
      'format',
      'convert',
      'diff',
      'sort',
    ],
  },
  {
    id: 'hash-crypto-generator',
    name: 'Hash, HMAC & Crypto Generator',
    description:
      'Hash text or local files, sign HMACs, and generate UUIDs, passwords, secrets, and PEM keypairs via Web Crypto.',
    category: 'Security/Crypto',
    icon: Shield,
    component: HashGenerator,
    keywords: [
      'hash',
      'sha256',
      'sha384',
      'sha512',
      'sha1',
      'checksum',
      'hmac',
      'uuid',
      'password',
      'secret',
      'keypair',
      'pem',
      'ecdsa',
      'rsa',
      'crypto',
      'digest',
    ],
  },
  {
    id: 'regex-tester',
    name: 'Regex Tester',
    description:
      'Test regular expressions with live match highlighting, capture/named groups, Replace mode, and 1.5s ReDoS worker protection.',
    category: 'Text/Regex',
    icon: Regex,
    component: RegexTester,
    keywords: [
      'regex',
      'regexp',
      'pattern',
      'match',
      'capture',
      'named',
      'replace',
      'redos',
      'flags',
    ],
  },
] as const

/**
 * Look up a registered tool by its unique identifier.
 */
export function getToolById(id: string): ToolDefinition | undefined {
  return TOOL_REGISTRY.find((tool) => tool.id === id)
}

/**
 * Return tools grouped in display order by category.
 */
export function getToolsGroupedByCategory(): Array<{
  category: ToolCategory
  tools: ToolDefinition[]
}> {
  return TOOL_CATEGORIES.map((category) => ({
    category,
    tools: TOOL_REGISTRY.filter((tool) => tool.category === category),
  })).filter((group) => group.tools.length > 0)
}
