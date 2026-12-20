<script setup lang="ts">
/* "Did you know?": a new item, answer first. Its quiz comes a few cards later. */
import type { QuizItem } from '~/types/study'

defineProps<{ item: QuizItem }>()
const { t } = useI18n()
</script>

<template>
  <div class="flex flex-col gap-4">
    <ReelsChips :item="item" :label="t('reels.didYouKnow')" icon="i-lucide-lightbulb" />
    <p class="text-base leading-snug text-white/70" lang="fr" dir="ltr">{{ item.q }}</p>
    <p class="text-2xl font-bold leading-snug text-white sm:text-[1.7rem]" lang="fr" dir="ltr">{{ item.options[0] }}</p>
    <div v-if="item.img" class="flex justify-center rounded-xl bg-white p-3" v-html="item.img" />
    <p class="text-[15px] leading-relaxed text-white/85" lang="fr" dir="ltr">{{ item.explain }}</p>
    <p class="flex items-center gap-1.5 text-xs text-white/50">
      <UIcon name="i-lucide-timer" class="size-4" />{{ t('reels.quizSoon') }}
    </p>
  </div>
</template>
