import { CompilerError } from '../errors.js'

type AttributeValue = string | boolean | { type: 'Expression'; code: string }

type Prop =
  | { type: 'Attribute'; name: string; value: AttributeValue }
  | { type: 'Spread'; expression: string }

type Token =
  | { type: 'TagOpen' | 'TagClose'; name: string; attrs: Prop[]; isMacro: boolean; selfClose: boolean; offset: number }
  | { type: 'Text'; value: string }
  | { type: 'DynamicText'; expression: { type: 'Expression'; code: string } }

type Node = {
  type: string
  tag?: string
  props?: Prop[]
  isMacro?: boolean
  children?: Node[]
  value?: string
  expression?: { type: 'Expression'; code: string }
}

const voidElements = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'
])

export function htmlToAst(html: string) {
  const tokens = tokenize(html)
  const ast = parseTokens(tokens, html)

  return ast
}

function tokenize(html: string): Token[] {
  const tokens: Token[] = []
  let i = 0

  while (i < html.length) {
    if (html[i] === '<') {
      const tagOffset = i
      const isClosing = html[i + 1] === '/'

      const tagMatch = html.slice(i).match(/^<\/?(@)?([a-zA-Z0-9-]+)/)
      if (!tagMatch) {
        i++
        continue
      }

      const tag = tagMatch[2]
      const macros = ['If', 'Else', 'ElseIf', 'ForEach', 'Render', 'Vars', 'Suspense', 'Fallback', 'A']
      const isMacro = macros.includes(tag)
      i += tagMatch[0].length

      const attrs: Prop[] = []
      if (isMacro && tag !== 'A') {
        let value = ''
        while (
          i < html.length &&
          html[i] !== '>' &&
          html.slice(i, i + 2) !== '/>'
        ) {
          if (html[i] === ' ') {
            i++
            continue
          } else if (html[i] === '{') {
            i++
            let depth = 1
            const start = i

            while (i < html.length && depth > 0) {
              if (html[i] === '{') depth++
              if (html[i] === '}') depth--
              i++
            }

            if (depth > 0) {
              throw new CompilerError(`Unclosed expression in <${tag}>`, 'parse', { source: html, offset: tagOffset })
            }

            value = html.slice(start, i - 1)
            continue
          }

          value += html[i]
          i++
        }
        attrs.push({ type: 'Attribute', name: tag, value })
      } else {
        while (
          i < html.length &&
          html[i] !== '>' &&
          html.slice(i, i + 2) !== '/>'
        ) {
          if (html.slice(i, i + 3) === '...') {
            i += 3
            const start = i
            while (i < html.length && !/\s|>/.test(html[i]) && html.slice(i, i + 2) !== '/>') {
              i++
            }
            attrs.push({ type: 'Spread', expression: html.slice(start, i).trim() })
            continue
          }

          if (html[i] === '{') {
            i++
            let depth = 1
            const start = i

            while (i < html.length && depth > 0) {
              if (html[i] === '{') depth++
              if (html[i] === '}') depth--
              i++
            }

            if (depth > 0) {
              throw new CompilerError('Unclosed expression in tag attributes', 'parse', { source: html, offset: tagOffset })
            }

            const expression = html.slice(start, i - 1).trim()
            if (expression.startsWith('...')) {
              attrs.push({ type: 'Spread', expression: expression.slice(3).trim() })
            }
            continue
          }

          if (html[i] === ' ') {
            i++
            continue
          }
          const nameMatch = html.slice(i).match(/^([:@a-zA-Z0-9-]+)/)
          if (!nameMatch) {
            i += 1
            continue
          }

          const name = nameMatch[1]
          i += name.length

          while (html[i] === ' ') i++

          let value: AttributeValue = true

          if (html[i] === '=') {
            i++
            while (html[i] === ' ') i++

            if (html[i] === '"' || html[i] === "'") {
              const quote = html[i]
              i++
              const start = i

              while (i < html.length && html[i] !== quote) {
                i++
              }

              if (i >= html.length) {
                throw new CompilerError(`Unclosed quoted value for attribute "${name}"`, 'parse', { source: html, offset: tagOffset })
              }

              value = html.slice(start, i)
              i++
            } else if (html[i] === '{') {
              i++
              let depth = 1
              const start = i

              while (i < html.length && depth > 0) {
                if (html[i] === '{') depth++
                if (html[i] === '}') depth--
                i++
              }

              if (depth > 0) {
                throw new CompilerError(`Unclosed expression for attribute "${name}"`, 'parse', { source: html, offset: tagOffset })
              }

              const code = html.slice(start, i - 1)
              value = {
                type: 'Expression',
                code: code.trim()
              }
            }
          }

          attrs.push({
            type: 'Attribute',
            name,
            value
          })
        }
      }

      let selfClose = false
      if (html.slice(i, i + 2) === '/>') {
        selfClose = true
        i += 2
      } else {
        i++
      }

      tokens.push({
        type: isClosing ? 'TagClose' : 'TagOpen',
        name: tag,
        attrs,
        isMacro,
        selfClose,
        offset: tagOffset
      })
      continue
    }

    if (html[i] === '{') {
      const end = html.indexOf('}', i)
      if (end !== -1) {
        tokens.push({
          type: 'DynamicText',
          expression: {
            type: 'Expression',
            code: html.slice(i + 1, end).trim()
          }
        })
        i = end + 1
        continue
      }
    }

    const nextTag = html.indexOf('<', i)
    const nextExpr = html.indexOf('{', i)
    const end = [nextTag, nextExpr].filter((x) => x !== -1).sort((a, b) => a - b)[0] ?? html.length

    const text = html.slice(i, end)
    if (text.trim()) {
      tokens.push({ type: 'Text', value: text })
    }

    i = end
  }

  return tokens
}

function parseTokens(tokens: Token[], source: string) {
  const stack: Array<{ parent: Node; name: string; offset: number }> = []
  const root: Node = { type: 'Root', children: [] }
  let current: Node = root

  for (const token of tokens) {
    switch (token.type) {
      case 'TagOpen': {
        const node: Node = {
          type: 'Element',
          tag: token.name,
          props: token.attrs,
          isMacro: token.isMacro,
          children: []
        }

        current.children?.push(node)
        if (!token.selfClose && (token.isMacro || !voidElements.has(token.name.toLowerCase()))) {
          stack.push({ parent: current, name: token.name, offset: token.offset })
          current = node
        }
        break
      }

      case 'TagClose': {
        const opening = stack.pop()
        if (!opening) {
          throw new CompilerError(`Unexpected closing tag </${token.name}>`, 'parse', { source, offset: token.offset })
        }
        if (opening.name !== token.name) {
          throw new CompilerError(`Expected </${opening.name}> but found </${token.name}>`, 'parse', { source, offset: token.offset })
        }
        current = opening.parent
        break
      }

      case 'Text':
        current.children?.push({
          type: 'Text',
          value: token.value
        })
        break

      case 'DynamicText':
        current.children?.push({
          type: 'DynamicText',
          value: token.expression.code
        })
        break
    }
  }

  const unclosed = stack.at(-1)
  if (unclosed) {
    throw new CompilerError(`Unclosed tag <${unclosed.name}>`, 'parse', { source, offset: unclosed.offset })
  }

  return root.children?.length === 1 ? root.children[0] : root
}