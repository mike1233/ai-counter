import { describe, expect, it } from 'vitest'
import {
  BINGO_CELLS,
  bingoLines,
  completedLines,
  FREE_CELL,
  isFullCard,
  matchCells,
  newBingoCard,
  sanitizeBingo,
  withMarked,
  type BingoCard
} from '../app/utils/bingo'
import { builtInTopics, meetingBuzzwords } from '../app/utils/content'

// Voorspelbare "willekeur" voor de tests
function seeded(seed = 1) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

describe('bingoLines', () => {
  it('5 rijen, 5 kolommen en 2 diagonalen', () => {
    expect(bingoLines).toHaveLength(12)
    expect(bingoLines[0]).toEqual([0, 1, 2, 3, 4])
    expect(bingoLines[5]).toEqual([0, 5, 10, 15, 20])
    expect(bingoLines[10]).toEqual([0, 6, 12, 18, 24])
    expect(bingoLines[11]).toEqual([4, 8, 12, 16, 20])
  })
})

describe('newBingoCard', () => {
  it('25 vakjes met een vrij midden en 24 unieke termen', () => {
    const card = newBingoCard(builtInTopics[0]!.texts.bingo, seeded())
    expect(card.cells).toHaveLength(BINGO_CELLS)
    expect(card.cells[FREE_CELL]).toBe('')
    const terms = card.cells.filter(Boolean)
    expect(terms).toHaveLength(24)
    expect(new Set(terms.map(t => t.toLowerCase())).size).toBe(24)
    expect(card.marked).toEqual([])
  })

  it('vult een korte lijst aan met vergadertaal, zonder dubbele', () => {
    const card = newBingoCard(['Synergie', 'koffie', 'KOFFIE!'], seeded(7))
    const terms = card.cells.filter(Boolean)
    expect(terms).toHaveLength(24)
    expect(terms).toContain('koffie')
    expect(terms.filter(t => t.toLowerCase() === 'synergie')).toHaveLength(1)
    expect(terms.filter(t => meetingBuzzwords.includes(t)).length).toBeGreaterThanOrEqual(21)
  })

  it('elk ingebouwd onderwerp heeft genoeg eigen bingowoorden', () => {
    for (const t of builtInTopics) expect(t.texts.bingo.length).toBeGreaterThanOrEqual(24)
  })
})

function cardWith(terms: string[]): BingoCard {
  const cells = Array.from({ length: BINGO_CELLS }, (_, i) => (i === FREE_CELL ? '' : (terms[i] ?? `woord${i}`)))
  return { cells, marked: [], createdAt: 1 }
}

describe('lijnen en volle kaart', () => {
  it('het vrije vakje telt mee in de middelste rij', () => {
    const card = withMarked(cardWith([]), [10, 11, 13, 14])
    expect(completedLines(card)).toEqual([[10, 11, 12, 13, 14]])
  })

  it('volle kaart', () => {
    const all = Array.from({ length: BINGO_CELLS }, (_, i) => i)
    const card = withMarked(cardWith([]), all)
    expect(card.marked).toHaveLength(24)
    expect(isFullCard(card)).toBe(true)
    expect(completedLines(card)).toHaveLength(12)
  })

  it('uitvinken en ongeldige vakjes negeren', () => {
    let card = withMarked(cardWith([]), [3, 1, FREE_CELL, 99, -1])
    expect(card.marked).toEqual([1, 3])
    card = withMarked(card, [1], false)
    expect(card.marked).toEqual([3])
  })
})

describe('matchCells', () => {
  const card = cardWith(['ChatGPT', 'vector database', 'AI', "won't fix", 'later'])

  it('herkent losse woorden en zinnen, ongeacht hoofdletters en leestekens', () => {
    expect(matchCells(card, 'Vraag het aan chatgpt, of zet het in een Vector-Database')).toEqual([0, 1])
    expect(matchCells(card, 'dat wordt een wont fix')).toEqual([])
    expect(matchCells(card, "dat wordt een won't fix")).toEqual([3])
  })

  it('alleen hele woorden', () => {
    expect(matchCells(card, 'we doen het laterna wel')).toEqual([])
    expect(matchCells(card, 'mail')).toEqual([])
  })

  it('slaat aangekruiste vakjes over', () => {
    expect(matchCells(withMarked(card, [0]), 'chatgpt en later')).toEqual([4])
  })
})

describe('sanitizeBingo', () => {
  it('houdt geldige kaarten en ruimt de rest op', () => {
    const good = cardWith(['a'])
    const raw = {
      ai: { ...good, marked: [1, 1, FREE_CELL, 30, 'x', 2.5, 4] },
      'Slecht Id!': good,
      po: { cells: ['te', 'kort'], marked: [] },
      backlog: { cells: good.cells.map((c, i) => (i === 0 ? 42 : c)), marked: 'nee', createdAt: 'gisteren' }
    }
    const out = sanitizeBingo(raw)
    expect(Object.keys(out)).toEqual(['ai', 'backlog'])
    expect(out.ai!.marked).toEqual([1, 4])
    expect(out.backlog!.cells[0]).toBe('')
    expect(out.backlog!.marked).toEqual([])
    expect(typeof out.backlog!.createdAt).toBe('number')
    expect(sanitizeBingo('onzin')).toEqual({})
  })
})
