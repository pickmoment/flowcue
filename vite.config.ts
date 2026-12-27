import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { offlineWorker } from './build/offlineWorker'
import { bundleReport } from './build/bundleReport'

export default defineConfig({
  base: './',
  plugins: [react(), bundleReport(), offlineWorker()],
  build: {
    rollupOptions: {
      onwarn(warning, warn) {
        if (warning.code === 'CIRCULAR_DEPENDENCY') throw new Error(warning.message)
        warn(warning)
      },
      output: {
        manualChunks(id) {
          if (/[/\\]node_modules[/\\](react|react-dom|scheduler)[/\\]/.test(id)) return 'react'
        },
      },
    },
  },
})
