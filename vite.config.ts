import { defineConfig } from 'vite';
import {runDi} from "./src/core/index"
import tailwindcss from '@tailwindcss/vite';

 const dijs = () => {
    return {
    name: 'Dijs', // Required: Must follow vite-plugin- prefix naming convention
    
    // Hook called when Vite config is resolved
    configResolved(resolvedConfig: any) {
      console.log('Vite project root:', resolvedConfig.root);
    },

    // Hook used to transform individual file contents
    transform(code: string, id: string) {
      // 'id' represents the file path currently being processed
      if (id.endsWith('.di')) {
        return {
          code: runDi(code),
           
          map: null // provide source map if available
        };
      }
    }
}
 }


export default defineConfig({
  plugins: [
    dijs(),
    tailwindcss()
  ],
   build: {
    // This disables minification for your JavaScript code
    minify: false
  }
});