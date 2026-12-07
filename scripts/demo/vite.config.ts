import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// Bundles scripts/demo/shim.ts into one classic script for the demo build.
export default defineConfig({
  resolve: { alias: { '~': fileURLToPath(new URL('../../src', import.meta.url)) } },
  build: {
    outDir: 'dist/demo-shim',
    emptyOutDir: true,
    lib: {
      entry: fileURLToPath(new URL('shim.ts', import.meta.url)),
      formats: ['iife'],
      name: 'BrightonDemo',
      fileName: () => 'shim.js',
    },
    target: 'es2020',
  },
});
