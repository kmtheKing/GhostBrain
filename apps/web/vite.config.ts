import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import fs from 'node:fs';

const STATIC_ROUTES = [
  'why-ghostbrain',
  'use-cases',
  'how-it-works',
  'docs',
  'hardware',
  'security',
  'download',
  'quickstart',
  'privacy',
  'terms',
  'refunds',
  'claim',
  'remote',
];

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'copy-static-route-entrypoints',
      closeBundle() {
        const distDir = path.resolve(__dirname, 'dist');
        const indexHtml = path.join(distDir, 'index.html');
        if (fs.existsSync(indexHtml)) {
          for (const route of STATIC_ROUTES) {
            const routeDir = path.join(distDir, route);
            fs.mkdirSync(routeDir, { recursive: true });
            fs.copyFileSync(indexHtml, path.join(routeDir, 'index.html'));
          }
        }
      },
    },
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    host: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
});
