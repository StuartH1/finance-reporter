import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:8000',
    },
  },
  test: {
    // Playwright specs in e2e/ are run with "npm run test:e2e", not vitest.
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
})
