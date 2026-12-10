import type {
  RegexMatchEntry,
  RegexMatchGroup,
  RegexNamedGroup,
  RegexWorkerRequest,
  RegexWorkerResponse,
} from './types'

interface WorkerScope {
  postMessage: (message: RegexWorkerResponse) => void
  addEventListener: (
    type: 'message',
    listener: (event: MessageEvent<RegexWorkerRequest>) => void,
  ) => void
}

const workerScope = globalThis as unknown as WorkerScope

const MAX_COLLECTED_MATCHES = 2000

function advanceZeroLengthIndex(
  text: string,
  index: number,
  unicode: boolean,
): number {
  if (index >= text.length) {
    return text.length + 1
  }
  if (unicode) {
    const cp = text.codePointAt(index)
    if (cp !== undefined && cp > 0xffff) {
      return index + 2
    }
  }
  return index + 1
}

function buildMatchEntry(
  matchIndex: number,
  match: RegExpExecArray,
): RegexMatchEntry {
  const captures: RegexMatchGroup[] = []
  for (let i = 1; i < match.length; i++) {
    captures.push({ index: i, value: match[i] })
  }

  const namedGroups: RegexNamedGroup[] = match.groups
    ? Object.entries(match.groups).map(([name, value]) => ({
        name,
        value,
      }))
    : []

  return {
    matchIndex,
    text: match[0],
    start: match.index,
    end: match.index + match[0].length,
    captures,
    namedGroups,
  }
}

function executeRegex(req: RegexWorkerRequest): RegexWorkerResponse {
  const startTime = performance.now()

  if (!req.pattern) {
    return {
      requestId: req.requestId,
      matches: [],
      totalMatchCount: 0,
      truncated: false,
      replacedText: req.replaceEnabled ? req.text : undefined,
      durationMs: performance.now() - startTime,
    }
  }

  let regex: RegExp
  try {
    regex = new RegExp(req.pattern, req.flags)
  } catch (err) {
    return {
      requestId: req.requestId,
      matches: [],
      totalMatchCount: 0,
      truncated: false,
      durationMs: performance.now() - startTime,
      error: err instanceof Error ? err.message : 'Invalid regular expression.',
    }
  }

  const matches: RegexMatchEntry[] = []
  let totalMatchCount = 0
  let truncated = false

  if (regex.global) {
    let match: RegExpExecArray | null
    while ((match = regex.exec(req.text)) !== null) {
      totalMatchCount++

      if (matches.length < MAX_COLLECTED_MATCHES) {
        matches.push(buildMatchEntry(totalMatchCount, match))
      } else {
        truncated = true
      }

      // Guard against zero-length infinite loops (e.g., .* or a* with g flag)
      if (match[0].length === 0) {
        const nextIndex = advanceZeroLengthIndex(
          req.text,
          regex.lastIndex,
          regex.unicode,
        )
        if (nextIndex > req.text.length) {
          break
        }
        regex.lastIndex = nextIndex
      }
    }
  } else {
    const match = regex.exec(req.text)
    if (match) {
      totalMatchCount = 1
      matches.push(buildMatchEntry(1, match))
    }
  }

  let replacedText: string | undefined
  if (req.replaceEnabled) {
    const replaceRegex = new RegExp(req.pattern, req.flags)
    replacedText = req.text.replace(replaceRegex, req.replacement)
  }

  return {
    requestId: req.requestId,
    matches,
    totalMatchCount,
    truncated,
    replacedText,
    durationMs: performance.now() - startTime,
  }
}

workerScope.addEventListener(
  'message',
  (event: MessageEvent<RegexWorkerRequest>) => {
    workerScope.postMessage(executeRegex(event.data))
  },
)
