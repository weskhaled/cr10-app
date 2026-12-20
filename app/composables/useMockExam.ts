/* The mock civic exam: the run in progress (kept across reloads, so a phone
   that drops the tab doesn't lose it) and the history of finished ones. */
import { StorageSerializers } from '@vueuse/core'
import type { MockResult, MockRun, QuizItem } from '~/types/study'

const CIVIC_BY_ID = new Map(BANKS.civic.items.map((i) => [i.id, i]))

export const useMockExam = createSharedComposable(() => {
  const { cards, today, grade } = useStudy()
  const run = useLocalStorage<MockRun | null>('cr10v2:mock-run', null, { serializer: StorageSerializers.object })
  const history = useLocalStorage<MockResult[]>('cr10v2:mocks', [])

  // empty if a question is no longer in the bank (data update): that run can't be scored
  const items = computed<QuizItem[]>(() => {
    const list = (run.value?.ids ?? []).map((id) => CIVIC_BY_ID.get(id))
    return list.every(Boolean) ? (list as QuizItem[]) : []
  })
  const answers = computed(() => run.value?.answers ?? [])
  const inProgress = computed(() => !!run.value && !run.value.finished)
  const last = computed(() => history.value.at(-1) ?? null)
  const best = computed(() => (history.value.length ? Math.max(...history.value.map((r) => r.score)) : null))

  function start(strict: boolean): void {
    const list = buildMock(BANKS.civic.items)
    run.value = {
      started: Date.now(),
      finished: null,
      ids: list.map((i) => i.id),
      answers: list.map(() => null),
      flags: list.map(() => false),
      current: 0,
      strict,
    }
  }

  /** Hands the paper in: scores it, schedules the answered questions, keeps the result. */
  function finish(): void {
    const r = run.value
    if (!r || r.finished) return
    r.finished = Math.min(Date.now(), r.started + MOCK.minutes * 60_000)
    const s = scoreMock(items.value, answers.value)
    // an answer counts as the question's answer of the day, unless it was already studied today
    items.value.forEach((item, i) => {
      const a = answers.value[i]
      if (a != null && cards.value[item.id]?.last !== today.value) grade(item, a === 0)
    })
    history.value.push({
      on: today.value,
      score: s.score,
      total: s.total,
      secs: Math.round((r.finished - r.started) / 1000),
      strict: r.strict,
      themes: Object.fromEntries(Object.entries(s.themes).map(([k, v]) => [k, [v.right, v.total]])),
    })
  }

  function discard(): void {
    run.value = null
  }

  return { run, history, items, answers, inProgress, last, best, start, finish, discard }
})
