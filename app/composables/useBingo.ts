// Buzzword-bingo: één kaart per onderwerp, bewaard in localStorage.
// Vakjes worden aangekruist door erop te klikken of doordat de microfoon het woord hoort.

const STORAGE_KEY = 'ai-bingo'

let initialized = false

export interface BingoEvent {
  topicId: string
  topicName: string
  lines: number // aantal nieuwe rijen
  full: boolean
}

export function useBingo() {
  const cards = useState<Record<string, BingoCard>>('bingo-cards', () => ({}))
  // Laatste bingo, voor de confetti; de component zet hem weer op null
  const celebration = useState<(BingoEvent & { at: number }) | null>('bingo-celebration', () => null)

  const { resolved } = useSettings()
  const trophies = useAchievements()
  const toast = useToast()
  const sound = useSound()
  const meeting = useMeeting()

  if (import.meta.client && !initialized) {
    initialized = true
    try {
      cards.value = sanitizeBingo(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'))
    } catch {
      cards.value = {}
    }
    watch(cards, v => localStorage.setItem(STORAGE_KEY, JSON.stringify(v)), { deep: true })
  }

  const topicOf = (id: string) => resolved.value.topics.find(t => t.id === id)

  function cardFor(topicId: string): BingoCard {
    const existing = cards.value[topicId]
    if (existing) return existing
    const card = newBingoCard(topicOf(topicId)?.texts.bingo ?? [])
    cards.value = { ...cards.value, [topicId]: card }
    return card
  }

  function newCard(topicId: string) {
    cards.value = { ...cards.value, [topicId]: newBingoCard(topicOf(topicId)?.texts.bingo ?? []) }
  }

  // Kaart bijwerken en vieren als er een rij of de hele kaart bij is gekomen
  function update(topicId: string, next: BingoCard) {
    const before = cards.value[topicId]
    const linesBefore = before ? completedLines(before).length : 0
    const fullBefore = before ? isFullCard(before) : false
    cards.value = { ...cards.value, [topicId]: next }

    const newLines = completedLines(next).length - linesBefore
    const full = !fullBefore && isFullCard(next)
    if (newLines <= 0 && !full) return

    const topicName = topicOf(topicId)?.name ?? topicId
    trophies.flag('bingo')
    if (full) trophies.flag('fullCard')
    sound.play('bingo')
    meeting.noteBingo()
    celebration.value = { topicId, topicName, lines: Math.max(newLines, 0), full, at: Date.now() }
    toast.add({
      title: full ? '🎉 VOLLE KAART! 🎉' : newLines > 1 ? `BINGO ×${newLines}!` : 'BINGO!',
      description: `${topicName}-bingo`,
      icon: 'i-lucide-party-popper',
      color: 'warning',
      duration: 5000
    })
  }

  function toggle(topicId: string, cell: number) {
    const card = cardFor(topicId)
    update(topicId, withMarked(card, [cell], !card.marked.includes(cell)))
  }

  // Spraak: alleen kaarten die al bestaan (dus die je een keer hebt geopend)
  function hear(text: string) {
    for (const [topicId, card] of Object.entries(cards.value)) {
      if (!topicOf(topicId)) continue
      const hits = matchCells(card, text)
      if (hits.length) update(topicId, withMarked(card, hits))
    }
  }

  return { cards, celebration, cardFor, newCard, toggle, hear }
}
