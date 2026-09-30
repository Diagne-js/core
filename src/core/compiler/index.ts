import { compileTemplate } from './template/index.js'
import { compileScript } from './script/index.js'

type CompileOptions = {
  isModule?: boolean
  name?: string
}

type NestedComponent = {
  inner: string
  content: string
  name: string
}

export const compile = (component: string, { isModule = true, name = 'App' }: CompileOptions = {}): string => {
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
  const { output: scriptOutput, imports } = compileScript(content)
  if (isModule) {
    const module: string = buildModule(domOutput, scriptOutput, imports, name, nesteds)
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

const buildModule = (html: string, script: string, imports: string[], name: string, nesteds: NestedComponent[]): string => {
  const moduleImports = imports.join('\n')

  const module: string = `
  import {newState} from '/src/core/reactivity.js'
  import {els, render} from '/src/core/rendering.js'
  ${moduleImports}

  ${nesteds.map(({ content, name: nestedName }) => {
    return compile(content, {
      isModule: false,
      name: nestedName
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
