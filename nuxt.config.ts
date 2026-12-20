// https://nuxt.com/docs/api/configuration/nuxt-config
import { defineNuxtModule } from 'nuxt/kit'

// Install-to-home-screen links, written into the static HTML so browsers see them
// before the app starts. Prefixed with the base URL: GitHub Pages serves the app
// under /cr10-app/ (NUXT_APP_BASE_URL), which Nuxt resolves into app.baseURL.
const installLinks = defineNuxtModule({
  setup(_, nuxt) {
    const base = nuxt.options.app.baseURL
    nuxt.options.app.head.link = [
      ...(nuxt.options.app.head.link ?? []),
      { rel: 'manifest', href: `${base}manifest.webmanifest` },
      { rel: 'icon', href: `${base}favicon.ico`, sizes: '32x32' },
      { rel: 'icon', href: `${base}icons/icon-192.png`, type: 'image/png', sizes: '192x192' },
      { rel: 'apple-touch-icon', href: `${base}icons/apple-touch-icon.png` },
    ]
  },
})

export default defineNuxtConfig({
  modules: ['@nuxt/ui', '@vueuse/nuxt', '@nuxtjs/i18n', installLinks],
  // all state lives in the browser (localStorage) → client-only app, static output
  ssr: false,
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      title: 'Objectif 10 ans',
      // install-to-home-screen metadata (manifest and icon links: installLinks above)
      meta: [
        { name: 'description', content: 'Daily prep for the carte de résident: civic exam + French B1.' },
        { name: 'theme-color', content: '#000091' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-title', content: 'Objectif 10 ans' },
      ],
    },
  },
  // shown in Settings → About
  runtimeConfig: {
    public: { buildDate: new Date().toISOString().slice(0, 10) },
  },
  // dynamic routes the crawler can't find: give them a real page (200, cacheable offline)
  nitro: {
    prerender: { routes: ['/session/civic', '/session/french', '/exam/run'] },
  },
  // interface in English, French or Arabic (right-to-left); exam content stays in French
  i18n: {
    strategy: 'no_prefix',
    vueI18n: './i18n.config.ts', // plural rules (fr, ar)
    defaultLocale: 'en',
    locales: [
      { code: 'en', language: 'en-GB', name: 'English', dir: 'ltr', file: 'en.json' },
      { code: 'fr', language: 'fr-FR', name: 'Français', dir: 'ltr', file: 'fr.json' },
      { code: 'ar', language: 'ar', name: 'العربية', dir: 'rtl', file: 'ar.json' },
    ],
    detectBrowserLanguage: { useCookie: true, cookieKey: 'cr10_lang', redirectOn: 'root', fallbackLocale: 'en' },
  },
  ui: {
    fonts: false, // no external font download — works offline
  },
  // light "exam paper" look by default; the header has a light / dark switch
  colorMode: {
    preference: 'light',
    fallback: 'light',
  },
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
})
