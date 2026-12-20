<script setup lang="ts">
/* Taking the mock exam: one question per screen, no feedback, a 45-minute
   clock that keeps running if you leave. Answers can be changed and
   questions flagged — unless strict mode is on (in order, no going back).
   At 00:00 the paper is handed in. Then: score, themes, mistakes. */
definePageMeta({ layout: 'focus', wide: true })

const { t } = useI18n()
const mock = useMockExam()
const { run, items } = mock

// nothing to take (or a question left the bank): back to the exam page
if (!run.value || !items.value.length) {
  if (run.value) mock.discard()
  navigateTo('/exam', { replace: true })
}

const KEYS = ['A', 'B', 'C', 'D']
const n = computed(() => items.value.length)
const i = computed({
  get: () => run.value?.current ?? 0,
  set: (v: number) => { if (run.value) run.value.current = Math.max(0, Math.min(n.value - 1, v)) },
})
const item = computed(() => items.value[i.value])
const strict = computed(() => !!run.value?.strict)
const finished = computed(() => !!run.value?.finished)
// display order of the options, the same after a reload: order[pos] = index in item.options
const order = computed(() => (item.value && run.value ? stableShuffle(item.value.options.map((_, k) => k), `${item.value.id}:${run.value.started}`) : []))
const selected = computed(() => order.value.indexOf(run.value?.answers[i.value] ?? -1))
const answered = computed(() => run.value?.answers.filter((a) => a != null).length ?? 0)
const flagged = computed(() => run.value?.flags.filter(Boolean).length ?? 0)

// the clock
const now = useNow({ scheduler: (cb) => useIntervalFn(cb, 1000) })
const left = computed(() => (run.value ? secondsLeft(run.value.started, now.value.getTime()) : 0))
const low = computed(() => left.value <= 5 * 60)
watch(left, (s) => { if (s === 0 && run.value && !finished.value) handIn() }, { immediate: true })

const review = ref(false)
const navigator = ref(false)

function select(pos: number) {
  if (!run.value || finished.value || pos < 0 || pos >= order.value.length) return
  run.value.answers[i.value] = order.value[pos]!
}
function go(k: number) {
  if (strict.value) return
  i.value = k
  navigator.value = false
  review.value = false
}
function next() {
  if (i.value < n.value - 1) i.value++
  else review.value = true
}
function previous() {
  if (!strict.value) i.value--
}
function toggleFlag() {
  if (run.value && !strict.value) run.value.flags[i.value] = !run.value.flags[i.value]
}
function handIn() {
  review.value = false
  mock.finish()
  window.scrollTo({ top: 0, behavior: 'instant' })
}
function again() {
  mock.start(strict.value)
  window.scrollTo({ top: 0, behavior: 'instant' })
}
watch(i, () => window.scrollTo({ top: 0, behavior: 'instant' }))

const typing = (e: KeyboardEvent) => e.metaKey || e.ctrlKey || e.altKey
onKeyStroke(['1', '2', '3', '4', 'a', 'b', 'c', 'd', 'A', 'B', 'C', 'D'], (e) => {
  if (typing(e) || finished.value || review.value) return
  const k = e.key.toLowerCase()
  select('1234'.includes(k) ? Number(k) - 1 : 'abcd'.indexOf(k))
})
onKeyStroke('Enter', (e) => {
  if (typing(e) || finished.value || review.value) return
  e.preventDefault()
  next()
})
onKeyStroke(['f', 'F'], (e) => !typing(e) && !finished.value && toggleFlag())

// ----- results -----
const score = computed(() => (finished.value ? scoreMock(items.value, run.value!.answers) : null))
const usedSecs = computed(() => (run.value?.finished ? Math.round((run.value.finished - run.value.started) / 1000) : 0))
const themes = computed(() =>
  score.value ? BANKS.civic.themes.filter((th) => score.value!.themes[th.id]).map((th) => ({ ...th, ...score.value!.themes[th.id]! })) : [])
const mistakes = computed(() =>
  finished.value ? items.value.map((it, k) => ({ item: it, answer: run.value!.answers[k] ?? null, n: k + 1 })).filter((m) => m.answer !== 0) : [])
const practiseLink = computed(() => `/session/civic?ids=${mistakes.value.map((m) => m.item.id).join(',')}`)
</script>

<template>
  <div v-if="run && item">
    <!-- ================= taking the exam ================= -->
    <template v-if="!finished">
      <header class="sticky top-0 z-20 -mx-4 mb-4 bg-primary px-4 py-2.5 text-inverted shadow-sm sm:mx-0 sm:rounded-lg">
        <div class="flex items-center gap-2">
          <UButton to="/exam" icon="i-lucide-x" color="neutral" variant="link" class="-ms-2 text-inverted hover:text-inverted/80" :aria-label="t('mock.leave')" />
          <div class="min-w-0">
            <p class="truncate text-sm font-semibold">{{ t('mock.examName') }}</p>
            <p class="text-xs opacity-80 tabular">{{ t('mock.counter', { i: i + 1, n }) }} · {{ t('mock.answeredCount', { n: answered }) }}</p>
          </div>
          <div
            class="ms-auto flex items-center gap-1.5 rounded-md px-2.5 py-1 text-base font-bold tabular ring-1"
            :class="low ? 'bg-error text-white ring-error' : 'ring-current/40'"
            role="timer"
            :aria-label="t('mock.timeLeft', { time: formatClock(left) })"
            dir="ltr"
          >
            <UIcon name="i-lucide-clock" class="size-4" />{{ formatClock(left) }}
          </div>
        </div>
      </header>

      <UProgress :model-value="answered" :max="n" size="xs" class="mb-4" />

      <div class="gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_15rem]">
        <UCard :ui="{ body: 'p-4 sm:p-6' }">
          <div class="mb-4 flex flex-wrap items-center gap-2 text-xs">
            <span class="text-sm font-bold text-primary">{{ t('mock.question', { n: i + 1 }) }}</span>
            <UBadge :color="item.sit ? 'warning' : 'neutral'" variant="soft" size="sm" :icon="item.sit ? 'i-lucide-users' : 'i-lucide-book-open'" :label="item.sit ? t('quiz.situation') : t('mock.knowledgeOne')" />
            <span class="truncate text-muted" lang="fr">{{ themeLabel('civic', item.theme) }}</span>
          </div>

          <p class="text-lg font-semibold leading-snug text-highlighted sm:text-xl" lang="fr" dir="ltr">{{ item.q }}</p>

          <div class="mt-5 grid gap-2.5" lang="fr" dir="ltr" role="radiogroup" :aria-label="item.q">
            <button
              v-for="(opt, pos) in order"
              :key="`${item.id}-${opt}`"
              type="button"
              role="radio"
              :aria-checked="selected === pos"
              class="flex min-h-14 w-full items-center gap-3 rounded-lg border px-3.5 py-3 text-start text-base transition"
              :class="selected === pos ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-default bg-default hover:border-primary/50'"
              @click="select(pos)"
            >
              <span class="grid size-5 shrink-0 place-items-center rounded-full border-2" :class="selected === pos ? 'border-primary' : 'border-accented'">
                <span v-if="selected === pos" class="size-2.5 rounded-full bg-primary" />
              </span>
              <span class="w-4 shrink-0 text-sm font-semibold text-muted">{{ KEYS[pos] }}</span>
              <span class="flex-1">{{ item.options[opt] }}</span>
            </button>
          </div>

          <p class="mt-5 hidden text-xs text-muted sm:block">
            <UKbd value="1" />–<UKbd value="4" /> {{ t('quiz.keyAnswer') }} · <UKbd value="Enter" /> {{ t('mock.keyNext') }}<template v-if="!strict"> · <UKbd value="F" /> {{ t('mock.keyFlag') }}</template>
          </p>
        </UCard>

        <!-- desktop: question map beside the question -->
        <aside v-if="!strict" class="hidden lg:block">
          <UCard :ui="{ body: 'p-4' }">
            <p class="mb-3 text-sm font-semibold">{{ t('mock.map') }}</p>
            <MockNavigator :answers="run.answers" :flags="run.flags" :current="i" @go="go" />
            <UButton block class="mt-4" variant="outline" icon="i-lucide-send" @click="review = true">{{ t('mock.handIn') }}</UButton>
          </UCard>
        </aside>
      </div>

      <!-- bottom bar, under the thumb -->
      <Teleport to="body">
        <div class="fixed inset-x-0 bottom-0 z-40 border-t border-default bg-default/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
          <div class="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3 sm:px-6 lg:max-w-5xl lg:px-8">
            <template v-if="!strict">
              <UButton
                color="neutral"
                variant="ghost"
                size="lg"
                icon="i-lucide-arrow-left"
                :ui="{ leadingIcon: 'rtl:-scale-x-100' }"
                :disabled="i === 0"
                :aria-label="t('mock.previous')"
                @click="previous"
              />
              <UButton
                :color="run.flags[i] ? 'warning' : 'neutral'"
                :variant="run.flags[i] ? 'soft' : 'ghost'"
                size="lg"
                icon="i-lucide-flag"
                :aria-pressed="run.flags[i]"
                @click="toggleFlag"
              >
                <span class="hidden sm:inline">{{ t('mock.flag') }}</span>
              </UButton>
              <UButton color="neutral" variant="ghost" size="lg" icon="i-lucide-layout-grid" class="lg:hidden" :aria-label="t('mock.map')" @click="navigator = true" />
            </template>
            <UButton
              size="lg"
              class="ms-auto flex-1 justify-center sm:flex-none sm:px-8"
              :trailing-icon="i < n - 1 ? 'i-lucide-arrow-right' : 'i-lucide-send'"
              :ui="{ trailingIcon: 'rtl:-scale-x-100' }"
              @click="next"
            >
              {{ i < n - 1 ? t('mock.next') : t('mock.reviewHandIn') }}
            </UButton>
          </div>
        </div>
      </Teleport>
      <div class="h-24" />

      <!-- phone: question map -->
      <UModal v-model:open="navigator" :title="t('mock.map')">
        <template #body>
          <MockNavigator :answers="run.answers" :flags="run.flags" :current="i" @go="go" />
        </template>
        <template #footer>
          <UButton block variant="outline" icon="i-lucide-send" @click="navigator = false; review = true">{{ t('mock.handIn') }}</UButton>
        </template>
      </UModal>

      <!-- hand in -->
      <UModal v-model:open="review" :title="t('mock.reviewTitle')">
        <template #body>
          <div class="space-y-4">
            <div class="grid grid-cols-3 gap-2 text-center">
              <div class="rounded-lg bg-elevated p-2"><p class="text-xl font-bold tabular">{{ answered }}</p><p class="text-xs text-muted">{{ t('mock.legend.answered') }}</p></div>
              <div class="rounded-lg bg-elevated p-2"><p class="text-xl font-bold tabular" :class="n - answered ? 'text-error' : ''">{{ n - answered }}</p><p class="text-xs text-muted">{{ t('mock.legend.blank') }}</p></div>
              <div class="rounded-lg bg-elevated p-2"><p class="text-xl font-bold tabular" :class="flagged ? 'text-warning' : ''">{{ flagged }}</p><p class="text-xs text-muted">{{ t('mock.legend.flagged') }}</p></div>
            </div>
            <p v-if="n - answered" class="text-sm text-muted">{{ t('mock.blankWarning') }}</p>
            <MockNavigator v-if="!strict" :answers="run.answers" :flags="run.flags" :current="i" @go="go" />
            <p class="text-sm text-muted">{{ t('mock.timeLeft', { time: formatClock(left) }) }}</p>
          </div>
        </template>
        <template #footer>
          <div class="flex w-full flex-wrap justify-end gap-2">
            <UButton color="neutral" variant="ghost" @click="review = false">{{ t('mock.backToExam') }}</UButton>
            <UButton icon="i-lucide-send" @click="handIn">{{ t('mock.confirmHandIn') }}</UButton>
          </div>
        </template>
      </UModal>
    </template>

    <!-- ================= results ================= -->
    <div v-else-if="score" class="space-y-5">
      <div class="flex items-center gap-2">
        <UButton to="/exam" icon="i-lucide-x" variant="ghost" color="neutral" :aria-label="t('mock.backToExamPage')" />
        <h1 class="text-lg font-bold sm:text-xl">{{ t('mock.resultsTitle') }}</h1>
      </div>

      <UCard :ui="{ body: 'p-5 sm:p-8' }">
        <div class="flex flex-col items-center gap-3 text-center">
          <UBadge
            :color="score.passed ? 'success' : 'error'"
            variant="subtle"
            size="lg"
            :icon="score.passed ? 'i-lucide-circle-check' : 'i-lucide-circle-x'"
            :label="score.passed ? t('mock.passed') : t('mock.failed')"
          />
          <p class="text-5xl font-bold text-highlighted tabular" dir="ltr">{{ score.score }}<span class="text-2xl text-muted"> / {{ score.total }}</span></p>
          <p class="text-sm text-muted">
            {{ score.passed ? t('mock.passedText', { pass: MOCK.pass }) : t('mock.failedText', { pass: MOCK.pass, n: MOCK.pass - score.score }) }}
          </p>
          <div class="relative mt-2 h-3 w-full max-w-md rounded-full bg-elevated">
            <div class="h-3 rounded-full" :class="score.passed ? 'bg-success' : 'bg-error'" :style="{ width: `${(score.score / score.total) * 100}%` }" />
            <span class="absolute -top-1 h-5 w-0.5 bg-inverted" :style="{ insetInlineStart: `${(MOCK.pass / MOCK.questions) * 100}%` }" />
          </div>
          <p class="text-xs text-muted tabular">
            {{ t('mock.timeUsed', { time: formatClock(usedSecs) }) }} · {{ t('mock.answeredCount', { n: score.answered }) }}
          </p>
        </div>
      </UCard>

      <div class="grid gap-5 md:grid-cols-2">
        <UCard>
          <template #header><h2 class="font-semibold">{{ t('mock.byTheme') }}</h2></template>
          <ul class="space-y-3">
            <li v-for="th in themes" :key="th.id" class="space-y-1">
              <div class="flex justify-between gap-2 text-sm">
                <span lang="fr" class="truncate">{{ th.label }}</span>
                <span class="shrink-0 font-semibold tabular" dir="ltr">{{ th.right }} / {{ th.total }}</span>
              </div>
              <UProgress :model-value="th.right" :max="th.total" size="sm" :color="th.right / th.total >= 0.8 ? 'success' : 'warning'" />
            </li>
          </ul>
        </UCard>
        <UCard>
          <template #header><h2 class="font-semibold">{{ t('mock.byKind') }}</h2></template>
          <ul class="space-y-3">
            <li v-for="k in (['knowledge', 'situations'] as const)" :key="k" class="space-y-1">
              <div class="flex justify-between gap-2 text-sm">
                <span>{{ t(`mock.${k}`) }}</span>
                <span class="font-semibold tabular" dir="ltr">{{ score[k].right }} / {{ score[k].total }}</span>
              </div>
              <UProgress :model-value="score[k].right" :max="score[k].total || 1" size="sm" :color="score[k].right / (score[k].total || 1) >= 0.8 ? 'success' : 'warning'" />
            </li>
          </ul>
          <template #footer><p class="text-xs text-muted">{{ t('mock.realResults') }}</p></template>
        </UCard>
      </div>

      <div class="flex flex-wrap gap-2">
        <UButton v-if="mistakes.length" :to="practiseLink" icon="i-lucide-rotate-ccw">{{ t('mock.practiseMistakes', { n: mistakes.length }) }}</UButton>
        <UButton :variant="mistakes.length ? 'outline' : 'solid'" icon="i-lucide-clipboard-pen" @click="again">{{ t('mock.again') }}</UButton>
        <UButton to="/" color="neutral" variant="ghost" icon="i-lucide-house">{{ t('common.backToToday') }}</UButton>
      </div>

      <UCard v-if="mistakes.length">
        <template #header><h2 class="font-semibold">{{ t('mock.mistakes') }}</h2></template>
        <ul class="divide-y divide-default">
          <li v-for="m in mistakes" :key="m.item.id" class="space-y-1.5 py-4 text-sm first:pt-0 last:pb-0">
            <div class="flex flex-wrap items-center gap-1.5 text-xs text-muted">
              <span class="font-semibold text-primary" dir="ltr">Q{{ m.n }}</span>
              <UBadge v-if="m.item.sit" color="warning" variant="soft" size="sm" :label="t('quiz.situation')" />
              <UBadge v-if="m.item.source === 'official-cr' && !m.item.verified" color="warning" variant="outline" size="sm" icon="i-lucide-file-pen-line" :label="t('quiz.draft')" />
            </div>
            <p class="font-medium text-highlighted" lang="fr" dir="ltr">{{ m.item.q }}</p>
            <p v-if="m.answer != null" class="flex items-start gap-1.5 text-error" lang="fr" dir="ltr">
              <UIcon name="i-lucide-x" class="mt-0.5 size-4 shrink-0" /><span class="line-through">{{ m.item.options[m.answer] }}</span>
            </p>
            <p v-else class="flex items-start gap-1.5 text-muted"><UIcon name="i-lucide-minus" class="mt-0.5 size-4 shrink-0" />{{ t('mock.noAnswer') }}</p>
            <p class="flex items-start gap-1.5 font-semibold text-success" lang="fr" dir="ltr">
              <UIcon name="i-lucide-check" class="mt-0.5 size-4 shrink-0" />{{ m.item.options[0] }}
            </p>
            <p class="text-muted" lang="fr" dir="ltr">{{ m.item.explain }}</p>
            <ULink v-if="m.item.ref" :to="m.item.ref" target="_blank" class="inline-flex items-center gap-1 font-medium text-primary">
              <UIcon name="i-lucide-book-open" class="size-4" /> {{ t('quiz.readFiche') }}
            </ULink>
          </li>
        </ul>
      </UCard>
    </div>
  </div>
</template>
