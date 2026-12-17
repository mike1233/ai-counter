import { describe, expect, it } from 'vitest'
import { defaultSettings, resolveTopic, sanitizeSettings } from '../app/utils/settings'
import { builtInTopics, MAX_TOPICS } from '../app/utils/content'

describe('sanitizeSettings: basis', () => {
  it('geeft standaardwaarden bij rommel', () => {
    expect(sanitizeSettings('rommel')).toEqual(defaultSettings())
    expect(sanitizeSettings(null)).toEqual(defaultSettings())
  })

  it('standaard: AI, Product owner en Backlog', () => {
    expect(defaultSettings().topics.map(t => t.id)).toEqual(['ai', 'po', 'backlog'])
  })

  it('valt terug op standaard bij ongeldige waarden en begrenst getallen', () => {
    const s = sanitizeSettings({
      safeMode: 'ja',
      mic: { language: 'xx-XX', mode: 'mention' },
      behavior: { toasts: 'alles', shortcuts: false, achievementPopups: false },
      intensity: { rainMax: 99999, tiltMax: 'veel' },
      appearance: { primary: 'url(evil)', counterScale: 2 }
    })
    expect(s.safeMode).toBe(false)
    expect(s.mic).toEqual({ language: 'nl-NL', mode: 'mention' })
    expect(s.behavior).toMatchObject({ toasts: 'all', shortcuts: false, achievementPopups: false })
    expect(s.intensity).toEqual({ rainMax: 200 })
    expect(s.appearance).toEqual({ counterScale: 2 })
  })

  it('geluid staat standaard uit en het volume blijft tussen 0 en 1', () => {
    expect(defaultSettings().behavior).toMatchObject({ sound: false, volume: 0.6 })
    expect(sanitizeSettings({ behavior: { sound: 'ja', volume: 'hard' } }).behavior).toMatchObject({
      sound: false,
      volume: 0.6
    })
    expect(sanitizeSettings({ behavior: { sound: true, volume: 5 } }).behavior).toMatchObject({
      sound: true,
      volume: 1
    })
    expect(sanitizeSettings({ behavior: { volume: -1 } }).behavior.volume).toBe(0)
  })
})

describe('sanitizeSettings: migratie van de versie met één teller', () => {
  it('zet oude teksten, vloeken en microfoonwoorden bij AI', () => {
    const s = sanitizeSettings({
      texts: { title: 'Mijn teller' },
      curses: { hacked: { at: 20 } },
      mic: { extraWords: ['ChatGPT'], disabledWords: ['a i'] }
    })
    const ai = s.topics[0]!
    expect(ai.id).toBe('ai')
    expect(ai.texts).toEqual({ title: 'Mijn teller' })
    expect(ai.curses).toEqual({ hacked: { at: 20 } })
    expect(ai.words).toContain('chatgpt')
    expect(ai.words).not.toContain('a i')
  })
})

describe('sanitizeSettings: onderwerpen', () => {
  it('filtert ongeldige, dubbele en te veel onderwerpen', () => {
    const s = sanitizeSettings({
      topics: [
        { id: 'po' },
        { id: 'ai', name: 'Robots', icon: 'i-lucide-skull', emoji: ['🤖 🦾'], words: ['AI', 'Robot!'] },
        { id: 'ai', name: 'dubbel' },
        { id: 'BAD ID', name: 'x' },
        { id: 't-abc', name: '' },
        { id: 't-meet', name: 'Meetings', icon: 'javascript:alert(1)', emoji: ['👩‍💻🗂️'] },
        ...Array.from({ length: 12 }, (_, i) => ({ id: `t-${i}`, name: `Extra ${i}` }))
      ]
    })
    expect(s.topics).toHaveLength(MAX_TOPICS)
    expect(s.topics.slice(0, 3).map(t => t.id)).toEqual(['po', 'ai', 't-meet'])
    const ai = s.topics[1]!
    expect(ai).toMatchObject({ name: 'Robots', icon: 'i-lucide-skull', emoji: ['🤖', '🦾'], words: ['ai', 'robot'] })
    const meet = s.topics[2]!
    expect(meet.icon).toBeUndefined()
    expect(meet.emoji).toEqual(['👩‍💻', '🗂️'])
  })

  it('een eigen onderwerp krijgt standaardteksten op basis van zijn naam', () => {
    const s = sanitizeSettings({ topics: [{ id: 't-meet', name: 'Meetings' }] })
    const t = resolveTopic(s.topics[0]!, s.customCurses)
    expect(t.texts.title).toBe('Meetings-teller')
    expect(t.words).toEqual([])
    expect(t.builtIn).toBe(false)
  })

  it('valt terug op de standaardonderwerpen als er geen enkel geldig is', () => {
    const s = sanitizeSettings({ topics: [{ id: 'BAD' }] })
    expect(s.topics.map(t => t.id)).toEqual(builtInTopics.map(t => t.id))
  })
})

describe('sanitizeSettings: eigen vloeken', () => {
  it('houdt geldige eigen vloeken en de verwijzingen ernaar per onderwerp', () => {
    const s = sanitizeSettings({
      customCurses: [
        {
          id: 'c-sprint',
          name: 'Sprintplanning',
          at: 15,
          effects: [{ type: 'filter', filter: 'grayscale', amount: 0.9 }]
        },
        { id: 'BAD', name: 'x', effects: [] },
        { id: 'c-sprint', name: 'dubbel', effects: [] }
      ],
      topics: [{ id: 'ai', curses: { 'c-sprint': { at: 5 }, 'c-onbekend': { at: 3 }, hacked: { enabled: false } } }]
    })
    expect(s.customCurses.map(c => c.id)).toEqual(['c-sprint'])
    expect(s.topics[0]!.curses).toEqual({ hacked: { enabled: false }, 'c-sprint': { at: 5 } })

    const ai = resolveTopic(s.topics[0]!, s.customCurses)
    const sprint = ai.curses.find(c => c.key === 'c-sprint')!
    expect(sprint).toMatchObject({ at: 5, defaultAt: 15, enabled: true })
    expect(sprint.custom?.name).toBe('Sprintplanning')
    expect(ai.curses.find(c => c.key === 'hacked')!.enabled).toBe(false)
  })

  it('zet een eigen vloek bij elk onderwerp op de ladder, gesorteerd op drempel', () => {
    const s = sanitizeSettings({ customCurses: [{ id: 'c-x', name: 'X', at: 2, effects: [] }] })
    const po = resolveTopic(s.topics[1]!, s.customCurses)
    const ats = po.curses.map(c => c.at)
    expect(ats).toEqual(ats.toSorted((a, b) => a - b))
    expect(po.curses.some(c => c.key === 'c-x' && c.at === 2)).toBe(true)
  })
})
