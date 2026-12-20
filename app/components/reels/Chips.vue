<script setup lang="ts">
/* The small labels above a reel: comes back, situation, theme, draft answer. */
import type { QuizItem } from '~/types/study'

defineProps<{ item: QuizItem; again?: boolean; label?: string; icon?: string }>()
const { t } = useI18n()
</script>

<template>
  <div class="flex flex-wrap items-center gap-1.5 text-xs">
    <span v-if="label" class="inline-flex items-center gap-1 rounded-full bg-amber-300 px-2.5 py-1 font-semibold text-amber-950">
      <UIcon v-if="icon" :name="icon" class="size-3.5" />{{ label }}
    </span>
    <span v-if="again" class="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 font-medium">
      <UIcon name="i-lucide-rotate-ccw" class="size-3.5" />{{ t('reels.again') }}
    </span>
    <span v-if="item.sit" class="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-1 font-medium text-amber-200">
      <UIcon name="i-lucide-users" class="size-3.5" />{{ t('quiz.situation') }}
    </span>
    <span class="max-w-full truncate rounded-full bg-white/10 px-2.5 py-1 text-white/80" lang="fr">{{ themeLabel(trackOf(item), item.theme) }}</span>
    <span v-if="item.source === 'official-cr' && !item.verified" class="inline-flex items-center gap-1 rounded-full border border-white/20 px-2 py-0.5 text-white/60">
      <UIcon name="i-lucide-file-pen-line" class="size-3" />{{ t('quiz.draft') }}
    </span>
  </div>
</template>
