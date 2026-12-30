import { fileURLToPath, URL } from 'node:url'

import babel from '@rolldown/plugin-babel'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const DEVELOPMENT_PORT = 5_180

export default defineConfig({
  // Served under `/admin/` on the domain of the app, whose passkeys and API it uses.
  base: '/admin/',
  // The React Compiler memoizes the components, as in the app
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  resolve: {
    alias: [{ find: /^@\//u, replacement: `${fileURLToPath(new URL('src', import.meta.url))}/` }],
  },
  server: {
    port: DEVELOPMENT_PORT,
    // As the proxy of `deploy/staging` does: the API is on the same origin, under `/api`.
    proxy: {
      '/api': {
        // eslint-disable-next-line unicorn/string-content -- The development API serves HTTP, on this computer
        target: 'http://localhost:10000',
        rewrite: (path) => {
          return path.replace(/^\/api/u, '')
        },
      },
    },
    strictPort: true,
  },
  test: {
    name: 'admin',
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    // cspell:words unstub
    unstubGlobals: true,
  },
})
