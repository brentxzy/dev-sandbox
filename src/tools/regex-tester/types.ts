export type RegexFlag = 'g' | 'i' | 'm' | 's' | 'u'

export interface RegexMatchGroup {
  index: number
  value: string | undefined
}

export interface RegexNamedGroup {
  name: string
  value: string | undefined
}

export interface RegexMatchEntry {
  matchIndex: number
  text: string
  start: number
  end: number
  captures: RegexMatchGroup[]
  namedGroups: RegexNamedGroup[]
}

export interface RegexWorkerRequest {
  requestId: number
  pattern: string
  flags: string
  text: string
  replaceEnabled: boolean
  replacement: string
}

export interface RegexWorkerResponse {
  requestId: number
  matches: RegexMatchEntry[]
  totalMatchCount: number
  truncated: boolean
  replacedText?: string
  durationMs: number
  error?: string
}
