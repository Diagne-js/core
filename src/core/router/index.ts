export { createRouteMatcher } from './matcher.js'
export { RouterError } from './errors.js'
export { createRouter } from './router.js'
export { isPathActive, normalizePath } from './utils.js'
export type {
  RouterErrorCode,
  RouterErrorOptions
} from './errors.js'
export type {
  ActiveRoute,
  RouteComponent,
  RouteLoader,
  RouteMatch,
  RouteModule,
  RouteParams,
  RouterOptions
} from './types.js'