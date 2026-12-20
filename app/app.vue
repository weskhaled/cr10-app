<script setup lang="ts">
import { ar, en, fr } from '@nuxt/ui/locale'

const { locale, dir } = useLocaleUi()
const UI_LOCALES = { ar, en, fr }

// install-to-home-screen metadata (manifest, icons, theme colour) is in nuxt.config.ts
useHead({ htmlAttrs: { lang: locale, dir } })
</script>

<template>
  <UApp :locale="UI_LOCALES[locale as keyof typeof UI_LOCALES]">
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
