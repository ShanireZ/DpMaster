import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

import { localePlugin } from './i18n/plugin.ts'
import { VITE_BASELINE_TARGETS } from './baseline-targets.ts'
import { woff2OnlyFonts } from './woff2-fonts.ts'

// https://vite.dev/config/
export default defineConfig(() => {
  return {
    plugins: [localePlugin(), woff2OnlyFonts(), react()],
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
    build: {
      target: VITE_BASELINE_TARGETS,
      manifest: true,
      chunkSizeWarningLimit: 760,
    },
    server: {
      port: 5173,
      host: true,
    },
  }
})
