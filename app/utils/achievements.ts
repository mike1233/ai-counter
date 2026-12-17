// Trofeeën: definities en de berekeningen erachter.
// Dit bestand importeert niets, zodat het los te testen is en er geen kringverwijzingen ontstaan.

export type Tier = 'bronze' | 'silver' | 'gold' | 'platinum'

export const tiers: Record<Tier, { label: string; points: number; color: string; icon: string }> = {
  bronze: { label: 'Brons', points: 15, color: '#cd7f32', icon: 'i-lucide-trophy' },
  silver: { label: 'Zilver', points: 30, color: '#b8c2cc', icon: 'i-lucide-trophy' },
  gold: { label: 'Goud', points: 90, color: '#f5c542', icon: 'i-lucide-trophy' },
  platinum: { label: 'Platina', points: 180, color: '#8fe3ff', icon: 'i-lucide-gem' }
}

export type CountSource = 'click' | 'key' | 'mic'

export interface CountEvent {
  t: number // tijdstip (ms)
  topic: string
  source: CountSource
}

// Eenmalige gebeurtenissen die niet uit de tellers af te leiden zijn
export const flagKeys = [
  'undo',
  'transfer',
  'safeMode',
  'doubleHit',
  'resetRoulette',
  'bingo',
  'fullCard',
  'meeting',
  'cleanMeeting'
] as const
export type FlagKey = (typeof flagKeys)[number]

export interface AchievementContext {
  counts: Record<string, number>
  topics: { id: string; firstCurseAt: number | null; hackedAt: number | null }[]
  history: CountEvent[] // oplopend op tijd
  flags: Partial<Record<FlagKey, number>>
  customCurseCount: number
  unlocked: Record<string, number>
}

export interface Progress {
  current: number
  target: number
}

export interface AchievementDef {
  id: string
  name: string
  description: string
  tier: Tier
  secret?: boolean
  check: (ctx: AchievementContext) => boolean
  progress?: (ctx: AchievementContext) => Progress
}

// ---------- Rekenhulpjes ----------

const total = (ctx: AchievementContext) => Object.values(ctx.counts).reduce((a, b) => a + b, 0)
const maxCount = (ctx: AchievementContext) => Math.max(0, ...Object.values(ctx.counts))

// Grootste aantal tellingen binnen een tijdvenster (history is oplopend)
export function maxInWindow(history: CountEvent[], windowMs: number): number {
  let best = 0
  let start = 0
  for (let end = 0; end < history.length; end++) {
    while (history[end]!.t - history[start]!.t > windowMs) start++
    best = Math.max(best, end - start + 1)
  }
  return best
}

export function dayKey(t: number) {
  const d = new Date(t)
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

// Maandag van de week als sleutel
export function weekKey(t: number) {
  const d = new Date(t)
  const offset = (d.getDay() + 6) % 7 // ma=0 … zo=6
  d.setDate(d.getDate() - offset)
  return dayKey(d.getTime())
}

// Meeste verschillende onderwerpen op één dag (alleen huidige onderwerpen)
export function maxTopicsInOneDay(history: CountEvent[], topicIds: string[]): number {
  const perDay = new Map<string, Set<string>>()
  for (const e of history) {
    if (!topicIds.includes(e.topic)) continue
    const k = dayKey(e.t)
    if (!perDay.has(k)) perDay.set(k, new Set())
    perDay.get(k)!.add(e.topic)
  }
  return Math.max(0, ...[...perDay.values()].map(s => s.size))
}

// Meeste verschillende werkdagen (ma–vr) in één week
export function maxWorkdaysInOneWeek(history: CountEvent[]): number {
  const perWeek = new Map<string, Set<number>>()
  for (const e of history) {
    const day = new Date(e.t).getDay()
    if (day === 0 || day === 6) continue
    const k = weekKey(e.t)
    if (!perWeek.has(k)) perWeek.set(k, new Set())
    perWeek.get(k)!.add(day)
  }
  return Math.max(0, ...[...perWeek.values()].map(s => s.size))
}

const reached = (ctx: AchievementContext, pick: (t: AchievementContext['topics'][number]) => number | null) =>
  ctx.topics.some(t => {
    const at = pick(t)
    return at !== null && (ctx.counts[t.id] ?? 0) >= at
  })

// ---------- De trofeeën ----------

export const achievements: AchievementDef[] = [
  // Brons
  {
    id: 'first-count',
    name: 'Het begint',
    description: 'Je eerste telling ooit.',
    tier: 'bronze',
    check: ctx => total(ctx) >= 1 || ctx.history.length > 0
  },
  {
    id: 'first-mic',
    name: 'Ik hoor je',
    description: 'Een telling via de microfoon.',
    tier: 'bronze',
    check: ctx => ctx.history.some(e => e.source === 'mic')
  },
  {
    id: 'first-curse',
    name: 'Eerste vloek',
    description: 'Een vloek ontgrendeld.',
    tier: 'bronze',
    check: ctx => reached(ctx, t => t.firstCurseAt)
  },
  {
    id: 'undo',
    name: 'Spijt',
    description: '-1 gebruikt. Toch geen AI gezegd?',
    tier: 'bronze',
    check: ctx => !!ctx.flags.undo
  },
  {
    id: 'transfer',
    name: 'Verhuizing',
    description: 'Je voortgang overgezet via QR, link of code.',
    tier: 'bronze',
    check: ctx => !!ctx.flags.transfer
  },
  {
    id: 'curse-maker',
    name: 'Vloekenmaker',
    description: 'Een eigen vloek gemaakt.',
    tier: 'bronze',
    check: ctx => ctx.customCurseCount > 0
  },
  {
    id: 'minutes',
    name: 'Notulist',
    description: 'Een meeting afgerond in de meeting-modus.',
    tier: 'bronze',
    check: ctx => !!ctx.flags.meeting
  },
  {
    id: 'safe-mode',
    name: 'Kantoorveilig',
    description: 'De kantoorveilige modus aangezet. Er keek zeker iemand mee.',
    tier: 'bronze',
    check: ctx => !!ctx.flags.safeMode
  },

  // Zilver
  {
    id: 'three-in-a-row',
    name: 'Drie op een rij',
    description: '3 tellingen binnen 1 minuut.',
    tier: 'silver',
    check: ctx => maxInWindow(ctx.history, 60_000) >= 3,
    progress: ctx => ({ current: Math.min(3, maxInWindow(ctx.history, 60_000)), target: 3 })
  },
  {
    id: 'double-hit',
    name: 'Dubbelslag',
    description: 'Eén zin die bij twee onderwerpen telt.',
    tier: 'silver',
    check: ctx => !!ctx.flags.doubleHit
  },
  {
    id: 'first-bingo',
    name: 'BINGO!',
    description: 'Een rij, kolom of diagonaal vol op je bingokaart.',
    tier: 'silver',
    check: ctx => !!ctx.flags.bingo
  },
  {
    id: 'all-round',
    name: 'Allround frustratie',
    description: 'Elk onderwerp minstens één keer op dezelfde dag.',
    tier: 'silver',
    check: ctx => {
      const ids = ctx.topics.map(t => t.id)
      return ids.length > 1 && maxTopicsInOneDay(ctx.history, ids) >= ids.length
    },
    progress: ctx => {
      const ids = ctx.topics.map(t => t.id)
      return { current: maxTopicsInOneDay(ctx.history, ids), target: ids.length }
    }
  },
  {
    id: 'troll-farm',
    name: 'Trollenfabriek',
    description: 'De trollenfabriek bereikt bij een onderwerp.',
    tier: 'silver',
    check: ctx => reached(ctx, t => t.hackedAt)
  },
  {
    id: 'nice',
    name: 'nice',
    description: 'Precies op 69.',
    tier: 'silver',
    check: ctx => Object.values(ctx.counts).includes(69)
  },

  // Goud
  {
    id: 'meeting-from-hell',
    name: 'Meeting from hell',
    description: '10 tellingen binnen 15 minuten.',
    tier: 'gold',
    check: ctx => maxInWindow(ctx.history, 15 * 60_000) >= 10,
    progress: ctx => ({ current: Math.min(10, maxInWindow(ctx.history, 15 * 60_000)), target: 10 })
  },
  {
    id: 'work-week',
    name: 'Werkweek',
    description: 'Op alle 5 werkdagen van een week geteld.',
    tier: 'gold',
    check: ctx => maxWorkdaysInOneWeek(ctx.history) >= 5,
    progress: ctx => ({ current: maxWorkdaysInOneWeek(ctx.history), target: 5 })
  },
  {
    id: 'ascension',
    name: 'Ascensie',
    description: '100 bij één onderwerp.',
    tier: 'gold',
    check: ctx => maxCount(ctx) >= 100,
    progress: ctx => ({ current: Math.min(100, maxCount(ctx)), target: 100 })
  },
  {
    id: 'regular',
    name: 'Vaste klant',
    description: '500 tellingen in totaal.',
    tier: 'gold',
    check: ctx => total(ctx) >= 500,
    progress: ctx => ({ current: Math.min(500, total(ctx)), target: 500 })
  },

  // Geheim
  {
    id: 'night-shift',
    name: 'Nachtdienst',
    description: 'Geteld na 22:00. Ga slapen.',
    tier: 'silver',
    secret: true,
    check: ctx =>
      ctx.history.some(e => {
        const h = new Date(e.t).getHours()
        return h >= 22 || h < 5
      })
  },
  {
    id: 'monday-morning',
    name: 'Maandagochtend',
    description: 'Geteld op maandag vóór 10:00. De week begint goed.',
    tier: 'silver',
    secret: true,
    check: ctx =>
      ctx.history.some(e => {
        const d = new Date(e.t)
        return d.getDay() === 1 && d.getHours() < 10
      })
  },
  {
    id: 'full-card',
    name: 'Volle kaart',
    description: 'Alle 25 vakjes van een bingokaart aangekruist.',
    tier: 'gold',
    check: ctx => !!ctx.flags.fullCard
  },
  {
    id: 'clean-meeting',
    name: 'Een wonder',
    description: 'Een meeting van minstens 10 minuten zonder één telling.',
    tier: 'gold',
    secret: true,
    check: ctx => !!ctx.flags.cleanMeeting
  },
  {
    id: 'reset-roulette',
    name: 'Reset-roulette',
    description: 'Gereset terwijl je boven de 50 stond.',
    tier: 'gold',
    secret: true,
    check: ctx => !!ctx.flags.resetRoulette
  },

  // Platina
  {
    id: 'platinum',
    name: 'Er is geen redding meer',
    description: 'Alle andere trofeeën verdiend.',
    tier: 'platinum',
    check: ctx => achievements.every(a => a.id === 'platinum' || ctx.unlocked[a.id]),
    progress: ctx => ({
      current: achievements.filter(a => a.id !== 'platinum' && ctx.unlocked[a.id]).length,
      target: achievements.length - 1
    })
  }
]

export const maxPoints = achievements.reduce((sum, a) => sum + tiers[a.tier].points, 0)

// Welke trofeeën zijn er nu bij gekomen? Platina als laatste, zodat die de rest meetelt.
export function newlyUnlocked(ctx: AchievementContext): AchievementDef[] {
  const found: AchievementDef[] = []
  const unlocked = { ...ctx.unlocked }
  for (const a of achievements) {
    if (a.id === 'platinum' || unlocked[a.id]) continue
    if (a.check(ctx)) {
      found.push(a)
      unlocked[a.id] = Date.now()
    }
  }
  const plat = achievements.find(a => a.id === 'platinum')!
  if (!unlocked.platinum && plat.check({ ...ctx, unlocked })) found.push(plat)
  return found
}

// Behaalde trofeeën controleren (localStorage en overzet-codes)
export function sanitizeUnlocked(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [id, t] of Object.entries(raw)) {
    if (achievements.some(a => a.id === id) && typeof t === 'number' && Number.isFinite(t) && t > 0) out[id] = t
  }
  return out
}
