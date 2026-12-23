import { i18n } from '@lingui/core'
import { describe, expect, it } from 'vitest'

import { formatAvoidedIngredient } from './search-preferences'

describe(formatAvoidedIngredient, () => {
  it('should lower the first letter of the name only', () => {
    expect(formatAvoidedIngredient(i18n, 'Pâte à tartiner LIGHT')).toBe('Sans pâte à tartiner LIGHT')
  })
})
