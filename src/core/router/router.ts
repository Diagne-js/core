import { createRouteMatcher } from './matcher.js'
import { RouterError } from './errors.js'
import { isPathActive, normalizePath } from './utils.js'
import type { ActiveRoute, RouteParams, RouterOptions } from './types.js'

const errorMessage = (error: unknown): string => error instanceof Error ? error.message : String(error)

export const createRouter = ({ routes, target, onError }: RouterOptions) => {
  const matchRoute = createRouteMatcher(routes)
  let navigationId = 0
  let currentPath: string | null = null
  let activeRoute: ActiveRoute | null = null
  let started = false

  const getOutlet = (): Element => {
    try {
      const outlet = typeof target === 'string' ? document.querySelector(target) : target
      if (!outlet) throw new RouterError(`Router target not found: ${String(target)}`, 'TARGET_NOT_FOUND')
      return outlet
    } catch (error) {
      if (error instanceof RouterError) throw error
      throw new RouterError(`Could not access router target: ${String(target)}`, 'TARGET_NOT_FOUND', { cause: error })
    }
  }

  const reportError = (error: RouterError): void => {
    try {
      if (onError) onError(error)
      else console.error(error)
    } catch (handlerError) {
      console.error(new RouterError('The router onError handler threw an error', 'NAVIGATION_FAILED', {
        pathname: error.pathname,
        cause: handlerError
      }))
    }
  }

  const renderComponent = async (
    module: unknown,
    pathname: string,
    label: string,
    params: RouteParams,
    children?: Node[]
  ): Promise<Node> => {
    if (!module || typeof module !== 'object' || typeof (module as { default?: unknown }).default !== 'function') {
      throw new RouterError(`${label} for "${pathname}" does not export a default component`, 'INVALID_ROUTE_MODULE', { pathname })
    }

    try {
      const node = await (module as { default: (props: { params: Record<string, string> }, children?: Node[]) => unknown }).default(
        { params },
        children
      )
      if (!node || typeof node !== 'object' || !('nodeType' in node)) {
        throw new RouterError(`${label} for "${pathname}" did not return a DOM node`, 'INVALID_RENDER_RESULT', { pathname })
      }
      return node as Node
    } catch (error) {
      if (error instanceof RouterError) throw error
      throw new RouterError(`Failed to render ${label} for "${pathname}": ${errorMessage(error)}`, 'ROUTE_RENDER_FAILED', { pathname, cause: error })
    }
  }

  const renderPath = async (pathname: string): Promise<void> => {
    if (currentPath === pathname) return
    currentPath = pathname
    const currentNavigation = ++navigationId
    let outlet: Element | undefined
    try {
      outlet = getOutlet()
      const match = matchRoute(pathname)

      if (!match) {
        throw new RouterError(`No route matches "${pathname}"`, 'ROUTE_NOT_FOUND', { pathname })
      }

      let routeModule
      try {
        routeModule = await match.load()
      } catch (error) {
        throw new RouterError(`Failed to load route "${pathname}": ${errorMessage(error)}`, 'ROUTE_LOAD_FAILED', { pathname, cause: error })
      }

      let page = await renderComponent(routeModule, pathname, 'Route', match.params)
      for (const loadLayout of match.layouts) {
        let layoutModule
        try {
          layoutModule = await loadLayout()
        } catch (error) {
          throw new RouterError(`Failed to load a layout for "${pathname}": ${errorMessage(error)}`, 'ROUTE_LOAD_FAILED', { pathname, cause: error })
        }
        page = await renderComponent(layoutModule, pathname, 'Layout', match.params, [page])
      }

      if (currentNavigation === navigationId) {
        outlet.replaceChildren(page)
        activeRoute = { pathname: normalizePath(pathname), params: { ...match.params } }
      }
    } catch (error) {
      if (currentNavigation !== navigationId) return
      const routerError = error instanceof RouterError
        ? error
        : new RouterError(`Failed to resolve route "${pathname}"`, 'ROUTE_RENDER_FAILED', { pathname, cause: error })
      currentPath = null
      activeRoute = null
      if (outlet) outlet.textContent = routerError.message
      reportError(routerError)
    }
  }

  const navigate = async (to: string, options: { replace?: boolean } = {}): Promise<void> => {
    try {
      const url = new URL(to, window.location.href)
      if (url.origin !== window.location.origin) {
        window.location.assign(url.href)
        return
      }

      if (options.replace) window.history.replaceState({}, '', url)
      else window.history.pushState({}, '', url)
      await renderPath(url.pathname)
    } catch (error) {
      const pathname = activeRoute?.pathname
      reportError(error instanceof RouterError
        ? error
        : new RouterError(`Navigation to "${to}" failed`, 'NAVIGATION_FAILED', { pathname, cause: error }))
    }
  }

  const redirect = (to: string): Promise<void> => navigate(to, { replace: true })

  const getActiveRoute = (): ActiveRoute | null => activeRoute
    ? { pathname: activeRoute.pathname, params: { ...activeRoute.params } }
    : null

  const isActiveRoute = (to: string, exact = false): boolean => {
    if (!activeRoute) return false
    const url = new URL(to, window.location.href)
    if (url.origin !== window.location.origin) return false
    return isPathActive(activeRoute.pathname, url.pathname, exact)
  }

  const onPopState = (): void => {
    void renderPath(window.location.pathname)
  }

  const onClick = (event: MouseEvent): void => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (!(event.target instanceof Element)) return

    const link = event.target.closest<HTMLAnchorElement>('a[type="di-link"]')
    if (!link || link.hasAttribute('download')) return
    if (link.target && link.target !== '_self') return

    const url = new URL(link.href, window.location.href)
    if (url.origin !== window.location.origin) return
    if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash !== window.location.hash) return

    event.preventDefault()
    void navigate(url.href)
  }

  const start = async (): Promise<void> => {
    if (started) return
    started = true
    window.addEventListener('popstate', onPopState)
    document.addEventListener('click', onClick)
    await renderPath(window.location.pathname)
  }

  const destroy = (): void => {
    if (!started) return
    started = false
    navigationId++
    currentPath = null
    activeRoute = null
    window.removeEventListener('popstate', onPopState)
    document.removeEventListener('click', onClick)
  }

  return { start, navigate, redirect, getActiveRoute, isActiveRoute, destroy }
}