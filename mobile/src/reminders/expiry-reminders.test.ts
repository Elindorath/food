import { i18n } from '@lingui/core'
import { describe, expect, it } from 'vitest'

import { expiryReminders, formatReminderIngredients } from './expiry-reminders'

import type { StockItem } from '@/components/stock/stock'

const REMINDER = { daysBefore: 3, hour: 17 }

const batch = (id: string, name: string, expiresOn?: string): StockItem => {
  return {
    id,
    ingredientId: name,
    name,
    expiresOn: expiresOn === undefined ? undefined : Temporal.PlainDate.from(expiresOn),
    isBasic: false,
    location: 'fridge',
  }
}

const ingredientsNamed = (...names: string[]) => {
  return names.map((name) => {
    return { ingredientId: name, name }
  })
}

const namesOf = (reminders: ReturnType<typeof expiryReminders>) => {
  return reminders.map(({ at, ingredients }) => {
    return `${at.toString()} ${ingredients.map(({ name }) => {
      return name
    }).join(', ')}`
  })
}

describe('expiry reminders', () => {
  describe(expiryReminders, () => {
    it('should sum up each day the batches whose date is within the delay, until their date', () => {
      const reminders = expiryReminders([batch('cream', 'Crème fraîche', '2026-11-13')], REMINDER, Temporal.PlainDateTime.from('2026-11-09T08:00'))

      expect(namesOf(reminders)).toStrictEqual([
        '2026-11-10T17:00:00 Crème fraîche',
        '2026-11-11T17:00:00 Crème fraîche',
        '2026-11-12T17:00:00 Crème fraîche',
        '2026-11-13T17:00:00 Crème fraîche',
      ])
    })

    it('should start tomorrow once the hour has come', () => {
      const items = [batch('cream', 'Crème fraîche', '2026-11-10')]

      expect(namesOf(expiryReminders(items, REMINDER, Temporal.PlainDateTime.from('2026-11-09T16:59')))).toStrictEqual([
        '2026-11-09T17:00:00 Crème fraîche',
        '2026-11-10T17:00:00 Crème fraîche',
      ])
      expect(namesOf(expiryReminders(items, REMINDER, Temporal.PlainDateTime.from('2026-11-09T17:00')))).toStrictEqual([
        '2026-11-10T17:00:00 Crème fraîche',
      ])
    })

    it('should name each ingredient once, by date then by name, and leave out basics, undated and past batches', () => {
      const items = [
        batch('butter-2', 'Beurre', '2026-11-11'),
        batch('zucchini', 'Courgette', '2026-11-10'),
        batch('butter-1', 'Beurre', '2026-11-10'),
        batch('flour', 'Farine'),
        batch('milk', 'Lait', '2026-11-08'),
        { ...batch('salt', 'Sel', '2026-11-10'), isBasic: true },
      ]
      const [first] = expiryReminders(items, REMINDER, Temporal.PlainDateTime.from('2026-11-09T08:00'))

      expect(namesOf([first])).toStrictEqual(['2026-11-09T17:00:00 Beurre, Courgette'])
    })

    it('should schedule nothing beyond thirty days, nor for an empty stock', () => {
      expect(expiryReminders([batch('honey', 'Miel', '2027-01-30')], REMINDER, Temporal.PlainDateTime.from('2026-11-09T08:00'))).toStrictEqual([])
      expect(expiryReminders([], REMINDER, Temporal.PlainDateTime.from('2026-11-09T08:00'))).toStrictEqual([])
    })
  })

  describe(formatReminderIngredients, () => {
    it('should name up to three ingredients, the others in lower case', () => {
      expect(formatReminderIngredients(i18n, ingredientsNamed('Crème fraîche'))).toBe('Crème fraîche')
      expect(formatReminderIngredients(i18n, ingredientsNamed('Crème fraîche', 'Courgettes', 'Beurre'))).toBe('Crème fraîche, courgettes et beurre')
    })

    it('should count the ingredients beyond the second when there are more than three', () => {
      expect(formatReminderIngredients(i18n, ingredientsNamed('Crème fraîche', 'Courgettes', 'Beurre', 'Lait'))).toBe('Crème fraîche, courgettes et 2 autres')
    })
  })
})
