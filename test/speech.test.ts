import { describe, expect, it } from 'vitest'
import { countMentions, mentionsAi, normalizeTranscript } from '../app/utils/speech'
import { builtInTopics } from '../app/utils/content'

const words = (id: string) => builtInTopics.find(t => t.id === id)!.words

describe('normalizeTranscript', () => {
  it('maakt kleine letters, haalt leestekens weg en voegt spaties samen', () => {
    expect(normalizeTranscript('  Hallo,   WERELD!  ')).toBe('hallo wereld')
  })

  it('maakt van afkortingen met puntjes één woord', () => {
    expect(normalizeTranscript('met A.I. erop')).toBe('met ai erop')
    expect(normalizeTranscript('de P.O.?')).toBe('de po')
    expect(normalizeTranscript('a.i')).toBe('ai')
  })
})

describe('countMentions per onderwerp', () => {
  it.each([
    ['Kunnen we hier niet gewoon AI op zetten?', 'ai', 1],
    ['AI hier, AI daar', 'ai', 2],
    ['met A.I. lossen we het op', 'ai', 1],
    ['kunstmatige intelligentie', 'ai', 1],
    ['Wie is eigenlijk de P.O.?', 'po', 1],
    ['Is de product owner er?', 'po', 1],
    ['Wie beslist dat eigenlijk?', 'po', 1],
    ['Dat moet in de backlog', 'backlog', 1],
    ['Maak er een Jira-ticket van', 'backlog', 2]
  ])('%s → %s ×%i', (zin, topic, verwacht) => {
    expect(countMentions(zin, words(topic))).toBe(verwacht)
  })

  it.each([
    ['maïs en kaai', 'ai'],
    ['Thailand', 'ai'],
    ['aai de kat', 'ai'],
    ['hai allemaal', 'ai'],
    ['De pot is leeg', 'po'],
    ['popcorn', 'po'],
    ['het epicentrum', 'backlog']
  ])('%s telt niet bij %s', (zin, topic) => {
    expect(countMentions(zin, words(topic))).toBe(0)
  })

  it('telt een langere variant één keer, niet ook als het kortere woord', () => {
    expect(countMentions('ee ai is hip', words('ai'))).toBe(1)
  })

  it('één zin kan bij twee onderwerpen tellen', () => {
    const zin = 'Dat moet de AI maar in de backlog zetten'
    expect(mentionsAi(zin, words('ai'))).toBe(true)
    expect(mentionsAi(zin, words('backlog'))).toBe(true)
    expect(mentionsAi(zin, words('po'))).toBe(false)
  })

  it('zonder woorden telt niets', () => {
    expect(countMentions('AI AI AI', [])).toBe(0)
  })
})
