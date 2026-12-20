/* Mock civic exam (carte de résident): 40 questions in 45 minutes, 32 right
   answers to pass. 28 knowledge questions come from the official list, 12 are
   situations (mises en situation) — those aren't published, so they come from
   our own bank. */
import type { QuizItem } from '../types/study'
import { shuffle } from './plan'

export const MOCK = { questions: 40, minutes: 45, pass: 32 } as const

/** Questions per theme (arrêté of 10 October 2025, as reported by prep sites —
    the ministry pages give only the 28 + 12 total). */
export const MOCK_SPLIT: Record<string, { know: number; sit: number }> = {
  valeurs: { know: 5, sit: 6 },
  institutions: { know: 6, sit: 0 },
  droits: { know: 5, sit: 6 },
  histoire: { know: 8, sit: 0 },
  vie: { know: 4, sit: 0 },
}

type Random = () => number

/** Draws a mock exam theme by theme; a theme short of situations borrows from
    the other themes. The order is shuffled. */
export function buildMock(items: readonly QuizItem[], random: Random = Math.random): QuizItem[] {
  const knowledge = items.filter((i) => i.source === 'official-cr' && !i.sit)
  const situations = items.filter((i) => i.sit)
  const picked: QuizItem[] = []
  let missing = 0
  for (const [theme, n] of Object.entries(MOCK_SPLIT)) {
    picked.push(...shuffle(knowledge.filter((i) => i.theme === theme), random).slice(0, n.know))
    const sits = shuffle(situations.filter((i) => i.theme === theme), random).slice(0, n.sit)
    picked.push(...sits)
    missing += n.sit - sits.length
  }
  if (missing > 0) {
    const used = new Set(picked.map((i) => i.id))
    picked.push(...shuffle(situations.filter((i) => !used.has(i.id)), random).slice(0, missing))
  }
  return shuffle(picked, random)
}

export interface Tally {
  right: number
  total: number
}

export interface MockScore {
  score: number
  total: number
  answered: number
  passed: boolean
  themes: Record<string, Tally>
  knowledge: Tally
  situations: Tally
}

/** One point per right answer; a wrong or blank answer scores 0. */
export function scoreMock(items: readonly QuizItem[], answers: readonly (number | null)[]): MockScore {
  const themes: Record<string, Tally> = {}
  const knowledge: Tally = { right: 0, total: 0 }
  const situations: Tally = { right: 0, total: 0 }
  let score = 0, answered = 0
  items.forEach((item, i) => {
    const right = answers[i] === 0
    if (answers[i] != null) answered++
    if (right) score++
    const th = (themes[item.theme] ??= { right: 0, total: 0 })
    const kind = item.sit ? situations : knowledge
    for (const tally of [th, kind]) {
      tally.total++
      if (right) tally.right++
    }
  })
  return { score, total: items.length, answered, passed: score >= MOCK.pass, themes, knowledge, situations }
}

/** Seconds left on the exam clock. */
export function secondsLeft(started: number, now: number): number {
  return Math.max(0, MOCK.minutes * 60 - Math.floor((now - started) / 1000))
}

/** 125 → "02:05". */
export function formatClock(secs: number): string {
  const s = Math.max(0, Math.round(secs))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
