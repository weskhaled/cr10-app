<script setup lang="ts">
/* A study session: today's due reviews, then today's new items.
   Only the first answer of the day schedules an item ("I guessed" counts as
   not known); a missed item comes back once at the end of the session as
   extra practice. */
import type { QuizItem, Track } from '~/types/study'

definePageMeta({ layout: 'focus' })

const param = useRoute().params.track
if (!isTrack(param)) throw createError({ statusCode: 404, statusMessage: 'Unknown track' })
const track: Track = param

const { t } = useI18n()
const { plan, grade, extra, cards, today } = useStudy()

// ?theme=<id>: practise one theme of the official list (from the Official questions page)
const themeParam = useRoute().query.theme
const theme = track === 'civic' && typeof themeParam === 'string' ? BANKS.civic.themes.find((t) => t.id === themeParam) : undefined
const themeItems = theme ? BANKS.civic.items.filter((i) => i.source === 'official-cr' && i.theme === theme.id) : []
const THEME_ROUND = 10

// ?ids=a,b,c: practise a given list — the mistakes of a mock exam
const idsParam = useRoute().query.ids
const listItems = typeof idsParam === 'string' ? idsParam.split(',').flatMap((id) => BANKS[track].items.find((i) => i.id === id) ?? []) : []
const fromExam = listItems.length > 0

const start = plan(track)
const reviewIds = new Set(
  fromExam ? listItems.filter((i) => cards.value[i.id]).map((i) => i.id)
  : theme ? themeItems.filter((i) => cards.value[i.id]).map((i) => i.id)
  : start.reviews.map((i) => i.id))
const queue = ref<QuizItem[]>(
  fromExam ? [...listItems]
  : theme ? themeQueue(themeItems, cards.value, today.value, THEME_ROUND)
  : [...start.reviews, ...start.fresh])
const index = ref(0)
const graded = new Set<string>()
const requeued = new Set<string>()
const stats = reactive({ correct: 0, wrong: 0 })
const missed = ref<QuizItem[]>([])

const current = computed(() => queue.value[index.value])
const kind = computed(() => {
  const item = current.value
  if (!item) return undefined
  if (queue.value.findIndex((i) => i.id === item.id) < index.value) return 'again'
  return reviewIds.has(item.id) ? 'review' : 'new'
})
const notQueued = () => themeItems.filter((i) => !queue.value.some((q) => q.id === i.id))
const moreAvailable = computed(() => !fromExam && (theme ? notQueued().length > 0 : extra(track, 1).length > 0))
const exitTo = fromExam ? '/exam' : theme ? '/official' : '/'
const title = fromExam ? t('session.examMistakes') : theme ? theme.label : t(`track.${track}`)

function onDone({ correct }: { correct: boolean }) {
  const item = current.value!
  if (!graded.has(item.id)) {
    graded.add(item.id)
    // the mock exam already scheduled today's answer to these
    if (!(fromExam && cards.value[item.id]?.last === today.value)) grade(item, correct)
    stats[correct ? 'correct' : 'wrong']++
    if (!correct) missed.value.push(item)
  }
  if (!correct && !requeued.has(item.id)) {
    requeued.add(item.id)
    queue.value.push(item)
  }
  index.value++
}

// each new question starts at the top of the screen
watch(index, () => window.scrollTo({ top: 0, behavior: 'instant' }))

function learnMore() {
  queue.value.push(...(theme ? themeQueue(notQueued(), cards.value, today.value, THEME_ROUND) : extra(track, 5)))
}

function practiceMissed() {
  queue.value.push(...missed.value)
}
</script>

<template>
  <div class="space-y-4 pb-24">
    <div class="flex items-center gap-2">
      <UButton :to="exitTo" icon="i-lucide-x" variant="ghost" color="neutral" :aria-label="t('session.stop')" />
      <h1 class="min-w-0 truncate text-lg font-bold sm:text-xl" :lang="theme && !fromExam ? 'fr' : undefined">{{ title }}</h1>
      <div v-if="queue.length" class="ms-auto flex items-center gap-3 text-sm">
        <span class="flex items-center gap-1 text-success"><UIcon name="i-lucide-check" class="size-4" />{{ stats.correct }}</span>
        <span class="flex items-center gap-1 text-error"><UIcon name="i-lucide-x" class="size-4" />{{ stats.wrong }}</span>
        <span class="text-muted" dir="ltr">{{ Math.min(index + 1, queue.length) }} / {{ queue.length }}</span>
      </div>
    </div>
    <UProgress v-if="queue.length" :model-value="index" :max="queue.length" size="sm" />

    <QuizCard v-if="current" :key="`${current.id}-${index}`" :item="current" :track="track" :kind="kind" @done="onDone" />

    <template v-else>
      <UCard>
        <div class="space-y-3 text-center">
          <UIcon :name="graded.size ? 'i-lucide-party-popper' : 'i-lucide-calendar-check'" class="size-10 text-primary" />
          <template v-if="graded.size">
            <p class="text-xl font-semibold">{{ t('session.done') }}</p>
            <p class="text-sm">
              <span class="font-semibold text-success">{{ t('session.known', { n: stats.correct }) }}</span> ·
              <span class="font-semibold text-error">{{ t('session.toWork', { n: stats.wrong }) }}</span>
            </p>
            <p class="text-sm text-muted">{{ t('session.spacing') }}</p>
          </template>
          <p v-else class="text-lg font-semibold">{{ t('session.nothingDue') }}</p>
          <div class="flex flex-wrap justify-center gap-2">
            <UButton v-if="fromExam" to="/exam" icon="i-lucide-clipboard-check">{{ t('session.backToExam') }}</UButton>
            <UButton v-else-if="theme" to="/official" icon="i-lucide-list-checks">{{ t('session.backToQuestions') }}</UButton>
            <UButton v-else to="/" icon="i-lucide-sun">{{ t('common.backToToday') }}</UButton>
            <UButton v-if="missed.length" variant="outline" icon="i-lucide-rotate-ccw" @click="practiceMissed">
              {{ t('session.practiceMissed', { n: missed.length }) }}
            </UButton>
            <UButton v-if="moreAvailable" variant="outline" icon="i-lucide-plus" @click="learnMore">{{ theme ? t('session.moreTheme', { n: THEME_ROUND }) : t('session.learnMore') }}</UButton>
          </div>
        </div>
      </UCard>

      <UCard v-if="missed.length">
        <template #header><h2 class="font-semibold">{{ t('session.toRemember') }}</h2></template>
        <ul class="space-y-4 text-sm" lang="fr" dir="ltr">
          <li v-for="m in missed" :key="m.id">
            <p class="font-medium">{{ m.q }}</p>
            <p class="mt-1 flex items-start gap-1.5 font-semibold text-success">
              <UIcon name="i-lucide-check" class="mt-0.5 size-4 shrink-0" />{{ m.options[0] }}
            </p>
            <p class="mt-1 text-muted">{{ m.explain }}</p>
          </li>
        </ul>
      </UCard>
    </template>
  </div>
</template>
