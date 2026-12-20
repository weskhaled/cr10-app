/* Reels: which card comes next. Plain functions, so the rules can be tested.
   - A new item comes first as a "did you know?" card, then as a quiz a few
     cards later: learn it, do something else, then recall it. A newcomer
     starts with two straight questions, to get hooked.
   - Items already seen: due reviews come as quizzes, known ones as a quick
     true / false.
   - A missed item comes back about 5 cards later, then 15 later; a quiz
     scrolled past without answering comes back once, 8 cards later.
   - A checkpoint every 10 cards, a "goal reached" card at 40; consecutive
     cards avoid the same theme; when everything has been shown the feed
     keeps going with quizzes. */
import type { CardState, QuizItem } from '../types/study'
import { roundRobin } from './plan'
import { isDue } from './srs'

export type ReelKind = 'fact' | 'quiz' | 'tf' | 'checkpoint' | 'goal'

export interface ReelCard {
  key: string
  kind: ReelKind
  id?: string // the item, for fact / quiz / tf
  proposed?: number // tf: index in item.options shown as the answer (0 = the right one)
  again?: boolean // quiz: an item coming back after a miss or a skip
}

export const REELS = {
  goal: 40,
  checkpointEvery: 10,
  factGap: [4, 6], // a new item's quiz comes 4–6 cards after its fact
  retryGaps: [5, 15],
  skipGap: 8,
  maxRetries: 3,
  recent: 20, // when recycling, skip items shown in the last 20 cards
} as const

export interface FeedSources {
  due: QuizItem[] // due reviews, weakest first
  fresh: QuizItem[] // never seen, themes interleaved
  known: QuizItem[] // seen and not due, weakest first
  all: QuizItem[]
}

/** Splits a bank for the feed. Reading passages are left out: too long for a reel. */
export function feedSources(items: readonly QuizItem[], cards: Record<string, CardState>, today: string): FeedSources {
  const usable = items.filter((i) => !i.ctx)
  const card = (i: QuizItem) => cards[i.id]!
  const due = usable
    .filter((i) => cards[i.id] && isDue(card(i), today))
    .sort((a, b) => card(a).box - card(b).box || card(a).due.localeCompare(card(b).due))
  const fresh = roundRobin(usable.filter((i) => !cards[i.id]), (i) => i.theme)
  const known = usable.filter((i) => cards[i.id] && !isDue(card(i), today)).sort((a, b) => card(a).box - card(b).box)
  return { due, fresh, known, all: usable }
}

export interface FeedState {
  n: number // cards made so far = position of the next one
  promised: { id: string; at: number; again: boolean }[] // quizzes owed at a position
  used: Set<string> // items already introduced in this session
  retries: Map<string, number>
  lastTheme: string | null
  recent: string[]
}

export const newFeed = (): FeedState => ({ n: 0, promised: [], used: new Set(), retries: new Map(), lastTheme: null, recent: [] })

type Random = () => number

/** First unused item of a list, preferring another theme than the previous card's. */
function take(list: readonly QuizItem[], s: FeedState): QuizItem | undefined {
  let fallback: QuizItem | undefined
  for (const item of list) {
    if (s.used.has(item.id)) continue
    if (item.theme !== s.lastTheme) return item
    fallback ??= item
  }
  return fallback
}

function make(s: FeedState, pos: number, kind: 'fact' | 'quiz' | 'tf', item: QuizItem, extra: Partial<ReelCard> = {}): ReelCard {
  s.lastTheme = item.theme
  s.recent = [...s.recent, item.id].slice(-REELS.recent)
  return { key: `${kind}-${item.id}-${pos}`, kind, id: item.id, ...extra }
}

const int = (random: Random, min: number, max: number) => min + Math.floor(random() * (max - min + 1))

export function nextCard(src: FeedSources, s: FeedState, byId: (id: string) => QuizItem | undefined, random: Random = Math.random): ReelCard {
  const pos = s.n++
  if (pos === REELS.goal) return { key: `goal-${pos}`, kind: 'goal' }
  if (pos > 0 && pos % REELS.checkpointEvery === 0) return { key: `checkpoint-${pos}`, kind: 'checkpoint' }

  // a quiz owed now (after a fact, a miss or a skip), the oldest first
  const owed = s.promised.filter((p) => p.at <= pos).sort((a, b) => a.at - b.at)[0]
  const owedItem = owed && byId(owed.id)
  if (owed) s.promised.splice(s.promised.indexOf(owed), 1)
  if (owedItem) return make(s, pos, 'quiz', owedItem, owed.again ? { again: true } : {})

  // the first two cards get you going: quick wins on known items, or for a
  // newcomer a guess first (trying before learning helps the answer stick)
  const warmup = pos < 2
  if (warmup && !take(src.known, s)) {
    const guess = take(src.fresh, s)
    if (guess) {
      s.used.add(guess.id)
      return make(s, pos, 'quiz', guess)
    }
  }
  const choices = [
    { kind: 'quiz' as const, item: take(src.due, s), weight: 4 },
    { kind: 'fact' as const, item: take(src.fresh, s), weight: 3 },
    { kind: 'tf' as const, item: take(src.known, s), weight: warmup ? 100 : 2 },
  ].filter((c): c is { kind: 'quiz' | 'fact' | 'tf'; item: QuizItem; weight: number } => !!c.item)

  if (!choices.length) {
    // everything has been shown once: quizzes on items not seen lately
    const pool = src.all.filter((i) => !s.recent.includes(i.id))
    const from = pool.length ? pool : src.all
    const item = from[Math.floor(random() * from.length)]
    if (!item) return { key: `goal-${pos}`, kind: 'goal' } // empty bank
    return make(s, pos, 'quiz', item)
  }

  let r = random() * choices.reduce((sum, c) => sum + c.weight, 0)
  const choice = choices.find((c) => (r -= c.weight) < 0) ?? choices[0]!
  const { item } = choice
  s.used.add(item.id)

  // listening items have nothing to read first, and need their audio: always a quiz
  if (item.say) return make(s, pos, 'quiz', item)
  if (choice.kind === 'fact') {
    s.promised.push({ id: item.id, at: pos + int(random, REELS.factGap[0], REELS.factGap[1]), again: false })
    return make(s, pos, 'fact', item)
  }
  if (choice.kind === 'tf') {
    const proposed = random() < 0.5 ? 0 : int(random, 1, item.options.length - 1)
    return make(s, pos, 'tf', item, { proposed })
  }
  return make(s, pos, 'quiz', item)
}

/** After a card at `pos`: a missed item comes back (≈5 then ≈15 cards later), a skipped one once. */
export function onResult(s: FeedState, id: string, pos: number, result: 'right' | 'wrong' | 'skipped'): void {
  if (result === 'right') return
  const done = s.retries.get(id) ?? 0
  const pending = s.promised.some((p) => p.id === id)
  if (result === 'skipped') {
    if (pending || done >= REELS.maxRetries) return
    s.promised.push({ id, at: pos + REELS.skipGap, again: true })
    s.retries.set(id, done + 1)
    return
  }
  s.promised = s.promised.filter((p) => p.id !== id)
  const gaps = done === 0 ? REELS.retryGaps : REELS.retryGaps.slice(0, 1)
  let added = 0
  for (const gap of gaps) {
    if (done + added >= REELS.maxRetries) break
    s.promised.push({ id, at: pos + gap, again: true })
    added++
  }
  s.retries.set(id, done + added)
}
