<!-- Study and exam screens: no navigation, nothing between you and the question.
     `definePageMeta({ wide: true })` widens the column on large screens. -->
<script setup lang="ts">
const route = useRoute()
</script>

<template>
  <UMain>
    <UContainer class="max-w-3xl py-4 sm:py-6" :class="route.meta.wide ? 'lg:max-w-5xl' : ''">
      <slot />
    </UContainer>
  </UMain>
</template>
