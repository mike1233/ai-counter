import { describe, expect, it } from 'vitest'
import {
  filterCss,
  newEffect,
  sanitizeCustomCurse,
  sanitizeEffect,
  splitEmoji,
  effectTypes
} from '../app/utils/customCurses'

describe('sanitizeEffect: gedeelde codes kunnen niets geks injecteren', () => {
  it('onbekend filter valt terug op standaard en sterkte wordt begrensd', () => {
    expect(sanitizeEffect({ type: 'filter', filter: 'url(https://evil)', amount: 99 })).toEqual({
      type: 'filter',
      filter: 'grayscale',
      amount: 1
    })
  })

  it('alleen echte hex-kleuren', () => {
    expect(
      sanitizeEffect({ type: 'background', color1: 'red; background: url(x)', color2: '#00FF00', gradient: true })
    ).toEqual({ type: 'background', color1: '#ff4d4d', color2: '#00ff00', gradient: true })
  })

  it('onbekend lettertype en animatie vallen terug op standaard', () => {
    expect(sanitizeEffect({ type: 'font', font: 'Arial; } body { display:none' })).toEqual({
      type: 'font',
      font: 'impact'
    })
    expect(sanitizeEffect({ type: 'animation', target: 'body', animation: 'evil', seconds: 0 })).toEqual({
      type: 'animation',
      target: 'counter',
      animation: 'bounce',
      seconds: 0.2
    })
  })

  it('gooit onbekende types en lege teksten weg', () => {
    expect(sanitizeEffect({ type: 'css', css: 'body{}' })).toBeNull()
    expect(sanitizeEffect({ type: 'float', text: '' })).toBeNull()
    expect(sanitizeEffect({ type: 'text', target: 'title', text: '   ' })).toBeNull()
    expect(sanitizeEffect('rommel')).toBeNull()
  })

  it('begrenst teksten', () => {
    const e = sanitizeEffect({ type: 'text', target: 'title', text: 'x'.repeat(500) })
    expect(e?.type === 'text' && e.text.length).toBe(120)
  })

  it('elk standaard-effect overleeft de controle ongewijzigd', () => {
    for (const t of effectTypes) {
      const e = newEffect(t.value)
      expect(sanitizeEffect(e)).toEqual(e)
    }
  })
})

describe('sanitizeCustomCurse', () => {
  it('weigert ongeldige ids, geeft lege naam een naam en begrenst de drempel', () => {
    expect(sanitizeCustomCurse({ id: 'BAD', name: 'x', effects: [] })).toBeNull()
    expect(sanitizeCustomCurse({ id: 'c-a', name: '', at: -3, effects: [] })).toEqual({
      id: 'c-a',
      name: 'Naamloze vloek',
      at: 1,
      effects: []
    })
  })

  it('maximaal 8 effecten', () => {
    const c = sanitizeCustomCurse({
      id: 'c-a',
      name: 'x',
      effects: Array.from({ length: 20 }, () => newEffect('font'))
    })
    expect(c?.effects).toHaveLength(8)
  })
})

describe('hulpjes', () => {
  it('filterCss', () => {
    expect(filterCss({ type: 'filter', filter: 'blur', amount: 0.5 })).toBe('blur(3.00px)')
    expect(filterCss({ type: 'filter', filter: 'hue', amount: 0.25 })).toBe('hue-rotate(90deg)')
  })

  it('splitEmoji houdt samengestelde emoji heel', () => {
    expect(splitEmoji('👩‍💻 🗂️🔥')).toEqual(['👩‍💻', '🗂️', '🔥'])
  })
})
