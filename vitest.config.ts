import { defineConfig } from 'vitest/config'

// Tests voor de pure logica in app/utils (geen Vue/Nuxt nodig)
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node'
  }
})
