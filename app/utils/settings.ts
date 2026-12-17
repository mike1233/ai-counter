// Instellingen: vorm, standaardwaarden, samenvoegen en controleren.
// Pure functies zonder Vue of Nuxt, met gewone imports, zodat ze los te testen zijn (Vitest).
// De composable useSettings() gebruikt dit en regelt opslag en wijzigingen.

import { builtInTopics, curses, genericTopic, MAX_TOPICS, textListKeys, textStringKeys, topicIcons } from './content'
import type { TopicDefaults, TopicTexts } from './content'
import { listenLanguages, normalizeTranscript } from './speech'
import { MAX_CUSTOM_CURSES, sanitizeCustomCurse, splitEmoji } from './customCurses'
import type { CustomCurse } from './customCurses'

// ---------- Globale standaardwaarden ----------

export const defaultIntensity = {
  rainMax: 60, // maximaal aantal vallende emoji
  tiltMax: 25, // maximale scheefstand van de teller in graden
  ascendSeconds: 40, // seconden per rondje bij Ascensie
  discoSeconds: 3 // seconden per kleurenrondje bij Disco
}
export type Intensity = typeof defaultIntensity
export const intensityLimits: Record<keyof Intensity, { min: number; max: number; step: number }> = {
  rainMax: { min: 0, max: 200, step: 5 },
  tiltMax: { min: 0, max: 180, step: 1 },
  ascendSeconds: { min: 2, max: 120, step: 1 },
  discoSeconds: { min: 0.3, max: 20, step: 0.1 }
}

export const primaryColors = [
  'green',
  'emerald',
  'teal',
  'cyan',
  'sky',
  'blue',
  'indigo',
  'violet',
  'purple',
  'fuchsia',
  'pink',
  'rose',
  'red',
  'orange',
  'amber',
  'yellow',
  'lime'
] as const
export type PrimaryColor = (typeof primaryColors)[number]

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
    sound: boolean
    volume: number // 0–1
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

export const defaultTopicConfigs = (): TopicConfig[] => builtInTopics.map(t => ({ id: t.id, texts: {}, curses: {} }))

export const defaultSettings = (): Settings => ({
  safeMode: false,
  topics: defaultTopicConfigs(),
  customCurses: [],
  mic: { language: 'nl-NL', mode: 'utterance' },
  behavior: { toasts: 'all', shortcuts: true, achievementPopups: true, sound: false, volume: 0.6 },
  intensity: {},
  appearance: {}
})

export function topicDefaults(config: TopicConfig): TopicDefaults {
  return builtInTopics.find(t => t.id === config.id) ?? genericTopic(config.id, config.name ?? 'Onderwerp')
}

// Alle vloeken met hun standaarddrempel: ingebouwd en eigen
export function curseCatalog(customCurses: CustomCurse[]) {
  return [
    ...curses.map(c => ({
      key: c.key as string,
      name: c.name,
      at: c.at,
      custom: undefined as CustomCurse | undefined
    })),
    ...customCurses.map(c => ({
      key: c.id,
      name: c.name || 'Naamloze vloek',
      at: Number.isFinite(c.at) && c.at > 0 ? c.at : 15,
      custom: c
    }))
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
      .toSorted((a, b) => a.at - b.at),
    builtIn: builtInTopics.some(t => t.id === config.id),
    defaults: d,
    config
  }
}

// ---------- Inlezen en controleren ----------
// Gebruikt voor localStorage én voor instellingen uit een overzet-code.

export const SETTINGS_LIMITS = { text: 200, list: 50, words: 30, emoji: 10 }
const MAX_TEXT = SETTINGS_LIMITS.text
const MAX_LIST = SETTINGS_LIMITS.list
const MAX_WORDS = SETTINGS_LIMITS.words
const MAX_EMOJI = SETTINGS_LIMITS.emoji
const TOPIC_ID = /^[a-z0-9-]{1,40}$/

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const cleanText = (v: unknown, max = MAX_TEXT) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const cleanList = (v: unknown, max = MAX_LIST) =>
  Array.isArray(v)
    ? v
        .map(x => cleanText(x))
        .filter(Boolean)
        .slice(0, max)
    : []
export const clampNumber = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
export const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i])

export const cleanWords = (v: unknown) => [...new Set(cleanList(v, MAX_WORDS).map(normalizeTranscript).filter(Boolean))]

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

function sanitizeCurses(raw: unknown, catalog: { key: string; at: number }[]): Record<string, CurseOverride> {
  const out: Record<string, CurseOverride> = {}
  if (!isObj(raw)) return out
  for (const c of catalog) {
    const o = raw[c.key]
    if (!isObj(o)) continue
    const override: CurseOverride = {}
    if (o.enabled === false) override.enabled = false
    if (typeof o.at === 'number' && Number.isFinite(o.at)) {
      const at = clampNumber(Math.round(o.at), 1, 9999)
      if (at !== c.at) override.at = at
    }
    if (Object.keys(override).length) out[c.key] = override
  }
  return out
}

function sanitizeTopic(raw: unknown, catalog: { key: string; at: number }[]): TopicConfig | null {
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
  const language = listenLanguages.find(l => l.value === mic.language)
  if (language) s.mic.language = language.value
  if (mic.mode === 'mention') s.mic.mode = 'mention'

  const behavior = isObj(raw.behavior) ? raw.behavior : {}
  if (behavior.toasts === 'curses' || behavior.toasts === 'none') s.behavior.toasts = behavior.toasts
  if (behavior.shortcuts === false) s.behavior.shortcuts = false
  if (behavior.achievementPopups === false) s.behavior.achievementPopups = false
  if (behavior.sound === true) s.behavior.sound = true
  if (typeof behavior.volume === 'number' && Number.isFinite(behavior.volume)) {
    s.behavior.volume = clampNumber(behavior.volume, 0, 1)
  }

  if (isObj(raw.intensity)) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Object.keys geeft altijd string[]
    for (const key of Object.keys(defaultIntensity) as (keyof Intensity)[]) {
      const v = raw.intensity[key]
      if (typeof v === 'number' && Number.isFinite(v)) {
        const { min, max } = intensityLimits[key]
        s.intensity[key] = clampNumber(v, min, max)
      }
    }
  }

  if (isObj(raw.appearance)) {
    const a = raw.appearance
    const primary = primaryColors.find(c => c === a.primary)
    if (primary) s.appearance.primary = primary
    if (typeof a.counterScale === 'number' && Number.isFinite(a.counterScale)) {
      s.appearance.counterScale = clampNumber(a.counterScale, 0.3, 3)
    }
  }

  return s
}
