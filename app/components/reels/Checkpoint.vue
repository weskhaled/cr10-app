<script setup lang="ts">
/* Every 10 cards a checkpoint, at 40 the goal: how it's going and what to remember. */
const props = defineProps<{
  goal?: boolean
  cards: number
  stats: { answered: number; right: number; best: number; missed: string[] }
}>()
const { t } = useI18n()

const pct = computed(() => (props.stats.answered ? Math.round((props.stats.right / props.stats.answered) * 100) : 0))
const remember = computed(() => props.stats.missed.slice(-3).reverse().flatMap((id) => itemById(id) ?? []))
</script>

<template>
  <div class="flex flex-col items-center gap-5 text-center">
    <span class="grid size-16 place-items-center rounded-full" :class="goal ? 'bg-amber-300 text-amber-950' : 'bg-white/10'">
      <UIcon :name="goal ? 'i-lucide-trophy' : 'i-lucide-flag'" class="size-8" />
    </span>
    <div>
      <p class="text-2xl font-bold">{{ goal ? t('reels.goalTitle') : t('reels.checkpoint') }}</p>
      <p class="mt-1 text-sm text-white/70">{{ goal ? t('reels.goalText', { n: cards }) : t('reels.checkpointText', { n: cards }) }}</p>
    </div>

    <div class="grid w-full grid-cols-3 gap-2">
      <div class="rounded-xl bg-white/[0.07] p-3"><p class="text-2xl font-bold tabular">{{ stats.answered }}</p><p class="text-xs text-white/60">{{ t('reels.answered') }}</p></div>
      <div class="rounded-xl bg-white/[0.07] p-3"><p class="text-2xl font-bold tabular" dir="ltr">{{ pct }}%</p><p class="text-xs text-white/60">{{ t('reels.rightPct') }}</p></div>
      <div class="rounded-xl bg-white/[0.07] p-3"><p class="text-2xl font-bold tabular" dir="ltr">×{{ stats.best }}</p><p class="text-xs text-white/60">{{ t('reels.bestCombo') }}</p></div>
    </div>

    <div v-if="remember.length" class="w-full space-y-2 text-start">
      <p class="text-xs font-semibold uppercase tracking-wide text-white/50">{{ t('session.toRemember') }}</p>
      <div v-for="m in remember" :key="m.id" class="rounded-xl bg-white/[0.07] p-3 text-sm" lang="fr" dir="ltr">
        <p class="line-clamp-2 text-white/70">{{ m.q }}</p>
        <p class="mt-1 flex items-start gap-1.5 font-semibold text-emerald-200"><UIcon name="i-lucide-check" class="mt-0.5 size-4 shrink-0" />{{ m.options[0] }}</p>
      </div>
    </div>

    <div v-if="goal" class="flex w-full flex-col gap-2">
      <NuxtLink to="/" class="flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 font-semibold text-navy-950 active:scale-[0.98]">
        <UIcon name="i-lucide-house" class="size-5" />{{ t('common.backToToday') }}
      </NuxtLink>
      <p class="text-xs text-white/50">{{ t('reels.keepGoing') }}</p>
    </div>
  </div>
</template>
