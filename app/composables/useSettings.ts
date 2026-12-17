// Alle instellingen die de gebruiker in de app kan aanpassen.
// We bewaren alleen afwijkingen van de standaard, zodat nieuwe vloeken
// of gewijzigde standaarden in de code gewoon doorkomen.

// ---------- Standaardwaarden ----------

export const defaultTexts = {
  title: 'AI-teller',
  subtitle: 'Hoe vaak iemand "gewoon AI" als oplossing aandroeg',
  hackedTitle: 'ИИ-СЧЁТЧИК',
  hackedSubtitle: 'Сколько раз кто-то предложил «просто ИИ»',
  marquee: 'AI IS DE OPLOSSING ✨',
  hackBanner: '☠ HACKED BY TROLL FARM ☠ ВЗЛОМАНО ☠ ВАШ ИИ ТЕПЕРЬ НАШ ИИ ☠',
  quotes: [...quotes] as string[],
  trollQuotes: [...trollQuotes] as string[],
  trollNames: [...trollNames] as string[],
  buttonLabels: [...buttonLabels] as string[]
}
export type Texts = typeof defaultTexts
export type TextKey = keyof Texts
export const textStringKeys = ['title', 'subtitle', 'hackedTitle', 'hackedSubtitle', 'marquee', 'hackBanner'] as const
export const textListKeys = ['quotes', 'trollQuotes', 'trollNames', 'buttonLabels'] as const

export const defaultIntensity = {
  rainMax: 60, // maximaal aantal vallende emoji
  tiltMax: 25, // maximale scheefstand van de teller in graden
  ascendSeconds: 40, // seconden per rondje bij Ascensie
  discoSeconds: 3 // seconden per kleurenrondje bij Disco
}
export type Intensity = typeof defaultIntensity
export const intensityLimits: Record<keyof Intensity, { min: number, max: number, step: number }> = {
  rainMax: { min: 0, max: 200, step: 5 },
  tiltMax: { min: 0, max: 180, step: 1 },
  ascendSeconds: { min: 2, max: 120, step: 1 },
  discoSeconds: { min: 0.3, max: 20, step: 0.1 }
}

export const primaryColors = [
  'green', 'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet',
  'purple', 'fuchsia', 'pink', 'rose', 'red', 'orange', 'amber', 'yellow', 'lime'
] as const
export type PrimaryColor = typeof primaryColors[number]

export const defaultAppearance = {
  primary: 'green' as PrimaryColor,
  counterScale: 1 // vermenigvuldiger voor de grootte van de teller
}
export type Appearance = typeof defaultAppearance

// Standaardwoorden voor de microfoon, al genormaliseerd (zie normalizeTranscript)
export const builtInMicWords = [
  { word: 'ai', label: 'AI / A.I.' },
  { word: 'a i', label: 'A I' },
  { word: 'ee ai', label: 'ee ai' },
  { word: 'ei ai', label: 'ei ai' },
  { word: 'eh ai', label: 'eh ai' },
  { word: 'artificial intelligence', label: 'artificial intelligence' },
  { word: 'kunstmatige intelligentie', label: 'kunstmatige intelligentie' }
]

export type MicMode = 'utterance' | 'mention'
export type ToastMode = 'all' | 'curses' | 'none'

export interface CurseOverride {
  enabled?: boolean
  at?: number
}

export interface Settings {
  safeMode: boolean
  curses: Partial<Record<CurseKey, CurseOverride>>
  mic: {
    language: string
    mode: MicMode
    extraWords: string[]
    disabledWords: string[]
  }
  behavior: {
    toasts: ToastMode
    shortcuts: boolean
  }
  texts: Partial<Texts>
  intensity: Partial<Intensity>
  appearance: Partial<Appearance>
}

export const defaultSettings = (): Settings => ({
  safeMode: false,
  curses: {},
  mic: { language: 'nl-NL', mode: 'utterance', extraWords: [], disabledWords: [] },
  behavior: { toasts: 'all', shortcuts: true },
  texts: {},
  intensity: {},
  appearance: {}
})

// ---------- Inlezen en controleren ----------
// Gebruikt voor localStorage én voor instellingen uit een overzet-code.

const MAX_TEXT = 200
const MAX_LIST = 50
const MAX_WORDS = 30

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const cleanText = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, MAX_TEXT) : '')
const cleanList = (v: unknown, max = MAX_LIST) =>
  Array.isArray(v) ? v.map(cleanText).filter(Boolean).slice(0, max) : []
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

export function sanitizeSettings(raw: unknown): Settings {
  const s = defaultSettings()
  if (!isObj(raw)) return s

  s.safeMode = raw.safeMode === true

  if (isObj(raw.curses)) {
    for (const c of curses) {
      const o = raw.curses[c.key]
      if (!isObj(o)) continue
      const override: CurseOverride = {}
      if (o.enabled === false) override.enabled = false
      if (typeof o.at === 'number' && Number.isFinite(o.at)) {
        const at = clamp(Math.round(o.at), 1, 9999)
        if (at !== c.at) override.at = at
      }
      if (Object.keys(override).length) s.curses[c.key] = override
    }
  }

  // Oudere versie bewaarde extraWords bovenaan
  const mic = isObj(raw.mic) ? raw.mic : {}
  if (listenLanguages.some(l => l.value === mic.language)) s.mic.language = mic.language as string
  if (mic.mode === 'mention') s.mic.mode = 'mention'
  s.mic.extraWords = [...new Set(cleanList(mic.extraWords ?? raw.extraWords, MAX_WORDS).map(normalizeTranscript).filter(Boolean))]
  s.mic.disabledWords = cleanList(mic.disabledWords).filter(w => builtInMicWords.some(b => b.word === w))

  const behavior = isObj(raw.behavior) ? raw.behavior : {}
  if (behavior.toasts === 'curses' || behavior.toasts === 'none') s.behavior.toasts = behavior.toasts
  if (behavior.shortcuts === false) s.behavior.shortcuts = false

  if (isObj(raw.texts)) {
    for (const key of textStringKeys) {
      const v = cleanText(raw.texts[key])
      if (v && v !== defaultTexts[key]) s.texts[key] = v
    }
    for (const key of textListKeys) {
      const v = cleanList(raw.texts[key])
      if (v.length) s.texts[key] = v
    }
  }

  if (isObj(raw.intensity)) {
    for (const key of Object.keys(defaultIntensity) as (keyof Intensity)[]) {
      const v = raw.intensity[key]
      if (typeof v === 'number' && Number.isFinite(v)) {
        const { min, max } = intensityLimits[key]
        s.intensity[key] = clamp(v, min, max)
      }
    }
  }

  if (isObj(raw.appearance)) {
    const a = raw.appearance
    if (primaryColors.includes(a.primary as PrimaryColor)) s.appearance.primary = a.primary as PrimaryColor
    if (typeof a.counterScale === 'number' && Number.isFinite(a.counterScale)) {
      s.appearance.counterScale = clamp(a.counterScale, 0.3, 3)
    }
  }

  return s
}

// ---------- Composable ----------

const STORAGE_KEY = 'ai-settings'
let initialized = false

export function useSettings() {
  const settings = useState<Settings>('ai-settings', defaultSettings)

  if (import.meta.client && !initialized) {
    initialized = true
    try {
      settings.value = sanitizeSettings(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}'))
    } catch {
      settings.value = defaultSettings()
    }
    watch(settings, v => localStorage.setItem(STORAGE_KEY, JSON.stringify(v)), { deep: true })
  }

  // Alles samengevoegd met de standaardwaarden: dit gebruikt de rest van de app
  const resolved = computed(() => {
    const s = settings.value
    return {
      texts: { ...defaultTexts, ...s.texts } as Texts,
      intensity: { ...defaultIntensity, ...s.intensity } as Intensity,
      appearance: { ...defaultAppearance, ...s.appearance } as Appearance,
      micWords: [
        ...builtInMicWords.map(b => b.word).filter(w => !s.mic.disabledWords.includes(w)),
        ...s.mic.extraWords
      ]
    }
  })

  // De vloekenlijst zoals hij nu geldt: met eigen drempels en aan/uit, gesorteerd op drempel
  const effectiveCurses = computed(() =>
    curses
      .map(c => ({
        ...c,
        defaultAt: c.at,
        at: settings.value.curses[c.key]?.at ?? c.at,
        enabled: settings.value.curses[c.key]?.enabled ?? true
      }))
      .sort((a, b) => a.at - b.at)
  )

  function setCurse(key: CurseKey, patch: CurseOverride) {
    const current = { ...settings.value.curses[key], ...patch }
    const base = curses.find(c => c.key === key)!
    // Terug naar standaard? Dan de override opruimen
    if (current.at === base.at) delete current.at
    if (current.enabled === true) delete current.enabled
    const next = { ...settings.value.curses }
    if (Object.keys(current).length) next[key] = current
    else delete next[key]
    settings.value.curses = next
  }

  function addWord(word: string) {
    const w = normalizeTranscript(word).slice(0, MAX_TEXT)
    const list = settings.value.mic.extraWords
    if (w && !list.includes(w) && list.length < MAX_WORDS) list.push(w)
  }

  function removeWord(word: string) {
    settings.value.mic.extraWords = settings.value.mic.extraWords.filter(w => w !== word)
  }

  function toggleBuiltInWord(word: string, enabled: boolean) {
    const rest = settings.value.mic.disabledWords.filter(w => w !== word)
    settings.value.mic.disabledWords = enabled ? rest : [...rest, word]
  }

  // Een tekst zetten; leeg of gelijk aan de standaard = terug naar standaard
  function setText(key: typeof textStringKeys[number], value: string) {
    const v = value.slice(0, MAX_TEXT)
    const texts = { ...settings.value.texts }
    if (!v.trim() || v === defaultTexts[key]) delete texts[key]
    else texts[key] = v
    settings.value.texts = texts
  }

  function setTextList(key: typeof textListKeys[number], value: string[]) {
    const v = value.map(x => x.slice(0, MAX_TEXT)).filter(x => x.trim()).slice(0, MAX_LIST)
    const texts = { ...settings.value.texts }
    if (!v.length) delete texts[key]
    else texts[key] = v
    settings.value.texts = texts
  }

  function setIntensity(key: keyof Intensity, value: number) {
    const { min, max } = intensityLimits[key]
    const intensity = { ...settings.value.intensity }
    if (value === defaultIntensity[key]) delete intensity[key]
    else intensity[key] = clamp(value, min, max)
    settings.value.intensity = intensity
  }

  function setAppearance<K extends keyof Appearance>(key: K, value: Appearance[K]) {
    const appearance = { ...settings.value.appearance }
    if (value === defaultAppearance[key]) delete appearance[key]
    else appearance[key] = value
    settings.value.appearance = appearance
  }

  const resetCurses = () => { settings.value.curses = {} }
  const resetTexts = () => { settings.value.texts = {} }
  const resetIntensity = () => { settings.value.intensity = {} }
  const resetAppearance = () => { settings.value.appearance = {} }
  const resetMic = () => { settings.value.mic = defaultSettings().mic }
  const resetAll = () => { settings.value = defaultSettings() }

  function replaceAll(raw: unknown) {
    settings.value = sanitizeSettings(raw)
  }

  return {
    settings,
    resolved,
    effectiveCurses,
    setCurse,
    addWord,
    removeWord,
    toggleBuiltInWord,
    setText,
    setTextList,
    setIntensity,
    setAppearance,
    resetCurses,
    resetTexts,
    resetIntensity,
    resetAppearance,
    resetMic,
    resetAll,
    replaceAll
  }
}
