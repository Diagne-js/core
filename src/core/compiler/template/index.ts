import { htmlToAst } from './parseToAst.js'
import { toJs } from './transformToJs.js'

export const compileTemplate = (template: string) => {
  const ast = htmlToAst(template)
  const js = toJs(ast)

  return js
}
