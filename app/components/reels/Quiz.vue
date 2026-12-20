<script setup lang="ts">
/* Reel quiz: tap an answer, see right away if it's right and why.
   After the answer the other wrong options fold away to make room. */
import type { QuizItem } from '~/types/study'
import type { ReelCard } from '~/utils/feed'
import type { ReelResult } from '~/composables/useReels'

const props = defineProps<{ card: ReelCard; item: QuizItem; result?: ReelResult; active: boolean }>()
const emit = defineEmits<{ pick: [optionIndex: number] }>()
const { t } = useI18n()

const KEYS = ['A', 'B', 'C', 'D']
const order = computed(() => stableShuffle(props.item.options.map((_, i) => i), props.card.key)) // order[pos] = index in options
const noVoice = ref(false)

function state(opt: number): 'idle' | 'right' | 'wrong' | 'hidden' {
  if (!props.result) return 'idle'
  if (opt === 0) return 'right'
  return opt === props.result.picked ? 'wrong' : 'hidden'
}
const OPTION = {
  idle: 'border-white/15 bg-white/[0.06] hover:bg-white/10 active:scale-[0.98]',
  right: 'border-emerald-400 bg-emerald-500/20 text-emerald-50',
  wrong: 'border-rose-400 bg-rose-500/20 text-rose-50',
  hidden: '',
}

function listen() {
  if (props.item.say && !speakFrench(props.item.say)) noVoice.value = true
}

onKeyStroke(['1', '2', '3', '4', 'a', 'b', 'c', 'd'], (e) => {
  if (!props.active || props.result || e.metaKey || e.ctrlKey) return
  const k = e.key.toLowerCase()
  const pos = '1234'.includes(k) ? Number(k) - 1 : 'abcd'.indexOf(k)
  if (order.value[pos] != null) emit('pick', order.value[pos]!)
})
</script>

<template>
  <div class="flex flex-col gap-5">
    <ReelsChips :item="item" :again="card.again" />

    <p class="text-[1.3rem] font-semibold leading-snug sm:text-2xl" lang="fr" dir="ltr">{{ item.q }}</p>

    <!-- trusted inline SVG from the local bank -->
    <div v-if="item.img" class="flex justify-center rounded-xl bg-white p-3" v-html="item.img" />

    <div v-if="item.say" class="flex flex-wrap items-center gap-3">
      <button type="button" class="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 font-semibold text-navy-950 active:scale-95" @click="listen">
        <UIcon name="i-lucide-volume-2" class="size-5" />{{ t('reels.listen') }}
      </button>
      <p v-if="noVoice" class="text-sm italic text-white/70" lang="fr" dir="ltr">« {{ item.say }} »</p>
    </div>

    <div class="grid gap-2.5" lang="fr" dir="ltr" role="radiogroup" :aria-label="item.q">
      <template v-for="(opt, pos) in order" :key="opt">
        <button
          v-if="state(opt) !== 'hidden'"
          type="button"
          role="radio"
          :aria-checked="result?.picked === opt"
          :disabled="!!result"
          class="flex min-h-13 w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-start text-[15px] leading-snug transition disabled:cursor-default"
          :class="OPTION[state(opt)]"
          @click="emit('pick', opt)"
        >
          <span class="grid size-7 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-bold">
            <UIcon v-if="state(opt) === 'right'" name="i-lucide-check" class="size-4" />
            <UIcon v-else-if="state(opt) === 'wrong'" name="i-lucide-x" class="size-4" />
            <template v-else>{{ KEYS[pos] }}</template>
          </span>
          <span class="flex-1">{{ item.options[opt] }}</span>
        </button>
      </template>
    </div>

    <div v-if="result" class="rounded-xl bg-white/[0.07] p-3.5">
      <p class="flex items-center gap-2 font-semibold" :class="result.right ? 'text-emerald-300' : 'text-rose-300'">
        <UIcon :name="result.right ? 'i-lucide-circle-check' : 'i-lucide-circle-x'" class="size-5" />
        {{ result.right ? t('reels.right') : t('reels.wrong') }}
      </p>
      <p class="mt-1.5 text-sm leading-relaxed text-white/80" lang="fr" dir="ltr">{{ item.explain }}</p>
      <p v-if="item.say" class="mt-1.5 text-sm italic text-white/60" lang="fr" dir="ltr">« {{ item.say }} »</p>
    </div>
  </div>
</template>
