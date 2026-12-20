<script setup lang="ts">
/* Three small bars that move while audio plays (still when motion is reduced). */
defineProps<{ on: boolean }>()
</script>

<template>
  <span class="inline-flex h-3.5 items-end gap-0.5" :class="{ 'eq-on': on }" aria-hidden="true">
    <span v-for="i in 3" :key="i" class="eq-bar h-full w-0.75 rounded-full bg-current" />
  </span>
</template>
