/* One Reels session: the cards made so far, your answers, the combo.
   A quiz answer is also the item's answer of the day (spaced repetition),
   unless it was already studied today; facts and true / false don't schedule. */
import audio from '~/data/audio.json'
import type { QuizItem } from '~/types/study'
import type { ReelCard } from '~/utils/feed'

export type ReelSource = 'civic' | 'french' | 'mix'

export interface ReelResult {
  picked: number // quiz: index in item.options; tf: 1 = "true", 0 = "false"
  right: boolean
}

const CLIPS = (audio as { clips: Record<string, { sec: number }> }).clips
const LOOKAHEAD = 3 // cards made ahead of the one on screen, so a missed item comes back close to on time

export function useReels() {
  const { cards, today, grade } = useStudy()
  const base = useRuntimeConfig().app.baseURL
  const source = useLocalStorage<ReelSource>('cr10v2:reels-source', 'civic')
  const sound = useLocalStorage('cr10v2:reels-sound', false)

  const feed = ref<ReelCard[]>([])
  const results = ref<Record<string, ReelResult>>({})
  const stats = reactive({ answered: 0, right: 0, combo: 0, best: 0, missed: [] as string[] })
  let state = newFeed()
  let sources = feedSources([], {}, today.value)

  const pool = (): QuizItem[] => (source.value === 'mix' ? [...BANKS.civic.items, ...BANKS.french.items] : BANKS[source.value].items)

  /** Starts a new session from the current source (a snapshot of your progress). */
  function restart(): void {
    sources = feedSources(pool(), cards.value, today.value)
    state = newFeed()
    feed.value = []
    results.value = {}
    Object.assign(stats, { answered: 0, right: 0, combo: 0, best: 0, missed: [] })
    fill(0)
  }

  /** Makes sure the cards after the one on screen exist. */
  function fill(active: number): void {
    while (feed.value.length < active + 1 + LOOKAHEAD) feed.value.push(nextCard(sources, state, itemById))
  }

  function record(card: ReelCard, pos: number, right: boolean) {
    stats.answered++
    if (right) {
      stats.right++
      stats.combo++
      stats.best = Math.max(stats.best, stats.combo)
    } else {
      stats.combo = 0
      if (!stats.missed.includes(card.id!)) stats.missed.push(card.id!)
    }
    onResult(state, card.id!, pos, right ? 'right' : 'wrong')
    if ('vibrate' in navigator) navigator.vibrate(right ? 12 : [30, 40, 30])
  }

  /** Quiz: `picked` is an index in item.options (0 = right). */
  function answerQuiz(card: ReelCard, pos: number, picked: number): void {
    const item = itemById(card.id!)
    if (!item || results.value[card.key]) return
    const right = picked === 0
    results.value[card.key] = { picked, right }
    if (cards.value[item.id]?.last !== today.value) grade(item, right)
    record(card, pos, right)
  }

  /** True / false: `saidTrue` is your answer about the proposition shown. */
  function answerTf(card: ReelCard, pos: number, saidTrue: boolean): void {
    if (results.value[card.key]) return
    const right = (card.proposed === 0) === saidTrue
    results.value[card.key] = { picked: saidTrue ? 1 : 0, right }
    record(card, pos, right)
  }

  /** A quiz or true / false scrolled past without an answer comes back later. */
  function skipped(card: ReelCard, pos: number): void {
    if ((card.kind === 'quiz' || card.kind === 'tf') && card.id && !results.value[card.key]) onResult(state, card.id, pos, 'skipped')
  }

  // one shared player for the clips (question, pause, answer — read in French)
  let player: HTMLAudioElement | null = null
  const playing = ref<string | null>(null)
  const hasClip = (id?: string) => !!id && !!CLIPS[id]
  function play(id: string): void {
    stopSpeech()
    player ??= new Audio()
    player.onended = () => (playing.value = null)
    player.src = `${base}audio/${id}.m4a`
    player.play().then(() => (playing.value = id)).catch(() => (playing.value = null))
  }
  function stop(): void {
    player?.pause()
    playing.value = null
    stopSpeech()
  }
  onBeforeUnmount(stop)

  watch(source, restart)
  restart()

  return { source, sound, feed, results, stats, fill, restart, answerQuiz, answerTf, skipped, hasClip, play, stop, playing }
}
