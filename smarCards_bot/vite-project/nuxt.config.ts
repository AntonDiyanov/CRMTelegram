// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  // Mini App is a static site served by tgcloud: no Node server, no SSR.

  modules: ['@nuxt/eslint', '@nuxt/ui'],
  ssr: false,

  devtools: {
    enabled: process.env.NODE_ENV !== 'production'
  },

  app: {
    head: {
      script: [{ src: 'https://telegram.org/js/telegram-web-app.js' }]
    }
  },

  css: ['~/assets/css/main.css'],

  ui: {
    eslint: {
      rules: {
        'no-unknown-classes': 'error',
        'no-conflicting-classes': 'error',
        'no-palette-colors': 'error'
      },
      ignore: ['^crm-']
    }
  },

  compatibilityDate: '2026-06-30',

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  }
})
