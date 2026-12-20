<script setup lang="ts">
/* Mock civic exam: the rules, the split per theme, strict mode, the history. */
const { t } = useI18n()
const { date } = useLocaleUi()
const { checkStats } = useStudy()
const mock = useMockExam()
const { run, history, inProgress, best } = mock

const strict = ref(false)
const RULES = computed(() => [
  { icon: 'i-lucide-list-ordered', value: String(MOCK.questions), label: t('mock.rule.questions'), ltr: true },
  { icon: 'i-lucide-timer', value: t('common.minutes', { n: MOCK.minutes }), label: t('mock.rule.time'), ltr: false },
  { icon: 'i-lucide-target', value: `${MOCK.pass} / ${MOCK.questions}`, label: t('mock.rule.pass'), ltr: true },
  { icon: 'i-lucide-users', value: '28 + 12', label: t('mock.rule.split'), ltr: true },
])
const SPLIT = Object.entries(MOCK_SPLIT).map(([id, n]) => ({ id, label: themeLabel('civic', id), ...n }))
const recent = computed(() => history.value.slice(-8).reverse())
const unchecked = computed(() => checkStats.value.toCheck + checkStats.value.flagged)

const resume = computed(() => {
  const r = run.value
  if (!r || r.finished) return null
  const left = secondsLeft(r.started, Date.now())
  return { answered: r.answers.filter((a) => a != null).length, min: Math.ceil(left / 60), timedOut: left === 0 }
})

function begin() {
  mock.start(strict.value)
  navigateTo('/exam/run')
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <p class="text-sm font-medium text-primary">{{ t('mock.kicker') }}</p>
      <h1 class="text-2xl font-bold text-highlighted">{{ t('mock.title') }}</h1>
      <p class="mt-1 text-sm text-muted">{{ t('mock.intro') }}</p>
    </div>

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div v-for="r in RULES" :key="r.label" class="rounded-lg border border-default bg-default p-3">
        <UIcon :name="r.icon" class="size-5 text-primary" />
        <p class="mt-2 text-xl font-bold text-highlighted tabular"><span :dir="r.ltr ? 'ltr' : undefined">{{ r.value }}</span></p>
        <p class="text-xs text-muted">{{ r.label }}</p>
      </div>
    </div>

    <!-- start / resume -->
    <UCard>
      <div class="space-y-4">
        <template v-if="resume">
          <p class="font-semibold text-highlighted">{{ resume.timedOut ? t('mock.timedOutTitle') : t('mock.resumeTitle') }}</p>
          <p class="text-sm text-muted">{{ t('mock.resumeText', { answered: resume.answered, total: MOCK.questions, min: resume.min }) }}</p>
          <div class="flex flex-wrap gap-2">
            <UButton to="/exam/run" size="lg" icon="i-lucide-play">{{ resume.timedOut ? t('mock.seeResults') : t('mock.resume') }}</UButton>
            <UButton v-if="!resume.timedOut" size="lg" color="neutral" variant="ghost" icon="i-lucide-x" @click="mock.discard()">{{ t('mock.abandon') }}</UButton>
          </div>
        </template>
        <template v-else>
          <ul class="space-y-2 text-sm">
            <li v-for="k in ['one', 'noFeedback', 'flag', 'auto']" :key="k" class="flex gap-2">
              <UIcon name="i-lucide-check" class="mt-0.5 size-4 shrink-0 text-primary" />{{ t(`mock.how.${k}`) }}
            </li>
          </ul>
          <USwitch v-model="strict" :label="t('mock.strict')" :description="t('mock.strictHelp')" />
          <UButton size="xl" block icon="i-lucide-clipboard-pen" @click="begin">{{ t('mock.start') }}</UButton>
        </template>
      </div>
    </UCard>

    <UAlert
      v-if="unchecked"
      color="warning"
      variant="subtle"
      icon="i-lucide-file-pen-line"
      :title="t('mock.draftTitle')"
      :description="t('mock.draftText', { n: unchecked, total: checkStats.drafted })"
      :actions="[{ label: t('today.studyThem'), to: '/official', color: 'warning', variant: 'outline' }]"
    />

    <div class="grid gap-6 md:grid-cols-2">
      <!-- split per theme -->
      <UCard :ui="{ body: 'p-0 sm:p-0' }">
        <template #header><h2 class="font-semibold">{{ t('mock.splitTitle') }}</h2></template>
        <table class="w-full text-sm">
          <thead class="text-xs text-muted">
            <tr class="border-b border-default">
              <th class="px-4 py-2 text-start font-medium">{{ t('mock.theme') }}</th>
              <th class="px-2 py-2 text-end font-medium">{{ t('mock.knowledge') }}</th>
              <th class="px-4 py-2 text-end font-medium">{{ t('mock.situations') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in SPLIT" :key="s.id" class="border-b border-default last:border-0">
              <td class="px-4 py-2" lang="fr">{{ s.label }}</td>
              <td class="px-2 py-2 text-end tabular">{{ s.know }}</td>
              <td class="px-4 py-2 text-end tabular">{{ s.sit || '–' }}</td>
            </tr>
          </tbody>
        </table>
        <template #footer><p class="text-xs text-muted">{{ t('mock.splitNote') }}</p></template>
      </UCard>

      <!-- history -->
      <UCard>
        <template #header>
          <div class="flex items-center justify-between gap-2">
            <h2 class="font-semibold">{{ t('mock.history') }}</h2>
            <span v-if="best != null" class="text-xs text-muted">{{ t('mock.best', { n: best }) }}</span>
          </div>
        </template>
        <p v-if="!recent.length" class="text-sm text-muted">{{ t('mock.noHistory') }}</p>
        <ul v-else class="space-y-3">
          <li v-for="(r, i) in recent" :key="i" class="space-y-1">
            <div class="flex items-center justify-between gap-2 text-sm">
              <span class="text-muted">{{ date(r.on) }} · {{ formatClock(r.secs) }}</span>
              <span class="font-semibold tabular" :class="r.score >= MOCK.pass ? 'text-success' : 'text-error'" dir="ltr">{{ r.score }} / {{ r.total }}</span>
            </div>
            <div class="relative h-2 rounded-full bg-elevated">
              <div class="h-2 rounded-full" :class="r.score >= MOCK.pass ? 'bg-success' : 'bg-error'" :style="{ width: `${(r.score / r.total) * 100}%` }" />
              <span class="absolute -top-0.5 h-3 w-0.5 bg-inverted" :style="{ insetInlineStart: `${(MOCK.pass / MOCK.questions) * 100}%` }" />
            </div>
          </li>
        </ul>
        <template v-if="recent.length" #footer><p class="text-xs text-muted">{{ t('mock.passLine') }}</p></template>
      </UCard>
    </div>

    <p class="text-xs text-muted">
      {{ t('mock.realExam') }}
      <ULink to="https://www.immigration.interieur.gouv.fr/limmigration-en-france/sejour-des-etrangers/lexamen-civique-pour-demander-titre-de-sejour" target="_blank" class="underline">immigration.interieur.gouv.fr</ULink>
    </p>
  </div>
</template>
