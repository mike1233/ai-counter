import { describe, expect, it } from 'vitest'
import { decodeTransfer, encodeTransfer, sanitizeCounts } from '../app/utils/transfer'

describe('overzet-codes', () => {
  it('heen en terug met alleen tellers', async () => {
    const code = await encodeTransfer({ ai: 67, po: 12, backlog: 31 })
    expect(code.startsWith('AIC2.')).toBe(true)
    const data = await decodeTransfer(code)
    expect(data?.counts).toEqual({ ai: 67, po: 12, backlog: 31 })
    expect(data?.settings).toBeUndefined()
    expect(data?.achievements).toBeUndefined()
  })

  it('heen en terug met instellingen en trofeeën, ook met Cyrillisch', async () => {
    const settings = { texts: { quotes: ['Очень хороший ИИ 👍'] }, safeMode: true }
    const code = await encodeTransfer({ ai: 1 }, settings, { nice: 123 })
    const data = await decodeTransfer(code)
    expect(data?.settings).toEqual(settings)
    expect(data?.achievements).toEqual({ nice: 123 })
  })

  it('accepteert een complete link met #sync=', async () => {
    const code = await encodeTransfer({ ai: 5 })
    const data = await decodeTransfer(`https://mike1233.github.io/ai-counter/#sync=${code}`)
    expect(data?.counts).toEqual({ ai: 5 })
  })

  it('leest oude AIC1-codes (één teller) als AI', async () => {
    const data = await decodeTransfer('AIC1.eyJjIjo2NywidCI6MTc5NzUwNDk1NDM0NH0')
    expect(data?.counts).toEqual({ ai: 67 })
    expect(data?.createdAt).toBe(1797504954344)
  })

  it.each(['hallo', 'AIC2.xxxx', 'AIC1.xxx', '', 'AIC2.'])('weigert rommel: %s', async input => {
    expect(await decodeTransfer(input)).toBeNull()
  })
})

describe('sanitizeCounts', () => {
  it('houdt alleen geldige ids en positieve hele getallen', () => {
    expect(
      sanitizeCounts({
        ai: 3,
        po: -1,
        'BAD ID': 5,
        backlog: 2.5,
        't-x': '7',
        huge: 2_000_000
      })
    ).toEqual({ ai: 3, 't-x': 7 })
  })

  it('geeft een leeg object voor niet-objecten', () => {
    expect(sanitizeCounts(null)).toEqual({})
    expect(sanitizeCounts([1, 2])).toEqual({})
  })
})
