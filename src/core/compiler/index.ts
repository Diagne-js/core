import { compileTemplate } from './template/index.js'
import { compileScript } from './script/index.js'
import { CompilerError } from './errors.js'

type CompileOptions = {
  isModule?: boolean
  name?: string
  runtimeModule?: string
}

type NestedComponent = {
  inner: string
  content: string
  name: string
}

export const compile = (component: string, { isModule = true, name = 'App', runtimeModule = 'dimono' }: CompileOptions = {}): string => {
  if (typeof component !== 'string') {
    throw new CompilerError('Component source must be a string', 'compile')
  }
  if (!/^[A-Za-z_$][\w$]*$/.test(name)) {
    throw new CompilerError(`Invalid component name "${name}"`, 'compile')
  }
  if (typeof runtimeModule !== 'string' || !runtimeModule.trim()) {
    throw new CompilerError('Runtime module path cannot be empty', 'compile')
  }

  let nextComponent = component
  const nesteds = extractNestedComponents(
    nextComponent,
    (inner: string) => {
      nextComponent = nextComponent.replace(inner, '')
    }
  )
  const { script, content } = extractScripts(nextComponent)
  if (script) {
    nextComponent = nextComponent.replace(script, '')
  }

  const template = nextComponent.trim()

  const domOutput = compileTemplate(template)
  let scriptOutput: string
  let imports: string[]
  try {
    ({ output: scriptOutput, imports } = compileScript(content))
  } catch (error) {
    if (error instanceof CompilerError) throw error
    const message = error instanceof Error ? error.message : String(error)
    throw new CompilerError(`Script compilation failed: ${message}`, 'script', { cause: error })
  }
  if (isModule) {
    const module: string = buildModule(domOutput, scriptOutput, imports, name, nesteds, runtimeModule)
    return module
  }
  return buildFonction(name, scriptOutput, domOutput)
}

const buildFonction = (name: string, script: string, html: string): string => {
  return `
  const ${name} = async (props, children = []) => {
      ${script}
      const $$domOutput = ${html}
      $.observeLifecycle($$domOutput, triggerMounts, triggerDestroys)
      return $$domOutput
  }
  `
}

const buildModule = (html: string, script: string, imports: string[], name: string, nesteds: NestedComponent[], runtimeModule: string): string => {
  const moduleImports = imports.join('\n')
  const module: string = `
  import {newState, els, render} from "${runtimeModule}"
  ${moduleImports}

  ${nesteds.map(({ content, name: nestedName }) => {
    return compile(content, {
      isModule: false,
      name: nestedName,
      runtimeModule
    })
  }).join('\n')}

  ${buildFonction(name, script, html)}
  export default ${name}
`
  return module
}

function extractScripts(html: string): { script: string | null; content: string } {
  const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/

  const match = html.match(scriptRegex)
  let script: string | null = null
  let content = ''
  if (match) {
    script = match[0]
    const start = '<script>'.length
    content = script.trim().slice(start, -(start + 1))
  }

  return { script, content }
}

function extractNestedComponents(html: string, removeFromComponent: (inner: string) => void) {
  const regex = /<Nested\b[^>]*>([\s\S]*?)<\/Nested>/g

  const matches = html.match(regex)
  if (!matches) return [] as NestedComponent[]

  const nestedComponents: NestedComponent[] = matches.map((inner) => {
    const name = inner.slice(inner.indexOf(' '), inner.indexOf('>')).trim()
    const content = inner.slice(inner.indexOf('>') + 1, -9).trim()
    removeFromComponent(inner)
    return { inner, content, name }
  })

  return nestedComponents
}
