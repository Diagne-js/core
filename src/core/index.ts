import { compile } from './compiler'

export const runDi = (code: string): string => {
  return compile(code)
}