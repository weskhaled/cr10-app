<script setup lang="ts" generic="T extends string | number">
/* A row of mutually exclusive choices (theme, text size, minutes, speed…),
   announced as a radio group. `inverted` is for dark navy backgrounds. */
defineProps<{ items: { label: string; value: T; icon?: string }[]; label: string; inverted?: boolean; block?: boolean }>()
const model = defineModel<T>({ required: true })
</script>

<template>
  <div
    role="radiogroup"
    :aria-label="label"
    class="inline-flex gap-1 rounded-lg p-1"
    :class="[inverted ? 'bg-white/10' : 'bg-elevated', block ? 'flex w-full' : '']"
  >
    <button
      v-for="item in items"
      :key="item.value"
      type="button"
      role="radio"
      :aria-checked="model === item.value"
      class="inline-flex min-h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-primary"
      :class="[
        block ? 'flex-1' : '',
        model === item.value
          ? inverted ? 'bg-white text-navy-950' : 'bg-default text-highlighted shadow-sm ring-1 ring-default'
          : inverted ? 'text-white/70 hover:text-white' : 'text-muted hover:text-highlighted',
      ]"
      @click="model = item.value"
    >
      <UIcon v-if="item.icon" :name="item.icon" class="size-4 shrink-0" />
      <span class="tabular">{{ item.label }}</span>
    </button>
  </div>
</template>
