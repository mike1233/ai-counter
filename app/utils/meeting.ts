// Meeting-modus: tellingen binnen één meeting bijhouden en er een rapport van maken.
// Pure logica zonder imports, zodat het los te testen is.

export interface MeetingEvent {
  t: number
  topic: string
}

export interface Meeting {
  id: string
  name: string
  start: number
  end: number | null // null = loopt nog
  events: MeetingEvent[] // oplopend op tijd
  bingos: number
}

export const MAX_MEETING_NAME = 60
export const MAX_MEETING_EVENTS = 2000
export const MAX_PAST_MEETINGS = 30
export const BUSY_WINDOW_MS = 2 * 60_000
// Een meeting zonder één telling telt pas als wonder na zoveel tijd
export const CLEAN_MEETING_MS = 10 * 60_000

export function newMeeting(name: string, now = Date.now()): Meeting {
  return {
    id: `m-${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim().slice(0, MAX_MEETING_NAME) || 'Meeting',
    start: now,
    end: null,
    events: [],
    bingos: 0
  }
}

export function addMeetingEvent(m: Meeting, topic: string, t = Date.now()): Meeting {
  const events = [...m.events, { t, topic }]
  return { ...m, events: events.length > MAX_MEETING_EVENTS ? events.slice(-MAX_MEETING_EVENTS) : events }
}

// -1 tijdens de meeting: de laatste telling van dat onderwerp weer weg
export function removeMeetingEvent(m: Meeting, topic: string): Meeting {
  const i = m.events.findLastIndex(e => e.topic === topic)
  if (i < 0) return m
  return { ...m, events: m.events.filter((_, j) => j !== i) }
}

export function meetingCounts(m: Meeting): Record<string, number> {
  const out: Record<string, number> = {}
  for (const e of m.events) out[e.topic] = (out[e.topic] ?? 0) + 1
  return out
}

export const meetingDuration = (m: Meeting, now = Date.now()) => Math.max(0, (m.end ?? now) - m.start)

// Drukste moment: de meeste tellingen binnen een venster, met het begin daarvan
export function busiestMoment(events: MeetingEvent[], windowMs = BUSY_WINDOW_MS): { at: number; count: number } | null {
  let best: { at: number; count: number } | null = null
  let start = 0
  for (let end = 0; end < events.length; end++) {
    while (events[end]!.t - events[start]!.t > windowMs) start++
    const count = end - start + 1
    if (!best || count > best.count) best = { at: events[start]!.t, count }
  }
  return best
}

const pad = (n: number) => String(n).padStart(2, '0')

export function formatDuration(ms: number): string {
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

const minutesText = (ms: number) => {
  const min = Math.max(1, Math.round(ms / 60_000))
  return min >= 60 ? `${Math.floor(min / 60)} u ${min % 60} min` : `${min} min`
}

const clock = (t: number) => new Date(t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })

export interface ReportTopic {
  id: string
  name: string
}

export interface MeetingStats {
  durationMs: number
  total: number
  perTopic: { id: string; name: string; count: number }[]
  perHour: number
  busiest: { at: number; count: number } | null
}

export function meetingStats(m: Meeting, topics: ReportTopic[], now = Date.now()): MeetingStats {
  const counts = meetingCounts(m)
  const durationMs = meetingDuration(m, now)
  // Onderwerpen in de volgorde van de tabbladen; verwijderde onderwerpen achteraan met hun id
  const known = topics.map(t => ({ id: t.id, name: t.name, count: counts[t.id] ?? 0 }))
  const removed = Object.keys(counts)
    .filter(id => !topics.some(t => t.id === id))
    .map(id => ({ id, name: id, count: counts[id]! }))
  const total = m.events.length
  return {
    durationMs,
    total,
    perTopic: [...known, ...removed],
    perHour: durationMs > 0 ? Math.round((total / durationMs) * 3_600_000 * 10) / 10 : 0,
    busiest: busiestMoment(m.events)
  }
}

// Platte tekst om in Slack of Teams te plakken
export function meetingReport(m: Meeting, topics: ReportTopic[], now = Date.now()): string {
  const s = meetingStats(m, topics, now)
  const date = new Date(m.start).toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' })
  const lines = [`📋 ${m.name} · ${date} ${clock(m.start)} (${minutesText(s.durationMs)})`]
  const counted = s.perTopic.filter(t => t.count > 0)
  if (!counted.length) {
    lines.push('Niets geteld. Een wonder. 😇')
  } else {
    lines.push(counted.map(t => `${t.count}× ${t.name}`).join(' · '))
    lines.push(`Totaal ${s.total}, dat is ${String(s.perHour).replace('.', ',')} per uur`)
    if (s.busiest && s.busiest.count > 1) {
      lines.push(`Drukste moment: ${s.busiest.count}× binnen 2 minuten rond ${clock(s.busiest.at)}`)
    }
  }
  if (m.bingos > 0) lines.push(`🎉 ${m.bingos}× bingo`)
  return lines.join('\n')
}

// Controleren bij het inlezen uit localStorage
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const time = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null)

export function sanitizeMeeting(raw: unknown): Meeting | null {
  if (!isObj(raw)) return null
  const start = time(raw.start)
  if (!start || typeof raw.id !== 'string' || !/^m-[a-z0-9]{1,20}$/.test(raw.id)) return null
  const end = time(raw.end)
  const events = Array.isArray(raw.events)
    ? raw.events
        .filter(
          (e): e is MeetingEvent =>
            isObj(e) && time(e.t) !== null && typeof e.topic === 'string' && /^[a-z0-9-]{1,40}$/.test(e.topic)
        )
        .map(e => ({ t: e.t, topic: e.topic }))
        .toSorted((a, b) => a.t - b.t)
        .slice(-MAX_MEETING_EVENTS)
    : []
  return {
    id: raw.id,
    name: (typeof raw.name === 'string' ? raw.name.trim().slice(0, MAX_MEETING_NAME) : '') || 'Meeting',
    start,
    end: end && end >= start ? end : null,
    events,
    bingos: typeof raw.bingos === 'number' && Number.isInteger(raw.bingos) ? Math.min(Math.max(raw.bingos, 0), 999) : 0
  }
}

export function sanitizeMeetings(raw: unknown): { active: Meeting | null; past: Meeting[] } {
  if (!isObj(raw)) return { active: null, past: [] }
  const active = sanitizeMeeting(raw.active)
  const past = Array.isArray(raw.past)
    ? raw.past
        .map(sanitizeMeeting)
        .filter((m): m is Meeting => !!m && m.end !== null)
        .slice(0, MAX_PAST_MEETINGS)
    : []
  return { active: active && active.end === null ? active : null, past }
}
