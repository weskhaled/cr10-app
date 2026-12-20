<script setup lang="ts">
/* Plays today's mix one clip after the other, with lock-screen controls
   (Media Session). Each track change happens inside the `ended` handler so
   phones keep playing with the screen off.
   - "Now playing" card: seek bar, speed, and a sleep timer that stops at the
     end of the clip playing once the time is up.
   - The mix in sections (new today, to review, French listening, coming up);
     clips heard today are ticked.
   - A mini player at the bottom while the big one is scrolled out of view.
   Slots: `side` goes under the player (mix options, offline), `empty` replaces
   it when there are no clips. */
import type { Clip, ClipGroupId } from '~/utils/audio'

const props = defineProps<{ clips: Clip[]; src: (id: string) => string }>()
const emit = defineEmits<{ listened: [clip: Clip] }>()

const { t } = useI18n()
const { dir } = useLocaleUi()
const { today } = useStudy()
const RATES = [0.8, 1, 1.2, 1.5]
const SLEEP = [15, 30, 45, 60] // minutes
const PREVIEW = 12 // rows listed before "show all"
const GROUP_ICON: Record<ClipGroupId, string> = {
  new: 'i-lucide-sparkles',
  missed: 'i-lucide-rotate-ccw',
  listening: 'i-lucide-ear',
  upcoming: 'i-lucide-calendar-plus',
}

const el = useTemplateRef<HTMLAudioElement>('el')
const hero = useTemplateRef<HTMLElement>('hero')
const heroVisible = useElementVisibility(hero)
const index = ref(0)
const started = ref(false) // a clip was loaded: the mini player can show
const playing = ref(false)
const time = ref(0)
const duration = ref(0) // the file's real length, once known
const rate = useLocalStorage('cr10v2:audioRate', 1)
const heard = useLocalStorage<{ day: string; ids: string[] }>('cr10v2:heard', { day: '', ids: [] })
const showAll = ref(false)
const sleepAt = ref(0) // epoch ms, 0 = off
const now = useNow({ scheduler: (cb) => useIntervalFn(cb, 1000) })

const current = computed(() => props.clips[index.value])
const length = computed(() => duration.value || current.value?.sec || 0)
const heardToday = computed(() => new Set(heard.value.day === today.value ? heard.value.ids : []))
const leftMin = computed(() =>
  Math.max(0, Math.ceil((props.clips.slice(index.value).reduce((s, c) => s + c.sec, 0) - time.value) / 60)))
const sleepLeft = computed(() => (sleepAt.value ? Math.max(1, Math.ceil((sleepAt.value - now.value.getTime()) / 60_000)) : 0))
const trackLabel = (c: Clip) => (c.track === 'civic' ? t('track.civic') : t('player.listening'))

// the list, in sections; rows past PREVIEW wait for "show all" (the playing one always shows)
const sections = computed(() => {
  const limit = showAll.value ? Infinity : Math.max(PREVIEW, index.value + 3)
  const out: { id: ClipGroupId; count: number; min: number; rows: { clip: Clip; i: number }[] }[] = []
  props.clips.forEach((clip, i) => {
    let s = out.at(-1)
    if (s?.id !== clip.group) out.push((s = { id: clip.group, count: 0, min: 0, rows: [] }))
    s.count++
    s.min += clip.sec / 60
    if (i < limit) s.rows.push({ clip, i })
  })
  return out.filter((s) => s.rows.length).map((s) => ({ ...s, min: Math.max(1, Math.round(s.min)) }))
})

function setMeta(clip: Clip) {
  if (!('mediaSession' in navigator)) return
  navigator.mediaSession.metadata = new MediaMetadata({ title: clip.title, artist: trackLabel(clip), album: t('player.album') })
}

function load(i: number, autoplay: boolean) {
  const a = el.value
  const clip = props.clips[i]
  if (!a || !clip) return
  index.value = i
  time.value = 0
  duration.value = 0
  started.value = true
  a.src = props.src(clip.id)
  a.playbackRate = rate.value
  setMeta(clip)
  if (autoplay) a.play().catch(() => (playing.value = false))
}

function stop() {
  el.value?.pause()
  el.value?.removeAttribute('src')
  started.value = false
  index.value = 0
  time.value = 0
}

function toggle() {
  const a = el.value
  if (!a) return
  if (!started.value) {
    // pick up where you left off: the first clip not heard today
    const first = props.clips.findIndex((c) => !heardToday.value.has(c.id))
    load(index.value === 0 && first > 0 ? first : index.value, true)
  } else if (a.paused) a.play()
  else a.pause()
}

function next() {
  if (index.value < props.clips.length - 1) load(index.value + 1, true)
  else stop()
}

function prev() {
  const a = el.value
  if (a && a.currentTime > 3) a.currentTime = 0
  else if (index.value > 0) load(index.value - 1, true)
}

function seek(value: number | number[] | undefined) {
  const v = Array.isArray(value) ? value[0] : value
  if (el.value && started.value && v != null) el.value.currentTime = v
}

function cycleRate() {
  rate.value = RATES[(RATES.indexOf(rate.value) + 1) % RATES.length]!
}

function setSleep(min: number) {
  sleepAt.value = min ? Date.now() + min * 60_000 : 0
}
const sleepItems = computed(() => [
  ...SLEEP.map((m) => ({ label: t('common.minutes', { n: m }), icon: 'i-lucide-moon', onSelect: () => setSleep(m) })),
  { label: t('player.sleepOff'), icon: 'i-lucide-x', disabled: !sleepAt.value, onSelect: () => setSleep(0) },
])

function onEnded() {
  const clip = current.value
  if (clip) {
    emit('listened', clip)
    const ids = heard.value.day === today.value ? heard.value.ids : []
    if (!ids.includes(clip.id)) heard.value = { day: today.value, ids: [...ids, clip.id] }
  }
  // sleep timer: the clip playing when time ran out finishes, then it stops
  if (sleepAt.value && Date.now() >= sleepAt.value) {
    sleepAt.value = 0
    if (index.value < props.clips.length - 1) index.value++
    el.value?.removeAttribute('src')
    started.value = false
    return
  }
  next()
}

function onMeta() {
  const d = el.value?.duration
  if (d && Number.isFinite(d)) duration.value = d
}

watch(rate, (r) => {
  if (el.value) el.value.playbackRate = r
})

// another mix (other settings): keep the clip playing if it is still in it, else start over
watch(() => props.clips.map((c) => c.id).join(), (_, before) => {
  const id = before?.split(',')[index.value]
  const at = id ? props.clips.findIndex((c) => c.id === id) : -1
  if (started.value && at >= 0) index.value = at
  else stop()
})

onMounted(() => {
  if (!('mediaSession' in navigator)) return
  navigator.mediaSession.setActionHandler('play', () => el.value?.play())
  navigator.mediaSession.setActionHandler('pause', () => el.value?.pause())
  navigator.mediaSession.setActionHandler('nexttrack', next)
  navigator.mediaSession.setActionHandler('previoustrack', prev)
})
onBeforeUnmount(() => el.value?.pause())

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
// the slider follows the app's direction, not the dir="ltr" around it: flipped back in Arabic
const NAVY_SLIDER = { track: 'bg-white/20', range: 'bg-white', thumb: 'bg-white ring-white outline-white/25' }
</script>

<template>
  <div class="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start">
    <audio
      ref="el"
      preload="auto"
      @play="playing = true"
      @pause="playing = false"
      @timeupdate="time = el?.currentTime ?? 0"
      @loadedmetadata="onMeta"
      @ended="onEnded"
    />

    <!-- player + the page's own cards -->
    <div class="space-y-4 lg:sticky lg:top-20">
      <section
        v-if="current"
        ref="hero"
        class="relative overflow-hidden rounded-xl bg-navy-950 p-5 text-white shadow-lg ring-1 ring-white/10 sm:p-6"
        :aria-label="t('player.nowPlaying')"
      >
        <div class="pointer-events-none absolute -end-20 -top-24 size-64 rounded-full bg-navy-500/50 blur-3xl" />
        <div class="relative space-y-5">
          <div class="flex items-center gap-2 text-xs">
            <span class="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 font-medium">
              <UIcon :name="GROUP_ICON[current.group]" class="size-3.5" />{{ t(`listen.group.${current.group}`) }}
            </span>
            <span v-if="current.draft" class="rounded-full bg-amber-300/15 px-2.5 py-1 font-medium text-amber-200">{{ t('quiz.draft') }}</span>
            <span class="ms-auto text-white/60 tabular" dir="ltr">{{ index + 1 }} / {{ clips.length }}</span>
          </div>

          <div class="flex items-start gap-4">
            <div class="grid size-14 shrink-0 place-items-center rounded-lg bg-white/10 text-white">
              <EqBars v-if="playing" on class="scale-150" />
              <UIcon v-else :name="current.track === 'civic' ? 'i-lucide-landmark' : 'i-lucide-headphones'" class="size-6" />
            </div>
            <div class="min-w-0">
              <p class="text-xs font-medium tracking-wide text-white/60 uppercase">{{ trackLabel(current) }}</p>
              <p class="mt-1 min-h-14 text-lg leading-snug font-semibold" lang="fr" dir="ltr">{{ current.title }}</p>
            </div>
          </div>

          <!-- media controls stay left-to-right in Arabic too -->
          <div dir="ltr" class="space-y-4">
            <div>
              <USlider
                :model-value="Math.min(time, length)"
                :max="length || 1"
                :step="0.1"
                :disabled="!started"
                :inverted="dir === 'rtl'"
                size="sm"
                :ui="NAVY_SLIDER"
                :aria-label="t('player.seek')"
                @update:model-value="seek"
              />
              <div class="mt-2 flex justify-between text-xs text-white/60 tabular">
                <span>{{ fmt(Math.min(time, length)) }}</span><span>-{{ fmt(Math.max(0, length - time)) }}</span>
              </div>
            </div>

            <div class="flex items-center justify-between">
              <button
                type="button"
                class="min-w-12 rounded-full px-2 py-1.5 text-sm font-semibold text-white/80 tabular ring-1 ring-white/20 hover:bg-white/10"
                :aria-label="`${t('settings.speed')}: ×${rate}`"
                @click="cycleRate"
              >
                ×{{ rate }}
              </button>
              <div class="flex items-center gap-3">
                <button type="button" class="grid size-11 place-items-center rounded-full hover:bg-white/10" :aria-label="t('player.previous')" @click="prev">
                  <UIcon name="i-lucide-skip-back" class="size-6" />
                </button>
                <button
                  type="button"
                  class="grid size-16 place-items-center rounded-full bg-white text-navy-950 shadow-lg transition hover:scale-105 active:scale-95"
                  :aria-label="playing ? t('player.pause') : t('player.play')"
                  @click="toggle"
                >
                  <UIcon :name="playing ? 'i-lucide-pause' : 'i-lucide-play'" class="size-7" :class="{ 'ms-0.5': !playing }" />
                </button>
                <button type="button" class="grid size-11 place-items-center rounded-full hover:bg-white/10" :aria-label="t('player.next')" @click="next">
                  <UIcon name="i-lucide-skip-forward" class="size-6" />
                </button>
              </div>
              <UDropdownMenu :items="sleepItems" :content="{ align: 'end' }">
                <button
                  type="button"
                  class="inline-flex min-w-12 items-center justify-center gap-1 rounded-full px-2 py-1.5 text-sm font-semibold ring-1"
                  :class="sleepAt ? 'bg-white text-navy-950 ring-white' : 'text-white/80 ring-white/20 hover:bg-white/10'"
                  :aria-label="sleepAt ? t('player.sleepIn', { min: sleepLeft }) : t('player.sleep')"
                >
                  <UIcon name="i-lucide-moon" class="size-4" />
                  <span v-if="sleepAt" class="tabular">{{ sleepLeft }}′</span>
                </button>
              </UDropdownMenu>
            </div>
          </div>

          <p class="text-center text-xs text-white/60">
            {{ t('player.left', { min: leftMin }) }}<template v-if="sleepAt"> · {{ t('player.sleepIn', { min: sleepLeft }) }}</template>
          </p>
        </div>
      </section>
      <slot v-else name="empty" />

      <slot name="side" />
    </div>

    <!-- the mix -->
    <div v-if="clips.length" class="space-y-5 pb-16 lg:pb-0">
      <section v-for="s in sections" :key="s.id">
        <h2 class="mb-2 flex items-center gap-2 px-1 text-sm font-semibold text-highlighted">
          <UIcon :name="GROUP_ICON[s.id]" class="size-4 text-primary" />
          {{ t(`listen.group.${s.id}`) }}
          <span class="font-normal text-muted">· {{ s.count }} · {{ t('common.minutes', { n: s.min }) }}</span>
        </h2>
        <ol class="divide-y divide-default overflow-hidden rounded-lg border border-default bg-default" lang="fr" dir="ltr">
          <li v-for="{ clip, i } in s.rows" :key="clip.id">
            <button
              type="button"
              class="flex w-full items-center gap-3 px-3 py-2.5 text-start transition hover:bg-elevated"
              :class="i === index && started ? 'bg-primary/5' : ''"
              :aria-current="i === index && started ? 'true' : undefined"
              @click="load(i, true)"
            >
              <span
                class="grid size-7 shrink-0 place-items-center rounded-full text-xs font-medium tabular"
                :class="i === index && started ? 'bg-primary text-inverted' : heardToday.has(clip.id) ? 'bg-success/10 text-success' : 'bg-elevated text-muted'"
              >
                <EqBars v-if="i === index && started" :on="playing" />
                <UIcon v-else-if="heardToday.has(clip.id)" name="i-lucide-check" class="size-4" :aria-label="t('player.listened')" />
                <template v-else>{{ i + 1 }}</template>
              </span>
              <span
                class="line-clamp-2 min-w-0 flex-1 text-sm"
                :class="i === index && started ? 'font-semibold text-primary' : heardToday.has(clip.id) ? 'text-muted' : 'text-default'"
              >{{ clip.title }}</span>
              <UIcon v-if="clip.draft" name="i-lucide-file-pen-line" class="size-4 shrink-0 text-warning" :aria-label="t('quiz.draft')" />
              <span class="shrink-0 text-xs text-muted tabular">{{ fmt(clip.sec) }}</span>
            </button>
          </li>
        </ol>
      </section>
      <UButton
        v-if="!showAll && clips.length > Math.max(PREVIEW, index + 3)"
        variant="outline"
        color="neutral"
        block
        icon="i-lucide-list"
        @click="showAll = true"
      >
        {{ t('listen.showAll', { n: clips.length }) }}
      </UButton>
    </div>

    <!-- mini player while the big one is out of view (phones) -->
    <Transition
      enter-active-class="transition duration-200"
      enter-from-class="translate-y-4 opacity-0"
      leave-active-class="transition duration-150"
      leave-to-class="translate-y-4 opacity-0"
    >
      <div
        v-if="started && current && !heroVisible"
        class="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 px-3 lg:bottom-4"
      >
        <div class="relative mx-auto flex max-w-3xl items-center gap-2 overflow-hidden rounded-xl bg-navy-950 p-2 ps-3 text-white shadow-xl ring-1 ring-white/10">
          <div class="absolute inset-x-0 top-0 h-0.5 bg-white/15" dir="ltr">
            <div class="h-full bg-white" :style="{ width: `${length ? Math.min(100, (time / length) * 100) : 0}%` }" />
          </div>
          <button type="button" class="flex min-w-0 flex-1 items-center gap-3 text-start" :aria-label="t('player.openPlayer')" @click="hero?.scrollIntoView({ behavior: 'smooth', block: 'center' })">
            <EqBars :on="playing" class="shrink-0" />
            <span class="min-w-0">
              <span class="block truncate text-sm font-medium" lang="fr" dir="ltr">{{ current.title }}</span>
              <span class="block truncate text-xs text-white/60">{{ t(`listen.group.${current.group}`) }} · <span dir="ltr">{{ index + 1 }} / {{ clips.length }}</span></span>
            </span>
          </button>
          <button type="button" class="grid size-10 shrink-0 place-items-center rounded-full bg-white text-navy-950" :aria-label="playing ? t('player.pause') : t('player.play')" @click="toggle">
            <UIcon :name="playing ? 'i-lucide-pause' : 'i-lucide-play'" class="size-5" />
          </button>
          <button type="button" class="grid size-10 shrink-0 place-items-center rounded-full hover:bg-white/10" :aria-label="t('player.next')" @click="next">
            <UIcon name="i-lucide-skip-forward" class="size-5" />
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>
