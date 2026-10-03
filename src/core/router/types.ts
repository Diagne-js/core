import type { RouterError } from './errors.js'

export type RouteParams = Record<string, string>

export type RouteComponent = (
  props: { params: RouteParams },
  children?: Node[]
) => Node | Promise<Node>

export type RouteModule = { default: RouteComponent }

export type RouteLoader = () => Promise<RouteModule>

export type RouterOptions = {
  routes: Record<string, RouteLoader>
  target: string | Element
  onError?: (error: RouterError) => void
}

export type RouteMatch = {
  load: RouteLoader
  params: RouteParams
  layouts: RouteLoader[]
}

export type ActiveRoute = {
  pathname: string
  params: RouteParams
}