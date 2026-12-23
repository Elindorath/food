import { describe, expect, it } from 'vitest'

import { wordStartRange } from './word-start-range'

describe(wordStartRange, () => {
  it.for([
    { label: 'Tomates farcies', range: { end: 3, start: 0 }, text: 'tom' },
    { label: 'Tarte à la tomate', range: { end: 14, start: 11 }, text: 'TOM' },
    { label: 'Velouté de potimarron', range: { end: 7, start: 0 }, text: 'veloute' },
    { label: 'Crème brûlée', range: { end: 9, start: 6 }, text: 'brû' },
    { label: 'Soupe à l’oignon', range: { end: 13, start: 10 }, text: 'oig' },
    { label: 'Purée pommes-de-terre', range: { end: 18, start: 16 }, text: 'te' },
    { label: 'Œufs brouillés', range: { end: 2, start: 0 }, text: 'oeu' },
    { label: 'Bœuf bourguignon', range: { end: 2, start: 0 }, text: 'bo' },
  ])('should find « $text » in « $label »', ({ label, range, text }) => {
    expect(wordStartRange(label, text)).toStrictEqual(range)
  })

  it.for([
    { name: 'inside a word', label: 'Gâteau fantôme', text: 'tom' },
    { name: 'blank', label: 'Tomates farcies', text: '  ' },
    { name: 'absent', label: 'Tomates farcies', text: 'riz' },
  ])('should find nothing for a text $name', ({ label, text }) => {
    expect(wordStartRange(label, text)).toBeUndefined()
  })
})
