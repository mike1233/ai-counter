// Trofeeën bijhouden: geschiedenis van tellingen, eenmalige gebeurtenissen,
// behaalde trofeeën en een wachtrij voor de "Trofee ontgrendeld"-melding.

const UNLOCKED_KEY = 'ai-achievements'
const HISTORY_KEY = 'ai-history'
const FLAGS_KEY = 'ai-flags'
const MAX_HISTORY = 5000

let initialized = false

function loadJson(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function sanitizeHistory(raw: unknown): CountEvent[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter(
      (e): e is CountEvent =>
        !!e &&
        typeof e === 'object' &&
        typeof e.t === 'number' &&
        Number.isFinite(e.t) &&
        typeof e.topic === 'string' &&
        /^[a-z0-9-]{1,40}$/.test(e.topic) &&
        ['click', 'key', 'mic'].includes(e.source)
    )
    .toSorted((a, b) => a.t - b.t)
    .slice(-MAX_HISTORY)
}

function sanitizeFlags(raw: unknown): Partial<Record<FlagKey, number>> {
  const out: Partial<Record<FlagKey, number>> = {}
  if (!raw || typeof raw !== 'object') return out
  for (const k of flagKeys) {
    const v: unknown = Reflect.get(raw, k)
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v
  }
  return out
}

export function useAchievements() {
  const unlocked = useState<Record<string, number>>('ach-unlocked', () => ({}))
  const history = useState<CountEvent[]>('ach-history', () => [])
  const flags = useState<Partial<Record<FlagKey, number>>>('ach-flags', () => ({}))
  // Wachtrij voor de melding; de melding-component haalt ze er één voor één af
  const queue = useState<AchievementDef[]>('ach-queue', () => [])

  const { settings, resolved } = useSettings()
  const { counts } = useCounter()
  const sound = useSound()

  const context = computed<AchievementContext>(() => ({
    counts: counts.value,
    topics: resolved.value.topics.map(t => {
      // Ongeacht de kantoorveilige modus: het gaat om de stand, niet om wat je ziet
      const enabled = t.curses.filter(c => c.enabled)
      return {
        id: t.id,
        firstCurseAt: enabled[0]?.at ?? null,
        hackedAt: enabled.find(c => c.key === 'hacked')?.at ?? null
      }
    }),
    history: history.value,
    flags: flags.value,
    customCurseCount: settings.value.customCurses.length,
    unlocked: unlocked.value
  }))

  // silent: alleen opslaan, geen meldingen (bij de eerste start)
  function evaluate(silent = false) {
    const found = newlyUnlocked(context.value)
    if (!found.length) return []
    const now = Date.now()
    const next = { ...unlocked.value }
    for (const a of found) next[a.id] = now
    unlocked.value = next
    if (!silent) {
      sound.play('trophy')
      if (settings.value.behavior.achievementPopups) queue.value = [...queue.value, ...found]
    }
    return found
  }

  if (import.meta.client && !initialized) {
    initialized = true
    unlocked.value = sanitizeUnlocked(loadJson(UNLOCKED_KEY))
    history.value = sanitizeHistory(loadJson(HISTORY_KEY))
    flags.value = sanitizeFlags(loadJson(FLAGS_KEY))

    watch(unlocked, v => localStorage.setItem(UNLOCKED_KEY, JSON.stringify(v)), { deep: true })
    watch(history, v => localStorage.setItem(HISTORY_KEY, JSON.stringify(v)), { deep: true })
    watch(flags, v => localStorage.setItem(FLAGS_KEY, JSON.stringify(v)), { deep: true })

    // Kantoorveilig aanzetten = trofee
    watch(
      () => settings.value.safeMode,
      on => {
        if (on) flag('safeMode')
      }
    )

    // Bij elke verandering opnieuw kijken; in één tik samengevoegd
    watch(
      () => [
        counts.value,
        history.value.length,
        flags.value,
        settings.value.customCurses.length,
        settings.value.topics
      ],
      () => evaluate(),
      { deep: true }
    )

    // Eerste start: wat je al verdiend had stil toekennen, met één samenvattende melding
    const toast = useToast()
    onMounted(() => {
      const found = evaluate(true)
      if (found.length) {
        toast.add({
          title: `Je had al ${found.length} ${found.length === 1 ? 'trofee' : 'trofeeën'} verdiend!`,
          description: 'Bekijk ze in de trofeeënkast (🏆 onderaan).',
          icon: 'i-lucide-trophy',
          color: 'warning',
          duration: 6000
        })
      }
    })
  }

  function record(topic: string, source: CountSource) {
    const next = [...history.value, { t: Date.now(), topic, source }]
    history.value = next.length > MAX_HISTORY ? next.slice(-MAX_HISTORY) : next
  }

  function flag(key: FlagKey) {
    if (!flags.value[key]) flags.value = { ...flags.value, [key]: Date.now() }
  }

  // Behaalde trofeeën van een ander device erbij (vroegste datum telt)
  function merge(incoming: Record<string, number>) {
    const next = { ...unlocked.value }
    for (const [id, t] of Object.entries(sanitizeUnlocked(incoming))) {
      next[id] = next[id] ? Math.min(next[id], t) : t
    }
    unlocked.value = next
  }

  function clearAll() {
    unlocked.value = {}
    history.value = []
    flags.value = {}
    queue.value = []
    // Wat je met je huidige standen al haalt meteen terug, zonder stortvloed aan meldingen
    evaluate(true)
  }

  const points = computed(() =>
    achievements.filter(a => unlocked.value[a.id]).reduce((sum, a) => sum + tiers[a.tier].points, 0)
  )

  return { unlocked, history, flags, queue, context, points, record, flag, merge, clearAll, evaluate }
}
