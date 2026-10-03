import { htmlToAst } from './parseToAst.js'
import { toJs } from './transformToJs.js'
import { CompilerError } from '../errors.js'

export const compileTemplate = (template: string) => {
  let ast
  try {
    ast = htmlToAst(template)
  } catch (error) {
    if (error instanceof CompilerError) throw error
    throw new CompilerError(`Template parsing failed: ${errorMessage(error)}`, 'parse', { cause: error })
  }

  try {
    return toJs(ast)
  } catch (error) {
    if (error instanceof CompilerError) throw error
    throw new CompilerError(`Template transformation failed: ${errorMessage(error)}`, 'transform', { cause: error })
  }
}

const errorMessage = (error: unknown): string => error instanceof Error ? error.message : String(error)
