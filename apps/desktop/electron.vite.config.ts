import { resolve } from 'path';
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  main: {
    plugins: [
      externalizeDepsPlugin({
        exclude: ['@ghostbrain/shared-types', '@ghostbrain/core']
      })
    ],
    build: {
      rollupOptions: {
        input: {
          index: resolve('src/main/index.ts'),
          'workers/rag-worker': resolve('src/main/workers/rag-worker.js')
        },
        external: ['better-sqlite3-multiple-ciphers', 'sqlite-vec']
      }
    }
  },
  preload: {
    build: { rollupOptions: { output: { format: 'cjs', entryFileNames: 'index.cjs' } } },
    plugins: [
      externalizeDepsPlugin({
        exclude: ['@ghostbrain/shared-types']
      })
    ]
  },
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src'),
        '@shared': resolve('../../packages/shared-types/src')
      }
    },
    plugins: [react()]
  }
});
