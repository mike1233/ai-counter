import { describe, expect, it } from 'vitest'
import {
  achievements,
  maxInWindow,
  maxTopicsInOneDay,
  maxWorkdaysInOneWeek,
  newlyUnlocked,
  sanitizeUnlocked
} from '../app/utils/achievements'
import type { AchievementContext, CountEvent } from '../app/utils/achievements'

const topics = ['ai', 'po', 'backlog'].map(id => ({ id, firstCurseAt: 1, hackedAt: 67 }))
const base: AchievementContext = { counts: {}, topics, history: [], flags: {}, customCurseCount: 0, unlocked: {} }
const ids = (ctx: Partial<AchievementContext>) => newlyUnlocked({ ...base, ...ctx }).map(a => a.id)

// Maandag 15 december 2025, 09:00 (lokale tijd)
const monday9 = new Date(2025, 11, 15, 9, 0).getTime()
const ev = (t: number, topic = 'ai', source: CountEvent['source'] = 'click'): CountEvent => ({ t, topic, source })

describe('trofeeën op basis van tellers', () => {
  it('niets bij een lege start', () => {
    expect(ids({})).toEqual([])
  })

  it('precies 69', () => {
    expect(ids({ counts: { ai: 69 } })).toEqual(['first-count', 'first-curse', 'troll-farm', 'nice'])
  })

  it('100 bij één onderwerp en 500 in totaal', () => {
    expect(ids({ counts: { ai: 120, po: 390 } })).toEqual(expect.arrayContaining(['ascension', 'regular']))
  })

  it('geen trollenfabriek als die vloek uit staat', () => {
    const noHack = topics.map(t => ({ ...t, hackedAt: null }))
    expect(ids({ counts: { ai: 80 }, topics: noHack })).not.toContain('troll-farm')
  })
})

describe('trofeeën op basis van tijd', () => {
  it('10 tellingen in 9 minuten op maandagochtend, verdeeld over de onderwerpen', () => {
    const burst = Array.from({ length: 10 }, (_, i) =>
      ev(monday9 + i * 60_000, ['ai', 'po', 'backlog'][i % 3], i === 4 ? 'mic' : 'click')
    )
    expect(ids({ history: burst, counts: { ai: 4, po: 3, backlog: 3 } })).toEqual(
      expect.arrayContaining(['first-mic', 'all-round', 'meeting-from-hell', 'monday-morning'])
    )
  })

  it('maxInWindow', () => {
    const everyMinute = Array.from({ length: 10 }, (_, i) => ev(monday9 + i * 60_000))
    expect(maxInWindow(everyMinute, 60_000)).toBe(2)
    expect(maxInWindow(everyMinute, 15 * 60_000)).toBe(10)
    expect(maxInWindow([], 60_000)).toBe(0)
  })

  it('werkweek: alle 5 werkdagen in dezelfde week', () => {
    const week = [0, 1, 2, 3, 4].map(d => ev(monday9 + d * 86_400_000))
    expect(maxWorkdaysInOneWeek(week)).toBe(5)
    expect(maxWorkdaysInOneWeek([week[0]!, week[2]!])).toBe(2)
    // Zaterdag telt niet
    expect(maxWorkdaysInOneWeek([ev(monday9 + 5 * 86_400_000)])).toBe(0)
  })

  it('onderwerpen op één dag', () => {
    expect(maxTopicsInOneDay([ev(monday9, 'ai'), ev(monday9 + 1000, 'po')], ['ai', 'po', 'backlog'])).toBe(2)
  })

  it('nachtdienst na 22:00', () => {
    expect(ids({ history: [ev(new Date(2025, 11, 16, 23, 0).getTime())] })).toContain('night-shift')
  })
})

describe('trofeeën op basis van gebeurtenissen', () => {
  it('alle eenmalige gebeurtenissen', () => {
    expect(
      ids({
        flags: { undo: 1, transfer: 1, safeMode: 1, doubleHit: 1, resetRoulette: 1 },
        customCurseCount: 1
      })
    ).toEqual(['undo', 'transfer', 'curse-maker', 'safe-mode', 'double-hit', 'reset-roulette'])
  })
})

describe('platina', () => {
  const allButPlatinum = Object.fromEntries(achievements.filter(a => a.id !== 'platinum').map(a => [a.id, 1]))

  it('komt als alle andere behaald zijn', () => {
    expect(ids({ unlocked: allButPlatinum })).toEqual(['platinum'])
  })

  it('komt in dezelfde ronde als de laatste ontbrekende', () => {
    const { nice: _, ...missingNice } = allButPlatinum
    expect(ids({ unlocked: missingNice, counts: { ai: 69 } })).toEqual(['nice', 'platinum'])
  })
})

describe('sanitizeUnlocked', () => {
  it('alleen bekende ids met een geldige datum', () => {
    expect(sanitizeUnlocked({ nice: 123, bestaatniet: 5, ascension: 'x', 'first-count': -1 })).toEqual({ nice: 123 })
    expect(sanitizeUnlocked(null)).toEqual({})
  })
})

describe('definities', () => {
  it('unieke ids', () => {
    const list = achievements.map(a => a.id)
    expect(new Set(list).size).toBe(list.length)
  })
})
