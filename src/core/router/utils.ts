export const normalizePath = (path: string): string => {
  const pathname = path.split(/[?#]/, 1)[0] || '/'
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return normalized || '/'
}

export const isPathActive = (activePath: string, targetPath: string, exact = false): boolean => {
  const active = normalizePath(activePath)
  const target = normalizePath(targetPath)

  if (exact) return active === target
  if (target === '/') return active.startsWith('/')
  return active === target || active.startsWith(`${target}/`)
}