<script setup lang="ts">
/* True or false: a known item with one proposition, right or wrong. Two seconds. */
import type { QuizItem } from '~/types/study'
import type { ReelCard } from '~/utils/feed'
import type { ReelResult } from '~/composables/useReels'

const props = defineProps<{ card: ReelCard; item: QuizItem; result?: ReelResult; active: boolean }>()
const emit = defineEmits<{ answer: [saidTrue: boolean] }>()
const { t } = useI18n()

const proposedIsRight = computed(() => props.card.proposed === 0)
const said = computed(() => (props.result ? props.result.picked === 1 : null))

function cls(value: boolean): string {
  if (said.value === null) return 'border-white/20 bg-white/[0.06] hover:bg-white/10 active:scale-95'
  if (value === proposedIsRight.value) return 'border-emerald-400 bg-emerald-500/20'
  return value === said.value ? 'border-rose-400 bg-rose-500/20' : 'border-white/10 opacity-40'
}

// V (vrai) or T (true), F (faux / false)
onKeyStroke(['v', 't', 'f'], (e) => {
  if (!props.active || props.result || e.metaKey || e.ctrlKey) return
  emit('answer', e.key !== 'f')
})
</script>

<template>
  <div class="flex flex-col gap-5">
    <ReelsChips :item="item" :again="card.again" :label="t('reels.trueOrFalse')" icon="i-lucide-split" />
    <p class="text-lg leading-snug text-white/75" lang="fr" dir="ltr">{{ item.q }}</p>
    <blockquote class="rounded-2xl border border-white/15 bg-white/[0.06] p-4 text-xl font-semibold leading-snug" lang="fr" dir="ltr">
      {{ item.options[card.proposed ?? 0] }}
    </blockquote>

    <div class="grid grid-cols-2 gap-3">
      <button type="button" class="flex items-center justify-center gap-2 rounded-xl border px-4 py-4 text-lg font-semibold transition" :class="cls(false)" :disabled="!!result" @click="emit('answer', false)">
        <UIcon name="i-lucide-x" class="size-5" />{{ t('reels.false') }}
      </button>
      <button type="button" class="flex items-center justify-center gap-2 rounded-xl border px-4 py-4 text-lg font-semibold transition" :class="cls(true)" :disabled="!!result" @click="emit('answer', true)">
        <UIcon name="i-lucide-check" class="size-5" />{{ t('reels.true') }}
      </button>
    </div>

    <div v-if="result" class="rounded-xl bg-white/[0.07] p-3.5">
      <p class="flex items-center gap-2 font-semibold" :class="result.right ? 'text-emerald-300' : 'text-rose-300'">
        <UIcon :name="result.right ? 'i-lucide-circle-check' : 'i-lucide-circle-x'" class="size-5" />
        {{ result.right ? t('reels.right') : t('reels.wrong') }}
      </p>
      <p v-if="!proposedIsRight" class="mt-2 text-sm">
        <span class="block text-xs font-medium uppercase tracking-wide text-white/50">{{ t('quiz.rightAnswer') }}</span>
        <span class="font-semibold text-emerald-200" lang="fr" dir="ltr">{{ item.options[0] }}</span>
      </p>
      <p class="mt-1.5 line-clamp-3 text-sm leading-relaxed text-white/75" lang="fr" dir="ltr">{{ item.explain }}</p>
    </div>
  </div>
</template>
