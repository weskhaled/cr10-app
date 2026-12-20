import { describe, expect, it } from 'vitest'
import type { QuizItem } from '../app/types/study'
import { BANKS } from '../app/utils/bank'
import { MOCK, MOCK_SPLIT, buildMock, formatClock, scoreMock, secondsLeft } from '../app/utils/mock'

const item = (id: string, theme: string, extra: Partial<QuizItem> = {}): QuizItem =>
  ({ id, theme, q: id, options: ['right', 'b', 'c', 'd'], explain: '', source: 'official-cr', ...extra })

// seeded random, so a failing draw can be replayed
function seeded(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296)
}

describe('MOCK_SPLIT', () => {
  it('adds up to 28 knowledge questions + 12 situations = 40', () => {
    const split = Object.values(MOCK_SPLIT)
    expect(split.reduce((n, s) => n + s.know, 0)).toBe(28)
    expect(split.reduce((n, s) => n + s.sit, 0)).toBe(12)
    expect(split.reduce((n, s) => n + s.know + s.sit, 0)).toBe(MOCK.questions)
  })
})

describe('buildMock', () => {
  it('draws 40 different questions with the split per theme, from the real banks', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const exam = buildMock(BANKS.civic.items, seeded(seed))
      expect(exam).toHaveLength(MOCK.questions)
      expect(new Set(exam.map((i) => i.id)).size).toBe(MOCK.questions)
      const knowledge = exam.filter((i) => !i.sit)
      expect(knowledge.every((i) => i.source === 'official-cr')).toBe(true)
      expect(exam.filter((i) => i.sit)).toHaveLength(12)
      for (const [theme, n] of Object.entries(MOCK_SPLIT)) {
        expect(knowledge.filter((i) => i.theme === theme), theme).toHaveLength(n.know)
      }
    }
  })

  it('takes situations from their theme first, then borrows from other themes', () => {
    const items = [
      ...Object.entries(MOCK_SPLIT).flatMap(([theme, n]) => Array.from({ length: n.know }, (_, k) => item(`${theme}-k${k}`, theme))),
      ...Array.from({ length: 3 }, (_, k) => item(`valeurs-s${k}`, 'valeurs', { sit: true, source: 'legacy' })),
      ...Array.from({ length: 6 }, (_, k) => item(`droits-s${k}`, 'droits', { sit: true, source: 'legacy' })),
      ...Array.from({ length: 5 }, (_, k) => item(`vie-s${k}`, 'vie', { sit: true, source: 'legacy' })),
    ]
    const exam = buildMock(items, seeded(7))
    const sits = exam.filter((i) => i.sit)
    expect(sits).toHaveLength(12)
    expect(sits.filter((i) => i.theme === 'valeurs')).toHaveLength(3)
    expect(sits.filter((i) => i.theme === 'droits')).toHaveLength(6)
    expect(sits.filter((i) => i.theme === 'vie')).toHaveLength(3)
  })

  it('never uses a legacy question as a knowledge question', () => {
    const items = [item('legacy', 'histoire', { source: 'legacy' }), item('official', 'histoire')]
    expect(buildMock(items, seeded(1)).map((i) => i.id)).toEqual(['official'])
  })
})

describe('scoreMock', () => {
  const items = [item('a', 'valeurs'), item('b', 'valeurs', { sit: true }), item('c', 'histoire'), item('d', 'histoire')]

  it('gives 1 point per right answer and 0 for a wrong or blank one', () => {
    const s = scoreMock(items, [0, 2, null, 0])
    expect(s).toMatchObject({ score: 2, total: 4, answered: 3, passed: false })
    expect(s.themes).toEqual({ valeurs: { right: 1, total: 2 }, histoire: { right: 1, total: 2 } })
    expect(s.knowledge).toEqual({ right: 2, total: 3 })
    expect(s.situations).toEqual({ right: 0, total: 1 })
  })

  it('passes at 32 right answers out of 40', () => {
    const forty = Array.from({ length: 40 }, (_, k) => item(`q${k}`, 'vie'))
    const answers = (right: number) => forty.map((_, k) => (k < right ? 0 : 1))
    expect(scoreMock(forty, answers(31)).passed).toBe(false)
    expect(scoreMock(forty, answers(32)).passed).toBe(true)
  })
})

describe('clock', () => {
  it('counts down 45 minutes from the start and stops at 0', () => {
    const start = 1_000_000
    expect(secondsLeft(start, start)).toBe(45 * 60)
    expect(secondsLeft(start, start + 61_500)).toBe(45 * 60 - 61)
    expect(secondsLeft(start, start + 50 * 60_000)).toBe(0)
  })
  it('formats as mm:ss', () => {
    expect(formatClock(2700)).toBe('45:00')
    expect(formatClock(125)).toBe('02:05')
    expect(formatClock(-3)).toBe('00:00')
  })
})
