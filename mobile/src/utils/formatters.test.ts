import { i18n } from '@lingui/core'
import { describe, expect, it, onTestFinished } from 'vitest'

import { instantAt } from '@/test-utilities'

import {
  formatDateTime,
  formatDays,
  formatDifficulty,
  formatHour,
  formatLongDate,
  formatQuantity,
  formatQuantityInput,
  formatRating,
  formatShortDate,
  formatShortWeekday,
  formatTime,
  formatWeekday,
  formatWeekdayAbbreviation,
} from './formatters'

describe('formatters', () => {
  describe(formatTime, () => {
    it('should count minutes up to an hour', () => {
      expect(formatTime(i18n, 45)).toBe('45 min')
      expect(formatTime(i18n, 60)).toBe('60 min')
    })

    it('should count hours beyond an hour', () => {
      expect(formatTime(i18n, 150)).toBe('2 h 30')
      expect(formatTime(i18n, 65)).toBe('1 h 05')
      expect(formatTime(i18n, 120)).toBe('2 h')
    })
  })

  describe(formatDifficulty, () => {
    it('should name each level', () => {
      expect(formatDifficulty(i18n, 1)).toBe('Très facile')
      expect(formatDifficulty(i18n, 5)).toBe('Expert')
    })

    it('should return undefined outside the scale', () => {
      expect(formatDifficulty(i18n, 0)).toBeUndefined()
      expect(formatDifficulty(i18n, 6)).toBeUndefined()
    })
  })

  describe(formatRating, () => {
    it('should keep one decimal with a comma', () => {
      expect(formatRating(i18n, 4.5)).toBe('4,5')
      expect(formatRating(i18n, 5)).toBe('5,0')
    })
  })

  describe(formatQuantityInput, () => {
    it('should not group the thousands, which the field could not read back', () => {
      expect(formatQuantityInput(i18n, 1_500.5)).toBe('1500,5')
    })
  })

  describe(formatQuantity, () => {
    it('should write decimals with a comma, up to two', () => {
      expect(formatQuantity(i18n, 0.5)).toBe('0,5')
      expect(formatQuantity(i18n, 250)).toBe('250')
      expect(formatQuantity(i18n, 1 / 3)).toBe('0,33')
    })
  })

  describe('date formatters', () => {
    const date = Temporal.PlainDate.from('2026-11-11')

    it('should write the dates in French', () => {
      expect(formatLongDate(i18n, date)).toBe('mercredi 11 novembre')
      expect(formatShortDate(i18n, date)).toBe('11 nov.')
      expect(formatWeekday(i18n, date)).toBe('mercredi 11')
      expect(formatShortWeekday(i18n, date)).toBe('mer. 11')
      expect(formatDateTime(i18n, instantAt('2026-11-11T18:05'))).toBe('11 nov., 18:05')
    })

    it('should abbreviate the weekday alone', () => {
      expect(formatWeekdayAbbreviation(i18n, date)).toBe('mer.')
    })
  })

  describe('reminder formatters', () => {
    it('should write the hour and the number of days', () => {
      expect(formatHour(i18n, 7)).toBe('07:00')
      expect(formatDays(i18n, 1)).toBe('1 jour')
      expect(formatDays(i18n, 3)).toBe('3 jours')
    })
  })

  describe('regional formats', () => {
    it('should write English with the device’s region and clock', () => {
      i18n.activate('en')
      onTestFinished(() => {
        i18n.activate('fr')
      })

      // The comma after the weekday depends on the version of the Unicode locale data
      expect(formatLongDate(i18n, Temporal.PlainDate.from('2026-11-11'))).toMatch(/^Wednesday,? 11 November$/v)
      expect(formatHour(i18n, 17)).toBe('17:00')
    })
  })
})
