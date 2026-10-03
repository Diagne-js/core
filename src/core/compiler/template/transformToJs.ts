type JsNode = any
import { CompilerError } from '../errors.js'

export const toJs = (node: JsNode): string => {
  const quote = node.type === 'Text' ? '`' : ''
  if (node.type.includes('Text')) {
    return `$.text(${quote}${
      funcOrDirect(node.value, node.type === 'DynamicText')
    }${quote})`
  }
  if (node.isMacro) {
    return handleMacros(node)
  }

  const props = '{' + addProps(node.props ?? []) + '}'
  const children = (node.children ?? []).map((child: JsNode) => toJs(child)).toString()

  if (node.tag[0] === node.tag[0].toUpperCase()) {
    const props = '{' + addProps(node.props ?? [], true) + '}'
    return `(await ${node.tag}(${props}, [${children}]))`
  }

  return `$.${node.tag}(${props}, [${children}])`
}

const addProps = (props: Array<
  | { type: 'Attribute'; name: string; value: any }
  | { type: 'Spread'; expression: string }
>, isComponent = false) => {
  let output = ''
  props.forEach((prop) => {
    if (prop.type === 'Spread') {
      output += `...${prop.expression},`
      return
    }

    const name = prop.name
    const isDynamic = typeof prop.value === 'object'
    const value = isDynamic ? prop.value.code : '"' + prop.value + '"'

    if (name.startsWith('on') || (name === 'style' && isDynamic)) {
      output += `${name}: ${name === 'style' ? `() => ({${value}})` : value},`
      return
    }

    output += `"${name}": ${funcOrDirect(`${value}`, isDynamic && !isComponent)},`
  })
  return output
}

const funcOrDirect = (str: string, isDynamic: boolean) => {
  const start = isDynamic ? '() => ' : ''
  return `${start}${str}`
}

const handleMacros = (macro: any) => {
  let { tag, props = [], children = [] } = macro
  let childrenStr = children.map((child: JsNode) => toJs(child)).toString()
  let output = ''
  if (tag === 'If') {
    if (children.length === 0) {
      throw new CompilerError('An @If macro must have a child', 'transform')
    }

    const condition = props[0]?.value
    if (typeof condition !== 'string' || !condition.trim()) {
      throw new CompilerError('An @If macro must receive a condition', 'transform')
    }
    output += `$.If(() => ${condition}, [${childrenStr}])`
  } else if (tag === 'Else') {
    if (children.length === 0) {
      throw new CompilerError('An @Else macro must have a child', 'transform')
    }
    output += `$.Else(${childrenStr})`
  } else if (tag === 'ElseIf') {
    if (children.length === 0) {
      throw new CompilerError('An @ElseIf macro must have a child', 'transform')
    }
    const condition = props[0]?.value
    if (typeof condition !== 'string' || !condition.trim()) {
      throw new CompilerError('An @ElseIf macro must receive a condition', 'transform')
    }
    output += `$.ElseIf(() => ${condition}, ${childrenStr})`
  } else if (tag === 'ForEach') {
    const rawArgs = props[0]?.value
    if (typeof rawArgs !== 'string' || !rawArgs.trim()) {
      throw new CompilerError('A @ForEach macro must receive a collection and item name', 'transform')
    }
    const args = rawArgs
    const separator = args.indexOf(',')
    const declaration = (separator === -1 ? args : args.slice(0, separator)).trim()
    const index = (separator === -1 ? 'idx' : args.slice(separator + 1).trim()) || 'idx'
    const [itemName, list] = declaration.split('in').map((n: string) => n.trim())
    if (!list || !itemName) {
      throw new CompilerError('A @ForEach macro must declare a collection and item, e.g. {homes in home}', 'transform')
    }
    if (children.length === 0) {
      throw new CompilerError('A @ForEach macro must have a child to render', 'transform')
    }
    const firstChild = children[0]
    let vars = ''
    if (firstChild.tag === 'Vars') {
      const variables = firstChild.children?.[0]?.value
      if (typeof variables !== 'string') {
        throw new CompilerError('A @Vars macro inside @ForEach must have an expression', 'transform')
      }
      vars = variables
      children = children.filter((_: JsNode, i: number) => i !== 0)
      childrenStr = children.map((child: JsNode) => toJs(child)).toString()
    }
    let fallback = null
    const lastChild = children.at(-1)
    if (lastChild?.tag === 'Fallback') {
      fallback = lastChild.children.map((child: JsNode) => toJs(child)).toString()
    }

    output += `$.ForEach(${list}, [${fallback}]).render((${itemName}, ${index}) => { ${vars}
    return ([${childrenStr}])})`
  } else if (tag === 'Render') {
    const toRender = props[0]?.value
    if (typeof toRender !== 'string' || !toRender.trim()) {
      throw new CompilerError('A @Render macro must receive an expression', 'transform')
    }
    output += `$.Render(${toRender})`
  } else if (tag === 'Fallback') {
    output = ''
  } else if (tag === 'Vars') {
    output += ''
  } else if (tag === 'Suspense') {
    const args = props[0]?.value
    if (typeof args !== 'string' || !args.trim()) {
      throw new CompilerError('A @Suspense macro must receive a loader and a result name', 'transform')
    }
    const [getData, resName, name = 'null'] = args.split(',').map((m: string) => m.trim())
    if (!getData || !resName) {
      throw new CompilerError('A @Suspense macro must receive a loader and a result name', 'transform')
    }
    output += `(await $.Suspense(() => ${getData}, async (${resName}) => [${childrenStr}], ${name}))`
  } else if (tag === 'A') {
    output += `$.a({"type": "di-link", ${addProps(props)}}, [`
    children.forEach((child: JsNode) => {
      output += toJs(child) + ','
    })
    output += '])'
  } else {
    throw new CompilerError(`Unknown macro @${tag}`, 'transform')
  }
  return output
}