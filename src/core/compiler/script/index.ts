export const compileScript = (script = '') => {
  const [imports, originals] = findImports(script)
  originals.forEach((imp: string) => {
    script = script.replace(imp, '')
  })

  const layout = `
  const state = newState()
  const $ = els(state)
  const {newReactive, newEffect, newComputed, newStorage, onMount, onDestroy, triggerMounts, triggerDestroys} = state
  const newSuspenseMoment = (name) => state.suspenses[name]?.() || console.error('There is no Suspense called '+name)
  ${script}
  `
  const r = { output: layout, imports }

  return r
}

function findImports(code: string) {
  const importRegex = /import\s+(?:[\s\S]*?)\s+from\s+['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]/g
  const matches: string[] = []
  const originals: string[] = []
  let match: RegExpExecArray | null

  while ((match = importRegex.exec(code)) !== null) {
    const [importing, from] = match
    originals.push(importing)
    let newFrom = from
    if (from.startsWith('@')) newFrom = newFrom.replace('@', './src')
    const imported = importing.replace(from, newFrom)
    matches.push(imported)
  }

  return [matches, originals] as const
}
