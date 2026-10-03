import { compile } from './compiler'

export const runDi = (code: string): string => {
  return compile(code, {
   runtimeModule: 'dimono',
  })
}

export const dimono = () => {
    return {
    name: 'Dijs', // Required: Must follow vite-plugin- prefix naming convention
  enforce: 'pre' as const,
    
    // Hook called when Vite config is resolved
    configResolved(config: any) {
      console.log('Vite project root:', config.root);
    },

    // Hook used to transform individual file contents
    transform(code: string, id: string) {
      // 'id' represents the file path currently being processed
      if (id.split('?')[0].endsWith('.di')) {
        return {
          code: runDi(code),
           
          map: null // provide source map if available
        };
      }
    }
}
 }

 export {newState} from './reactivity'
 export {els, render} from './rendering'
 export { createRouter, createRouteMatcher, isPathActive, normalizePath, RouterError } from './router/index.js'
 export type {
   ActiveRoute,
   RouterErrorCode,
   RouterErrorOptions,
   RouteComponent,
   RouteLoader,
   RouteMatch,
   RouteModule,
   RouteParams,
   RouterOptions
 } from './router/index.js'
 export { CompilerError } from './compiler/errors.js'
 export type { CompilerErrorOptions, CompilerErrorStage } from './compiler/errors.js'