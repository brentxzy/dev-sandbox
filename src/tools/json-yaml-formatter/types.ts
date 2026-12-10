export type DataFormat = 'json' | 'yaml'
export type InputFormatMode = 'auto' | DataFormat
export type IndentOption = '2' | '4' | 'tab'

export interface SyntaxErrorInfo {
  message: string
  line?: number
  column?: number
  format: DataFormat
}

export interface FormatRequest {
  requestId: number
  type: 'format'
  input: string
  inputFormat: InputFormatMode
  targetFormat: DataFormat
  indent: IndentOption
  minify: boolean
  sortKeys: boolean
}

export interface FormatResponse {
  requestId: number
  type: 'format'
  detectedFormat?: DataFormat
  output: string
  error?: SyntaxErrorInfo
  warning?: string
  stats?: {
    lines: number
    bytes: number
  }
}

export interface DiffRequest {
  requestId: number
  type: 'diff'
  original: string
  modified: string
  formatAndSort: boolean
}

export interface DiffLine {
  kind: 'added' | 'removed' | 'unchanged'
  text: string
  oldLineNumber: number | null
  newLineNumber: number | null
}

export interface SplitDiffCell {
  lineNumber: number | null
  text: string
  kind: 'added' | 'removed' | 'unchanged' | 'empty'
}

export interface SplitDiffRow {
  left: SplitDiffCell
  right: SplitDiffCell
}

export interface DiffResponse {
  requestId: number
  type: 'diff'
  unifiedLines: DiffLine[]
  splitRows: SplitDiffRow[]
  additions: number
  deletions: number
  error?: {
    pane: 'original' | 'modified'
    detail: SyntaxErrorInfo
  }
}

export type WorkerRequest = FormatRequest | DiffRequest
export type WorkerResponse = FormatResponse | DiffResponse
