export function useCurses() {
  const count = useState('ai-count', () => 0)

  onMounted(() => {
    count.value = Number(localStorage.getItem('ai-count') ?? 0) || 0
  })
  watch(count, v => localStorage.setItem('ai-count', String(v)))

  const { settings, effectiveCurses } = useSettings()
  const safeMode = computed(() => settings.value.safeMode)

  // Alleen vloeken die aan staan tellen mee; in de kantoorveilige modus geen enkele
  const enabledCurses = computed(() => safeMode.value ? [] : effectiveCurses.value.filter(c => c.enabled))

  const unlocked = computed(() => enabledCurses.value.filter(c => count.value >= c.at))
  const next = computed(() => enabledCurses.value.find(c => c.at > count.value))

  const active = computed(() => new Set<CurseKey>(unlocked.value.map(c => c.key)))
  const has = (key: CurseKey) => active.value.has(key)

  // De vloek die precies op deze stand ontgrendeld wordt (voor de melding)
  const curseUnlockedAt = (n: number) => enabledCurses.value.find(c => c.at === n)
  const previousAt = computed(() => unlocked.value.at(-1)?.at ?? 0)
  const progressToNext = computed(() => {
    if (!next.value) return 100
    return ((count.value - previousAt.value) / (next.value.at - previousAt.value)) * 100
  })

  // 0..1, groeit door tot 100 zodat alles geleidelijk erger wordt
  const chaos = computed(() => safeMode.value ? 0 : Math.min(count.value / 100, 1))

  return { count, active, has, unlocked, next, progressToNext, chaos, safeMode, curseUnlockedAt }
}
