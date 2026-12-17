// Buzzword-bingo: kaarten maken, vakjes herkennen in spraak en rijen controleren.
// Pure logica met relatieve imports, zodat het los te testen is.
import { meetingBuzzwords } from './content'
import { countMentions, normalizeTranscript } from './speech'

export const BINGO_SIZE = 5
export const BINGO_CELLS = BINGO_SIZE * BINGO_SIZE
export const FREE_CELL = Math.floor(BINGO_CELLS / 2) // het vrije vakje in het midden
export const MAX_BINGO_TERM = 60

export interface BingoCard {
  cells: string[] // 25 vakjes; het middelste is leeg (vrij)
  marked: number[] // aangekruiste vakjes, oplopend, zonder het vrije vakje
  createdAt: number
}

// Alle rijen, kolommen en de twee diagonalen als lijst met indexen
export const bingoLines: number[][] = (() => {
  const n = BINGO_SIZE
  const range = Array.from({ length: n }, (_, i) => i)
  return [
    ...range.map(r => range.map(c => r * n + c)),
    ...range.map(c => range.map(r => r * n + c)),
    range.map(i => i * n + i),
    range.map(i => i * n + (n - 1 - i))
  ]
})()

const key = (term: string) => normalizeTranscript(term)

// Uniek (zonder op hoofdletters en leestekens te letten) en niet leeg
function uniqueTerms(terms: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of terms) {
    const t = raw.trim().slice(0, MAX_BINGO_TERM)
    const k = key(t)
    if (!k || seen.has(k)) continue
    seen.add(k)
    out.push(t)
  }
  return out
}

function shuffle<T>(list: T[], random: () => number): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  return a
}

// Nieuwe kaart: 24 willekeurige termen, aangevuld met vergadertaal als de lijst te kort is
export function newBingoCard(terms: string[], random: () => number = Math.random): BingoCard {
  const own = shuffle(uniqueTerms(terms), random).slice(0, BINGO_CELLS - 1)
  const ownKeys = new Set(own.map(key))
  const extra = shuffle(
    uniqueTerms(meetingBuzzwords).filter(t => !ownKeys.has(key(t))),
    random
  ).slice(0, BINGO_CELLS - 1 - own.length)
  const picked = shuffle([...own, ...extra], random)
  const cells = [...picked.slice(0, FREE_CELL), '', ...picked.slice(FREE_CELL)]
  return { cells, marked: [], createdAt: Date.now() }
}

const isMarked = (card: BingoCard, i: number) => i === FREE_CELL || card.marked.includes(i)

export function completedLines(card: BingoCard): number[][] {
  return bingoLines.filter(line => line.every(i => isMarked(card, i)))
}

export function isFullCard(card: BingoCard): boolean {
  return card.cells.every((_, i) => isMarked(card, i))
}

// Welke vakjes (nog niet aangekruist) worden in deze tekst genoemd?
export function matchCells(card: BingoCard, text: string): number[] {
  const found: number[] = []
  card.cells.forEach((term, i) => {
    if (i === FREE_CELL || !term || card.marked.includes(i)) return
    if (countMentions(text, [key(term)]) > 0) found.push(i)
  })
  return found
}

export function withMarked(card: BingoCard, cells: number[], on = true): BingoCard {
  const set = new Set(card.marked)
  for (const i of cells) {
    if (i === FREE_CELL || i < 0 || i >= BINGO_CELLS) continue
    if (on) set.add(i)
    else set.delete(i)
  }
  return { ...card, marked: [...set].toSorted((a, b) => a - b) }
}

// Controleren bij het inlezen uit localStorage
export function sanitizeBingo(raw: unknown): Record<string, BingoCard> {
  const out: Record<string, BingoCard> = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [topicId, c] of Object.entries(raw)) {
    if (!/^[a-z0-9-]{1,40}$/.test(topicId) || !c || typeof c !== 'object') continue
    const cells: unknown = Reflect.get(c, 'cells')
    const marked: unknown = Reflect.get(c, 'marked')
    const createdAt: unknown = Reflect.get(c, 'createdAt')
    if (!Array.isArray(cells) || cells.length !== BINGO_CELLS) continue
    const cleanCells = cells.map((t, i) =>
      i === FREE_CELL || typeof t !== 'string' ? '' : t.trim().slice(0, MAX_BINGO_TERM)
    )
    const cleanMarked = Array.isArray(marked)
      ? [
          ...new Set(
            marked.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < BINGO_CELLS && i !== FREE_CELL)
          )
        ]
      : []
    out[topicId] = {
      cells: cleanCells,
      marked: cleanMarked.toSorted((a, b) => a - b),
      createdAt: typeof createdAt === 'number' && Number.isFinite(createdAt) ? createdAt : Date.now()
    }
  }
  return out
}
