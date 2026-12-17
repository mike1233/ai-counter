// Eigen vloeken: een naam, een standaarddrempel en een paar effecten uit vaste bouwstenen.
// Bewust geen eigen CSS of code, en geen plaatjes via een URL: vloeken worden gedeeld via
// overzet-codes, dus alles wordt hier gecontroleerd tegen vaste lijsten en grenzen.
// Dit bestand importeert niets, zodat er geen kringverwijzingen ontstaan.

// ---------- Keuzelijsten ----------

export const filterKinds = [
  { value: 'blur', label: 'Wazig' },
  { value: 'grayscale', label: 'Grijstinten' },
  { value: 'sepia', label: 'Sepia' },
  { value: 'invert', label: 'Negatief' },
  { value: 'hue', label: 'Kleuren draaien' },
  { value: 'contrast', label: 'Extra contrast' },
  { value: 'saturate', label: 'Felle kleuren' }
] as const
export type FilterKind = (typeof filterKinds)[number]['value']

export const fontKinds = [
  { value: 'comic', label: 'Comic Sans', css: "'Comic Sans MS', 'Comic Neue', 'Chalkboard SE', cursive" },
  { value: 'mono', label: 'Typemachine', css: "'Courier New', Courier, monospace" },
  { value: 'impact', label: 'Impact', css: "Impact, Haettenschweiler, 'Arial Narrow Bold', sans-serif" },
  { value: 'papyrus', label: 'Papyrus', css: 'Papyrus, fantasy' },
  { value: 'serif', label: 'Krant', css: "Georgia, 'Times New Roman', serif" },
  { value: 'cursive', label: 'Handschrift', css: "'Brush Script MT', 'Segoe Script', cursive" }
] as const
export type FontKind = (typeof fontKinds)[number]['value']

export const animationKinds = [
  { value: 'spin', label: 'Draaien' },
  { value: 'bounce', label: 'Stuiteren' },
  { value: 'shake', label: 'Trillen' },
  { value: 'pulse', label: 'Pulseren' },
  { value: 'sway', label: 'Heen en weer' },
  { value: 'flip', label: 'Omklappen' }
] as const
export type AnimationKind = (typeof animationKinds)[number]['value']

export const animationTargets = [
  { value: 'counter', label: 'Teller' },
  { value: 'title', label: 'Titel' },
  { value: 'button', label: 'Grote knop' },
  { value: 'page', label: 'Hele pagina' }
] as const
export type AnimationTarget = (typeof animationTargets)[number]['value']

export const floatPositions = [
  { value: 'tl', label: 'Linksboven' },
  { value: 'tr', label: 'Rechtsboven' },
  { value: 'center', label: 'Midden' },
  { value: 'bl', label: 'Linksonder' },
  { value: 'br', label: 'Rechtsonder' }
] as const
export type FloatPosition = (typeof floatPositions)[number]['value']

export const floatAnimations = [{ value: 'none', label: 'Stil' }, ...animationKinds] as const
export type FloatAnimation = 'none' | AnimationKind

export const textTargets = [
  { value: 'title', label: 'Titel' },
  { value: 'subtitle', label: 'Ondertitel' },
  { value: 'button', label: 'Knoptekst' }
] as const
export type TextTarget = (typeof textTargets)[number]['value']

// ---------- Effecten ----------

export type CustomEffect =
  | { type: 'filter'; filter: FilterKind; amount: number }
  | { type: 'background'; color1: string; color2: string; gradient: boolean }
  | { type: 'font'; font: FontKind }
  | { type: 'animation'; target: AnimationTarget; animation: AnimationKind; seconds: number }
  | { type: 'float'; text: string; position: FloatPosition; size: number; animation: FloatAnimation }
  | { type: 'rain'; emoji: string[] }
  | { type: 'text'; target: TextTarget; text: string }

export type EffectType = CustomEffect['type']

export const effectTypes: { value: EffectType; label: string; icon: string }[] = [
  { value: 'filter', label: 'Filter', icon: 'i-lucide-aperture' },
  { value: 'background', label: 'Achtergrond', icon: 'i-lucide-paint-bucket' },
  { value: 'font', label: 'Lettertype', icon: 'i-lucide-type' },
  { value: 'animation', label: 'Animatie', icon: 'i-lucide-orbit' },
  { value: 'float', label: 'Zwevende tekst of emoji', icon: 'i-lucide-message-square-quote' },
  { value: 'rain', label: 'Emoji-regen', icon: 'i-lucide-cloud-rain' },
  { value: 'text', label: 'Tekst vervangen', icon: 'i-lucide-replace' }
]

export function newEffect(type: EffectType): CustomEffect {
  switch (type) {
    case 'filter':
      return { type, filter: 'grayscale', amount: 0.8 }
    case 'background':
      return { type, color1: '#ff4d4d', color2: '#ffd23f', gradient: true }
    case 'font':
      return { type, font: 'impact' }
    case 'animation':
      return { type, target: 'counter', animation: 'bounce', seconds: 1 }
    case 'float':
      return { type, text: '⏰ nog 5 min', position: 'br', size: 2, animation: 'pulse' }
    case 'rain':
      return { type, emoji: ['🔥', '💀', '😱'] }
    case 'text':
      return { type, target: 'title', text: 'DIT IS PRIMA 🔥' }
  }
}

export interface CustomCurse {
  id: string
  name: string
  at: number // standaarddrempel; per onderwerp aan te passen zoals bij ingebouwde vloeken
  effects: CustomEffect[]
}

export const MAX_CUSTOM_CURSES = 20
export const MAX_EFFECTS = 8
export const MAX_FLOAT_TEXT = 60
export const MAX_REPLACE_TEXT = 120

export function newCustomCurse(): CustomCurse {
  return {
    id: `c-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name: 'Mijn vloek',
    at: 15,
    effects: [newEffect('filter')]
  }
}

// ---------- Hulpjes ----------

// Emoji los knippen, ook samengestelde zoals 🗂️ of 👩‍💻
export function splitEmoji(text: string, max = 10): string[] {
  const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  return [...seg.segment(text)]
    .map(s => s.segment)
    .filter(s => s.trim())
    .slice(0, max)
}

export function filterCss(e: Extract<CustomEffect, { type: 'filter' }>): string {
  const a = e.amount
  switch (e.filter) {
    case 'blur':
      return `blur(${(a * 6).toFixed(2)}px)`
    case 'grayscale':
      return `grayscale(${a})`
    case 'sepia':
      return `sepia(${a})`
    case 'invert':
      return `invert(${a})`
    case 'hue':
      return `hue-rotate(${Math.round(a * 360)}deg)`
    case 'contrast':
      return `contrast(${(1 + a * 2).toFixed(2)})`
    case 'saturate':
      return `saturate(${(1 + a * 4).toFixed(2)})`
  }
}

export const fontCss = (font: FontKind) => fontKinds.find(f => f.value === font)!.css

// ---------- Controleren (voor localStorage en gedeelde codes) ----------

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? clamp(v, min, max) : fallback
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const oneOf = <T extends string>(v: unknown, list: readonly { value: T }[], fallback: T): T =>
  list.find(x => x.value === v)?.value ?? fallback
const COLOR = /^#[0-9a-f]{6}$/i
const color = (v: unknown, fallback: string) => (typeof v === 'string' && COLOR.test(v) ? v.toLowerCase() : fallback)

export function sanitizeEffect(raw: unknown): CustomEffect | null {
  if (!isObj(raw)) return null
  switch (raw.type) {
    case 'filter':
      return { type: 'filter', filter: oneOf(raw.filter, filterKinds, 'grayscale'), amount: num(raw.amount, 0, 1, 0.8) }
    case 'background':
      return {
        type: 'background',
        color1: color(raw.color1, '#ff4d4d'),
        color2: color(raw.color2, '#ffd23f'),
        gradient: raw.gradient === true
      }
    case 'font':
      return { type: 'font', font: oneOf(raw.font, fontKinds, 'impact') }
    case 'animation':
      return {
        type: 'animation',
        target: oneOf(raw.target, animationTargets, 'counter'),
        animation: oneOf(raw.animation, animationKinds, 'bounce'),
        seconds: num(raw.seconds, 0.2, 20, 1)
      }
    case 'float': {
      const t = text(raw.text, MAX_FLOAT_TEXT)
      if (!t) return null
      return {
        type: 'float',
        text: t,
        position: oneOf(raw.position, floatPositions, 'br'),
        size: num(raw.size, 0.5, 8, 2),
        animation: oneOf(raw.animation, floatAnimations, 'none')
      }
    }
    case 'rain': {
      const emoji = Array.isArray(raw.emoji) ? raw.emoji.flatMap(e => splitEmoji(text(e, 32))).slice(0, 10) : []
      return emoji.length ? { type: 'rain', emoji } : null
    }
    case 'text': {
      const t = text(raw.text, MAX_REPLACE_TEXT)
      return t ? { type: 'text', target: oneOf(raw.target, textTargets, 'title'), text: t } : null
    }
    default:
      return null
  }
}

export function sanitizeCustomCurse(raw: unknown): CustomCurse | null {
  if (!isObj(raw) || typeof raw.id !== 'string' || !/^c-[a-z0-9]{1,30}$/.test(raw.id)) return null
  // Lege naam: niet weggooien, alleen een naam geven
  const name = text(raw.name, 40) || 'Naamloze vloek'
  const effects = Array.isArray(raw.effects)
    ? raw.effects
        .map(sanitizeEffect)
        .filter((e): e is CustomEffect => e !== null)
        .slice(0, MAX_EFFECTS)
    : []
  return { id: raw.id, name, at: Math.round(num(raw.at, 1, 9999, 15)), effects }
}
