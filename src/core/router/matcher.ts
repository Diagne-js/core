import type { RouteLoader, RouteMatch, RouteParams } from './types.js'
import { RouterError } from './errors.js'

type CompiledRoute = {
  load: RouteLoader
  pattern: RegExp
  paramNames: string[]
  specificity: number[]
  isNotFound: boolean
  layoutDirectory: string
}

const routeFileFromPath = (filePath: string): string | null => {
  const normalizedPath = filePath.replaceAll('\\', '/')
  const routesIndex = normalizedPath.lastIndexOf('/routes/')
  const relativePath = routesIndex === -1
    ? normalizedPath.replace(/^\.\/?/, '')
    : normalizedPath.slice(routesIndex + '/routes/'.length)

  return relativePath.endsWith('.di') ? relativePath : null
}

const routePathFromFile = (relativePath: string): string => {
  const withoutExtension = relativePath.slice(0, -'.di'.length)
  if (withoutExtension === 'index') return '/'
  if (withoutExtension.endsWith('/index')) {
    return `/${withoutExtension.slice(0, -'/index'.length)}`
  }
  return `/${withoutExtension}`
}

const compileRoute = (
  relativePath: string,
  load: RouteLoader,
  layoutDirectory: string
): CompiledRoute => {
  const routePath = routePathFromFile(relativePath)
  const isNotFound = routePath === '/404'
  const paramNames: string[] = []
  const specificity: number[] = []
  const segments = routePath.split('/').filter(Boolean)
  const patternSegments = segments.map((segment) => {
    const paramMatch = segment.match(/^\[([A-Za-z0-9_]+)\]$/)
    if (paramMatch) {
      paramNames.push(paramMatch[1])
      specificity.push(0)
      return '([^/]+)'
    }
    if (segment.includes('[') || segment.includes(']')) {
      throw new RouterError(`Invalid route parameter segment "${segment}" in "${routePath}"`, 'INVALID_ROUTE_CONFIG', { pathname: routePath })
    }
    specificity.push(1)
    return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  })

  return {
    load,
    pattern: new RegExp(`^/${patternSegments.join('/')}/?$`),
    paramNames,
    specificity,
    isNotFound,
    layoutDirectory
  }
}

export const createRouteMatcher = (routes: Record<string, RouteLoader>) => {
  if (!routes || typeof routes !== 'object' || Array.isArray(routes)) {
    throw new RouterError('Router routes must be an object of route loaders', 'INVALID_ROUTE_CONFIG')
  }

  const layoutsByDirectory = new Map<string, RouteLoader>()
  const layoutFilesByDirectory = new Map<string, string>()
  const routeFilesByPattern = new Map<string, string>()
  const compiledRoutes = Object.entries(routes).flatMap(([filePath, load]) => {
    const relativePath = routeFileFromPath(filePath)
    if (!relativePath) return []
    if (typeof load !== 'function') {
      throw new RouterError(`Route loader for "${filePath}" must be a function`, 'INVALID_ROUTE_CONFIG')
    }

    const separator = relativePath.lastIndexOf('/')
    const fileName = relativePath.slice(separator + 1)
    const layoutDirectory = separator === -1 ? '' : relativePath.slice(0, separator)
    if (fileName === '+layout.di') {
      const duplicateFile = layoutFilesByDirectory.get(layoutDirectory)
      if (duplicateFile) {
        throw new RouterError(`Duplicate layouts "${duplicateFile}" and "${filePath}"`, 'DUPLICATE_LAYOUT')
      }
      layoutFilesByDirectory.set(layoutDirectory, filePath)
      layoutsByDirectory.set(layoutDirectory, load)
      return []
    }

    const route = compileRoute(relativePath, load, layoutDirectory)
    const duplicateFile = routeFilesByPattern.get(route.pattern.source)
    if (duplicateFile) {
      throw new RouterError(`Duplicate routes "${duplicateFile}" and "${filePath}"`, 'DUPLICATE_ROUTE', { pathname: route.pattern.source })
    }
    routeFilesByPattern.set(route.pattern.source, filePath)
    return [route]
  }).sort((left, right) => {
    const segmentCount = Math.min(left.specificity.length, right.specificity.length)
    for (let index = 0; index < segmentCount; index++) {
      const difference = right.specificity[index] - left.specificity[index]
      if (difference !== 0) return difference
    }
    return right.specificity.length - left.specificity.length
  })
  const notFoundRoute = compiledRoutes.find((route) => route.isNotFound)

  const getLayouts = (directory: string): RouteLoader[] => {
    const segments = directory.split('/').filter(Boolean)
    const directories = ['']
    segments.forEach((_, index) => directories.push(segments.slice(0, index + 1).join('/')))
    return directories
      .map((parentDirectory) => layoutsByDirectory.get(parentDirectory))
      .filter((load): load is RouteLoader => load !== undefined)
  }

  return (pathname: string): RouteMatch | null => {
    const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname

    for (const route of compiledRoutes) {
      if (route.isNotFound) continue
      const match = normalizedPath.match(route.pattern)
      if (!match) continue

      const params: RouteParams = {}
      try {
        route.paramNames.forEach((name, index) => {
          params[name] = decodeURIComponent(match[index + 1])
        })
      } catch (error) {
        throw new RouterError(`Invalid encoded route parameter in "${pathname}"`, 'INVALID_ROUTE_PARAMETER', {
          pathname,
          cause: error
        })
      }
      return {
        load: route.load,
        params,
        layouts: getLayouts(route.layoutDirectory)
      }
    }

    return notFoundRoute
      ? { load: notFoundRoute.load, params: {}, layouts: getLayouts(notFoundRoute.layoutDirectory) }
      : null
  }
}