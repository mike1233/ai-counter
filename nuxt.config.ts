export default defineNuxtConfig({
  modules: ['@nuxt/ui'],
  css: ['~/assets/css/main.css'],
  ssr: false,
  devtools: { enabled: true },
  compatibilityDate: '2026-12-01',
  app: {
    head: { title: 'AI-teller' }
  }
})
