type JsNode = any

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
    return `(await ${node.tag}(${props}, [${children}]))`
  }

  return `$.${node.tag}(${props}, [${children}])`
}

const addProps = (props: Array<{ name: string; value: any }>, isComponent = false) => {
  let output = ''
  props.forEach((prop) => {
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
      throw new SyntaxError('a @If Macro must have a child')
    }

    const condition = props[0]
    output += `$.If(() => ${condition}, [${childrenStr}])`
  } else if (tag === 'Else') {
    output += `$.Else(${childrenStr})`
  } else if (tag === 'ElseIf') {
    output += `$.ElseIf(() => ${props[0]}, ${childrenStr})`
  } else if (tag === 'ForEach') {
    const [declaration, index = 'idx'] = props[0].split(',').map((n: string) => n.trim())
    const [itemName, list] = declaration.split('in').map((n: string) => n.trim())
    if (!list || !itemName) {
      throw new ReferenceError('A @ForEach macro must have a list to render and an item name e.g {homes in home}')
    }
    const firstChild = children[0]
    let vars = ''
    if (firstChild.tag === 'Vars') {
      vars = firstChild.children[0].value
      children = children.filter((_: JsNode, i: number) => i !== 0)
      childrenStr = children.map((child: JsNode) => toJs(child)).toString()
    }
    let fallback = null
    const lastChild = children.at(-1)
    if (lastChild.tag === 'Fallback') {
      fallback = lastChild.children.map((child: JsNode) => toJs(child)).toString()
    }

    output += `$.ForEach(${list}, [${fallback}]).render((${itemName}, ${index}) => { ${vars}
    return ([${childrenStr}])})`
  } else if (tag === 'Render') {
    const toRender = props[0]
    output += `$.Render(${toRender})`
  } else if (tag === 'Fallback') {
    output = ''
  } else if (tag === 'Vars') {
    output += ''
  } else if (tag === 'Suspense') {
    const [getData, resName, name = null] = props[0].split(',').map((m: string) => m.trim())
    output += `$.Suspense(() => ${getData}, (${resName}) => [${childrenStr}], ${name})`
  } else if (tag === 'Child') {
    output += ''
  } else if (tag === 'A') {
    output += `createElement("a", {"type": "di-link", ${addProps(props)}}, [`
    children.forEach((child: JsNode) => {
      output += toJs(child) + ','
    })
    output += '])'
  } else {
    throw new SyntaxError(`@${tag} is not a macro`)
  }
  return output
}