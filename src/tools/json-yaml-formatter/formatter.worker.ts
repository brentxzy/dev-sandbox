import { diffLines } from 'diff'
import * as yaml from 'js-yaml'
import type {
  DataFormat,
  DiffLine,
  DiffRequest,
  DiffResponse,
  FormatRequest,
  FormatResponse,
  InputFormatMode,
  SplitDiffRow,
  SyntaxErrorInfo,
  WorkerRequest,
  WorkerResponse,
} from './types'

interface WorkerScope {
  postMessage: (message: WorkerResponse) => void
  addEventListener: (
    type: 'message',
    listener: (event: MessageEvent<WorkerRequest>) => void,
  ) => void
}

const workerScope = globalThis as unknown as WorkerScope

function offsetToLineColumn(
  text: string,
  offset: number,
): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(offset, text.length))
  let line = 1
  let lastNewline = -1

  for (let i = 0; i < clamped; i++) {
    if (text.charCodeAt(i) === 10) {
      line++
      lastNewline = i
    }
  }

  return {
    line,
    column: clamped - lastNewline,
  }
}

function extractJsonError(input: string, err: unknown): SyntaxErrorInfo {
  const rawMessage = err instanceof Error ? err.message : 'Invalid JSON syntax'

  const lineColMatch = rawMessage.match(/line\s+(\d+)\s+column\s+(\d+)/i)
  if (lineColMatch) {
    return {
      format: 'json',
      message: rawMessage,
      line: Number(lineColMatch[1]),
      column: Number(lineColMatch[2]),
    }
  }

  const posMatch = rawMessage.match(/position\s+(\d+)/i)
  if (posMatch) {
    const pos = Number(posMatch[1])
    const { line, column } = offsetToLineColumn(input, pos)
    return {
      format: 'json',
      message: rawMessage,
      line,
      column,
    }
  }

  // Fallback: probe with js-yaml JSON_SCHEMA to obtain line/column mark if engine omitted it
  try {
    yaml.load(input, { schema: yaml.JSON_SCHEMA })
  } catch (yamlErr) {
    if (yamlErr instanceof yaml.YAMLException && yamlErr.mark) {
      return {
        format: 'json',
        message: rawMessage,
        line: yamlErr.mark.line + 1,
        column: yamlErr.mark.column + 1,
      }
    }
  }

  return {
    format: 'json',
    message: rawMessage,
  }
}

function extractYamlError(err: unknown): SyntaxErrorInfo {
  if (err instanceof yaml.YAMLException) {
    return {
      format: 'yaml',
      message: err.reason || err.message,
      line: err.mark ? err.mark.line + 1 : undefined,
      column: err.mark ? err.mark.column + 1 : undefined,
    }
  }

  return {
    format: 'yaml',
    message: err instanceof Error ? err.message : 'Invalid YAML syntax',
  }
}

function parseInput(
  input: string,
  mode: InputFormatMode,
): { value?: unknown; format?: DataFormat; error?: SyntaxErrorInfo } {
  const trimmed = input.trim()

  if (mode === 'json') {
    try {
      return { value: JSON.parse(input), format: 'json' }
    } catch (err) {
      return { error: extractJsonError(input, err) }
    }
  }

  if (mode === 'yaml') {
    try {
      const parsed = yaml.load(input)
      return { value: parsed, format: 'yaml' }
    } catch (err) {
      return { error: extractYamlError(err) }
    }
  }

  // Auto-detection
  try {
    return { value: JSON.parse(input), format: 'json' }
  } catch (jsonErr) {
    const looksLikeJson =
      trimmed.startsWith('{') || trimmed.startsWith('[')

    try {
      const parsedYaml = yaml.load(input)
      return { value: parsedYaml, format: 'yaml' }
    } catch (yamlErr) {
      if (looksLikeJson) {
        return { error: extractJsonError(input, jsonErr) }
      }
      return { error: extractYamlError(yamlErr) }
    }
  }
}

function sortObjectKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortObjectKeysDeep)
  }

  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    const record = value as Record<string, unknown>
    const sortedKeys = Object.keys(record).sort((a, b) =>
      a < b ? -1 : a > b ? 1 : 0,
    )
    const sorted: Record<string, unknown> = {}
    for (const key of sortedKeys) {
      sorted[key] = sortObjectKeysDeep(record[key])
    }
    return sorted
  }

  return value
}

function serializeOutput(
  value: unknown,
  targetFormat: DataFormat,
  indent: FormatRequest['indent'],
  minify: boolean,
): { output: string; warning?: string } {
  if (targetFormat === 'json') {
    if (value === undefined) {
      return { output: 'null' }
    }
    if (minify) {
      return { output: JSON.stringify(value) }
    }
    const space = indent === 'tab' ? '\t' : Number(indent)
    return { output: JSON.stringify(value, null, space) }
  }

  // YAML target
  if (value === undefined) {
    return { output: '' }
  }

  let warning: string | undefined
  let yamlIndent = 2
  if (minify) {
    yamlIndent = 2
    warning = 'YAML requires indentation; output formatted in compact flow/block style.'
  } else if (indent === 'tab') {
    yamlIndent = 2
    warning = 'YAML specification disallows tabs for indentation; using 2 spaces.'
  } else {
    yamlIndent = Number(indent)
  }

  const output = yaml.dump(value, {
    indent: yamlIndent,
    flowLevel: minify ? 0 : -1,
    lineWidth: -1,
    noRefs: true,
    sortKeys: false,
  })

  return {
    output: output.replace(/\n$/, ''),
    warning,
  }
}

function handleFormat(req: FormatRequest): FormatResponse {
  if (!req.input.trim()) {
    return {
      requestId: req.requestId,
      type: 'format',
      output: '',
      stats: { lines: 0, bytes: 0 },
    }
  }

  const parsed = parseInput(req.input, req.inputFormat)
  if (parsed.error) {
    return {
      requestId: req.requestId,
      type: 'format',
      output: '',
      error: parsed.error,
    }
  }

  const normalized = req.sortKeys
    ? sortObjectKeysDeep(parsed.value)
    : parsed.value

  const { output, warning } = serializeOutput(
    normalized,
    req.targetFormat,
    req.indent,
    req.minify,
  )

  const lines = output ? output.split('\n').length : 0
  const bytes = new TextEncoder().encode(output).length

  return {
    requestId: req.requestId,
    type: 'format',
    detectedFormat: parsed.format,
    output,
    warning,
    stats: { lines, bytes },
  }
}

function normalizeForDiff(
  text: string,
  pane: 'original' | 'modified',
): { text?: string; error?: { pane: 'original' | 'modified'; detail: SyntaxErrorInfo } } {
  if (!text.trim()) {
    return { text: '' }
  }

  const parsed = parseInput(text, 'auto')
  if (parsed.error) {
    return {
      error: {
        pane,
        detail: parsed.error,
      },
    }
  }

  const sorted = sortObjectKeysDeep(parsed.value)
  const serialized =
    sorted === undefined ? '' : JSON.stringify(sorted, null, 2)
  return { text: serialized }
}

function splitChunkLines(value: string): string[] {
  const lines = value.split('\n')
  if (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop()
  }
  return lines
}

function handleDiff(req: DiffRequest): DiffResponse {
  let leftText = req.original
  let rightText = req.modified

  if (req.formatAndSort) {
    const normLeft = normalizeForDiff(req.original, 'original')
    if (normLeft.error) {
      return {
        requestId: req.requestId,
        type: 'diff',
        unifiedLines: [],
        splitRows: [],
        additions: 0,
        deletions: 0,
        error: normLeft.error,
      }
    }

    const normRight = normalizeForDiff(req.modified, 'modified')
    if (normRight.error) {
      return {
        requestId: req.requestId,
        type: 'diff',
        unifiedLines: [],
        splitRows: [],
        additions: 0,
        deletions: 0,
        error: normRight.error,
      }
    }

    leftText = normLeft.text ?? ''
    rightText = normRight.text ?? ''
  }

  const changes = diffLines(leftText, rightText)
  const unifiedLines: DiffLine[] = []
  const splitRows: SplitDiffRow[] = []

  let oldLine = 1
  let newLine = 1
  let additions = 0
  let deletions = 0

  let index = 0
  while (index < changes.length) {
    const change = changes[index]

    if (!change.added && !change.removed) {
      const lines = splitChunkLines(change.value)
      for (const text of lines) {
        unifiedLines.push({
          kind: 'unchanged',
          text,
          oldLineNumber: oldLine,
          newLineNumber: newLine,
        })
        splitRows.push({
          left: { lineNumber: oldLine, text, kind: 'unchanged' },
          right: { lineNumber: newLine, text, kind: 'unchanged' },
        })
        oldLine++
        newLine++
      }
      index++
      continue
    }

    // Pair adjacent removed + added hunks cleanly for split view
    const removedLines: string[] = []
    const addedLines: string[] = []

    if (change.removed) {
      removedLines.push(...splitChunkLines(change.value))
      index++
      if (index < changes.length && changes[index].added) {
        addedLines.push(...splitChunkLines(changes[index].value))
        index++
      }
    } else if (change.added) {
      addedLines.push(...splitChunkLines(change.value))
      index++
    }

    for (const text of removedLines) {
      unifiedLines.push({
        kind: 'removed',
        text,
        oldLineNumber: oldLine,
        newLineNumber: null,
      })
      deletions++
      oldLine++
    }

    for (const text of addedLines) {
      unifiedLines.push({
        kind: 'added',
        text,
        oldLineNumber: null,
        newLineNumber: newLine,
      })
      additions++
      newLine++
    }

    const oldStart = oldLine - removedLines.length
    const newStart = newLine - addedLines.length
    const maxLen = Math.max(removedLines.length, addedLines.length)

    for (let i = 0; i < maxLen; i++) {
      const hasLeft = i < removedLines.length
      const hasRight = i < addedLines.length
      splitRows.push({
        left: hasLeft
          ? {
              lineNumber: oldStart + i,
              text: removedLines[i],
              kind: 'removed',
            }
          : { lineNumber: null, text: '', kind: 'empty' },
        right: hasRight
          ? {
              lineNumber: newStart + i,
              text: addedLines[i],
              kind: 'added',
            }
          : { lineNumber: null, text: '', kind: 'empty' },
      })
    }
  }

  return {
    requestId: req.requestId,
    type: 'diff',
    unifiedLines,
    splitRows,
    additions,
    deletions,
  }
}

workerScope.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  const payload = event.data
  if (payload.type === 'format') {
    workerScope.postMessage(handleFormat(payload))
    return
  }
  if (payload.type === 'diff') {
    workerScope.postMessage(handleDiff(payload))
  }
})
