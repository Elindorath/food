import { msg, plural } from '@lingui/core/macro'

import { hourCycle, regionalLocale } from '@/i18n'
import { MINUTES_PER_HOUR } from '@/utils/durations'

import type { I18n, MessageDescriptor } from '@lingui/core'

const DIFFICULTY_LABELS = [msg`Très facile`, msg`Facile`, msg`Moyen`, msg`Difficile`, msg`Expert`]

const formatDate = (i18n: I18n, date: Intl.FormattableTemporalObject, options: Intl.DateTimeFormatOptions) => {
  const dateFormat = new Intl.DateTimeFormat(regionalLocale(i18n.locale), { hourCycle, ...options })

  return dateFormat.format(date)
}

const MINUTE_DIGITS = 2

/** @returns e.g. "11 nov., 18:40" */
function formatDateTime(i18n: I18n, date: Temporal.Instant): string {
  return formatDate(i18n, date, { day: 'numeric', hour: 'numeric', minute: '2-digit', month: 'short' })
}

/** @returns e.g. "3 jours" */
function formatDays(i18n: I18n, days: number): string {
  return i18n._(msg`${plural(days, { one: '# jour', other: '# jours' })}`)
}

/**
 * Format a difficulty level
 * @param difficulty - From 1 to 5
 * @returns "Très facile" to "Expert", undefined outside the scale
 */
function formatDifficulty(i18n: I18n, difficulty: number): string | undefined {
  const label = DIFFICULTY_LABELS[difficulty - 1] as MessageDescriptor | undefined

  return label === undefined ? undefined : i18n._(label)
}

/** @returns e.g. "17:00" */
function formatHour(i18n: I18n, hour: number): string {
  return formatDate(i18n, Temporal.PlainTime.from({ hour }), { hour: '2-digit', minute: '2-digit' })
}

/** @returns e.g. "mercredi 11 novembre" */
function formatLongDate(i18n: I18n, date: Temporal.PlainDate): string {
  return formatDate(i18n, date, { day: 'numeric', month: 'long', weekday: 'long' })
}

/** @returns e.g. "90 min" */
function formatMinutes(i18n: I18n, minutes: number): string {
  return i18n._(msg`${minutes} min`)
}

/** @returns e.g. "0,5" */
function formatQuantity(i18n: I18n, quantity: number): string {
  const numberFormat = new Intl.NumberFormat(regionalLocale(i18n.locale), { maximumFractionDigits: 2 })

  return numberFormat.format(quantity)
}

/**
 * Format a quantity for the field that edits it, without grouping its thousands
 * @returns e.g. "1500,5"
 */
function formatQuantityInput(i18n: I18n, quantity: number): string {
  const numberFormat = new Intl.NumberFormat(regionalLocale(i18n.locale), { maximumFractionDigits: 2, useGrouping: false })

  return numberFormat.format(quantity)
}

/**
 * Format a rating with one decimal
 * @returns e.g. "4,5"
 */
function formatRating(i18n: I18n, rating: number): string {
  const numberFormat = new Intl.NumberFormat(regionalLocale(i18n.locale), { maximumFractionDigits: 1, minimumFractionDigits: 1 })

  return numberFormat.format(rating)
}

/** @returns e.g. "12 nov." */
function formatShortDate(i18n: I18n, date: Temporal.PlainDate): string {
  return formatDate(i18n, date, { day: 'numeric', month: 'short' })
}

/** @returns e.g. "mer. 11" */
function formatShortWeekday(i18n: I18n, date: Temporal.PlainDate): string {
  return formatDate(i18n, date, { day: 'numeric', weekday: 'short' })
}

/**
 * Format a duration in minutes
 * @returns "45 min" up to an hour, then "1 h 30" or "2 h"
 */
function formatTime(i18n: I18n, minutes: number): string {
  if (minutes <= MINUTES_PER_HOUR) {
    return formatMinutes(i18n, minutes)
  }

  const hours = Math.floor(minutes / MINUTES_PER_HOUR)
  const remainder = minutes % MINUTES_PER_HOUR

  if (remainder === 0) {
    return i18n._(msg`${hours} h`)
  }

  const paddedMinutes = String(remainder).padStart(MINUTE_DIGITS, '0')

  return i18n._(msg`${hours} h ${paddedMinutes}`)
}

/** @returns e.g. "dimanche 15" */
function formatWeekday(i18n: I18n, date: Temporal.PlainDate): string {
  return formatDate(i18n, date, { day: 'numeric', weekday: 'long' })
}

/** @returns e.g. "mer." */
function formatWeekdayAbbreviation(i18n: I18n, date: Temporal.PlainDate): string {
  return formatDate(i18n, date, { weekday: 'short' })
}

export {
  formatDateTime,
  formatDays,
  formatDifficulty,
  formatHour,
  formatLongDate,
  formatMinutes,
  formatQuantity,
  formatQuantityInput,
  formatRating,
  formatShortDate,
  formatShortWeekday,
  formatTime,
  formatWeekday,
  formatWeekdayAbbreviation,
}
