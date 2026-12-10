import type { RegexFlag } from './types'

export interface RegexPreset {
  id: string
  label: string
  pattern: string
  flags: RegexFlag[]
  testText: string
  replacement?: string
}

export const REGEX_PRESETS: readonly RegexPreset[] = [
  {
    id: 'ipv4',
    label: 'IPv4 Address',
    pattern:
      '\\b((?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)(?:\\.(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)){3})\\b',
    flags: ['g'],
    testText: [
      'Gateway: 192.168.1.1',
      'DNS Primary: 10.0.0.53',
      'Loopback: 127.0.0.1',
      'Invalid octets: 999.168.1.1 and 256.0.0.1',
      'Public example: 203.0.113.42',
    ].join('\n'),
    replacement: '[$1]',
  },
  {
    id: 'semver',
    label: 'Semantic Version (SemVer)',
    pattern:
      '^(?<major>0|[1-9]\\d*)\\.(?<minor>0|[1-9]\\d*)\\.(?<patch>0|[1-9]\\d*)(?:-(?<prerelease>(?:0|[1-9]\\d*|\\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\\.(?:0|[1-9]\\d*|\\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\\+(?<build>[0-9a-zA-Z-]+(?:\\.[0-9a-zA-Z-]+)*))?$',
    flags: ['g', 'm'],
    testText: [
      '1.0.0',
      '2.14.3-alpha.1+build.42',
      '0.9.0-rc.2',
      'v1.2.3 (invalid prefix)',
      '10.2.0+20261210',
    ].join('\n'),
    replacement: 'v$<major>.$<minor>.$<patch>',
  },
  {
    id: 'log-line',
    label: 'Log Line with Named Groups',
    pattern:
      '^(?<timestamp>\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}Z)\\s+(?<level>INFO|WARN|ERROR)\\s+\\[(?<service>[a-z0-9-]+)\\]\\s+(?<message>.+)$',
    flags: ['g', 'm'],
    testText: [
      '2026-12-10T10:15:02Z INFO [auth-worker] Verified JWT signature in 1.4ms',
      '2026-12-10T10:15:09Z WARN [pwa-cache] Stale asset evicted from precache',
      '2026-12-10T10:15:14Z ERROR [crypto-worker] Invalid HMAC key length provided',
    ].join('\n'),
    replacement: '[$<level>] $<service>: $<message>',
  },
  {
    id: 'redos-test',
    label: 'Test ReDoS Protection (>1.5s Abort)',
    pattern: '^(a+)+$',
    flags: [],
    testText: `${'a'.repeat(30)}!`,
  },
]
