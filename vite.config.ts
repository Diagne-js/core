import { defineConfig } from 'vite';
import {dimono} from "./src/core"
import tailwindcss from '@tailwindcss/vite';
import dts from 'vite-plugin-dts';
import path from 'node:path';
 


export default defineConfig({
  plugins: [
    dimono(),
    tailwindcss(),
    dts({ 
      insertTypesEntry: true,
      exclude: ['src/test/**/*', 'src/**/*.test.ts', 'src/**/*.spec.ts']
     })
  ],
   build: {
    lib: {
      // Defines the entry point for your shipping package
      entry: path.resolve(import.meta.dirname, 'src/core/index.ts'),
      name: 'dimono',
      fileName: (format) => `dimono.${format}.js`,
      formats: ['es', 'umd'] // Exports both modern ES modules and universally compatible UMD
    },
}
});