import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
  build: {
    // The deployed bundle is the only copy of this code most people will ever
    // open, and without maps it is one minified line. These are projects whose
    // whole argument is that the work should be readable, so they ship the maps
    // that make it readable in a browser as well as on GitHub.
    sourcemap: true,
  },
})
