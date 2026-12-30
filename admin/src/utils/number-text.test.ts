import { describe, expect, it } from 'vitest'

import { parseNumberText, toNumberText } from './number-text'

describe('number texts', () => {
  it('should take a comma or a point', () => {
    expect.hasAssertions()

    expect([parseNumberText('1,5'), parseNumberText(' 1.5 '), parseNumberText('')]).toStrictEqual([1.5, 1.5, null])
    expect(parseNumberText('1,5 g')).toBeNaN()
  })

  it('should write a comma, and nothing for an unknown value', () => {
    expect.hasAssertions()

    expect([toNumberText(1.5), toNumberText(0), toNumberText(null)]).toStrictEqual(['1,5', '0', ''])
  })
})
