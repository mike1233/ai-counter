// Alle instellingen die de gebruiker in de app kan aanpassen.
// We bewaren alleen afwijkingen van de standaard, zodat nieuwe vloeken
// of gewijzigde standaarden in de code gewoon doorkomen.
//
// Per onderwerp (AI, Product owner, Backlog, eigen onderwerpen): naam, icoon, emoji,
// microfoonwoorden, teksten en vloeken. Globaal: kantoorveilig, gedrag, microfoon-taal
// en telwijze, intensiteit en uiterlijk.

// ---------- Globale standaardwaarden ----------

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

export type MicMode = 'utterance' | 'mention'
export type ToastMode = 'all' | 'curses' | 'none'

// ---------- Vorm van de instellingen ----------

export interface CurseOverride {
  enabled?: boolean
  at?: number
}

export interface TopicConfig {
  id: string
  name?: string // verplicht bij eigen onderwerpen
  icon?: string
  emoji?: string[]
  words?: string[] // vervangt de standaardwoorden als gezet
  texts: Partial<TopicTexts>
  curses: Record<string, CurseOverride> // sleutel = ingebouwde vloek of id van een eigen vloek
}

export interface Settings {
  safeMode: boolean
  topics: TopicConfig[]
  customCurses: CustomCurse[]
  mic: {
    language: string
    mode: MicMode
  }
  behavior: {
    toasts: ToastMode
    shortcuts: boolean
    achievementPopups: boolean
  }
  intensity: Partial<Intensity>
  appearance: Partial<Appearance>
}

export interface EffectiveCurse {
  key: string // CurseKey of id van een eigen vloek
  custom?: CustomCurse
  name: string
  at: number
  defaultAt: number
  enabled: boolean
}

export interface ResolvedTopic {
  id: string
  name: string
  icon: string
  emoji: string[]
  words: string[]
  texts: TopicTexts
  curses: EffectiveCurse[] // gesorteerd op drempel
  builtIn: boolean
  defaults: TopicDefaults
  config: TopicConfig
}

const defaultTopicConfigs = (): TopicConfig[] => builtInTopics.map(t => ({ id: t.id, texts: {}, curses: {} }))

export const defaultSettings = (): Settings => ({
  safeMode: false,
  topics: defaultTopicConfigs(),
  customCurses: [],
  mic: { language: 'nl-NL', mode: 'utterance' },
  behavior: { toasts: 'all', shortcuts: true, achievementPopups: true },
  intensity: {},
  appearance: {}
})

export function topicDefaults(config: TopicConfig): TopicDefaults {
  return builtInTopics.find(t => t.id === config.id) ?? genericTopic(config.id, config.name ?? 'Onderwerp')
}

// Alle vloeken met hun standaarddrempel: ingebouwd en eigen
export function curseCatalog(customCurses: CustomCurse[]) {
  return [
    ...curses.map(c => ({ key: c.key as string, name: c.name, at: c.at, custom: undefined as CustomCurse | undefined })),
    ...customCurses.map(c => ({ key: c.id, name: c.name || 'Naamloze vloek', at: Number(c.at) || 15, custom: c }))
  ]
}

export function resolveTopic(config: TopicConfig, customCurses: CustomCurse[] = []): ResolvedTopic {
  const d = topicDefaults(config)
  return {
    id: config.id,
    name: config.name ?? d.name,
    icon: config.icon ?? d.icon,
    emoji: config.emoji?.length ? config.emoji : d.emoji,
    words: config.words ?? d.words,
    texts: { ...d.texts, ...config.texts },
    curses: curseCatalog(customCurses)
      .map(c => ({
        key: c.key,
        name: c.name,
        custom: c.custom,
        defaultAt: c.at,
        at: config.curses[c.key]?.at ?? c.at,
        enabled: config.curses[c.key]?.enabled ?? true
      }))
      .sort((a, b) => a.at - b.at),
    builtIn: builtInTopics.some(t => t.id === config.id),
    defaults: d,
    config
  }
}

// ---------- Inlezen en controleren ----------
// Gebruikt voor localStorage én voor instellingen uit een overzet-code.

const MAX_TEXT = 200
const MAX_LIST = 50
const MAX_WORDS = 30
const MAX_EMOJI = 10
const TOPIC_ID = /^[a-z0-9-]{1,40}$/

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const cleanText = (v: unknown, max = MAX_TEXT) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const cleanList = (v: unknown, max = MAX_LIST) =>
  Array.isArray(v) ? v.map(x => cleanText(x)).filter(Boolean).slice(0, max) : []
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i])

const cleanWords = (v: unknown) =>
  [...new Set(cleanList(v, MAX_WORDS).map(normalizeTranscript).filter(Boolean))]

function sanitizeTexts(raw: unknown, defaults: TopicTexts): Partial<TopicTexts> {
  const out: Partial<TopicTexts> = {}
  if (!isObj(raw)) return out
  for (const key of textStringKeys) {
    const v = cleanText(raw[key])
    if (v && v !== defaults[key]) out[key] = v
  }
  for (const key of textListKeys) {
    const v = cleanList(raw[key])
    if (v.length && !sameList(v, defaults[key])) out[key] = v
  }
  return out
}

function sanitizeCurses(raw: unknown, catalog: { key: string, at: number }[]): Record<string, CurseOverride> {
  const out: Record<string, CurseOverride> = {}
  if (!isObj(raw)) return out
  for (const c of catalog) {
    const o = raw[c.key]
    if (!isObj(o)) continue
    const override: CurseOverride = {}
    if (o.enabled === false) override.enabled = false
    if (typeof o.at === 'number' && Number.isFinite(o.at)) {
      const at = clamp(Math.round(o.at), 1, 9999)
      if (at !== c.at) override.at = at
    }
    if (Object.keys(override).length) out[c.key] = override
  }
  return out
}

function sanitizeTopic(raw: unknown, catalog: { key: string, at: number }[]): TopicConfig | null {
  if (!isObj(raw) || typeof raw.id !== 'string' || !TOPIC_ID.test(raw.id)) return null
  const builtIn = builtInTopics.find(t => t.id === raw.id)
  const name = cleanText(raw.name, 40)
  if (!builtIn && !name) return null

  const t: TopicConfig = { id: raw.id, texts: {}, curses: {} }
  if (name && (!builtIn || name !== builtIn.name)) t.name = name
  const d = topicDefaults(t)

  if (typeof raw.icon === 'string' && topicIcons.includes(raw.icon) && raw.icon !== d.icon) t.icon = raw.icon
  const emoji = Array.isArray(raw.emoji) ? raw.emoji.flatMap(e => splitEmoji(cleanText(e, 32))).slice(0, MAX_EMOJI) : []
  if (emoji.length && !sameList(emoji, d.emoji)) t.emoji = emoji
  if (Array.isArray(raw.words)) {
    const words = cleanWords(raw.words)
    if (!sameList(words, d.words)) t.words = words
  }
  t.texts = sanitizeTexts(raw.texts, d.texts)
  t.curses = sanitizeCurses(raw.curses, catalog)
  return t
}

export function sanitizeSettings(raw: unknown): Settings {
  const s = defaultSettings()
  if (!isObj(raw)) return s

  s.safeMode = raw.safeMode === true

  // Eigen vloeken eerst: de onderwerpen verwijzen ernaar
  if (Array.isArray(raw.customCurses)) {
    const seen = new Set<string>()
    for (const r of raw.customCurses) {
      const c = sanitizeCustomCurse(r)
      if (c && !seen.has(c.id) && s.customCurses.length < MAX_CUSTOM_CURSES) {
        seen.add(c.id)
        s.customCurses.push(c)
      }
    }
  }
  const catalog = curseCatalog(s.customCurses)

  if (Array.isArray(raw.topics)) {
    const seen = new Set<string>()
    const topics: TopicConfig[] = []
    for (const r of raw.topics) {
      const t = sanitizeTopic(r, catalog)
      if (t && !seen.has(t.id) && topics.length < MAX_TOPICS) {
        seen.add(t.id)
        topics.push(t)
      }
    }
    if (topics.length) s.topics = topics
  } else {
    // Oudere versie: één onderwerp (AI) met teksten, vloeken en woorden bovenaan
    const ai = s.topics[0]!
    const aiDefaults = topicDefaults(ai)
    ai.texts = sanitizeTexts(raw.texts, aiDefaults.texts)
    ai.curses = sanitizeCurses(raw.curses, catalog)
    const oldMic = isObj(raw.mic) ? raw.mic : {}
    const extra = cleanWords(oldMic.extraWords ?? raw.extraWords)
    const disabled = cleanList(oldMic.disabledWords)
    if (extra.length || disabled.length) {
      ai.words = [...new Set([...aiDefaults.words.filter(w => !disabled.includes(w)), ...extra])]
    }
  }

  const mic = isObj(raw.mic) ? raw.mic : {}
  if (listenLanguages.some(l => l.value === mic.language)) s.mic.language = mic.language as string
  if (mic.mode === 'mention') s.mic.mode = 'mention'

  const behavior = isObj(raw.behavior) ? raw.behavior : {}
  if (behavior.toasts === 'curses' || behavior.toasts === 'none') s.behavior.toasts = behavior.toasts
  if (behavior.shortcuts === false) s.behavior.shortcuts = false
  if (behavior.achievementPopups === false) s.behavior.achievementPopups = false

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
      topics: s.topics.map(t => resolveTopic(t, s.customCurses)),
      intensity: { ...defaultIntensity, ...s.intensity } as Intensity,
      appearance: { ...defaultAppearance, ...s.appearance } as Appearance
    }
  })

  const topicConfig = (id: string) => settings.value.topics.find(t => t.id === id)

  // ----- Onderwerpen beheren -----

  function addTopic(name: string): string | null {
    const clean = name.trim().slice(0, 40)
    if (!clean || settings.value.topics.length >= MAX_TOPICS) return null
    const id = `t-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
    settings.value.topics.push({ id, name: clean, texts: {}, curses: {} })
    return id
  }

  function removeTopic(id: string) {
    if (settings.value.topics.length <= 1) return
    settings.value.topics = settings.value.topics.filter(t => t.id !== id)
  }

  function moveTopic(id: string, direction: -1 | 1) {
    const list = [...settings.value.topics]
    const i = list.findIndex(t => t.id === id)
    const j = i + direction
    if (i < 0 || j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j]!, list[i]!]
    settings.value.topics = list
  }

  function setTopicName(id: string, name: string) {
    const t = topicConfig(id)
    if (!t) return
    const clean = name.slice(0, 40)
    const builtIn = builtInTopics.find(b => b.id === id)
    if (builtIn && (!clean.trim() || clean === builtIn.name)) delete t.name
    else if (clean.trim()) t.name = clean
  }

  function setTopicIcon(id: string, icon: string) {
    const t = topicConfig(id)
    if (!t || !topicIcons.includes(icon)) return
    if (icon === topicDefaults(t).icon) delete t.icon
    else t.icon = icon
  }

  function setTopicEmoji(id: string, text: string) {
    const t = topicConfig(id)
    if (!t) return
    const emoji = splitEmoji(text)
    if (!emoji.length || sameList(emoji, topicDefaults(t).emoji)) delete t.emoji
    else t.emoji = emoji
  }

  // Terug naar de standaard; een eigen onderwerp houdt zijn naam
  function resetTopic(id: string) {
    const t = topicConfig(id)
    if (!t) return
    const builtIn = builtInTopics.some(b => b.id === id)
    const fresh: TopicConfig = { id, texts: {}, curses: {} }
    if (!builtIn) fresh.name = t.name
    settings.value.topics = settings.value.topics.map(x => (x.id === id ? fresh : x))
  }

  // Alle onderwerpen terug naar AI, Product owner, Backlog
  function resetTopics() {
    settings.value.topics = defaultTopicConfigs()
  }

  // ----- Microfoonwoorden per onderwerp -----

  function setWords(id: string, words: string[]) {
    const t = topicConfig(id)
    if (!t) return
    const clean = cleanWords(words)
    if (sameList(clean, topicDefaults(t).words)) delete t.words
    else t.words = clean
  }

  function addWord(id: string, word: string) {
    const t = topicConfig(id)
    const w = normalizeTranscript(word).slice(0, MAX_TEXT)
    if (!t || !w) return
    const current = t.words ?? topicDefaults(t).words
    if (!current.includes(w) && current.length < MAX_WORDS) setWords(id, [...current, w])
  }

  function removeWord(id: string, word: string) {
    const t = topicConfig(id)
    if (!t) return
    setWords(id, (t.words ?? topicDefaults(t).words).filter(w => w !== word))
  }

  function resetWords(id: string) {
    const t = topicConfig(id)
    if (t) delete t.words
  }

  // ----- Vloeken per onderwerp -----

  function setCurse(id: string, key: string, patch: CurseOverride) {
    const t = topicConfig(id)
    if (!t) return
    const current = { ...t.curses[key], ...patch }
    const base = curseCatalog(settings.value.customCurses).find(c => c.key === key)
    if (!base) return
    // Terug naar standaard? Dan de override opruimen
    if (current.at === base.at) delete current.at
    if (current.enabled === true) delete current.enabled
    const next = { ...t.curses }
    if (Object.keys(current).length) next[key] = current
    else delete next[key]
    t.curses = next
  }

  function resetCurses(id: string) {
    const t = topicConfig(id)
    if (t) t.curses = {}
  }

  // ----- Eigen vloeken -----

  function addCustomCurse(): string | null {
    if (settings.value.customCurses.length >= MAX_CUSTOM_CURSES) return null
    const c = newCustomCurse()
    settings.value.customCurses.push(c)
    return c.id
  }

  function duplicateCustomCurse(id: string): string | null {
    const src = settings.value.customCurses.find(c => c.id === id)
    if (!src || settings.value.customCurses.length >= MAX_CUSTOM_CURSES) return null
    const copy: CustomCurse = { ...structuredClone(toRaw(src)), id: newCustomCurse().id, name: `${src.name} (kopie)`.slice(0, 40) }
    settings.value.customCurses.push(copy)
    return copy.id
  }

  // Ook de drempels/aan-uit per onderwerp opruimen
  function removeCustomCurse(id: string) {
    settings.value.customCurses = settings.value.customCurses.filter(c => c.id !== id)
    for (const t of settings.value.topics) {
      if (t.curses[id]) {
        const next = { ...t.curses }
        delete next[id]
        t.curses = next
      }
    }
  }

  function addEffect(curseId: string, type: EffectType) {
    const c = settings.value.customCurses.find(x => x.id === curseId)
    if (c && c.effects.length < MAX_EFFECTS) c.effects.push(newEffect(type))
  }

  function removeEffect(curseId: string, index: number) {
    const c = settings.value.customCurses.find(x => x.id === curseId)
    if (c) c.effects.splice(index, 1)
  }

  // ----- Teksten per onderwerp -----

  // Leeg of gelijk aan de standaard = terug naar standaard
  function setText(id: string, key: TextStringKey, value: string) {
    const t = topicConfig(id)
    if (!t) return
    const v = value.slice(0, MAX_TEXT)
    const texts = { ...t.texts }
    if (!v.trim() || v === topicDefaults(t).texts[key]) delete texts[key]
    else texts[key] = v
    t.texts = texts
  }

  function setTextList(id: string, key: TextListKey, value: string[]) {
    const t = topicConfig(id)
    if (!t) return
    const v = value.map(x => x.trim().slice(0, MAX_TEXT)).filter(Boolean).slice(0, MAX_LIST)
    const texts = { ...t.texts }
    if (!v.length || sameList(v, topicDefaults(t).texts[key])) delete texts[key]
    else texts[key] = v
    t.texts = texts
  }

  function resetTexts(id: string) {
    const t = topicConfig(id)
    if (t) t.texts = {}
  }

  // ----- Globaal -----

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
    addTopic,
    removeTopic,
    moveTopic,
    setTopicName,
    setTopicIcon,
    setTopicEmoji,
    resetTopic,
    resetTopics,
    setWords,
    addWord,
    removeWord,
    resetWords,
    setCurse,
    resetCurses,
    addCustomCurse,
    duplicateCustomCurse,
    removeCustomCurse,
    addEffect,
    removeEffect,
    setText,
    setTextList,
    resetTexts,
    setIntensity,
    setAppearance,
    resetIntensity,
    resetAppearance,
    resetMic,
    resetAll,
    replaceAll
  }
}
