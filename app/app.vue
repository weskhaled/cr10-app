<script setup lang="ts">
import { ar, en, fr } from '@nuxt/ui/locale'

const { locale, dir } = useLocaleUi()
const UI_LOCALES = { ar, en, fr }

// install-to-home-screen metadata (manifest, icons, theme colour) is in nuxt.config.ts
useHead({ htmlAttrs: { lang: locale, dir } })

// text size from Settings: sizes are in rem, so the root size scales the whole interface
const { settings } = useStudy()
const ROOT_SIZE = { normal: '', large: '112.5%', larger: '125%' }
watchEffect(() => {
  document.documentElement.style.fontSize = ROOT_SIZE[settings.value.textSize] ?? ''
})
</script>

<template>
  <UApp :locale="UI_LOCALES[locale as keyof typeof UI_LOCALES]">
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
