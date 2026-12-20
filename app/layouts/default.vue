<script setup lang="ts">
/* App shell: header with the brand and the main navigation (desktop), a tab
   bar under the thumb (phone). Pages that set `definePageMeta({ wide: true })`
   get a wider column for their two-column layout. */
const { t, setLocale } = useI18n()
const { locale } = useLocaleUi()
const route = useRoute()
const actionBars = useActionBars()

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
  { code: 'ar', label: 'العربية' },
] as const

const languageItems = computed(() =>
  LANGUAGES.map((l) => ({
    label: l.label,
    type: 'checkbox' as const,
    checked: locale.value === l.code,
    onSelect: () => setLocale(l.code),
  })))

// phone tab bar: the daily ones (the level check is on Today and in the desktop menu)
const links = computed(() => [
  { label: t('nav.today'), to: '/', icon: 'i-lucide-house', short: t('nav.todayShort') },
  { label: t('nav.reels'), to: '/reels', icon: 'i-lucide-smartphone', short: t('nav.reels') },
  { label: t('nav.exam'), to: '/exam', icon: 'i-lucide-clipboard-check', short: t('nav.examShort') },
  { label: t('nav.official'), to: '/official', icon: 'i-lucide-landmark', short: t('nav.officialShort') },
  { label: t('nav.listen'), to: '/listen', icon: 'i-lucide-headphones', short: t('nav.listen') },
])
// short labels, so the brand keeps its room in the header
const desktopLinks = computed(() => [
  ...links.value.map((l) => ({ label: l.to === '/exam' ? l.label : l.short, to: l.to, icon: l.icon })),
  { label: t('nav.levelShort'), to: '/level', icon: 'i-lucide-gauge' },
  { label: t('nav.settings'), to: '/settings', icon: 'i-lucide-settings' },
])

const isActive = (to: string) => (to === '/' ? route.path === '/' : route.path.startsWith(to))
const width = computed(() => (route.meta.wide ? 'max-w-5xl' : 'max-w-3xl'))
</script>

<template>
  <div>
    <UHeader to="/" :toggle="false" :ui="{ root: 'bg-default/90', container: 'max-w-5xl' }">
      <template #title>
        <span class="flex items-center gap-2.5">
          <span class="grid size-8 place-items-center rounded-md bg-primary text-sm font-bold text-inverted" aria-hidden="true">10</span>
          <span class="leading-tight">
            <span class="block text-base font-semibold text-highlighted">Objectif 10 ans</span>
            <span class="block text-xs font-normal text-muted lg:hidden xl:block">{{ t('brand.tagline') }}</span>
          </span>
        </span>
      </template>

      <!-- icons only when there's room for them next to the labels -->
      <UNavigationMenu :items="desktopLinks" :ui="{ link: 'text-sm', linkLeadingIcon: 'hidden xl:inline-flex' }" />

      <template #right>
        <UDropdownMenu :items="languageItems">
          <UButton icon="i-lucide-languages" color="neutral" variant="ghost" :aria-label="t('nav.language')">
            <span class="uppercase">{{ locale }}</span>
          </UButton>
        </UDropdownMenu>
        <UColorModeButton />
        <UButton to="/settings" icon="i-lucide-settings" color="neutral" variant="ghost" class="lg:hidden" :aria-label="t('nav.settings')" />
      </template>
    </UHeader>

    <UMain>
      <UContainer class="py-6 pb-28 lg:pb-12" :class="width">
        <slot />
      </UContainer>
    </UMain>

    <!-- phone: tab bar under the thumb; a page's own bottom bar replaces it -->
    <nav
      v-if="!actionBars"
      class="fixed inset-x-0 bottom-0 z-30 border-t border-default bg-default/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      :aria-label="t('nav.main')"
    >
      <ul class="mx-auto grid max-w-lg grid-cols-5">
        <li v-for="l in links" :key="l.to">
          <NuxtLink
            :to="l.to"
            class="relative flex flex-col items-center gap-0.5 px-1 pb-2 pt-2.5 text-[11px] font-medium transition"
            :class="isActive(l.to) ? 'text-primary' : 'text-muted hover:text-default'"
            :aria-current="isActive(l.to) ? 'page' : undefined"
          >
            <span v-if="isActive(l.to)" class="absolute inset-x-5 top-0 h-0.5 rounded-full bg-primary" />
            <UIcon :name="l.icon" class="size-5" />
            <span class="max-w-full truncate">{{ l.short }}</span>
          </NuxtLink>
        </li>
      </ul>
    </nav>
  </div>
</template>
