import { describe, expect, it } from 'vitest'
import type { CardState, QuizItem } from '../app/types/study'
import { BANKS } from '../app/utils/bank'
import { REELS, feedSources, newFeed, nextCard, onResult, type FeedSources, type FeedState, type ReelCard } from '../app/utils/feed'

const item = (id: string, theme: string, extra: Partial<QuizItem> = {}): QuizItem =>
  ({ id, theme, q: id, options: ['right', 'b', 'c', 'd'], explain: '', source: 'legacy', ...extra })
const card = (box: number, due: string): CardState => ({ box, due, seen: 1, lapses: 0, first: '2026-12-01', last: '2026-12-01' })

function seeded(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296)
}

function run(src: FeedSources, count: number, seed = 1, s: FeedState = newFeed()): ReelCard[] {
  const byId = new Map(src.all.map((i) => [i.id, i]))
  const random = seeded(seed)
  return Array.from({ length: count }, () => nextCard(src, s, (id) => byId.get(id), random))
}

const TODAY = '2026-12-20'

describe('feedSources', () => {
  it('splits due, never seen and known items, and leaves reading passages out', () => {
    const items = [item('due', 'a'), item('new', 'a'), item('known', 'b'), item('reading', 'b', { ctx: 'long text' })]
    const src = feedSources(items, { due: card(1, '2026-12-19'), known: card(3, '2026-12-25') }, TODAY)
    expect(src.due.map((i) => i.id)).toEqual(['due'])
    expect(src.fresh.map((i) => i.id)).toEqual(['new'])
    expect(src.known.map((i) => i.id)).toEqual(['known'])
    expect(src.all.map((i) => i.id)).not.toContain('reading')
  })
})

describe('nextCard', () => {
  const fresh = Array.from({ length: 30 }, (_, k) => item(`n${k}`, `t${k % 3}`))
  const src: FeedSources = { due: [], fresh, known: [], all: fresh }

  it('shows a new item as a fact, then quizzes it 4 to 6 cards later', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const cards = run(src, 30, seed)
      const fact = cards.findIndex((c) => c.kind === 'fact')
      const quiz = cards.findIndex((c, k) => k > fact && c.kind === 'quiz' && c.id === cards[fact]!.id)
      const gap = quiz - fact
      // a checkpoint in between can push it one card further
      expect(gap).toBeGreaterThanOrEqual(REELS.factGap[0])
      expect(gap).toBeLessThanOrEqual(REELS.factGap[1] + 1)
    }
  })

  it('puts a checkpoint every 10 cards and the goal card at 40', () => {
    const cards = run(src, 51)
    expect(cards.flatMap((c, k) => (c.kind === 'checkpoint' ? [k] : []))).toEqual([10, 20, 30, 50])
    expect(cards[REELS.goal]!.kind).toBe('goal')
  })

  it('starts with quick true / false on known items, and never asks a new item as true / false', () => {
    const known = [item('k1', 'a'), item('k2', 'b'), item('k3', 'c')]
    const cards = run({ due: [], fresh, known, all: [...fresh, ...known] }, 30)
    expect(cards.slice(0, 2).map((c) => c.kind)).toEqual(['tf', 'tf'])
    for (const c of cards.filter((c) => c.kind === 'tf')) expect(known.map((i) => i.id)).toContain(c.id)
  })

  it('starts a newcomer with two questions, then did-you-know cards', () => {
    const cards = run(src, 4)
    expect(cards.map((c) => c.kind)).toEqual(['quiz', 'quiz', 'fact', 'fact'])
    expect(new Set(cards.map((c) => c.id)).size).toBe(4)
  })

  it('asks due reviews as quizzes', () => {
    const due = [item('d1', 'a'), item('d2', 'b')]
    const cards = run({ due, fresh: [], known: [], all: due }, 2)
    expect(cards.map((c) => [c.kind, c.id])).toEqual([['quiz', 'd1'], ['quiz', 'd2']])
  })

  it('avoids two cards of the same theme in a row when it can', () => {
    const cards = run(src, 9).filter((c) => c.kind === 'fact')
    const themes = cards.map((c) => fresh.find((i) => i.id === c.id)!.theme)
    for (let k = 1; k < themes.length; k++) expect(themes[k]).not.toBe(themes[k - 1])
  })

  it('quizzes a listening item straight away', () => {
    const listening = [item('co1', 'co', { say: 'Bonjour' })]
    expect(run({ due: [], fresh: listening, known: [], all: listening }, 1)[0]).toMatchObject({ kind: 'quiz', id: 'co1' })
  })

  it('keeps going with quizzes once everything has been shown', () => {
    const few = [item('a', 'x'), item('b', 'y')]
    const cards = run({ due: few, fresh: [], known: [], all: few }, 9)
    expect(cards.every((c) => c.kind === 'quiz' && c.id)).toBe(true)
  })

  it('gives true / false a wrong proposition about half the time', () => {
    const known = Array.from({ length: 200 }, (_, k) => item(`k${k}`, `t${k % 5}`))
    const tf = run({ due: [], fresh: [], known, all: known }, 200).filter((c) => c.kind === 'tf')
    const wrong = tf.filter((c) => c.proposed !== 0).length / tf.length
    expect(wrong).toBeGreaterThan(0.3)
    expect(wrong).toBeLessThan(0.7)
    expect(tf.every((c) => c.proposed! >= 0 && c.proposed! <= 3)).toBe(true)
  })
})

describe('onResult', () => {
  it('brings a missed item back about 5 and 15 cards later', () => {
    const s = newFeed()
    onResult(s, 'x', 3, 'wrong')
    expect(s.promised).toEqual([{ id: 'x', at: 8, again: true }, { id: 'x', at: 18, again: true }])
  })

  it('brings a skipped quiz back once, and stops after 3 returns', () => {
    const s = newFeed()
    onResult(s, 'x', 3, 'skipped')
    onResult(s, 'x', 4, 'skipped')
    expect(s.promised).toEqual([{ id: 'x', at: 11, again: true }])
    onResult(s, 'x', 11, 'wrong')
    onResult(s, 'x', 16, 'wrong')
    expect(s.retries.get('x')).toBe(REELS.maxRetries)
    onResult(s, 'x', 30, 'wrong')
    expect(s.promised).toEqual([])
  })

  it('does nothing after a right answer', () => {
    const s = newFeed()
    onResult(s, 'x', 3, 'right')
    expect(s.promised).toEqual([])
  })
})

describe('with the real banks', () => {
  it('makes 100 cards for a new learner without a hole', () => {
    for (const track of ['civic', 'french'] as const) {
      const src = feedSources(BANKS[track].items, {}, TODAY)
      const cards = run(src, 100)
      expect(cards.filter((c) => c.kind === 'fact' || c.kind === 'quiz' || c.kind === 'tf').every((c) => c.id)).toBe(true)
      expect(new Set(cards.map((c) => c.key)).size).toBe(100)
    }
  })
})
