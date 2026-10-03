export type CompilerErrorStage = 'parse' | 'transform' | 'script' | 'compile'

export type CompilerErrorOptions = {
  source?: string
  offset?: number
  cause?: unknown
}

export class CompilerError extends SyntaxError {
  readonly stage: CompilerErrorStage
  readonly offset?: number
  readonly cause?: unknown

  constructor(message: string, stage: CompilerErrorStage, options: CompilerErrorOptions = {}) {
    const { source, offset, cause } = options
    const location = source !== undefined && offset !== undefined
      ? getLocation(source, offset)
      : null
    super(location ? `${message} at ${location.line}:${location.column}` : message)
    this.name = 'CompilerError'
    this.stage = stage
    this.offset = offset
    this.cause = cause
  }
}

const getLocation = (source: string, offset: number): { line: number; column: number } => {
  const beforeOffset = source.slice(0, offset)
  const lines = beforeOffset.split('\n')
  return { line: lines.length, column: lines.at(-1)!.length + 1 }
}