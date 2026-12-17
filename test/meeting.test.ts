import { describe, expect, it } from 'vitest'
import {
  addMeetingEvent,
  busiestMoment,
  formatDuration,
  MAX_MEETING_NAME,
  meetingCounts,
  meetingReport,
  meetingStats,
  newMeeting,
  removeMeetingEvent,
  sanitizeMeetings,
  type Meeting
} from '../app/utils/meeting'

// Woensdag 17 december 2025, 10:00 (lokale tijd)
const start = new Date(2025, 11, 17, 10, 0).getTime()
const min = 60_000
const topics = [
  { id: 'ai', name: 'AI' },
  { id: 'po', name: 'Product owner' },
  { id: 'backlog', name: 'Backlog' }
]

function meetingWith(events: [number, string][], minutes = 15): Meeting {
  let m = newMeeting('Standup', start)
  for (const [at, topic] of events) m = addMeetingEvent(m, topic, start + at * min)
  return { ...m, end: start + minutes * min }
}

describe('newMeeting', () => {
  it('naam inkorten en terugvallen op "Meeting"', () => {
    expect(newMeeting('   ').name).toBe('Meeting')
    expect(newMeeting('x'.repeat(100)).name).toHaveLength(MAX_MEETING_NAME)
    expect(newMeeting(' Retro ').name).toBe('Retro')
  })
})

describe('tellen en -1', () => {
  it('telt per onderwerp en haalt de laatste van dat onderwerp weg', () => {
    let m = meetingWith([
      [1, 'ai'],
      [2, 'po'],
      [3, 'ai']
    ])
    expect(meetingCounts(m)).toEqual({ ai: 2, po: 1 })
    m = removeMeetingEvent(m, 'ai')
    expect(m.events.map(e => e.topic)).toEqual(['ai', 'po'])
    expect(removeMeetingEvent(m, 'backlog')).toBe(m)
  })
})

describe('busiestMoment', () => {
  it('vindt het drukste venster van 2 minuten', () => {
    const m = meetingWith([
      [1, 'ai'],
      [5, 'ai'],
      [5.5, 'po'],
      [6.5, 'ai'],
      [12, 'ai']
    ])
    expect(busiestMoment(m.events)).toEqual({ at: start + 5 * min, count: 3 })
    expect(busiestMoment([])).toBeNull()
  })
})

describe('formatDuration', () => {
  it('mm:ss en h:mm:ss', () => {
    expect(formatDuration(65_000)).toBe('01:05')
    expect(formatDuration(3_725_000)).toBe('1:02:05')
  })
})

describe('meetingStats en meetingReport', () => {
  it('rekent per uur en zet onderwerpen in tabvolgorde', () => {
    const m = meetingWith(
      [
        [1, 'backlog'],
        [2, 'ai'],
        [3, 'ai'],
        [4, 'oud-onderwerp']
      ],
      30
    )
    const s = meetingStats(m, topics)
    expect(s.total).toBe(4)
    expect(s.perHour).toBe(8)
    expect(s.perTopic.map(t => [t.id, t.count])).toEqual([
      ['ai', 2],
      ['po', 0],
      ['backlog', 1],
      ['oud-onderwerp', 1]
    ])
  })

  it('rapport om te plakken', () => {
    const m = {
      ...meetingWith([
        [1, 'ai'],
        [1.5, 'ai'],
        [2, 'po'],
        [9, 'backlog']
      ]),
      bingos: 1
    }
    const report = meetingReport(m, topics)
    expect(report).toContain('Standup')
    expect(report).toContain('15 min')
    expect(report).toContain('2× AI · 1× Product owner · 1× Backlog')
    expect(report).toContain('Totaal 4, dat is 16 per uur')
    expect(report).toMatch(/Drukste moment: 3× binnen 2 minuten rond 10[:.]01/)
    expect(report).toContain('1× bingo')
  })

  it('een meeting zonder tellingen', () => {
    expect(meetingReport(meetingWith([]), topics)).toContain('Niets geteld')
  })
})

describe('sanitizeMeetings', () => {
  it('houdt geldige meetings en ruimt rommel op', () => {
    const done = meetingWith([[1, 'ai']])
    const running = { ...newMeeting('Nu', start), end: null }
    const out = sanitizeMeetings({
      active: running,
      past: [
        done,
        { ...done, id: 'kwaadaardig<script>' },
        { ...done, end: null },
        {
          ...done,
          id: 'm-abc',
          events: [
            { t: 'x', topic: 'ai' },
            { t: start, topic: 'Fout!' },
            { t: start, topic: 'po' }
          ]
        },
        'onzin'
      ]
    })
    expect(out.active?.name).toBe('Nu')
    expect(out.past.map(m => m.id)).toEqual([done.id, 'm-abc'])
    expect(out.past[1]!.events).toEqual([{ t: start, topic: 'po' }])
    expect(sanitizeMeetings(null)).toEqual({ active: null, past: [] })
    expect(sanitizeMeetings({ active: done }).active).toBeNull()
  })
})
