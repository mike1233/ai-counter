// Tellers per onderwerp, het actieve onderwerp, en welke vloeken daarbij horen.

const COUNTS_KEY = 'ai-counts'
const ACTIVE_KEY = 'ai-active-topic'
const OLD_COUNT_KEY = 'ai-count' // oude versie: één teller (= AI)

let initialized = false

export function useCounter() {
  const counts = useState<Record<string, number>>('ai-counts', () => ({}))
  const activeId = useState<string>('ai-active-topic', () => 'ai')
  const { settings, resolved } = useSettings()

  if (import.meta.client && !initialized) {
    initialized = true
    try {
      const raw = JSON.parse(localStorage.getItem(COUNTS_KEY) ?? 'null')
      if (raw && typeof raw === 'object') counts.value = sanitizeCounts(raw)
      else {
        const old = Number(localStorage.getItem(OLD_COUNT_KEY) ?? 0)
        counts.value = old > 0 ? { ai: Math.floor(old) } : {}
      }
    } catch {
      counts.value = {}
    }
    activeId.value = localStorage.getItem(ACTIVE_KEY) ?? 'ai'
    watch(counts, v => localStorage.setItem(COUNTS_KEY, JSON.stringify(v)), { deep: true })
    watch(activeId, v => localStorage.setItem(ACTIVE_KEY, v))
  }

  const topics = computed(() => resolved.value.topics)
  const activeTopic = computed(() => topics.value.find(t => t.id === activeId.value) ?? topics.value[0]!)

  const countOf = (id: string) => counts.value[id] ?? 0
  function setCount(id: string, n: number) {
    counts.value = { ...counts.value, [id]: Math.max(0, Math.floor(n)) }
  }

  const safeMode = computed(() => settings.value.safeMode)

  return { counts, activeId, topics, activeTopic, countOf, setCount, safeMode }
}

// Vloeken die aan staan voor een onderwerp; in de kantoorveilige modus geen enkele
export function enabledCursesFor(topic: ResolvedTopic, safeMode: boolean) {
  return safeMode ? [] : topic.curses.filter(c => c.enabled)
}

// Vloek-status van één onderwerp
export function useCurses(topic: () => ResolvedTopic) {
  const { countOf, safeMode } = useCounter()

  const count = computed(() => countOf(topic().id))
  const enabled = computed(() => enabledCursesFor(topic(), safeMode.value))

  const unlocked = computed(() => enabled.value.filter(c => count.value >= c.at))
  const next = computed(() => enabled.value.find(c => c.at > count.value))

  const active = computed(() => new Set<string>(unlocked.value.map(c => c.key)))
  const has = (key: CurseKey) => active.value.has(key)

  // Eigen vloeken die nu actief zijn, plus de vloek die je in de instellingen aan het proberen bent
  const preview = useCursePreview()
  const { settings } = useSettings()
  const customActive = computed(() => {
    const list = unlocked.value.flatMap(c => (c.custom ? [c.custom] : []))
    const p = settings.value.customCurses.find(c => c.id === preview.value)
    return p && !list.some(c => c.id === p.id) ? [...list, p] : list
  })

  const previousAt = computed(() => unlocked.value.at(-1)?.at ?? 0)
  const progressToNext = computed(() => {
    if (!next.value) return 100
    return ((count.value - previousAt.value) / (next.value.at - previousAt.value)) * 100
  })

  // 0..1, groeit door tot 100 zodat alles geleidelijk erger wordt
  const chaos = computed(() => (safeMode.value ? 0 : Math.min(count.value / 100, 1)))

  return { count, has, unlocked, next, progressToNext, chaos, customActive }
}

// Id van de eigen vloek die je in de instellingen voorvertoont (of null)
export const useCursePreview = () => useState<string | null>('curse-preview', () => null)
