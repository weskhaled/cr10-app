<script setup lang="ts">
import { ar, en, fr } from '@nuxt/ui/locale'

const { locale, dir } = useLocaleUi()
const UI_LOCALES = { ar, en, fr }

// install-to-home-screen metadata, prefixed with the base URL (GitHub Pages sub-path)
const base = useRuntimeConfig().app.baseURL
useHead({
  htmlAttrs: { lang: locale, dir },
  link: [
    { rel: 'manifest', href: `${base}manifest.webmanifest` },
    { rel: 'apple-touch-icon', href: `${base}icons/apple-touch-icon.png` },
  ],
  meta: [
    { name: 'theme-color', content: '#000091' },
    { name: 'apple-mobile-web-app-capable', content: 'yes' },
    { name: 'apple-mobile-web-app-title', content: 'Objectif 10 ans' },
  ],
})
</script>

<template>
  <UApp :locale="UI_LOCALES[locale as keyof typeof UI_LOCALES]">
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
