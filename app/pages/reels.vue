<script setup lang="ts">
/* Reels: short full-screen cards you swipe up — for the commute, or instead
   of a video app. Quizzes, "did you know?" facts, true / false, a checkpoint
   every 10 cards, a goal at 40; missed items come back a few cards later. */
definePageMeta({ layout: false })
useHead({ meta: [{ name: 'theme-color', content: '#000029' }] })

const { t } = useI18n()
const reels = useReels()
const { source, sound, feed, results, stats, playing } = reels

const SOURCES = computed(() => (['civic', 'french', 'mix'] as const).map((value) => ({ value, label: t(`reels.source.${value}`) })))

// which card is on screen, from the scroll position
const scroller = useTemplateRef<HTMLElement>('scroller')
const { height } = useElementSize(scroller)
const { y } = useScroll(scroller)
const active = computed(() => (height.value ? Math.round(y.value / height.value) : 0))
const swiped = ref(false)

watch(active, (now, before = 0) => {
  reels.fill(now)
  if (now > 0) swiped.value = true
  // a quiz passed without an answer comes back later
  for (let k = before; k < now; k++) reels.skipped(feed.value[k]!, k)
  reels.stop()
  const card = feed.value[now]
  if (sound.value && card?.kind === 'fact' && reels.hasClip(card.id)) reels.play(card.id!)
})
watch(source, () => {
  scroller.value?.scrollTo({ top: 0, behavior: 'instant' })
  swiped.value = false
})

const current = computed(() => feed.value[active.value])
const currentItem = computed(() => (current.value?.id ? itemById(current.value.id) : undefined))
const done = computed(() => {
  const c = current.value
  return !!c && (c.kind === 'fact' || c.kind === 'checkpoint' || c.kind === 'goal' || !!results.value[c.key])
})
// the clip reads the answer: offered once it's no longer a test
const canListen = computed(() => done.value && reels.hasClip(current.value?.id))
const fiche = computed(() => (done.value ? currentItem.value?.ref : undefined))
const progress = computed(() => Math.min(active.value, REELS.goal) / REELS.goal)

function go(delta: number) {
  scroller.value?.scrollBy({ top: delta * height.value, behavior: 'smooth' })
}
function toggleListen() {
  const id = current.value?.id
  if (!id) return
  if (playing.value === id) reels.stop()
  else reels.play(id)
}

onKeyStroke(['ArrowDown', 'j', 'PageDown'], (e) => { e.preventDefault(); go(1) })
onKeyStroke(['ArrowUp', 'k', 'PageUp'], (e) => { e.preventDefault(); go(-1) })
onKeyStroke('Enter', () => done.value && go(1))
</script>

<template>
  <div class="fixed inset-0 bg-navy-950 text-white">
    <!-- top: close, source, combo, sound, progress to the goal -->
    <div class="pointer-events-none absolute inset-x-0 top-0 z-20 bg-linear-to-b from-navy-950 via-navy-950/85 to-transparent pb-6 pt-[env(safe-area-inset-top)]">
      <div class="pointer-events-auto mx-auto flex max-w-md items-center gap-2 px-3 pt-2">
        <NuxtLink to="/" class="grid size-10 shrink-0 place-items-center rounded-full hover:bg-white/10" :aria-label="t('reels.close')">
          <UIcon name="i-lucide-x" class="size-6" />
        </NuxtLink>
        <div class="flex min-w-0 rounded-full bg-white/10 p-0.5 text-sm" role="radiogroup" :aria-label="t('reels.sourceLabel')">
          <button
            v-for="s in SOURCES"
            :key="s.value"
            type="button"
            role="radio"
            :aria-checked="source === s.value"
            class="truncate rounded-full px-3 py-1.5 font-medium transition"
            :class="source === s.value ? 'bg-white text-navy-950' : 'text-white/75 hover:text-white'"
            @click="source = s.value"
          >
            {{ s.label }}
          </button>
        </div>
        <span
          v-if="stats.combo >= 2"
          class="ms-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-300 px-2.5 py-1 text-sm font-bold text-amber-950 tabular"
          :aria-label="t('reels.combo', { n: stats.combo })"
        >
          <UIcon name="i-lucide-flame" class="size-4" /><span dir="ltr">×{{ stats.combo }}</span>
        </span>
        <button
          type="button"
          class="grid size-10 shrink-0 place-items-center rounded-full hover:bg-white/10"
          :class="stats.combo >= 2 ? '' : 'ms-auto'"
          :aria-pressed="sound"
          :aria-label="sound ? t('reels.soundOn') : t('reels.soundOff')"
          :title="sound ? t('reels.soundOn') : t('reels.soundOff')"
          @click="sound = !sound; reels.stop()"
        >
          <UIcon :name="sound ? 'i-lucide-volume-2' : 'i-lucide-volume-x'" class="size-5" />
        </button>
      </div>
      <div class="mx-auto mt-2 flex max-w-md items-center gap-2 px-4 text-xs text-white/60">
        <div class="h-1 flex-1 overflow-hidden rounded-full bg-white/15">
          <div class="h-1 rounded-full bg-white transition-all" :style="{ width: `${progress * 100}%` }" />
        </div>
        <span class="tabular" dir="ltr">{{ Math.min(active, REELS.goal) }} / {{ REELS.goal }}</span>
      </div>
    </div>

    <!-- the feed: one card per screen -->
    <div
      ref="scroller"
      class="h-full snap-y snap-mandatory overflow-y-scroll overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <section v-for="(card, k) in feed" :key="card.key" class="h-full snap-start snap-always" :aria-hidden="k !== active">
        <div v-if="Math.abs(k - active) <= 2" class="mx-auto flex h-full max-w-md flex-col overflow-y-auto px-5 pb-28 pt-24 [scrollbar-width:none]">
          <div class="my-auto">
            <template v-if="card.kind === 'checkpoint' || card.kind === 'goal'">
              <ReelsCheckpoint :goal="card.kind === 'goal'" :cards="k" :stats="stats" />
            </template>
            <template v-else-if="itemById(card.id!)">
              <ReelsFact v-if="card.kind === 'fact'" :item="itemById(card.id!)!" />
              <ReelsTrueFalse
                v-else-if="card.kind === 'tf'"
                :card="card"
                :item="itemById(card.id!)!"
                :result="results[card.key]"
                :active="k === active"
                @answer="(v) => reels.answerTf(card, k, v)"
              />
              <ReelsQuiz
                v-else
                :card="card"
                :item="itemById(card.id!)!"
                :result="results[card.key]"
                :active="k === active"
                @pick="(o) => reels.answerQuiz(card, k, o)"
              />
            </template>
          </div>
        </div>
      </section>
    </div>

    <!-- bottom: listen, fiche, next -->
    <div class="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-linear-to-t from-navy-950 via-navy-950/85 to-transparent pb-[env(safe-area-inset-bottom)] pt-6">
      <div class="pointer-events-auto mx-auto flex max-w-md items-center gap-2 px-4 pb-4">
        <button
          v-if="canListen"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-sm font-medium hover:bg-white/15"
          @click="toggleListen"
        >
          <UIcon :name="playing === current?.id ? 'i-lucide-square' : 'i-lucide-headphones'" class="size-4" />
          {{ playing === current?.id ? t('reels.stopListening') : t('reels.listen') }}
        </button>
        <a
          v-if="fiche"
          :href="fiche"
          target="_blank"
          rel="noopener"
          class="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-sm font-medium hover:bg-white/15"
        >
          <UIcon name="i-lucide-book-open" class="size-4" />{{ t('reels.fiche') }}
        </a>
        <button
          v-if="done"
          type="button"
          class="ms-auto inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-navy-950 active:scale-95"
          @click="go(1)"
        >
          {{ t('reels.next') }}<UIcon name="i-lucide-arrow-down" class="size-4" />
        </button>
        <p v-else-if="!swiped" class="ms-auto flex animate-pulse items-center gap-1 text-xs text-white/60">
          <UIcon name="i-lucide-chevrons-up" class="size-4" />{{ t('reels.swipeHint') }}
        </p>
      </div>
    </div>
  </div>
</template>
