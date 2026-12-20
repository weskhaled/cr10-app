<script setup lang="ts">
/* Page title block shared by the pages: kicker line, title, short intro,
   an optional back link, and a slot for actions on the side. */
defineProps<{ title: string; kicker?: string; intro?: string; back?: string; backLabel?: string }>()
</script>

<template>
  <header class="flex items-start gap-2">
    <UButton
      v-if="back"
      :to="back"
      icon="i-lucide-arrow-left"
      variant="ghost"
      color="neutral"
      class="-ms-2 mt-1"
      :aria-label="backLabel"
      :ui="{ leadingIcon: 'rtl:-scale-x-100' }"
    />
    <div class="min-w-0 flex-1">
      <p v-if="kicker" class="text-sm font-medium text-primary">{{ kicker }}</p>
      <h1 class="text-2xl font-bold text-highlighted sm:text-3xl">{{ title }}</h1>
      <p v-if="intro" class="mt-1 max-w-2xl text-sm text-muted">{{ intro }}</p>
    </div>
    <slot />
  </header>
</template>
