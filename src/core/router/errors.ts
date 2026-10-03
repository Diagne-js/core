export type RouterErrorCode =
  | 'INVALID_ROUTE_CONFIG'
  | 'DUPLICATE_ROUTE'
  | 'DUPLICATE_LAYOUT'
  | 'INVALID_ROUTE_PARAMETER'
  | 'TARGET_NOT_FOUND'
  | 'ROUTE_NOT_FOUND'
  | 'ROUTE_LOAD_FAILED'
  | 'INVALID_ROUTE_MODULE'
  | 'INVALID_RENDER_RESULT'
  | 'ROUTE_RENDER_FAILED'
  | 'NAVIGATION_FAILED'

export type RouterErrorOptions = {
  pathname?: string
  cause?: unknown
}

export class RouterError extends Error {
  readonly code: RouterErrorCode
  readonly pathname?: string
  readonly cause?: unknown

  constructor(message: string, code: RouterErrorCode, options: RouterErrorOptions = {}) {
    super(message)
    this.name = 'RouterError'
    this.code = code
    this.pathname = options.pathname
    this.cause = options.cause
  }
}